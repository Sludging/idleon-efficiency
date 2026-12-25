import { CheapestPathCalculator } from "../../../../lib/efficiencyEngine/calculators";
import {
    EfficiencyEngine,
    type EfficiencyCalculateOptions,
    type EfficiencyCalculator,
    type EfficiencyDomain,
    type EfficiencyPathInfo,
    type EfficiencyUpgrade,
} from "../../../../lib/efficiencyEngine/efficiencyEngine";
import { Domain, RawData } from "../../base/domain";
import { defineStep } from "../../base/pipeline";
import type { ImageData } from "../../imageData";

/** Read-only early Armory outputs published before Master Classes and Tome run. */
export interface RoyalArmoryEarlyOutput {
    readonly bargainBonus: number;
    readonly selectedOutpostBonusIndex: number;
    readonly compoundingOutpostingBonus: number;
    readonly totalRoyalStatueLevels: number;
    readonly builtOutpostCount: number;
    readonly totalResourceGrade: number;
    readonly allTalentCapBonus: number;
    readonly mineheadCurrencyOutpostMultiplier: number;
    readonly statues: readonly RoyalStatue[];
}

declare module "../../pipeline/capabilities" {
    interface DomainRegistry {
        royalArmory: RoyalArmory;
    }
    interface CapabilityMap {
        "royalArmory.early": RoyalArmoryEarlyOutput;
        "royalArmory.final": RoyalArmory;
    }
}
import { initRoyalArmoryUpgradeRepo } from "../../data/RoyalArmoryUpgradeRepo";
import { initOrbletMarketBonusRepo } from "../../data/OrbletMarketBonusRepo";
import { initRoyalResourceRepo } from "../../data/RoyalResourceRepo";
import { initRoyalStatueRepo } from "../../data/RoyalStatueRepo";
import { MapInfo } from "../../maps";
import type { Item } from "../../items";
import type { Player } from "../../player";
import { ClassIndex, Talent } from "../../talents";
import type { BigFish } from "../../world-7/bigFish";
import type { JellyOperatorCoreOutput } from "../../world-7/jellyOperator";
import type { Spelunking } from "../../world-7/spelunking";
import { lavaLog } from "../../../utility";
import type { Alchemy } from "../../world-2/alchemy/alchemy";
import { getCompanionActiveBonus, type Companion } from "../../companions";
import type { Storage } from "../../storage";
import type { MasterClasses } from "../../masterClasses";
import type { SushiStation } from "../../world-7/sushi";
import type { ZenithMarket } from "../../world-7/zenithShop";
import { RoyalArmoryUpgrade } from "./upgrades";
import { RoyalArmoryOrbletMarketBonus } from "./orblets";
import { RoyalStatue } from "./statues";
import { RoyalResource, RoyalResourceNode, RoyalResourceNodes, royalArmoryAsNumber } from "./resourceNodes";
import { RoyalUnits, RoyalUnitRole } from "./units";
import { OUTPOST_RANKS, Outpost, OutpostKind, OutpostRank, RankExperienceBonuses, RoyalMapSource, ResourceCollectionBonuses, RoyalGuardianContribution } from "./outposts";

const OUTPOST_RESOURCE_RATE_UPGRADE_IDS = [1, 18, 19, 43, 50, 51, 52, 53, 70, 73] as const;
const OUTPOST_RANK_EXP_UPGRADE_IDS = [17, 20, 22, 24, 25, 26, 43, 72, 77] as const;
const ROYAL_CASTLE_DAMAGE_UPGRADE_IDS = [35, 36] as const;

/** Adapts displayed Royal Armory upgrades to EfficiencyDomain without altering the full 83-upgrade catalog. */
export class RoyalArmoryEfficiencyAdapter implements EfficiencyDomain<number> {
    readonly upgrades: RoyalArmoryUpgrade[];
    private readonly initialLevelsById: ReadonlyMap<number, number>;
    private readonly initialResources: Readonly<Record<number, number>>;
    private readonly hiddenUpgradeLevelOffset: number;

    constructor(readonly armory: RoyalArmory) {
        const displayed: RoyalArmoryUpgrade[] = [];
        let hiddenLevels = 0;

        for (const upgrade of armory.upgrades) {
            if (upgrade.displayIndex !== undefined && upgrade.getPurchaseResourceType() !== undefined) {
                displayed.push(upgrade);
            } else {
                hiddenLevels += upgrade.level;
            }
        }

        displayed.sort((left, right) => left.displayIndex! - right.displayIndex!);
        this.upgrades = displayed;
        this.hiddenUpgradeLevelOffset = hiddenLevels;
        this.initialLevelsById = new Map(displayed.map(upgrade => [upgrade.index, upgrade.level]));

        const resources: Record<number, number> = {};
        for (const [resourceType, resource] of armory.resources.entries()) {
            resources[resourceType] = resource.quantity;
        }
        this.initialResources = resources;
    }

    getResourceCount(resourceType: number): number {
        return this.armory.getResource(resourceType)?.quantity ?? 0;
    }

    getResourceImageData(resourceType: number): ImageData {
        return this.armory.getResourceImageData(resourceType);
    }

    canAffordUpgrade(upgrade: EfficiencyUpgrade<number>, cost?: number): boolean {
        const resourceType = upgrade.getCostType();
        const upgradeCost = cost ?? upgrade.getCost(this.upgrades);
        return this.getResourceCount(resourceType) >= upgradeCost;
    }

    copyUpgrade(upgrade: EfficiencyUpgrade<number>): EfficiencyUpgrade<number> {
        return upgrade.copyUpgrade();
    }

    recalculateUpgrades(upgrades: EfficiencyUpgrade<number>[]): void {
        const royalUpgrades = upgrades as RoyalArmoryUpgrade[];
        let totalUpgradeLevels = this.hiddenUpgradeLevelOffset;
        for (const upgrade of royalUpgrades) {
            totalUpgradeLevels += upgrade.level;
        }

        let unlockedUpgradeCount = 0;
        for (const upgrade of royalUpgrades) {
            if (
                upgrade.displayIndex !== undefined
                && upgrade.data.requiredUpgrades !== undefined
                && totalUpgradeLevels >= upgrade.data.requiredUpgrades
            ) {
                unlockedUpgradeCount++;
            }
        }

        for (const upgrade of royalUpgrades) {
            upgrade.updateUnlock(unlockedUpgradeCount);
        }
    }

    getResources(): Record<number, number> {
        return { ...this.initialResources };
    }

    getResourceTypes(): Record<string, number> {
        const types: Record<string, number> = {};
        for (const upgrade of this.upgrades) {
            const resourceType = upgrade.getCostType();
            types[`Material ${resourceType}`] = resourceType;
        }
        return types;
    }

    getResourceGeneralName(): string {
        return "Royal Material";
    }

    getAdditionalCostArgs(): any[] {
        return [];
    }

    /**
     * Builds resource weights automatically from active Outpost hourly production.
     * Unmined resources with positive stockpile use a 24-hour equivalent rate so spending
     * an irreplaceable stockpile is weighed conservatively against active production while
     * `canAffordSimulatedStep` blocks any step that exceeds remaining stockpile.
     */
    getAutomaticResourceWeights(): Record<number, number> {
        const STOCKPILE_EQUIVALENT_HOURS = 24;
        const weights: Record<number, number> = {};

        for (const upgrade of this.upgrades) {
            const resourceType = upgrade.getCostType();
            if (resourceType in weights) {
                continue;
            }

            const productionRate = this.armory.totalResourceProduction.get(resourceType) ?? 0;
            if (productionRate > 0) {
                weights[resourceType] = productionRate;
                continue;
            }

            const stockpile = this.getResourceCount(resourceType);
            weights[resourceType] = stockpile > 0 ? stockpile / STOCKPILE_EQUIVALENT_HOURS : 0;
        }

        return weights;
    }

    /** Checks whether a simulated step using an unmined resource can still be paid from remaining stockpile. */
    canAffordSimulatedStep(simulatedUpgrades: readonly RoyalArmoryUpgrade[], upgradeId: number): boolean {
        const target = simulatedUpgrades.find(upgrade => upgrade.index === upgradeId);
        if (!target) {
            return false;
        }

        const resourceType = target.getCostType();
        if ((this.armory.totalResourceProduction.get(resourceType) ?? 0) > 0) {
            return true;
        }

        let spent = 0;
        for (const upgrade of simulatedUpgrades) {
            if (upgrade.getCostType() !== resourceType) {
                continue;
            }
            const initialLevel = this.initialLevelsById.get(upgrade.index) ?? upgrade.level;
            for (let level = initialLevel; level < upgrade.level; level++) {
                spent += upgrade.getCost(level);
            }
        }

        const remainingStockpile = (this.initialResources[resourceType] ?? 0) - spent;
        return remainingStockpile >= target.getCost(target.level);
    }
}

class RoyalArmoryUnlockPathCalculator extends CheapestPathCalculator<RoyalArmoryEfficiencyAdapter, number> {
    name = "Unlock Path";

    calculateValueWithUpgrade(
        domain: RoyalArmoryEfficiencyAdapter,
        simulatedUpgrades: EfficiencyUpgrade<number>[],
        upgradeId: number,
        simulatedResources: Record<number, number>,
    ): number {
        const royalUpgrades = simulatedUpgrades as RoyalArmoryUpgrade[];
        if (!domain.canAffordSimulatedStep(royalUpgrades, upgradeId)) {
            return Number.NEGATIVE_INFINITY;
        }
        return super.calculateValueWithUpgrade(domain, simulatedUpgrades, upgradeId, simulatedResources);
    }
}

class RoyalArmoryMetricCalculator implements EfficiencyCalculator<RoyalArmoryEfficiencyAdapter, number> {
    constructor(
        public readonly name: string,
        private readonly relevantUpgradeIds: readonly number[],
        private readonly evaluate: (
            armory: RoyalArmory,
            simulatedUpgrades: readonly RoyalArmoryUpgrade[],
            simulatedResources?: Readonly<Record<number, number>>,
        ) => number,
    ) { }

    getRelevantUpgradeIds(_domain: RoyalArmoryEfficiencyAdapter): number[] {
        return [...this.relevantUpgradeIds];
    }

    calculateCurrentValue(domain: RoyalArmoryEfficiencyAdapter): number {
        return this.evaluate(domain.armory, domain.upgrades, domain.getResources());
    }

    calculateValueWithUpgrade(
        domain: RoyalArmoryEfficiencyAdapter,
        simulatedUpgrades: EfficiencyUpgrade<number>[],
        upgradeId: number,
        simulatedResources: Record<number, number>,
    ): number {
        const royalUpgrades = simulatedUpgrades as RoyalArmoryUpgrade[];
        if (!domain.canAffordSimulatedStep(royalUpgrades, upgradeId)) {
            return Number.NEGATIVE_INFINITY;
        }

        const target = royalUpgrades.find(upgrade => upgrade.index === upgradeId);
        if (!target) {
            return this.evaluate(domain.armory, royalUpgrades, simulatedResources);
        }

        const originalLevel = target.level;
        target.level = originalLevel + 1;
        try {
            return this.evaluate(domain.armory, royalUpgrades, simulatedResources);
        } finally {
            target.level = originalLevel;
        }
    }
}

export type RoyalOutpostWorldUnlock = Readonly<{
    unlocked: boolean;
    upgrade: RoyalArmoryUpgrade | undefined;
}>;

const emptyCollectionBonuses: ResourceCollectionBonuses = {
    orbletCollectionBonus: 0, sushiCollectionBonus: 0, zenithCollectionBonus: 0,
    purificationBonus: 0, supportCollectionBonus: 0, resourceGradeBonus: 0,
    outpostUpgradeBonus: 0, purifiedOutpostBonus: 0, guardianLevelBonus: 0,
    stockpileBonus: 0, armoryCollectionBonus: 0, commandRankBonus: 0,
    totalResourceGrade: 0, totalOutpostUpgradeLevels: 0, purifiedOutpostCount: 0,
    resourceQuantityLogTotal: 0, workerCollectionBonus: 0,
};

const emptyRankExperienceBonuses: RankExperienceBonuses = {
    orbletExperienceBonus: 0, purityExperienceBonus: 0, selectedRankExperienceBonus: 0,
    selectedRank: OutpostRank.Trading,
    rankEffects: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 },
    purifiedRanks: { 0: false, 1: false, 2: false, 3: false, 4: false },
    intelRankBonus: 0, supportExperienceBonus: 0, jellyExperienceBonus: 0,
    militiaExperienceEnabled: false,
};

// Each character keeps their talent allocations and presets. Use this Guardian's shared talent modifiers.
export const getRoyalGuardianContribution = (player: Player, alchemy: Readonly<Alchemy>, players: readonly Player[]): RoyalGuardianContribution => ({
    playerID: player.playerID,
    level: player.level,
    w14Bonus: alchemy.getBubbleBonusForKey("W14", player),
    collectionTalentBonus: Talent.getAccountTalentBonus(players, 225, player.finalTalentInputs),
    guardianTalentBonus: Talent.getAccountTalentBonus(players, 226, player.finalTalentInputs),
    collectionTalentMultiplier: Talent.getAccountTalentBonus(players, 230, player.finalTalentInputs),
});

export class RoyalArmory extends Domain {
    upgrades: RoyalArmoryUpgrade[] = [];
    orbletMarketBonuses: RoyalArmoryOrbletMarketBonus[] = [];
    readonly units = new RoyalUnits();
    readonly resourceNodes = RoyalResourceNodes.fromBase(initRoyalResourceRepo());
    mapStates = new Map<number, RoyalMapSource>();
    resources = new Map<number, RoyalResource>();
    statues: RoyalStatue[] = [];
    additionalRoyalStatueLevels: number[] = [];
    totalResourceGrade = 0;
    totalOutpostUpgradeLevels = 0;
    purifiedOutpostCount = 0;
    resourceQuantityLogTotal = 0;
    builtOutpostCount = 0;
    resourceCollectionBonuses = emptyCollectionBonuses;
    rankExperienceBonuses = emptyRankExperienceBonuses;
    readonly productionBonuses = { savageCollectionMultiplier: 0 };
    readonly totalResourceProduction = new Map<number, number>();
    private selectedExperienceRank = OutpostRank.Trading;
    selectedRoyalGuardian: RoyalGuardianContribution | undefined;
    // The saved Outpost category weights cost reduction for the first three Master Classes.
    private selectedOutpostBonusIndex = 0;
    private totalUpgradeLevels = 0;
    private unlockedUpgradeCount = 0;
    private orbletsOwned = 0;
    private extraClearKills = 1;
    private companionParchmentBonus = 0;
    private jellyParchmentBonus = 0;
    private supportJellyBonus = 0;
    private readonly tradingProgressMapIds = new Set<number>();

    getRawKeys(): RawData[] {
        return [
            { key: "RoyalG", perPlayer: false, default: [] },
            { key: "RoyalMaps", perPlayer: false, default: [] },
        ];
    }

    private resetResources(): void {
        this.resources = new Map();
        for (const upgrade of this.upgrades) {
            const resourceType = upgrade.getPurchaseResourceType();
            if (resourceType !== undefined && !this.resources.has(resourceType)) {
                this.resources.set(resourceType, new RoyalResource(resourceType, 0));
            }
        }
    }

    private resetCalculatedState(): void {
        this.totalResourceGrade = this.totalOutpostUpgradeLevels = this.purifiedOutpostCount = 0;
        this.resourceQuantityLogTotal = this.builtOutpostCount = 0;
        this.resourceCollectionBonuses = emptyCollectionBonuses;
        this.rankExperienceBonuses = emptyRankExperienceBonuses;
        this.productionBonuses.savageCollectionMultiplier = 0;
        this.totalResourceProduction.clear();
        this.selectedExperienceRank = OutpostRank.Trading;
        this.selectedRoyalGuardian = undefined;
        this.selectedOutpostBonusIndex = 0;
        this.totalUpgradeLevels = this.unlockedUpgradeCount = this.orbletsOwned = 0;
        this.extraClearKills = 1;
        this.companionParchmentBonus = this.jellyParchmentBonus = 0;
        this.supportJellyBonus = 0;
        this.tradingProgressMapIds.clear();
    }

    private appendMissingEligibleMapSources(): void {
        // Static map metadata keeps the eligible catalogue available without saved RoyalMaps rows.
        for (let mapId = 0; mapId < MapInfo.length; mapId++) {
            if (this.mapStates.has(mapId) || !RoyalMapSource.isOutpostEligible(mapId)) continue;

            const map = new RoyalMapSource(mapId);
            map.updateRanks();
            this.mapStates.set(mapId, map);
        }
    }

    init(allItems: Item[], _charCount: number) {
        this.resetCalculatedState();
        this.mapStates = new Map();
        this.appendMissingEligibleMapSources();
        this.units.reset();
        this.resourceNodes.parse([]);
        this.additionalRoyalStatueLevels = [];
        const statueDefinitions = initRoyalStatueRepo();
        const statueMaterials = new Map<string, Item>();
        for (const definition of statueDefinitions) {
            for (const name of [definition.data.unlockItem, definition.data.upgradeItem]) {
                if (!statueMaterials.has(name)) {
                    statueMaterials.set(name, allItems.find(item => item.internalName === name)!);
                }
            }
        }
        this.statues = RoyalStatue.fromBase(statueDefinitions, statueMaterials);
        this.upgrades = RoyalArmoryUpgrade.fromBase(initRoyalArmoryUpgradeRepo());
        this.resetResources();
        this.orbletMarketBonuses = RoyalArmoryOrbletMarketBonus.fromBase(initOrbletMarketBonusRepo());
        return this;
    }

    parse(data: Map<string, unknown>): void {
        const armory = data.get(this.getDataKey()) as RoyalArmory;
        const royalG = data.get("RoyalG") as readonly (readonly unknown[])[];
        const royalMaps = data.get("RoyalMaps") as readonly (readonly unknown[] | null | undefined)[];
        armory.resetCalculatedState();
        const statueLevels = royalG[0] ?? [];
        armory.statues.forEach(statue => statue.parse(statueLevels[statue.index]));
        // Retain extra saved levels without inventing catalog definitions for them.
        armory.additionalRoyalStatueLevels = statueLevels.slice(armory.statues.length).map(level => Number(level) || 0);
        armory.mapStates = new Map();
        royalMaps.forEach((row, mapId) => {
            if (row === undefined || row === null) return;
            const map = row.length < 3 ? new RoyalMapSource(mapId) : new Outpost(mapId);
            map.parse(row);
            if (row.length > 3) {
                armory.tradingProgressMapIds.add(mapId);
            }
            armory.mapStates.set(mapId, map);
        });
        armory.appendMissingEligibleMapSources();
        armory.units.parse(royalG);
        armory.selectedExperienceRank = royalArmoryAsNumber(royalG[3]?.[7]);
        armory.selectedOutpostBonusIndex = Number(royalG[3]?.[2] ?? 0);
        armory.resetResources();
        royalG[1]?.forEach((quantity, resourceType) => {
            const resource = armory.resources.get(resourceType) ?? new RoyalResource(resourceType, 0);
            resource.parse(quantity);
            armory.resources.set(resourceType, resource);
        });
        armory.resourceNodes.parse(royalG[5] ?? [], royalG[4] ?? []);
        armory.upgrades.forEach(upgrade => upgrade.parse(royalG[2]?.[upgrade.index]));
        armory.orbletMarketBonuses.forEach(bonus => bonus.parse((royalG[23]?.[bonus.index] ?? 0) as number));
    }

    updateMapPurificationStates(): void {
        for (const map of this.mapStates.values()) map.updatePurification();
    }

    updateOutpostExperienceRanks(): void {
        for (const map of this.mapStates.values()) map.updateRanks();
    }

    updateOutpostUnits(): void {
        for (const map of this.mapStates.values()) {
            map.units.prepare(map.getRankProgress(OutpostRank.Command).level, map.isOutpost() ? map.glorificationLevel : 0);
        }
        for (const unit of this.units.roster) this.mapStates.get(unit.stationedMapId)?.units.addMovableUnit(unit.role);
    }

    getSelectedOutpostBonusIndex(): number { return this.selectedOutpostBonusIndex; }

    getMineheadCurrencyOutpostMultiplier(): number {
        if (this.selectedOutpostBonusIndex !== 3) return 1;
        const outpostCount = Math.max(1, this.builtOutpostCount - 6);
        return 1 + 4 * outpostCount / (40 + outpostCount);
    }

    getResearchExpOutpostReward(): {
        multiplier: number; available: boolean; selected: boolean; builtOutpostCount: number; selectorName: string;
    } {
        const selector = this.upgrades.find(upgrade => upgrade.index === 79)!;
        return {
            multiplier: this.getResearchExpOutpostPreviewMultiplier(),
            available: selector.isUnlocked(),
            selected: this.selectedOutpostBonusIndex === 1,
            builtOutpostCount: this.builtOutpostCount,
            selectorName: selector.data.name,
        };
    }

    private getResearchExpOutpostPreviewMultiplier(): number {
        const additionalOutposts = Math.max(1, this.builtOutpostCount - 6);
        return 1 + (additionalOutposts / (40 + additionalOutposts)) * 2;
    }

    getResearchExpOutpostMultiplier(): number {
        if (this.selectedOutpostBonusIndex !== 1) return 1;

        return this.getResearchExpOutpostPreviewMultiplier();
    }

    getSpelunkingRechargeOutpostMultiplier(): number {
        if (this.selectedOutpostBonusIndex !== 2) return 1;

        // The selected recharge Outpost uses the built-count scale without Research's doubled effect.
        const additionalOutposts = Math.max(1, this.builtOutpostCount - 6);
        return 1 + additionalOutposts / (40 + additionalOutposts);
    }
    getTotalUpgradeLevels(): number { return this.totalUpgradeLevels; }
    getUnlockedUpgradeCount(): number { return this.unlockedUpgradeCount; }

    updateUpgradeUnlocks(): void {
        this.totalUpgradeLevels = 0;
        // Hidden catalog upgrades also count toward account progression.
        for (const upgrade of this.upgrades) this.totalUpgradeLevels += upgrade.level;
        this.unlockedUpgradeCount = 0;
        // Display requirements form the capped unlock ladder, not catalog IDs.
        for (const upgrade of this.upgrades) {
            if (upgrade.displayIndex !== undefined && upgrade.data.requiredUpgrades !== undefined
                && this.totalUpgradeLevels >= upgrade.data.requiredUpgrades) this.unlockedUpgradeCount++;
        }
        for (const upgrade of this.upgrades) upgrade.updateUnlock(this.unlockedUpgradeCount);
    }

    getUpgradeByIndex(catalogIndex: number): RoyalArmoryUpgrade | undefined {
        return this.upgrades.find(upgrade => upgrade.index === catalogIndex);
    }

    getResource(type: number): RoyalResource | undefined { return this.resources.get(type); }

    getResourceImageData(type: number): ImageData {
        return this.resources.get(type)?.getImageData()
            ?? { location: `RGres${type}`, width: 28, height: 28 };
    }

    getNextLockedUpgrade(): RoyalArmoryUpgrade | null {
        return this.upgrades
            .filter(upgrade =>
                upgrade.displayIndex !== undefined
                && !upgrade.isUnlocked()
                && upgrade.data.requiredUpgrades !== undefined
            )
            .sort((left, right) => (left.data.requiredUpgrades ?? 0) - (right.data.requiredUpgrades ?? 0))[0] ?? null;
    }

    getTotalOutpostProduction(): number {
        let total = 0;
        for (const production of this.totalResourceProduction.values()) {
            total += production;
        }
        return total;
    }

    getTotalOutpostRankExpPerHour(): number {
        let total = 0;
        for (const map of this.mapStates.values()) {
            for (const rank of OUTPOST_RANKS) {
                total += map.getRankProgress(rank).experiencePerHour;
            }
        }
        return total;
    }

    /** Counts unlocked, non-maxed upgrades whose purchase material has no active production and cannot be paid from stockpile. */
    getSkippedUnminedUpgradeCount(): number {
        let skipped = 0;
        for (const upgrade of this.upgrades) {
            if (upgrade.displayIndex === undefined || !upgrade.isUnlocked() || upgrade.isMaxLevel()) {
                continue;
            }
            const resourceType = upgrade.getPurchaseResourceType();
            if (resourceType === undefined) {
                continue;
            }
            if ((this.totalResourceProduction.get(resourceType) ?? 0) > 0) {
                continue;
            }
            if ((this.getResource(resourceType)?.quantity ?? 0) < upgrade.getCost()) {
                skipped++;
            }
        }
        return skipped;
    }

    private getSimulatedUpgradeBonus(simulatedUpgrades: readonly RoyalArmoryUpgrade[], index: number): number {
        const direct = simulatedUpgrades[index];
        if (direct && direct.index === index) {
            return direct.getBonus();
        }
        const matched = simulatedUpgrades.find(upgrade => upgrade.index === index);
        if (matched) {
            return matched.getBonus();
        }
        return this.getUpgradeBonus(index);
    }

    /** Evaluates total hourly Outpost production across active Resource Depot links without mutating armory or map state. */
    calculateTotalOutpostProductionWithUpgrades(
        simulatedUpgrades: readonly RoyalArmoryUpgrade[],
        simulatedResources?: Readonly<Record<number, number>>,
    ): number {
        if (!this.selectedRoyalGuardian) {
            return 0;
        }

        let resourceQuantityLogTotal = this.resourceQuantityLogTotal;
        if (simulatedResources !== undefined) {
            resourceQuantityLogTotal = 0;
            for (let index = 0; index < 8; index++) {
                resourceQuantityLogTotal += lavaLog(simulatedResources[10 * index] ?? 0);
            }
        }

        const bonuses: ResourceCollectionBonuses = {
            ...this.resourceCollectionBonuses,
            purificationBonus: 200 + this.getSimulatedUpgradeBonus(simulatedUpgrades, 1),
            supportCollectionBonus: 200 * (1 + this.getSimulatedUpgradeBonus(simulatedUpgrades, 43) / 100) + this.supportJellyBonus,
            resourceGradeBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 18),
            outpostUpgradeBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 50),
            purifiedOutpostBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 51),
            guardianLevelBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 52),
            stockpileBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 53),
            armoryCollectionBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 70),
            commandRankBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 73),
            resourceQuantityLogTotal,
            workerCollectionBonus: 50 + this.getSimulatedUpgradeBonus(simulatedUpgrades, 19),
        };

        const perMaterial = new Map<number, number>();
        for (const map of this.mapStates.values()) {
            if (!map.isOutpost() || !map.outpostEligible || map.kind !== OutpostKind.ResourceDepot) {
                continue;
            }
            const collectionRate = map.getResourceCollectionRate(bonuses, this.selectedRoyalGuardian);
            for (let slot = 0; slot < 2; slot++) {
                const connection = map.connections[slot];
                if (connection?.kind !== "resource" || connection.resourceId < 0) {
                    continue;
                }
                const node = this.resourceNodes.getNode(connection.resourceId);
                if (!node || node.depleted || !(node.removedQuantity > -1)) {
                    continue;
                }
                const productionPerHour = collectionRate * (1 + 25 * node.grade / 100);
                if (productionPerHour === 0) {
                    continue;
                }
                const materialId = node.resourceType;
                perMaterial.set(materialId, (perMaterial.get(materialId) ?? 0) + productionPerHour);
            }
        }

        let total = 0;
        for (const production of perMaterial.values()) {
            total += production;
        }
        return total;
    }

    private computeRankExperienceMultiplier(
        map: RoyalMapSource,
        rank: OutpostRank,
        bonuses: RankExperienceBonuses,
    ): number {
        let educationMultiplier = 1;
        if (map.isOutpost() && this.tradingProgressMapIds.has(map.mapId)) {
            educationMultiplier += 10 * map.greaterEducationLevel / 100;
            if (map.glorified) {
                educationMultiplier *= 2;
            }
        }

        let baseMultiplier = 1 + bonuses.orbletExperienceBonus / 100;
        if (rank === OutpostRank.Purity) {
            baseMultiplier *= 1 + bonuses.purityExperienceBonus / 100;
        }
        if (bonuses.selectedRankExperienceBonus >= 1 && rank === bonuses.selectedRank) {
            baseMultiplier *= 1 + bonuses.selectedRankExperienceBonus / 100;
        }

        return (1 + bonuses.rankEffects[rank] / 100) * baseMultiplier *
            educationMultiplier *
            (1 + 200 * Number(map.purified) / 100) *
            (1 + map.getRankProgress(OutpostRank.Intel).level * bonuses.intelRankBonus / 100) *
            (1 + bonuses.supportExperienceBonus * map.totalSupports / 100) *
            (1 + bonuses.jellyExperienceBonus / 100);
    }

    /** Evaluates total hourly Rank EXP across all outposts and movable units without mutating map state. */
    calculateTotalRankExpPerHourWithUpgrades(simulatedUpgrades: readonly RoyalArmoryUpgrade[]): number {
        const bonuses: RankExperienceBonuses = {
            ...this.rankExperienceBonuses,
            selectedRankExperienceBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 77),
            rankEffects: {
                [OutpostRank.Trading]: this.getSimulatedUpgradeBonus(simulatedUpgrades, 20),
                [OutpostRank.Intel]: this.getSimulatedUpgradeBonus(simulatedUpgrades, 22),
                [OutpostRank.Command]: this.getSimulatedUpgradeBonus(simulatedUpgrades, 24),
                [OutpostRank.Military]: this.getSimulatedUpgradeBonus(simulatedUpgrades, 25),
                [OutpostRank.Purity]: this.getSimulatedUpgradeBonus(simulatedUpgrades, 26),
            },
            intelRankBonus: this.getSimulatedUpgradeBonus(simulatedUpgrades, 72),
            supportExperienceBonus: 200 * (1 + this.getSimulatedUpgradeBonus(simulatedUpgrades, 43) / 100) + this.supportJellyBonus,
            militiaExperienceEnabled: this.getSimulatedUpgradeBonus(simulatedUpgrades, 17) >= 1,
        };

        const rankExperienceByMap = new Map<number, Record<OutpostRank, number>>();
        for (const map of this.mapStates.values()) {
            const perRank: Record<OutpostRank, number> = {
                [OutpostRank.Trading]: 0,
                [OutpostRank.Intel]: 0,
                [OutpostRank.Command]: 0,
                [OutpostRank.Military]: 0,
                [OutpostRank.Purity]: 0,
            };
            if (map.outpostEligible && map.isOutpost()) {
                perRank[OutpostRank.Trading] = this.computeRankExperienceMultiplier(map, OutpostRank.Trading, bonuses)
                    * map.units.getTotalCount(RoyalUnitRole.Trader);
                perRank[OutpostRank.Intel] = this.computeRankExperienceMultiplier(map, OutpostRank.Intel, bonuses)
                    * map.units.getTotalCount(RoyalUnitRole.Surveyor);
            }
            rankExperienceByMap.set(map.mapId, perRank);
        }

        for (const unit of this.units.roster) {
            const map = this.mapStates.get(unit.stationedMapId);
            if (!map) {
                continue;
            }
            const perRank = rankExperienceByMap.get(map.mapId)!;
            if (unit.role >= RoyalUnitRole.Commander) {
                const rank = (unit.role - 3) as OutpostRank;
                perRank[rank] += this.computeRankExperienceMultiplier(map, rank, bonuses);
            } else if (bonuses.militiaExperienceEnabled && map.isOutpost()) {
                let selectedRank = OutpostRank.Trading;
                let highestLevel = -1;
                for (const rank of OUTPOST_RANKS) {
                    const level = map.getRankProgress(rank).level;
                    if (level > highestLevel) {
                        highestLevel = level;
                        selectedRank = rank;
                    }
                }
                perRank[selectedRank] += this.computeRankExperienceMultiplier(map, OutpostRank.Military, bonuses) / 2;
            }
        }

        let total = 0;
        for (const map of this.mapStates.values()) {
            const perRank = rankExperienceByMap.get(map.mapId)!;
            for (const rank of OUTPOST_RANKS) {
                total += perRank[rank];
            }
        }
        return total;
    }

    /** Evaluates Royal Castle maximum damage against simulated upgrades without mutating armory state. */
    calculateRoyalCastleMaxDamageWithUpgrades(simulatedUpgrades: readonly RoyalArmoryUpgrade[]): number {
        return (10 + this.getSimulatedUpgradeBonus(simulatedUpgrades, 35))
            * (1 + this.getSimulatedUpgradeBonus(simulatedUpgrades, 36) / 100);
    }

    /** Computes all Royal Armory optimization paths using automatic live Outpost hourly production weights. */
    computeEfficiencyResults(
        maxUpgrades: number = 100,
        options?: EfficiencyCalculateOptions,
    ): Map<string, EfficiencyPathInfo<number>> {
        const adapter = new RoyalArmoryEfficiencyAdapter(this);
        const engine = new EfficiencyEngine<RoyalArmoryEfficiencyAdapter, number>();
        const resourceWeights = adapter.getAutomaticResourceWeights();
        const results = new Map<string, EfficiencyPathInfo<number>>();

        const nextLocked = this.getNextLockedUpgrade();
        const unlockMaxUpgrades = nextLocked?.data.requiredUpgrades !== undefined
            ? Math.max(0, nextLocked.data.requiredUpgrades - this.totalUpgradeLevels)
            : 0;
        const unlockCalculator = new RoyalArmoryUnlockPathCalculator();
        results.set(
            "Unlock Path",
            engine.calculateEfficiency(adapter, unlockCalculator, unlockMaxUpgrades, resourceWeights, options),
        );

        const resourceRateCalculator = new RoyalArmoryMetricCalculator(
            "Outpost Resource Rate",
            OUTPOST_RESOURCE_RATE_UPGRADE_IDS,
            (armory, simulatedUpgrades, simulatedResources) =>
                armory.calculateTotalOutpostProductionWithUpgrades(simulatedUpgrades, simulatedResources),
        );
        results.set(
            "Outpost Resource Rate",
            this.selectedRoyalGuardian === undefined
                ? { goal: "Outpost Resource Rate", pathUpgrades: [], totalValue: 0, resourceCosts: {} }
                : engine.calculateEfficiency(adapter, resourceRateCalculator, maxUpgrades, resourceWeights, options),
        );

        const rankExpCalculator = new RoyalArmoryMetricCalculator(
            "Outpost Rank EXP / Hour",
            OUTPOST_RANK_EXP_UPGRADE_IDS,
            (armory, simulatedUpgrades) => armory.calculateTotalRankExpPerHourWithUpgrades(simulatedUpgrades),
        );
        results.set(
            "Outpost Rank EXP / Hour",
            engine.calculateEfficiency(adapter, rankExpCalculator, maxUpgrades, resourceWeights, options),
        );

        const castleDamageCalculator = new RoyalArmoryMetricCalculator(
            "Royal Castle Max Damage",
            ROYAL_CASTLE_DAMAGE_UPGRADE_IDS,
            (armory, simulatedUpgrades) => armory.calculateRoyalCastleMaxDamageWithUpgrades(simulatedUpgrades),
        );
        results.set(
            "Royal Castle Max Damage",
            engine.calculateEfficiency(adapter, castleDamageCalculator, maxUpgrades, resourceWeights, options),
        );

        return results;
    }

    canPurchaseUpgrade(upgrade: RoyalArmoryUpgrade): boolean {
        const resourceType = upgrade.getPurchaseResourceType();
        return resourceType !== undefined && upgrade.isUnlocked() && !upgrade.isMaxLevel()
            && (this.getResource(resourceType)?.quantity ?? 0) >= upgrade.getCost();
    }

    getUpgradeBonus(index: number): number {
        return this.upgrades.find(upgrade => upgrade.index === index)?.getBonus() ?? 0;
    }

    getUnlockedOutpostWorldCount(): number {
        // RoyalG / MapWorldsUnlocked: preserve the game's nested addition order.
        return Math.round(1 + (this.getUpgradeBonus(2) +
            (this.getUpgradeBonus(3) +
                (this.getUpgradeBonus(4) +
                    (this.getUpgradeBonus(5) +
                        (this.getUpgradeBonus(6) + (this.getUpgradeBonus(7) + this.getUpgradeBonus(8))))))));
    }

    getOutpostWorldUnlock(worldIndex: number): RoyalOutpostWorldUnlock {
        return {
            unlocked: worldIndex < this.getUnlockedOutpostWorldCount(),
            upgrade: worldIndex === 0 ? undefined : this.getUpgradeByIndex(worldIndex + 1),
        };
    }

    getOrbletMarketBonus(index: number): number {
        return this.orbletMarketBonuses.find(bonus => bonus.index === index)!.getBonus();
    }

    getOrbletsOwned(): number { return this.orbletsOwned; }
    updateOrbletsOwned(orbletsOwned: number): void { this.orbletsOwned = orbletsOwned; }

    updateParchmentDropInputs(companionBonus: number, jellyBonus: number): void {
        this.companionParchmentBonus = companionBonus;
        this.jellyParchmentBonus = jellyBonus;
    }

    getParchmentDropChance(): number {
        // The game keeps the base probability before the parchment upgrade.
        if (this.getUpgradeBonus(37) < 1) return 0.001;

        return 0.001 * (1 + (this.getUpgradeBonus(38) +
            (this.getOrbletMarketBonus(9) + (this.companionParchmentBonus + this.jellyParchmentBonus))) / 100);
    }

    getRoyalCastleMaximumDamage(): number {
        return (10 + this.getUpgradeBonus(35)) * (1 + this.getUpgradeBonus(36) / 100);
    }

    updateExtraClearKills(players: readonly Player[], bigFish: Readonly<BigFish>, jellyOperator: Readonly<JellyOperatorCoreOutput>): void {
        const maxTalent231 = players.reduce((maximum, player) => Math.max(maximum, player.getTalentBonus(231)), 0);
        this.extraClearKills =
            Math.max(1, maxTalent231) *
            (1 + (this.getOrbletMarketBonus(3) + bigFish.getBonusFromIndex(6)) / 100) *
            (1 + jellyOperator.obstructions.find(obstruction => obstruction.index === 2)!.getBonus() / 100);
    }

    getExtraClearKills(): number { return this.extraClearKills; }

    getTotalRoyalStatueLevels(): number {
        const catalogTotal = this.statues.reduce((total, statue) => total + Math.max(0, statue.level), 0);
        return this.additionalRoyalStatueLevels.reduce((total, level) => total + Math.max(0, level), catalogTotal);
    }

    updateStatueBonusInputs(): void {
        const reverenceBonus = this.getUpgradeByIndex(45)!.getBonus();
        for (const statue of this.statues) statue.updateBonusInput(reverenceBonus);
    }

    updateStatueMaterialInputs(storage: Readonly<Storage>): void {
        const parchmentOwned = storage.amountInStorage(this.statues[0].enchantmentMaterial.internalName);
        for (const statue of this.statues) {
            statue.updateMaterialInputs(storage.amountInStorage(statue.restorationMaterial.internalName), parchmentOwned);
        }
    }

    updateTotals(): void {
        this.resourceNodes.prepareTotalResourceGrade();
        this.totalResourceGrade = this.resourceNodes.totalResourceGrade;
        this.totalOutpostUpgradeLevels = this.purifiedOutpostCount = this.builtOutpostCount = 0;
        for (const map of this.mapStates.values()) {
            if (!map.isOutpost()) continue;
            this.totalOutpostUpgradeLevels += map.expandedBarracksLevel
                + (map.advancedLogisticsLevel + map.greaterEducationLevel);
            if (map.getRankProgress(OutpostRank.Purity).level >= 1) this.purifiedOutpostCount++;
            this.builtOutpostCount++;
        }
        this.resourceQuantityLogTotal = 0;
        for (let index = 0; index < 8; index++) this.resourceQuantityLogTotal += lavaLog(this.getResource(10 * index)?.quantity ?? 0);
    }

    updateOutpostResourceRateEarlyInputs(sushiCollectionBonus: number, zenithCollectionBonus: number, supportJellyBonus: number): void {
        this.supportJellyBonus = supportJellyBonus;
        for (const map of this.mapStates.values()) map.totalSupports = this.getTotalSupports(map.mapId);
        this.selectedRoyalGuardian = undefined;
        this.resourceCollectionBonuses = {
            orbletCollectionBonus: this.getOrbletMarketBonus(1), sushiCollectionBonus, zenithCollectionBonus,
            purificationBonus: 200 + this.getUpgradeBonus(1),
            supportCollectionBonus: 200 * (1 + this.getUpgradeBonus(43) / 100) + supportJellyBonus,
            resourceGradeBonus: this.getUpgradeBonus(18), outpostUpgradeBonus: this.getUpgradeBonus(50),
            purifiedOutpostBonus: this.getUpgradeBonus(51), guardianLevelBonus: this.getUpgradeBonus(52),
            stockpileBonus: this.getUpgradeBonus(53), armoryCollectionBonus: this.getUpgradeBonus(70),
            commandRankBonus: this.getUpgradeBonus(73), totalResourceGrade: this.totalResourceGrade,
            totalOutpostUpgradeLevels: this.totalOutpostUpgradeLevels, purifiedOutpostCount: this.purifiedOutpostCount,
            resourceQuantityLogTotal: this.resourceQuantityLogTotal, workerCollectionBonus: this.units.getRole(RoyalUnitRole.Worker).effect,
        };
    }

    updateOutpostResourceRateLateInputs(players: readonly Player[], companionCollectionBonus: number, arcadeCollectionBonus: number, alchemy: Readonly<Alchemy>): void {
        this.resourceCollectionBonuses = { ...this.resourceCollectionBonuses, guardianBonuses: {
            companionCollectionBonus, arcadeCollectionBonus,
        } };
        this.selectedRoyalGuardian = undefined;
        let bestRate = -Infinity;
        const comparisonMap = this.mapStates.values().next().value as RoyalMapSource | undefined;
        if (!comparisonMap) return;
        // Compare each Guardian's full contribution so the selected rate is attainable by one Guardian.
        for (const player of players) {
            if (player.classId !== ClassIndex.Royal_Guardian) continue;
            const contribution = getRoyalGuardianContribution(player, alchemy, players);
            const rate = comparisonMap.getResourceCollectionRate(this.resourceCollectionBonuses, contribution);
            if (rate > bestRate) {
                bestRate = rate;
                this.selectedRoyalGuardian = contribution;
            }
        }
    }

    getOutpostResourceRate(mapIndex: number): number {
        const map = this.mapStates.get(mapIndex | 0);
        return map && this.selectedRoyalGuardian
            ? map.getResourceCollectionRate(this.resourceCollectionBonuses, this.selectedRoyalGuardian) : 0;
    }

    updateOutpostRankExperience(spelunking: Readonly<Spelunking>, jellyExperienceBonus: number): void {
        const purityUpgrade = spelunking.upgrades.find(upgrade => upgrade.index === 65);
        this.rankExperienceBonuses = {
            orbletExperienceBonus: this.getOrbletMarketBonus(6),
            purityExperienceBonus: purityUpgrade?.unlocked ? spelunking.getUpgradeBonus(65) : 0,
            selectedRankExperienceBonus: this.getUpgradeBonus(77),
            selectedRank: this.selectedExperienceRank,
            rankEffects: {
                [OutpostRank.Trading]: this.units.getRole(RoyalUnitRole.Trader).effect,
                [OutpostRank.Intel]: this.units.getRole(RoyalUnitRole.Surveyor).effect,
                [OutpostRank.Command]: this.units.getRole(RoyalUnitRole.Commander).effect,
                [OutpostRank.Military]: this.units.getRole(RoyalUnitRole.Knight).effect,
                [OutpostRank.Purity]: this.units.getRole(RoyalUnitRole.Priest).effect,
            },
            // Retained for map 0..4 purification diagnostics; BarExpRate uses each outpost's own purified state.
            purifiedRanks: {
                [OutpostRank.Trading]: this.mapStates.get(OutpostRank.Trading)?.purified ?? false,
                [OutpostRank.Intel]: this.mapStates.get(OutpostRank.Intel)?.purified ?? false,
                [OutpostRank.Command]: this.mapStates.get(OutpostRank.Command)?.purified ?? false,
                [OutpostRank.Military]: this.mapStates.get(OutpostRank.Military)?.purified ?? false,
                [OutpostRank.Purity]: this.mapStates.get(OutpostRank.Purity)?.purified ?? false,
            },
            intelRankBonus: this.getUpgradeBonus(72),
            supportExperienceBonus: this.resourceCollectionBonuses.supportCollectionBonus,
            jellyExperienceBonus,
            militiaExperienceEnabled: this.getUpgradeBonus(17) >= 1,
        };
        for (const map of this.mapStates.values()) {
            map.updateRankExperienceMultipliers(this.rankExperienceBonuses);
            for (const rank of OUTPOST_RANKS) map.getRankProgress(rank).experiencePerHour = 0;
            if (map.outpostEligible && map.isOutpost()) {
                map.getRankProgress(OutpostRank.Trading).experiencePerHour =
                    map.getRankExperienceMultiplier(OutpostRank.Trading) * map.units.getTotalCount(RoyalUnitRole.Trader);
                map.getRankProgress(OutpostRank.Intel).experiencePerHour =
                    map.getRankExperienceMultiplier(OutpostRank.Intel) * map.units.getTotalCount(RoyalUnitRole.Surveyor);
            }
        }
        for (const unit of this.units.roster) {
            const map = this.mapStates.get(unit.stationedMapId);
            if (!map) continue;
            // Movable roles add XP per placement without the stationary outpost eligibility guard.
            if (unit.role >= RoyalUnitRole.Commander) {
                const rank = (unit.role - 3) as OutpostRank;
                map.getRankProgress(rank).experiencePerHour += map.getRankExperienceMultiplier(rank);
            } else if (this.rankExperienceBonuses.militiaExperienceEnabled && map.isOutpost()) {
                let selectedRank = OutpostRank.Trading;
                let highestLevel = -1;
                for (const rank of OUTPOST_RANKS) {
                    const level = map.getRankProgress(rank).level;
                    if (level > highestLevel) {
                        highestLevel = level;
                        selectedRank = rank;
                    }
                }
                map.getRankProgress(selectedRank).experiencePerHour += map.getRankExperienceMultiplier(OutpostRank.Military) / 2;
            }
        }
    }

    updateOutpostProduction(): void {
        this.totalResourceProduction.clear();
        for (const map of this.mapStates.values()) {
            if (!map.isOutpost()) continue;
            map.updateLinks(this.resourceNodes, this.mapStates, this.getOutpostResourceRate(map.mapId),
                this.productionBonuses.savageCollectionMultiplier);
            for (const details of map.linkDetails) {
                if (!(details.target instanceof RoyalResourceNode) || details.productionPerHour === 0) continue;
                const materialId = details.target.resourceType;
                this.totalResourceProduction.set(materialId,
                    (this.totalResourceProduction.get(materialId) ?? 0) + details.productionPerHour);
            }
        }
    }

    getTotalSupports(mapIndex: number): number {
        let supports = 0;
        const mapKey = String(mapIndex);
        for (const map of this.mapStates.values()) {
            if (!map.isOutpost()) continue;
            // Each link counts, including two slots supporting the same map.
            for (const connection of map.connections) {
                if (connection?.kind === "support" && String(connection.mapId) === mapKey) supports++;
            }
        }
        return supports;
    }

    updateOutpostUnusedPoints(jellyOperator: Readonly<JellyOperatorCoreOutput>): void {
        // Worlds 7 and 8 share Jelly 61; the Armory point upgrade remains world-specific.
        const jellyByWorld = [3, 15, 32, 43, 48, 52, 61, 61];
        const tradingUpgradeBonus = this.getUpgradeBonus(71);
        for (const map of this.mapStates.values()) {
            if (!map.isOutpost()) continue;
            const world = Math.floor(map.mapId / 50);
            const jellyBonus = jellyOperator.obstructions.find(obstruction => obstruction.index === jellyByWorld[Math.min(7, world)])!.getBonus();
            map.updateUnusedPoints(jellyBonus, this.getUpgradeBonus(9 + world), tradingUpgradeBonus);
        }
    }

    getEarlyOutput(): RoyalArmoryEarlyOutput {
        return {
            bargainBonus: this.getOrbletMarketBonus(7),
            selectedOutpostBonusIndex: this.getSelectedOutpostBonusIndex(),
            compoundingOutpostingBonus: this.getUpgradeBonus(79),
            totalRoyalStatueLevels: this.getTotalRoyalStatueLevels(),
            builtOutpostCount: this.builtOutpostCount,
            totalResourceGrade: this.totalResourceGrade,
            allTalentCapBonus: this.getUpgradeBonus(55),
            mineheadCurrencyOutpostMultiplier: this.getMineheadCurrencyOutpostMultiplier(),
            statues: this.statues,
        };
    }

    updateEarlyState(
        jellyOperator: Readonly<JellyOperatorCoreOutput>,
        sushi: Readonly<SushiStation>,
        zenithMarket: Readonly<ZenithMarket>,
        spelunking: Readonly<Spelunking>,
    ): RoyalArmoryEarlyOutput {
        this.updateUpgradeUnlocks();
        this.updateStatueBonusInputs();
        this.updateOutpostExperienceRanks();
        this.updateMapPurificationStates();
        this.updateOutpostUnits();
        this.orbletMarketBonuses.forEach(bonus => bonus.updateBonus());
        this.units.prepareEffects(index => this.getUpgradeBonus(index));
        const orbletRangeBonus = this.getOrbletMarketBonus(8);
        const guardRangeBonus = this.units.getRole(RoyalUnitRole.Guard).effect;
        const militaryRankRangeBonus = this.getUpgradeBonus(74);
        for (const map of this.mapStates.values()) {
            if (map.isOutpost()) map.updateConnectionRange(orbletRangeBonus, guardRangeBonus, militaryRankRangeBonus);
        }
        this.updateTotals();
        this.updateOutpostResourceRateEarlyInputs(
            sushi.getBonusFromIndex(60),
            zenithMarket.getBonusForId(10),
            jellyOperator.obstructions.find(obstruction => obstruction.index === 41)!.getBonus(),
        );
        this.updateOutpostRankExperience(
            spelunking,
            jellyOperator.obstructions.find(obstruction => obstruction.index === 1)!.getBonus(),
        );
        this.productionBonuses.savageCollectionMultiplier = 5 * (1 + this.getUpgradeBonus(69) / 100);
        this.updateOutpostProduction();

        return this.getEarlyOutput();
    }

    updateFinalState(
        players: readonly Player[],
        alchemy: Readonly<Alchemy>,
        arcadeCollectionBonus: number,
        storage: Readonly<Storage>,
        bigFish: Readonly<BigFish>,
        jellyOperator: Readonly<JellyOperatorCoreOutput>,
        companions: readonly Companion[],
        masterClasses: Readonly<MasterClasses>,
    ): void {
        this.updateOrbletsOwned(storage.amountInStorage("Orblet"));
        this.updateStatueMaterialInputs(storage);
        this.updateParchmentDropInputs(
            getCompanionActiveBonus(companions, 172),
            jellyOperator.obstructions.find(obstruction => obstruction.index === 40)!.getBonus(),
        );
        this.updateExtraClearKills(players, bigFish, jellyOperator);
        this.units.prepareMilitiaEffect(this.getUpgradeBonus(23), this.getExtraClearKills());
        this.updateOutpostResourceRateLateInputs(
            players,
            getCompanionActiveBonus(companions, 141),
            arcadeCollectionBonus,
            alchemy,
        );
        this.updateOutpostProduction();
        this.updateOutpostUnusedPoints(jellyOperator);
        const masterClassCostMultiplier = masterClasses.getUpgradeCostMultiplier();
        const jellyObstruction11Bonus = jellyOperator.obstructions.find(obstruction => obstruction.index === 11)!.getBonus();
        const jellyObstruction26Bonus = jellyOperator.obstructions.find(obstruction => obstruction.index === 26)!.getBonus();
        for (const upgrade of this.upgrades) {
            upgrade.updateCostInputs(masterClassCostMultiplier, jellyObstruction11Bonus, jellyObstruction26Bonus);
        }
    }
}

export const royalArmoryEarlyStep = defineStep({
    id: "royalArmory.early",
    owner: "royalArmory",
    requires: ["jellyOperator.core", "sushi.parsed", "zenithMarket.parsed", "spelunking.parsed"],
    run: (armory, deps) => armory.updateEarlyState(
        deps.get("jellyOperator.core"),
        deps.get("sushi.parsed"),
        deps.get("zenithMarket.parsed"),
        deps.get("spelunking.parsed"),
    ),
    fallback: armory => armory.getEarlyOutput(),
});

export const royalArmoryFinalStep = defineStep({
    id: "royalArmory.final",
    owner: "royalArmory",
    requires: [
        "royalArmory.early",
        "masterClasses.core",
        "players.final",
        "alchemy.tomeBubbles",
        "arcade.bonuses",
        "storage.core",
        "bigFish.core",
        "jellyOperator.core",
        "companions.parsed",
    ],
    run: (armory, deps) => {
        armory.updateFinalState(
            deps.get("players.final"),
            deps.get("alchemy.tomeBubbles"),
            deps.get("arcade.bonuses").getBonus(70),
            deps.get("storage.core"),
            deps.get("bigFish.core"),
            deps.get("jellyOperator.core"),
            deps.get("companions.parsed"),
            deps.get("masterClasses.core"),
        );
        return armory;
    },
});
