import {
    EfficiencyDomain,
    EfficiencyUpgrade,
} from '../../../lib/efficiencyEngine/efficiencyEngine';
import type { ImageData } from '../imageData';
import { Farming, LandRankUpgrade } from './farming';

export type LandRankResourceType = 'landRankPoints';

export interface FarmingOptimizerStarSignOptions {
    readonly starSignEvoEquipped?: boolean;
    readonly starSignOGEquipped?: boolean;
    readonly silkRodeChip?: boolean;
}

export type LandRankCategoryId =
    | 'production'
    | 'soilExp'
    | 'overgrowth'
    | 'farmingExp'
    | 'evolution';

export type LandRankPresetId =
    | 'pre-value-max'
    | 'evo-required'
    | 'end-game'
    | 'custom';

export type LandRankAllocationMode = 'from-reset' | 'unspent-only';

export interface LandRankCategoryRatios {
    readonly production: number | 'max';
    readonly soilExp: number;
    readonly overgrowth: number;
    readonly farmingExp: number;
    readonly evolution: number;
}

export interface LandRankPresetDefinition {
    readonly id: Exclude<LandRankPresetId, 'custom'>;
    readonly label: string;
    readonly description: string;
    readonly ratios: LandRankCategoryRatios;
}

export const LAND_RANK_PRESETS: readonly LandRankPresetDefinition[] = [
    {
        id: 'pre-value-max',
        label: 'Pre Value Max',
        description: 'Balanced early/mid setup before Crop Value reaches its cap.',
        ratios: {
            production: 10,
            soilExp: 20,
            overgrowth: 50,
            farmingExp: 0,
            evolution: 20,
        },
    },
    {
        id: 'evo-required',
        label: 'Evo Required',
        description: 'Caps Crop Value with the fewest points needed, then balances Soil EXP, Overgrowth, and Evolution.',
        ratios: {
            production: 'max',
            soilExp: 30,
            overgrowth: 50,
            farmingExp: 0,
            evolution: 20,
        },
    },
    {
        id: 'end-game',
        label: 'End Game',
        description: 'Caps Crop Value first, then puts remaining points into Soil EXP, Overgrowth, and Farming EXP.',
        ratios: {
            production: 'max',
            soilExp: 30,
            overgrowth: 50,
            farmingExp: 20,
            evolution: 0,
        },
    },
];

export const LAND_RANK_CATEGORY_META: readonly {
    readonly id: LandRankCategoryId;
    readonly label: string;
    readonly upgradeIds: readonly number[];
}[] = [
    { id: 'production', label: 'Production', upgradeIds: [1, 8, 17] },
    { id: 'soilExp', label: 'Soil EXP', upgradeIds: [2, 6, 13] },
    { id: 'overgrowth', label: 'Overgrowth', upgradeIds: [7, 11, 18] },
    { id: 'farmingExp', label: 'Farming EXP', upgradeIds: [5, 12, 16] },
    { id: 'evolution', label: 'Evolution', upgradeIds: [0, 3, 10, 15] },
];

export const LAND_RANK_SEED_UPGRADE_IDS: readonly number[] = [4, 9, 14, 19];

const CATEGORY_BY_UPGRADE_ID: ReadonlyMap<number, LandRankCategoryId | 'seed'> = new Map([
    [1, 'production'],
    [8, 'production'],
    [17, 'production'],
    [2, 'soilExp'],
    [6, 'soilExp'],
    [13, 'soilExp'],
    [7, 'overgrowth'],
    [11, 'overgrowth'],
    [18, 'overgrowth'],
    [5, 'farmingExp'],
    [12, 'farmingExp'],
    [16, 'farmingExp'],
    [0, 'evolution'],
    [3, 'evolution'],
    [10, 'evolution'],
    [15, 'evolution'],
    [4, 'seed'],
    [9, 'seed'],
    [14, 'seed'],
    [19, 'seed'],
]);

export interface LandRankDistributionOptions extends FarmingOptimizerStarSignOptions {
    readonly ratios?: LandRankCategoryRatios;
    readonly preset?: Exclude<LandRankPresetId, 'custom'>;
    readonly mode?: LandRankAllocationMode;
    readonly keepSeedBonuses?: boolean;
}

export interface LandRankDistributionUpgradeRow {
    readonly upgradeId: number;
    readonly name: string;
    readonly category: LandRankCategoryId | 'seed';
    readonly unlocked: boolean;
    readonly fifthColumnBonus: boolean;
    readonly maxLevel: number;
    readonly currentLevel: number;
    readonly targetLevel: number;
    readonly levelDelta: number;
    readonly currentBonus: number;
    readonly targetBonus: number;
    readonly targetBonusText: string;
}

export interface LandRankCategorySummary {
    readonly id: LandRankCategoryId;
    readonly label: string;
    readonly currentPoints: number;
    readonly targetPoints: number;
    readonly pointsDelta: number;
    readonly currentValue: number;
    readonly targetValue: number;
    readonly unlockedCount: number;
    readonly capped: boolean;
}

export interface LandRankDistributionResult {
    readonly mode: LandRankAllocationMode;
    readonly keepSeedBonuses: boolean;
    readonly pointsTotal: number;
    readonly pointsSpentCurrent: number;
    readonly pointsUnspentCurrent: number;
    readonly pointsAllocated: number;
    readonly pointsRemaining: number;
    readonly cropValueCap: number;
    readonly productionCapped: boolean;
    readonly productionAlreadyCapped: boolean;
    readonly productionPointsCurrent: number;
    readonly productionPointsTarget: number;
    readonly productionCapSavedPoints: number;
    readonly changedUpgradeCount: number;
    readonly categories: readonly LandRankCategorySummary[];
    readonly upgrades: readonly LandRankDistributionUpgradeRow[];
}

class LandRankEfficiencyUpgrade implements EfficiencyUpgrade<LandRankResourceType> {
    constructor(private readonly upgrade: LandRankUpgrade) {}

    getId(): number {
        return this.upgrade.index;
    }

    getLevel(): number {
        return this.upgrade.level;
    }

    setLevel(level: number): void {
        this.upgrade.level = level;
    }

    isUnlocked(): boolean {
        return this.upgrade.unlocked;
    }

    getName(): string {
        return this.upgrade.name;
    }

    getMaxLevel(): number {
        return this.upgrade.fifthColumnBonus ? this.upgrade.maxLevel : Number.MAX_SAFE_INTEGER;
    }

    getCost(): number {
        return 1;
    }

    getCostType(): LandRankResourceType {
        return 'landRankPoints';
    }

    getImageData(): ImageData {
        return Farming.getDayMarketImageData();
    }

    copyUpgrade(): EfficiencyUpgrade<LandRankResourceType> {
        return new LandRankEfficiencyUpgrade(this.upgrade.copy());
    }

    getBonusForLevel(level: number): number {
        return this.upgrade.getUpgradeBonus(undefined, level);
    }
}

export class LandRankEfficiencyDomain implements EfficiencyDomain<LandRankResourceType> {
    upgrades: EfficiencyUpgrade<LandRankResourceType>[];
    readonly unspentPoints: number;
    readonly starSignEvoEquipped: boolean;
    readonly starSignOGEquipped: boolean;
    readonly silkRodeChip: boolean;
    readonly activePlotIndices: readonly number[];

    constructor(
        readonly farming: Farming,
        options?: FarmingOptimizerStarSignOptions,
    ) {
        this.upgrades = farming.landrankDatabase.upgrades.map(
            upgrade => new LandRankEfficiencyUpgrade(upgrade),
        );
        this.unspentPoints = Math.max(0, farming.landRankPointsTotal - farming.landRankPointsSpent);
        this.starSignEvoEquipped = options?.starSignEvoEquipped ?? farming.starSignEvoInfinity;
        this.starSignOGEquipped = options?.starSignOGEquipped ?? farming.starSignOGInfinity;
        this.silkRodeChip = options?.silkRodeChip ?? false;

        // Evaluate plot-rank upgrades across plots that have a seed or saved rank (falling back to all plots).
        const rankedOrPlanted = farming.farmPlots
            .filter(plot => plot.seed !== undefined || plot.landRank > 0)
            .map(plot => plot.index);
        this.activePlotIndices = rankedOrPlanted.length > 0
            ? rankedOrPlanted
            : farming.farmPlots.map(plot => plot.index);
    }

    getResourceCount(): number {
        return this.unspentPoints;
    }

    getResourceImageData(): ImageData {
        return Farming.getDayMarketImageData();
    }

    canAffordUpgrade(upgrade: EfficiencyUpgrade<LandRankResourceType>, cost?: number): boolean {
        const actualCost = cost ?? upgrade.getCost(this.upgrades);
        return this.unspentPoints >= actualCost;
    }

    copyUpgrade(upgrade: EfficiencyUpgrade<LandRankResourceType>): EfficiencyUpgrade<LandRankResourceType> {
        return upgrade.copyUpgrade();
    }

    recalculateUpgrades(_upgrades: EfficiencyUpgrade<LandRankResourceType>[]): void {
        // Land Rank upgrades always cost 1 point per level.
    }

    getResources(): Record<LandRankResourceType, number> {
        return { landRankPoints: this.unspentPoints };
    }

    getResourceTypes(): Record<string, LandRankResourceType> {
        return { LAND_RANK_POINTS: 'landRankPoints' };
    }

    getResourceGeneralName(): string {
        return 'Land Rank Points';
    }

    getAdditionalCostArgs(): unknown[] {
        return [];
    }

    getBonus(
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        upgradeId: number,
        levelOverrideId?: number,
    ): number {
        const wrapped = simulatedUpgrades.find(u => u.getId() === upgradeId) as LandRankEfficiencyUpgrade | undefined;
        if (!wrapped) {
            return this.farming.landrankDatabase.getUpgradeBonusByIndex(upgradeId);
        }
        const level = wrapped.getLevel() + (levelOverrideId === upgradeId ? 1 : 0);
        return wrapped.getBonusForLevel(level);
    }

    evaluateMeanPlotEvolution(
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        levelOverrideId?: number,
    ): number {
        const b0 = this.getBonus(simulatedUpgrades, 0, levelOverrideId);
        const b3 = this.getBonus(simulatedUpgrades, 3, levelOverrideId);
        const b10 = this.getBonus(simulatedUpgrades, 10, levelOverrideId);
        const b15 = this.getBonus(simulatedUpgrades, 15, levelOverrideId);
        const totalEvo = (1 + b3 / 100) * (1 + b10 / 100) * (1 + b15 / 100);

        if (this.activePlotIndices.length === 0) {
            return this.farming.calculateEvolutionMultiplierWithOverrides(
                this.starSignEvoEquipped,
                this.silkRodeChip,
                { landRankBonusTotal: totalEvo, landRankBonusCurrentRank: b0 },
            );
        }

        let sum = 0;
        for (const plotIndex of this.activePlotIndices) {
            const plot = this.farming.farmPlots[plotIndex];
            sum += this.farming.calculateEvolutionMultiplierWithOverrides(
                this.starSignEvoEquipped,
                this.silkRodeChip,
                {
                    landRankBonusTotal: totalEvo,
                    landRankBonusCurrentRank: b0,
                    plotContext: { plotIndex, landRank: plot.landRank },
                },
            );
        }
        return sum / this.activePlotIndices.length;
    }

    evaluateMeanPlotCropValue(
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        levelOverrideId?: number,
    ): number {
        const b1 = this.getBonus(simulatedUpgrades, 1, levelOverrideId);
        const b8 = this.getBonus(simulatedUpgrades, 8, levelOverrideId);
        const b17 = this.getBonus(simulatedUpgrades, 17, levelOverrideId);
        const totalHarvest = b8 + b17;

        if (this.activePlotIndices.length === 0) {
            return this.farming.calculateAccountCropQuantityWithOverrides({
                landRankBonusTotal: totalHarvest,
                rounded: false,
            });
        }

        let sum = 0;
        for (const plotIndex of this.activePlotIndices) {
            sum += this.farming.calculatePlotCropQuantityWithOverrides(plotIndex, {
                landRankBonusTotal: totalHarvest,
                landRankBonusCurrentRank: b1,
                rounded: false,
            });
        }
        return sum / this.activePlotIndices.length;
    }

    evaluateMeanPlotLandRankExp(
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        levelOverrideId?: number,
    ): number {
        const b2 = this.getBonus(simulatedUpgrades, 2, levelOverrideId);
        const b6 = this.getBonus(simulatedUpgrades, 6, levelOverrideId);
        const b13 = this.getBonus(simulatedUpgrades, 13, levelOverrideId);
        const globalMult = Math.max(1, this.farming.getLandRankExpMultiplier());
        const totalSoilMult = 1 + (b6 + b13) / 100;

        if (this.activePlotIndices.length === 0) {
            return totalSoilMult * globalMult;
        }

        // Matches N.js: `(1 + LankRankUpgBonus(2) * FarmRank[0][max(0, plotIndex - 1)] / 100) * (1 + LandRankUpgBonusTOTAL(2) / 100) * max(1, LandRankEXPmulti)`.
        let sum = 0;
        for (const plotIndex of this.activePlotIndices) {
            const prevPlot = this.farming.farmPlots[Math.max(0, plotIndex - 1)];
            const prevRank = prevPlot?.landRank ?? 0;
            sum += (1 + (b2 * prevRank) / 100) * totalSoilMult * globalMult;
        }
        return sum / this.activePlotIndices.length;
    }

    evaluateOgMultiplier(
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        levelOverrideId?: number,
    ): number {
        const totalOg = this.getBonus(simulatedUpgrades, 7, levelOverrideId)
            + this.getBonus(simulatedUpgrades, 11, levelOverrideId)
            + this.getBonus(simulatedUpgrades, 18, levelOverrideId);
        return this.farming.calculateOGMultiplierWithOverrides(
            this.starSignOGEquipped,
            this.silkRodeChip,
            { landRankTotalOg: totalOg },
        );
    }

    evaluateFarmingSkillExpMultiplier(
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        levelOverrideId?: number,
    ): number {
        const totalExp = this.getBonus(simulatedUpgrades, 5, levelOverrideId)
            + this.getBonus(simulatedUpgrades, 12, levelOverrideId)
            + this.getBonus(simulatedUpgrades, 16, levelOverrideId);
        return 1 + totalExp / 100;
    }
}

function evaluateCategoryExact(
    domain: LandRankEfficiencyDomain,
    category: LandRankCategoryId,
    upgrades: EfficiencyUpgrade<LandRankResourceType>[],
): number {
    switch (category) {
        case 'production':
            return domain.evaluateMeanPlotCropValue(upgrades);
        case 'soilExp':
            return domain.evaluateMeanPlotLandRankExp(upgrades);
        case 'overgrowth':
            return domain.evaluateOgMultiplier(upgrades);
        case 'farmingExp':
            return domain.evaluateFarmingSkillExpMultiplier(upgrades);
        case 'evolution':
            return domain.evaluateMeanPlotEvolution(upgrades);
    }
}

function allocateWithinCategory(
    domain: LandRankEfficiencyDomain,
    category: LandRankCategoryId,
    upgradeIds: readonly number[],
    startingLevels: readonly number[],
    extraPoints: number,
    zeroedUpgrades: readonly EfficiencyUpgrade<LandRankResourceType>[],
): { readonly levels: number[]; readonly pointsSpent: number; readonly hitCap: boolean } {
    const budget = Math.max(0, Math.floor(extraPoints));
    const farming = domain.farming;
    const rawUpgrades = upgradeIds.map(id => farming.landrankDatabase.upgrades.find(u => u.index === id)!);
    const unlockedSlots: number[] = [];
    for (let i = 0; i < rawUpgrades.length; i++) {
        if (rawUpgrades[i].unlocked) {
            unlockedSlots.push(i);
        }
    }

    const levels = startingLevels.slice();
    if (budget <= 0 || unlockedSlots.length === 0) {
        let hitCap = false;
        if (category === 'production') {
            const probe = zeroedUpgrades.map(u => u.copyUpgrade());
            for (let i = 0; i < upgradeIds.length; i++) {
                probe.find(u => u.getId() === upgradeIds[i])?.setLevel(levels[i]);
            }
            hitCap = domain.evaluateMeanPlotCropValue(probe) >= farming.getCropValueCap() - 1e-6;
        }
        return { levels, pointsSpent: 0, hitCap };
    }

    const bonusAt = (slotIdx: number, level: number): number =>
        rawUpgrades[slotIdx].getUpgradeBonus(undefined, level);

    let fastEvaluate: (lv: readonly number[]) => number;

    if (category === 'evolution') {
        const baseAtZero = domain.evaluateMeanPlotEvolution(zeroedUpgrades.map(u => u.copyUpgrade()));
        const probe0 = zeroedUpgrades.map(u => u.copyUpgrade());
        probe0.find(u => u.getId() === 0)?.setLevel(80);
        const b0At80 = bonusAt(0, 80);
        const valAt80 = domain.evaluateMeanPlotEvolution(probe0);
        const slopePerB0 = b0At80 > 0 ? (valAt80 - baseAtZero) / b0At80 : 0;

        fastEvaluate = (lv) => {
            const b0 = bonusAt(0, lv[0]);
            const b3 = bonusAt(1, lv[1]);
            const b10 = bonusAt(2, lv[2]);
            const b15 = bonusAt(3, lv[3]);
            return (baseAtZero + slopePerB0 * b0) * (1 + b3 / 100) * (1 + b10 / 100) * (1 + b15 / 100);
        };
    } else if (category === 'production') {
        fastEvaluate = (lv) => {
            const b1 = bonusAt(0, lv[0]);
            const totalHarvest = bonusAt(1, lv[1]) + bonusAt(2, lv[2]);
            if (domain.activePlotIndices.length === 0) {
                return farming.calculateAccountCropQuantityWithOverrides({
                    landRankBonusTotal: totalHarvest,
                    rounded: false,
                });
            }
            let sum = 0;
            for (let i = 0; i < domain.activePlotIndices.length; i++) {
                sum += farming.calculatePlotCropQuantityWithOverrides(domain.activePlotIndices[i], {
                    landRankBonusTotal: totalHarvest,
                    landRankBonusCurrentRank: b1,
                    rounded: false,
                });
            }
            return sum / domain.activePlotIndices.length;
        };
    } else if (category === 'soilExp') {
        const globalMult = Math.max(1, farming.getLandRankExpMultiplier());
        const meanPrevRank = domain.activePlotIndices.length === 0
            ? 0
            : domain.activePlotIndices.reduce((sum, plotIndex) => {
                const prevPlot = farming.farmPlots[Math.max(0, plotIndex - 1)];
                return sum + (prevPlot?.landRank ?? 0);
            }, 0) / domain.activePlotIndices.length;

        fastEvaluate = (lv) => {
            const b2 = bonusAt(0, lv[0]);
            const totalSoil = 1 + (bonusAt(1, lv[1]) + bonusAt(2, lv[2])) / 100;
            return (1 + (b2 * meanPrevRank) / 100) * totalSoil * globalMult;
        };
    } else if (category === 'overgrowth') {
        const baseAtZero = domain.evaluateOgMultiplier(zeroedUpgrades.map(u => u.copyUpgrade()));
        fastEvaluate = (lv) => {
            const totalOg = bonusAt(0, lv[0]) + bonusAt(1, lv[1]) + bonusAt(2, lv[2]);
            return baseAtZero * (1 + totalOg / 100);
        };
    } else {
        fastEvaluate = (lv) => {
            const totalExp = bonusAt(0, lv[0]) + bonusAt(1, lv[1]) + bonusAt(2, lv[2]);
            return 1 + totalExp / 100;
        };
    }

    let pointsSpent = 0;
    let currentFastValue = fastEvaluate(levels);
    const trial = levels.slice();
    let hitCap = category === 'production' && currentFastValue >= farming.getCropValueCap() - 1e-6;

    while (pointsSpent < budget && !hitCap) {
        const remaining = budget - pointsSpent;
        // Always step by 1 for Production so Crop Value hits its exact minimum capping point with zero overshoot.
        const step = category === 'production'
            ? 1
            : (remaining > 15_000 ? Math.max(1, Math.floor(remaining / 5_000)) : 1);

        let bestIdx = -1;
        let bestGain = 0;

        for (let k = 0; k < unlockedSlots.length; k++) {
            const slotIdx = unlockedSlots[k];
            trial[slotIdx] = levels[slotIdx] + step;
            const nextVal = fastEvaluate(trial);
            const gain = nextVal - currentFastValue;
            trial[slotIdx] = levels[slotIdx];

            if (gain > bestGain) {
                bestGain = gain;
                bestIdx = slotIdx;
            }
        }

        if (bestIdx < 0 || bestGain <= 1e-12) {
            if (category === 'production') {
                hitCap = true;
            }
            break;
        }

        levels[bestIdx] += step;
        trial[bestIdx] = levels[bestIdx];
        pointsSpent += step;
        currentFastValue += bestGain;

        if (category === 'production' && currentFastValue >= farming.getCropValueCap() - 1e-6) {
            hitCap = true;
        }
    }

    return { levels, pointsSpent, hitCap };
}

/**
 * Apportions `totalPoints` into integer shares matching `weights` via largest-remainder method.
 */
function apportionPoints(
    totalPoints: number,
    weights: ReadonlyMap<LandRankCategoryId, number>,
): Map<LandRankCategoryId, number> {
    const result = new Map<LandRankCategoryId, number>();
    let weightSum = 0;
    for (const [cat, weight] of weights.entries()) {
        const clean = Number.isFinite(weight) && weight > 0 ? weight : 0;
        result.set(cat, 0);
        weightSum += clean;
    }
    if (totalPoints <= 0 || weightSum <= 0) {
        return result;
    }

    const remainders: { cat: LandRankCategoryId; frac: number }[] = [];
    let assigned = 0;
    for (const [cat, weight] of weights.entries()) {
        const clean = Number.isFinite(weight) && weight > 0 ? weight : 0;
        const exact = (totalPoints * clean) / weightSum;
        const floored = Math.floor(exact);
        result.set(cat, floored);
        assigned += floored;
        remainders.push({ cat, frac: exact - floored });
    }

    let leftover = totalPoints - assigned;
    remainders.sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < remainders.length && leftover > 0; i++) {
        const cat = remainders[i].cat;
        result.set(cat, (result.get(cat) ?? 0) + 1);
        leftover--;
    }

    return result;
}

/**
 * Recommends a sensible default Trialpears preset based on whether the account can cap Crop Value.
 */
export function getRecommendedLandRankPreset(
    farming: Farming,
    options?: FarmingOptimizerStarSignOptions,
): Exclude<LandRankPresetId, 'custom'> {
    const evoRequired = computeLandRankDistribution(farming, {
        ...options,
        preset: 'evo-required',
        mode: 'from-reset',
        keepSeedBonuses: true,
    });
    return evoRequired.productionCapped ? 'evo-required' : 'pre-value-max';
}

/**
 * Computes a Trialpears-style multi-category Land Rank point distribution across all 20 upgrades,
 * without mutating the live Farming domain.
 */
export function computeLandRankDistribution(
    farming: Farming,
    options?: LandRankDistributionOptions,
): LandRankDistributionResult {
    const mode: LandRankAllocationMode = options?.mode ?? 'from-reset';
    const keepSeedBonuses = options?.keepSeedBonuses ?? true;
    const presetDef = LAND_RANK_PRESETS.find(p => p.id === (options?.preset ?? 'evo-required'))
        ?? LAND_RANK_PRESETS[1];
    const ratios: LandRankCategoryRatios = options?.ratios ?? presetDef.ratios;

    const domain = new LandRankEfficiencyDomain(farming, options);
    const cropValueCap = farming.getCropValueCap();
    const zeroedUpgrades = domain.upgrades.map(u => {
        const copy = u.copyUpgrade();
        copy.setLevel(0);
        return copy;
    });

    const rawById = new Map<number, LandRankUpgrade>();
    for (const upgrade of farming.landrankDatabase.upgrades) {
        rawById.set(upgrade.index, upgrade);
    }

    // Initialize starting levels per upgrade based on mode and keepSeedBonuses.
    const targetLevelById = new Map<number, number>();
    let reservedPoints = 0;
    for (const upgrade of farming.landrankDatabase.upgrades) {
        let startLevel = 0;
        if (mode === 'unspent-only') {
            startLevel = upgrade.level;
        } else if (upgrade.fifthColumnBonus && keepSeedBonuses) {
            startLevel = upgrade.level;
        }
        targetLevelById.set(upgrade.index, startLevel);
        reservedPoints += startLevel;
    }

    const totalPoints = Math.max(0, Math.floor(farming.landRankPointsTotal));
    const currentSpentPoints = Math.max(0, Math.floor(farming.landRankPointsSpent));
    const currentUnspentPoints = Math.max(0, totalPoints - currentSpentPoints);
    let availableBudget = mode === 'unspent-only'
        ? currentUnspentPoints
        : Math.max(0, totalPoints - reservedPoints);

    const isCategoryUnlocked = (categoryId: LandRankCategoryId): boolean => {
        const meta = LAND_RANK_CATEGORY_META.find(c => c.id === categoryId)!;
        return meta.upgradeIds.some(id => rawById.get(id)?.unlocked);
    };

    const currentCategoryPoints = (categoryId: LandRankCategoryId): number => {
        const meta = LAND_RANK_CATEGORY_META.find(c => c.id === categoryId)!;
        return meta.upgradeIds.reduce((sum, id) => sum + (rawById.get(id)?.level ?? 0), 0);
    };

    // Step 1: Handle Production 'max' first so we allocate only the exact minimum points to cap Crop Value.
    let productionCapped = false;
    if (ratios.production === 'max') {
        const prodMeta = LAND_RANK_CATEGORY_META[0];
        const startLevels = prodMeta.upgradeIds.map(id => targetLevelById.get(id) ?? 0);
        const prodAlloc = allocateWithinCategory(
            domain,
            'production',
            prodMeta.upgradeIds,
            startLevels,
            availableBudget,
            zeroedUpgrades,
        );
        for (let i = 0; i < prodMeta.upgradeIds.length; i++) {
            targetLevelById.set(prodMeta.upgradeIds[i], prodAlloc.levels[i]);
        }
        availableBudget = Math.max(0, availableBudget - prodAlloc.pointsSpent);
        productionCapped = prodAlloc.hitCap;
    }

    // Step 2: Distribute remaining budget across active ratio-weighted categories.
    const ratioCandidates: LandRankCategoryId[] = ratios.production === 'max'
        ? ['soilExp', 'overgrowth', 'farmingExp', 'evolution']
        : ['production', 'soilExp', 'overgrowth', 'farmingExp', 'evolution'];

    const getRatioWeight = (cat: LandRankCategoryId): number => {
        const raw = ratios[cat];
        if (raw === 'max') {
            return 0;
        }
        return Number.isFinite(raw) && raw > 0 && isCategoryUnlocked(cat) ? raw : 0;
    };

    const activeWeights = new Map<LandRankCategoryId, number>();
    for (const cat of ratioCandidates) {
        const weight = getRatioWeight(cat);
        if (weight > 0) {
            activeWeights.set(cat, weight);
        }
    }

    const computeShareMap = (
        budget: number,
        weights: ReadonlyMap<LandRankCategoryId, number>,
    ): Map<LandRankCategoryId, number> => {
        if (mode === 'from-reset' || budget <= 0 || weights.size === 0) {
            return apportionPoints(budget, weights);
        }

        // In 'unspent-only' mode, steer unspent points toward the target total category ratios first.
        let totalWeight = 0;
        let currentCatSum = 0;
        for (const [cat, weight] of weights.entries()) {
            totalWeight += weight;
            currentCatSum += currentCategoryPoints(cat);
        }
        const projectedTotal = currentCatSum + budget;
        const deficitWeights = new Map<LandRankCategoryId, number>();
        let deficitSum = 0;
        for (const [cat, weight] of weights.entries()) {
            const desiredTotal = (projectedTotal * weight) / totalWeight;
            const deficit = Math.max(0, desiredTotal - currentCategoryPoints(cat));
            if (deficit > 0) {
                deficitWeights.set(cat, deficit);
                deficitSum += deficit;
            }
        }
        return deficitSum > 0
            ? apportionPoints(budget, deficitWeights)
            : apportionPoints(budget, weights);
    };

    let remainingBudget = availableBudget;

    // If Production has a numeric ratio, allocate Production first so any cap surplus spills over cleanly.
    if (ratios.production !== 'max' && activeWeights.has('production') && remainingBudget > 0) {
        const initialShares = computeShareMap(remainingBudget, activeWeights);
        const prodBudget = initialShares.get('production') ?? 0;
        const prodMeta = LAND_RANK_CATEGORY_META[0];
        const startLevels = prodMeta.upgradeIds.map(id => targetLevelById.get(id) ?? 0);
        const prodAlloc = allocateWithinCategory(
            domain,
            'production',
            prodMeta.upgradeIds,
            startLevels,
            prodBudget,
            zeroedUpgrades,
        );
        for (let i = 0; i < prodMeta.upgradeIds.length; i++) {
            targetLevelById.set(prodMeta.upgradeIds[i], prodAlloc.levels[i]);
        }
        remainingBudget = Math.max(0, remainingBudget - prodAlloc.pointsSpent);
        productionCapped = prodAlloc.hitCap;
        activeWeights.delete('production');
    }

    // Allocate the remaining non-production categories.
    if (remainingBudget > 0 && activeWeights.size > 0) {
        const shares = computeShareMap(remainingBudget, activeWeights);
        for (const meta of LAND_RANK_CATEGORY_META) {
            if (!shares.has(meta.id)) {
                continue;
            }
            const catBudget = shares.get(meta.id) ?? 0;
            if (catBudget <= 0) {
                continue;
            }
            const startLevels = meta.upgradeIds.map(id => targetLevelById.get(id) ?? 0);
            const alloc = allocateWithinCategory(
                domain,
                meta.id,
                meta.upgradeIds,
                startLevels,
                catBudget,
                zeroedUpgrades,
            );
            for (let i = 0; i < meta.upgradeIds.length; i++) {
                targetLevelById.set(meta.upgradeIds[i], alloc.levels[i]);
            }
            remainingBudget = Math.max(0, remainingBudget - alloc.pointsSpent);
        }
    }

    // Build exact final upgrade array for guaranteed zero-drift category metric evaluation.
    const finalUpgrades = zeroedUpgrades.map(u => {
        const copy = u.copyUpgrade();
        copy.setLevel(targetLevelById.get(copy.getId()) ?? 0);
        return copy;
    });

    const currentProdValue = evaluateCategoryExact(domain, 'production', domain.upgrades);
    const targetProdValue = evaluateCategoryExact(domain, 'production', finalUpgrades);
    const productionAlreadyCapped = currentProdValue >= cropValueCap - 1e-6;
    productionCapped = targetProdValue >= cropValueCap - 1e-6;

    const categories: LandRankCategorySummary[] = LAND_RANK_CATEGORY_META.map(meta => {
        const currentPoints = meta.upgradeIds.reduce((sum, id) => sum + (rawById.get(id)?.level ?? 0), 0);
        const targetPoints = meta.upgradeIds.reduce((sum, id) => sum + (targetLevelById.get(id) ?? 0), 0);
        const unlockedCount = meta.upgradeIds.filter(id => rawById.get(id)?.unlocked).length;
        const currentValue = meta.id === 'production'
            ? currentProdValue
            : evaluateCategoryExact(domain, meta.id, domain.upgrades);
        const targetValue = meta.id === 'production'
            ? targetProdValue
            : evaluateCategoryExact(domain, meta.id, finalUpgrades);

        return {
            id: meta.id,
            label: meta.label,
            currentPoints,
            targetPoints,
            pointsDelta: targetPoints - currentPoints,
            currentValue,
            targetValue,
            unlockedCount,
            capped: meta.id === 'production' && productionCapped,
        };
    });

    let pointsAllocated = 0;
    let changedUpgradeCount = 0;
    const upgrades: LandRankDistributionUpgradeRow[] = farming.landrankDatabase.upgrades.map(raw => {
        const targetLevel = targetLevelById.get(raw.index) ?? 0;
        const levelDelta = targetLevel - raw.level;
        pointsAllocated += targetLevel;
        if (levelDelta !== 0) {
            changedUpgradeCount++;
        }
        const currentBonus = raw.getUpgradeBonus(undefined, raw.level);
        const targetBonus = raw.getUpgradeBonus(undefined, targetLevel);
        return {
            upgradeId: raw.index,
            name: raw.name,
            category: CATEGORY_BY_UPGRADE_ID.get(raw.index) ?? 'seed',
            unlocked: raw.unlocked,
            fifthColumnBonus: raw.fifthColumnBonus,
            maxLevel: raw.maxLevel,
            currentLevel: raw.level,
            targetLevel,
            levelDelta,
            currentBonus,
            targetBonus,
            targetBonusText: raw.bonusText.replace(/{/, targetBonus.toFixed(2)),
        };
    });

    const prodSummary = categories[0];
    const productionCapSavedPoints = productionCapped
        ? Math.max(0, prodSummary.currentPoints - prodSummary.targetPoints)
        : 0;

    return {
        mode,
        keepSeedBonuses,
        pointsTotal: totalPoints,
        pointsSpentCurrent: currentSpentPoints,
        pointsUnspentCurrent: currentUnspentPoints,
        pointsAllocated,
        pointsRemaining: Math.max(0, totalPoints - pointsAllocated),
        cropValueCap,
        productionCapped,
        productionAlreadyCapped,
        productionPointsCurrent: prodSummary.currentPoints,
        productionPointsTarget: prodSummary.targetPoints,
        productionCapSavedPoints,
        changedUpgradeCount,
        categories,
        upgrades,
    };
}
