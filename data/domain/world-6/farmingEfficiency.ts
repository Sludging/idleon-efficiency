import {
    EfficiencyCalculator,
    EfficiencyCalculateOptions,
    EfficiencyDomain,
    EfficiencyEngine,
    EfficiencyPathInfo,
    EfficiencyUpgrade,
} from '../../../lib/efficiencyEngine/efficiencyEngine';
import type { ImageData } from '../imageData';
import { Crop, Farming, LandRankUpgrade, MarketUpgrade } from './farming';

export type NightMarketResourceType = 'magicBeans';
export type LandRankResourceType = 'landRankPoints';

export interface FarmingOptimizerStarSignOptions {
    readonly starSignEvoEquipped?: boolean;
    readonly starSignOGEquipped?: boolean;
    readonly silkRodeChip?: boolean;
}

class NightMarketEfficiencyUpgrade implements EfficiencyUpgrade<NightMarketResourceType> {
    constructor(private readonly upgrade: MarketUpgrade) {}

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
        return this.upgrade.data.name;
    }

    getMaxLevel(): number {
        return this.upgrade.data.maxLvl;
    }

    getCost(): number {
        return this.upgrade.getNextLevelCost(this.upgrade.level).cropQuantity;
    }

    getCostType(): NightMarketResourceType {
        return 'magicBeans';
    }

    getImageData(): ImageData {
        return Farming.getNightMarketImageData();
    }

    copyUpgrade(): EfficiencyUpgrade<NightMarketResourceType> {
        const clone = new MarketUpgrade(this.upgrade.index, this.upgrade.data);
        clone.level = this.upgrade.level;
        clone.unlocked = this.upgrade.unlocked;
        clone.costMultiplier = this.upgrade.costMultiplier;
        return new NightMarketEfficiencyUpgrade(clone);
    }

    getRawUpgrade(): MarketUpgrade {
        return this.upgrade;
    }
}

export class NightMarketEfficiencyDomain implements EfficiencyDomain<NightMarketResourceType> {
    upgrades: EfficiencyUpgrade<NightMarketResourceType>[];
    readonly crops200: number;
    readonly crops1000: number;
    readonly crops2500: number;
    readonly crops10000: number;
    readonly crops100000: number;
    readonly starSignEvoEquipped: boolean;
    readonly silkRodeChip: boolean;

    constructor(
        readonly farming: Farming,
        options?: FarmingOptimizerStarSignOptions,
    ) {
        this.upgrades = farming.marketUpgrades
            .filter(upgrade => upgrade.index >= 8)
            .map(upgrade => new NightMarketEfficiencyUpgrade(upgrade));
        this.crops200 = farming.getCropsWithStockEqualOrGreaterThan(200);
        this.crops1000 = farming.getCropsWithStockEqualOrGreaterThan(1000);
        this.crops2500 = farming.getCropsWithStockEqualOrGreaterThan(2500);
        this.crops10000 = farming.getCropsWithStockEqualOrGreaterThan(10000);
        this.crops100000 = farming.getCropsWithStockEqualOrGreaterThan(100000);
        this.starSignEvoEquipped = options?.starSignEvoEquipped ?? farming.starSignEvoInfinity;
        this.silkRodeChip = options?.silkRodeChip ?? false;
    }

    getResourceCount(): number {
        return this.farming.magicBeansOwned;
    }

    getResourceImageData(): ImageData {
        return Crop.getMagicBeanIconData();
    }

    canAffordUpgrade(upgrade: EfficiencyUpgrade<NightMarketResourceType>, cost?: number): boolean {
        const actualCost = cost ?? upgrade.getCost(this.upgrades);
        return this.farming.magicBeansOwned >= actualCost;
    }

    copyUpgrade(upgrade: EfficiencyUpgrade<NightMarketResourceType>): EfficiencyUpgrade<NightMarketResourceType> {
        return upgrade.copyUpgrade();
    }

    recalculateUpgrades(_upgrades: EfficiencyUpgrade<NightMarketResourceType>[]): void {
        // Night Market costs depend only on each upgrade's own level and account discount.
    }

    getResources(): Record<NightMarketResourceType, number> {
        return { magicBeans: this.farming.magicBeansOwned };
    }

    getResourceTypes(): Record<string, NightMarketResourceType> {
        return { MAGIC_BEANS: 'magicBeans' };
    }

    getResourceGeneralName(): string {
        return 'Magic Beans';
    }

    getAdditionalCostArgs(): unknown[] {
        return [];
    }

    getSimulatedGmoValue(
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        upgradeId: number,
        levelOverrideId?: number,
    ): number {
        const getLevelAndPerLvl = (id: number): { level: number; bonusPerLvl: number } => {
            const wrapped = simulatedUpgrades.find(u => u.getId() === id) as NightMarketEfficiencyUpgrade | undefined;
            if (!wrapped) {
                const raw = this.farming.marketUpgrades.find(u => u.index === id);
                return { level: raw?.level ?? 0, bonusPerLvl: raw?.data.bonusPerLvl ?? 0 };
            }
            const baseLevel = wrapped.getLevel();
            return {
                level: levelOverrideId === id ? baseLevel + 1 : baseLevel,
                bonusPerLvl: wrapped.getRawUpgrade().data.bonusPerLvl,
            };
        };

        const superGmoInfo = getLevelAndPerLvl(15);
        const superGmo = 1 + (superGmoInfo.level * superGmoInfo.bonusPerLvl * this.crops100000) / 100;
        const target = getLevelAndPerLvl(upgradeId);

        switch (upgradeId) {
            case 9:
                return superGmo * Math.pow(1 + (target.level * target.bonusPerLvl) / 100, this.crops200);
            case 10:
                return superGmo * (1 + (target.level * target.bonusPerLvl * this.crops1000) / 100);
            case 12:
                return superGmo * (1 + (target.level * target.bonusPerLvl * this.crops2500) / 100);
            case 14:
                return superGmo * (1 + (target.level * target.bonusPerLvl * this.crops10000) / 100);
            case 15:
                return superGmo;
            default:
                return target.level * target.bonusPerLvl;
        }
    }

    evaluateEvolutionMultiplier(
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        levelOverrideId?: number,
    ): number {
        const gmo9 = this.getSimulatedGmoValue(simulatedUpgrades, 9, levelOverrideId);
        return this.farming.calculateEvolutionMultiplierWithOverrides(
            this.starSignEvoEquipped,
            this.silkRodeChip,
            { bonusFromMarketUpgrade9: gmo9 },
        );
    }

    evaluateGrowthRate(
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        levelOverrideId?: number,
    ): number {
        const currentGmo10 = Math.max(1, this.farming.getMarketUpgradeBonusValue(10));
        const baseWithoutGmo10 = this.farming.growthRate / currentGmo10;
        const simGmo10 = Math.max(1, this.getSimulatedGmoValue(simulatedUpgrades, 10, levelOverrideId));
        return baseWithoutGmo10 * simGmo10;
    }

    evaluateCropValue(
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        levelOverrideId?: number,
    ): number {
        const simGmo14 = this.getSimulatedGmoValue(simulatedUpgrades, 14, levelOverrideId);
        return this.farming.calculateAccountCropQuantityWithOverrides({
            valueGmoBonus: simGmo14,
            rounded: false,
        });
    }

    evaluateExpGmoMultiplier(
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        levelOverrideId?: number,
    ): number {
        return Math.max(1, this.getSimulatedGmoValue(simulatedUpgrades, 12, levelOverrideId));
    }
}

class NightMarketEvolutionCalculator implements EfficiencyCalculator<NightMarketEfficiencyDomain, NightMarketResourceType> {
    name = 'Crop Evolution';

    calculateCurrentValue(domain: NightMarketEfficiencyDomain): number {
        return domain.evaluateEvolutionMultiplier(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [9, 15];
    }

    calculateValueWithUpgrade(
        domain: NightMarketEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateEvolutionMultiplier(simulatedUpgrades, upgradeId);
    }
}

class NightMarketGrowthSpeedCalculator implements EfficiencyCalculator<NightMarketEfficiencyDomain, NightMarketResourceType> {
    name = 'Crop Growth Speed';

    calculateCurrentValue(domain: NightMarketEfficiencyDomain): number {
        return domain.evaluateGrowthRate(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [10, 15];
    }

    calculateValueWithUpgrade(
        domain: NightMarketEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateGrowthRate(simulatedUpgrades, upgradeId);
    }
}

class NightMarketCropValueCalculator implements EfficiencyCalculator<NightMarketEfficiencyDomain, NightMarketResourceType> {
    name = 'Crop Value';

    calculateCurrentValue(domain: NightMarketEfficiencyDomain): number {
        return domain.evaluateCropValue(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [14, 15];
    }

    calculateValueWithUpgrade(
        domain: NightMarketEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateCropValue(simulatedUpgrades, upgradeId);
    }
}

class NightMarketFarmingExpCalculator implements EfficiencyCalculator<NightMarketEfficiencyDomain, NightMarketResourceType> {
    name = 'Farming EXP (GMO)';

    calculateCurrentValue(domain: NightMarketEfficiencyDomain): number {
        return domain.evaluateExpGmoMultiplier(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [12, 15];
    }

    calculateValueWithUpgrade(
        domain: NightMarketEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<NightMarketResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateExpGmoMultiplier(simulatedUpgrades, upgradeId);
    }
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

class LandRankEvolutionCalculator implements EfficiencyCalculator<LandRankEfficiencyDomain, LandRankResourceType> {
    name = 'Crop Evolution';

    calculateCurrentValue(domain: LandRankEfficiencyDomain): number {
        return domain.evaluateMeanPlotEvolution(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [0, 3, 10, 15];
    }

    calculateValueWithUpgrade(
        domain: LandRankEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateMeanPlotEvolution(simulatedUpgrades, upgradeId);
    }
}

class LandRankCropValueCalculator implements EfficiencyCalculator<LandRankEfficiencyDomain, LandRankResourceType> {
    name = 'Crop Value';

    calculateCurrentValue(domain: LandRankEfficiencyDomain): number {
        return domain.evaluateMeanPlotCropValue(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [1, 8, 17];
    }

    calculateValueWithUpgrade(
        domain: LandRankEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateMeanPlotCropValue(simulatedUpgrades, upgradeId);
    }
}

class LandRankExpCalculator implements EfficiencyCalculator<LandRankEfficiencyDomain, LandRankResourceType> {
    name = 'Land Rank EXP';

    calculateCurrentValue(domain: LandRankEfficiencyDomain): number {
        return domain.evaluateMeanPlotLandRankExp(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [2, 6, 13];
    }

    calculateValueWithUpgrade(
        domain: LandRankEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateMeanPlotLandRankExp(simulatedUpgrades, upgradeId);
    }
}

class LandRankOgCalculator implements EfficiencyCalculator<LandRankEfficiencyDomain, LandRankResourceType> {
    name = 'Overgrowth Chance';

    calculateCurrentValue(domain: LandRankEfficiencyDomain): number {
        return domain.evaluateOgMultiplier(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [7, 11, 18];
    }

    calculateValueWithUpgrade(
        domain: LandRankEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateOgMultiplier(simulatedUpgrades, upgradeId);
    }
}

class LandRankFarmingExpCalculator implements EfficiencyCalculator<LandRankEfficiencyDomain, LandRankResourceType> {
    name = 'Farming Skill EXP';

    calculateCurrentValue(domain: LandRankEfficiencyDomain): number {
        return domain.evaluateFarmingSkillExpMultiplier(domain.upgrades);
    }

    getRelevantUpgradeIds(): number[] {
        return [5, 12, 16];
    }

    calculateValueWithUpgrade(
        domain: LandRankEfficiencyDomain,
        simulatedUpgrades: EfficiencyUpgrade<LandRankResourceType>[],
        upgradeId: number,
    ): number {
        return domain.evaluateFarmingSkillExpMultiplier(simulatedUpgrades, upgradeId);
    }
}

export function computeNightMarketEfficiencyResults(
    farming: Farming,
    maxUpgrades: number = 100,
    options?: EfficiencyCalculateOptions & FarmingOptimizerStarSignOptions,
): Map<string, EfficiencyPathInfo<NightMarketResourceType>> {
    const domain = new NightMarketEfficiencyDomain(farming, options);
    const engine = new EfficiencyEngine<NightMarketEfficiencyDomain, NightMarketResourceType>();
    const calculators: EfficiencyCalculator<NightMarketEfficiencyDomain, NightMarketResourceType>[] = [
        new NightMarketEvolutionCalculator(),
        new NightMarketGrowthSpeedCalculator(),
        new NightMarketCropValueCalculator(),
        new NightMarketFarmingExpCalculator(),
    ];

    const results = new Map<string, EfficiencyPathInfo<NightMarketResourceType>>();
    for (const calculator of calculators) {
        results.set(
            calculator.name,
            engine.calculateEfficiency(domain, calculator, maxUpgrades, undefined, options),
        );
    }
    return results;
}

export type LandRankGoalId =
    | 'Crop Evolution'
    | 'Crop Value'
    | 'Land Rank EXP'
    | 'Overgrowth Chance'
    | 'Farming Skill EXP';

export interface LandRankResetAllocationRow {
    readonly upgradeId: number;
    readonly name: string;
    readonly unlocked: boolean;
    readonly currentLevel: number;
    readonly targetLevel: number;
    readonly levelDelta: number;
    readonly currentBonus: number;
    readonly targetBonus: number;
}

export interface LandRankResetAllocationResult {
    readonly goal: LandRankGoalId;
    readonly pointBudget: number;
    readonly pointsUsed: number;
    readonly pointsRemaining: number;
    readonly currentValue: number;
    readonly resetValue: number;
    readonly rows: readonly LandRankResetAllocationRow[];
}

const LAND_RANK_GOAL_UPGRADE_IDS: Record<LandRankGoalId, readonly number[]> = {
    'Crop Evolution': [0, 3, 10, 15],
    'Crop Value': [1, 8, 17],
    'Land Rank EXP': [2, 6, 13],
    'Overgrowth Chance': [7, 11, 18],
    'Farming Skill EXP': [5, 12, 16],
};

function evaluateLandRankGoalExact(
    domain: LandRankEfficiencyDomain,
    goal: LandRankGoalId,
    upgrades: EfficiencyUpgrade<LandRankResourceType>[],
): number {
    switch (goal) {
        case 'Crop Evolution':
            return domain.evaluateMeanPlotEvolution(upgrades);
        case 'Crop Value':
            return domain.evaluateMeanPlotCropValue(upgrades);
        case 'Land Rank EXP':
            return domain.evaluateMeanPlotLandRankExp(upgrades);
        case 'Overgrowth Chance':
            return domain.evaluateOgMultiplier(upgrades);
        case 'Farming Skill EXP':
            return domain.evaluateFarmingSkillExpMultiplier(upgrades);
    }
}

/**
 * Computes the optimal point allocation starting from a full Land Rank reset (all levels 0)
 * for a given goal and point budget, without mutating the live Farming domain.
 */
export function computeLandRankFromResetAllocation(
    farming: Farming,
    goal: LandRankGoalId,
    pointBudget: number = farming.landRankPointsTotal,
    options?: FarmingOptimizerStarSignOptions,
): LandRankResetAllocationResult {
    const domain = new LandRankEfficiencyDomain(farming, options);
    const budget = Math.max(0, Math.floor(Number.isFinite(pointBudget) ? pointBudget : 0));
    const currentValue = evaluateLandRankGoalExact(domain, goal, domain.upgrades);

    const relevantIds = LAND_RANK_GOAL_UPGRADE_IDS[goal];
    const rawUpgrades = relevantIds.map(id => farming.landrankDatabase.upgrades.find(u => u.index === id)!);
    const unlockedIndices: number[] = [];
    for (let i = 0; i < rawUpgrades.length; i++) {
        if (rawUpgrades[i].unlocked) {
            unlockedIndices.push(i);
        }
    }

    const allocatedLevels = new Array<number>(rawUpgrades.length).fill(0);

    // Build a fast zero-allocation evaluator matching `evaluateLandRankGoalExact` to machine precision.
    const zeroedUpgrades = domain.upgrades.map(u => {
        const copy = u.copyUpgrade();
        copy.setLevel(0);
        return copy;
    });
    const baseAtZero = evaluateLandRankGoalExact(domain, goal, zeroedUpgrades);

    const bonusAt = (slotIdx: number, level: number): number =>
        rawUpgrades[slotIdx].getUpgradeBonus(undefined, level);

    let fastEvaluate: (levels: readonly number[]) => number;

    if (goal === 'Crop Evolution') {
        // Exact linearity in b0: meanPlotEvo = (val0 + slope * b0) * (1 + b3/100) * (1 + b10/100) * (1 + b15/100).
        const probe0 = zeroedUpgrades.map(u => u.copyUpgrade());
        const u0 = probe0.find(u => u.getId() === 0)!;
        u0.setLevel(80);
        const b0At80 = bonusAt(0, 80);
        const valAt80 = domain.evaluateMeanPlotEvolution(probe0);
        const slopePerB0 = b0At80 > 0 ? (valAt80 - baseAtZero) / b0At80 : 0;

        fastEvaluate = (levels) => {
            const b0 = bonusAt(0, levels[0]);
            const b3 = bonusAt(1, levels[1]);
            const b10 = bonusAt(2, levels[2]);
            const b15 = bonusAt(3, levels[3]);
            return (baseAtZero + slopePerB0 * b0) * (1 + b3 / 100) * (1 + b10 / 100) * (1 + b15 / 100);
        };
    } else if (goal === 'Crop Value') {
        fastEvaluate = (levels) => {
            const b1 = bonusAt(0, levels[0]);
            const totalHarvest = bonusAt(1, levels[1]) + bonusAt(2, levels[2]);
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
    } else if (goal === 'Land Rank EXP') {
        const globalMult = Math.max(1, farming.getLandRankExpMultiplier());
        const meanPrevRank = domain.activePlotIndices.length === 0
            ? 0
            : domain.activePlotIndices.reduce((sum, plotIndex) => {
                const prevPlot = farming.farmPlots[Math.max(0, plotIndex - 1)];
                return sum + (prevPlot?.landRank ?? 0);
            }, 0) / domain.activePlotIndices.length;

        fastEvaluate = (levels) => {
            const b2 = bonusAt(0, levels[0]);
            const totalSoil = 1 + (bonusAt(1, levels[1]) + bonusAt(2, levels[2])) / 100;
            return (1 + (b2 * meanPrevRank) / 100) * totalSoil * globalMult;
        };
    } else if (goal === 'Overgrowth Chance') {
        fastEvaluate = (levels) => {
            const totalOg = bonusAt(0, levels[0]) + bonusAt(1, levels[1]) + bonusAt(2, levels[2]);
            return baseAtZero * (1 + totalOg / 100);
        };
    } else {
        fastEvaluate = (levels) => {
            const totalExp = bonusAt(0, levels[0]) + bonusAt(1, levels[1]) + bonusAt(2, levels[2]);
            return 1 + totalExp / 100;
        };
    }

    let pointsUsed = 0;
    let currentFastValue = fastEvaluate(allocatedLevels);
    const trialLevels = allocatedLevels.slice();

    while (pointsUsed < budget && unlockedIndices.length > 0) {
        const remaining = budget - pointsUsed;
        // Use exact 1-point steps up to 15,000 points; chunk gracefully only for extreme custom inputs.
        const step = remaining > 15_000 ? Math.max(1, Math.floor(remaining / 5_000)) : 1;

        let bestIdx = -1;
        let bestGain = 0;

        for (let k = 0; k < unlockedIndices.length; k++) {
            const slotIdx = unlockedIndices[k];
            trialLevels[slotIdx] = allocatedLevels[slotIdx] + step;
            const nextVal = fastEvaluate(trialLevels);
            const gain = nextVal - currentFastValue;
            trialLevels[slotIdx] = allocatedLevels[slotIdx];

            if (gain > bestGain) {
                bestGain = gain;
                bestIdx = slotIdx;
            }
        }

        if (bestIdx < 0 || bestGain <= 0) {
            break;
        }

        allocatedLevels[bestIdx] += step;
        trialLevels[bestIdx] = allocatedLevels[bestIdx];
        pointsUsed += step;
        currentFastValue += bestGain;
    }

    // Re-evaluate final stat with the exact domain method for guaranteed zero drift.
    const finalUpgrades = zeroedUpgrades.map(u => u.copyUpgrade());
    for (let i = 0; i < relevantIds.length; i++) {
        const target = finalUpgrades.find(u => u.getId() === relevantIds[i]);
        if (target) {
            target.setLevel(allocatedLevels[i]);
        }
    }
    const resetValue = evaluateLandRankGoalExact(domain, goal, finalUpgrades);

    const rows: LandRankResetAllocationRow[] = rawUpgrades.map((raw, i) => ({
        upgradeId: raw.index,
        name: raw.name,
        unlocked: raw.unlocked,
        currentLevel: raw.level,
        targetLevel: allocatedLevels[i],
        levelDelta: allocatedLevels[i] - raw.level,
        currentBonus: raw.getUpgradeBonus(undefined, raw.level),
        targetBonus: raw.getUpgradeBonus(undefined, allocatedLevels[i]),
    }));

    return {
        goal,
        pointBudget: budget,
        pointsUsed,
        pointsRemaining: Math.max(0, budget - pointsUsed),
        currentValue,
        resetValue,
        rows,
    };
}

export function computeLandRankEfficiencyResults(
    farming: Farming,
    maxUpgrades: number = 100,
    options?: EfficiencyCalculateOptions & FarmingOptimizerStarSignOptions,
): Map<string, EfficiencyPathInfo<LandRankResourceType>> {
    const domain = new LandRankEfficiencyDomain(farming, options);
    const engine = new EfficiencyEngine<LandRankEfficiencyDomain, LandRankResourceType>();
    const calculators: EfficiencyCalculator<LandRankEfficiencyDomain, LandRankResourceType>[] = [
        new LandRankEvolutionCalculator(),
        new LandRankCropValueCalculator(),
        new LandRankExpCalculator(),
        new LandRankOgCalculator(),
        new LandRankFarmingExpCalculator(),
    ];

    const results = new Map<string, EfficiencyPathInfo<LandRankResourceType>>();
    for (const calculator of calculators) {
        results.set(
            calculator.name,
            engine.calculateEfficiency(domain, calculator, maxUpgrades, undefined, options),
        );
    }
    return results;
}
