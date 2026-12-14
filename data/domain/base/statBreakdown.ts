export type ContributorOperation = 'base' | 'addFlat' | 'addPercent' | 'multiply';

export type StatFormatKind = 'number' | 'percent' | 'multiplier' | 'inverse' | 'ratePerHour';

export type SourceDomainKey = keyof typeof SOURCE_SYSTEM_LABELS;

export interface BreakdownContributor {
    /** Stable machine identifier for testing, diffing, and bonus indexing. */
    readonly id: string;
    /** Player-facing label using game vocabulary. */
    readonly label: string;
    /** Canonical domain key (e.g. 'alchemy', 'stamps', 'cards', 'companions', 'talents'). */
    readonly sourceDomain?: SourceDomainKey;
    readonly operation: ContributorOperation;
    /**
     * Effective numeric value fed into the formula (0 for inactive add/addPercent, 1 for inactive multiply).
     * For composite contributors with `components`, `currentValue` is computed from `components`
     * using the game's exact grouping or cap. Evaluators read only top-level `currentValue`
     * and never recurse into `components`, preventing double-counting.
     */
    readonly currentValue: number;
    /** Value provided when obtained or activated (shown for unobtained rewards). */
    readonly potentialValue?: number;
    readonly active: boolean;
    /** True when the source cannot be upgraded further even without a numeric formula cap. */
    readonly maxed?: boolean;
    /** Source-specific cap, when defined by the game formula. */
    readonly cap?: number;
    /** Player-facing condition required to activate or unlock this source. */
    readonly gate?: string;
    /** Optional scaling or context note shown beside the contributor (e.g. "+4 per Grid level"). */
    readonly note?: string;
    /** Optional nested sub-contributors that roll up into this contributor's `currentValue`. */
    readonly components?: readonly BreakdownContributor[];
    /**
     * When true, this contributor exists only to preserve exact IEEE-754 parenthesization
     * of its child `components`. UI displays and bonus indexers flatten transparent nodes
     * directly to their `components`.
     */
    readonly transparent?: boolean;
}

export type SoftcapStage =
    | {
        /** `value > threshold ? threshold + scale * Math.max(Math.pow((value - threshold) / scale, exponent), 0) : value` */
        readonly mode: 'offset';
        readonly threshold: number;
        readonly exponent: number;
        readonly scale?: number;
    }
    | {
        /** `value > threshold ? threshold * Math.pow(value / threshold, exponent) : value` */
        readonly mode: 'ratio';
        readonly threshold: number;
        readonly exponent: number;
    }
    | {
        /** First matching descending band: `value >= threshold ? baseValue + (value - threshold) / divisor : value` */
        readonly mode: 'linearBand';
        readonly threshold: number;
        readonly baseValue: number;
        readonly divisor: number;
    };

export type PoolKind =
    | 'base'
    | 'addFlat'
    | 'addPercent'
    | 'multiply'
    | 'cappedAddFlat'
    | 'clamp'
    | 'floor'
    | 'round'
    | 'inverseFloor'
    | 'softcap'
    | 'power';

/**
 * Closed set of canonical UI display groups. Internal formula pools never leak their
 * implementation labels as UI headings.
 */
export type CanonicalDisplayGroupId =
    | 'base'
    | 'flat'
    | 'additive'
    | 'multipliers'
    | 'postSoftcap'
    | 'capped'
    | 'entities';

export const CANONICAL_DISPLAY_GROUP_LABELS: Readonly<Record<CanonicalDisplayGroupId, string>> = {
    base: 'Base',
    flat: 'Flat Bonuses',
    additive: 'Additive Bonuses',
    multipliers: 'Multipliers',
    postSoftcap: 'After Diminishing Returns',
    capped: 'Capped Bonuses',
    entities: 'Breakdown',
};

export interface PoolDisplayGroup {
    readonly id: CanonicalDisplayGroupId;
    /**
     * Ignored for mathematical groups (which always use `CANONICAL_DISPLAY_GROUP_LABELS`).
     * Only honored when `id === 'entities'` (e.g. "Contributing Characters", "Contributing Slots").
     */
    readonly label?: string;
    /** When true, UI preserves natural/index order instead of sorting by largest contribution. */
    readonly preserveOrder?: boolean;
}

export interface ContributionPool {
    readonly id: string;
    readonly label: string;
    readonly kind: PoolKind;
    readonly contributors: readonly BreakdownContributor[];
    /**
     * Optional nested pool pipeline evaluated independently before combining into the parent
     * accumulator (supported on 'base' and 'multiply' pools). Preserves independent softcaps
     * and exact IEEE-754 parenthesization while display grouping flattens sub-pools cleanly.
     */
    readonly subPools?: readonly ContributionPool[];
    /**
     * Canonical UI display group for this pool. When omitted, `groupBreakdownForDisplay`
     * assigns a canonical mathematical group from `kind` and never falls back to `pool.label`.
     */
    readonly displayGroup?: PoolDisplayGroup;
    /**
     * For 'addPercent':
     * - 'direct': acc += sum(contributors) / 100
     * - 'factor': acc *= (1 + sum(contributors) / 100) (default)
     * - 'raw':    acc += sum(contributors)
     */
    readonly percentMode?: 'direct' | 'factor' | 'raw';
    /** Preserves IEEE-754 evaluation order for right-nested native game formulas. */
    readonly reductionOrder?: 'left' | 'right';
    /** Ceiling for 'cappedAddFlat' (e.g. 5.0 for Lab DR chip). */
    readonly ceiling?: number;
    /** Lower bound for 'clamp'. */
    readonly min?: number;
    /** Upper bound for 'clamp'. */
    readonly max?: number;
    /** Piecewise diminishing-return stages for 'softcap'. */
    readonly stages?: readonly SoftcapStage[];
    /** Exponent for 'power' (`Math.pow(accumulator, exponent)`). */
    readonly exponent?: number;
    /** Optional decimal precision for 'floor' (e.g. 100 computes `Math.floor(100 * acc) / 100`). */
    readonly precision?: number;
    /** Optional player-facing label for a 'softcap' or 'power' transform (e.g. "Reliquarium"). */
    readonly transformLabel?: string;
}

export interface StatBreakdown {
    readonly id: string;
    readonly name: string;
    readonly value: number;
    readonly format: StatFormatKind;
    readonly prefix?: string;
    readonly suffix?: string;
    readonly max?: number;
    /**
     * Owning domain of this breakdown (inferred from `id` when omitted).
     * Contributors from this same domain stay concise without a redundant domain prefix.
     */
    readonly owningDomain?: SourceDomainKey;
    readonly pools: readonly ContributionPool[];
}

export type ContributorOptions = Omit<
    BreakdownContributor,
    'id' | 'label' | 'operation' | 'currentValue' | 'active'
> & {
    active?: boolean;
};

/**
 * Sums top-level `currentValue` fields without recursing into `components`.
 * Right reduction evaluates `c0 + (c1 + (c2 + ...))` to match right-nested game formulas.
 */
export function sumContributors(
    contributors: readonly BreakdownContributor[],
    order: 'left' | 'right' = 'left',
): number {
    if (contributors.length === 0) {
        return 0;
    }

    if (order === 'right') {
        let total = contributors[contributors.length - 1].currentValue;
        for (let index = contributors.length - 2; index >= 0; index--) {
            total = contributors[index].currentValue + total;
        }
        return total;
    }

    let total = contributors[0].currentValue;
    for (let index = 1; index < contributors.length; index++) {
        total += contributors[index].currentValue;
    }
    return total;
}

/** Multiplies top-level `currentValue` fields left-to-right without recursing into `components`. */
export function multiplyContributors(
    contributors: readonly BreakdownContributor[],
): number {
    let product = 1;
    for (const contributor of contributors) {
        product *= contributor.currentValue;
    }
    return product;
}

function applySoftcapStages(value: number, stages: readonly SoftcapStage[]): number {
    let result = value;
    for (const stage of stages) {
        if (stage.mode === 'offset') {
            if (result > stage.threshold) {
                const scale = stage.scale ?? 1;
                result = stage.threshold + scale * Math.max(Math.pow((result - stage.threshold) / scale, stage.exponent), 0);
            }
        } else if (stage.mode === 'ratio') {
            if (result > stage.threshold) {
                result = stage.threshold * Math.pow(result / stage.threshold, stage.exponent);
            }
        } else if (result >= stage.threshold) {
            result = stage.baseValue + (result - stage.threshold) / stage.divisor;
            break;
        }
    }
    return result;
}

function evaluatePoolStep(accumulator: number, pool: ContributionPool): number {
    switch (pool.kind) {
        case 'base':
            if (pool.subPools) {
                return evaluateStatBreakdown(pool.subPools);
            }
            return sumContributors(pool.contributors, pool.reductionOrder);

        case 'addFlat':
            return accumulator + sumContributors(pool.contributors, pool.reductionOrder);

        case 'addPercent': {
            const totalPercent = sumContributors(pool.contributors, pool.reductionOrder);
            switch (pool.percentMode ?? 'factor') {
                case 'direct':
                    return accumulator + totalPercent / 100;
                case 'raw':
                    return accumulator + totalPercent;
                case 'factor':
                    return accumulator * (1 + totalPercent / 100);
            }
        }

        case 'multiply': {
            let next = accumulator;
            if (pool.subPools) {
                next *= evaluateStatBreakdown(pool.subPools);
            }
            // Multiply sequentially into accumulator to preserve left-to-right IEEE-754 order.
            for (const contributor of pool.contributors) {
                next *= contributor.currentValue;
            }
            return next;
        }

        case 'cappedAddFlat': {
            const ceiling = pool.ceiling ?? Number.POSITIVE_INFINITY;
            if (accumulator < ceiling) {
                return Math.min(
                    ceiling,
                    accumulator + sumContributors(pool.contributors, pool.reductionOrder),
                );
            }
            return accumulator;
        }

        case 'clamp': {
            let next = accumulator;
            if (pool.min !== undefined) {
                next = Math.max(pool.min, next);
            }
            if (pool.max !== undefined) {
                next = Math.min(pool.max, next);
            }
            return next;
        }

        case 'floor':
            return pool.precision !== undefined
                ? Math.floor(pool.precision * accumulator) / pool.precision
                : Math.floor(accumulator);

        case 'round':
            return pool.precision !== undefined
                ? Math.round(pool.precision * accumulator) / pool.precision
                : Math.round(accumulator);

        case 'inverseFloor':
            return accumulator > 0 ? Math.floor(1 / accumulator) : 0;

        case 'softcap':
            return pool.stages ? applySoftcapStages(accumulator, pool.stages) : accumulator;

        case 'power':
            return pool.exponent !== undefined ? Math.pow(accumulator, pool.exponent) : accumulator;
    }
}

/** Evaluates ordered contribution pools into a single numeric result. */
export function evaluateStatBreakdown(pools: readonly ContributionPool[]): number {
    let accumulator = 0;

    for (const pool of pools) {
        accumulator = evaluatePoolStep(accumulator, pool);
    }

    return accumulator;
}

/** Creates a StatBreakdown whose `value` is always derived directly from its `pools`. */
export function createStatBreakdown(
    meta: Omit<StatBreakdown, 'value'>,
): StatBreakdown {
    return {
        ...meta,
        value: evaluateStatBreakdown(meta.pools),
    };
}

export function baseContributor(
    id: string,
    label: string,
    currentValue: number,
    options: ContributorOptions = {},
): BreakdownContributor {
    const { active = currentValue !== 0, ...rest } = options;
    return { id, label, operation: 'base', currentValue, active, ...rest };
}

export function flatContributor(
    id: string,
    label: string,
    currentValue: number,
    options: ContributorOptions = {},
): BreakdownContributor {
    const { active = currentValue !== 0, ...rest } = options;
    return { id, label, operation: 'addFlat', currentValue, active, ...rest };
}

export function percentContributor(
    id: string,
    label: string,
    currentValue: number,
    options: ContributorOptions = {},
): BreakdownContributor {
    const { active = currentValue !== 0, ...rest } = options;
    return { id, label, operation: 'addPercent', currentValue, active, ...rest };
}

export function multiplierContributor(
    id: string,
    label: string,
    currentValue: number,
    options: ContributorOptions = {},
): BreakdownContributor {
    const { active = currentValue !== 1, ...rest } = options;
    return { id, label, operation: 'multiply', currentValue, active, ...rest };
}

/**
 * Builds a composite contributor whose `currentValue` is computed directly from its `components`.
 * Evaluators read only `currentValue`; UI and indexers can inspect `components`.
 */
export function compositeContributor(
    id: string,
    label: string,
    operation: ContributorOperation,
    components: readonly BreakdownContributor[],
    computeValue: (components: readonly BreakdownContributor[]) => number,
    options: ContributorOptions = {},
): BreakdownContributor {
    const currentValue = computeValue(components);
    const defaultActive = operation === 'multiply' ? currentValue !== 1 : currentValue !== 0;
    const { active = defaultActive, ...rest } = options;
    return {
        id,
        label,
        operation,
        currentValue,
        active,
        components,
        ...rest,
    };
}

/** Returns display-ready contributors with transparent algebraic grouping nodes flattened out. */
export function flattenTransparentContributors(
    contributors: readonly BreakdownContributor[],
): BreakdownContributor[] {
    const flattened: BreakdownContributor[] = [];
    for (const contributor of contributors) {
        if (contributor.transparent && contributor.components) {
            flattened.push(...flattenTransparentContributors(contributor.components));
        } else {
            flattened.push(contributor);
        }
    }
    return flattened;
}

/** Flattens every visible contributor across all pools and nested `subPools`. */
export function flattenBreakdownContributors(
    breakdown: StatBreakdown,
): BreakdownContributor[] {
    const result: BreakdownContributor[] = [];
    const visitPools = (pools: readonly ContributionPool[]) => {
        for (const pool of pools) {
            if (pool.subPools) {
                visitPools(pool.subPools);
            }
            if (pool.contributors.length > 0) {
                result.push(...flattenTransparentContributors(pool.contributors));
            }
        }
    };
    visitPools(breakdown.pools);
    return result;
}

export interface DisplayBreakdownGroup {
    readonly id: string;
    readonly label: string;
    readonly operation: ContributorOperation;
    readonly contributors: readonly BreakdownContributor[];
    readonly activeCount: number;
    readonly combinedValue?: number;
    readonly preserveOrder: boolean;
    readonly softcapApplied?: boolean;
    readonly preSoftcapValue?: number;
    readonly postSoftcapValue?: number;
    readonly transformLabel?: string;
}

function countFactorPercentPools(pools: readonly ContributionPool[]): number {
    let count = 0;
    for (const pool of pools) {
        if (pool.subPools) {
            count += countFactorPercentPools(pool.subPools);
        }
        if (pool.kind === 'addPercent' && (pool.percentMode ?? 'factor') === 'factor' && pool.contributors.length > 0) {
            count += 1;
        }
    }
    return count;
}

function isUnitIdentitySubPoolBase(
    pool: ContributionPool,
    flattened: readonly BreakdownContributor[],
    inMultiplySubPool: boolean,
): boolean {
    if (!inMultiplySubPool || pool.kind !== 'base' || pool.displayGroup !== undefined) {
        return false;
    }
    if (flattened.length !== 1) {
        return false;
    }
    const only = flattened[0];
    return only.operation === 'base'
        && only.currentValue === 1
        && only.sourceDomain === undefined
        && (only.label === 'Base' || only.label === 'One');
}

function resolveCanonicalPoolGroup(
    pool: ContributionPool,
    factorPercentPoolCount: number,
): { readonly id: CanonicalDisplayGroupId; readonly label: string } {
    if (pool.displayGroup) {
        const id = pool.displayGroup.id;
        const label = id === 'entities' && pool.displayGroup.label
            ? pool.displayGroup.label
            : CANONICAL_DISPLAY_GROUP_LABELS[id];
        return { id, label };
    }

    switch (pool.kind) {
        case 'base':
            return { id: 'base', label: CANONICAL_DISPLAY_GROUP_LABELS.base };
        case 'addFlat':
        case 'cappedAddFlat':
            return { id: 'flat', label: CANONICAL_DISPLAY_GROUP_LABELS.flat };
        case 'multiply':
            return { id: 'multipliers', label: CANONICAL_DISPLAY_GROUP_LABELS.multipliers };
        case 'addPercent': {
            const mode = pool.percentMode ?? 'factor';
            if (mode === 'direct' || mode === 'raw' || factorPercentPoolCount <= 1) {
                return { id: 'additive', label: CANONICAL_DISPLAY_GROUP_LABELS.additive };
            }
            return { id: 'multipliers', label: CANONICAL_DISPLAY_GROUP_LABELS.multipliers };
        }
        default:
            return { id: 'base', label: CANONICAL_DISPLAY_GROUP_LABELS.base };
    }
}

/**
 * Merges formula pools into canonical player-facing display groups (Base, Flat Bonuses,
 * Additive Bonuses, Multipliers, After Diminishing Returns, Capped Bonuses, or entity lists)
 * while keeping `evaluateStatBreakdown` strictly bound to exact evaluation order.
 * Internal pool labels never leak into UI headings.
 */
export function groupBreakdownForDisplay(
    breakdown: StatBreakdown,
): DisplayBreakdownGroup[] {
    interface GroupPoolEntry {
        readonly pool: ContributionPool;
        readonly contributors: readonly BreakdownContributor[];
        readonly delta: number;
    }

    const factorPercentPoolCount = countFactorPercentPools(breakdown.pools);
    const groupsById = new Map<string, {
        id: CanonicalDisplayGroupId;
        label: string;
        contributors: BreakdownContributor[];
        entries: GroupPoolEntry[];
        preserveOrder: boolean;
        softcapApplied?: boolean;
        preSoftcapValue?: number;
        postSoftcapValue?: number;
        transformLabel?: string;
    }>();

    const visitPools = (pools: readonly ContributionPool[], inMultiplySubPool = false): number => {
        let accumulator = 0;
        let lastGroupId: CanonicalDisplayGroupId | undefined;

        for (const pool of pools) {
            const before = accumulator;
            if (pool.subPools) {
                const subResult = visitPools(pool.subPools, pool.kind === 'multiply' || inMultiplySubPool);
                accumulator = pool.kind === 'base' ? subResult : accumulator * subResult;
                if (pool.kind === 'multiply' && pool.contributors.length > 0) {
                    for (const contributor of pool.contributors) {
                        accumulator *= contributor.currentValue;
                    }
                }
            } else {
                accumulator = evaluatePoolStep(accumulator, pool);
            }

            const isLimitPool = pool.kind === 'softcap'
                || pool.kind === 'power'
                || (pool.kind === 'clamp' && pool.transformLabel !== undefined);
            if (isLimitPool && accumulator !== before) {
                const targetGroupId = pool.displayGroup?.id ?? lastGroupId;
                if (targetGroupId) {
                    const target = groupsById.get(targetGroupId);
                    if (target) {
                        target.softcapApplied = true;
                        target.preSoftcapValue = target.preSoftcapValue ?? before;
                        target.postSoftcapValue = accumulator;
                        if (pool.transformLabel) {
                            target.transformLabel = pool.transformLabel;
                        }
                    }
                }
            }

            const flattened = flattenTransparentContributors(pool.contributors);
            if (flattened.length === 0 || isUnitIdentitySubPoolBase(pool, flattened, inMultiplySubPool)) {
                continue;
            }
            const resolved = resolveCanonicalPoolGroup(pool, factorPercentPoolCount);
            const groupId = resolved.id;
            const groupLabel = resolved.label;
            const poolPreserveOrder = pool.displayGroup?.preserveOrder ?? false;
            let bucket = groupsById.get(groupId);
            if (!bucket) {
                bucket = {
                    id: groupId,
                    label: groupLabel,
                    contributors: [],
                    entries: [],
                    preserveOrder: poolPreserveOrder,
                };
                groupsById.set(groupId, bucket);
            } else if (poolPreserveOrder) {
                bucket.preserveOrder = true;
            }
            bucket.contributors.push(...flattened);
            bucket.entries.push({
                pool,
                contributors: flattened,
                delta: accumulator - before,
            });
            lastGroupId = groupId;
        }

        return accumulator;
    };

    visitPools(breakdown.pools);

    const result: DisplayBreakdownGroup[] = [];
    for (const bucket of groupsById.values()) {
        const activeContributors = bucket.contributors.filter(c => c.active);
        const allMultiplyOps = bucket.contributors.every(c => c.operation === 'multiply');
        const allPercentOps = bucket.contributors.every(c => c.operation === 'addPercent');
        const allFlatOps = bucket.contributors.every(c => c.operation === 'addFlat');
        const allBaseOrFlatOps = bucket.contributors.every(
            c => c.operation === 'base' || c.operation === 'addFlat',
        );

        const allEntriesMultiply = bucket.entries.every(entry => entry.pool.kind === 'multiply');
        const allEntriesPercent = bucket.entries.every(entry => entry.pool.kind === 'addPercent');
        const allEntriesAdditivePercent = allEntriesPercent && (
            bucket.entries.length === 1
            || bucket.entries.every(
                entry => entry.pool.percentMode === 'direct' || entry.pool.percentMode === 'raw',
            )
        );
        const allEntriesMultiplicative = bucket.entries.every(
            entry => entry.pool.kind === 'multiply'
                || (entry.pool.kind === 'addPercent' && (entry.pool.percentMode ?? 'factor') === 'factor'),
        );
        const eachMultiplicativeEntryMatchesOp = bucket.entries.every(entry =>
            entry.pool.kind === 'multiply'
                ? entry.contributors.every(c => c.operation === 'multiply')
                : entry.contributors.every(c => c.operation === 'addPercent'),
        );
        const allEntriesAdditiveFlat = bucket.entries.every(
            entry => entry.pool.kind === 'base'
                || entry.pool.kind === 'addFlat'
                || entry.pool.kind === 'cappedAddFlat',
        );

        let operation: ContributorOperation = 'base';
        let combinedValue: number | undefined = undefined;

        if (allEntriesMultiply && allMultiplyOps) {
            operation = 'multiply';
            combinedValue = bucket.contributors.reduce((prod, c) => prod * c.currentValue, 1);
        } else if (allEntriesAdditivePercent && allPercentOps) {
            operation = 'addPercent';
            combinedValue = bucket.contributors.reduce((sum, c) => sum + c.currentValue, 0);
        } else if (allEntriesMultiplicative && eachMultiplicativeEntryMatchesOp) {
            operation = 'multiply';
            combinedValue = bucket.entries.reduce((prod, entry) => {
                if (entry.pool.kind === 'multiply') {
                    return prod * multiplyContributors(entry.pool.contributors);
                }
                return prod * (1 + sumContributors(entry.pool.contributors, entry.pool.reductionOrder) / 100);
            }, 1);
        } else if (allEntriesAdditiveFlat && allBaseOrFlatOps) {
            operation = allFlatOps ? 'addFlat' : 'base';
            combinedValue = bucket.entries.reduce(
                (sum, entry) => sum + (
                    entry.pool.kind === 'cappedAddFlat'
                        ? entry.delta
                        : sumContributors(entry.pool.contributors, entry.pool.reductionOrder)
                ),
                0,
            );
        }

        result.push({
            id: bucket.id,
            label: bucket.label,
            operation,
            contributors: bucket.contributors,
            activeCount: activeContributors.length,
            combinedValue,
            preserveOrder: bucket.preserveOrder,
            softcapApplied: bucket.softcapApplied,
            preSoftcapValue: bucket.preSoftcapValue,
            postSoftcapValue: bucket.postSoftcapValue,
            transformLabel: bucket.transformLabel,
        });
    }

    return result;
}

export const SOURCE_SYSTEM_LABELS = {
    account: 'Account',
    achievements: 'Achievements',
    alchemy: 'Alchemy',
    anvil: 'Anvil',
    arcade: 'Arcade',
    bigFish: 'Big Fish',
    breeding: 'Breeding',
    bribes: 'Bribes',
    bubba: 'Bubba',
    bundles: 'Bundles',
    button: 'The Button',
    cards: 'Cards',
    clamworks: 'Clamworks',
    collider: 'Atom Collider',
    companions: 'Companions',
    compass: 'Compass',
    constellations: 'Constellations',
    construction: 'Construction',
    cooking: 'Cooking',
    coralKid: 'Coral Kid',
    coralReef: 'Coral Reef',
    dailyGifts: 'Daily Gifts',
    dancingCoral: 'Dancing Coral',
    deathnote: 'Death Note',
    divinity: 'Divinity',
    dungeons: 'Dungeons',
    emperor: 'Emperor Showdown',
    equinox: 'Equinox',
    equipment: 'Equipment',
    equipmentSets: 'Equipment',
    eventShop: 'Event Shop',
    family: 'Family',
    farming: 'Farming',
    food: 'Food',
    friends: 'Friends',
    gallery: 'Gallery',
    gaming: 'Gaming',
    gemShop: 'Gem Shop',
    goldenFood: 'Golden Food',
    grimoire: 'Grimoire',
    guild: 'Guild',
    hole: 'Hole',
    islandExpeditions: 'Island Expeditions',
    jellyOperator: 'Jelly Operator',
    killroy: 'Killroy',
    lab: 'Lab',
    legendTalents: 'Legend Talents',
    menagerie: 'Menagerie',
    meritocraty: 'Meritocracy',
    minehead: 'Minehead',
    obols: 'Obols',
    oreMunchers: 'Ore Munchers',
    orion: 'Orion Owl',
    playerStats: 'Player Stats',
    poppy: 'Poppy Kangaroo',
    postOffice: 'Post Office',
    prayers: 'Prayers',
    printer: '3D Printer',
    quests: 'Quests',
    refinery: 'Refinery',
    research: 'Research Grid',
    resourceFund: 'Resource Fund',
    rift: 'Rift',
    royalArmory: 'Royal Armory',
    sailing: 'Sailing',
    saltLick: 'Salt Lick',
    shimmer: 'Shimmer Island',
    shrines: 'Shrines',
    sigils: 'Alchemy',
    slab: 'Slab',
    sneaking: 'Sneaking',
    speedrun: 'Speedrun',
    spelunking: 'Spelunking',
    stamps: 'Stamps',
    starSigns: 'Star Signs',
    statues: 'Statues',
    summoning: 'Summoning',
    sushi: 'Sushi Station',
    talents: 'Talents',
    taskBoard: 'Task Board',
    tesseract: 'Tesseract',
    tome: 'Tome',
    traps: 'Trapping',
    upgradeVault: 'Upgrade Vault',
    votes: 'Weekly Ballot',
    weeklyBoss: 'Weekly Boss',
    worship: 'Worship',
    zenithMarket: 'Zenith Market',
} as const;

const STRIPPABLE_SYSTEM_PREFIXES: Readonly<Record<string, readonly string[]>> = {
    Achievements: ['Achievements — ', 'Achievement — '],
    Alchemy: ['Alchemy — ', 'Alchemy '],
    'Atom Collider': ['Atom Collider — ', 'Atom — '],
    Cards: ['Cards — ', 'Card — '],
    Companions: ['Companions — ', 'Companion — '],
    Cooking: ['Cooking — ', 'Cooking '],
    'Emperor Showdown': ['Emperor Showdown — ', 'Emperor — '],
    Equipment: ['Equipment — '],
    Equinox: ['Equinox — ', 'Equinox '],
    Farming: ['Farming — ', 'Farming '],
    Hole: ['Hole — ', 'Hole '],
    Lab: ['Lab — ', 'Lab '],
    'Legend Talents': ['Legend Talents — ', 'Legend Talent — '],
    Minehead: ['Minehead — '],
    'Orion Owl': ['Orion Owl — ', 'Orion — '],
    'Poppy Kangaroo': ['Poppy Kangaroo — ', 'Poppy — '],
    'Research Grid': ['Research Grid — ', 'Research — ', 'Research: '],
    Sneaking: ['Sneaking — ', 'Sneaking '],
    Stamps: ['Stamps — ', 'Stamp — '],
    'Star Signs': ['Star Signs — ', 'Star Sign — '],
    'Sushi Station': ['Sushi Station — ', 'Sushi — ', 'Sushi Upgrade — ', 'Sushi Knowledge — '],
    Talents: ['Talents — ', 'Talent — '],
    'The Button': ['The Button — ', 'Button — '],
    'Upgrade Vault': ['Upgrade Vault — ', 'Vault — '],
    'Weekly Ballot': ['Weekly Ballot — ', 'Ballot — '],
};

/** Resolves a contributor's player-facing game system name for consistent inactive grouping. */
export function getContributorSystemLabel(contributor: BreakdownContributor): string {
    if (contributor.sourceDomain && SOURCE_SYSTEM_LABELS[contributor.sourceDomain]) {
        return SOURCE_SYSTEM_LABELS[contributor.sourceDomain];
    }
    const separatorIndex = contributor.label.indexOf(' — ');
    if (separatorIndex > 0) {
        return contributor.label.slice(0, separatorIndex).trim();
    }
    return 'Other';
}

/**
 * Strips a redundant leading system name when a contributor is already rendered inside
 * a multi-item system sub-group (e.g. "Card — Luckulyte" under "Cards (7)" -> "Luckulyte"),
 * while keeping meaningful sub-system distinctions like "Card Set — ..." or "Star Talent — ...".
 */
export function stripRedundantSystemPrefix(label: string, systemLabel: string): string {
    const customPrefixes = STRIPPABLE_SYSTEM_PREFIXES[systemLabel];
    if (customPrefixes) {
        for (const prefix of customPrefixes) {
            if (label.startsWith(prefix) && label.length > prefix.length) {
                return label.slice(prefix.length);
            }
        }
        return label;
    }

    const exactPrefix = `${systemLabel} — `;
    if (label.startsWith(exactPrefix) && label.length > exactPrefix.length) {
        return label.slice(exactPrefix.length);
    }
    return label;
}

export interface InactiveSystemGroup {
    readonly systemLabel: string;
    readonly contributors: readonly BreakdownContributor[];
}

export interface PartitionedDisplayContributors {
    readonly active: readonly BreakdownContributor[];
    readonly inactive: readonly BreakdownContributor[];
    readonly inactiveBySystem: readonly InactiveSystemGroup[];
}

/**
 * Orders contributors consistently across breakdowns:
 * - When `preserveOrder` is true: keeps natural/index order.
 * - Otherwise:
 *   1. Active contributors sorted by largest current contribution descending (tie-break A–Z).
 *   2. Inactive contributors grouped by game system A–Z, and within each system sorted by
 *      largest known potential/cap descending (tie-break A–Z).
 */
export function partitionContributorsForDisplay(
    contributors: readonly BreakdownContributor[],
    preserveOrder: boolean,
): PartitionedDisplayContributors {
    const active = contributors.filter(c => c.active);
    const inactive = contributors.filter(c => !c.active);

    const hasMixedMultiplicative = active.some(c => c.operation === 'multiply')
        && active.some(c => c.operation === 'addPercent');
    const activeSortScore = (contributor: BreakdownContributor): number => {
        if (hasMixedMultiplicative && contributor.operation === 'addPercent') {
            return 1 + contributor.currentValue / 100;
        }
        return contributor.currentValue;
    };

    const sortedActive = preserveOrder
        ? active
        : [...active].sort((left, right) => {
            const scoreDiff = activeSortScore(right) - activeSortScore(left);
            if (scoreDiff !== 0) {
                return scoreDiff;
            }
            return left.label.localeCompare(right.label);
        });

    const knownGain = (contributor: BreakdownContributor): number =>
        contributor.potentialValue ?? contributor.cap ?? Number.NEGATIVE_INFINITY;

    const sortedInactive = preserveOrder
        ? inactive
        : [...inactive].sort((left, right) => {
            const leftSystem = getContributorSystemLabel(left);
            const rightSystem = getContributorSystemLabel(right);
            const systemDiff = leftSystem.localeCompare(rightSystem);
            if (systemDiff !== 0) {
                return systemDiff;
            }
            const leftGain = knownGain(left);
            const rightGain = knownGain(right);
            if (leftGain !== rightGain) {
                return rightGain - leftGain;
            }
            const leftDisplay = stripRedundantSystemPrefix(left.label, leftSystem);
            const rightDisplay = stripRedundantSystemPrefix(right.label, rightSystem);
            return leftDisplay.localeCompare(rightDisplay);
        });

    const inactiveBySystem: { systemLabel: string; contributors: BreakdownContributor[] }[] = [];
    for (const contributor of sortedInactive) {
        const systemLabel = getContributorSystemLabel(contributor);
        const lastGroup = inactiveBySystem[inactiveBySystem.length - 1];
        if (!preserveOrder && lastGroup && lastGroup.systemLabel === systemLabel) {
            lastGroup.contributors.push(contributor);
        } else {
            inactiveBySystem.push({ systemLabel, contributors: [contributor] });
        }
    }

    return {
        active: sortedActive,
        inactive: sortedInactive,
        inactiveBySystem,
    };
}

export type BreakdownSourceFilterMode = 'active' | 'unlockable' | 'all';

function escapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Returns true when a contributor's label already mentions its resolved game system. */
export function labelMentionsSystem(label: string, systemLabel: string): boolean {
    if (stripRedundantSystemPrefix(label, systemLabel) !== label) {
        return true;
    }
    const lowerLabel = label.toLowerCase();
    const lowerSystem = systemLabel.toLowerCase();
    if (lowerLabel.includes(lowerSystem)) {
        return true;
    }
    if (lowerSystem.endsWith('s') && lowerSystem.length > 3) {
        const singular = lowerSystem.slice(0, -1);
        const singularPattern = new RegExp(`\\b${escapeRegExp(singular)}\\b`, 'i');
        if (singularPattern.test(label)) {
            return true;
        }
    }
    return false;
}

const BREAKDOWN_ID_PREFIX_TO_DOMAIN: Readonly<Record<string, SourceDomainKey>> = {
    player: 'playerStats',
    skilling: 'playerStats',
    goldenFood: 'goldenFood',
    capacity: 'playerStats',
    anvil: 'anvil',
    orion: 'orion',
    statues: 'statues',
    alchemy: 'alchemy',
    arcade: 'arcade',
    poppy: 'poppy',
    votes: 'votes',
    bubba: 'bubba',
    construction: 'construction',
    printer: 'printer',
    refinery: 'refinery',
    equinox: 'equinox',
    worship: 'worship',
    breeding: 'breeding',
    cooking: 'cooking',
    lab: 'lab',
    divinity: 'divinity',
    gaming: 'gaming',
    hole: 'hole',
    sailing: 'sailing',
    farming: 'farming',
    sneaking: 'sneaking',
    summoning: 'summoning',
    coralReef: 'coralReef',
    gallery: 'gallery',
    jellyOperator: 'jellyOperator',
    minehead: 'minehead',
    research: 'research',
    spelunking: 'spelunking',
    sushi: 'sushi',
};

/** Resolves the breakdown's own domain so same-domain rows do not repeat obvious context. */
export function resolveBreakdownOwningDomain(breakdown: StatBreakdown): SourceDomainKey | undefined {
    if (breakdown.owningDomain) {
        return breakdown.owningDomain;
    }
    const prefix = breakdown.id.split('.')[0];
    if (prefix in BREAKDOWN_ID_PREFIX_TO_DOMAIN) {
        return BREAKDOWN_ID_PREFIX_TO_DOMAIN[prefix];
    }
    if (prefix in SOURCE_SYSTEM_LABELS) {
        return prefix as SourceDomainKey;
    }
    return undefined;
}

const GENERIC_REMAINDERS = new Set(['base', 'bonus', 'bonuses', 'total', 'speed', 'rate', 'multiplier', 'multipliers']);

const EXACT_SYSTEM_ALIASES: Readonly<Record<string, readonly string[]>> = {
    'Atom Collider': ['Atom'],
    'Emperor Showdown': ['Emperor'],
    'Orion Owl': ['Orion'],
    'Poppy Kangaroo': ['Poppy'],
    'Research Grid': ['Research'],
    'Sushi Station': ['Sushi'],
    'The Button': ['Button'],
    'Upgrade Vault': ['Vault'],
    'Weekly Ballot': ['Ballot'],
};

function getSystemAliasCandidates(systemLabel: string): string[] {
    const candidates = [systemLabel];
    if (systemLabel.endsWith('s') && systemLabel.length > 3) {
        candidates.push(systemLabel.slice(0, -1));
    }
    const extra = EXACT_SYSTEM_ALIASES[systemLabel];
    if (extra) {
        candidates.push(...extra);
    }
    return candidates;
}

function isExactSystemAlias(text: string, systemLabel: string): boolean {
    const normalized = text.trim().toLowerCase();
    return getSystemAliasCandidates(systemLabel).some(candidate => candidate.toLowerCase() === normalized);
}

function stripLeadingSystemAlias(text: string, systemLabel: string): string | undefined {
    const lowerText = text.toLowerCase();
    for (const candidate of getSystemAliasCandidates(systemLabel)) {
        const prefix = `${candidate} `;
        if (lowerText.startsWith(prefix.toLowerCase())) {
            const remainder = text.slice(prefix.length).trim();
            if (remainder.length > 0 && !/^set\b/i.test(remainder)) {
                return remainder;
            }
        }
    }
    return undefined;
}

function stripOwningDomainPrefix(label: string, systemLabel: string): string {
    const separatorIndex = label.indexOf(' — ');
    if (separatorIndex > 0) {
        const prefix = label.slice(0, separatorIndex).trim();
        const rest = label.slice(separatorIndex + 3).trim();
        if (isExactSystemAlias(prefix, systemLabel)) {
            if (rest.length > 0 && !GENERIC_REMAINDERS.has(rest.toLowerCase())) {
                return rest;
            }
            return label;
        }
        const systemPrefix = `${systemLabel} `;
        if (prefix.toLowerCase().startsWith(systemPrefix.toLowerCase())) {
            const qualifier = prefix.slice(systemPrefix.length).trim();
            if (qualifier.length > 0 && rest.length > 0) {
                return `${qualifier} — ${rest}`;
            }
        }
        return label;
    }

    const colonIndex = label.indexOf(': ');
    if (colonIndex > 0) {
        const prefix = label.slice(0, colonIndex).trim();
        const rest = label.slice(colonIndex + 2).trim();
        if (isExactSystemAlias(prefix, systemLabel) && rest.length > 0 && !GENERIC_REMAINDERS.has(rest.toLowerCase())) {
            return rest;
        }
    }

    return label;
}

function stripTrailingSystemWord(label: string, systemLabel: string): string {
    const candidates = [systemLabel];
    if (systemLabel.endsWith('s') && systemLabel.length > 3) {
        candidates.push(systemLabel.slice(0, -1));
    }
    for (const candidate of candidates) {
        const suffixPattern = new RegExp(`\\s+${escapeRegExp(candidate)}$`, 'i');
        if (suffixPattern.test(label)) {
            const trimmed = label.replace(suffixPattern, '').trim();
            if (trimmed.length >= 2 && !GENERIC_REMAINDERS.has(trimmed.toLowerCase())) {
                return trimmed;
            }
        }
    }
    return label;
}

/**
 * Formats a contributor's player-facing label consistently across all breakdowns:
 * - Inside a grouped system block (`suppressSystemLabel`): strips redundant prefix -> `<Name>`.
 * - Same-domain contributor (`sourceDomain === owningDomain`): strips redundant owning-domain
 *   prefixes while preserving meaningful sub-system qualifiers.
 * - Cross-domain contributor: normalizes recognized system aliases to canonical
 *   `<Domain> — <Name>` while preserving meaningful qualifiers (never trailing `· <Domain>`).
 */
export function formatContributorDisplayLabel(
    contributor: BreakdownContributor,
    owningDomain?: SourceDomainKey,
    suppressSystemLabel = false,
): string {
    const rawLabel = contributor.label;
    if (suppressSystemLabel) {
        const systemLabel = getContributorSystemLabel(contributor);
        return stripRedundantSystemPrefix(rawLabel, systemLabel);
    }

    if (!contributor.sourceDomain) {
        return rawLabel;
    }

    const systemLabel = SOURCE_SYSTEM_LABELS[contributor.sourceDomain];
    if (!systemLabel) {
        return rawLabel;
    }

    if (owningDomain && contributor.sourceDomain === owningDomain) {
        return stripOwningDomainPrefix(rawLabel, systemLabel);
    }

    // Normalize recognized aliases before " — " while preserving meaningful qualifiers.
    const separatorIndex = rawLabel.indexOf(' — ');
    if (separatorIndex > 0) {
        const prefix = rawLabel.slice(0, separatorIndex).trim();
        const rest = rawLabel.slice(separatorIndex + 3).trim();
        if (isExactSystemAlias(prefix, systemLabel) && rest.length > 0) {
            return `${systemLabel} — ${rest}`;
        }
        return rawLabel;
    }

    const colonIndex = rawLabel.indexOf(': ');
    if (colonIndex > 0) {
        const prefix = rawLabel.slice(0, colonIndex).trim();
        const rest = rawLabel.slice(colonIndex + 2).trim();
        if (isExactSystemAlias(prefix, systemLabel) && rest.length > 0) {
            return `${systemLabel} — ${rest}`;
        }
    }

    // Exact match to system name or alias (e.g. "Upgrade Vault") should not duplicate itself.
    if (isExactSystemAlias(rawLabel, systemLabel)) {
        return systemLabel;
    }

    // Leading "<System> <Name>" or "<Alias> <Name>" -> "<System> — <Name>".
    const strippedLeading = stripLeadingSystemAlias(rawLabel, systemLabel);
    if (strippedLeading) {
        return `${systemLabel} — ${strippedLeading}`;
    }

    const cleaned = stripTrailingSystemWord(rawLabel, systemLabel);
    return `${systemLabel} — ${cleaned}`;
}

function contributorPassesOwnFilter(
    contributor: BreakdownContributor,
    filterMode: BreakdownSourceFilterMode,
): boolean {
    if (filterMode === 'all') {
        return true;
    }
    if (contributor.active) {
        return true;
    }
    if (filterMode === 'unlockable') {
        return contributor.potentialValue !== undefined || contributor.cap !== undefined;
    }
    return false;
}

function contributorMatchesOwnSearch(
    contributor: BreakdownContributor,
    normalizedQuery: string,
    owningDomain?: SourceDomainKey,
): boolean {
    if (!normalizedQuery) {
        return true;
    }
    if (contributor.label.toLowerCase().includes(normalizedQuery)) {
        return true;
    }
    if (formatContributorDisplayLabel(contributor, owningDomain).toLowerCase().includes(normalizedQuery)) {
        return true;
    }
    if (getContributorSystemLabel(contributor).toLowerCase().includes(normalizedQuery)) {
        return true;
    }
    if (contributor.note?.toLowerCase().includes(normalizedQuery)) {
        return true;
    }
    if (contributor.gate?.toLowerCase().includes(normalizedQuery)) {
        return true;
    }
    return false;
}

/**
 * Applies `filterMode` and `searchQuery` together across the full contributor tree.
 * Non-matching sibling children are pruned, and a parent stays only when it matches
 * directly (and passes the filter or retains eligible children) or when at least one
 * descendant matches both `filterMode` and `searchQuery`.
 */
export function filterContributorTree(
    contributors: readonly BreakdownContributor[],
    filterMode: BreakdownSourceFilterMode,
    searchQuery: string,
    owningDomain?: SourceDomainKey,
): BreakdownContributor[] {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const flattened = flattenTransparentContributors(contributors);
    const result: BreakdownContributor[] = [];

    for (const contributor of flattened) {
        const hasChildren = contributor.components !== undefined && contributor.components.length > 0;
        const ownSearchMatches = contributorMatchesOwnSearch(contributor, normalizedQuery, owningDomain);
        const ownFilterPasses = contributorPassesOwnFilter(contributor, filterMode);

        if (!hasChildren) {
            if (ownSearchMatches && ownFilterPasses) {
                result.push(contributor);
            }
            continue;
        }

        const prunedChildren = filterContributorTree(contributor.components!, filterMode, normalizedQuery, owningDomain);

        if (prunedChildren.length > 0 || (ownSearchMatches && ownFilterPasses)) {
            result.push({
                ...contributor,
                components: prunedChildren,
            });
        }
    }

    return result;
}

/** Counts every visible contributor row across a contributor tree (including nested components). */
export function countContributorTree(
    contributors: readonly BreakdownContributor[],
): number {
    let total = 0;
    for (const contributor of flattenTransparentContributors(contributors)) {
        total += 1;
        if (contributor.components && contributor.components.length > 0) {
            total += countContributorTree(contributor.components);
        }
    }
    return total;
}

export interface BreakdownSourceSummary {
    readonly activeCount: number;
    readonly unlockableIncludedCount: number;
    readonly totalCount: number;
    readonly hasUnlockableOnly: boolean;
    readonly hasZeroOnly: boolean;
}

/** Counts inspectable sources consistently across top-level and nested breakdown rows. */
export function summarizeBreakdownSources(
    groups: readonly DisplayBreakdownGroup[],
    extraSections?: readonly { readonly contributors: readonly BreakdownContributor[] }[],
): BreakdownSourceSummary {
    let activeCount = 0;
    let unlockableIncludedCount = 0;
    let totalCount = 0;

    const tally = (contributors: readonly BreakdownContributor[]) => {
        activeCount += countContributorTree(filterContributorTree(contributors, 'active', ''));
        unlockableIncludedCount += countContributorTree(filterContributorTree(contributors, 'unlockable', ''));
        totalCount += countContributorTree(filterContributorTree(contributors, 'all', ''));
    };

    for (const group of groups) {
        tally(group.contributors);
    }
    if (extraSections) {
        for (const section of extraSections) {
            tally(section.contributors);
        }
    }

    return {
        activeCount,
        unlockableIncludedCount,
        totalCount,
        hasUnlockableOnly: unlockableIncludedCount > activeCount,
        hasZeroOnly: totalCount > unlockableIncludedCount,
    };
}
