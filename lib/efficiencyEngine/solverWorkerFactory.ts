/**
 * Creates a browser Web Worker for combinatorial solvers.
 * Isolated from solverRunner.ts so CommonJS Jest tests never compile import.meta.url.
 */
export function createBrowserSolverWorker(): Worker {
    try {
        // Use the static `new Worker(new URL(...))` form so Next.js bundles solverWorker.ts as a worker chunk.
        // @ts-expect-error TS1470: Next.js rewrites import.meta.url when bundling browser worker entries.
        return new Worker(new URL('./solverWorker.ts', import.meta.url), { type: 'module' });
    } catch (error) {
        // Cross-origin CDN assetPrefix builds throw SecurityError on direct Worker construction.
        const isSecurityError = error instanceof Error && error.name === 'SecurityError';
        if (!isSecurityError) {
            throw error;
        }

        // Bootstrap via a same-origin module Blob that imports the compiled worker chunk.
        // @ts-expect-error TS1470: Next.js rewrites import.meta.url when bundling browser worker entries.
        const workerUrl = new URL('./solverWorker.ts', import.meta.url);
        const shimSource = `import ${JSON.stringify(workerUrl.href)};`;
        const blob = new Blob([shimSource], { type: 'text/javascript' });
        const blobUrl = URL.createObjectURL(blob);

        try {
            const worker = new Worker(blobUrl, { type: 'module' });
            let revoked = false;
            const revokeBlobUrl = () => {
                if (revoked) {
                    return;
                }
                revoked = true;
                worker.removeEventListener('message', revokeBlobUrl);
                worker.removeEventListener('error', revokeBlobUrl);
                URL.revokeObjectURL(blobUrl);
            };

            const originalTerminate = worker.terminate.bind(worker);
            worker.terminate = () => {
                revokeBlobUrl();
                originalTerminate();
            };

            worker.addEventListener('message', revokeBlobUrl);
            worker.addEventListener('error', revokeBlobUrl);
            return worker;
        } catch (blobError) {
            URL.revokeObjectURL(blobUrl);
            throw blobError;
        }
    }
}
