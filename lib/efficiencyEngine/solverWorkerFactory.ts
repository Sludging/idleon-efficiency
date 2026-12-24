import { SOLVER_WORKER_URL } from './solverWorkerUrl.generated';

/**
 * Creates a same-origin browser Web Worker for combinatorial solvers.
 *
 * Loads the self-contained worker bundle emitted into `public/workers/` by
 * `scripts/build-solver-worker.cjs`. Serving from `public/` keeps the worker
 * on the page origin even when production or preview builds set a cross-origin
 * CDN `assetPrefix`, avoiding browser `SecurityError` failures on `new Worker(...)`.
 */
export function createBrowserSolverWorker(): Worker {
    return new Worker(SOLVER_WORKER_URL);
}
