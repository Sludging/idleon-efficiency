import type {
    CombinatorialSolver,
    SolverContext,
    SolverResult,
} from '../../../../lib/efficiencyEngine/combinatorialSolver';
import { registerCombinatorialSolver } from '../../../../lib/efficiencyEngine/solverRegistry';

export const SAILING_SOLVER_ID = 'sailing-assignment';

const SCORE_EPSILON = 1e-12;
const BOAT_UPGRADE_HORIZON_HOURS = 24;
const BOAT_UPGRADE_MAX_ROUNDS = 30;
const CAPTAIN_STAY_PUT_WEIGHT_FACTOR = 1e-10;
const BOAT_UPGRADE_ALT_SEED_MARGIN = 0.005;
const BOAT_UPGRADE_MIN_SWITCH_GAIN = 0.001;
const RARE_TREASURE_CHANCE = 0.05;
const MAX_BOAT_UPGRADE_TREASURE_INDEX = 30;
const LOOT_BREAKPOINT_STEP = 8;
const SPEED_BREAKPOINT_STEP = 7;
const CAPPED_SPEED_RESIDUAL_WEIGHT = 0.15;
const CHEST_ARTIFACT_MULTIPLIERS: readonly number[] = [
    1,
    1.4,
    1.4 * 1.4,
    1.4 * 1.4 * 1.4,
    1.4 * 1.4 * 1.4 * 1.4,
    30,
];
const CHEST_LOOT_MULTIPLIERS: readonly number[] = [
    1,
    1.85,
    1.85 * 1.85,
    1.85 * 1.85 * 1.85,
    1.85 * 1.85 * 1.85 * 1.85,
    20,
];

export type SailingObjective =
    | 'island-discovery'
    | 'artifact-find'
    | 'boat-upgrades'
    | 'target-treasure';

export type SailingTargetMode = 'auto' | 'single-island' | 'keep-current';

export type SailingBoatUpgradeTarget =
    | 'value-breakpoints'
    | 'most-levels'
    | 'reach-400'
    | 'push-600';

export interface SailingSolverBoatInput {
    readonly index: number;
    readonly baseSpeedWithoutCaptain: number;
    readonly baseLootWithoutCaptain: number;
    readonly daveyJonesResearchBonus: number;
    readonly lootUpgrades: number;
    readonly speedUpgrades: number;
    readonly lootUpgradeTreasureType: number;
    readonly speedUpgradeTreasureType: number;
    readonly currentCaptainIndex: number | null;
    readonly currentIslandIndex: number | null;
}

export interface SailingSolverCaptainInput {
    readonly index: number;
    readonly label: string;
    readonly level: number;
    readonly tier: number;
    readonly speedBonus: number;
    readonly lootBonus: number;
    readonly cloudBonus: number;
    readonly artifactBonus: number;
    readonly rareChestBonus: number;
}

export interface SailingSolverIslandInput {
    readonly index: number;
    readonly name: string;
    readonly distance: number;
    readonly discovered: boolean;
    readonly discoverProgress: number;
    readonly unlockQty: number;
    readonly eligibleArtifactDenominators: readonly number[];
}

export interface SailingBoatAssignment {
    readonly boatIndex: number;
    readonly captainIndex: number | null;
    readonly islandIndex: number | null;
}

export interface SailingAssignmentLayout {
    readonly assignments: readonly SailingBoatAssignment[];
}

export interface SailingSolverInput {
    readonly objective: SailingObjective;
    readonly targetMode: SailingTargetMode;
    readonly targetIslandIndex: number | null;
    readonly boatUpgradeTarget: SailingBoatUpgradeTarget;
    readonly minTravelTimeMinutes: number;
    readonly arrowheadTierBonus: number;
    readonly extraChestStacks: number;
    readonly sailingLevel: number;
    readonly sharedArtifactAdditive: number;
    readonly sharedArtifactMultiplier: number;
    readonly treasureBalances: readonly number[];
    readonly boats: readonly SailingSolverBoatInput[];
    readonly captains: readonly SailingSolverCaptainInput[];
    readonly islands: readonly SailingSolverIslandInput[];
    readonly baselineLayout: SailingAssignmentLayout;
}

export interface SailingBoatEvaluation {
    readonly boatIndex: number;
    readonly captainIndex: number | null;
    readonly islandIndex: number | null;
    readonly rawSpeed: number;
    readonly clampedSpeed: number;
    readonly atMinTravelTime: boolean;
    readonly tripHours: number;
    readonly tripsPerHour: number;
    readonly cloudDiscoverPerHour: number;
    readonly tripsBeforeUnlock: number;
    readonly boatArtifactMultiplier: number;
    readonly expectedArtifactChancePerChest: number;
    readonly expectedArtifactsPerHour: number;
    readonly boatLootValue: number;
    readonly expectedLootPerChest: number;
    readonly expectedLootPerHour: number;
}

export interface SailingBoatUpgradeCandidateSummary {
    readonly boatIndex: number;
    readonly upgradeType: 'loot' | 'speed';
    readonly fromLevel: number;
    readonly toLevel: number;
    readonly treasureType: number;
    readonly totalCost: number;
    readonly breakpointsHit?: number;
}

export interface SailingBoatUpgradePlanSummary {
    readonly affordableLevelsNow: number;
    readonly affordableBoatsCount: number;
    readonly affordableUpgrades: readonly SailingBoatUpgradeCandidateSummary[];
    readonly farmedLevelsPer24h: number;
    readonly farmedLevelsPerHour: number;
    readonly farmedUpgrades24h: readonly SailingBoatUpgradeCandidateSummary[];
    readonly bottleneckTreasures: readonly {
        readonly treasureType: number;
        readonly islandIndex: number | null;
        readonly nextCost: number;
        readonly remainingBalance: number;
        readonly boatIndex: number;
        readonly upgradeType: 'loot' | 'speed';
        readonly targetLevel: number;
        readonly isBreakpoint: boolean;
    }[];
}

export interface SailingFleetEvaluation {
    readonly cloudDiscoverPerHour: number;
    readonly discreteUnlockHours: number | null;
    readonly activeDiscoveryBoats: number;
    readonly expectedArtifactsPerHour: number;
    readonly expectedLootPerHour: number;
    readonly boatLevelsPerHour: number;
    readonly boatLevelsPer24h: number;
    readonly boatBreakpointsPer24h: number;
    readonly score: number;
    readonly perBoat: readonly SailingBoatEvaluation[];
}

export interface SailingAssignmentMove {
    readonly boatIndex: number;
    readonly currentCaptainIndex: number | null;
    readonly recommendedCaptainIndex: number | null;
    readonly currentIslandIndex: number | null;
    readonly recommendedIslandIndex: number | null;
    readonly captainChanged: boolean;
    readonly islandChanged: boolean;
}

function nowMs(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
}

function scoreTolerance(a: number, b: number): number {
    return Math.max(Math.abs(a), Math.abs(b)) * SCORE_EPSILON;
}

/** Matches `Boat.getUpgradeCost` in `sailing.tsx` without class dependencies. */
export function calculateBoatUpgradeCost(treasureType: number, level: number): number {
    if (treasureType === 0) {
        return Math.round((5 + 4 * level) * Math.pow(1.17 - 0.12 * level / (level + 200), level));
    }
    if (treasureType % 2 === 1) {
        return Math.round((5 + 2 * level) * Math.pow(1.15 - 0.1 * level / (level + 200), level));
    }
    return Math.round((2 + level) * Math.pow(1.12 - 0.07 * level / (level + 200), level));
}

/** Matches `Boat.getLootValue` base formula in `sailing.tsx` (steps every 8 levels). */
export function calculateBoatBaseLoot(lootUpgrades: number): number {
    const level = Math.max(0, lootUpgrades);
    const tier = Math.floor(level / LOOT_BREAKPOINT_STEP);
    return 5 + (2 + tier * tier) * level;
}

/** Matches `Boat.getSpeedBreakdown` base formula in `sailing.tsx` (steps every 7 levels). */
export function calculateBoatBaseSpeed(speedUpgrades: number): number {
    const level = Math.max(0, speedUpgrades);
    const tier = Math.floor(level / SPEED_BREAKPOINT_STEP);
    return 10 + (5 + tier * tier) * level;
}

/** Returns the next Loot (multiple of 8) or Speed (multiple of 7) breakpoint level strictly above `currentLevel`. */
export function getNextBoatBreakpointLevel(upgradeType: 'loot' | 'speed', currentLevel: number): number {
    const step = upgradeType === 'loot' ? LOOT_BREAKPOINT_STEP : SPEED_BREAKPOINT_STEP;
    return (Math.floor(Math.max(0, currentLevel) / step) + 1) * step;
}

function countBreakpointsCrossed(upgradeType: 'loot' | 'speed', fromLevel: number, toLevel: number): number {
    const step = upgradeType === 'loot' ? LOOT_BREAKPOINT_STEP : SPEED_BREAKPOINT_STEP;
    return Math.max(0, Math.floor(Math.max(0, toLevel) / step) - Math.floor(Math.max(0, fromLevel) / step));
}

function computeChestTierProbabilities(
    rareChestBonus: number,
    arrowheadTierBonus: number,
): readonly [number, number, number, number, number, number] {
    const rareDivisor = Math.max(1, 1 + (rareChestBonus + arrowheadTierBonus) / 200);
    const p5 = Math.min(1, 1e-8 * rareDivisor);
    const p4 = Math.max(0, Math.min(1, 23e-5 * rareDivisor) - p5);
    const p3 = Math.max(0, Math.min(1, 0.006 * rareDivisor) - (p5 + p4));
    const p2 = Math.max(0, Math.min(1, 0.04 * rareDivisor) - (p5 + p4 + p3));
    const p1 = Math.max(0, Math.min(1, 0.2 * rareDivisor) - (p5 + p4 + p3 + p2));
    const p0 = Math.max(0, 1 - (p5 + p4 + p3 + p2 + p1));
    return [p0, p1, p2, p3, p4, p5];
}

function computeExpectedChestLootMultiplier(
    rareChestBonus: number,
    arrowheadTierBonus: number,
    extraChestStacks: number,
): number {
    const probs = computeChestTierProbabilities(rareChestBonus, arrowheadTierBonus);
    let expected = 0;
    for (let tier = 0; tier <= 5; tier++) {
        const stacks = 1 + Math.min(4, tier) + extraChestStacks;
        expected += probs[tier] * stacks * CHEST_LOOT_MULTIPLIERS[tier];
    }
    return expected;
}

function computeIslandArtifactChanceForMultiplier(
    denominators: readonly number[],
    chestArtifactMultiplier: number,
): number {
    if (denominators.length === 0 || chestArtifactMultiplier <= 0) {
        return 0;
    }

    let missProbability = 1;
    for (let i = 0; i < denominators.length; i++) {
        const denom = denominators[i];
        if (denom <= 0) {
            continue;
        }
        const hitChance = Math.min(1, Math.max(0, chestArtifactMultiplier / denom));
        missProbability *= 1 - hitChance;
    }

    return Math.min(1, Math.max(0, 1 - missProbability));
}

function computeExpectedChestArtifactChance(
    denominators: readonly number[],
    boatArtifactMultiplier: number,
    rareChestBonus: number,
    arrowheadTierBonus: number,
): number {
    if (denominators.length === 0) {
        return 0;
    }

    const probs = computeChestTierProbabilities(rareChestBonus, arrowheadTierBonus);
    let expected = 0;
    for (let tier = 0; tier <= 5; tier++) {
        if (probs[tier] <= 0) {
            continue;
        }
        const tierMult = boatArtifactMultiplier * CHEST_ARTIFACT_MULTIPLIERS[tier];
        expected += probs[tier] * computeIslandArtifactChanceForMultiplier(denominators, tierMult);
    }
    return expected;
}

function evaluateSingleBoat(
    input: SailingSolverInput,
    boat: SailingSolverBoatInput,
    captain: SailingSolverCaptainInput | undefined,
    island: SailingSolverIslandInput | undefined,
    isDiscoveryRoute: boolean,
    countsForDiscovery: boolean = isDiscoveryRoute,
    countsForTargetIsland: boolean = true,
): SailingBoatEvaluation {
    const speedBonus = captain?.speedBonus ?? 0;
    const lootBonus = captain?.lootBonus ?? 0;
    const cloudBonus = captain?.cloudBonus ?? 0;
    const artifactBonus = captain?.artifactBonus ?? 0;
    const rareChestBonus = captain?.rareChestBonus ?? 0;

    const rawSpeed = boat.baseSpeedWithoutCaptain * (1 + speedBonus / 100);
    const minHours = Math.max(1 / 60, input.minTravelTimeMinutes / 60);

    let clampedSpeed = rawSpeed;
    let atMinTravelTime = false;
    let tripHours = 0;
    let tripsPerHour = 0;

    if (island && island.distance > 0 && rawSpeed > 0) {
        if (isDiscoveryRoute) {
            tripHours = island.distance / rawSpeed;
            tripsPerHour = rawSpeed / island.distance;
        } else {
            const maxAllowedSpeed = island.distance / minHours;
            if (rawSpeed >= maxAllowedSpeed) {
                clampedSpeed = maxAllowedSpeed;
                atMinTravelTime = true;
            }
            tripHours = island.distance / clampedSpeed;
            tripsPerHour = clampedSpeed / island.distance;
        }
    }

    const cloudDiscoverPerHour = countsForDiscovery ? rawSpeed * (1 + cloudBonus / 100) : 0;

    const boatArtifactMultiplier = Math.max(
        1,
        (1 + (input.sharedArtifactAdditive + artifactBonus) / 100)
            * input.sharedArtifactMultiplier
            * boat.daveyJonesResearchBonus,
    );
    const expectedArtifactChancePerChest = island && !isDiscoveryRoute && countsForTargetIsland
        ? computeExpectedChestArtifactChance(
            island.eligibleArtifactDenominators,
            boatArtifactMultiplier,
            rareChestBonus,
            input.arrowheadTierBonus,
        )
        : 0;
    const expectedArtifactsPerHour = tripsPerHour * expectedArtifactChancePerChest;

    const boatLootValue = boat.baseLootWithoutCaptain * (1 + lootBonus / 100);
    const expectedLootPerChest = boatLootValue * computeExpectedChestLootMultiplier(
        rareChestBonus,
        input.arrowheadTierBonus,
        input.extraChestStacks,
    );
    const expectedLootPerHour = island && !isDiscoveryRoute && countsForTargetIsland
        ? tripsPerHour * expectedLootPerChest
        : 0;

    return {
        boatIndex: boat.index,
        captainIndex: captain?.index ?? null,
        islandIndex: island?.index ?? null,
        rawSpeed,
        clampedSpeed,
        atMinTravelTime,
        tripHours,
        tripsPerHour,
        cloudDiscoverPerHour,
        tripsBeforeUnlock: 0,
        boatArtifactMultiplier,
        expectedArtifactChancePerChest,
        expectedArtifactsPerHour,
        boatLootValue,
        expectedLootPerChest,
        expectedLootPerHour,
    };
}

interface SimulatedBoatLevels {
    readonly boatIndex: number;
    lootUpgrades: number;
    speedUpgrades: number;
    readonly lootTreasure: number;
    readonly speedTreasure: number;
}

interface TreasureSlotRef {
    readonly boatIdx: number;
    readonly type: 'loot' | 'speed';
}

interface BreakpointBundleContext {
    readonly meanBaseLoot: number;
    readonly meanBaseSpeed: number;
    readonly speedCapBaseByBoat: Float64Array;
}

interface BreakpointBundleEvaluation {
    readonly nextLevel: number;
    readonly levels: number;
    readonly cost: number;
    readonly valueGain: number;
    readonly valuePerResource: number;
}

interface PostWalletBoatState {
    readonly boats: SimulatedBoatLevels[];
    readonly balances: number[];
    readonly lootCosts: Float64Array;
    readonly speedCosts: Float64Array;
    readonly slotsByTreasure: readonly (readonly TreasureSlotRef[])[];
    readonly breakpointContext: BreakpointBundleContext;
    readonly walletBaselineProgress: number;
    readonly affordableLevelsNow: number;
    readonly affordableBoatsCount: number;
    readonly affordableUpgrades: SailingBoatUpgradeCandidateSummary[];
}

function buildBreakpointBundleContext(input: SailingSolverInput): BreakpointBundleContext {
    const boatCount = input.boats.length;
    if (boatCount === 0) {
        return {
            meanBaseLoot: 1,
            meanBaseSpeed: 1,
            speedCapBaseByBoat: new Float64Array(0),
        };
    }

    let sumBaseLoot = 0;
    let sumBaseSpeed = 0;
    for (let i = 0; i < boatCount; i++) {
        sumBaseLoot += calculateBoatBaseLoot(input.boats[i].lootUpgrades);
        sumBaseSpeed += calculateBoatBaseSpeed(input.boats[i].speedUpgrades);
    }

    let maxDiscoveredDistance = 0;
    for (let i = 0; i < input.islands.length; i++) {
        const island = input.islands[i];
        if (island.discovered && island.distance > maxDiscoveredDistance) {
            maxDiscoveredDistance = island.distance;
        }
    }

    const minHours = Math.max(1 / 60, input.minTravelTimeMinutes / 60);
    const capFullSpeed = maxDiscoveredDistance > 0 ? maxDiscoveredDistance / minHours : Number.POSITIVE_INFINITY;
    const speedCapBaseByBoat = new Float64Array(boatCount);

    for (let i = 0; i < boatCount; i++) {
        const boat = input.boats[i];
        if (!Number.isFinite(capFullSpeed) || boat.baseSpeedWithoutCaptain <= 0) {
            speedCapBaseByBoat[i] = Number.POSITIVE_INFINITY;
        } else {
            const curBase = calculateBoatBaseSpeed(boat.speedUpgrades);
            speedCapBaseByBoat[i] = capFullSpeed * (curBase / boat.baseSpeedWithoutCaptain);
        }
    }

    return {
        meanBaseLoot: Math.max(1, sumBaseLoot / boatCount),
        meanBaseSpeed: Math.max(1, sumBaseSpeed / boatCount),
        speedCapBaseByBoat,
    };
}

function evaluateBreakpointBundle(
    upgradeType: 'loot' | 'speed',
    currentLevel: number,
    treasureType: number,
    boatIdx: number,
    ctx: BreakpointBundleContext,
): BreakpointBundleEvaluation {
    const nextLevel = getNextBoatBreakpointLevel(upgradeType, currentLevel);
    const levels = nextLevel - currentLevel;
    let cost = 0;
    for (let lvl = currentLevel; lvl < nextLevel; lvl++) {
        cost += calculateBoatUpgradeCost(treasureType, lvl);
    }

    let valueGain = 0;
    if (upgradeType === 'loot') {
        const rawDelta = Math.max(0, calculateBoatBaseLoot(nextLevel) - calculateBoatBaseLoot(currentLevel));
        valueGain = rawDelta / ctx.meanBaseLoot;
    } else {
        const curBase = calculateBoatBaseSpeed(currentLevel);
        const nextBase = calculateBoatBaseSpeed(nextLevel);
        const rawDelta = Math.max(0, nextBase - curBase);
        const capBase = ctx.speedCapBaseByBoat[boatIdx] ?? Number.POSITIVE_INFINITY;
        const cappedDelta = Math.max(0, Math.min(nextBase, capBase) - Math.min(curBase, capBase));
        valueGain = (cappedDelta + CAPPED_SPEED_RESIDUAL_WEIGHT * (rawDelta - cappedDelta)) / ctx.meanBaseSpeed;
    }

    return {
        nextLevel,
        levels,
        cost,
        valueGain,
        valuePerResource: cost > 0 ? valueGain / cost : 0,
    };
}

function isBoatEligibleForUpgradeTarget(
    boat: SimulatedBoatLevels,
    target: SailingBoatUpgradeTarget,
): boolean {
    const total = boat.lootUpgrades + boat.speedUpgrades;
    if (target === 'reach-400') {
        return total < 400;
    }
    if (target === 'push-600') {
        return boat.boatIndex < 20;
    }
    return true;
}

function getUpgradePriorityMultiplier(
    boat: SimulatedBoatLevels,
    target: SailingBoatUpgradeTarget,
): number {
    if (target !== 'push-600') {
        return 1;
    }
    const total = boat.lootUpgrades + boat.speedUpgrades;
    // Reward levels above 600 directly, while gently favoring boats closest to 600 before crossing.
    if (total >= 600) {
        return 2;
    }
    return 1 + Math.max(0, total) / 1200;
}

function simulateBoatUpgradePurchases(
    startBoats: readonly SimulatedBoatLevels[],
    startBalances: readonly number[],
    target: SailingBoatUpgradeTarget,
    maxSteps: number,
    breakpointContext: BreakpointBundleContext,
): {
    boats: SimulatedBoatLevels[];
    balances: number[];
    levelsBought: number;
    breakpointsBought: number;
    weightedProgress: number;
    boughtBySlot: Map<string, SailingBoatUpgradeCandidateSummary>;
} {
    const boats: SimulatedBoatLevels[] = startBoats.map(b => ({ ...b }));
    const balances = startBalances.map(v => Math.max(0, Number.isFinite(v) ? v : 0));
    const boughtBySlot = new Map<string, SailingBoatUpgradeCandidateSummary>();
    let levelsBought = 0;
    let breakpointsBought = 0;
    let weightedLevels = 0;
    let fractionalProgress = 0;

    // Cache next upgrade cost per boat slot to avoid recomputing Math.pow for untouched boats.
    const lootCosts = new Float64Array(boats.length);
    const speedCosts = new Float64Array(boats.length);
    for (let i = 0; i < boats.length; i++) {
        lootCosts[i] = calculateBoatUpgradeCost(boats[i].lootTreasure, boats[i].lootUpgrades);
        speedCosts[i] = calculateBoatUpgradeCost(boats[i].speedTreasure, boats[i].speedUpgrades);
    }

    // Group slot indices by treasure type so we only touch treasures that actually have enough balance.
    const slotsByTreasure: Array<Array<{ boatIdx: number; type: 'loot' | 'speed' }>> = Array.from(
        { length: MAX_BOAT_UPGRADE_TREASURE_INDEX + 1 },
        () => [],
    );
    for (let i = 0; i < boats.length; i++) {
        slotsByTreasure[boats[i].lootTreasure].push({ boatIdx: i, type: 'loot' });
        slotsByTreasure[boats[i].speedTreasure].push({ boatIdx: i, type: 'speed' });
    }

    if (target === 'value-breakpoints') {
        // Value-per-resource breakpoint mode: evaluate whole Loot (x8) / Speed (x7) breakpoint bundles
        // independently per treasure pool so shared treasures finish high-value jumps first.
        for (let t = 0; t <= MAX_BOAT_UPGRADE_TREASURE_INDEX; t++) {
            const slots = slotsByTreasure[t];
            if (slots.length === 0 || balances[t] <= 0) {
                continue;
            }
            let stepsForTreasure = 0;
            while (stepsForTreasure < maxSteps) {
                let bestSlotIdx = -1;
                let bestBundle: BreakpointBundleEvaluation | null = null;

                for (let s = 0; s < slots.length; s++) {
                    const slot = slots[s];
                    const boat = boats[slot.boatIdx];
                    const curLvl = slot.type === 'loot' ? boat.lootUpgrades : boat.speedUpgrades;
                    const bundle = evaluateBreakpointBundle(slot.type, curLvl, t, slot.boatIdx, breakpointContext);
                    if (bundle.cost > 0 && (!bestBundle || bundle.valuePerResource > bestBundle.valuePerResource)) {
                        bestBundle = bundle;
                        bestSlotIdx = s;
                    }
                }

                if (bestSlotIdx < 0 || !bestBundle || !Number.isFinite(bestBundle.cost)) {
                    break;
                }

                if (balances[t] < bestBundle.cost) {
                    fractionalProgress += Math.min(0.9999, balances[t] / bestBundle.cost) * bestBundle.valueGain;
                    break;
                }

                const slot = slots[bestSlotIdx];
                const boat = boats[slot.boatIdx];
                const fromLevel = slot.type === 'loot' ? boat.lootUpgrades : boat.speedUpgrades;
                balances[t] = Math.max(0, balances[t] - bestBundle.cost);

                if (slot.type === 'loot') {
                    boat.lootUpgrades = bestBundle.nextLevel;
                    lootCosts[slot.boatIdx] = calculateBoatUpgradeCost(t, boat.lootUpgrades);
                } else {
                    boat.speedUpgrades = bestBundle.nextLevel;
                    speedCosts[slot.boatIdx] = calculateBoatUpgradeCost(t, boat.speedUpgrades);
                }

                levelsBought += bestBundle.levels;
                breakpointsBought += 1;
                weightedLevels += bestBundle.valueGain;
                stepsForTreasure += bestBundle.levels;

                const key = `${boat.boatIndex}:${slot.type}`;
                const existing = boughtBySlot.get(key);
                if (existing) {
                    boughtBySlot.set(key, {
                        ...existing,
                        toLevel: bestBundle.nextLevel,
                        totalCost: existing.totalCost + bestBundle.cost,
                        breakpointsHit: (existing.breakpointsHit ?? 0) + 1,
                    });
                } else {
                    boughtBySlot.set(key, {
                        boatIndex: boat.boatIndex,
                        upgradeType: slot.type,
                        fromLevel,
                        toLevel: bestBundle.nextLevel,
                        treasureType: t,
                        totalCost: bestBundle.cost,
                        breakpointsHit: 1,
                    });
                }
            }
        }

        return {
            boats,
            balances,
            levelsBought,
            breakpointsBought,
            weightedProgress: weightedLevels + fractionalProgress,
            boughtBySlot,
        };
    }

    if (target === 'reach-400') {
        // reach-400 couples loot + speed per boat via total < 400, so run global greedy with cached costs.
        for (let step = 0; step < maxSteps; step++) {
            let bestBoatIdx = -1;
            let bestType: 'loot' | 'speed' = 'loot';
            let bestTreasure = 0;
            let bestCost = Number.POSITIVE_INFINITY;
            let bestScore = -1;

            for (let i = 0; i < boats.length; i++) {
                const boat = boats[i];
                if (boat.lootUpgrades + boat.speedUpgrades >= 400) {
                    continue;
                }
                const lCost = lootCosts[i];
                if (lCost > 0 && balances[boat.lootTreasure] >= lCost) {
                    const eff = 1 / lCost;
                    if (eff > bestScore) {
                        bestScore = eff;
                        bestBoatIdx = i;
                        bestType = 'loot';
                        bestTreasure = boat.lootTreasure;
                        bestCost = lCost;
                    }
                }
                const sCost = speedCosts[i];
                if (sCost > 0 && balances[boat.speedTreasure] >= sCost) {
                    const eff = 1 / sCost;
                    if (eff > bestScore) {
                        bestScore = eff;
                        bestBoatIdx = i;
                        bestType = 'speed';
                        bestTreasure = boat.speedTreasure;
                        bestCost = sCost;
                    }
                }
            }

            if (bestBoatIdx < 0 || !Number.isFinite(bestCost)) {
                break;
            }

            const boat = boats[bestBoatIdx];
            balances[bestTreasure] = Math.max(0, balances[bestTreasure] - bestCost);
            const fromLevel = bestType === 'loot' ? boat.lootUpgrades : boat.speedUpgrades;
            if (bestType === 'loot') {
                boat.lootUpgrades += 1;
                lootCosts[bestBoatIdx] = calculateBoatUpgradeCost(boat.lootTreasure, boat.lootUpgrades);
            } else {
                boat.speedUpgrades += 1;
                speedCosts[bestBoatIdx] = calculateBoatUpgradeCost(boat.speedTreasure, boat.speedUpgrades);
            }
            levelsBought += 1;
            weightedLevels += 1;

            const key = `${boat.boatIndex}:${bestType}`;
            const existing = boughtBySlot.get(key);
            if (existing) {
                boughtBySlot.set(key, {
                    ...existing,
                    toLevel: existing.toLevel + 1,
                    totalCost: existing.totalCost + bestCost,
                });
            } else {
                boughtBySlot.set(key, {
                    boatIndex: boat.boatIndex,
                    upgradeType: bestType,
                    fromLevel,
                    toLevel: fromLevel + 1,
                    treasureType: bestTreasure,
                    totalCost: bestCost,
                });
            }
        }
    } else {
        // For most-levels and push-600, each treasure pool is independent: solve each treasure locally.
        for (let t = 0; t <= MAX_BOAT_UPGRADE_TREASURE_INDEX; t++) {
            const slots = slotsByTreasure[t];
            if (slots.length === 0 || balances[t] <= 0) {
                continue;
            }
            let stepsForTreasure = 0;
            while (stepsForTreasure < maxSteps) {
                let bestBoatIdx = -1;
                let bestType: 'loot' | 'speed' = 'loot';
                let bestCost = Number.POSITIVE_INFINITY;
                let bestPriority = 1;
                let bestScore = -1;

                for (let s = 0; s < slots.length; s++) {
                    const slot = slots[s];
                    const boat = boats[slot.boatIdx];
                    if (!isBoatEligibleForUpgradeTarget(boat, target)) {
                        continue;
                    }
                    const cost = slot.type === 'loot' ? lootCosts[slot.boatIdx] : speedCosts[slot.boatIdx];
                    if (cost > 0 && balances[t] >= cost) {
                        const priority = getUpgradePriorityMultiplier(boat, target);
                        const eff = priority / cost;
                        if (eff > bestScore) {
                            bestScore = eff;
                            bestBoatIdx = slot.boatIdx;
                            bestType = slot.type;
                            bestCost = cost;
                            bestPriority = priority;
                        }
                    }
                }

                if (bestBoatIdx < 0 || !Number.isFinite(bestCost)) {
                    break;
                }

                const boat = boats[bestBoatIdx];
                balances[t] = Math.max(0, balances[t] - bestCost);
                const fromLevel = bestType === 'loot' ? boat.lootUpgrades : boat.speedUpgrades;
                if (bestType === 'loot') {
                    boat.lootUpgrades += 1;
                    lootCosts[bestBoatIdx] = calculateBoatUpgradeCost(t, boat.lootUpgrades);
                } else {
                    boat.speedUpgrades += 1;
                    speedCosts[bestBoatIdx] = calculateBoatUpgradeCost(t, boat.speedUpgrades);
                }
                levelsBought += 1;
                weightedLevels += bestPriority;
                stepsForTreasure += 1;

                const key = `${boat.boatIndex}:${bestType}`;
                const existing = boughtBySlot.get(key);
                if (existing) {
                    boughtBySlot.set(key, {
                        ...existing,
                        toLevel: existing.toLevel + 1,
                        totalCost: existing.totalCost + bestCost,
                    });
                } else {
                    boughtBySlot.set(key, {
                        boatIndex: boat.boatIndex,
                        upgradeType: bestType,
                        fromLevel,
                        toLevel: fromLevel + 1,
                        treasureType: t,
                        totalCost: bestCost,
                    });
                }
            }
        }
    }

    // Add smooth fractional progress toward the next unaffordable upgrade per treasure
    // so long upgrades (> 24h) still produce a clean, monotonic optimization gradient.
    const bestNextEffByTreasure = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);
    const bestNextCostByTreasure = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);
    const bestNextPriorityByTreasure = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);
    bestNextCostByTreasure.fill(Number.POSITIVE_INFINITY);

    for (let i = 0; i < boats.length; i++) {
        const boat = boats[i];
        if (!isBoatEligibleForUpgradeTarget(boat, target)) {
            continue;
        }
        const priority = getUpgradePriorityMultiplier(boat, target);
        const lCost = lootCosts[i];
        if (lCost > 0) {
            const eff = priority / lCost;
            if (eff > bestNextEffByTreasure[boat.lootTreasure]) {
                bestNextEffByTreasure[boat.lootTreasure] = eff;
                bestNextCostByTreasure[boat.lootTreasure] = lCost;
                bestNextPriorityByTreasure[boat.lootTreasure] = priority;
            }
        }
        const sCost = speedCosts[i];
        if (sCost > 0) {
            const eff = priority / sCost;
            if (eff > bestNextEffByTreasure[boat.speedTreasure]) {
                bestNextEffByTreasure[boat.speedTreasure] = eff;
                bestNextCostByTreasure[boat.speedTreasure] = sCost;
                bestNextPriorityByTreasure[boat.speedTreasure] = priority;
            }
        }
    }

    for (let t = 0; t <= MAX_BOAT_UPGRADE_TREASURE_INDEX; t++) {
        const nextCost = bestNextCostByTreasure[t];
        if (Number.isFinite(nextCost) && nextCost > 0 && balances[t] > 0) {
            fractionalProgress += Math.min(0.999, balances[t] / nextCost) * bestNextPriorityByTreasure[t];
        }
    }

    for (const [key, entry] of boughtBySlot.entries()) {
        const bpHit = countBreakpointsCrossed(entry.upgradeType, entry.fromLevel, entry.toLevel);
        if (bpHit > 0) {
            boughtBySlot.set(key, { ...entry, breakpointsHit: bpHit });
            breakpointsBought += bpHit;
        }
    }

    return {
        boats,
        balances,
        levelsBought,
        breakpointsBought,
        weightedProgress: weightedLevels + fractionalProgress,
        boughtBySlot,
    };
}

function buildPostWalletBoatState(input: SailingSolverInput): PostWalletBoatState {
    const startBoats: SimulatedBoatLevels[] = input.boats.map(boat => ({
        boatIndex: boat.index,
        lootUpgrades: boat.lootUpgrades,
        speedUpgrades: boat.speedUpgrades,
        lootTreasure: Math.min(MAX_BOAT_UPGRADE_TREASURE_INDEX, Math.max(0, boat.lootUpgradeTreasureType)),
        speedTreasure: Math.min(MAX_BOAT_UPGRADE_TREASURE_INDEX, Math.max(0, boat.speedUpgradeTreasureType)),
    }));
    const startBalances = Array.from(
        { length: MAX_BOAT_UPGRADE_TREASURE_INDEX + 1 },
        (_, idx) => Math.max(0, input.treasureBalances[idx] ?? 0),
    );
    const breakpointContext = buildBreakpointBundleContext(input);

    const sim = simulateBoatUpgradePurchases(
        startBoats,
        startBalances,
        input.boatUpgradeTarget,
        10000,
        breakpointContext,
    );
    const affordableUpgrades = Array.from(sim.boughtBySlot.values()).sort((a, b) => {
        if (a.boatIndex !== b.boatIndex) {
            return a.boatIndex - b.boatIndex;
        }
        return a.upgradeType.localeCompare(b.upgradeType);
    });
    const touchedBoats = new Set(affordableUpgrades.map(u => u.boatIndex));

    const lootCosts = new Float64Array(sim.boats.length);
    const speedCosts = new Float64Array(sim.boats.length);
    const slotsByTreasure: TreasureSlotRef[][] = Array.from(
        { length: MAX_BOAT_UPGRADE_TREASURE_INDEX + 1 },
        () => [],
    );
    for (let i = 0; i < sim.boats.length; i++) {
        lootCosts[i] = calculateBoatUpgradeCost(sim.boats[i].lootTreasure, sim.boats[i].lootUpgrades);
        speedCosts[i] = calculateBoatUpgradeCost(sim.boats[i].speedTreasure, sim.boats[i].speedUpgrades);
        slotsByTreasure[sim.boats[i].lootTreasure].push({ boatIdx: i, type: 'loot' });
        slotsByTreasure[sim.boats[i].speedTreasure].push({ boatIdx: i, type: 'speed' });
    }

    const baseState: PostWalletBoatState = {
        boats: sim.boats,
        balances: sim.balances,
        lootCosts,
        speedCosts,
        slotsByTreasure,
        breakpointContext,
        walletBaselineProgress: 0,
        affordableLevelsNow: sim.levelsBought,
        affordableBoatsCount: touchedBoats.size,
        affordableUpgrades,
    };

    // Measure zero-income carryover from unspent post-wallet balances so 24h scores reflect purely farmed gains.
    let walletBaselineProgress = 0;
    if (input.boatUpgradeTarget === 'reach-400') {
        walletBaselineProgress = simulateBoatUpgradePurchases(
            sim.boats,
            sim.balances,
            input.boatUpgradeTarget,
            4000,
            breakpointContext,
        ).weightedProgress;
    } else {
        for (let t = 0; t <= MAX_BOAT_UPGRADE_TREASURE_INDEX; t++) {
            walletBaselineProgress += evaluateSingleTreasurePool(
                baseState,
                t,
                sim.balances[t] ?? 0,
                input.boatUpgradeTarget,
            ).weightedProgress;
        }
    }

    return {
        ...baseState,
        walletBaselineProgress,
    };
}

/**
 * Evaluates bought levels + fractional progress for a single independent treasure pool `t`.
 * Used for `value-breakpoints`, `most-levels`, and `push-600`, where treasure pools do not interact.
 */
function evaluateSingleTreasurePool(
    postWallet: PostWalletBoatState,
    treasureType: number,
    totalBalance: number,
    target: SailingBoatUpgradeTarget,
): { levelsBought: number; breakpointsBought: number; weightedProgress: number } {
    const slots = postWallet.slotsByTreasure[treasureType];
    if (slots.length === 0) {
        return { levelsBought: 0, breakpointsBought: 0, weightedProgress: 0 };
    }

    const slotCount = slots.length;
    const levels = new Int32Array(slotCount);
    const costs = new Float64Array(slotCount);
    const totals = new Int32Array(slotCount);
    const eligible = new Uint8Array(slotCount);

    for (let s = 0; s < slotCount; s++) {
        const ref = slots[s];
        const boat = postWallet.boats[ref.boatIdx];
        eligible[s] = isBoatEligibleForUpgradeTarget(boat, target) ? 1 : 0;
        levels[s] = ref.type === 'loot' ? boat.lootUpgrades : boat.speedUpgrades;
        costs[s] = ref.type === 'loot' ? postWallet.lootCosts[ref.boatIdx] : postWallet.speedCosts[ref.boatIdx];
        totals[s] = boat.lootUpgrades + boat.speedUpgrades;
    }

    let balance = Math.max(0, Number.isFinite(totalBalance) ? totalBalance : 0);
    let levelsBought = 0;
    let breakpointsBought = 0;
    let weightedLevels = 0;

    if (target === 'value-breakpoints') {
        const ctx = postWallet.breakpointContext;
        let fractional = 0;
        while (levelsBought < 4000) {
            let bestS = -1;
            let bestBundle: BreakpointBundleEvaluation | null = null;

            for (let s = 0; s < slotCount; s++) {
                if (!eligible[s]) {
                    continue;
                }
                const ref = slots[s];
                const bundle = evaluateBreakpointBundle(ref.type, levels[s], treasureType, ref.boatIdx, ctx);
                if (bundle.cost > 0 && (!bestBundle || bundle.valuePerResource > bestBundle.valuePerResource)) {
                    bestBundle = bundle;
                    bestS = s;
                }
            }

            if (bestS < 0 || !bestBundle || !Number.isFinite(bestBundle.cost)) {
                break;
            }

            if (balance < bestBundle.cost) {
                if (balance > 0) {
                    fractional = Math.min(0.9999, balance / bestBundle.cost) * bestBundle.valueGain;
                }
                break;
            }

            balance = Math.max(0, balance - bestBundle.cost);
            levels[bestS] = bestBundle.nextLevel;
            levelsBought += bestBundle.levels;
            breakpointsBought += 1;
            weightedLevels += bestBundle.valueGain;
        }

        return {
            levelsBought,
            breakpointsBought,
            weightedProgress: weightedLevels + fractional,
        };
    }

    while (levelsBought < 4000) {
        let bestS = -1;
        let bestCost = Number.POSITIVE_INFINITY;
        let bestPriority = 1;
        let bestEff = -1;

        for (let s = 0; s < slotCount; s++) {
            if (!eligible[s]) {
                continue;
            }
            const cost = costs[s];
            if (cost > 0 && balance >= cost) {
                const priority = target === 'push-600'
                    ? (totals[s] >= 600 ? 2 : 1 + totals[s] / 1200)
                    : 1;
                const eff = priority / cost;
                if (eff > bestEff) {
                    bestEff = eff;
                    bestS = s;
                    bestCost = cost;
                    bestPriority = priority;
                }
            }
        }

        if (bestS < 0 || !Number.isFinite(bestCost)) {
            break;
        }

        balance = Math.max(0, balance - bestCost);
        const prevLevel = levels[bestS];
        levels[bestS] += 1;
        const upgradedBoatIdx = slots[bestS].boatIdx;
        for (let k = 0; k < slotCount; k++) {
            if (slots[k].boatIdx === upgradedBoatIdx) {
                totals[k] += 1;
            }
        }
        costs[bestS] = calculateBoatUpgradeCost(treasureType, levels[bestS]);
        levelsBought += 1;
        breakpointsBought += countBreakpointsCrossed(slots[bestS].type, prevLevel, levels[bestS]);
        weightedLevels += bestPriority;
    }

    let bestNextEff = 0;
    let bestNextCost = Number.POSITIVE_INFINITY;
    let bestNextPriority = 1;
    for (let s = 0; s < slotCount; s++) {
        if (eligible[s] && costs[s] > 0) {
            const priority = target === 'push-600'
                ? (totals[s] >= 600 ? 2 : 1 + totals[s] / 1200)
                : 1;
            const eff = priority / costs[s];
            if (eff > bestNextEff) {
                bestNextEff = eff;
                bestNextCost = costs[s];
                bestNextPriority = priority;
            }
        }
    }

    const fractional = Number.isFinite(bestNextCost) && bestNextCost > 0 && balance > 0
        ? Math.min(0.999, balance / bestNextCost) * bestNextPriority
        : 0;

    return {
        levelsBought,
        breakpointsBought,
        weightedProgress: weightedLevels + fractional,
    };
}

function addIslandTreasureIncome(
    treasureIncome: Float64Array,
    islandIndex: number,
    lootAmount: number,
    sailingLevel: number,
): void {
    if (lootAmount === 0) {
        return;
    }
    if (sailingLevel < 5) {
        treasureIncome[0] = Math.max(0, treasureIncome[0] + lootAmount);
        return;
    }

    treasureIncome[0] = Math.max(0, treasureIncome[0] + lootAmount * 0.5);
    const commonIndex = 1 + 2 * islandIndex;
    const rareIndex = 2 + 2 * islandIndex;
    if (commonIndex >= 0 && commonIndex <= MAX_BOAT_UPGRADE_TREASURE_INDEX) {
        treasureIncome[commonIndex] = Math.max(0, treasureIncome[commonIndex] + lootAmount * 0.5 * (1 - RARE_TREASURE_CHANCE));
    }
    if (rareIndex >= 0 && rareIndex <= MAX_BOAT_UPGRADE_TREASURE_INDEX) {
        treasureIncome[rareIndex] = Math.max(0, treasureIncome[rareIndex] + lootAmount * 0.5 * RARE_TREASURE_CHANCE);
    }
}

function evaluateBoatLevelsFromTreasureIncome(
    postWallet: PostWalletBoatState,
    treasureIncome: Float64Array,
    target: SailingBoatUpgradeTarget,
): { levelsBought: number; breakpointsBought: number; weightedProgress: number } {
    if (target === 'reach-400') {
        const combinedBalances = postWallet.balances.map((bal, idx) => bal + (treasureIncome[idx] ?? 0));
        const sim = simulateBoatUpgradePurchases(postWallet.boats, combinedBalances, target, 4000, postWallet.breakpointContext);
        return {
            levelsBought: sim.levelsBought,
            breakpointsBought: sim.breakpointsBought,
            weightedProgress: Math.max(0, sim.weightedProgress - postWallet.walletBaselineProgress),
        };
    }

    let totalLevels = 0;
    let totalBreakpoints = 0;
    let totalWeighted = 0;
    for (let t = 0; t <= MAX_BOAT_UPGRADE_TREASURE_INDEX; t++) {
        const res = evaluateSingleTreasurePool(
            postWallet,
            t,
            (postWallet.balances[t] ?? 0) + (treasureIncome[t] ?? 0),
            target,
        );
        totalLevels += res.levelsBought;
        totalBreakpoints += res.breakpointsBought;
        totalWeighted += res.weightedProgress;
    }
    return {
        levelsBought: totalLevels,
        breakpointsBought: totalBreakpoints,
        weightedProgress: Math.max(0, totalWeighted - postWallet.walletBaselineProgress),
    };
}

/**
 * Exact O(N^3) Hungarian / Jonker-Volgenant maximum-weight bipartite matching.
 * Returns `colForRow[r]` for each row `0..rowCount-1`.
 */
function solveMaximumWeightMatching(weights: readonly Float64Array[]): Int32Array {
    const nRows = weights.length;
    if (nRows === 0) {
        return new Int32Array(0);
    }
    const nCols = weights[0].length;
    const n = Math.max(nRows, nCols);

    let maxWeight = 0;
    for (let r = 0; r < nRows; r++) {
        for (let c = 0; c < nCols; c++) {
            const w = weights[r][c];
            if (Number.isFinite(w) && w > maxWeight) {
                maxWeight = w;
            }
        }
    }

    // Transform to non-negative minimization costs: cost[r][c] = maxWeight - weight[r][c].
    const u = new Float64Array(n + 1);
    const v = new Float64Array(n + 1);
    const p = new Int32Array(n + 1);
    const way = new Int32Array(n + 1);
    const minv = new Float64Array(n + 1);
    const used = new Uint8Array(n + 1);

    const costAt = (row1: number, col1: number): number => {
        const r = row1 - 1;
        const c = col1 - 1;
        if (r < nRows && c < nCols) {
            const w = weights[r][c];
            return Number.isFinite(w) ? maxWeight - w : maxWeight;
        }
        return maxWeight;
    };

    for (let i = 1; i <= n; i++) {
        p[0] = i;
        let j0 = 0;
        minv.fill(Number.POSITIVE_INFINITY);
        used.fill(0);

        do {
            used[j0] = 1;
            const i0 = p[j0];
            let delta = Number.POSITIVE_INFINITY;
            let j1 = 0;

            for (let j = 1; j <= n; j++) {
                if (used[j]) {
                    continue;
                }
                const cur = costAt(i0, j) - u[i0] - v[j];
                if (cur < minv[j]) {
                    minv[j] = cur;
                    way[j] = j0;
                }
                if (minv[j] < delta) {
                    delta = minv[j];
                    j1 = j;
                }
            }

            for (let j = 0; j <= n; j++) {
                if (used[j]) {
                    u[p[j]] += delta;
                    v[j] -= delta;
                } else {
                    minv[j] -= delta;
                }
            }
            j0 = j1;
        } while (p[j0] !== 0);

        do {
            const j1 = way[j0];
            p[j0] = p[j1];
            j0 = j1;
        } while (j0 !== 0);
    }

    const colForRow = new Int32Array(nRows);
    colForRow.fill(-1);
    for (let j = 1; j <= n; j++) {
        const row = p[j] - 1;
        if (row >= 0 && row < nRows) {
            colForRow[row] = j - 1 < nCols ? j - 1 : -1;
        }
    }

    return colForRow;
}

function getAllowedIslandsForBoat(
    input: SailingSolverInput,
    boat: SailingSolverBoatInput,
    islandByIndex: ReadonlyMap<number, SailingSolverIslandInput>,
): SailingSolverIslandInput[] {
    if (input.targetMode === 'keep-current') {
        if (boat.currentIslandIndex !== null) {
            const current = islandByIndex.get(boat.currentIslandIndex);
            if (current) {
                return [current];
            }
        }
        return [];
    }

    if (input.targetMode === 'single-island' && input.targetIslandIndex !== null) {
        const target = islandByIndex.get(input.targetIslandIndex);
        return target ? [target] : [];
    }

    if (input.objective === 'island-discovery') {
        const hidden = input.islands.filter(island => !island.discovered);
        if (hidden.length > 0) {
            return [hidden[0]];
        }
        return input.islands.length > 0 ? [input.islands[0]] : [];
    }

    if (input.objective === 'artifact-find') {
        const withArtifacts = input.islands.filter(
            island => island.discovered && island.eligibleArtifactDenominators.length > 0,
        );
        return withArtifacts;
    }

    if (input.objective === 'boat-upgrades') {
        // Islands 0..14 drop treasures T1..T30 (plus Gold Bars); fall back to any discovered island.
        const upgradeIslands = input.islands.filter(
            island => island.discovered && island.index <= 14,
        );
        if (upgradeIslands.length > 0) {
            return upgradeIslands;
        }
        return input.islands.filter(island => island.discovered);
    }

    // target-treasure fallback when targetMode is auto: discovered islands.
    return input.islands.filter(island => island.discovered);
}

function buildBoatEvaluationList(
    input: SailingSolverInput,
    layout: SailingAssignmentLayout,
): SailingBoatEvaluation[] {
    const boatByIndex = new Map<number, SailingSolverBoatInput>();
    for (const boat of input.boats) {
        boatByIndex.set(boat.index, boat);
    }
    const captainByIndex = new Map<number, SailingSolverCaptainInput>();
    for (const captain of input.captains) {
        captainByIndex.set(captain.index, captain);
    }
    const islandByIndex = new Map<number, SailingSolverIslandInput>();
    for (const island of input.islands) {
        islandByIndex.set(island.index, island);
    }

    const assignmentByBoat = new Map<number, SailingBoatAssignment>();
    for (const entry of layout.assignments) {
        assignmentByBoat.set(entry.boatIndex, entry);
    }

    const isDiscoveryObjective = input.objective === 'island-discovery';
    const hasHiddenIslands = input.islands.some(island => !island.discovered);
    const scopedIslandIndex = input.targetMode === 'single-island' ? input.targetIslandIndex : null;
    const perBoat: SailingBoatEvaluation[] = [];

    for (const boat of input.boats) {
        const assignment = assignmentByBoat.get(boat.index);
        const captain = assignment && assignment.captainIndex !== null
            ? captainByIndex.get(assignment.captainIndex)
            : undefined;
        const island = assignment && assignment.islandIndex !== null
            ? islandByIndex.get(assignment.islandIndex)
            : undefined;
        const matchesTarget = scopedIslandIndex === null || island?.index === scopedIslandIndex;
        const isDiscoveryRoute = hasHiddenIslands
            ? (island !== undefined && !island.discovered)
            : isDiscoveryObjective;
        const countsForDiscovery = isDiscoveryRoute && matchesTarget;
        perBoat.push(evaluateSingleBoat(
            input,
            boat,
            captain,
            island,
            isDiscoveryRoute,
            countsForDiscovery,
            matchesTarget,
        ));
    }

    return perBoat;
}

const postWalletCache = new WeakMap<SailingSolverInput, PostWalletBoatState>();

function getCachedPostWalletState(input: SailingSolverInput): PostWalletBoatState {
    let cached = postWalletCache.get(input);
    if (!cached) {
        cached = buildPostWalletBoatState(input);
        postWalletCache.set(input, cached);
    }
    return cached;
}

interface DiscoveryTripSpec {
    readonly tripHours: number;
    readonly creditPerTrip: number;
}

/**
 * Computes exact discrete unlock hours for a hidden island, matching N.js (`Sailing[0][island] += CloudDiscoverBonus * IslandDistance` on trip completion).
 */
export function computeDiscreteIslandUnlockHours(
    trips: readonly DiscoveryTripSpec[],
    remaining: number,
): number {
    if (remaining <= 0) {
        return 0;
    }
    const valid = trips.filter(t => t.tripHours > 0 && t.creditPerTrip > 0);
    if (valid.length === 0) {
        return Number.POSITIVE_INFINITY;
    }

    let sumRate = 0;
    let maxTrip = 0;
    for (let i = 0; i < valid.length; i++) {
        sumRate += valid[i].creditPerTrip / valid[i].tripHours;
        if (valid[i].tripHours > maxTrip) {
            maxTrip = valid[i].tripHours;
        }
    }
    if (sumRate <= 0) {
        return Number.POSITIVE_INFINITY;
    }

    const progressAt = (hours: number): number => {
        let total = 0;
        for (let i = 0; i < valid.length; i++) {
            const count = Math.floor((hours + 1e-11) / valid[i].tripHours);
            if (count > 0) {
                total += count * valid[i].creditPerTrip;
            }
        }
        return total;
    };

    const targetRemaining = remaining * (1 - 1e-12);

    let lo = 0;
    let hi = (remaining / sumRate) + maxTrip;
    while (progressAt(hi) < targetRemaining) {
        hi *= 2;
        if (!Number.isFinite(hi)) {
            return Number.POSITIVE_INFINITY;
        }
    }

    for (let iter = 0; iter < 64; iter++) {
        const mid = (lo + hi) * 0.5;
        if (progressAt(mid) >= targetRemaining) {
            hi = mid;
        } else {
            lo = mid;
        }
    }

    // Snap to the exact latest trip landing time at or before `hi` that still satisfies `remaining`.
    const snapTol = Math.max(1e-9, hi * 1e-9);
    let snapped = 0;
    for (let i = 0; i < valid.length; i++) {
        const count = Math.floor((hi + snapTol) / valid[i].tripHours);
        if (count > 0) {
            const landing = count * valid[i].tripHours;
            if (landing > snapped) {
                snapped = landing;
            }
        }
    }
    return snapped > 0 ? snapped : hi;
}

function getHiddenDiscoveryTarget(input: SailingSolverInput): SailingSolverIslandInput | undefined {
    if (input.objective !== 'island-discovery') {
        return undefined;
    }
    if (input.targetMode === 'single-island' && input.targetIslandIndex !== null) {
        const target = input.islands.find(island => island.index === input.targetIslandIndex);
        return target && !target.discovered ? target : undefined;
    }
    return input.islands.find(island => !island.discovered);
}

/** Evaluates full fleet KPIs and objective score for a Sailing assignment layout. */
export function evaluateSailingMetrics(
    input: SailingSolverInput,
    layout: SailingAssignmentLayout,
): SailingFleetEvaluation {
    const rawPerBoat = buildBoatEvaluationList(input, layout);
    const hiddenTarget = getHiddenDiscoveryTarget(input);
    const hiddenRemaining = hiddenTarget
        ? Math.max(0, hiddenTarget.unlockQty - Math.max(0, hiddenTarget.discoverProgress))
        : 0;

    let discreteUnlockHours: number | null = null;
    let activeDiscoveryBoats = 0;
    let assignedToHiddenCount = 0;
    let perBoat: SailingBoatEvaluation[] = rawPerBoat;

    if (hiddenTarget && hiddenRemaining > 0) {
        const captainCloudByIndex = new Map<number, number>();
        for (let i = 0; i < input.captains.length; i++) {
            captainCloudByIndex.set(input.captains[i].index, input.captains[i].cloudBonus);
        }

        const tripSpecs: DiscoveryTripSpec[] = [];
        for (let i = 0; i < rawPerBoat.length; i++) {
            const row = rawPerBoat[i];
            if (row.islandIndex === hiddenTarget.index) {
                assignedToHiddenCount += 1;
                if (row.tripHours > 0 && row.cloudDiscoverPerHour > 0) {
                    const capCloud = row.captainIndex !== null ? (captainCloudByIndex.get(row.captainIndex) ?? 0) : 0;
                    tripSpecs.push({
                        tripHours: row.tripHours,
                        creditPerTrip: hiddenTarget.distance * (1 + capCloud / 100),
                    });
                }
            }
        }
        const unlockHours = computeDiscreteIslandUnlockHours(tripSpecs, hiddenRemaining);
        discreteUnlockHours = Number.isFinite(unlockHours) ? unlockHours : null;

        const tripTol = discreteUnlockHours !== null ? Math.max(1e-9, discreteUnlockHours * 1e-9) : 1e-9;
        perBoat = rawPerBoat.map((row) => {
            if (row.islandIndex !== hiddenTarget.index) {
                return row;
            }
            const trips = discreteUnlockHours !== null && row.tripHours > 0
                ? Math.floor((discreteUnlockHours + tripTol) / row.tripHours)
                : 0;
            if (trips > 0) {
                activeDiscoveryBoats += 1;
            }
            return {
                ...row,
                tripsBeforeUnlock: trips,
                cloudDiscoverPerHour: trips > 0 ? row.cloudDiscoverPerHour : 0,
            };
        });
    }

    let cloudDiscoverPerHour = 0;
    let expectedArtifactsPerHour = 0;
    let expectedLootPerHour = 0;

    for (let i = 0; i < perBoat.length; i++) {
        const row = perBoat[i];
        cloudDiscoverPerHour += row.cloudDiscoverPerHour;
        expectedArtifactsPerHour += row.expectedArtifactsPerHour;
        expectedLootPerHour += row.expectedLootPerHour;
    }

    let boatLevelsPer24h = 0;
    let boatBreakpointsPer24h = 0;
    let boatLevelsPerHour = 0;
    let boatUpgradeScore = 0;

    if (input.objective === 'boat-upgrades') {
        const postWallet = getCachedPostWalletState(input);
        const income24h = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);
        for (let i = 0; i < perBoat.length; i++) {
            const row = perBoat[i];
            if (row.islandIndex !== null && row.expectedLootPerHour > 0) {
                addIslandTreasureIncome(
                    income24h,
                    row.islandIndex,
                    row.expectedLootPerHour * BOAT_UPGRADE_HORIZON_HOURS,
                    input.sailingLevel,
                );
            }
        }
        const upgradeEval = evaluateBoatLevelsFromTreasureIncome(
            postWallet,
            income24h,
            input.boatUpgradeTarget,
        );
        boatLevelsPer24h = upgradeEval.levelsBought;
        boatBreakpointsPer24h = upgradeEval.breakpointsBought;
        boatLevelsPerHour = upgradeEval.weightedProgress / BOAT_UPGRADE_HORIZON_HOURS;
        boatUpgradeScore = boatLevelsPerHour;
    }

    let score = 0;
    switch (input.objective) {
        case 'island-discovery':
            if (hiddenTarget && hiddenRemaining > 0) {
                if (discreteUnlockHours !== null && discreteUnlockHours > 0) {
                    const effectiveSpeed = hiddenRemaining / discreteUnlockHours;
                    // Tiny tie-breaker prefers freeing slow/redundant boats off the hidden island without adding unlock delay.
                    const freeBoatRatio = (perBoat.length - assignedToHiddenCount) / Math.max(1, perBoat.length);
                    score = effectiveSpeed * (1 + 1e-6 * freeBoatRatio);
                } else {
                    score = 0;
                }
            } else {
                score = cloudDiscoverPerHour;
            }
            break;
        case 'artifact-find':
            score = expectedArtifactsPerHour;
            break;
        case 'boat-upgrades':
            score = boatUpgradeScore;
            break;
        case 'target-treasure':
            score = expectedLootPerHour;
            break;
    }

    return {
        cloudDiscoverPerHour,
        discreteUnlockHours,
        activeDiscoveryBoats,
        expectedArtifactsPerHour,
        expectedLootPerHour,
        boatLevelsPerHour,
        boatLevelsPer24h,
        boatBreakpointsPer24h,
        score,
        perBoat,
    };
}

/** Summarizes immediately affordable boat upgrades and farmed 24h bottleneck treasures for the UI. */
export function summarizeBoatUpgradePlan(
    input: SailingSolverInput,
    layout: SailingAssignmentLayout,
): SailingBoatUpgradePlanSummary {
    const postWallet = getCachedPostWalletState(input);
    const metrics = evaluateSailingMetrics(input, layout);

    const bestByTreasure = new Map<number, {
        treasureType: number;
        islandIndex: number | null;
        nextCost: number;
        remainingBalance: number;
        boatIndex: number;
        upgradeType: 'loot' | 'speed';
        targetLevel: number;
        isBreakpoint: boolean;
        sortMetric: number;
    }>();

    const isBreakpointMode = input.boatUpgradeTarget === 'value-breakpoints';

    for (let boatIdx = 0; boatIdx < postWallet.boats.length; boatIdx++) {
        const boat = postWallet.boats[boatIdx];
        if (!isBoatEligibleForUpgradeTarget(boat, input.boatUpgradeTarget)) {
            continue;
        }
        const pairs: Array<{ type: 'loot' | 'speed'; treasure: number; level: number }> = [
            { type: 'loot', treasure: boat.lootTreasure, level: boat.lootUpgrades },
            { type: 'speed', treasure: boat.speedTreasure, level: boat.speedUpgrades },
        ];
        for (const pair of pairs) {
            const remainingBalance = postWallet.balances[pair.treasure] ?? 0;
            if (isBreakpointMode) {
                const bundle = evaluateBreakpointBundle(
                    pair.type,
                    pair.level,
                    pair.treasure,
                    boatIdx,
                    postWallet.breakpointContext,
                );
                const dropRate = pair.treasure === 0
                    ? (input.sailingLevel < 5 ? 1 : 0.5)
                    : (pair.treasure % 2 === 1 ? 0.5 * (1 - RARE_TREASURE_CHANCE) : 0.5 * RARE_TREASURE_CHANCE);
                const weightedEff = bundle.valuePerResource * dropRate;
                const existing = bestByTreasure.get(pair.treasure);
                if (!existing || weightedEff > existing.sortMetric) {
                    bestByTreasure.set(pair.treasure, {
                        treasureType: pair.treasure,
                        islandIndex: pair.treasure === 0 ? null : Math.floor((pair.treasure - 1) / 2),
                        nextCost: bundle.cost,
                        remainingBalance,
                        boatIndex: boat.boatIndex,
                        upgradeType: pair.type,
                        targetLevel: bundle.nextLevel,
                        isBreakpoint: true,
                        sortMetric: weightedEff,
                    });
                }
            } else {
                const nextCost = calculateBoatUpgradeCost(pair.treasure, pair.level);
                const existing = bestByTreasure.get(pair.treasure);
                if (!existing || nextCost < existing.nextCost) {
                    bestByTreasure.set(pair.treasure, {
                        treasureType: pair.treasure,
                        islandIndex: pair.treasure === 0 ? null : Math.floor((pair.treasure - 1) / 2),
                        nextCost,
                        remainingBalance,
                        boatIndex: boat.boatIndex,
                        upgradeType: pair.type,
                        targetLevel: pair.level + 1,
                        isBreakpoint: false,
                        sortMetric: -nextCost,
                    });
                }
            }
        }
    }

    const income24h = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);
    for (let i = 0; i < metrics.perBoat.length; i++) {
        const row = metrics.perBoat[i];
        if (row.islandIndex !== null && row.expectedLootPerHour > 0) {
            addIslandTreasureIncome(
                income24h,
                row.islandIndex,
                row.expectedLootPerHour * BOAT_UPGRADE_HORIZON_HOURS,
                input.sailingLevel,
            );
        }
    }
    const combinedBalances24h = postWallet.balances.map((bal, idx) => bal + (income24h[idx] ?? 0));
    const sim24h = simulateBoatUpgradePurchases(
        postWallet.boats,
        combinedBalances24h,
        input.boatUpgradeTarget,
        4000,
        postWallet.breakpointContext,
    );
    const farmedUpgrades24h = Array.from(sim24h.boughtBySlot.values()).sort((a, b) => {
        const bpDiff = (b.breakpointsHit ?? 0) - (a.breakpointsHit ?? 0);
        if (bpDiff !== 0) {
            return bpDiff;
        }
        const lvlDiff = (b.toLevel - b.fromLevel) - (a.toLevel - a.fromLevel);
        if (lvlDiff !== 0) {
            return lvlDiff;
        }
        return a.boatIndex - b.boatIndex;
    });

    const bottleneckTreasures = Array.from(bestByTreasure.values())
        .sort((a, b) => (isBreakpointMode ? b.sortMetric - a.sortMetric : a.nextCost - b.nextCost))
        .slice(0, 6)
        .map(({ sortMetric: _sortMetric, ...rest }) => rest);

    return {
        affordableLevelsNow: postWallet.affordableLevelsNow,
        affordableBoatsCount: postWallet.affordableBoatsCount,
        affordableUpgrades: postWallet.affordableUpgrades,
        farmedLevelsPer24h: metrics.boatLevelsPer24h,
        farmedLevelsPerHour: metrics.boatLevelsPerHour,
        farmedUpgrades24h,
        bottleneckTreasures,
    };
}

/**
 * Adds a negligible tie-breaking bonus when a boat keeps its current captain so Hungarian matching
 * never recommends pointless swaps between equivalent captains.
 */
function applyCaptainStayPutBonus(
    input: SailingSolverInput,
    weights: readonly Float64Array[],
    nCaptains: number,
): Float64Array[] {
    let maxWeight = 0;
    for (let b = 0; b < weights.length; b++) {
        const row = weights[b];
        for (let c = 0; c < row.length; c++) {
            if (row[c] > maxWeight) {
                maxWeight = row[c];
            }
        }
    }
    const stayBonus = maxWeight > 0 ? maxWeight * CAPTAIN_STAY_PUT_WEIGHT_FACTOR : CAPTAIN_STAY_PUT_WEIGHT_FACTOR;
    return weights.map((row, bIdx) => {
        const adjusted = new Float64Array(row);
        const currentCap = input.boats[bIdx]?.currentCaptainIndex ?? null;
        for (let cIdx = 0; cIdx < adjusted.length; cIdx++) {
            const candidateCap = cIdx < nCaptains ? input.captains[cIdx].index : null;
            if (candidateCap === currentCap) {
                adjusted[cIdx] += stayBonus;
            }
        }
        return adjusted;
    });
}

/**
 * Checks whether a previously solved layout is still structurally valid for a refreshed save
 * (same boats present, every assigned captain and island still exists, no duplicate captains).
 */
export function isSailingLayoutCompatibleWithInput(
    input: SailingSolverInput,
    layout: SailingAssignmentLayout,
): boolean {
    if (!layout || !Array.isArray(layout.assignments) || layout.assignments.length !== input.boats.length) {
        return false;
    }
    const boatIds = new Set(input.boats.map(b => b.index));
    const captainIds = new Set(input.captains.map(c => c.index));
    const islandIds = new Set(input.islands.map(i => i.index));
    const seenBoats = new Set<number>();
    const seenCaptains = new Set<number>();

    for (const entry of layout.assignments) {
        if (!boatIds.has(entry.boatIndex) || seenBoats.has(entry.boatIndex)) {
            return false;
        }
        seenBoats.add(entry.boatIndex);
        if (entry.captainIndex !== null) {
            if (!captainIds.has(entry.captainIndex) || seenCaptains.has(entry.captainIndex)) {
                return false;
            }
            seenCaptains.add(entry.captainIndex);
        }
        if (entry.islandIndex !== null && !islandIds.has(entry.islandIndex)) {
            return false;
        }
    }
    return seenBoats.size === boatIds.size;
}

function solveLinearObjective(input: SailingSolverInput): {
    layout: SailingAssignmentLayout;
    score: number;
    iterations: number;
} {
    const nBoats = input.boats.length;
    const nCaptains = input.captains.length;
    if (nBoats === 0) {
        return { layout: { assignments: [] }, score: 0, iterations: 1 };
    }

    const islandByIndex = new Map<number, SailingSolverIslandInput>();
    for (const island of input.islands) {
        islandByIndex.set(island.index, island);
    }

    // Columns 0..nCaptains-1 are real captains; if nBoats > nCaptains, remaining columns represent unassigned captain.
    const nCols = Math.max(nBoats, nCaptains);
    const weights: Float64Array[] = Array.from({ length: nBoats }, () => new Float64Array(nCols));
    const bestIslandForPair: Int32Array[] = Array.from({ length: nBoats }, () => new Int32Array(nCols).fill(-1));
    const isDiscoveryObjective = input.objective === 'island-discovery';

    let iterations = 0;

    for (let bIdx = 0; bIdx < nBoats; bIdx++) {
        const boat = input.boats[bIdx];
        const allowedIslands = getAllowedIslandsForBoat(input, boat, islandByIndex);

        for (let cIdx = 0; cIdx < nCols; cIdx++) {
            const captain = cIdx < nCaptains ? input.captains[cIdx] : undefined;

            if (allowedIslands.length === 0) {
                weights[bIdx][cIdx] = isDiscoveryObjective
                    ? evaluateSingleBoat(input, boat, captain, undefined, true).cloudDiscoverPerHour
                    : 0;
                bestIslandForPair[bIdx][cIdx] = boat.currentIslandIndex ?? -1;
                iterations += 1;
                continue;
            }

            let bestScore = -1;
            let bestIslandIndex = allowedIslands[0].index;

            for (let iIdx = 0; iIdx < allowedIslands.length; iIdx++) {
                const island = allowedIslands[iIdx];
                const isDiscoveryRoute = isDiscoveryObjective || !island.discovered;
                const evaluation = evaluateSingleBoat(input, boat, captain, island, isDiscoveryRoute);
                iterations += 1;

                let pairScore = 0;
                if (input.objective === 'island-discovery') {
                    pairScore = evaluation.cloudDiscoverPerHour;
                } else if (input.objective === 'artifact-find') {
                    pairScore = evaluation.expectedArtifactsPerHour;
                } else {
                    pairScore = evaluation.expectedLootPerHour;
                }

                const tol = scoreTolerance(pairScore, bestScore);
                const prefersCurrentIsland =
                    Math.abs(pairScore - bestScore) <= tol
                    && island.index === boat.currentIslandIndex
                    && bestIslandIndex !== boat.currentIslandIndex;

                if (pairScore > bestScore + tol || prefersCurrentIsland) {
                    bestScore = pairScore;
                    bestIslandIndex = island.index;
                }
            }

            weights[bIdx][cIdx] = Math.max(0, bestScore);
            bestIslandForPair[bIdx][cIdx] = bestIslandIndex;
        }
    }

    const matchedCol = solveMaximumWeightMatching(applyCaptainStayPutBonus(input, weights, nCaptains));
    const assignments: SailingBoatAssignment[] = [];

    for (let bIdx = 0; bIdx < nBoats; bIdx++) {
        const boat = input.boats[bIdx];
        const col = matchedCol[bIdx];
        const captainIndex = col >= 0 && col < nCaptains ? input.captains[col].index : null;
        const chosenIsland = col >= 0 ? bestIslandForPair[bIdx][col] : -1;
        assignments.push({
            boatIndex: boat.index,
            captainIndex,
            islandIndex: chosenIsland >= 0 ? chosenIsland : null,
        });
    }

    const candidateLayout: SailingAssignmentLayout = { assignments };

    // For discrete hidden-island discovery, keep boats that won't finish a trip before unlock
    // (or don't speed up the unlock time) on their current island instead of wasting their trip.
    const hiddenTarget = getHiddenDiscoveryTarget(input);
    const hiddenRemaining = hiddenTarget
        ? Math.max(0, hiddenTarget.unlockQty - Math.max(0, hiddenTarget.discoverProgress))
        : 0;

    if (hiddenTarget && hiddenRemaining > 0) {
        const fullEval = evaluateSailingMetrics(input, candidateLayout);
        const targetUnlockHours = fullEval.discreteUnlockHours;

        if (targetUnlockHours !== null && Number.isFinite(targetUnlockHours)) {
            interface DiscoveryCandidate {
                readonly boatIdx: number;
                readonly boatIndex: number;
                readonly captainIndex: number | null;
                readonly tripHours: number;
                readonly creditPerTrip: number;
            }

            const captainCloudByIndex = new Map<number, number>();
            for (let i = 0; i < input.captains.length; i++) {
                captainCloudByIndex.set(input.captains[i].index, input.captains[i].cloudBonus);
            }

            const active: DiscoveryCandidate[] = [];
            for (let bIdx = 0; bIdx < nBoats; bIdx++) {
                const row = fullEval.perBoat[bIdx];
                if (row.islandIndex === hiddenTarget.index && row.tripsBeforeUnlock > 0 && row.tripHours > 0) {
                    const capCloud = row.captainIndex !== null ? (captainCloudByIndex.get(row.captainIndex) ?? 0) : 0;
                    active.push({
                        boatIdx: bIdx,
                        boatIndex: row.boatIndex,
                        captainIndex: row.captainIndex,
                        tripHours: row.tripHours,
                        creditPerTrip: hiddenTarget.distance * (1 + capCloud / 100),
                    });
                }
            }

            // Greedily drop slowest redundant boats whose removal does not delay `targetUnlockHours`.
            active.sort((a, b) => {
                if (b.tripHours !== a.tripHours) {
                    return b.tripHours - a.tripHours;
                }
                return a.creditPerTrip - b.creditPerTrip;
            });

            const keptSet = new Set<number>(active.map(entry => entry.boatIdx));
            for (const candidate of active) {
                if (keptSet.size <= 1) {
                    break;
                }
                keptSet.delete(candidate.boatIdx);
                const remainingSpecs: DiscoveryTripSpec[] = [];
                for (const entry of active) {
                    if (keptSet.has(entry.boatIdx)) {
                        remainingSpecs.push({
                            tripHours: entry.tripHours,
                            creditPerTrip: entry.creditPerTrip,
                        });
                    }
                }
                const withoutHours = computeDiscreteIslandUnlockHours(remainingSpecs, hiddenRemaining);
                if (withoutHours > targetUnlockHours + 1e-9) {
                    keptSet.add(candidate.boatIdx);
                }
            }

            // Preserve kept discovery boats' matched captains; keep excluded boats on their current islands
            // and keep their current captain when free (otherwise assign an unused captain).
            const usedCaptains = new Set<number>();
            const prunedAssignments: SailingBoatAssignment[] = new Array(nBoats);

            for (let bIdx = 0; bIdx < nBoats; bIdx++) {
                if (keptSet.has(bIdx)) {
                    prunedAssignments[bIdx] = assignments[bIdx];
                    const capIdx = assignments[bIdx].captainIndex;
                    if (capIdx !== null) {
                        usedCaptains.add(capIdx);
                    }
                }
            }

            const discoveredIslandIds = new Set<number>();
            let firstDiscoveredIslandIndex: number | null = null;
            for (let i = 0; i < input.islands.length; i++) {
                if (input.islands[i].discovered) {
                    discoveredIslandIds.add(input.islands[i].index);
                    if (firstDiscoveredIslandIndex === null) {
                        firstDiscoveredIslandIndex = input.islands[i].index;
                    }
                }
            }
            const pickFallbackIsland = (currentIslandIndex: number | null): number | null => {
                if (currentIslandIndex !== null && currentIslandIndex !== hiddenTarget.index && discoveredIslandIds.has(currentIslandIndex)) {
                    return currentIslandIndex;
                }
                return firstDiscoveredIslandIndex ?? currentIslandIndex;
            };

            // First pass for excluded boats: keep current captain if still available.
            const needCaptain: number[] = [];
            for (let bIdx = 0; bIdx < nBoats; bIdx++) {
                if (keptSet.has(bIdx)) {
                    continue;
                }
                const boat = input.boats[bIdx];
                const fallbackIsland = pickFallbackIsland(boat.currentIslandIndex);
                if (boat.currentCaptainIndex !== null && !usedCaptains.has(boat.currentCaptainIndex)) {
                    usedCaptains.add(boat.currentCaptainIndex);
                    prunedAssignments[bIdx] = {
                        boatIndex: boat.index,
                        captainIndex: boat.currentCaptainIndex,
                        islandIndex: fallbackIsland,
                    };
                } else {
                    needCaptain.push(bIdx);
                }
            }

            const freeCaptains = input.captains
                .map(c => c.index)
                .filter(idx => !usedCaptains.has(idx));
            let freePtr = 0;
            for (const bIdx of needCaptain) {
                const boat = input.boats[bIdx];
                const capIdx = freePtr < freeCaptains.length ? freeCaptains[freePtr++] : null;
                prunedAssignments[bIdx] = {
                    boatIndex: boat.index,
                    captainIndex: capIdx,
                    islandIndex: pickFallbackIsland(boat.currentIslandIndex),
                };
            }

            const prunedLayout: SailingAssignmentLayout = { assignments: prunedAssignments };
            const prunedEval = evaluateSailingMetrics(input, prunedLayout);
            return {
                layout: prunedLayout,
                score: prunedEval.score,
                iterations,
            };
        }
    }

    const candidateEval = evaluateSailingMetrics(input, candidateLayout);
    return {
        layout: candidateLayout,
        score: candidateEval.score,
        iterations,
    };
}

function solveBoatUpgradesObjective(
    input: SailingSolverInput,
    context?: SolverContext,
): {
    layout: SailingAssignmentLayout;
    score: number;
    iterations: number;
    converged: boolean;
    cancelled: boolean;
} {
    const startMs = nowMs();
    const timeBudgetMs = context?.timeBudgetMs ?? 5000;
    const nBoats = input.boats.length;
    const nCaptains = input.captains.length;

    if (nBoats === 0) {
        return {
            layout: { assignments: [] },
            score: 0,
            iterations: 1,
            converged: true,
            cancelled: false,
        };
    }

    const islandByIndex = new Map<number, SailingSolverIslandInput>();
    for (const island of input.islands) {
        islandByIndex.set(island.index, island);
    }

    const postWallet = getCachedPostWalletState(input);
    const nCols = Math.max(nBoats, nCaptains);
    const allowedIslandsByBoat = input.boats.map(boat => getAllowedIslandsForBoat(input, boat, islandByIndex));

    // Precompute lootPerHour(boat, captain, island) for fast inner loops.
    const captainByCol: (SailingSolverCaptainInput | undefined)[] = Array.from(
        { length: nCols },
        (_, col) => (col < nCaptains ? input.captains[col] : undefined),
    );
    const lootRateFor = (
        boat: SailingSolverBoatInput,
        captain: SailingSolverCaptainInput | undefined,
        island: SailingSolverIslandInput | undefined,
    ): number => {
        if (!island) {
            return 0;
        }
        return evaluateSingleBoat(input, boat, captain, island, false).expectedLootPerHour;
    };

    const scoreAssignment = (
        captainCols: Int32Array,
        islandIndices: Int32Array,
    ): { score: number; income24h: Float64Array } => {
        const income24h = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);
        for (let b = 0; b < nBoats; b++) {
            const islandIdx = islandIndices[b];
            if (islandIdx < 0) {
                continue;
            }
            const island = islandByIndex.get(islandIdx);
            const captain = captainCols[b] >= 0 ? captainByCol[captainCols[b]] : undefined;
            const rate = lootRateFor(input.boats[b], captain, island);
            if (rate > 0) {
                addIslandTreasureIncome(income24h, islandIdx, rate * BOAT_UPGRADE_HORIZON_HOURS, input.sailingLevel);
            }
        }
        const evalRes = evaluateBoatLevelsFromTreasureIncome(postWallet, income24h, input.boatUpgradeTarget);
        return {
            score: evalRes.weightedProgress / BOAT_UPGRADE_HORIZON_HOURS,
            income24h,
        };
    };

    // Build initial seed 1: canonical baseline-independent greedy assignment.
    // Because Seed 1 never reads currentCaptainIndex or currentIslandIndex, re-running
    // after partially applying its own recommendations converges to the same fleet plan.
    const greedyCaptains = new Int32Array(nBoats);
    const greedyIslands = new Int32Array(nBoats).fill(-1);
    const sortedCaptainCols = Array.from({ length: nCols }, (_, idx) => idx).sort((a, b) => {
        const capA = captainByCol[a];
        const capB = captainByCol[b];
        const scoreA = capA ? (1 + capA.lootBonus / 100) * (1 + capA.rareChestBonus / 200) * (1 + capA.speedBonus / 200) : 0;
        const scoreB = capB ? (1 + capB.lootBonus / 100) * (1 + capB.rareChestBonus / 200) * (1 + capB.speedBonus / 200) : 0;
        if (Math.abs(scoreB - scoreA) > 1e-12) {
            return scoreB - scoreA;
        }
        return a - b;
    });
    const sortedBoatIndices = Array.from({ length: nBoats }, (_, idx) => idx).sort((a, b) => {
        const diff = input.boats[b].baseLootWithoutCaptain - input.boats[a].baseLootWithoutCaptain;
        if (Math.abs(diff) > 1e-12) {
            return diff;
        }
        return input.boats[a].index - input.boats[b].index;
    });
    for (let rank = 0; rank < nBoats; rank++) {
        greedyCaptains[sortedBoatIndices[rank]] = sortedCaptainCols[rank];
    }

    let iterations = 0;
    const runningIncome = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);

    for (let rank = 0; rank < nBoats; rank++) {
        const b = sortedBoatIndices[rank];
        const boat = input.boats[b];
        const allowed = allowedIslandsByBoat[b];
        if (allowed.length === 0) {
            continue;
        }
        const captain = captainByCol[greedyCaptains[b]];
        let bestIslandIdx = allowed[0].index;
        let bestProgress = -1;

        for (let i = 0; i < allowed.length; i++) {
            const island = allowed[i];
            const rate = lootRateFor(boat, captain, island);
            const trialIncome = new Float64Array(runningIncome);
            addIslandTreasureIncome(trialIncome, island.index, rate * BOAT_UPGRADE_HORIZON_HOURS, input.sailingLevel);
            const res = evaluateBoatLevelsFromTreasureIncome(postWallet, trialIncome, input.boatUpgradeTarget);
            iterations += 1;
            if (res.weightedProgress > bestProgress + scoreTolerance(res.weightedProgress, bestProgress)) {
                bestProgress = res.weightedProgress;
                bestIslandIdx = island.index;
            }
        }

        greedyIslands[b] = bestIslandIdx;
        const chosenIsland = islandByIndex.get(bestIslandIdx);
        const chosenRate = lootRateFor(boat, captain, chosenIsland);
        addIslandTreasureIncome(runningIncome, bestIslandIdx, chosenRate * BOAT_UPGRADE_HORIZON_HOURS, input.sailingLevel);
    }

    // Build initial seed 2: baseline layout (when compatible with allowed islands).
    const baselineCaptains = new Int32Array(nBoats).fill(-1);
    const baselineIslands = new Int32Array(nBoats).fill(-1);
    const colByCaptainIndex = new Map<number, number>();
    for (let c = 0; c < nCaptains; c++) {
        colByCaptainIndex.set(input.captains[c].index, c);
    }
    const usedCols = new Set<number>();
    for (let b = 0; b < nBoats; b++) {
        const boat = input.boats[b];
        const col = boat.currentCaptainIndex !== null ? (colByCaptainIndex.get(boat.currentCaptainIndex) ?? -1) : -1;
        if (col >= 0 && !usedCols.has(col)) {
            baselineCaptains[b] = col;
            usedCols.add(col);
        }
        const allowed = allowedIslandsByBoat[b];
        if (boat.currentIslandIndex !== null && allowed.some(isl => isl.index === boat.currentIslandIndex)) {
            baselineIslands[b] = boat.currentIslandIndex;
        } else if (allowed.length > 0) {
            baselineIslands[b] = allowed[0].index;
        }
    }
    let freeCol = 0;
    for (let b = 0; b < nBoats; b++) {
        if (baselineCaptains[b] < 0) {
            while (usedCols.has(freeCol) && freeCol < nCols) {
                freeCol++;
            }
            baselineCaptains[b] = freeCol;
            usedCols.add(freeCol);
        }
    }

    const seeds: Array<{ captains: Int32Array; islands: Int32Array }> = [
        { captains: greedyCaptains, islands: greedyIslands },
        { captains: baselineCaptains, islands: baselineIslands },
    ];

    let globalBestCaptains = greedyCaptains;
    let globalBestIslands = greedyIslands;
    let globalBestScore = -1;
    let converged = true;
    let cancelled = false;

    for (let s = 0; s < seeds.length; s++) {
        const curCaptains = new Int32Array(seeds[s].captains);
        const curIslands = new Int32Array(seeds[s].islands);
        let curEval = scoreAssignment(curCaptains, curIslands);
        let curScore = curEval.score;
        let seedConverged = false;

        for (let round = 0; round < BOAT_UPGRADE_MAX_ROUNDS; round++) {
            if (context?.signal?.aborted) {
                cancelled = true;
                converged = false;
                break;
            }
            if (nowMs() - startMs > timeBudgetMs) {
                converged = false;
                break;
            }

            let improved = false;

            // Phase 1: Given current islands, compute marginal value per loot unit on each island
            // and run exact Hungarian matching for Captain-to-Boat assignment.
            const islandMarginalValue = new Map<number, number>();
            for (let b = 0; b < nBoats; b++) {
                const islandIdx = curIslands[b];
                if (islandIdx < 0 || islandMarginalValue.has(islandIdx)) {
                    continue;
                }
                const island = islandByIndex.get(islandIdx);
                const captain = captainByCol[curCaptains[b]];
                const probeDelta = Math.max(1, lootRateFor(input.boats[b], captain, island) * BOAT_UPGRADE_HORIZON_HOURS);
                const trialIncome = new Float64Array(curEval.income24h);
                addIslandTreasureIncome(trialIncome, islandIdx, probeDelta, input.sailingLevel);
                const plusEval = evaluateBoatLevelsFromTreasureIncome(postWallet, trialIncome, input.boatUpgradeTarget);
                const marginal = Math.max(
                    1e-18,
                    (plusEval.weightedProgress / BOAT_UPGRADE_HORIZON_HOURS - curScore) / probeDelta,
                );
                islandMarginalValue.set(islandIdx, marginal);
            }

            const weights: Float64Array[] = Array.from({ length: nBoats }, () => new Float64Array(nCols));
            for (let b = 0; b < nBoats; b++) {
                const islandIdx = curIslands[b];
                const island = islandIdx >= 0 ? islandByIndex.get(islandIdx) : undefined;
                const marginal = islandMarginalValue.get(islandIdx) ?? 0;
                for (let c = 0; c < nCols; c++) {
                    weights[b][c] = lootRateFor(input.boats[b], captainByCol[c], island) * marginal;
                }
            }

            const matchedCols = solveMaximumWeightMatching(
                s === 0 ? weights : applyCaptainStayPutBonus(input, weights, nCaptains),
            );
            const matchedEval = scoreAssignment(matchedCols, curIslands);
            iterations += 1;

            if (matchedEval.score > curScore + Math.max(scoreTolerance(matchedEval.score, curScore), curScore * 1e-7)) {
                curCaptains.set(matchedCols);
                curEval = matchedEval;
                curScore = matchedEval.score;
                improved = true;
            }

            // Phase 2: Exact single-boat island reassignments against the full 24h fleet horizon.
            const independentPools = input.boatUpgradeTarget !== 'reach-400';
            for (let b = 0; b < nBoats; b++) {
                const allowed = allowedIslandsByBoat[b];
                if (allowed.length <= 1) {
                    continue;
                }
                const boat = input.boats[b];
                const captain = captainByCol[curCaptains[b]];
                const currentIslandIdx = curIslands[b];
                const currentIsland = currentIslandIdx >= 0 ? islandByIndex.get(currentIslandIdx) : undefined;
                const currentRate = lootRateFor(boat, captain, currentIsland);

                // Subtract this boat's current contribution once.
                const incomeWithoutBoat = new Float64Array(curEval.income24h);
                if (currentIslandIdx >= 0 && currentRate > 0) {
                    addIslandTreasureIncome(
                        incomeWithoutBoat,
                        currentIslandIdx,
                        -currentRate * BOAT_UPGRADE_HORIZON_HOURS,
                        input.sailingLevel,
                    );
                }

                // For independent pools, cache base pool progress once for this boat so each island
                // trial only evaluates the 1-3 treasure pools touched by that island.
                let basePoolProgress: Float64Array | null = null;
                let baseTotalProgress = 0;
                if (independentPools) {
                    basePoolProgress = new Float64Array(MAX_BOAT_UPGRADE_TREASURE_INDEX + 1);
                    for (let t = 0; t <= MAX_BOAT_UPGRADE_TREASURE_INDEX; t++) {
                        const res = evaluateSingleTreasurePool(
                            postWallet,
                            t,
                            (postWallet.balances[t] ?? 0) + incomeWithoutBoat[t],
                            input.boatUpgradeTarget,
                        );
                        basePoolProgress[t] = res.weightedProgress;
                        baseTotalProgress += res.weightedProgress;
                    }
                }

                let bestIslandIdx = currentIslandIdx;
                let bestCandidateScore = curScore;

                for (let i = 0; i < allowed.length; i++) {
                    const island = allowed[i];
                    if (island.index === currentIslandIdx) {
                        continue;
                    }
                    const rate = lootRateFor(boat, captain, island);
                    const loot24h = rate * BOAT_UPGRADE_HORIZON_HOURS;
                    let candidateScore = 0;

                    if (independentPools && basePoolProgress) {
                        let trialProgress = baseTotalProgress;
                        if (loot24h > 0) {
                            if (input.sailingLevel < 5) {
                                const p0 = evaluateSingleTreasurePool(
                                    postWallet,
                                    0,
                                    (postWallet.balances[0] ?? 0) + incomeWithoutBoat[0] + loot24h,
                                    input.boatUpgradeTarget,
                                ).weightedProgress;
                                trialProgress += p0 - basePoolProgress[0];
                            } else {
                                const p0 = evaluateSingleTreasurePool(
                                    postWallet,
                                    0,
                                    (postWallet.balances[0] ?? 0) + incomeWithoutBoat[0] + loot24h * 0.5,
                                    input.boatUpgradeTarget,
                                ).weightedProgress;
                                trialProgress += p0 - basePoolProgress[0];

                                const commonIdx = 1 + 2 * island.index;
                                if (commonIdx <= MAX_BOAT_UPGRADE_TREASURE_INDEX) {
                                    const pc = evaluateSingleTreasurePool(
                                        postWallet,
                                        commonIdx,
                                        (postWallet.balances[commonIdx] ?? 0) + incomeWithoutBoat[commonIdx] + loot24h * 0.5 * (1 - RARE_TREASURE_CHANCE),
                                        input.boatUpgradeTarget,
                                    ).weightedProgress;
                                    trialProgress += pc - basePoolProgress[commonIdx];
                                }

                                const rareIdx = 2 + 2 * island.index;
                                if (rareIdx <= MAX_BOAT_UPGRADE_TREASURE_INDEX) {
                                    const pr = evaluateSingleTreasurePool(
                                        postWallet,
                                        rareIdx,
                                        (postWallet.balances[rareIdx] ?? 0) + incomeWithoutBoat[rareIdx] + loot24h * 0.5 * RARE_TREASURE_CHANCE,
                                        input.boatUpgradeTarget,
                                    ).weightedProgress;
                                    trialProgress += pr - basePoolProgress[rareIdx];
                                }
                            }
                        }
                        candidateScore = Math.max(0, trialProgress - postWallet.walletBaselineProgress) / BOAT_UPGRADE_HORIZON_HOURS;
                    } else {
                        const trialIncome = new Float64Array(incomeWithoutBoat);
                        addIslandTreasureIncome(trialIncome, island.index, loot24h, input.sailingLevel);
                        const evalRes = evaluateBoatLevelsFromTreasureIncome(postWallet, trialIncome, input.boatUpgradeTarget);
                        candidateScore = evalRes.weightedProgress / BOAT_UPGRADE_HORIZON_HOURS;
                    }
                    iterations += 1;

                    if (candidateScore > bestCandidateScore + scoreTolerance(candidateScore, bestCandidateScore)) {
                        bestCandidateScore = candidateScore;
                        bestIslandIdx = island.index;
                    }
                }

                if (bestIslandIdx !== currentIslandIdx) {
                    const trialIslands = new Int32Array(curIslands);
                    trialIslands[b] = bestIslandIdx;
                    const nextEval = scoreAssignment(curCaptains, trialIslands);
                    if (nextEval.score > curScore + scoreTolerance(nextEval.score, curScore)) {
                        curIslands[b] = bestIslandIdx;
                        curEval = nextEval;
                        curScore = nextEval.score;
                        improved = true;
                    }
                }
            }

            context?.onProgress?.({
                evaluated: iterations,
                bestScore: Math.max(globalBestScore, curScore),
                elapsedMs: nowMs() - startMs,
                phase: 'Optimizing fleet',
            });

            if (!improved) {
                seedConverged = true;
                break;
            }
        }

        if (!seedConverged) {
            converged = false;
        }

        // Prefer canonical Seed 1 unless baseline-seeded Seed 2 beats it by a meaningful margin,
        // preventing tiny local-optimum jitter from reshuffling captains after partial edits.
        const requiredMargin = s === 0
            ? scoreTolerance(curScore, globalBestScore)
            : Math.max(scoreTolerance(curScore, globalBestScore), globalBestScore * BOAT_UPGRADE_ALT_SEED_MARGIN);
        if (curScore > globalBestScore + requiredMargin) {
            globalBestScore = curScore;
            globalBestCaptains = new Int32Array(curCaptains);
            globalBestIslands = new Int32Array(curIslands);
        }

        if (cancelled) {
            break;
        }
    }

    // Pairwise island-swap tie-breaker: if swapping two boats' islands keeps the same score
    // while strictly reducing island moves from the user's current setup, apply the swap.
    const countIslandMovesPair = (b1: number, isl1: number, b2: number, isl2: number): number =>
        (isl1 !== (input.boats[b1].currentIslandIndex ?? -1) ? 1 : 0)
        + (isl2 !== (input.boats[b2].currentIslandIndex ?? -1) ? 1 : 0);

    for (let b1 = 0; b1 < nBoats; b1++) {
        for (let b2 = b1 + 1; b2 < nBoats; b2++) {
            const isl1 = globalBestIslands[b1];
            const isl2 = globalBestIslands[b2];
            if (isl1 === isl2 || isl1 < 0 || isl2 < 0) {
                continue;
            }
            if (
                !allowedIslandsByBoat[b1].some(i => i.index === isl2)
                || !allowedIslandsByBoat[b2].some(i => i.index === isl1)
            ) {
                continue;
            }
            if (countIslandMovesPair(b1, isl2, b2, isl1) >= countIslandMovesPair(b1, isl1, b2, isl2)) {
                continue;
            }
            const trialIslands = new Int32Array(globalBestIslands);
            trialIslands[b1] = isl2;
            trialIslands[b2] = isl1;
            const swapEval = scoreAssignment(globalBestCaptains, trialIslands);
            if (swapEval.score >= globalBestScore - Math.max(scoreTolerance(swapEval.score, globalBestScore), globalBestScore * 1e-9)) {
                globalBestIslands[b1] = isl2;
                globalBestIslands[b2] = isl1;
                globalBestScore = Math.max(globalBestScore, swapEval.score);
            }
        }
    }

    // Final captain-stability cleanup: keep the optimal island distribution while avoiding
    // pointless swaps between equivalent captains (e.g., boats already at min travel time).
    const finalEvalBeforeCleanup = scoreAssignment(globalBestCaptains, globalBestIslands);
    const cleanupMarginals = new Map<number, number>();
    for (let b = 0; b < nBoats; b++) {
        const islandIdx = globalBestIslands[b];
        if (islandIdx < 0 || cleanupMarginals.has(islandIdx)) {
            continue;
        }
        const island = islandByIndex.get(islandIdx);
        const captain = captainByCol[globalBestCaptains[b]];
        const probeDelta = Math.max(1, lootRateFor(input.boats[b], captain, island) * BOAT_UPGRADE_HORIZON_HOURS);
        const trialIncome = new Float64Array(finalEvalBeforeCleanup.income24h);
        addIslandTreasureIncome(trialIncome, islandIdx, probeDelta, input.sailingLevel);
        const plusEval = evaluateBoatLevelsFromTreasureIncome(postWallet, trialIncome, input.boatUpgradeTarget);
        cleanupMarginals.set(
            islandIdx,
            Math.max(
                1e-18,
                (plusEval.weightedProgress / BOAT_UPGRADE_HORIZON_HOURS - finalEvalBeforeCleanup.score) / probeDelta,
            ),
        );
    }
    const cleanupWeights: Float64Array[] = Array.from({ length: nBoats }, () => new Float64Array(nCols));
    for (let b = 0; b < nBoats; b++) {
        const islandIdx = globalBestIslands[b];
        const island = islandIdx >= 0 ? islandByIndex.get(islandIdx) : undefined;
        const marginal = cleanupMarginals.get(islandIdx) ?? 0;
        for (let c = 0; c < nCols; c++) {
            cleanupWeights[b][c] = lootRateFor(input.boats[b], captainByCol[c], island) * marginal;
        }
    }
    const stabilizedCols = solveMaximumWeightMatching(applyCaptainStayPutBonus(input, cleanupWeights, nCaptains));
    const stabilizedEval = scoreAssignment(stabilizedCols, globalBestIslands);
    if (stabilizedEval.score >= globalBestScore - Math.max(scoreTolerance(stabilizedEval.score, globalBestScore), globalBestScore * 1e-6)) {
        const countCaptainChanges = (cols: Int32Array): number => {
            let changes = 0;
            for (let b = 0; b < nBoats; b++) {
                const capIdx = cols[b] >= 0 && cols[b] < nCaptains ? input.captains[cols[b]].index : null;
                if (capIdx !== input.boats[b].currentCaptainIndex) {
                    changes++;
                }
            }
            return changes;
        };
        if (
            stabilizedEval.score > globalBestScore + scoreTolerance(stabilizedEval.score, globalBestScore)
            || countCaptainChanges(stabilizedCols) <= countCaptainChanges(globalBestCaptains)
        ) {
            globalBestCaptains = new Int32Array(stabilizedCols);
            globalBestScore = stabilizedEval.score;
        }
    }

    const assignments: SailingBoatAssignment[] = input.boats.map((boat, bIdx) => {
        const col = globalBestCaptains[bIdx];
        const captainIndex = col >= 0 && col < nCaptains ? input.captains[col].index : null;
        const islandIndex = globalBestIslands[bIdx] >= 0 ? globalBestIslands[bIdx] : null;
        return {
            boatIndex: boat.index,
            captainIndex,
            islandIndex,
        };
    });

    const layout: SailingAssignmentLayout = { assignments };
    const finalEval = evaluateSailingMetrics(input, layout);

    return {
        layout,
        score: finalEval.score,
        iterations,
        converged,
        cancelled,
    };
}

/** Computes only the Captain and Island changes needed to move from baseline to recommended layout. */
export function diffSailingAssignments(
    baseline: SailingAssignmentLayout,
    recommended: SailingAssignmentLayout,
): SailingAssignmentMove[] {
    const baseByBoat = new Map<number, SailingBoatAssignment>();
    for (const entry of baseline.assignments) {
        baseByBoat.set(entry.boatIndex, entry);
    }

    const moves: SailingAssignmentMove[] = [];
    for (const next of recommended.assignments) {
        const prev = baseByBoat.get(next.boatIndex);
        const currentCaptainIndex = prev?.captainIndex ?? null;
        const currentIslandIndex = prev?.islandIndex ?? null;
        const captainChanged = currentCaptainIndex !== next.captainIndex;
        const islandChanged = currentIslandIndex !== next.islandIndex;
        if (captainChanged || islandChanged) {
            moves.push({
                boatIndex: next.boatIndex,
                currentCaptainIndex,
                recommendedCaptainIndex: next.captainIndex,
                currentIslandIndex,
                recommendedIslandIndex: next.islandIndex,
                captainChanged,
                islandChanged,
            });
        }
    }

    return moves.sort((a, b) => a.boatIndex - b.boatIndex);
}

export const sailingAssignmentSolver: CombinatorialSolver<SailingSolverInput, SailingAssignmentLayout> = {
    id: SAILING_SOLVER_ID,
    name: 'Sailing Fleet Assignment Optimizer',

    evaluate(input: SailingSolverInput, solution: SailingAssignmentLayout): number {
        return evaluateSailingMetrics(input, solution).score;
    },

    solve(
        input: SailingSolverInput,
        context?: SolverContext,
    ): SolverResult<SailingAssignmentLayout> {
        const startMs = nowMs();
        const baselineEval = evaluateSailingMetrics(input, input.baselineLayout);
        const baselineScore = baselineEval.score;

        if (context?.signal?.aborted) {
            return {
                solution: input.baselineLayout,
                score: baselineScore,
                baselineScore,
                converged: false,
                iterations: 0,
                elapsedMs: nowMs() - startMs,
                cancelled: true,
            };
        }

        if (input.objective === 'boat-upgrades') {
            const solved = solveBoatUpgradesObjective(input, context);
            const tol = Math.max(
                scoreTolerance(solved.score, baselineScore),
                baselineScore * BOAT_UPGRADE_MIN_SWITCH_GAIN,
            );
            const keepsBaseline = solved.score <= baselineScore + tol;
            return {
                solution: keepsBaseline ? input.baselineLayout : solved.layout,
                score: keepsBaseline ? baselineScore : solved.score,
                baselineScore,
                converged: solved.converged,
                iterations: solved.iterations,
                elapsedMs: nowMs() - startMs,
                cancelled: solved.cancelled,
            };
        }

        const solved = solveLinearObjective(input);
        const tol = scoreTolerance(solved.score, baselineScore);
        // Only preserve baseline if its islands are also valid under the requested targetMode.
        const islandByIndex = new Map<number, SailingSolverIslandInput>();
        for (const island of input.islands) {
            islandByIndex.set(island.index, island);
        }
        const baselineRespectsTargets = input.boats.every((boat) => {
            const allowed = getAllowedIslandsForBoat(input, boat, islandByIndex);
            if (allowed.length === 0) {
                return true;
            }
            return boat.currentIslandIndex !== null && allowed.some(isl => isl.index === boat.currentIslandIndex);
        });

        const keepsBaseline = baselineRespectsTargets && solved.score <= baselineScore + tol;

        return {
            solution: keepsBaseline ? input.baselineLayout : solved.layout,
            score: keepsBaseline ? baselineScore : solved.score,
            baselineScore,
            converged: true,
            iterations: solved.iterations,
            elapsedMs: nowMs() - startMs,
            cancelled: false,
        };
    },
};

registerCombinatorialSolver(sailingAssignmentSolver);
