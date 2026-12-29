"use client";

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { SolverResult } from "../efficiencyEngine/combinatorialSolver";
import type { SolverExecutionMode } from "../efficiencyEngine/solverRunner";
import type { SolverStatus } from "./useCombinatorialSolver";

export interface PinnedSolverPlan<TSolution> {
    readonly scopeKey: string;
    readonly solution: TSolution;
    readonly converged: boolean;
    readonly initialMoveCount: number;
    readonly solvedAt: number;
}

export interface UsePinnedSolverPlanOptions<TSolution> {
    /** Unique sessionStorage namespace prefix for this optimizer (e.g. "ie:sailing-optimizer-plan:v1:"). */
    readonly storagePrefix: string;
    /** Keyed ONLY on explicit user settings + account scope (never save timestamp, layout, or balances). */
    readonly scopeKey: string;
    /** Live status from useCombinatorialSolver. */
    readonly status: SolverStatus;
    /** Live result from useCombinatorialSolver. */
    readonly result: SolverResult<TSolution> | null;
    /** Live executionMode from useCombinatorialSolver; cache hits do not resurrect cleared plans. */
    readonly executionMode?: SolverExecutionMode | null;
    /** Whether solver input is currently ready. */
    readonly hasInput: boolean;
    /** Counts how many moves differ from the current save when a plan is freshly pinned. */
    readonly countMoves: (solution: TSolution) => number;
    /** Checks whether a persisted plan is still valid for the current save state. */
    readonly isCompatible: (solution: TSolution) => boolean;
    /** Optional runtime check for validating parsed JSON from sessionStorage. */
    readonly isValidSolution?: (value: unknown) => value is TSolution;
}

export interface UsePinnedSolverPlanResult<TSolution> {
    /** Active pinned plan for the current scopeKey if compatible with the live save, else null. */
    readonly activePlan: PinnedSolverPlan<TSolution> | null;
    /** Clears the pinned plan for the current scopeKey from memory and sessionStorage. */
    readonly clearPlan: () => void;
    /** Manually pins a solution for the current scopeKey. */
    readonly pinSolution: (solution: TSolution, converged: boolean) => void;
}

const memoryCache = new Map<string, PinnedSolverPlan<unknown> | null>();
const listeners = new Set<() => void>();

function emitChange(): void {
    for (const listener of listeners) {
        listener();
    }
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getServerSnapshot(): null {
    return null;
}

function loadFromStorage<TSolution>(
    storageKey: string,
    scopeKey: string,
    isValidSolution?: (value: unknown) => value is TSolution,
): PinnedSolverPlan<TSolution> | null {
    if (typeof window === "undefined") {
        return null;
    }
    try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw) as Partial<PinnedSolverPlan<unknown>> & { layout?: unknown };
        // Support legacy Sailing plans saved under `layout` before unifying on `solution`.
        const rawSolution = parsed.solution !== undefined ? parsed.solution : parsed.layout;
        if (
            parsed
            && parsed.scopeKey === scopeKey
            && rawSolution !== undefined
            && (!isValidSolution || isValidSolution(rawSolution))
        ) {
            return {
                scopeKey: parsed.scopeKey,
                solution: rawSolution as TSolution,
                converged: Boolean(parsed.converged),
                initialMoveCount: typeof parsed.initialMoveCount === "number" ? parsed.initialMoveCount : 0,
                solvedAt: typeof parsed.solvedAt === "number" ? parsed.solvedAt : 0,
            };
        }
    } catch {
        // Ignore unavailable or malformed sessionStorage.
    }
    return null;
}

function getSnapshot<TSolution>(
    storageKey: string,
    scopeKey: string,
    isValidSolution?: (value: unknown) => value is TSolution,
): PinnedSolverPlan<TSolution> | null {
    if (memoryCache.has(storageKey)) {
        return (memoryCache.get(storageKey) as PinnedSolverPlan<TSolution> | null) ?? null;
    }
    const loaded = loadFromStorage<TSolution>(storageKey, scopeKey, isValidSolution);
    memoryCache.set(storageKey, loaded);
    return loaded;
}

function saveToStorage<TSolution>(storageKey: string, plan: PinnedSolverPlan<TSolution>): void {
    memoryCache.set(storageKey, plan);
    if (typeof window !== "undefined") {
        try {
            window.sessionStorage.setItem(storageKey, JSON.stringify(plan));
        } catch {
            // Ignore quota or privacy-mode storage errors.
        }
    }
    emitChange();
}

function clearFromStorage(storageKey: string): void {
    memoryCache.set(storageKey, null);
    if (typeof window !== "undefined") {
        try {
            window.sessionStorage.removeItem(storageKey);
        } catch {
            // Ignore storage errors.
        }
    }
    emitChange();
}

/**
 * Pins completed combinatorial solver recommendations in memory + sessionStorage,
 * keyed only on explicit user settings + account scope so plans survive cloud save
 * refreshes, tab switches, and page reloads while ticking off applied moves live.
 */
export function usePinnedSolverPlan<TSolution>({
    storagePrefix,
    scopeKey,
    status,
    result,
    executionMode,
    hasInput,
    countMoves,
    isCompatible,
    isValidSolution,
}: UsePinnedSolverPlanOptions<TSolution>): UsePinnedSolverPlanResult<TSolution> {
    const storageKey = `${storagePrefix}${scopeKey}`;

    const pinnedPlan = useSyncExternalStore(
        subscribe,
        () => getSnapshot<TSolution>(storageKey, scopeKey, isValidSolution),
        getServerSnapshot,
    );

    const lastSavedResultRef = useRef<object | null>(null);

    useEffect(() => {
        if (
            status === "done"
            && executionMode !== "cache"
            && result
            && !result.cancelled
            && hasInput
            && result !== lastSavedResultRef.current
        ) {
            lastSavedResultRef.current = result;
            const nextPlan: PinnedSolverPlan<TSolution> = {
                scopeKey,
                solution: result.solution,
                converged: result.converged,
                initialMoveCount: countMoves(result.solution),
                solvedAt: Date.now(),
            };
            saveToStorage(storageKey, nextPlan);
        }
    }, [status, executionMode, result, hasInput, scopeKey, storageKey, countMoves]);

    const activePlan = useMemo(() => {
        if (!hasInput || !pinnedPlan || pinnedPlan.scopeKey !== scopeKey) {
            return null;
        }
        return isCompatible(pinnedPlan.solution) ? pinnedPlan : null;
    }, [hasInput, pinnedPlan, scopeKey, isCompatible]);

    const clearPlan = useCallback(() => {
        clearFromStorage(storageKey);
    }, [storageKey]);

    const pinSolution = useCallback(
        (solution: TSolution, converged: boolean) => {
            const nextPlan: PinnedSolverPlan<TSolution> = {
                scopeKey,
                solution,
                converged,
                initialMoveCount: countMoves(solution),
                solvedAt: Date.now(),
            };
            saveToStorage(storageKey, nextPlan);
        },
        [scopeKey, storageKey, countMoves],
    );

    return {
        activePlan,
        clearPlan,
        pinSolution,
    };
}
