import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import type {
    CombinatorialSolver,
    SolverContext,
    SolverProgress,
    SolverResult,
} from '../../lib/efficiencyEngine/combinatorialSolver';
import { SOLVER_WORKER_URL } from '../../lib/efficiencyEngine/solverWorkerUrl.generated';
import {
    RESEARCH_LENS_SOLVER_ID,
    type ResearchLensLayout,
    type ResearchLensSolverInput,
} from '../../data/domain/world-7/researchLensSolver';
import {
    RESEARCH_SHAPE_SOLVER_ID,
    type ResearchShapeLayout,
    type ResearchShapeSolverInput,
} from '../../data/domain/world-7/researchShapeSolver';
import {
    SAILING_SOLVER_ID,
    type SailingAssignmentLayout,
    type SailingSolverInput,
} from '../../data/domain/world-5/sailing/sailingSolver';
import {
    ROYAL_ARMORY_PLACEMENT_SOLVER_ID,
    type RoyalArmoryPlacementLayout,
    type RoyalArmoryPlacementSolverInput,
} from '../../data/domain/world-6/royalArmory/royalArmoryPlacementSolver';
import {
    SNEAKING_SETUP_SOLVER_ID,
    type SneakingSetupLayout,
    type SneakingSetupSolverInput,
} from '../../data/domain/world-6/sneakingSetupSolver';
import {
    JELLY_OPERATOR_SOLVER_ID,
    type JellyBoardLayout,
    type JellyOperatorSolverInput,
} from '../../data/domain/world-7/jellyOperatorSolver';
import {
    canonicalJsonStringify,
    hashSolverInput,
    type WorkerRequestMessage,
    type WorkerResponseMessage,
} from '../../lib/efficiencyEngine/solverProtocol';
import {
    registerCombinatorialSolver,
    unregisterCombinatorialSolver,
} from '../../lib/efficiencyEngine/solverRegistry';
import {
    CombinatorialSolverRunner,
    isSolverCancelledError,
    SolverCancelledError,
    SolverResultCache,
    type WorkerLike,
} from '../../lib/efficiencyEngine/solverRunner';
import { attachSolverWorker } from '../../lib/efficiencyEngine/solverWorker';

interface SumInput {
    readonly values: readonly number[];
    readonly steps?: number;
    readonly delayMs?: number;
    readonly stepDelayMs?: number;
    readonly shouldThrow?: string;
}

interface SumSolution {
    readonly total: number;
}

function makeResult(total: number, overrides: Partial<SolverResult<SumSolution>> = {}): SolverResult<SumSolution> {
    return {
        solution: { total },
        score: total,
        baselineScore: 0,
        converged: true,
        iterations: 1,
        elapsedMs: 1,
        cancelled: false,
        ...overrides,
    };
}

class MockWorker implements WorkerLike {
    readonly postedMessages: WorkerRequestMessage[] = [];
    terminated = false;

    private readonly messageListeners = new Set<(event: MessageEvent<WorkerResponseMessage>) => void>();
    private readonly errorListeners = new Set<(event: Event) => void>();

    constructor(
        private readonly onPostMessage?: (message: WorkerRequestMessage, worker: MockWorker) => void,
    ) {}

    postMessage(message: WorkerRequestMessage): void {
        this.postedMessages.push(message);
        this.onPostMessage?.(message, this);
    }

    terminate(): void {
        this.terminated = true;
    }

    addEventListener(type: 'message', listener: (event: MessageEvent<WorkerResponseMessage>) => void): void;
    addEventListener(type: 'error', listener: (event: Event) => void): void;
    addEventListener(
        type: 'message' | 'error',
        listener: ((event: MessageEvent<WorkerResponseMessage>) => void) | ((event: Event) => void),
    ): void {
        if (type === 'message') {
            this.messageListeners.add(listener as (event: MessageEvent<WorkerResponseMessage>) => void);
        } else {
            this.errorListeners.add(listener as (event: Event) => void);
        }
    }

    removeEventListener(type: 'message', listener: (event: MessageEvent<WorkerResponseMessage>) => void): void;
    removeEventListener(type: 'error', listener: (event: Event) => void): void;
    removeEventListener(
        type: 'message' | 'error',
        listener: ((event: MessageEvent<WorkerResponseMessage>) => void) | ((event: Event) => void),
    ): void {
        if (type === 'message') {
            this.messageListeners.delete(listener as (event: MessageEvent<WorkerResponseMessage>) => void);
        } else {
            this.errorListeners.delete(listener as (event: Event) => void);
        }
    }

    emitMessage(data: WorkerResponseMessage): void {
        const event = { data } as MessageEvent<WorkerResponseMessage>;
        for (const listener of Array.from(this.messageListeners)) {
            listener(event);
        }
    }

    emitError(): void {
        const event = { type: 'error' } as Event;
        for (const listener of Array.from(this.errorListeners)) {
            listener(event);
        }
    }
}

/**
 * Connects MockWorker directly to `attachSolverWorker` so worker protocol
 * handling, throttling, and cancellation are verified end-to-end in Node.
 */
function createConnectedSolverWorker(): MockWorker {
    const scopeListeners = new Set<(event: MessageEvent<WorkerRequestMessage>) => void>();

    const mockWorker = new MockWorker((message) => {
        setTimeout(() => {
            if (mockWorker.terminated) {
                return;
            }
            const event = { data: message } as MessageEvent<WorkerRequestMessage>;
            for (const listener of Array.from(scopeListeners)) {
                listener(event);
            }
        }, 0);
    });

    attachSolverWorker({
        postMessage: (response) => {
            setTimeout(() => {
                if (!mockWorker.terminated) {
                    mockWorker.emitMessage(response);
                }
            }, 0);
        },
        addEventListener: (_type, listener) => {
            scopeListeners.add(listener);
        },
    });

    return mockWorker;
}

describe('solverProtocol.hashSolverInput', () => {
    it('produces identical 16-char hex digests regardless of object key order', () => {
        const inputA = {
            objective: 'max-exp',
            config: { b: 2, a: 1, nested: { z: true, y: 'hello' } },
            slots: [
                { id: 1, weight: 10 },
                { id: 2, weight: 20 },
            ],
        };
        const inputB = {
            slots: [
                { weight: 10, id: 1 },
                { weight: 20, id: 2 },
            ],
            config: { nested: { y: 'hello', z: true }, a: 1, b: 2 },
            objective: 'max-exp',
        };

        const hashA = hashSolverInput('test-solver', inputA);
        const hashB = hashSolverInput('test-solver', inputB);

        expect(hashA).toMatch(/^[0-9a-f]{16}$/);
        expect(hashA).toBe(hashB);
        expect(canonicalJsonStringify(inputA)).toBe(canonicalJsonStringify(inputB));
    });

    it('distinguishes array order, solver IDs, and primitive values', () => {
        const hashForward = hashSolverInput('solver-a', { list: [1, 2, 3] });
        const hashReversed = hashSolverInput('solver-a', { list: [3, 2, 1] });
        const hashOtherSolver = hashSolverInput('solver-b', { list: [1, 2, 3] });

        expect(hashForward).not.toBe(hashReversed);
        expect(hashForward).not.toBe(hashOtherSolver);
    });

    it('canonicalizes -0 to 0 and omits undefined object properties', () => {
        const hashWithNegZero = hashSolverInput('solver-a', { a: -0, optional: undefined });
        const hashWithPosZero = hashSolverInput('solver-a', { a: 0 });

        expect(hashWithNegZero).toBe(hashWithPosZero);
    });
});

describe('SolverResultCache', () => {
    it('stores and retrieves results keyed by account scope, solver ID, and input hash', () => {
        const cache = new SolverResultCache(4);
        const keyA = SolverResultCache.buildKey('user-1', 'sum', 'hash-1');
        const keyB = SolverResultCache.buildKey(null, 'sum', 'hash-1');
        const keyEmpty = SolverResultCache.buildKey('', 'sum', 'hash-1');
        const keyLiteral = SolverResultCache.buildKey('ephemeral', 'sum', 'hash-1');

        expect(keyA).toBe('["user-1","sum","hash-1"]');
        expect(keyB).toBe('[null,"sum","hash-1"]');
        expect(keyEmpty).toBe(keyB);
        expect(keyLiteral).not.toBe(keyB);
        expect(cache.get(keyA)).toBeUndefined();

        const resultA = makeResult(42);
        cache.set(keyA, resultA);

        expect(cache.get<SumSolution>(keyA)).toBe(resultA);
        expect(cache.get<SumSolution>(keyB)).toBeUndefined();
    });

    it('evicts the least recently used entry when capacity is exceeded', () => {
        const cache = new SolverResultCache(2);
        const result1 = makeResult(1);
        const result2 = makeResult(2);
        const result3 = makeResult(3);

        cache.set('k1', result1);
        cache.set('k2', result2);

        // Access k1 so k2 becomes the least recently used entry.
        expect(cache.get<SumSolution>('k1')).toBe(result1);

        cache.set('k3', result3);

        expect(cache.size).toBe(2);
        expect(cache.get<SumSolution>('k1')).toBe(result1);
        expect(cache.get<SumSolution>('k2')).toBeUndefined();
        expect(cache.get<SumSolution>('k3')).toBe(result3);
    });

    it('skips caching cancelled results', () => {
        const cache = new SolverResultCache(4);
        const cancelled = makeResult(10, { cancelled: true, converged: false });

        cache.set('cancelled-key', cancelled);

        expect(cache.size).toBe(0);
        expect(cache.get('cancelled-key')).toBeUndefined();
    });
});

describe('CombinatorialSolverRunner', () => {
    const registeredSolverIds: string[] = [];
    const activeRunners: CombinatorialSolverRunner[] = [];

    function registerTestSolver(solver: CombinatorialSolver<SumInput, SumSolution>): void {
        registeredSolverIds.push(solver.id);
        registerCombinatorialSolver(solver);
    }

    function createRunner(
        options?: ConstructorParameters<typeof CombinatorialSolverRunner>[0],
    ): CombinatorialSolverRunner {
        const runner = new CombinatorialSolverRunner(options);
        activeRunners.push(runner);
        return runner;
    }

    afterEach(() => {
        while (activeRunners.length > 0) {
            activeRunners.pop()?.dispose();
        }
        while (registeredSolverIds.length > 0) {
            const id = registeredSolverIds.pop();
            if (id) {
                unregisterCombinatorialSolver(id);
            }
        }
    });

    describe('main-thread fallback in Node (Worker === undefined)', () => {
        it('falls back to main-thread execution and caches subsequent identical runs', async () => {
            expect(typeof Worker).toBe('undefined');

            const solveSpy = jest.fn((input: SumInput): SolverResult<SumSolution> => {
                const total = input.values.reduce((acc, value) => acc + value, 0);
                return makeResult(total);
            });

            registerTestSolver({
                id: 'test-main-thread-sum',
                name: 'Test Sum',
                evaluate: (_input, solution) => solution.total,
                solve: solveSpy,
            });

            const runner = createRunner();

            const first = await runner.run<SumInput, SumSolution>({
                solverId: 'test-main-thread-sum',
                input: { values: [1, 2, 3] },
                accountScope: 'acct-1',
            });

            expect(first.executionMode).toBe('main-thread');
            expect(first.result.solution.total).toBe(6);
            expect(solveSpy).toHaveBeenCalledTimes(1);

            const second = await runner.run<SumInput, SumSolution>({
                solverId: 'test-main-thread-sum',
                input: { values: [1, 2, 3] },
                accountScope: 'acct-1',
            });

            expect(second.executionMode).toBe('cache');
            expect(second.result.solution.total).toBe(6);
            expect(solveSpy).toHaveBeenCalledTimes(1);

            const bypassed = await runner.run<SumInput, SumSolution>({
                solverId: 'test-main-thread-sum',
                input: { values: [1, 2, 3] },
                accountScope: 'acct-1',
                bypassCache: true,
            });

            expect(bypassed.executionMode).toBe('main-thread');
            expect(solveSpy).toHaveBeenCalledTimes(2);
        });

        it('throttles progress updates according to progressIntervalMs', async () => {
            let simulatedNow = 1000;
            const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => simulatedNow);

            try {
                registerTestSolver({
                    id: 'test-progress-throttle',
                    name: 'Test Progress',
                    evaluate: (_input, solution) => solution.total,
                    solve: (input: SumInput, context?: SolverContext): SolverResult<SumSolution> => {
                        const steps = input.steps ?? 5;
                        for (let step = 1; step <= steps; step++) {
                            // Advance 40ms per iteration; with a 100ms throttle, only steps 1 and 4 emit.
                            context?.onProgress?.({
                                evaluated: step,
                                bestScore: step * 10,
                                elapsedMs: (step - 1) * 40,
                            });
                            simulatedNow += 40;
                        }
                        return makeResult(steps * 10, { iterations: steps });
                    },
                });

                const progressUpdates: SolverProgress[] = [];
                const runner = createRunner();

                await runner.run<SumInput, SumSolution>({
                    solverId: 'test-progress-throttle',
                    input: { values: [], steps: 5 },
                    options: { progressIntervalMs: 100 },
                    onProgress: (progress) => progressUpdates.push(progress),
                });

                expect(progressUpdates.map((entry) => entry.evaluated)).toEqual([1, 4]);
            } finally {
                dateNowSpy.mockRestore();
            }
        });

        it('propagates solver errors and unknown solver IDs', async () => {
            registerTestSolver({
                id: 'test-throwing',
                name: 'Test Throwing',
                evaluate: () => 0,
                solve: (input: SumInput) => {
                    throw new Error(input.shouldThrow ?? 'boom');
                },
            });

            const runner = createRunner();

            await expect(
                runner.run<SumInput, SumSolution>({
                    solverId: 'test-throwing',
                    input: { values: [], shouldThrow: 'solver exploded' },
                }),
            ).rejects.toThrow('solver exploded');

            await expect(
                runner.run<SumInput, SumSolution>({
                    solverId: 'missing-solver-id',
                    input: { values: [] },
                }),
            ).rejects.toThrow('Unknown combinatorial solver: missing-solver-id');
        });

        it('supports cooperative AbortSignal cancellation without caching cancelled results', async () => {
            const solveSpy = jest.fn(async (input: SumInput, context?: SolverContext): Promise<SolverResult<SumSolution>> => {
                let total = 0;
                for (let step = 0; step < (input.steps ?? 10); step++) {
                    if (context?.signal?.aborted) {
                        return makeResult(total, { cancelled: true, converged: false, iterations: step });
                    }
                    total += 1;
                    context?.onProgress?.({ evaluated: step + 1, bestScore: total, elapsedMs: step });
                    await new Promise((resolve) => setTimeout(resolve, 10));
                }
                return makeResult(total, { iterations: input.steps ?? 10 });
            });

            registerTestSolver({
                id: 'test-cooperative-cancel',
                name: 'Test Cancel',
                evaluate: (_input, solution) => solution.total,
                solve: solveSpy,
            });

            const runner = createRunner();
            const controller = new AbortController();

            const cancelledRun = await runner.run<SumInput, SumSolution>({
                solverId: 'test-cooperative-cancel',
                input: { values: [], steps: 10 },
                options: { progressIntervalMs: 0 },
                signal: controller.signal,
                onProgress: (progress) => {
                    if (progress.evaluated >= 2) {
                        controller.abort();
                    }
                },
            });

            expect(cancelledRun.executionMode).toBe('main-thread');
            expect(cancelledRun.result.cancelled).toBe(true);
            expect(cancelledRun.result.iterations).toBeLessThan(10);

            // Cancelled results must not pollute the cache (re-run the exact same input).
            expect(runner.peekCachedResult('test-cooperative-cancel', cancelledRun.inputHash)).toBeUndefined();
            const completedRun = await runner.run<SumInput, SumSolution>({
                solverId: 'test-cooperative-cancel',
                input: { values: [], steps: 10 },
            });
            expect(completedRun.executionMode).toBe('main-thread');
            expect(completedRun.result.cancelled).toBe(false);
            expect(solveSpy).toHaveBeenCalledTimes(2);

            // Pre-aborted signals reject immediately with SolverCancelledError.
            const preAborted = new AbortController();
            preAborted.abort();
            await expect(
                runner.run<SumInput, SumSolution>({
                    solverId: 'test-cooperative-cancel',
                    input: { values: [99] },
                    signal: preAborted.signal,
                }),
            ).rejects.toThrow(SolverCancelledError);
        });
    });

    describe('injectable WorkerLike execution, fallback, and cancellation', () => {
        it('completes ready handshake, executes in worker, and serves second run from cache', async () => {
            const solveSpy = jest.fn((input: SumInput, context?: SolverContext): SolverResult<SumSolution> => {
                context?.onProgress?.({ evaluated: 1, bestScore: 5, elapsedMs: 1 });
                const total = input.values.reduce((acc, value) => acc + value, 0);
                return makeResult(total);
            });

            registerTestSolver({
                id: 'test-worker-sum',
                name: 'Test Worker Sum',
                evaluate: (_input, solution) => solution.total,
                solve: solveSpy,
            });

            const createdWorkers: MockWorker[] = [];
            const runner = createRunner({
                workerFactory: () => {
                    const worker = createConnectedSolverWorker();
                    createdWorkers.push(worker);
                    return worker;
                },
                readyTimeoutMs: 200,
            });

            const progressUpdates: SolverProgress[] = [];
            const first = await runner.run<SumInput, SumSolution>({
                solverId: 'test-worker-sum',
                input: { values: [4, 6, 10] },
                accountScope: 'acct-worker',
                options: { progressIntervalMs: 0 },
                onProgress: (progress) => progressUpdates.push(progress),
            });

            expect(first.executionMode).toBe('worker');
            expect(first.result.solution.total).toBe(20);
            expect(progressUpdates).toHaveLength(1);
            expect(createdWorkers).toHaveLength(1);
            expect(solveSpy).toHaveBeenCalledTimes(1);

            const second = await runner.run<SumInput, SumSolution>({
                solverId: 'test-worker-sum',
                input: { values: [4, 6, 10] },
                accountScope: 'acct-worker',
            });

            expect(second.executionMode).toBe('cache');
            expect(second.result.solution.total).toBe(20);
            expect(solveSpy).toHaveBeenCalledTimes(1);
        });

        it('falls back to main-thread when worker startup times out waiting for ready', async () => {
            registerTestSolver({
                id: 'test-timeout-fallback',
                name: 'Test Timeout Fallback',
                evaluate: (_input, solution) => solution.total,
                solve: (input: SumInput) => makeResult(input.values.reduce((a, b) => a + b, 0)),
            });

            const hungWorker = new MockWorker();
            const workerFactory = jest.fn(() => hungWorker);

            const runner = createRunner({
                workerFactory,
                readyTimeoutMs: 25,
            });

            const first = await runner.run<SumInput, SumSolution>({
                solverId: 'test-timeout-fallback',
                input: { values: [7, 8] },
            });

            expect(first.executionMode).toBe('main-thread');
            expect(first.result.solution.total).toBe(15);
            expect(hungWorker.terminated).toBe(true);
            expect(workerFactory).toHaveBeenCalledTimes(1);

            // Subsequent runs should not retry spawning a failed worker in the same session.
            const second = await runner.run<SumInput, SumSolution>({
                solverId: 'test-timeout-fallback',
                input: { values: [1, 2] },
            });

            expect(second.executionMode).toBe('main-thread');
            expect(workerFactory).toHaveBeenCalledTimes(1);
        });

        it('falls back to main-thread when worker emits a startup error or constructor throws', async () => {
            registerTestSolver({
                id: 'test-error-fallback',
                name: 'Test Error Fallback',
                evaluate: (_input, solution) => solution.total,
                solve: (input: SumInput) => makeResult(input.values.reduce((a, b) => a + b, 0)),
            });

            const failingWorker = new MockWorker();
            const errorRunner = createRunner({
                workerFactory: () => {
                    setTimeout(() => failingWorker.emitError(), 0);
                    return failingWorker;
                },
                readyTimeoutMs: 200,
            });

            const errorOutcome = await errorRunner.run<SumInput, SumSolution>({
                solverId: 'test-error-fallback',
                input: { values: [3, 4] },
            });

            expect(errorOutcome.executionMode).toBe('main-thread');
            expect(errorOutcome.result.solution.total).toBe(7);
            expect(failingWorker.terminated).toBe(true);

            const throwingRunner = createRunner({
                workerFactory: () => {
                    throw new Error('SecurityError: blocked cross-origin worker');
                },
            });

            const throwOutcome = await throwingRunner.run<SumInput, SumSolution>({
                solverId: 'test-error-fallback',
                input: { values: [5, 6] },
            });

            expect(throwOutcome.executionMode).toBe('main-thread');
            expect(throwOutcome.result.solution.total).toBe(11);
        });

        it('forwards cancel to worker, terminates unresponsive worker after timeout, and respawns cleanly', async () => {
            let spawnCount = 0;
            const workers: MockWorker[] = [];

            const runner = createRunner({
                workerFactory: () => {
                    spawnCount += 1;
                    const workerIndex = spawnCount;
                    const worker = new MockWorker((message, selfWorker) => {
                        if (message.type === 'run' && workerIndex === 2) {
                            setTimeout(() => {
                                selfWorker.emitMessage({
                                    type: 'result',
                                    runId: message.runId,
                                    result: makeResult(123),
                                });
                            }, 0);
                        }
                        // Worker #1 intentionally ignores both 'run' completion and 'cancel'.
                    });
                    workers.push(worker);
                    setTimeout(() => worker.emitMessage({ type: 'ready' }), 0);
                    return worker;
                },
                readyTimeoutMs: 200,
                cancelTerminateTimeoutMs: 30,
            });

            const controller = new AbortController();
            const runPromise = runner.run<SumInput, SumSolution>({
                solverId: 'test-hung-worker',
                input: { values: [1] },
                signal: controller.signal,
            });

            // Wait until the worker receives the run message, then cancel.
            await new Promise((resolve) => setTimeout(resolve, 15));
            controller.abort();

            let caughtError: unknown;
            try {
                await runPromise;
            } catch (error) {
                caughtError = error;
            }

            expect(isSolverCancelledError(caughtError)).toBe(true);
            expect(workers).toHaveLength(1);
            expect(workers[0].postedMessages.some((msg) => msg.type === 'cancel')).toBe(true);
            expect(workers[0].terminated).toBe(true);

            // Next run should respawn a fresh worker cleanly.
            const nextRun = await runner.run<SumInput, SumSolution>({
                solverId: 'test-hung-worker',
                input: { values: [2] },
            });

            expect(spawnCount).toBe(2);
            expect(nextRun.executionMode).toBe('worker');
            expect(nextRun.result.solution.total).toBe(123);
        });

        it('isolates a new run started immediately after cancelling a hung worker', async () => {
            const workers: MockWorker[] = [];
            let spawnCount = 0;

            const runner = createRunner({
                workerFactory: () => {
                    spawnCount += 1;
                    const workerIndex = spawnCount;
                    const worker = new MockWorker((message, selfWorker) => {
                        if (message.type === 'run' && workerIndex === 2) {
                            setTimeout(() => {
                                selfWorker.emitMessage({
                                    type: 'result',
                                    runId: message.runId,
                                    result: makeResult(999),
                                });
                            }, 50);
                        }
                    });
                    workers.push(worker);
                    setTimeout(() => worker.emitMessage({ type: 'ready' }), 0);
                    return worker;
                },
                readyTimeoutMs: 200,
                cancelTerminateTimeoutMs: 25,
            });

            const controller1 = new AbortController();
            const run1 = runner.run<SumInput, SumSolution>({
                solverId: 'test-overlap-cancel',
                input: { values: [1] },
                signal: controller1.signal,
            });

            await new Promise((resolve) => setTimeout(resolve, 10));
            controller1.abort();

            // Immediately start run 2 before worker #1's 25ms cancel timeout fires.
            const run2 = runner.run<SumInput, SumSolution>({
                solverId: 'test-overlap-cancel',
                input: { values: [2] },
            });

            await expect(run1).rejects.toThrow(SolverCancelledError);
            const outcome2 = await run2;

            expect(spawnCount).toBe(2);
            expect(workers[0].terminated).toBe(true);
            expect(workers[1].terminated).toBe(false);
            expect(outcome2.executionMode).toBe('worker');
            expect(outcome2.result.solution.total).toBe(999);
        });

        it('cancels promptly during stalled ready handshake and preserves worker AbortError', async () => {
            const stalledWorker = new MockWorker();
            const stalledRunner = createRunner({
                workerFactory: () => stalledWorker,
                readyTimeoutMs: 2000,
            });

            const controller = new AbortController();
            const startedAt = Date.now();
            const pending = stalledRunner.run<SumInput, SumSolution>({
                solverId: 'test-stalled-handshake',
                input: { values: [1] },
                signal: controller.signal,
            });

            setTimeout(() => controller.abort(), 15);
            await expect(pending).rejects.toThrow(SolverCancelledError);
            expect(Date.now() - startedAt).toBeLessThan(500);
            stalledRunner.dispose();
            expect(stalledWorker.terminated).toBe(true);

            // Worker solver throwing AbortError rejects as SolverCancelledError.
            registerTestSolver({
                id: 'test-worker-abort-throw',
                name: 'Test Worker Abort Throw',
                evaluate: (_input, solution) => solution.total,
                solve: () => {
                    throw new SolverCancelledError('aborted inside worker');
                },
            });

            const abortRunner = createRunner({
                workerFactory: () => createConnectedSolverWorker(),
                readyTimeoutMs: 200,
            });

            let thrown: unknown;
            try {
                await abortRunner.run<SumInput, SumSolution>({
                    solverId: 'test-worker-abort-throw',
                    input: { values: [1] },
                });
            } catch (error) {
                thrown = error;
            }
            expect(isSolverCancelledError(thrown)).toBe(true);
        });
    });

    describe('built same-origin worker bundle', () => {
        const repoRoot = path.resolve(__dirname, '../..');
        const workerFile = path.join(repoRoot, 'public/workers/combinatorial-solver.js');

        it('serves a same-origin root-relative worker URL whose hash matches the up-to-date public bundle', () => {
            expect(SOLVER_WORKER_URL).toMatch(/^\/workers\/combinatorial-solver\.js\?v=[0-9a-f]{8}$/);
            expect(fs.existsSync(workerFile)).toBe(true);

            const onDiskBytes = fs.readFileSync(workerFile);
            const onDiskHash = crypto.createHash('sha256').update(onDiskBytes).digest('hex').slice(0, 8);
            expect(SOLVER_WORKER_URL).toBe(`/workers/combinatorial-solver.js?v=${onDiskHash}`);

            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { bundleSolverWorker } = require('../../scripts/build-solver-worker.cjs') as {
                bundleSolverWorker: (opts: { rootDir: string }) => {
                    bundleBytes: Buffer;
                    workerUrl: string;
                };
            };
            const freshlyBundled = bundleSolverWorker({ rootDir: repoRoot });
            expect(freshlyBundled.workerUrl).toBe(SOLVER_WORKER_URL);
            expect(onDiskBytes.equals(freshlyBundled.bundleBytes)).toBe(true);
        });

        it('boots and solves a research.lensPlacement job inside an isolated worker global context', async () => {
            const bundleSource = fs.readFileSync(workerFile, 'utf8');

            const createIsolatedBundleWorker = (): WorkerLike => {
                const hostListeners = new Set<(event: MessageEvent<WorkerResponseMessage>) => void>();
                const workerListeners = new Set<(event: MessageEvent<WorkerRequestMessage>) => void>();
                let terminated = false;

                const workerScope: Record<string, unknown> = {
                    AbortController,
                    TextEncoder,
                    BigInt,
                    WeakMap,
                    performance,
                    console,
                    setTimeout,
                    clearTimeout,
                    Date,
                    Math,
                    Number,
                    String,
                    Array,
                    Object,
                    Map,
                    Set,
                    Promise,
                    Error,
                    TypeError,
                    RangeError,
                    JSON,
                    Float64Array,
                    Int32Array,
                    Uint8Array,
                    postMessage(message: WorkerResponseMessage) {
                        if (terminated) {
                            return;
                        }
                        setTimeout(() => {
                            if (terminated) {
                                return;
                            }
                            const event = { data: message } as MessageEvent<WorkerResponseMessage>;
                            for (const listener of hostListeners) {
                                listener(event);
                            }
                        }, 0);
                    },
                    addEventListener(
                        type: 'message',
                        listener: (event: MessageEvent<WorkerRequestMessage>) => void,
                    ) {
                        if (type === 'message') {
                            workerListeners.add(listener);
                        }
                    },
                };
                workerScope.self = workerScope;
                workerScope.globalThis = workerScope;

                vm.runInNewContext(bundleSource, workerScope, {
                    filename: 'public/workers/combinatorial-solver.js',
                });

                return {
                    postMessage(message: WorkerRequestMessage) {
                        if (terminated) {
                            return;
                        }
                        queueMicrotask(() => {
                            if (terminated) {
                                return;
                            }
                            const event = { data: message } as MessageEvent<WorkerRequestMessage>;
                            for (const listener of workerListeners) {
                                listener(event);
                            }
                        });
                    },
                    addEventListener(type, listener) {
                        if (type === 'message') {
                            hostListeners.add(listener as (event: MessageEvent<WorkerResponseMessage>) => void);
                        }
                    },
                    removeEventListener(type, listener) {
                        if (type === 'message') {
                            hostListeners.delete(listener as (event: MessageEvent<WorkerResponseMessage>) => void);
                        }
                    },
                    terminate() {
                        terminated = true;
                        hostListeners.clear();
                        workerListeners.clear();
                    },
                };
            };

            const bundleRunner = createRunner({
                workerFactory: createIsolatedBundleWorker,
                readyTimeoutMs: 500,
            });

            const input: ResearchLensSolverInput = {
                columns: 8,
                objective: 'max-exp',
                capacityPerObservation: 2,
                magnifyingGlasses: 2,
                opticalMonocles: 0,
                kaleidoscopes: 1,
                kaleidoscopeBoostPercent: 100,
                sharedExpMultiplier: 1,
                sharedInsightMultiplier: 1,
                observations: [
                    {
                        index: 0,
                        eligibleForStudy: true,
                        kaleidoscopeLegal: true,
                        baseExpPerGlassPerHour: 10,
                        localInsightFactor: 1,
                        remainingInsightExp: 100,
                    },
                    {
                        index: 1,
                        eligibleForStudy: true,
                        kaleidoscopeLegal: true,
                        baseExpPerGlassPerHour: 100,
                        localInsightFactor: 1,
                        remainingInsightExp: 100,
                    },
                ],
                baselineLayout: { assignments: [] },
            };

            const outcome = await bundleRunner.run<ResearchLensSolverInput, ResearchLensLayout>({
                solverId: RESEARCH_LENS_SOLVER_ID,
                input,
            });

            expect(outcome.executionMode).toBe('worker');
            expect(outcome.result.converged).toBe(true);
            // 2 Glasses on obs 1 (base 100) + 1 Kaleidoscope on orthogonal neighbor obs 0 (+100%) => 2 * 100 * 2 = 400.
            expect(outcome.result.score).toBe(400);

            const sailingInput: SailingSolverInput = {
                objective: 'island-discovery',
                targetMode: 'single-island',
                targetIslandIndex: 0,
                boatUpgradeTarget: 'most-levels',
                minTravelTimeMinutes: 120,
                arrowheadTierBonus: 0,
                extraChestStacks: 0,
                sailingLevel: 30,
                sharedArtifactAdditive: 0,
                sharedArtifactMultiplier: 1,
                treasureBalances: Array(31).fill(0),
                boats: [
                    {
                        index: 0,
                        baseSpeedWithoutCaptain: 100,
                        baseLootWithoutCaptain: 50,
                        daveyJonesResearchBonus: 1,
                        lootUpgrades: 10,
                        speedUpgrades: 10,
                        lootUpgradeTreasureType: 0,
                        speedUpgradeTreasureType: 0,
                        currentCaptainIndex: 0,
                        currentIslandIndex: 0,
                    },
                    {
                        index: 1,
                        baseSpeedWithoutCaptain: 500,
                        baseLootWithoutCaptain: 50,
                        daveyJonesResearchBonus: 1,
                        lootUpgrades: 10,
                        speedUpgrades: 10,
                        lootUpgradeTreasureType: 0,
                        speedUpgradeTreasureType: 1,
                        currentCaptainIndex: 1,
                        currentIslandIndex: 0,
                    },
                ],
                captains: [
                    {
                        index: 0,
                        label: 'A',
                        level: 5,
                        tier: 1,
                        speedBonus: 100,
                        lootBonus: 0,
                        cloudBonus: 100,
                        artifactBonus: 0,
                        rareChestBonus: 0,
                    },
                    {
                        index: 1,
                        label: 'B',
                        level: 5,
                        tier: 1,
                        speedBonus: 0,
                        lootBonus: 0,
                        cloudBonus: 0,
                        artifactBonus: 0,
                        rareChestBonus: 0,
                    },
                ],
                islands: [
                    {
                        index: 0,
                        name: 'Hidden Isle',
                        distance: 25,
                        discovered: false,
                        discoverProgress: 0,
                        unlockQty: 1000,
                        eligibleArtifactDenominators: [],
                    },
                ],
                baselineLayout: {
                    assignments: [
                        { boatIndex: 0, captainIndex: 0, islandIndex: 0 },
                        { boatIndex: 1, captainIndex: 1, islandIndex: 0 },
                    ],
                },
            };

            const sailingOutcome = await bundleRunner.run<SailingSolverInput, SailingAssignmentLayout>({
                solverId: SAILING_SOLVER_ID,
                input: sailingInput,
            });

            expect(sailingOutcome.executionMode).toBe('worker');
            expect(sailingOutcome.result.converged).toBe(true);
            // Captain A (+100% speed, +100% cloud) on Boat 1 (500) finishes 20 trips of 50 credit in 0.5h -> 1000 / 0.5h = 2000.
            expect(sailingOutcome.result.solution.assignments[1].captainIndex).toBe(0);
            expect(sailingOutcome.result.score).toBe(2000);

            // Verify all 4 Wave 2 solvers are registered and executable inside the isolated worker bundle.
            const shapeInput: ResearchShapeSolverInput = {
                objective: 'custom-pick',
                selectedSquareIndices: [0],
                rotationUnlocked: false,
                rotationStepDegrees: 5,
                shapes: [],
                squares: [],
                productionContext: {
                    nonGridAdditiveExpPercent: 0,
                    nonNode70ExpMultiplierProduct: 1,
                    totalOccurrencesFound: 0,
                    totalObservationLevels: 0,
                    nonGridInsightMultiplierProduct: 1,
                    nonGridKaleidoscopeBoostPercent: 30,
                    lensInput: input,
                    lensLayout: { assignments: [] },
                },
                baselineLayout: { placements: [] },
            };
            const shapeOutcome = await bundleRunner.run<ResearchShapeSolverInput, ResearchShapeLayout>({
                solverId: RESEARCH_SHAPE_SOLVER_ID,
                input: shapeInput,
            });
            expect(shapeOutcome.executionMode).toBe('worker');
            expect(shapeOutcome.result.converged).toBe(true);

            const armoryInput: RoyalArmoryPlacementSolverInput = {
                objective: 'max-production',
                worldFilter: null,
                maxSupportCampsPerWorld: 1,
                maxSavageStrongholdsPerWorld: 1,
                unlockedStationaryRoles: [0],
                orbletRangeBonus: 0,
                guardRangeBonus: 10,
                militaryRankRangeBonus: 0,
                supportCollectionBonus: 0,
                supportExperienceBonus: 0,
                workerCollectionBonus: 0,
                savageCollectionMultiplier: 1,
                militiaClearRatePerHour: 100,
                militiaExperienceEnabled: false,
                outposts: [],
                unbuiltMaps: [],
                resourceNodes: [],
                movableUnits: [],
                baselineLayout: { outposts: [], movableUnits: [] },
            };
            const armoryOutcome = await bundleRunner.run<RoyalArmoryPlacementSolverInput, RoyalArmoryPlacementLayout>({
                solverId: ROYAL_ARMORY_PLACEMENT_SOLVER_ID,
                input: armoryInput,
            });
            expect(armoryOutcome.executionMode).toBe('worker');
            expect(armoryOutcome.result.converged).toBe(true);

            const sneakingInput: SneakingSetupSolverInput = {
                objective: 'max-jade',
                floorMode: 'auto',
                targetFloorIndex: null,
                goldScrollBonus: 0,
                goldQMarkBonus: 0,
                wayOfHasteBonus: 0,
                thickSkinBonus: 0,
                funeralFlowerBonus: 0,
                lootingAmbitionBonus: 0,
                alchemyItemFindActiveMultiplier: 1,
                floors: [],
                twins: [],
                itemPool: [],
                baselineLayout: { assignments: [] },
            };
            const sneakingOutcome = await bundleRunner.run<SneakingSetupSolverInput, SneakingSetupLayout>({
                solverId: SNEAKING_SETUP_SOLVER_ID,
                input: sneakingInput,
            });
            expect(sneakingOutcome.executionMode).toBe('worker');
            expect(sneakingOutcome.result.converged).toBe(true);

            const jellyInput: JellyOperatorSolverInput = {
                objective: 'max-dps',
                unlockedSlots: [43],
                cells: [
                    {
                        index: 0,
                        name: 'Stingcell',
                        unlocked: true,
                        level: 10,
                        tileCount: 1,
                        footprintOffsets: [0],
                        damageCoefficient: 2,
                        attackCooldownCoefficient: 1,
                    },
                ],
                plots: [],
                plotPurchasesLeft: 0,
                maxViruses: 0,
                cellsOfThreeUnlocked: false,
                proximityStimulusPercent: 0,
                cellMutilationPercent: 0,
                immunoWeakeningUnlocked: false,
                criticalConditionUnlocked: false,
                steroidMultiplier: 1,
                organelleSpeedMultiplier: 1.5,
                baseCellDamageMultiplier: 1,
                baseCellSpeedMultiplier: 1,
                timeLimitSeconds: 60,
                currentTargetHp: 100,
                bloodcellGainPerDamage: 1,
                xpPerHit: 1,
                baselineLayout: { placements: [] },
            };
            const jellyOutcome = await bundleRunner.run<JellyOperatorSolverInput, JellyBoardLayout>({
                solverId: JELLY_OPERATOR_SOLVER_ID,
                input: jellyInput,
            });
            expect(jellyOutcome.executionMode).toBe('worker');
            expect(jellyOutcome.result.converged).toBe(true);
            expect(jellyOutcome.result.score).toBeGreaterThan(0);
        });
    });
});
