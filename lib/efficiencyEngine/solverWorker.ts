import type { SolverProgress } from './combinatorialSolver';
import {
    DEFAULT_PROGRESS_INTERVAL_MS,
    type WorkerRequestMessage,
    type WorkerResponseMessage,
} from './solverProtocol';
import { getCombinatorialSolver } from './solverRegistry';

// This worker runs in an isolated module graph. Import concrete solver modules here so they register on startup.
import '../../data/domain/world-7/researchLensSolver';
import '../../data/domain/world-7/researchShapeSolver';
import '../../data/domain/world-5/sailing/sailingSolver';
import '../../data/domain/world-6/royalArmory/royalArmoryPlacementSolver';
import '../../data/domain/world-6/sneakingSetupSolver';
import '../../data/domain/world-7/jellyOperatorSolver';

/**
 * Minimal module-scoped worker scope contract so we do not add conflicting
 * `webworker` globals to the repository tsconfig.
 */
interface DedicatedWorkerGlobalScope {
    postMessage(message: WorkerResponseMessage): void;
    addEventListener(
        type: 'message',
        listener: (event: MessageEvent<WorkerRequestMessage>) => void,
    ): void;
}

/**
 * Attaches combinatorial solver request handling to a dedicated worker scope
 * and immediately signals readiness to the host runner.
 */
export function attachSolverWorker(scope: DedicatedWorkerGlobalScope): void {
    const activeRuns = new Map<string, AbortController>();

    scope.addEventListener('message', (event: MessageEvent<WorkerRequestMessage>) => {
        const message = event.data;
        if (!message) {
            return;
        }

        if (message.type === 'cancel') {
            const controller = activeRuns.get(message.runId);
            if (controller) {
                controller.abort();
            }
            return;
        }

        if (message.type !== 'run') {
            return;
        }

        const solver = getCombinatorialSolver(message.solverId);
        if (!solver) {
            scope.postMessage({
                type: 'error',
                runId: message.runId,
                message: `Unknown combinatorial solver: ${message.solverId}`,
            });
            return;
        }

        const controller = new AbortController();
        activeRuns.set(message.runId, controller);

        const progressIntervalMs = Math.max(
            0,
            message.options?.progressIntervalMs ?? DEFAULT_PROGRESS_INTERVAL_MS,
        );
        let lastProgressAt = -Infinity;

        const onProgress = (progress: SolverProgress): void => {
            if (controller.signal.aborted) {
                return;
            }

            const now = Date.now();
            if (progressIntervalMs > 0 && now - lastProgressAt < progressIntervalMs) {
                return;
            }

            lastProgressAt = now;
            scope.postMessage({
                type: 'progress',
                runId: message.runId,
                progress,
            });
        };

        void (async () => {
            try {
                const result = await solver.solve(message.input, {
                    signal: controller.signal,
                    onProgress,
                    timeBudgetMs: message.options?.timeBudgetMs,
                    maxIterations: message.options?.maxIterations,
                });
                scope.postMessage({
                    type: 'result',
                    runId: message.runId,
                    result,
                });
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                const cancelled = error instanceof Error && error.name === 'AbortError';
                scope.postMessage({
                    type: 'error',
                    runId: message.runId,
                    message: errorMessage,
                    cancelled: cancelled || undefined,
                });
            } finally {
                activeRuns.delete(message.runId);
            }
        })();
    });

    scope.postMessage({ type: 'ready' });
}

if (
    typeof window === 'undefined'
    && typeof self !== 'undefined'
    && typeof (self as unknown as Partial<DedicatedWorkerGlobalScope>).postMessage === 'function'
    && typeof (self as unknown as Partial<DedicatedWorkerGlobalScope>).addEventListener === 'function'
) {
    const scope = self as unknown as DedicatedWorkerGlobalScope;
    attachSolverWorker(scope);
}
