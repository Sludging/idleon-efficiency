import type {
    AllCapabilities,
    CapabilityId,
    DomainKey,
    DomainRegistry,
} from "../pipeline/capabilities";

const RAW_TARGET = Symbol("pipeline.rawTarget");
const OWNER_TARGET = Symbol("pipeline.ownerTarget");
const MAP_MUTATORS = new Set<PropertyKey>(["set", "delete", "clear"]);
const SET_MUTATORS = new Set<PropertyKey>(["add", "delete", "clear"]);
const ARRAY_MUTATORS = new Set<PropertyKey>([
    "copyWithin", "fill", "pop", "push", "reverse", "shift", "sort", "splice", "unshift",
]);

/** Shared read-only build metadata passed to declared calculation steps. */
export interface StepContext {
    readonly optionListAccount: readonly (string | number)[];
    readonly serverVars: Readonly<Record<string, unknown>>;
    readonly timeAway: Readonly<Record<string, number>>;
    readonly rawData: Readonly<Record<string, unknown>>;
    readonly nowMs: number;
    readonly lastUpdatedMs: number;
    readonly charCount: number;
    readonly playerNames: readonly string[];
}

/** Narrow dependency accessor constrained to the capabilities listed in `requires`. */
export interface StepDependencies<TRequires extends readonly CapabilityId[]> {
    get<K extends TRequires[number]>(id: K): Readonly<AllCapabilities[K]>;
}

/** Declared calculation step that reads settled inputs and writes only to `owner`. */
export interface CalculationStep<
    TId extends CapabilityId = CapabilityId,
    TOwner extends DomainKey = DomainKey,
    TRequires extends readonly CapabilityId[] = readonly CapabilityId[],
> {
    readonly id: TId;
    readonly owner: TOwner;
    readonly requires: TRequires;
    readonly run: (
        owner: DomainRegistry[TOwner],
        deps: StepDependencies<TRequires>,
        context: StepContext,
    ) => AllCapabilities[TId];
    readonly fallback?: (owner: DomainRegistry[TOwner]) => AllCapabilities[TId];
}

export interface CompilePipelineOptions {
    readonly compareReady?: (
        left: CalculationStep<any, any, any>,
        right: CalculationStep<any, any, any>,
    ) => number;
}

export interface CompiledPipeline {
    readonly orderedSteps: readonly CalculationStep<any, any, any>[];
    readonly initialCapabilities: ReadonlySet<string>;
    readonly stepRequiresById: ReadonlyMap<string, ReadonlySet<string>>;
}

export interface ExecutePipelineOptions {
    readonly failOnStepError?: boolean;
    readonly onStepError?: (stepKey: string, error: unknown) => void;
    /** Enables the test-time read/write contract Proxy. Defaults to true only in test mode. */
    readonly guardMode?: boolean;
}

export interface PipelineExecutionResult {
    readonly failedSteps: string[];
    readonly capabilities: Map<string, unknown>;
}

/** Declares a typed calculation step with compile-time dependency verification. */
export const defineStep = <
    const TId extends CapabilityId,
    const TOwner extends DomainKey,
    const TRequires extends readonly CapabilityId[],
>(config: CalculationStep<TId, TOwner, TRequires>): CalculationStep<TId, TOwner, TRequires> => config;

/** Any settled capability value owned by `K` (either full domain or a staged view). */
export type DomainCapabilityValue<K extends DomainKey> =
    | Readonly<DomainRegistry[K]>
    | Readonly<AllCapabilities[Extract<CapabilityId, `${K}.${string}`>]>;

/** Typed record mapping selected domain keys to their settled domain or stage capability types. */
export type DomainDataRecord<K extends DomainKey = DomainKey> = {
    readonly [P in K]: DomainCapabilityValue<P>;
};

/**
 * Builds a domain-keyed Map for large legacy multi-domain sinks while type-checking
 * every domain key against DomainRegistry and every value against its declared type.
 */
export const createDomainDataMap = <K extends DomainKey>(
    domains: DomainDataRecord<K>,
    extras?: Readonly<Record<string, unknown>>,
): Map<string, any> => {
    const map = new Map<string, any>();
    for (const [key, value] of Object.entries(domains)) {
        map.set(key, value);
    }
    if (extras) {
        for (const [key, value] of Object.entries(extras)) {
            map.set(key, value);
        }
    }
    return map;
};

const isObject = (value: unknown): value is object =>
    value !== null && typeof value === "object";

const unwrapDirectProxy = (value: object): object => {
    const raw = (value as Record<PropertyKey, unknown>)[RAW_TARGET]
        ?? (value as Record<PropertyKey, unknown>)[OWNER_TARGET];
    return (raw !== undefined ? raw : value) as object;
};

const unwrapProxy = <T>(value: T, cache?: WeakMap<object, unknown>): T => {
    if (!isObject(value)) {
        return value;
    }
    const raw = unwrapDirectProxy(value);
    if (raw !== value) {
        return raw as T;
    }
    if (cache?.has(value)) {
        return cache.get(value) as T;
    }
    if (Array.isArray(value)) {
        const seen = cache ?? new WeakMap<object, unknown>();
        let changed = false;
        const next = value.map(item => {
            const unwrapped = unwrapProxy(item, seen);
            if (unwrapped !== item) {
                changed = true;
            }
            return unwrapped;
        });
        const result = (changed ? next : value) as T;
        seen.set(value, result);
        return result;
    }
    if (value instanceof Map) {
        const seen = cache ?? new WeakMap<object, unknown>();
        let changed = false;
        const entries: [unknown, unknown][] = [];
        for (const [k, v] of value.entries()) {
            const uk = unwrapProxy(k, seen);
            const uv = unwrapProxy(v, seen);
            if (uk !== k || uv !== v) {
                changed = true;
            }
            entries.push([uk, uv]);
        }
        const result = (changed ? new Map(entries) : value) as T;
        seen.set(value, result);
        return result;
    }
    if (value instanceof Set) {
        const seen = cache ?? new WeakMap<object, unknown>();
        const next = new Set<unknown>();
        seen.set(value, next);
        let changed = false;
        for (const item of value.values()) {
            const unwrapped = unwrapProxy(item, seen);
            if (unwrapped !== item) {
                changed = true;
            }
            next.add(unwrapped);
        }
        if (!changed) {
            seen.set(value, value);
            return value;
        }
        return next as T;
    }
    if (Object.getPrototypeOf(value) === Object.prototype) {
        const seen = cache ?? new WeakMap<object, unknown>();
        let changed = false;
        const next: Record<string, unknown> = {};
        for (const [key, entry] of Object.entries(value)) {
            const unwrapped = unwrapProxy(entry, seen);
            if (unwrapped !== entry) {
                changed = true;
            }
            next[key] = unwrapped;
        }
        const result = (changed ? next : value) as T;
        seen.set(value, result);
        return result;
    }
    return value;
};

const wrapIterator = <T, U>(
    iterator: IterableIterator<T>,
    transform: (item: T) => U,
): IterableIterator<U> => ({
    next(): IteratorResult<U> {
        const result = iterator.next();
        return result.done ? { done: true, value: undefined } : { done: false, value: transform(result.value) };
    },
    [Symbol.iterator]() {
        return this;
    },
});

/**
 * Lightweight recursive read-only Proxy used in test mode as a diagnostic guard to catch
 * accidental writes to foreign domains. It is not airtight against arrow-bound `this` closures,
 * and is bypassed completely in production for zero overhead.
 */
const createReadOnlyProxy = <T>(rootValue: T, stepId: string, depId: string): T => {
    const cache = new WeakMap<object, object>();

    const wrap = (value: unknown): unknown => {
        if (!isObject(value)) {
            return value;
        }
        const raw = unwrapDirectProxy(value);
        const cached = cache.get(raw);
        if (cached) {
            return cached;
        }

        const rejectWrite = (detail: string): never => {
            throw new Error(`Step "${stepId}" cannot mutate read-only dependency "${depId}" (${detail}).`);
        };

        const proxy: object = new Proxy(raw, {
            get(target, prop, receiver) {
                if (prop === RAW_TARGET) {
                    return target;
                }
                if (target instanceof Map) {
                    if (MAP_MUTATORS.has(prop)) {
                        return () => rejectWrite(`Map.${String(prop)}()`);
                    }
                    if (prop === "values") {
                        return () => wrapIterator(target.values(), value => wrap(value));
                    }
                    if (prop === "keys") {
                        return () => wrapIterator(target.keys(), key => wrap(key));
                    }
                    if (prop === "entries" || prop === Symbol.iterator) {
                        return () => wrapIterator(target.entries(), ([key, value]) => [wrap(key), wrap(value)]);
                    }
                    if (prop === "forEach") {
                        return (callback: (value: unknown, key: unknown, map: unknown) => void, thisArg?: unknown) => {
                            target.forEach((value, key) => {
                                callback.call(thisArg, wrap(value), wrap(key), proxy);
                            });
                        };
                    }
                    if (prop === "get") {
                        return (key: unknown) => wrap(target.get(isObject(key) ? unwrapDirectProxy(key) : key));
                    }
                    if (prop === "has") {
                        return (key: unknown) => target.has(isObject(key) ? unwrapDirectProxy(key) : key);
                    }
                    const member = Reflect.get(target, prop, target);
                    return typeof member === "function" ? member.bind(target) : member;
                }
                if (target instanceof Set) {
                    if (SET_MUTATORS.has(prop)) {
                        return () => rejectWrite(`Set.${String(prop)}()`);
                    }
                    if (prop === "has") {
                        return (value: unknown) => target.has(isObject(value) ? unwrapDirectProxy(value) : value);
                    }
                    if (prop === "values" || prop === "keys" || prop === Symbol.iterator) {
                        return () => wrapIterator(target.values(), value => wrap(value));
                    }
                    if (prop === "entries") {
                        return () => wrapIterator(target.entries(), ([first, second]) => [wrap(first), wrap(second)]);
                    }
                    if (prop === "forEach") {
                        return (callback: (value: unknown, value2: unknown, set: unknown) => void, thisArg?: unknown) => {
                            target.forEach(value => {
                                const wrapped = wrap(value);
                                callback.call(thisArg, wrapped, wrapped, proxy);
                            });
                        };
                    }
                    const member = Reflect.get(target, prop, target);
                    return typeof member === "function" ? member.bind(target) : member;
                }
                if (target instanceof Date) {
                    if (typeof prop === "string" && prop.startsWith("set")) {
                        return () => rejectWrite(`Date.${prop}()`);
                    }
                    const member = Reflect.get(target, prop, target);
                    return typeof member === "function" ? member.bind(target) : member;
                }
                if (Array.isArray(target) && ARRAY_MUTATORS.has(prop)) {
                    return () => rejectWrite(`Array.${String(prop)}()`);
                }

                const descriptor = Reflect.getOwnPropertyDescriptor(target, prop);
                const result = Reflect.get(target, prop, receiver);
                if (typeof result === "function") {
                    return result;
                }
                if (descriptor && !descriptor.configurable && !descriptor.writable) {
                    return result;
                }
                return wrap(result);
            },
            set(_target, prop) { return rejectWrite(`set "${String(prop)}"`); },
            deleteProperty(_target, prop) { return rejectWrite(`delete "${String(prop)}"`); },
            defineProperty(_target, prop) { return rejectWrite(`define "${String(prop)}"`); },
        });

        cache.set(raw, proxy);
        return proxy;
    };

    return wrap(rootValue) as T;
};

/** Unwraps read-only proxies when a step stores a foreign reference onto its own domain. */
const createOwnerUnwrapProxy = <T extends object>(rootOwner: T): T => {
    const cache = new WeakMap<object, object>();

    const wrap = (value: unknown): unknown => {
        if (!isObject(value) || (value as Record<PropertyKey, unknown>)[RAW_TARGET] !== undefined) {
            return value;
        }
        const cached = cache.get(value);
        if (cached) {
            return cached;
        }

        const proxy: object = new Proxy(value, {
            get(target, prop, receiver) {
                if (prop === OWNER_TARGET) {
                    return target;
                }
                if (target instanceof Map) {
                    if (prop === "set") {
                        return (key: unknown, val: unknown) => target.set(unwrapProxy(key), unwrapProxy(val));
                    }
                    const member = Reflect.get(target, prop, target);
                    return typeof member === "function" ? member.bind(target) : member;
                }
                if (target instanceof Set) {
                    if (prop === "add") {
                        return (val: unknown) => target.add(unwrapProxy(val));
                    }
                    const member = Reflect.get(target, prop, target);
                    return typeof member === "function" ? member.bind(target) : member;
                }
                if (target instanceof Date) {
                    const member = Reflect.get(target, prop, target);
                    return typeof member === "function" ? member.bind(target) : member;
                }
                if (Array.isArray(target) && (prop === "push" || prop === "unshift")) {
                    const method = Reflect.get(target, prop, target) as (...items: unknown[]) => number;
                    return (...items: unknown[]) => method.apply(target, items.map(item => unwrapProxy(item)));
                }
                const descriptor = Reflect.getOwnPropertyDescriptor(target, prop);
                const result = Reflect.get(target, prop, receiver);
                if (typeof result === "function") {
                    return result;
                }
                if (descriptor && !descriptor.configurable && !descriptor.writable) {
                    return result;
                }
                return wrap(result);
            },
            set(target, prop, val, receiver): boolean {
                return Reflect.set(target, prop, unwrapProxy(val), receiver === proxy ? target : receiver);
            },
        });

        cache.set(value, proxy);
        return proxy;
    };

    return wrap(rootOwner) as T;
};

/**
 * Compiles calculation steps with Kahn's topological sort.
 * Throws immediately on duplicate capabilities, missing prerequisites, or cycles.
 */
export const compilePipeline = (
    steps: readonly CalculationStep<any, any, any>[],
    initialCapabilities: Iterable<string>,
    options: CompilePipelineOptions = {},
): CompiledPipeline => {
    const initialSet = new Set(initialCapabilities);
    const capabilityToStepIndex = new Map<string, number>();
    const stepRequiresById = new Map<string, ReadonlySet<string>>();

    steps.forEach((step, index) => {
        if (initialSet.has(step.id)) {
            throw new Error(`Pipeline step "${step.id}" redeclares initial capability "${step.id}".`);
        }
        const existingIndex = capabilityToStepIndex.get(step.id);
        if (existingIndex !== undefined) {
            throw new Error(
                `Duplicate pipeline capability "${step.id}" declared by "${steps[existingIndex].id}" and "${step.id}".`,
            );
        }
        capabilityToStepIndex.set(step.id, index);
        stepRequiresById.set(step.id, new Set(step.requires));
    });

    const dependents: number[][] = Array.from({ length: steps.length }, () => []);
    const inDegree: number[] = Array(steps.length).fill(0);

    steps.forEach((step, stepIndex) => {
        const seenProducers = new Set<number>();
        for (const requirement of step.requires) {
            if (initialSet.has(requirement)) {
                continue;
            }
            const producerIndex = capabilityToStepIndex.get(requirement);
            if (producerIndex === undefined) {
                throw new Error(`Pipeline step "${step.id}" requires unknown capability "${requirement}".`);
            }
            if (producerIndex === stepIndex) {
                throw new Error(`Pipeline cycle detected: ${step.id} -> ${step.id}`);
            }
            if (!seenProducers.has(producerIndex)) {
                seenProducers.add(producerIndex);
                dependents[producerIndex].push(stepIndex);
                inDegree[stepIndex]++;
            }
        }
    });

    const compareReady = options.compareReady;
    const ready: number[] = [];
    for (let index = 0; index < steps.length; index++) {
        if (inDegree[index] === 0) {
            ready.push(index);
        }
    }

    const orderedSteps: CalculationStep<any, any, any>[] = [];
    while (ready.length > 0) {
        ready.sort((left, right) => compareReady ? compareReady(steps[left], steps[right]) : left - right);
        const currentIndex = ready.shift()!;
        orderedSteps.push(steps[currentIndex]);

        for (const dependentIndex of dependents[currentIndex]) {
            inDegree[dependentIndex]--;
            if (inDegree[dependentIndex] === 0) {
                ready.push(dependentIndex);
            }
        }
    }

    if (orderedSteps.length !== steps.length) {
        const remainingIds = steps
            .filter((_, index) => inDegree[index] > 0)
            .map(step => step.id);
        throw new Error(`Pipeline cycle detected: ${remainingIds.join(", ")}`);
    }

    return { orderedSteps, initialCapabilities: initialSet, stepRequiresById };
};

/**
 * Executes a compiled pipeline against a fresh AccountSnapshot data map.
 * Uses the read-only Proxy guard in tests; runs without proxies in production.
 * When `failOnStepError` is false, a throwing step records its id, notifies `onStepError`,
 * and publishes `step.fallback(rawOwner)` (or `rawOwner` itself) so downstream steps can proceed.
 * Partial mutations made to `owner` before throwing remain on `rawOwner` (with any foreign
 * references already unwrapped in guard mode), so steps with partial-write risks should supply
 * a `fallback` that resets or returns safe defaults.
 */
export const executePipeline = (
    compiled: CompiledPipeline,
    accountData: Map<string, any>,
    context: StepContext,
    options: ExecutePipelineOptions = {},
): PipelineExecutionResult => {
    const {
        failOnStepError = process.env.NODE_ENV !== "production",
        onStepError,
        guardMode = process.env.NODE_ENV === "test",
    } = options;

    const capabilities = new Map<string, unknown>();
    for (const initialId of compiled.initialCapabilities) {
        if (initialId.endsWith(".parsed")) {
            capabilities.set(initialId, accountData.get(initialId.slice(0, -".parsed".length)));
        }
    }

    const failedSteps: string[] = [];

    for (const step of compiled.orderedSteps) {
        const declaredRequires = compiled.stepRequiresById.get(step.id)!;
        const rawOwner = accountData.get(step.owner);

        const deps: StepDependencies<any> = {
            get<K extends CapabilityId>(depId: K): Readonly<AllCapabilities[K]> {
                if (!declaredRequires.has(depId)) {
                    throw new Error(`Step "${step.id}" attempted to read undeclared dependency "${depId}".`);
                }
                const value = capabilities.get(depId);
                return (guardMode ? createReadOnlyProxy(value, step.id, depId) : value) as Readonly<AllCapabilities[K]>;
            },
        };

        try {
            const owner = guardMode && isObject(rawOwner) ? createOwnerUnwrapProxy(rawOwner) : rawOwner;
            const output = step.run(owner, deps, context);
            capabilities.set(step.id, guardMode ? unwrapProxy(output) : output);
        } catch (error) {
            if (failOnStepError) {
                throw error;
            }
            failedSteps.push(step.id);
            console.error(`Failed calculation step ${step.id}`, error);
            onStepError?.(step.id, error);
            capabilities.set(step.id, step.fallback ? step.fallback(rawOwner) : rawOwner);
        }
    }

    return { failedSteps, capabilities };
};
