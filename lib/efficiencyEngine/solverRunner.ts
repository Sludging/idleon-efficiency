import type { SolverProgress, SolverResult } from './combinatorialSolver';
import {
    DEFAULT_PROGRESS_INTERVAL_MS,
    hashSolverInput,
    type SolverRunOptions,
    type WorkerRequestMessage,
    type WorkerResponseMessage,
} from './solverProtocol';
import { getCombinatorialSolver } from './solverRegistry';

export const DEFAULT_CACHE_MAX_ENTRIES = 32;
export const DEFAULT_READY_TIMEOUT_MS = 1500;
export const DEFAULT_CANCEL_TERMINATE_TIMEOUT_MS = 250;

export type SolverExecutionMode = 'worker' | 'main-thread' | 'cache';

export interface WorkerLike {
    postMessage(message: WorkerRequestMessage): void;
    terminate(): void;
    addEventListener(
        type: 'message',
        listener: (event: MessageEvent<WorkerResponseMessage>) => void,
    ): void;
    addEventListener(
        type: 'error',
        listener: (event: Event) => void,
    ): void;
    removeEventListener(
        type: 'message',
        listener: (event: MessageEvent<WorkerResponseMessage>) => void,
    ): void;
    removeEventListener(
        type: 'error',
        listener: (event: Event) => void,
    ): void;
}

export interface SolverRunRequest<TInput> {
    readonly solverId: string;
    readonly input: TInput;
    readonly accountScope?: string | null;
    readonly signal?: AbortSignal;
    readonly onProgress?: (progress: SolverProgress) => void;
    readonly options?: SolverRunOptions;
    readonly bypassCache?: boolean;
}

export interface SolverRunOutcome<TSolution> {
    readonly result: SolverResult<TSolution>;
    readonly executionMode: SolverExecutionMode;
    readonly inputHash: string;
}

export interface CombinatorialSolverRunnerOptions {
    readonly workerFactory?: () => WorkerLike | Promise<WorkerLike>;
    readonly readyTimeoutMs?: number;
    readonly cancelTerminateTimeoutMs?: number;
    readonly cache?: SolverResultCache;
}

export class SolverCancelledError extends Error {
    constructor(message: string = 'Solver run was cancelled') {
        super(message);
        this.name = 'AbortError';
    }
}

export function isSolverCancelledError(error: unknown): boolean {
    if (error instanceof SolverCancelledError) {
        return true;
    }
    return error instanceof Error && error.name === 'AbortError';
}

/**
 * In-memory LRU cache for completed combinatorial solver results.
 * Never writes to localStorage and never stores cancelled runs.
 */
export class SolverResultCache {
    private readonly maxEntries: number;
    private readonly entries = new Map<string, SolverResult<unknown>>();

    constructor(maxEntries: number = DEFAULT_CACHE_MAX_ENTRIES) {
        this.maxEntries = Math.max(0, maxEntries);
    }

    static buildKey(
        accountScope: string | null | undefined,
        solverId: string,
        inputHash: string,
    ): string {
        return JSON.stringify([accountScope || null, solverId, inputHash]);
    }

    /** Reads a cached entry without mutating LRU order (safe during React render). */
    peek<TSolution>(key: string): SolverResult<TSolution> | undefined {
        return this.entries.get(key) as SolverResult<TSolution> | undefined;
    }

    get<TSolution>(key: string): SolverResult<TSolution> | undefined {
        const existing = this.entries.get(key);
        if (existing === undefined) {
            return undefined;
        }

        // Refresh recency order for LRU eviction.
        this.entries.delete(key);
        this.entries.set(key, existing);
        return existing as SolverResult<TSolution>;
    }

    set<TSolution>(key: string, result: SolverResult<TSolution>): void {
        if (result.cancelled || this.maxEntries <= 0) {
            return;
        }

        if (this.entries.has(key)) {
            this.entries.delete(key);
        } else if (this.entries.size >= this.maxEntries) {
            const oldestKey = this.entries.keys().next().value;
            if (oldestKey !== undefined) {
                this.entries.delete(oldestKey);
            }
        }

        this.entries.set(key, result);
    }

    delete(key: string): boolean {
        return this.entries.delete(key);
    }

    clear(): void {
        this.entries.clear();
    }

    get size(): number {
        return this.entries.size;
    }
}

interface PendingWorkerRun {
    readonly onProgress?: (progress: SolverProgress) => void;
    readonly resolve: (result: SolverResult<unknown>) => void;
    readonly reject: (error: Error) => void;
    readonly cleanup: () => void;
}

interface WorkerSession {
    readonly worker: WorkerLike;
    readonly activeRuns: Map<string, PendingWorkerRun>;
    readonly onMessage: (event: MessageEvent<WorkerResponseMessage>) => void;
    readonly onError: (event: Event) => void;
    retired: boolean;
    terminated: boolean;
}

async function createDefaultBrowserWorker(): Promise<WorkerLike> {
    const factoryModule = await import('./solverWorkerFactory.js');
    return factoryModule.createBrowserSolverWorker();
}

function yieldToMacrotask(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) {
        return Promise.reject(new SolverCancelledError());
    }

    return new Promise<void>((resolve, reject) => {
        const onAbort = () => {
            clearTimeout(timer);
            reject(new SolverCancelledError());
        };

        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, 0);

        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
    if (!signal) {
        return promise;
    }
    if (signal.aborted) {
        return Promise.reject(new SolverCancelledError());
    }

    return new Promise<T>((resolve, reject) => {
        const onAbort = () => {
            reject(new SolverCancelledError());
        };

        signal.addEventListener('abort', onAbort, { once: true });
        promise.then(
            (value) => {
                signal.removeEventListener('abort', onAbort);
                resolve(value);
            },
            (error) => {
                signal.removeEventListener('abort', onAbort);
                reject(error);
            },
        );
    });
}

function safeTerminateWorker(worker: WorkerLike | null): void {
    if (!worker) {
        return;
    }
    try {
        worker.terminate();
    } catch {
        // Ignore teardown errors from already-closed workers.
    }
}

/**
 * Runs registered combinatorial solvers in a Web Worker when available.
 * Falls back to main-thread execution when Worker startup fails or outside a browser.
 */
export class CombinatorialSolverRunner {
    private readonly workerFactory?: () => WorkerLike | Promise<WorkerLike>;
    private readonly readyTimeoutMs: number;
    private readonly cancelTerminateTimeoutMs: number;
    private readonly cache: SolverResultCache;

    private currentSession: WorkerSession | null = null;
    private readonly liveSessions = new Set<WorkerSession>();
    private workerReadyPromise: Promise<WorkerSession | null> | null = null;
    private cancelPendingHandshake: (() => void) | null = null;
    private lifecycleGeneration = 0;
    private workerUnavailable = false;
    private runCounter = 0;

    constructor(options: CombinatorialSolverRunnerOptions = {}) {
        this.workerFactory = options.workerFactory;
        this.readyTimeoutMs = options.readyTimeoutMs ?? DEFAULT_READY_TIMEOUT_MS;
        this.cancelTerminateTimeoutMs = options.cancelTerminateTimeoutMs ?? DEFAULT_CANCEL_TERMINATE_TIMEOUT_MS;
        this.cache = options.cache ?? new SolverResultCache();
    }

    /** Reads a cached result without mutating LRU order. */
    peekCachedResult<TSolution>(
        solverId: string,
        inputHash: string,
        accountScope?: string | null,
    ): SolverResult<TSolution> | undefined {
        const cacheKey = SolverResultCache.buildKey(accountScope, solverId, inputHash);
        return this.cache.peek<TSolution>(cacheKey);
    }

    getCachedResult<TSolution>(
        solverId: string,
        inputHash: string,
        accountScope?: string | null,
    ): SolverResult<TSolution> | undefined {
        const cacheKey = SolverResultCache.buildKey(accountScope, solverId, inputHash);
        return this.cache.get<TSolution>(cacheKey);
    }

    clearCache(): void {
        this.cache.clear();
    }

    dispose(): void {
        this.lifecycleGeneration += 1;

        if (this.cancelPendingHandshake) {
            const abortHandshake = this.cancelPendingHandshake;
            this.cancelPendingHandshake = null;
            abortHandshake();
        }
        this.workerReadyPromise = null;

        const sessions = Array.from(this.liveSessions);
        for (const session of sessions) {
            this.terminateSession(session, new SolverCancelledError('Solver runner was disposed'));
        }
        this.currentSession = null;
    }

    async run<TInput, TSolution>(
        request: SolverRunRequest<TInput>,
    ): Promise<SolverRunOutcome<TSolution>> {
        const inputHash = hashSolverInput(request.solverId, request.input);
        const cacheKey = SolverResultCache.buildKey(request.accountScope, request.solverId, inputHash);

        if (!request.bypassCache) {
            const cached = this.cache.get<TSolution>(cacheKey);
            if (cached !== undefined) {
                return {
                    result: cached,
                    executionMode: 'cache',
                    inputHash,
                };
            }
        }

        if (request.signal?.aborted) {
            throw new SolverCancelledError();
        }

        const session = await raceWithAbort(this.ensureReadySession(), request.signal);

        if (request.signal?.aborted) {
            throw new SolverCancelledError();
        }

        if (session && !session.terminated && !session.retired) {
            const result = await this.runInSession<TInput, TSolution>(session, request);
            if (!result.cancelled) {
                this.cache.set(cacheKey, result);
            }
            return {
                result,
                executionMode: 'worker',
                inputHash,
            };
        }

        const result = await this.runOnMainThread<TInput, TSolution>(request);
        if (!result.cancelled) {
            this.cache.set(cacheKey, result);
        }
        return {
            result,
            executionMode: 'main-thread',
            inputHash,
        };
    }

    private canUseWorker(): boolean {
        if (this.workerUnavailable) {
            return false;
        }
        if (this.workerFactory) {
            return true;
        }
        return typeof window !== 'undefined' && typeof Worker !== 'undefined';
    }

    private async ensureReadySession(): Promise<WorkerSession | null> {
        if (!this.canUseWorker()) {
            return null;
        }

        if (this.currentSession && !this.currentSession.retired && !this.currentSession.terminated) {
            return this.currentSession;
        }

        if (this.workerReadyPromise) {
            return this.workerReadyPromise;
        }

        const generation = this.lifecycleGeneration;
        const startupPromise = this.spawnAndHandshakeSession(generation).finally(() => {
            if (this.workerReadyPromise === startupPromise) {
                this.workerReadyPromise = null;
            }
        });

        this.workerReadyPromise = startupPromise;
        return startupPromise;
    }

    private async spawnAndHandshakeSession(generation: number): Promise<WorkerSession | null> {
        let candidate: WorkerLike;

        try {
            const factory = this.workerFactory ?? createDefaultBrowserWorker;
            candidate = await factory();
        } catch {
            if (this.lifecycleGeneration === generation) {
                this.workerUnavailable = true;
            }
            return null;
        }

        if (this.lifecycleGeneration !== generation) {
            safeTerminateWorker(candidate);
            return null;
        }

        const readyOutcome = await new Promise<'ready' | 'failed' | 'disposed'>((resolve) => {
            let settled = false;

            const finish = (status: 'ready' | 'failed' | 'disposed') => {
                if (settled) {
                    return;
                }
                settled = true;
                clearTimeout(readyTimer);
                if (this.cancelPendingHandshake === onDisposed) {
                    this.cancelPendingHandshake = null;
                }
                candidate.removeEventListener('message', onStartupMessage);
                candidate.removeEventListener('error', onStartupError);
                resolve(status);
            };

            const onDisposed = () => {
                safeTerminateWorker(candidate);
                finish('disposed');
            };

            const onStartupMessage = (event: MessageEvent<WorkerResponseMessage>) => {
                if (event.data?.type === 'ready') {
                    finish('ready');
                }
            };

            const onStartupError = () => {
                finish('failed');
            };

            const readyTimer = setTimeout(() => {
                finish('failed');
            }, this.readyTimeoutMs);

            this.cancelPendingHandshake = onDisposed;
            candidate.addEventListener('message', onStartupMessage);
            candidate.addEventListener('error', onStartupError);
        });

        if (readyOutcome === 'disposed' || this.lifecycleGeneration !== generation) {
            safeTerminateWorker(candidate);
            return null;
        }

        if (readyOutcome !== 'ready') {
            safeTerminateWorker(candidate);
            this.workerUnavailable = true;
            return null;
        }

        const session = this.createSession(candidate);
        this.currentSession = session;
        return session;
    }

    private createSession(worker: WorkerLike): WorkerSession {
        const session: WorkerSession = {
            worker,
            activeRuns: new Map<string, PendingWorkerRun>(),
            onMessage: (event: MessageEvent<WorkerResponseMessage>) => {
                const message = event.data;
                if (!message || message.type === 'ready') {
                    return;
                }

                const pending = session.activeRuns.get(message.runId);
                if (!pending) {
                    return;
                }

                if (message.type === 'progress') {
                    pending.onProgress?.(message.progress);
                    return;
                }

                session.activeRuns.delete(message.runId);
                pending.cleanup();

                if (message.type === 'result') {
                    pending.resolve(message.result);
                } else if (message.type === 'error') {
                    pending.reject(
                        message.cancelled
                            ? new SolverCancelledError(message.message)
                            : new Error(message.message),
                    );
                }

                // Clean up retired workers once all their in-flight runs have settled.
                if (session.retired && session.activeRuns.size === 0) {
                    this.terminateSession(session);
                }
            },
            onError: () => {
                this.terminateSession(
                    session,
                    new Error('Solver worker encountered an unexpected error'),
                );
            },
            retired: false,
            terminated: false,
        };

        this.liveSessions.add(session);
        worker.addEventListener('message', session.onMessage);
        worker.addEventListener('error', session.onError);
        return session;
    }

    private terminateSession(session: WorkerSession, rejectionError?: Error): void {
        if (session.terminated) {
            return;
        }

        session.terminated = true;
        session.retired = true;
        if (this.currentSession === session) {
            this.currentSession = null;
        }
        this.liveSessions.delete(session);

        session.worker.removeEventListener('message', session.onMessage);
        session.worker.removeEventListener('error', session.onError);
        safeTerminateWorker(session.worker);

        const pendingRuns = Array.from(session.activeRuns.values());
        session.activeRuns.clear();

        if (rejectionError) {
            for (const pending of pendingRuns) {
                pending.cleanup();
                pending.reject(rejectionError);
            }
        } else {
            for (const pending of pendingRuns) {
                pending.cleanup();
            }
        }
    }

    private runInSession<TInput, TSolution>(
        session: WorkerSession,
        request: SolverRunRequest<TInput>,
    ): Promise<SolverResult<TSolution>> {
        const runId = `solver-run-${++this.runCounter}`;

        return new Promise<SolverResult<TSolution>>((resolve, reject) => {
            let cancelTimer: ReturnType<typeof setTimeout> | null = null;

            const cleanup = () => {
                if (cancelTimer !== null) {
                    clearTimeout(cancelTimer);
                    cancelTimer = null;
                }
                request.signal?.removeEventListener('abort', onAbort);
            };

            const onAbort = () => {
                const pending = session.activeRuns.get(runId);
                if (!pending) {
                    return;
                }

                // Retire this session immediately so any new run spawns a clean worker
                // and cannot be affected by this session's cancel timeout.
                session.retired = true;
                if (this.currentSession === session) {
                    this.currentSession = null;
                }

                try {
                    session.worker.postMessage({ type: 'cancel', runId });
                } catch {
                    session.activeRuns.delete(runId);
                    pending.cleanup();
                    this.terminateSession(
                        session,
                        new Error('Solver worker was terminated during cancellation'),
                    );
                    pending.reject(new SolverCancelledError('Solver worker closed during cancellation'));
                    return;
                }

                cancelTimer = setTimeout(() => {
                    const stillPending = session.activeRuns.get(runId);
                    if (!stillPending) {
                        return;
                    }

                    session.activeRuns.delete(runId);
                    stillPending.cleanup();

                    // Terminate this retired hung worker without affecting newer sessions.
                    this.terminateSession(
                        session,
                        new Error('Solver worker was terminated during cancellation'),
                    );
                    stillPending.reject(new SolverCancelledError('Solver worker terminated after cancel timeout'));
                }, this.cancelTerminateTimeoutMs);
            };

            session.activeRuns.set(runId, {
                onProgress: request.onProgress,
                resolve: (result) => resolve(result as SolverResult<TSolution>),
                reject,
                cleanup,
            });

            if (request.signal) {
                request.signal.addEventListener('abort', onAbort, { once: true });
            }

            try {
                session.worker.postMessage({
                    type: 'run',
                    runId,
                    solverId: request.solverId,
                    input: request.input,
                    options: request.options,
                });
            } catch (error) {
                session.activeRuns.delete(runId);
                cleanup();
                reject(error instanceof Error ? error : new Error(String(error)));
            }
        });
    }

    private async runOnMainThread<TInput, TSolution>(
        request: SolverRunRequest<TInput>,
    ): Promise<SolverResult<TSolution>> {
        const solver = getCombinatorialSolver<TInput, TSolution>(request.solverId);
        if (!solver) {
            throw new Error(`Unknown combinatorial solver: ${request.solverId}`);
        }

        await yieldToMacrotask(request.signal);

        const progressIntervalMs = Math.max(
            0,
            request.options?.progressIntervalMs ?? DEFAULT_PROGRESS_INTERVAL_MS,
        );
        let lastProgressAt = -Infinity;
        const onProgress = request.onProgress;

        const throttledOnProgress = onProgress
            ? (progress: SolverProgress): void => {
                if (request.signal?.aborted) {
                    return;
                }

                const now = Date.now();
                if (progressIntervalMs > 0 && now - lastProgressAt < progressIntervalMs) {
                    return;
                }

                lastProgressAt = now;
                onProgress(progress);
            }
            : undefined;

        return solver.solve(request.input, {
            signal: request.signal,
            onProgress: throttledOnProgress,
            timeBudgetMs: request.options?.timeBudgetMs,
            maxIterations: request.options?.maxIterations,
        });
    }
}

export const defaultSolverRunner = new CombinatorialSolverRunner();

export function runCombinatorialSolver<TInput, TSolution>(
    request: SolverRunRequest<TInput>,
): Promise<SolverRunOutcome<TSolution>> {
    return defaultSolverRunner.run<TInput, TSolution>(request);
}
