export interface SolverProgress {
    readonly evaluated: number;
    readonly bestScore: number;
    readonly elapsedMs: number;
    readonly phase?: string;
}

export interface SolverContext {
    /** Allows cancellation from UI interactions or Worker termination. */
    readonly signal?: AbortSignal;
    /** Optional throttled progress callback. */
    readonly onProgress?: (progress: SolverProgress) => void;
    /** Soft wall-clock budget in milliseconds. */
    readonly timeBudgetMs?: number;
    /** Hard iteration ceiling for deterministic tests. */
    readonly maxIterations?: number;
}

export interface SolverResult<TSolution> {
    readonly solution: TSolution;
    readonly score: number;
    readonly baselineScore: number;
    readonly converged: boolean;
    readonly iterations: number;
    readonly elapsedMs: number;
    readonly cancelled: boolean;
}

/**
 * Pure contract for combinatorial optimizers (grid placement, cog layouts, board packing).
 * TInput and TSolution must be plain structured-cloneable data (no Domain class instances)
 * so implementations can run unchanged on the main thread or inside a Web Worker.
 */
export interface CombinatorialSolver<TInput, TSolution> {
    readonly id: string;
    readonly name: string;
    evaluate(input: TInput, solution: TSolution): number;
    solve(
        input: TInput,
        context?: SolverContext,
    ): SolverResult<TSolution> | Promise<SolverResult<TSolution>>;
}
