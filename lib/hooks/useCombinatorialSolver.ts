'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SolverProgress, SolverResult } from '../efficiencyEngine/combinatorialSolver';
import { hashSolverInput, type SolverRunOptions } from '../efficiencyEngine/solverProtocol';
import {
    CombinatorialSolverRunner,
    defaultSolverRunner,
    isSolverCancelledError,
    type SolverExecutionMode,
} from '../efficiencyEngine/solverRunner';

export type SolverStatus = 'idle' | 'running' | 'done' | 'cancelled' | 'error';

export interface UseCombinatorialSolverOptions {
    readonly accountScope?: string | null;
    readonly runOptions?: SolverRunOptions;
    readonly runner?: CombinatorialSolverRunner;
}

export interface UseCombinatorialSolverState<TSolution> {
    readonly status: SolverStatus;
    readonly progress: SolverProgress | null;
    readonly result: SolverResult<TSolution> | null;
    readonly error: string | null;
    readonly executionMode: SolverExecutionMode | null;
    readonly inputHash: string | null;
    readonly run: (overrideOptions?: { readonly bypassCache?: boolean }) => void;
    readonly cancel: () => void;
}

interface ScopedRunState<TSolution> {
    readonly forRunner: CombinatorialSolverRunner | null;
    readonly forScopeKey: string | null;
    readonly runToken: number;
    readonly status: SolverStatus;
    readonly progress: SolverProgress | null;
    readonly result: SolverResult<TSolution> | null;
    readonly error: string | null;
    readonly executionMode: SolverExecutionMode | null;
}

const INITIAL_RUN_STATE: ScopedRunState<never> = {
    forRunner: null,
    forScopeKey: null,
    runToken: 0,
    status: 'idle',
    progress: null,
    result: null,
    error: null,
    executionMode: null,
};

/**
 * React hook for running a registered CombinatorialSolver.
 * Restores cached results immediately and cancels active runs on input, account, or unmount changes.
 */
export function useCombinatorialSolver<TInput, TSolution>(
    solverId: string,
    input: TInput | null | undefined,
    options?: UseCombinatorialSolverOptions,
): UseCombinatorialSolverState<TSolution> {
    const runner = options?.runner ?? defaultSolverRunner;
    const accountScope = options?.accountScope ?? null;
    const runOptions = options?.runOptions;

    const inputHash = useMemo(() => {
        if (input === null || input === undefined) {
            return null;
        }
        return hashSolverInput(solverId, input);
    }, [solverId, input]);

    const scopeKey = useMemo(() => {
        if (inputHash === null) {
            return null;
        }
        return JSON.stringify([accountScope || null, solverId, inputHash]);
    }, [accountScope, solverId, inputHash]);

    const cachedResult = useMemo(() => {
        if (inputHash === null) {
            return undefined;
        }
        return runner.peekCachedResult<TSolution>(solverId, inputHash, accountScope);
    }, [runner, solverId, inputHash, accountScope]);

    const [runState, setRunState] = useState<ScopedRunState<TSolution>>(
        INITIAL_RUN_STATE as ScopedRunState<TSolution>,
    );

    const abortControllerRef = useRef<AbortController | null>(null);
    const activeRunTokenRef = useRef(0);

    // Abort any in-flight run when runner, accountScope, solverId, or inputHash changes, or on unmount.
    useEffect(() => {
        return () => {
            activeRunTokenRef.current += 1;
            abortControllerRef.current?.abort();
            abortControllerRef.current = null;
            setRunState((previous) => (
                previous.status === 'running'
                    ? (INITIAL_RUN_STATE as ScopedRunState<TSolution>)
                    : previous
            ));
        };
    }, [runner, scopeKey]);

    const cancel = useCallback(() => {
        activeRunTokenRef.current += 1;
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;

        setRunState((previous) => {
            if (
                previous.forRunner !== runner
                || previous.forScopeKey !== scopeKey
                || previous.status !== 'running'
            ) {
                return previous;
            }
            return {
                ...previous,
                status: 'cancelled',
                error: null,
            };
        });
    }, [runner, scopeKey]);

    const run = useCallback(
        (overrideOptions?: { readonly bypassCache?: boolean }) => {
            if (input === null || input === undefined || inputHash === null || scopeKey === null) {
                return;
            }

            activeRunTokenRef.current += 1;
            abortControllerRef.current?.abort();

            const runToken = activeRunTokenRef.current;
            const controller = new AbortController();
            abortControllerRef.current = controller;

            setRunState({
                forRunner: runner,
                forScopeKey: scopeKey,
                runToken,
                status: 'running',
                progress: null,
                result: null,
                error: null,
                executionMode: null,
            });

            void runner
                .run<TInput, TSolution>({
                    solverId,
                    input,
                    accountScope,
                    signal: controller.signal,
                    options: runOptions,
                    bypassCache: overrideOptions?.bypassCache,
                    onProgress: (progress) => {
                        if (activeRunTokenRef.current !== runToken) {
                            return;
                        }
                        setRunState((previous) => {
                            if (
                                previous.forRunner !== runner
                                || previous.forScopeKey !== scopeKey
                                || previous.runToken !== runToken
                                || previous.status !== 'running'
                            ) {
                                return previous;
                            }
                            return {
                                ...previous,
                                progress,
                            };
                        });
                    },
                })
                .then((outcome) => {
                    if (activeRunTokenRef.current !== runToken) {
                        return;
                    }
                    if (abortControllerRef.current === controller) {
                        abortControllerRef.current = null;
                    }
                    setRunState({
                        forRunner: runner,
                        forScopeKey: scopeKey,
                        runToken,
                        status: outcome.result.cancelled ? 'cancelled' : 'done',
                        progress: null,
                        result: outcome.result,
                        error: null,
                        executionMode: outcome.executionMode,
                    });
                })
                .catch((error: unknown) => {
                    if (activeRunTokenRef.current !== runToken) {
                        return;
                    }
                    if (abortControllerRef.current === controller) {
                        abortControllerRef.current = null;
                    }

                    if (isSolverCancelledError(error)) {
                        setRunState((previous) => ({
                            ...previous,
                            forRunner: runner,
                            forScopeKey: scopeKey,
                            runToken,
                            status: 'cancelled',
                            error: null,
                        }));
                        return;
                    }

                    const errorMessage = error instanceof Error ? error.message : String(error);
                    setRunState({
                        forRunner: runner,
                        forScopeKey: scopeKey,
                        runToken,
                        status: 'error',
                        progress: null,
                        result: null,
                        error: errorMessage,
                        executionMode: null,
                    });
                });
        },
        [runner, solverId, input, inputHash, scopeKey, accountScope, runOptions],
    );

    const isMatchingScope = runState.forRunner === runner && runState.forScopeKey === scopeKey;

    const effectiveState = useMemo((): Omit<UseCombinatorialSolverState<TSolution>, 'run' | 'cancel'> => {
        if (isMatchingScope && runState.status !== 'idle') {
            return {
                status: runState.status,
                progress: runState.progress,
                result: runState.result,
                error: runState.error,
                executionMode: runState.executionMode,
                inputHash,
            };
        }

        if (inputHash !== null && cachedResult !== undefined) {
            return {
                status: 'done',
                progress: null,
                result: cachedResult,
                error: null,
                executionMode: 'cache',
                inputHash,
            };
        }

        return {
            status: 'idle',
            progress: null,
            result: null,
            error: null,
            executionMode: null,
            inputHash,
        };
    }, [isMatchingScope, runState, inputHash, cachedResult]);

    return {
        ...effectiveState,
        run,
        cancel,
    };
}
