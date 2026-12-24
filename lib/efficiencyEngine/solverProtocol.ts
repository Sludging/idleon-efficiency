import type { SolverProgress, SolverResult } from './combinatorialSolver';

export const DEFAULT_PROGRESS_INTERVAL_MS = 100;

export interface SolverRunOptions {
    readonly timeBudgetMs?: number;
    readonly maxIterations?: number;
    readonly progressIntervalMs?: number;
}

export type WorkerRequestMessage =
    | {
        readonly type: 'run';
        readonly runId: string;
        readonly solverId: string;
        readonly input: unknown;
        readonly options?: SolverRunOptions;
    }
    | {
        readonly type: 'cancel';
        readonly runId: string;
    };

export type WorkerResponseMessage =
    | {
        readonly type: 'ready';
    }
    | {
        readonly type: 'progress';
        readonly runId: string;
        readonly progress: SolverProgress;
    }
    | {
        readonly type: 'result';
        readonly runId: string;
        readonly result: SolverResult<unknown>;
    }
    | {
        readonly type: 'error';
        readonly runId: string;
        readonly message: string;
        readonly cancelled?: boolean;
    };

const FNV_OFFSET_BASIS_64 = BigInt('0xcbf29ce484222325');
const FNV_PRIME_64 = BigInt('0x100000001b3');
const FNV_MASK_64 = BigInt('0xffffffffffffffff');

const utf8Encoder = new TextEncoder();

/**
 * Serializes plain JSON-like values, dates, and typed arrays into canonical JSON.
 * Object keys are sorted recursively so equivalent inputs produce identical strings.
 */
export function canonicalJsonStringify(value: unknown): string {
    if (value === null || value === undefined) {
        return 'null';
    }

    if (typeof value === 'boolean' || typeof value === 'string') {
        return JSON.stringify(value);
    }

    if (typeof value === 'number') {
        if (!Number.isFinite(value)) {
            return 'null';
        }
        return Object.is(value, -0) ? '0' : JSON.stringify(value);
    }

    if (typeof value === 'bigint') {
        return JSON.stringify(value.toString());
    }

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? 'null' : JSON.stringify(value.toISOString());
    }

    if (Array.isArray(value)) {
        const items = value.map((item) => (
            item === undefined ? 'null' : canonicalJsonStringify(item)
        ));
        return `[${items.join(',')}]`;
    }

    if (ArrayBuffer.isView(value)) {
        if (value instanceof DataView) {
            const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
            return canonicalJsonStringify(Array.from(bytes));
        }
        const numericView = Array.from(value as unknown as ArrayLike<number | bigint>);
        return canonicalJsonStringify(numericView);
    }

    if (typeof value === 'object') {
        const record = value as Record<string, unknown>;
        const sortedKeys = Object.keys(record).sort();
        const entries: string[] = [];

        for (const key of sortedKeys) {
            const entryValue = record[key];
            if (entryValue === undefined) {
                continue;
            }
            entries.push(`${JSON.stringify(key)}:${canonicalJsonStringify(entryValue)}`);
        }

        return `{${entries.join(',')}}`;
    }

    return 'null';
}

/**
 * Computes a 64-bit FNV-1a lowercase hex digest over UTF-8 bytes.
 */
export function fnv1a64Hex(text: string): string {
    const bytes = utf8Encoder.encode(text);
    let hash = FNV_OFFSET_BASIS_64;

    for (let index = 0; index < bytes.length; index++) {
        hash ^= BigInt(bytes[index]);
        hash = (hash * FNV_PRIME_64) & FNV_MASK_64;
    }

    return hash.toString(16).padStart(16, '0');
}

/**
 * Computes a stable input digest scoped to a solver ID.
 * Plain objects with identical keys in different orders produce the same hash.
 */
export function hashSolverInput(solverId: string, input: unknown): string {
    const canonicalPayload = canonicalJsonStringify([solverId, input === undefined ? null : input]);
    return fnv1a64Hex(canonicalPayload);
}
