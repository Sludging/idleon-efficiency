import type { Cloudsave } from "../cloudsave";
import type {
    CapabilityId,
    CapabilityMap,
    DomainKey,
    DomainRegistry,
} from "../pipeline/capabilities";

const READONLY_TARGET = Symbol("pipeline.readonlyTarget");
const READONLY_ORIGIN = Symbol("pipeline.readonlyOrigin");
const OWNER_TARGET = Symbol("pipeline.ownerTarget");

const MAP_MUTATORS = new Set<PropertyKey>(["set", "delete", "clear"]);
const SET_MUTATORS = new Set<PropertyKey>(["add", "delete", "clear"]);
const MAP_READERS = new Set<PropertyKey>(["get", "has", "keys", "values", "entries", "forEach", Symbol.iterator]);
const SET_READERS = new Set<PropertyKey>(["has", "keys", "values", "entries", "forEach", Symbol.iterator]);
const ARRAY_MUTATORS = new Set<PropertyKey>([
    "copyWithin",
    "fill",
    "pop",
    "push",
    "reverse",
    "shift",
    "sort",
    "splice",
    "unshift",
]);
const DATE_MUTATORS = Object.getOwnPropertyNames(Date.prototype).filter(name => name.startsWith("set"));

/** Shared read-only build metadata passed to declared calculation steps. */
export interface StepContext {
    readonly optionListAccount: readonly (string | number)[];
    readonly serverVars: Readonly<Record<string, unknown>>;
    readonly timeAway: Readonly<Record<string, number>>;
    readonly nowMs: number;
    readonly charCount: number;
    readonly playerNames: readonly string[];
}

/** Narrow dependency accessor constrained to the capabilities listed in `requires`. */
export interface StepDependencies<TRequires extends readonly CapabilityId[]> {
    get<K extends TRequires[number]>(id: K): Readonly<CapabilityMap[K]>;
}

/** Declared calculation step that reads settled inputs and writes only to `owner`. */
export interface CalculationStep<
    TId extends CapabilityId = CapabilityId,
    TOwner extends DomainKey = DomainKey,
    TRequires extends readonly CapabilityId[] = readonly CapabilityId[],
> {
    readonly kind: "step";
    readonly id: TId;
    readonly owner: TOwner;
    readonly requires: TRequires;
    readonly run: (
        owner: DomainRegistry[TOwner],
        deps: StepDependencies<TRequires>,
        context: StepContext,
    ) => CapabilityMap[TId];
    /**
     * Optional fallback output published when this step fails in tolerant mode (`failOnStepError: false`)
     * so downstream steps can continue reading parsed/prior domain state.
     */
    readonly fallback?: (owner: DomainRegistry[TOwner]) => CapabilityMap[TId];
}

export interface LegacyRunHelpers {
    /** Refreshes a capability entry after an unmigrated legacy step mutates its domain. */
    refreshCapability(id: CapabilityId, value: unknown): void;
    /** Executes declared calculation steps through the same pipeline guard and error handling. */
    runSteps(steps: readonly CalculationStep<any, any, any>[]): void;
}

export interface LegacyStepEntry {
    readonly key: string;
    readonly run: (doc: Cloudsave, accountData: Map<string, any>, helpers: LegacyRunHelpers) => unknown;
}

export type LegacyPublishers = Partial<{
    [K in CapabilityId]: (accountData: Map<string, any>) => CapabilityMap[K];
}>;

/** Temporary wrapper running an ordered slice of unmigrated legacy steps. */
export interface LegacyBlockStep<
    TId extends CapabilityId = CapabilityId,
    TRequires extends readonly CapabilityId[] = readonly CapabilityId[],
> {
    readonly kind: "legacy";
    readonly id: TId;
    readonly requires: TRequires;
    readonly phaseLabel: string;
    readonly persistResult: boolean;
    readonly entries: readonly LegacyStepEntry[];
    readonly publishes?: LegacyPublishers;
}

export type PipelineNode =
    | CalculationStep<any, any, any>
    | LegacyBlockStep<any, any>;

export interface CompilePipelineOptions {
    /** Optional comparator for breaking ties among simultaneously ready nodes. */
    readonly compareReady?: (left: PipelineNode, right: PipelineNode) => number;
}

export interface CompiledPipeline {
    readonly orderedNodes: readonly PipelineNode[];
    readonly initialCapabilities: ReadonlySet<string>;
    readonly stepRequiresById: ReadonlyMap<string, ReadonlySet<string>>;
}

export interface ExecutePipelineOptions {
    readonly cloudsave?: Cloudsave;
    readonly failOnStepError?: boolean;
    readonly onStepError?: (stepKey: string, error: unknown) => void;
    /** Enables test-time read/write contract Proxies. Defaults to true only in test mode. */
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
>(config: {
    readonly id: TId;
    readonly owner: TOwner;
    readonly requires: TRequires;
    readonly run: (
        owner: DomainRegistry[TOwner],
        deps: StepDependencies<TRequires>,
        context: StepContext,
    ) => CapabilityMap[TId];
    readonly fallback?: (owner: DomainRegistry[TOwner]) => CapabilityMap[TId];
}): CalculationStep<TId, TOwner, TRequires> => ({
    kind: "step",
    ...config,
});

/** Wraps an unmigrated slice of legacy post-processing steps so it coexists with declared steps. */
export const defineLegacyBlock = <
    const TId extends CapabilityId,
    const TRequires extends readonly CapabilityId[],
>(config: {
    readonly id: TId;
    readonly requires: TRequires;
    readonly phaseLabel: string;
    readonly persistResult: boolean;
    readonly entries: readonly LegacyStepEntry[];
    readonly publishes?: LegacyPublishers;
}): LegacyBlockStep<TId, TRequires> => ({
    kind: "legacy",
    ...config,
});

const isObjectLike = (value: unknown): value is object =>
    value !== null && typeof value === "object";

const getReadOnlyRawTarget = (value: unknown): unknown => {
    if (!isObjectLike(value)) {
        return value;
    }
    const raw = (value as Record<PropertyKey, unknown>)[READONLY_TARGET];
    return raw !== undefined ? raw : value;
};

const getReadOnlyOrigin = (value: unknown): string | undefined => {
    if (!isObjectLike(value)) {
        return undefined;
    }
    return (value as Record<PropertyKey, unknown>)[READONLY_ORIGIN] as string | undefined;
};

const isReadOnlyProxy = (value: unknown): boolean =>
    isObjectLike(value) && (value as Record<PropertyKey, unknown>)[READONLY_TARGET] !== undefined;

const getOwnerRawTarget = (value: unknown): unknown => {
    if (!isObjectLike(value)) {
        return value;
    }
    const raw = (value as Record<PropertyKey, unknown>)[OWNER_TARGET];
    return raw !== undefined ? raw : value;
};

const getAnyRawTarget = (value: unknown): unknown =>
    getReadOnlyRawTarget(getOwnerRawTarget(value));

/** Unwraps only outer proxy identity while recording foreign origin, preserving composite keys. */
const normalizeOuterProxy = (value: unknown, foreignOrigins?: WeakMap<object, string>): unknown => {
    const noOwner = getOwnerRawTarget(value);
    if (isReadOnlyProxy(noOwner)) {
        const raw = getReadOnlyRawTarget(noOwner) as object;
        const origin = getReadOnlyOrigin(noOwner);
        if (foreignOrigins && origin && !foreignOrigins.has(raw)) {
            foreignOrigins.set(raw, origin);
        }
        return raw;
    }
    return noOwner;
};

const unwrapOwnerProxiesImmediate = (value: unknown): unknown => {
    const direct = getOwnerRawTarget(value);
    if (Array.isArray(direct)) {
        let changed = false;
        const next = direct.map(item => {
            const unwrapped = getOwnerRawTarget(item);
            if (unwrapped !== item) {
                changed = true;
            }
            return unwrapped;
        });
        return changed ? next : direct;
    }
    return direct;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    if (!isObjectLike(value) || Array.isArray(value)) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
};

const containsReadOnlyProxy = (value: unknown, depth: number = 0): boolean => {
    if (isReadOnlyProxy(value)) {
        return true;
    }
    if (depth >= 2) {
        return false;
    }
    if (Array.isArray(value)) {
        return value.some(item => containsReadOnlyProxy(item, depth + 1));
    }
    if (isPlainObject(value)) {
        return Object.values(value).some(item => containsReadOnlyProxy(item, depth + 1));
    }
    return false;
};

const recordAndUnwrapReadOnlyValue = (
    value: unknown,
    foreignOrigins?: WeakMap<object, string>,
    depth: number = 0,
): unknown => {
    if (isReadOnlyProxy(value)) {
        const raw = getReadOnlyRawTarget(value) as object;
        const origin = getReadOnlyOrigin(value);
        if (foreignOrigins && origin && !foreignOrigins.has(raw)) {
            foreignOrigins.set(raw, origin);
        }
        return raw;
    }
    if (depth >= 2) {
        return value;
    }
    if (Array.isArray(value)) {
        let changed = false;
        const next = value.map(item => {
            const unwrapped = recordAndUnwrapReadOnlyValue(item, foreignOrigins, depth + 1);
            if (unwrapped !== item) {
                changed = true;
            }
            return unwrapped;
        });
        return changed ? next : value;
    }
    if (isPlainObject(value)) {
        for (const key of Object.keys(value)) {
            const current = value[key];
            const unwrapped = recordAndUnwrapReadOnlyValue(current, foreignOrigins, depth + 1);
            if (unwrapped !== current) {
                value[key] = unwrapped;
            }
        }
    }
    return value;
};

interface StepArrowGuard {
    active: boolean;
    readonly rawOwner: unknown;
    readonly trappedObjects: Set<object>;
    readonly trappedArrays: { array: unknown[]; initialLength: number; depId: string }[];
    readonly restoreCallbacks: (() => void)[];
}

const defineTempGuardMethod = (
    target: object,
    prop: PropertyKey,
    reject: () => never,
    restoreCallbacks: (() => void)[],
): void => {
    const hadOwn = Object.prototype.hasOwnProperty.call(target, prop);
    const prevDesc = hadOwn ? Reflect.getOwnPropertyDescriptor(target, prop) : undefined;
    if (prevDesc && !prevDesc.configurable) {
        return;
    }
    Object.defineProperty(target, prop, {
        configurable: true,
        enumerable: false,
        writable: false,
        value: reject,
    });
    restoreCallbacks.push(() => {
        if (hadOwn && prevDesc) {
            Object.defineProperty(target, prop, prevDesc);
        } else {
            Reflect.deleteProperty(target, prop);
        }
    });
};

/**
 * Installs shallow, reversible write-traps on `target` when an own arrow method is invoked.
 * Arrow methods capture raw `this`; returning `wrap(saved)` from each getter routes nested reads
 * back through the lazy read-only Proxy without walking the entire object graph.
 */
const installShallowWriteTraps = (
    target: object,
    stepId: string,
    depId: string,
    guard: StepArrowGuard,
    wrap: (value: unknown) => unknown,
): void => {
    if (!guard.active || target === guard.rawOwner || guard.trappedObjects.has(target) || Object.isFrozen(target)) {
        return;
    }
    guard.trappedObjects.add(target);

    const rejectWrite = (detail: string): never => {
        throw new Error(
            `Step "${stepId}" cannot mutate read-only dependency "${depId}" (${detail}).`,
        );
    };

    if (target instanceof Map) {
        for (const method of MAP_MUTATORS) {
            defineTempGuardMethod(target, method, () => rejectWrite(`Map.${String(method)}()`), guard.restoreCallbacks);
        }
        return;
    }

    if (target instanceof Set) {
        for (const method of SET_MUTATORS) {
            defineTempGuardMethod(target, method, () => rejectWrite(`Set.${String(method)}()`), guard.restoreCallbacks);
        }
        return;
    }

    if (target instanceof Date) {
        for (const method of DATE_MUTATORS) {
            defineTempGuardMethod(target, method, () => rejectWrite(`Date.${method}()`), guard.restoreCallbacks);
        }
        return;
    }

    if (Array.isArray(target)) {
        guard.trappedArrays.push({ array: target, initialLength: target.length, depId });
        for (const method of ARRAY_MUTATORS) {
            defineTempGuardMethod(target, method, () => rejectWrite(`Array.${String(method)}()`), guard.restoreCallbacks);
        }
        return;
    }

    for (const key of Reflect.ownKeys(target)) {
        const desc = Reflect.getOwnPropertyDescriptor(target, key);
        if (!desc || !desc.configurable) {
            continue;
        }
        if ("value" in desc) {
            const saved = desc.value;
            if (typeof saved === "function") {
                continue;
            }
            Object.defineProperty(target, key, {
                configurable: true,
                enumerable: desc.enumerable,
                get: () => wrap(saved),
                set: () => rejectWrite(`set property "${String(key)}"`),
            });
            guard.restoreCallbacks.push(() => {
                Object.defineProperty(target, key, desc);
            });
        } else if (desc.set) {
            Object.defineProperty(target, key, {
                configurable: true,
                enumerable: desc.enumerable,
                get: desc.get,
                set: () => rejectWrite(`set property "${String(key)}"`),
            });
            guard.restoreCallbacks.push(() => {
                Object.defineProperty(target, key, desc);
            });
        }
    }
};

const restoreStepArrowGuard = (guard: StepArrowGuard): void => {
    guard.active = false;
    for (let index = guard.restoreCallbacks.length - 1; index >= 0; index--) {
        guard.restoreCallbacks[index]();
    }
    guard.restoreCallbacks.length = 0;
    guard.trappedObjects.clear();
    guard.trappedArrays.length = 0;
};

/**
 * Wraps a dependency value in a recursive read-only Proxy during test runs.
 * Production builds bypass this completely for zero overhead.
 */
const createReadOnlyProxy = <T>(
    rootValue: T,
    stepId: string,
    depId: string,
    proxyCache: WeakMap<object, object>,
    arrowGuard?: StepArrowGuard,
): T => {
    const depOrigin = depId.includes(".") ? depId.slice(0, depId.indexOf(".")) : depId;

    const wrap = (value: unknown): unknown => {
        if (!isObjectLike(value)) {
            return value;
        }
        const raw = getReadOnlyRawTarget(value) as object;
        const cached = proxyCache.get(raw);
        if (cached) {
            return cached;
        }

        const rejectWrite = (detail: string): never => {
            throw new Error(
                `Step "${stepId}" cannot mutate read-only dependency "${depId}" (${detail}).`,
            );
        };

        const proxy: object = new Proxy(raw, {
            get(target, prop, receiver) {
                if (prop === READONLY_TARGET) {
                    return target;
                }
                if (prop === READONLY_ORIGIN) {
                    return depOrigin;
                }

                if (target instanceof Map) {
                    if (MAP_MUTATORS.has(prop)) {
                        return () => rejectWrite(`Map.${String(prop)}()`);
                    }
                    if (prop === "size") {
                        return target.size;
                    }
                    if (MAP_READERS.has(prop)) {
                        const fn = Reflect.get(target, prop, target);
                        return (...args: unknown[]) => {
                            if (prop === "get" || prop === "has") {
                                const lookupKey = getReadOnlyRawTarget(args[0]);
                                const result = fn.call(target, lookupKey);
                                return prop === "get" ? wrap(result) : result;
                            }
                            if (prop === "forEach") {
                                const callback = args[0] as (v: unknown, k: unknown, m: unknown) => void;
                                const thisArg = args[1];
                                target.forEach((entryVal, entryKey) => {
                                    callback.call(thisArg, wrap(entryVal), wrap(entryKey), proxy);
                                });
                                return undefined;
                            }
                            const iterator = fn.call(target) as IterableIterator<unknown>;
                            return {
                                [Symbol.iterator]() { return this; },
                                next() {
                                    const step = iterator.next();
                                    if (step.done) {
                                        return step;
                                    }
                                    if (prop === "entries" || prop === Symbol.iterator) {
                                        const [entryKey, entryVal] = step.value as [unknown, unknown];
                                        return { done: false, value: [wrap(entryKey), wrap(entryVal)] };
                                    }
                                    return { done: false, value: wrap(step.value) };
                                },
                            };
                        };
                    }
                }

                if (target instanceof Set) {
                    if (SET_MUTATORS.has(prop)) {
                        return () => rejectWrite(`Set.${String(prop)}()`);
                    }
                    if (prop === "size") {
                        return target.size;
                    }
                    if (SET_READERS.has(prop)) {
                        const fn = Reflect.get(target, prop, target);
                        return (...args: unknown[]) => {
                            if (prop === "has") {
                                return fn.call(target, getReadOnlyRawTarget(args[0]));
                            }
                            if (prop === "forEach") {
                                const callback = args[0] as (v: unknown, v2: unknown, s: unknown) => void;
                                const thisArg = args[1];
                                target.forEach(entryVal => {
                                    const wrapped = wrap(entryVal);
                                    callback.call(thisArg, wrapped, wrapped, proxy);
                                });
                                return undefined;
                            }
                            const iterator = fn.call(target) as IterableIterator<unknown>;
                            return {
                                [Symbol.iterator]() { return this; },
                                next() {
                                    const step = iterator.next();
                                    if (step.done) {
                                        return step;
                                    }
                                    if (prop === "entries") {
                                        const [entryKey, entryVal] = step.value as [unknown, unknown];
                                        return { done: false, value: [wrap(entryKey), wrap(entryVal)] };
                                    }
                                    return { done: false, value: wrap(step.value) };
                                },
                            };
                        };
                    }
                }

                if (target instanceof Date) {
                    if (typeof prop === "string" && prop.startsWith("set")) {
                        return () => rejectWrite(`Date.${prop}()`);
                    }
                    const value = Reflect.get(target, prop, target);
                    return typeof value === "function" ? value.bind(target) : value;
                }

                if (Array.isArray(target) && ARRAY_MUTATORS.has(prop)) {
                    return () => rejectWrite(`Array.${String(prop)}()`);
                }

                const descriptor = Reflect.getOwnPropertyDescriptor(target, prop);
                const result = Reflect.get(target, prop, receiver);

                if (typeof result === "function") {
                    if (Array.isArray(target)) {
                        return result;
                    }
                    const isOwnFunction = descriptor !== undefined;
                    // Wrap object return values and trap captured-this writes on own arrow functions.
                    return function (this: unknown, ...args: unknown[]) {
                        const callReceiver = this === proxy ? proxy : this;
                        if (isOwnFunction && arrowGuard && arrowGuard.active) {
                            installShallowWriteTraps(target, stepId, depId, arrowGuard, wrap);
                            const keysBefore = new Set(Reflect.ownKeys(target));
                            let threw = false;
                            let out: unknown;
                            try {
                                out = result.apply(callReceiver, args);
                            } catch (error) {
                                threw = true;
                                throw error;
                            } finally {
                                let addedKey: PropertyKey | undefined;
                                for (const key of Reflect.ownKeys(target)) {
                                    if (!keysBefore.has(key)) {
                                        Reflect.deleteProperty(target, key);
                                        if (addedKey === undefined) {
                                            addedKey = key;
                                        }
                                    }
                                }
                                let mutatedArray = false;
                                for (const tracked of arrowGuard.trappedArrays) {
                                    if (tracked.array.length !== tracked.initialLength) {
                                        tracked.array.length = tracked.initialLength;
                                        mutatedArray = true;
                                    }
                                }
                                if (!threw) {
                                    if (addedKey !== undefined) {
                                        rejectWrite(`add property "${String(addedKey)}"`);
                                    }
                                    if (mutatedArray) {
                                        rejectWrite("mutate Array.length");
                                    }
                                }
                            }
                            return wrap(out);
                        }
                        return wrap(result.apply(callReceiver, args));
                    };
                }

                // Preserve JavaScript invariant: non-configurable, non-writable properties must return exact value.
                if (descriptor && !descriptor.configurable && !descriptor.writable) {
                    return result;
                }

                return wrap(result);
            },
            getOwnPropertyDescriptor(target, prop) {
                const desc = Reflect.getOwnPropertyDescriptor(target, prop);
                if (!desc) {
                    return undefined;
                }
                if (desc.configurable && "value" in desc && isObjectLike(desc.value)) {
                    return { ...desc, value: wrap(desc.value) };
                }
                return desc;
            },
            set(_target, prop) {
                return rejectWrite(`set property "${String(prop)}"`);
            },
            deleteProperty(_target, prop) {
                return rejectWrite(`delete property "${String(prop)}"`);
            },
            defineProperty(_target, prop) {
                return rejectWrite(`define property "${String(prop)}"`);
            },
            setPrototypeOf() {
                return rejectWrite("setPrototypeOf");
            },
        });

        proxyCache.set(raw, proxy);
        return proxy;
    };

    return wrap(rootValue) as T;
};

/**
 * Tracks foreign read-only proxies stored onto the step's owned domain in test mode.
 * Stored proxies stay read-only while the step runs, unwrap cleanly on exit, and keep
 * their foreign origin so later steps owned by this domain still see them as read-only.
 */
const createOwnerWriteTracker = <T extends object>(
    rootOwner: T,
    stepId: string,
    ownerKey: string,
    foreignOrigins: WeakMap<object, string>,
    stepProxyCache: WeakMap<object, object>,
    arrowGuard: StepArrowGuard,
    pendingUnwraps: (() => void)[],
): T => {
    const trackerCache = new WeakMap<object, object>();

    const wrapOwner = (value: unknown): unknown => {
        if (!isObjectLike(value)) {
            return value;
        }
        if (isReadOnlyProxy(value)) {
            const raw = getReadOnlyRawTarget(value) as object;
            const origin = getReadOnlyOrigin(value) ?? foreignOrigins.get(raw) ?? "foreign";
            if (origin === ownerKey) {
                return wrapOwner(raw);
            }
            return createReadOnlyProxy(raw, stepId, origin, stepProxyCache, arrowGuard);
        }
        const raw = getOwnerRawTarget(value) as object;
        const foreignOrigin = foreignOrigins.get(raw);
        if (foreignOrigin !== undefined && foreignOrigin !== ownerKey) {
            return createReadOnlyProxy(raw, stepId, foreignOrigin, stepProxyCache, arrowGuard);
        }
        const cached = trackerCache.get(raw);
        if (cached) {
            return cached;
        }

        const proxy: object = new Proxy(raw, {
            get(target, prop, receiver) {
                if (prop === OWNER_TARGET) {
                    return target;
                }

                if (target instanceof Map) {
                    if (prop === "size") {
                        return target.size;
                    }
                    const member = Reflect.get(target, prop, target);
                    if (typeof member === "function") {
                        if (prop === "set") {
                            return (key: unknown, val: unknown) => {
                                // Normalize only outer proxy identity so composite array/object keys keep identity and nested guards.
                                const cleanKey = normalizeOuterProxy(key, foreignOrigins);
                                const cleanVal = unwrapOwnerProxiesImmediate(val);
                                target.set(cleanKey, cleanVal);
                                if (containsReadOnlyProxy(cleanVal)) {
                                    pendingUnwraps.push(() => {
                                        if (target.has(cleanKey)) {
                                            const storedVal = target.get(cleanKey);
                                            target.set(cleanKey, recordAndUnwrapReadOnlyValue(storedVal, foreignOrigins));
                                        }
                                    });
                                }
                                return proxy;
                            };
                        }
                        if (prop === "forEach") {
                            return (callback: (v: unknown, k: unknown, m: unknown) => void, thisArg?: unknown) => {
                                target.forEach((entryVal, entryKey) => {
                                    callback.call(thisArg, wrapOwner(entryVal), wrapOwner(entryKey), proxy);
                                });
                            };
                        }
                        if (prop === "values" || prop === "keys" || prop === "entries" || prop === Symbol.iterator) {
                            return () => {
                                const iterator = member.call(target) as IterableIterator<unknown>;
                                return {
                                    [Symbol.iterator]() { return this; },
                                    next() {
                                        const step = iterator.next();
                                        if (step.done) {
                                            return step;
                                        }
                                        if (prop === "entries" || prop === Symbol.iterator) {
                                            const [entryKey, entryVal] = step.value as [unknown, unknown];
                                            return { done: false, value: [wrapOwner(entryKey), wrapOwner(entryVal)] };
                                        }
                                        return { done: false, value: wrapOwner(step.value) };
                                    },
                                };
                            };
                        }
                        return (...args: unknown[]) => {
                            const result = member.apply(target, args.map(getAnyRawTarget));
                            return prop === "get" ? wrapOwner(result) : result;
                        };
                    }
                    return member;
                }

                if (target instanceof Set) {
                    if (prop === "size") {
                        return target.size;
                    }
                    const member = Reflect.get(target, prop, target);
                    if (typeof member === "function") {
                        if (prop === "add") {
                            return (item: unknown) => {
                                // Normalize only outer proxy identity so composite entries keep identity and nested guards.
                                const cleanItem = normalizeOuterProxy(item, foreignOrigins);
                                target.add(cleanItem);
                                return proxy;
                            };
                        }
                        if (prop === "forEach") {
                            return (callback: (v: unknown, v2: unknown, s: unknown) => void, thisArg?: unknown) => {
                                target.forEach(entryVal => {
                                    const wrapped = wrapOwner(entryVal);
                                    callback.call(thisArg, wrapped, wrapped, proxy);
                                });
                            };
                        }
                        if (prop === "values" || prop === "keys" || prop === "entries" || prop === Symbol.iterator) {
                            return () => {
                                const iterator = member.call(target) as IterableIterator<unknown>;
                                return {
                                    [Symbol.iterator]() { return this; },
                                    next() {
                                        const step = iterator.next();
                                        if (step.done) {
                                            return step;
                                        }
                                        if (prop === "entries") {
                                            const [entryKey, entryVal] = step.value as [unknown, unknown];
                                            return { done: false, value: [wrapOwner(entryKey), wrapOwner(entryVal)] };
                                        }
                                        return { done: false, value: wrapOwner(step.value) };
                                    },
                                };
                            };
                        }
                        return (...args: unknown[]) => member.apply(target, args.map(getAnyRawTarget));
                    }
                    return member;
                }

                if (target instanceof Date) {
                    const member = Reflect.get(target, prop, target);
                    return typeof member === "function" ? member.bind(target) : member;
                }

                const descriptor = Reflect.getOwnPropertyDescriptor(target, prop);
                const result = Reflect.get(target, prop, receiver);

                if (typeof result === "function") {
                    return result;
                }

                if (descriptor && !descriptor.configurable && !descriptor.writable) {
                    return result;
                }

                return wrapOwner(result);
            },
            set(target, prop, value, receiver): boolean {
                const cleanValue = unwrapOwnerProxiesImmediate(value);
                const ok: boolean = Reflect.set(target, prop, cleanValue, receiver === proxy ? target : receiver);
                if (ok && containsReadOnlyProxy(cleanValue)) {
                    pendingUnwraps.push(() => {
                        const current = Reflect.get(target, prop, target);
                        Reflect.set(target, prop, recordAndUnwrapReadOnlyValue(current, foreignOrigins), target);
                    });
                }
                return ok;
            },
        });

        trackerCache.set(raw, proxy);
        return proxy;
    };

    return wrapOwner(rootOwner) as T;
};

const registerOwnedRoot = (value: unknown, ownerKey: string, origins: WeakMap<object, string>): void => {
    if (!isObjectLike(value)) {
        return;
    }
    origins.set(value, ownerKey);
    if (Array.isArray(value)) {
        for (const item of value) {
            if (isObjectLike(item)) {
                origins.set(item, ownerKey);
                if (Array.isArray(item)) {
                    for (const nested of item) {
                        if (isObjectLike(nested)) {
                            origins.set(nested, ownerKey);
                        }
                    }
                }
            }
        }
    }
};

const findCyclePath = (
    remainingIndices: Set<number>,
    nodes: readonly PipelineNode[],
    dependents: readonly number[][],
): string[] => {
    const color = new Map<number, number>();
    const stack: number[] = [];

    const dfs = (index: number): string[] | undefined => {
        color.set(index, 1);
        stack.push(index);

        for (const next of dependents[index]) {
            if (!remainingIndices.has(next)) {
                continue;
            }
            const nextColor = color.get(next) ?? 0;
            if (nextColor === 1) {
                const cycleStart = stack.indexOf(next);
                return [...stack.slice(cycleStart), next].map(i => nodes[i].id);
            }
            if (nextColor === 0) {
                const found = dfs(next);
                if (found) {
                    return found;
                }
            }
        }

        stack.pop();
        color.set(index, 2);
        return undefined;
    };

    for (const index of remainingIndices) {
        if ((color.get(index) ?? 0) === 0) {
            const found = dfs(index);
            if (found) {
                return found;
            }
        }
    }

    return [...remainingIndices].map(index => nodes[index].id);
};

/**
 * Compiles pipeline nodes with Kahn's topological sort.
 * Throws immediately on duplicate capabilities, missing prerequisites, or cycles.
 */
export const compilePipeline = (
    nodes: readonly PipelineNode[],
    initialCapabilities: Iterable<string>,
    options: CompilePipelineOptions = {},
): CompiledPipeline => {
    const initialSet = new Set(initialCapabilities);
    const capabilityToNodeIndex = new Map<string, number>();
    const stepRequiresById = new Map<string, ReadonlySet<string>>();

    const registerCapability = (capabilityId: string, nodeIndex: number, ownerNodeId: string): void => {
        if (initialSet.has(capabilityId)) {
            throw new Error(
                `Pipeline step "${ownerNodeId}" redeclares initial capability "${capabilityId}".`,
            );
        }
        const existingIndex = capabilityToNodeIndex.get(capabilityId);
        if (existingIndex !== undefined) {
            throw new Error(
                `Duplicate pipeline capability "${capabilityId}" declared by "${nodes[existingIndex].id}" and "${ownerNodeId}".`,
            );
        }
        capabilityToNodeIndex.set(capabilityId, nodeIndex);
    };

    nodes.forEach((node, index) => {
        registerCapability(node.id, index, node.id);
        if (node.kind === "step") {
            stepRequiresById.set(node.id, new Set(node.requires));
        } else if (node.publishes) {
            for (const publishedId of Object.keys(node.publishes)) {
                registerCapability(publishedId, index, node.id);
            }
        }
    });

    const dependents: number[][] = Array.from({ length: nodes.length }, () => []);
    const inDegree: number[] = Array(nodes.length).fill(0);

    nodes.forEach((node, nodeIndex) => {
        const seenProducers = new Set<number>();
        for (const requirement of node.requires) {
            if (initialSet.has(requirement)) {
                continue;
            }

            const producerIndex = capabilityToNodeIndex.get(requirement);
            if (producerIndex === undefined) {
                throw new Error(
                    `Pipeline step "${node.id}" requires unknown capability "${requirement}".`,
                );
            }
            if (producerIndex === nodeIndex) {
                throw new Error(
                    `Pipeline cycle detected: ${node.id} -> ${node.id}`,
                );
            }
            if (!seenProducers.has(producerIndex)) {
                seenProducers.add(producerIndex);
                dependents[producerIndex].push(nodeIndex);
                inDegree[nodeIndex]++;
            }
        }
    });

    const compareReady = options.compareReady;
    const ready: number[] = [];
    for (let index = 0; index < nodes.length; index++) {
        if (inDegree[index] === 0) {
            ready.push(index);
        }
    }

    const orderedNodes: PipelineNode[] = [];
    while (ready.length > 0) {
        if (compareReady) {
            ready.sort((left, right) => compareReady(nodes[left], nodes[right]));
        } else {
            ready.sort((left, right) => left - right);
        }

        const currentIndex = ready.shift()!;
        orderedNodes.push(nodes[currentIndex]);

        for (const dependentIndex of dependents[currentIndex]) {
            inDegree[dependentIndex]--;
            if (inDegree[dependentIndex] === 0) {
                ready.push(dependentIndex);
            }
        }
    }

    if (orderedNodes.length !== nodes.length) {
        const remainingIndices = new Set<number>();
        for (let index = 0; index < nodes.length; index++) {
            if (inDegree[index] > 0) {
                remainingIndices.add(index);
            }
        }
        const cyclePath = findCyclePath(remainingIndices, nodes, dependents);
        throw new Error(`Pipeline cycle detected: ${cyclePath.join(" -> ")}`);
    }

    return {
        orderedNodes,
        initialCapabilities: initialSet,
        stepRequiresById,
    };
};

/**
 * Executes a compiled pipeline against a fresh AccountSnapshot data map.
 * Enforces declared reads and single-owner writes in test mode; runs without proxies in production.
 */
export const executePipeline = (
    compiled: CompiledPipeline,
    accountData: Map<string, any>,
    context: StepContext,
    options: ExecutePipelineOptions = {},
): PipelineExecutionResult => {
    const {
        cloudsave,
        failOnStepError = process.env.NODE_ENV !== "production",
        onStepError,
        guardMode = process.env.NODE_ENV === "test",
    } = options;

    const capabilities = new Map<string, unknown>();
    const foreignOrigins = guardMode ? new WeakMap<object, string>() : undefined;

    for (const initialId of compiled.initialCapabilities) {
        if (initialId.endsWith(".parsed")) {
            const domainKey = initialId.slice(0, -".parsed".length);
            const domainValue = accountData.get(domainKey);
            capabilities.set(initialId, domainValue);
            if (foreignOrigins) {
                registerOwnedRoot(domainValue, domainKey, foreignOrigins);
            }
        }
    }

    const failedSteps: string[] = [];
    const unavailableCapabilities = new Set<string>();

    const handleFailure = (phaseLabel: string, stepKey: string, error: unknown): void => {
        if (failOnStepError) {
            throw error;
        }
        failedSteps.push(stepKey);
        console.error(`Failed ${phaseLabel} ${stepKey}`, error);
        onStepError?.(stepKey, error);
    };

    const publishFallbackCapability = (step: CalculationStep<any, any, any>, rawOwner: unknown): void => {
        if (!step.fallback) {
            unavailableCapabilities.add(step.id);
            return;
        }
        try {
            capabilities.set(step.id, step.fallback(rawOwner));
            unavailableCapabilities.delete(step.id);
        } catch (fallbackError) {
            // Never publish rawOwner when a typed stage fallback fails; skip downstream dependents instead.
            unavailableCapabilities.add(step.id);
            console.error(`Failed fallback for calculation step ${step.id}`, fallbackError);
        }
    };

    const runCalculationStep = (step: CalculationStep<any, any, any>): void => {
        const missingPrereq = step.requires.find((req: string) => unavailableCapabilities.has(req));
        if (missingPrereq !== undefined) {
            const skipError = new Error(
                `Skipped calculation step "${step.id}" because prerequisite "${missingPrereq}" failed without a fallback.`,
            );
            handleFailure("calculation step", step.id, skipError);
            publishFallbackCapability(step, accountData.get(step.owner));
            return;
        }

        const declaredRequires = compiled.stepRequiresById.get(step.id) ?? new Set<string>(step.requires);
        const rawOwner = accountData.get(step.owner);

        if (!guardMode) {
            const deps: StepDependencies<any> = {
                get<K extends CapabilityId>(depId: K): Readonly<CapabilityMap[K]> {
                    if (!declaredRequires.has(depId)) {
                        throw new Error(
                            `Step "${step.id}" attempted to read undeclared dependency "${depId}".`,
                        );
                    }
                    return capabilities.get(depId) as Readonly<CapabilityMap[K]>;
                },
            };

            try {
                const output = step.run(rawOwner, deps, context);
                capabilities.set(step.id, output);
                unavailableCapabilities.delete(step.id);
            } catch (error) {
                handleFailure("calculation step", step.id, error);
                publishFallbackCapability(step, rawOwner);
            }
            return;
        }

        const pendingUnwraps: (() => void)[] = [];
        const stepProxyCache = new WeakMap<object, object>();
        const arrowGuard: StepArrowGuard = {
            active: true,
            rawOwner,
            trappedObjects: new Set<object>(),
            trappedArrays: [],
            restoreCallbacks: [],
        };

        const deps: StepDependencies<any> = {
            get<K extends CapabilityId>(depId: K): Readonly<CapabilityMap[K]> {
                if (!declaredRequires.has(depId)) {
                    throw new Error(
                        `Step "${step.id}" attempted to read undeclared dependency "${depId}".`,
                    );
                }
                const value = capabilities.get(depId);
                return createReadOnlyProxy(value, step.id, depId, stepProxyCache, arrowGuard) as Readonly<CapabilityMap[K]>;
            },
        };

        const guardedContext = createReadOnlyProxy(context, step.id, "context", stepProxyCache, arrowGuard);
        const stepOwner = isObjectLike(rawOwner)
            ? createOwnerWriteTracker(rawOwner, step.id, step.owner, foreignOrigins!, stepProxyCache, arrowGuard, pendingUnwraps)
            : rawOwner;

        try {
            const output = step.run(stepOwner, deps, guardedContext);
            for (const unwrap of pendingUnwraps) {
                unwrap();
            }
            const cleanOutput = getOwnerRawTarget(recordAndUnwrapReadOnlyValue(output, foreignOrigins));
            capabilities.set(step.id, cleanOutput);
            unavailableCapabilities.delete(step.id);
        } catch (error) {
            for (const unwrap of pendingUnwraps) {
                unwrap();
            }
            handleFailure("calculation step", step.id, error);
            publishFallbackCapability(step, rawOwner);
        } finally {
            restoreStepArrowGuard(arrowGuard);
        }
    };

    const legacyHelpers: LegacyRunHelpers = {
        refreshCapability(id, value) {
            capabilities.set(id, value);
        },
        runSteps(steps) {
            for (const step of steps) {
                runCalculationStep(step);
            }
        },
    };

    for (const node of compiled.orderedNodes) {
        if (node.kind === "legacy") {
            const missingPrereq = node.requires.find((req: string) => unavailableCapabilities.has(req));
            if (missingPrereq !== undefined) {
                const skipError = new Error(
                    `Skipped legacy block "${node.id}" because prerequisite "${missingPrereq}" failed without a fallback.`,
                );
                handleFailure(node.phaseLabel, node.id, skipError);
                unavailableCapabilities.add(node.id);
                if (node.publishes) {
                    for (const publishedId of Object.keys(node.publishes)) {
                        unavailableCapabilities.add(publishedId);
                    }
                }
                continue;
            }
            for (const entry of node.entries) {
                try {
                    const result = entry.run(cloudsave!, accountData, legacyHelpers);
                    if (node.persistResult && result !== undefined) {
                        accountData.set(entry.key, result);
                    }
                } catch (error) {
                    handleFailure(node.phaseLabel, entry.key, error);
                }
            }
            if (node.publishes) {
                for (const [capabilityId, readValue] of Object.entries(node.publishes)) {
                    if (readValue) {
                        capabilities.set(capabilityId, readValue(accountData));
                        unavailableCapabilities.delete(capabilityId);
                    }
                }
            }
            continue;
        }

        runCalculationStep(node);
    }

    return { failedSteps, capabilities };
};
