/**
 * Creates a browser Web Worker for combinatorial solvers.
 * Isolated from solverRunner.ts so CommonJS Jest tests never compile import.meta.url.
 *
 * Uses the static `new Worker(new URL(...))` form so Next.js Turbopack compiles
 * solverWorker.ts into a bundled JS worker chunk (`static/chunks/turbopack-worker-*.js`).
 * If a cross-origin CDN assetPrefix causes Worker construction to throw SecurityError,
 * solverRunner.ts catches it and falls back cleanly to main-thread execution.
 */
export function createBrowserSolverWorker(): Worker {
    // @ts-expect-error TS1470: Next.js rewrites import.meta.url when bundling browser worker entries.
    return new Worker(new URL('./solverWorker.ts', import.meta.url), { type: 'module' });
}
