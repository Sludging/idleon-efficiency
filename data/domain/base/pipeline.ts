import type { Cloudsave } from "../cloudsave";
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
    readonly kind: "step";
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

export interface LegacyStepEntry {
    readonly key: string;
    readonly run: (doc: Cloudsave, accountData: Map<string, any>) => unknown;
}

export type LegacyPublishers = Partial<{
    [K in CapabilityId]: (accountData: Map<string, any>) => AllCapabilities[K];
}>;

/** Temporary wrapper running an ordered slice of unmigrated steps until Phase 3 cleanup. */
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

export type PipelineNode = CalculationStep<any, any, any> | LegacyBlockStep<any, any>;

export interface CompilePipelineOptions {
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
>(config: {
    readonly id: TId;
    readonly owner: TOwner;
    readonly requires: TRequires;
    readonly run: (
        owner: DomainRegistry[TOwner],
        deps: StepDependencies<TRequires>,
        context: StepContext,
    ) => AllCapabilities[TId];
    readonly fallback?: (owner: DomainRegistry[TOwner]) => AllCapabilities[TId];
}): CalculationStep<TId, TOwner, TRequires> => ({ kind: "step", ...config });

/** Wraps an unmigrated slice of post-processing steps so it coexists with declared steps. */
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
}): LegacyBlockStep<TId, TRequires> => ({ kind: "legacy", ...config });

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

/**
 * Lightweight recursive read-only Proxy used in test mode to catch accidental writes
 * to foreign domains. Bypassed completely in production for zero overhead.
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
                    const member = Reflect.get(target, prop, target);
                    if (typeof member !== "function") {
                        return member;
                    }
                    return (...args: unknown[]) => {
                        const result = member.apply(target, args);
                        return prop === "get" ? wrap(result) : result;
                    };
                }
                if (target instanceof Set) {
                    if (SET_MUTATORS.has(prop)) {
                        return () => rejectWrite(`Set.${String(prop)}()`);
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
            throw new Error(`Pipeline step "${ownerNodeId}" redeclares initial capability "${capabilityId}".`);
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
                throw new Error(`Pipeline step "${node.id}" requires unknown capability "${requirement}".`);
            }
            if (producerIndex === nodeIndex) {
                throw new Error(`Pipeline cycle detected: ${node.id} -> ${node.id}`);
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
        ready.sort((left, right) => compareReady ? compareReady(nodes[left], nodes[right]) : left - right);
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
        const remainingIds = nodes
            .filter((_, index) => inDegree[index] > 0)
            .map(node => node.id);
        throw new Error(`Pipeline cycle detected: ${remainingIds.join(", ")}`);
    }

    return { orderedNodes, initialCapabilities: initialSet, stepRequiresById };
};

/**
 * Executes a compiled pipeline against a fresh AccountSnapshot data map.
 * Uses the read-only Proxy guard in tests; runs without proxies in production.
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
    for (const initialId of compiled.initialCapabilities) {
        if (initialId.endsWith(".parsed")) {
            capabilities.set(initialId, accountData.get(initialId.slice(0, -".parsed".length)));
        }
    }

    const failedSteps: string[] = [];

    const handleFailure = (phaseLabel: string, stepKey: string, error: unknown): void => {
        if (failOnStepError) {
            throw error;
        }
        failedSteps.push(stepKey);
        console.error(`Failed ${phaseLabel} ${stepKey}`, error);
        onStepError?.(stepKey, error);
    };

    const runCalculationStep = (step: CalculationStep<any, any, any>): void => {
        const declaredRequires = compiled.stepRequiresById.get(step.id) ?? new Set<string>(step.requires);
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
            handleFailure("calculation step", step.id, error);
            capabilities.set(step.id, step.fallback ? step.fallback(rawOwner) : rawOwner);
        }
    };

    for (const node of compiled.orderedNodes) {
        if (node.kind === "legacy") {
            for (const entry of node.entries) {
                try {
                    const result = entry.run(cloudsave!, accountData);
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
                    }
                }
            }
            continue;
        }

        runCalculationStep(node);
    }

    return { failedSteps, capabilities };
};
