export type ContributorOperation = 'base' | 'addFlat' | 'addPercent' | 'multiply';

export type StatFormatKind = 'number' | 'percent' | 'multiplier' | 'inverse' | 'ratePerHour';

export interface BreakdownContributor {
    /** Stable machine identifier for testing, diffing, and bonus indexing. */
    readonly id: string;
    /** Player-facing label using game vocabulary. */
    readonly label: string;
    /** Optional canonical domain key (e.g. 'alchemy', 'stamps', 'cards', 'companions', 'talents'). */
    readonly sourceDomain?: string;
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
    /** Optional nested sub-contributors that roll up into this contributor's `currentValue`. */
    readonly components?: readonly BreakdownContributor[];
    /**
     * When true, this contributor exists only to preserve exact IEEE-754 parenthesization
     * of its child `components`. UI displays and bonus indexers flatten transparent nodes
     * directly to their `components`.
     */
    readonly transparent?: boolean;
}

export type PoolKind =
    | 'base'
    | 'addFlat'
    | 'addPercent'
    | 'multiply'
    | 'cappedAddFlat'
    | 'clamp'
    | 'floor'
    | 'inverseFloor';

export interface PoolDisplayGroup {
    readonly id: string;
    readonly label: string;
    /** When true, UI preserves natural/index order instead of sorting by largest contribution. */
    readonly preserveOrder?: boolean;
}

export interface ContributionPool {
    readonly id: string;
    readonly label: string;
    readonly kind: PoolKind;
    readonly contributors: readonly BreakdownContributor[];
    /**
     * Optional UI display group allowing mathematically ordered pools (e.g. IEEE-754 ordering
     * steps) to merge under one player-facing mathematical role (Base, Additive, Flat, Multipliers)
     * without changing formula evaluation order.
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
}

export interface StatBreakdown {
    readonly id: string;
    readonly name: string;
    readonly value: number;
    readonly format: StatFormatKind;
    readonly prefix?: string;
    readonly suffix?: string;
    readonly max?: number;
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

/** Evaluates ordered contribution pools into a single numeric result. */
export function evaluateStatBreakdown(pools: readonly ContributionPool[]): number {
    let accumulator = 0;

    for (const pool of pools) {
        switch (pool.kind) {
            case 'base':
                accumulator = sumContributors(pool.contributors, pool.reductionOrder);
                break;

            case 'addFlat':
                accumulator = accumulator + sumContributors(pool.contributors, pool.reductionOrder);
                break;

            case 'addPercent': {
                const totalPercent = sumContributors(pool.contributors, pool.reductionOrder);
                switch (pool.percentMode ?? 'factor') {
                    case 'direct':
                        accumulator = accumulator + totalPercent / 100;
                        break;
                    case 'raw':
                        accumulator = accumulator + totalPercent;
                        break;
                    case 'factor':
                        accumulator = accumulator * (1 + totalPercent / 100);
                        break;
                }
                break;
            }

            case 'multiply':
                // Multiply sequentially into accumulator to preserve left-to-right IEEE-754 order.
                for (const contributor of pool.contributors) {
                    accumulator *= contributor.currentValue;
                }
                break;

            case 'cappedAddFlat': {
                const ceiling = pool.ceiling ?? Number.POSITIVE_INFINITY;
                if (accumulator < ceiling) {
                    accumulator = Math.min(
                        ceiling,
                        accumulator + sumContributors(pool.contributors, pool.reductionOrder),
                    );
                }
                break;
            }

            case 'clamp':
                if (pool.min !== undefined) {
                    accumulator = Math.max(pool.min, accumulator);
                }
                if (pool.max !== undefined) {
                    accumulator = Math.min(pool.max, accumulator);
                }
                break;

            case 'floor':
                accumulator = Math.floor(accumulator);
                break;

            case 'inverseFloor':
                accumulator = accumulator > 0 ? Math.floor(1 / accumulator) : 0;
                break;
        }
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

export interface DisplayBreakdownGroup {
    readonly id: string;
    readonly label: string;
    readonly operation: ContributorOperation;
    readonly contributors: readonly BreakdownContributor[];
    readonly activeCount: number;
    readonly combinedValue: number;
    readonly preserveOrder: boolean;
}

/**
 * Merges formula pools into logical player-facing display groups (e.g. Base, Additive bonuses,
 * Flat bonuses, Multipliers) while keeping `evaluateStatBreakdown` strictly bound to exact
 * evaluation order.
 */
export function groupBreakdownForDisplay(
    breakdown: StatBreakdown,
): DisplayBreakdownGroup[] {
    const groupsById = new Map<string, {
        id: string;
        label: string;
        contributors: BreakdownContributor[];
        preserveOrder: boolean;
    }>();

    for (const pool of breakdown.pools) {
        const flattened = flattenTransparentContributors(pool.contributors);
        if (flattened.length === 0) {
            continue;
        }
        const groupId = pool.displayGroup?.id ?? pool.id;
        const groupLabel = pool.displayGroup?.label ?? pool.label;
        const poolPreserveOrder = pool.displayGroup?.preserveOrder ?? (pool.kind === 'base');
        let bucket = groupsById.get(groupId);
        if (!bucket) {
            bucket = { id: groupId, label: groupLabel, contributors: [], preserveOrder: poolPreserveOrder };
            groupsById.set(groupId, bucket);
        } else if (poolPreserveOrder) {
            bucket.preserveOrder = true;
        }
        bucket.contributors.push(...flattened);
    }

    const result: DisplayBreakdownGroup[] = [];
    for (const bucket of groupsById.values()) {
        const activeContributors = bucket.contributors.filter(c => c.active);
        const allMultiply = bucket.contributors.every(c => c.operation === 'multiply');
        const allPercent = bucket.contributors.every(c => c.operation === 'addPercent');
        const allFlat = bucket.contributors.every(c => c.operation === 'addFlat');

        let operation: ContributorOperation = 'base';
        let combinedValue = 0;

        if (allMultiply) {
            operation = 'multiply';
            combinedValue = bucket.contributors.reduce((prod, c) => prod * c.currentValue, 1);
        } else if (allPercent) {
            operation = 'addPercent';
            combinedValue = bucket.contributors.reduce((sum, c) => sum + c.currentValue, 0);
        } else if (allFlat) {
            operation = 'addFlat';
            combinedValue = bucket.contributors.reduce((sum, c) => sum + c.currentValue, 0);
        } else {
            operation = 'base';
            combinedValue = bucket.contributors.reduce((sum, c) => sum + c.currentValue, 0);
        }

        result.push({
            id: bucket.id,
            label: bucket.label,
            operation,
            contributors: bucket.contributors,
            activeCount: activeContributors.length,
            combinedValue,
            preserveOrder: bucket.preserveOrder,
        });
    }

    return result;
}

const SOURCE_SYSTEM_LABELS: Readonly<Record<string, string>> = {
    achievements: 'Achievements',
    alchemy: 'Alchemy',
    arcade: 'Arcade',
    breeding: 'Breeding',
    bribes: 'Bribes',
    bubba: 'Bubba',
    cards: 'Cards',
    collider: 'Atom Collider',
    companions: 'Companions',
    construction: 'Construction',
    cooking: 'Cooking',
    dungeons: 'Dungeons',
    emperor: 'Emperor Showdown',
    equinox: 'Equinox',
    equipment: 'Equipment',
    equipmentSets: 'Equipment',
    family: 'Family',
    farming: 'Farming',
    friends: 'Friends',
    gaming: 'Gaming',
    gemShop: 'Gem Shop',
    goldenFood: 'Golden Food',
    grimoire: 'Grimoire',
    guild: 'Guild',
    hole: 'Hole',
    jellyOperator: 'Jelly Operator',
    lab: 'Lab',
    legendTalents: 'Legend Talents',
    menagerie: 'Menagerie',
    minehead: 'Minehead',
    orion: 'Orion Owl',
    playerStats: 'Player Stats',
    postOffice: 'Post Office',
    prayers: 'Prayers',
    research: 'Research Grid',
    rift: 'Rift',
    royalArmory: 'Royal Armory',
    sailing: 'Sailing',
    shrines: 'Shrines',
    sigils: 'Alchemy',
    sneaking: 'Sneaking',
    spelunking: 'Spelunking',
    stamps: 'Stamps',
    starSigns: 'Star Signs',
    summoning: 'Summoning',
    sushi: 'Sushi Station',
    talents: 'Talents',
    tome: 'Tome',
    upgradeVault: 'Upgrade Vault',
    votes: 'Weekly Ballot',
    worship: 'Worship',
};

const STRIPPABLE_SYSTEM_PREFIXES: Readonly<Record<string, readonly string[]>> = {
    Achievements: ['Achievements — ', 'Achievement — '],
    Alchemy: ['Alchemy — ', 'Alchemy '],
    Cards: ['Cards — ', 'Card — '],
    Companions: ['Companions — ', 'Companion — '],
    Cooking: ['Cooking — ', 'Cooking '],
    Equipment: ['Equipment — '],
    Equinox: ['Equinox — ', 'Equinox '],
    Farming: ['Farming — ', 'Farming '],
    Hole: ['Hole — ', 'Hole '],
    Lab: ['Lab — ', 'Lab '],
    Minehead: ['Minehead — '],
    Sneaking: ['Sneaking — ', 'Sneaking '],
    Stamps: ['Stamps — ', 'Stamp — '],
    Talents: ['Talents — ', 'Talent — '],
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

    const sortedActive = preserveOrder
        ? active
        : [...active].sort((left, right) => {
            if (right.currentValue !== left.currentValue) {
                return right.currentValue - left.currentValue;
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
