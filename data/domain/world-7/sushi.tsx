import { CheapestPathCalculator } from "../../../lib/efficiencyEngine/calculators";
import {
    EfficiencyEngine,
    type EfficiencyCalculateOptions,
    type EfficiencyCalculator,
    type EfficiencyDomain,
    type EfficiencyPathInfo,
    type EfficiencyUpgrade,
} from "../../../lib/efficiencyEngine/efficiencyEngine";
import { lavaLog, lavaLog2, nFormatter, notateNumber } from "../../utility";
import { initSushiRepo } from "../data/SushiRepo";
import type { SushiBase } from "../data/SushiRepo";
import { initSushiStationUpgradeRepo } from "../data/SushiStationUpgradeRepo";
import type { ImageData } from "../imageData";
import { Item } from "../items";
import type { SushiModel } from "../model/sushiModel";
import { Domain } from "../base/domain";
import type { RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
    baseContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "../base/statBreakdown";
import type { EventShop } from "../eventShop";
import type { MenageriePreparedOutput } from "../menagerie";
import type { OreMunchers } from "../world-1/oreMunchers";
import type { ArcadeBonusesOutput } from "../world-2/arcade";
import type { AtomCollider } from "../world-3/construction/atomCollider";
import type { Gaming } from "../world-5/gaming";
import type { Sailing } from "../world-5/sailing/sailing";
import type { ButtonCoreOutput } from "./button";
import type { JellyOperatorCoreOutput } from "./jellyOperator";
import type { MineheadCoreOutput } from "./minehead";
import type { ResearchCoreOutput } from "./research";
import { SushiUpgrade, type SushiResourceType } from "./sushiUpgrade";

const SUSHI_BUCKS_IMAGE: ImageData = {
    location: "SushiBucks",
    width: 30,
    height: 22,
};

const BUCKS_UPGRADE_IDS = [30, 31, 32, 33, 34, 40, 41, 43] as const;
const FUEL_PER_HOUR_UPGRADE_IDS = [8, 9, 10, 11, 12] as const;
const FUEL_CAPACITY_UPGRADE_IDS = [1, 2, 3, 4, 5] as const;
const KNOWLEDGE_EXP_UPGRADE_IDS = [37, 38] as const;

class SushiMetricCalculator implements EfficiencyCalculator<SushiStation, SushiResourceType> {
    constructor(
        public readonly name: string,
        private readonly relevantUpgradeIds: readonly number[],
        private readonly evaluate: (domain: SushiStation, upgrades: SushiUpgrade[]) => number,
    ) { }

    getRelevantUpgradeIds(_domain: SushiStation): number[] {
        return [...this.relevantUpgradeIds];
    }

    calculateCurrentValue(domain: SushiStation): number {
        return this.evaluate(domain, domain.upgrades);
    }

    calculateValueWithUpgrade(
        domain: SushiStation,
        simulatedUpgrades: EfficiencyUpgrade<SushiResourceType>[],
        upgradeId: number,
    ): number {
        const sushiUpgrades = simulatedUpgrades as SushiUpgrade[];
        const target = sushiUpgrades[upgradeId]?.index === upgradeId
            ? sushiUpgrades[upgradeId]
            : sushiUpgrades.find(upgrade => upgrade.index === upgradeId);
        if (!target) {
            return this.evaluate(domain, sushiUpgrades);
        }

        const originalLevel = target.level;
        target.level = originalLevel + 1;
        try {
            return this.evaluate(domain, sushiUpgrades);
        } finally {
            target.level = originalLevel;
        }
    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        sushi: SushiStation;
    }
    interface CapabilityMap {
        "sushi.core": SushiStation;
    }
}

const KNOWLEDGE_CATEGORY_IDS: Record<string, number> = {
    "+{% more Bucks generated": 0,
    "+{% bonus Knowledge XP": 1,
    "+^% chance for +1 Tier for cooked sushi": 2,
    "}x higher Fuel Capacity": 3,
    "+{% faster Fuel generation": 4,
    "+^% chance for free shaker usage": 5,
    "+{% cheaper upgrades": 6,
    "}x faster Fuel generation": 7,
    "+^% bigger effects from Slots": 8,
    "+^% bigger effects from Fireplaces": 9,
    "}x higher chance to Perfecto all sushi": 10,
};

const KNOWLEDGE_CATEGORY_PRESENTATION: Record<string, { label: string; format: "percent" | "multiplier" }> = {
    "+{% more Bucks generated": { label: "Bucks", format: "percent" },
    "+{% bonus Knowledge XP": { label: "Knowledge XP", format: "percent" },
    "+^% chance for +1 Tier for cooked sushi": { label: "Tier chance", format: "percent" },
    "}x higher Fuel Capacity": { label: "Fuel capacity", format: "multiplier" },
    "+{% faster Fuel generation": { label: "Fuel generation", format: "percent" },
    "+^% chance for free shaker usage": { label: "Free shaker chance", format: "percent" },
    "+{% cheaper upgrades": { label: "Cheaper upgrades", format: "percent" },
    "+^% bigger effects from Slots": { label: "Slot effect", format: "percent" },
    "+^% bigger effects from Fireplaces": { label: "Fireplace effect", format: "percent" },
    "}x higher chance to Perfecto all sushi": { label: "Perfecto chance", format: "multiplier" },
};

export class Sushi {
    unlocked: boolean = false;
    level: number = 0;
    experience: number = 0;
    perfected: number = 0;
    passiveKnowledgeExperiencePerDay: number = 0;
    nextDailyResetSeconds: number = 0;

    constructor(public index: number, public data: SushiModel) { }

    static fromBase = (data: SushiBase[]): Sushi[] => {
        const defaultKnowledgeBonus = data[0].data;
        return data.map(sushi => {
            const sushiData = sushi.data;
            if (sushiData.knowledgeBonusCategory !== undefined && sushiData.knowledgeBonusBase !== undefined) {
                return new Sushi(sushi.index, sushiData);
            }

            // The game converts a missing Knowledge category to numeric index 0, then reads that category's base.
            return new Sushi(sushi.index, {
                ...sushiData,
                knowledgeBonusCategory: sushiData.knowledgeBonusCategory ?? defaultKnowledgeBonus.knowledgeBonusCategory,
                knowledgeBonusBase: sushiData.knowledgeBonusBase ?? defaultKnowledgeBonus.knowledgeBonusBase,
            });
        });
    };

    getBaseBonus(): number {
        return this.data.unlockBonus;
    }

    getBonus(): number {
        return this.unlocked ? this.getBaseBonus() : 0;
    }

    getKnowledgeLevel(): number {
        return this.level;
    }

    getKnowledgeExperience(): number {
        return this.experience;
    }

    getKnowledgeExperienceRequired(): number {
        return (3 + (this.level + Math.pow(this.level, 1.5))) * Math.pow(1.5, Math.max(0, this.level - 2));
    }

    hasKnowledgeBonus(): boolean {
        return this.data.knowledgeBonusCategory !== undefined && this.data.knowledgeBonusBase !== undefined;
    }

    getKnowledgeBonusCategory(): number | undefined {
        const category = this.data.knowledgeBonusCategory;
        return category === undefined ? undefined : KNOWLEDGE_CATEGORY_IDS[category];
    }

    getKnowledgeBonus(level: number = this.level): number {
        const base = this.data.knowledgeBonusBase;
        if (base === undefined || this.data.knowledgeBonusCategory === undefined) return 0;
        return Math.max(0, base * level * Math.min(2, 1 + this.perfected) * (1 + this.index / 30));
    }

    getPassiveKnowledgeExperiencePerDay(): number {
        return this.passiveKnowledgeExperiencePerDay;
    }

    getTimeToNextKnowledgeLevel(): number | null {
        const dailyGain = this.passiveKnowledgeExperiencePerDay;
        if (dailyGain <= 0) return null;
        const remainingExperience = this.getKnowledgeExperienceRequired() - this.experience;
        if (remainingExperience <= 0) return 0;
        return this.nextDailyResetSeconds + (Math.ceil(remainingExperience / dailyGain) - 1) * 86400;
    }

    getImageData(): ImageData {
        return { location: `Sushi${this.index}`, width: 47, height: 47 };
    }

    getUnlockBonusText(): string {
        const bonus = this.getBaseBonus();
        return this.data.unlockDescription
            .replace("{", nFormatter(bonus, "CommaNotation"))
            .replace("^", nFormatter(bonus, "Small"))
            .replace("}", nFormatter(1 + bonus / 100, "MultiplierInfo"));
    }

    getKnowledgeBonusPresentation(level?: number): { label: string; value: string } | undefined {
        const category = this.data.knowledgeBonusCategory;
        if (category === undefined || this.data.knowledgeBonusBase === undefined) return undefined;

        const bonus = this.getKnowledgeBonus(level);
        const presentation = KNOWLEDGE_CATEGORY_PRESENTATION[category];
        const value = presentation?.format === "multiplier"
            ? `${notateNumber(1 + bonus / 100, "Smaller")}x`
            : presentation?.format === "percent"
                ? `${notateNumber(bonus, "Small")}%`
                : notateNumber(bonus, "Small");

        return {
            label: presentation?.label ?? "Bonus",
            value,
        };
    }
}

export interface SushiBoardSlot {
    index: number;
    sushi: Sushi | undefined;
    plateKind: number;
}

export interface SushiFireplace {
    index: number;
    kind: number;
}

export interface SushiShaker {
    kind: "salt" | "pepper" | "saffron";
    unlocked: boolean;
    remainingUses: number;
}

export class SushiStation extends Domain implements EfficiencyDomain<SushiResourceType> {
    sushi: Sushi[] = [];
    upgrades: SushiUpgrade[] = [];
    board: SushiBoardSlot[] = [];
    fireplaces: SushiFireplace[] = [];
    shakers: SushiShaker[] = [];
    uniqueSushi: number = 0;
    bucks: number = 0;
    fuel: number = 0;
    fuelOverflow: number = 0;
    fireplaceSparks: number = 0;
    bestComboScore: number = 0;
    nextDailyResetSeconds: number = 0;
    dailyKnowledgeEnabled: boolean = false;
    private bundleBonus: number = 0;
    bundleBanJ: number = 0;
    private research188: number = 0;
    private research189: number = 0;
    private jellyObstruction18: number = 0;
    private arcade67: number = 0;
    private button2: number = 0;
    private oreMunch32: number = 0;
    private minehead11: number = 0;
    private gaming67: number = 0;
    private atom14: number = 0;
    private sailingArtifact39: number = 0;
    private upgradeLevels: number[] = [];
    private eventShop45: number = 0;
    private fullKitchenSimmerOwned: number = 0;
    sushiDoublersOwned = 0;
    sushiDoublersRemaining = 0;

    getRawKeys(): RawData[] {
        return [
            { key: "Sushi", perPlayer: false, default: [] },
            { key: "TimeAway", perPlayer: false, default: {} },
            { key: "BundlesReceived", perPlayer: false, default: {} },
        ];
    }

    init(_allItems: Item[], _charCount: number) {
        this.sushi = Sushi.fromBase(initSushiRepo());
        this.upgrades = SushiUpgrade.fromBase(initSushiStationUpgradeRepo());
        this.board = Array.from({ length: 120 }, (_, index) => ({ index, sushi: undefined, plateKind: 0 }));
        this.fireplaces = Array.from({ length: 15 }, (_, index) => ({ index, kind: 0 }));
        this.shakers = [
            { kind: "salt", unlocked: false, remainingUses: 0 },
            { kind: "pepper", unlocked: false, remainingUses: 0 },
            { kind: "saffron", unlocked: false, remainingUses: 0 },
        ];
        this.uniqueSushi = 0;
        this.bucks = this.fuel = this.fuelOverflow = this.fireplaceSparks = this.bestComboScore = 0;
        this.nextDailyResetSeconds = 0;
        this.dailyKnowledgeEnabled = false;
        this.upgradeLevels = [];
        this.bundleBonus = this.bundleBanJ = this.research188 = this.research189 = 0;
        this.jellyObstruction18 = this.arcade67 = this.eventShop45 = this.button2 = this.oreMunch32 = this.minehead11 = 0;
        this.fullKitchenSimmerOwned = 0;
        this.gaming67 = this.atom14 = this.sailingArtifact39 = 0;
        return this;
    }

    parse(data: Map<string, any>): void {
        const station = data.get(this.getDataKey()) as SushiStation;
        station.fullKitchenSimmerOwned = 0;
        const sushiData = data.get("Sushi") as number[][] || [];
        const sushiLevels = sushiData[7] || [];
        const sushiExperience = sushiData[6] || [];
        const perfectFlags = sushiData[5] || [];
        station.upgradeLevels = sushiData[2] || [];
        station.prepareUpgradeLevels();
        const unlockedSushi = sushiData[5] || [];
        station.uniqueSushi = station.sushi.reduce((count, sushi) => {
            sushi.unlocked = Number(unlockedSushi[sushi.index]) >= 0;
            sushi.level = Number(sushiLevels[sushi.index] ?? 0);
            sushi.experience = Number(sushiExperience[sushi.index] ?? 0);
            sushi.perfected = Number(perfectFlags[sushi.index] ?? 0);
            sushi.passiveKnowledgeExperiencePerDay = 0;
            return count + (sushi.unlocked ? 1 : 0);
        }, 0);

        const tiers = sushiData[0] || [];
        const plates = sushiData[1] || [];
        station.board = station.board.map(({ index }) => ({
            index,
            sushi: tiers[index] >= 0 ? station.sushi[tiers[index]] : undefined,
            plateKind: Number(plates[index] ?? 0),
        }));
        const fireplaceKinds = sushiData[3] || [];
        station.fireplaces = station.fireplaces.map(({ index }) => ({ index, kind: Number(fireplaceKinds[index] ?? 0) }));

        const rawState = sushiData[4] || [];
        station.fuel = Number(rawState[0] ?? 0);
        station.fuelOverflow = Number(rawState[1] ?? 0);
        station.fireplaceSparks = Number(rawState[2] ?? 0);
        station.bucks = Number(rawState[3] ?? 0);
        station.bestComboScore = Number(rawState[8] ?? 0);
        station.shakers = [
            { kind: "salt", unlocked: station.getUpgradeBonus(17) > 0, remainingUses: Number(rawState[5] ?? 0) },
            { kind: "pepper", unlocked: station.getUpgradeBonus(18) > 0, remainingUses: Number(rawState[6] ?? 0) },
            { kind: "saffron", unlocked: station.getUpgradeBonus(19) > 0, remainingUses: Number(rawState[7] ?? 0) },
        ];

        station.nextDailyResetSeconds = Number(data.get("TimeAway")?.ShopRestock ?? 0);
        station.bundleBonus = Number(data.get("BundlesReceived")?.bon_v ?? 0);
        station.bundleBanJ = Number(data.get("BundlesReceived")?.ban_j ?? 0);
    }

    private prepareUpgradeLevels(): void {
        for (const upgrade of this.upgrades) {
            upgrade.level = Number(this.upgradeLevels[upgrade.index] ?? 0);
            const previous = this.upgrades.find(candidate => candidate.data.displayOrder === upgrade.data.displayOrder - 1);
            upgrade.unlocked = upgrade.data.displayOrder === 0 || (previous?.level ?? 0) >= 1;
        }
    }

    private prepareUpgradeState(): void {
        this.prepareUpgradeLevels();
        for (const upgrade of this.upgrades) {
            upgrade.costModifiers = {
                wholesaleQuantity: this.getUpgradeBonus(36),
                unlockDiscountPercent: Math.max(this.getBonusFromIndex(26), this.getBonusFromIndex(44)),
                knowledgeDiscountPercent: this.getKnowledgeBonusTotal(6),
                jellyDiscountPercent: this.jellyObstruction18,
            };
            upgrade.slotEffects = { 1: this.getSlotEffect(1), 2: this.getSlotEffect(2), 3: this.getSlotEffect(3) };
            upgrade.fireplaceEffects = {
                0: this.getFireplaceEffect(0),
                1: this.getFireplaceEffect(1),
                2: this.getFireplaceEffect(2),
                3: this.getFireplaceEffect(3),
            };
            upgrade.fuelPerHour = this.getFuelPerHour();
            upgrade.fuelCapacity = this.getFuelCapacity();
            upgrade.fireplaceSparks = this.fireplaceSparks;
            upgrade.fuelOverflow = this.fuelOverflow;
            upgrade.uniqueSushi = this.uniqueSushi;
            upgrade.fireplaceSparkMultiplier = this.getFireplaceSparkFactor();
            upgrade.overtunedMultiplier = this.getOvertunedBucksFactor();
            upgrade.knowledgeExperienceBase = this.getKnowledgeExperienceBase();
            upgrade.saffronHours = Math.round(1 + this.getUpgradeBonus(22));
        }
    }

    prepareCalculationInputs(inputs: {
        menagerie: Readonly<MenageriePreparedOutput>;
        research: Readonly<ResearchCoreOutput>;
        jelly: Readonly<JellyOperatorCoreOutput>;
        arcade: Readonly<ArcadeBonusesOutput>;
        button: Readonly<ButtonCoreOutput>;
        minehead: Readonly<MineheadCoreOutput>;
        gaming: Readonly<Gaming>;
        collider: Readonly<AtomCollider>;
        sailing: Readonly<Sailing>;
        eventShop: Readonly<EventShop>;
        oreMunchers: Readonly<OreMunchers>;
    }): void {
        const { menagerie, research, jelly, arcade, button, minehead, gaming, collider, sailing, eventShop, oreMunchers } = inputs;
        this.prepareMenagerieDoublerSelections(menagerie);
        this.sushiDoublersOwned = menagerie.resourceBalances.sushiDoublersOwned;
        this.sushiDoublersRemaining = menagerie.resourceBalances.sushiDoublers;
        this.research188 = research.getBonusForId(188);
        this.research189 = research.getBonusForId(189);
        this.jellyObstruction18 = jelly.obstructions[18].getBonus();
        this.arcade67 = arcade.getBonus(67);
        this.eventShop45 = Number(eventShop.isBonusOwned(45));
        this.fullKitchenSimmerOwned = Number(eventShop.isBonusOwned(66));
        this.button2 = button.getBonusForIndex(2);
        this.oreMunch32 = oreMunchers.getUpgradeBonus(3, 2);
        this.minehead11 = minehead.getBonusFromIndex(11);
        this.gaming67 = Number(gaming.isSuperbitPurchased(67));
        this.atom14 = collider.atoms[14].getBonus();
        this.sailingArtifact39 = Number(sailing.artifacts.find(artifact => artifact.index === 39)?.status ?? 0);
        this.dailyKnowledgeEnabled = research.getBonusForId(189, 1) >= 1;
        this.calculatePassiveKnowledge();
        this.prepareUpgradeState();
    }

    getUniqueSushi(): number {
        return this.uniqueSushi;
    }

    getBonusFromIndex(index: number): number {
        return this.sushi.find(sushi => sushi.index === index)?.getBonus() ?? 0;
    }

    getUpgradeBonus(index: number): number {
        return this.getUpgradeBonusFrom(this.upgrades, index);
    }

    private getUpgradeFrom(upgrades: SushiUpgrade[], index: number): SushiUpgrade | undefined {
        return upgrades[index]?.index === index
            ? upgrades[index]
            : upgrades.find(upgrade => upgrade.index === index);
    }

    private getUpgradeBonusFrom(upgrades: SushiUpgrade[], index: number): number {
        return this.getUpgradeFrom(upgrades, index)?.getBonus() ?? 0;
    }

    private getUpgradeLevelFrom(upgrades: SushiUpgrade[], index: number): number {
        return this.getUpgradeFrom(upgrades, index)?.level ?? 0;
    }

    getKnowledgeBonusTotal(category: number): number {
        return this.sushi.reduce((total, sushi) => {
            return sushi.getKnowledgeBonusCategory() === category
                ? total + sushi.getKnowledgeBonus()
                : total;
        }, 0);
    }

    getCookedTierOutcome(): { guaranteedExtraTiers: number; additionalTierChance: number } {
        const extraTiers = (this.getUpgradeBonus(7) + this.getKnowledgeBonusTotal(2)) / 100;
        const guaranteedExtraTiers = Math.floor(extraTiers);
        return { guaranteedExtraTiers, additionalTierChance: extraTiers - guaranteedExtraTiers };
    }

    getKnowledgeUpgradeCostFactor(): number {
        return 1 / (1 + this.getKnowledgeBonusTotal(6) / 100);
    }

    getSlotEffect(kind: number): number {
        if (kind === 99) return 1 + this.getKnowledgeBonusTotal(8) / 100;
        if (kind === 1) return 50 * this.getSlotEffect(99);
        if (kind === 2) return 0.2 * this.getSlotEffect(99);
        if (kind === 3) return this.getSlotEffect(99);
        return 0;
    }

    getFireplaceEffect(kind: number): number {
        if (kind === 99) return (1 + this.getKnowledgeBonusTotal(9) / 100) * this.getFireplaceSparkFactor();
        if (kind === 0) return this.getFireplaceEffect(99);
        if (kind === 1) return 150 * this.getFireplaceEffect(99);
        if (kind === 2) return 20 * this.getFireplaceEffect(99);
        if (kind === 3) return 100 * this.getFireplaceEffect(99);
        return 0;
    }

    private getFireplaceSparkMultiplier(): number {
        return 0.2 * lavaLog2(this.fireplaceSparks) + lavaLog(this.fireplaceSparks);
    }

    getFireplaceSparkFactor(): number {
        return 1 + this.getFireplaceSparkMultiplier() / 100;
    }

    getSparksPerHour(): number {
        // Each Potassium fireplace generates one Spark per second, even without occupied Sushi slots.
        return this.fireplaces.reduce((total, fireplace) => total + (fireplace.kind === 4 ? 3600 : 0), 0);
    }

    getNextSparkThresholds(): { targetFactor: number; totalSparksRequired: number }[] {
        const currentFactor = this.getFireplaceSparkFactor();
        const percentPerNaturalLog = 0.2 / Math.log(2) + 1 / 2.30259;
        const thresholds: { targetFactor: number; totalSparksRequired: number }[] = [];
        let targetHundredths = Math.floor(currentFactor * 100) + 1;

        // These hundredth-factor goals invert the native logs. They are not game unlocks.
        while (thresholds.length < 3) {
            const targetFactor = targetHundredths / 100;
            const totalSparksRequired = Math.exp((targetFactor - 1) * 100 / percentPerNaturalLog);
            targetHundredths++;

            // Floating-point rounding can place a candidate on an already reached boundary.
            if (targetFactor <= currentFactor || totalSparksRequired <= this.fireplaceSparks) continue;
            thresholds.push({ targetFactor, totalSparksRequired });
        }

        return thresholds;
    }

    getKnowledgeExperienceCollectionMultiplier(): number {
        return 1 + this.getKnowledgeBonusTotal(1) / 100;
    }

    getKnowledgeExperienceMultiplier(slot: number): number {
        const fireplaceKind = this.fireplaces[slot % 15]?.kind ?? 0;
        const fireplaceBonus = fireplaceKind === 3 ? this.getFireplaceEffect(3) : 0;
        return (1 + this.getUpgradeBonus(38) / 100)
            * (1 + fireplaceBonus / 100)
            * this.getKnowledgeExperienceCollectionMultiplier();
    }

    getKnowledgeExperienceBase(): number {
        return 1 + this.getUpgradeBonus(37) / 10;
    }

    getComboMultiplier(): number {
        return 1 + (Math.min(10, Math.pow(this.bestComboScore, 0.3))
            + (Math.max(0, this.bestComboScore - 1500) / (20000 + Math.max(0, this.bestComboScore - 1500))) * 90);
    }

    getOrangeFireSum(): number {
        return this.board.reduce((sum, slot) => {
            if (slot.sushi && this.fireplaces[slot.index % 15]?.kind === 0) {
                return sum + (slot.sushi.index + 1) * this.getFireplaceEffect(0);
            }
            return sum;
        }, 0);
    }

    getFasterFuelKnowledgeFactor(): number {
        return (1 + this.sushi[27].getKnowledgeBonus() / 100)
            * (1 + this.sushi[36].getKnowledgeBonus() / 100)
            * (1 + this.sushi[45].getKnowledgeBonus() / 100);
    }

    private upgradeLabel(index: number): string {
        return this.upgrades.find(u => u.index === index)!.data.name;
    }

    getFuelPerHourBreakdown(): StatBreakdown {
        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        return createStatBreakdown({
            id: "sushi.fuelPerHour",
            name: "Sushi Fuel Rate",
            format: "ratePerHour",
            suffix: " / hr",
            pools: [
                {
                    id: "sushi.fuel.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("sushi.fuel.base50", "Base Fuel Rate", 50, { maxed: true })],
                },
                {
                    id: "sushi.fuel.bundle",
                    label: "Bundle",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sushi.fuel.bundleBonus", "Gem Shop — Sushi Bundle", 1 + Math.min(1, this.bundleBonus), { sourceDomain: "bundles" }),
                    ],
                },
                {
                    id: "sushi.fuel.upgradesAdditive",
                    label: "Fuel Upgrades",
                    displayGroup: MULTI,
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("sushi.fuel.upg8", `Sushi Upgrade — ${this.upgradeLabel(8)}`, this.getUpgradeBonus(8), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuel.upg9", `Sushi Upgrade — ${this.upgradeLabel(9)}`, this.getUpgradeBonus(9), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuel.upg10", `Sushi Upgrade — ${this.upgradeLabel(10)}`, this.getUpgradeBonus(10), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuel.upg11", `Sushi Upgrade — ${this.upgradeLabel(11)}`, this.getUpgradeBonus(11), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuel.upg12", `Sushi Upgrade — ${this.upgradeLabel(12)}`, this.getUpgradeBonus(12), { sourceDomain: "sushi" }),
                    ],
                },
                {
                    id: "sushi.fuel.multipliers",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sushi.fuel.orangeFire", "Fireplace — Orange Fire", 1 + this.getOrangeFireSum() / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.knowledgeCat4", "Sushi Knowledge — Fuel Generation", 1 + this.getKnowledgeBonusTotal(4) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.knowledge27", `Sushi Knowledge — ${this.sushi[27].data.name}`, 1 + this.sushi[27].getKnowledgeBonus() / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.knowledge36", `Sushi Knowledge — ${this.sushi[36].data.name}`, 1 + this.sushi[36].getKnowledgeBonus() / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.knowledge45", `Sushi Knowledge — ${this.sushi[45].data.name}`, 1 + this.sushi[45].getKnowledgeBonus() / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.upg9Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(9)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 9) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.upg10Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(10)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 10) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.upg11Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(11)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 11) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuel.upg12Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(12)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 12) / 100, { sourceDomain: "sushi" }),
                    ],
                },
            ],
        });
    }

    getFuelPerHour(): number {
        return this.getFuelPerHourBreakdown().value;
    }

    getFuelCapacityBreakdown(): StatBreakdown {
        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        return createStatBreakdown({
            id: "sushi.fuelCapacity",
            name: "Sushi Fuel Capacity",
            format: "number",
            pools: [
                {
                    id: "sushi.fuelCap.base",
                    label: "Base",
                    kind: "base",
                    contributors: [
                        baseContributor("sushi.fuelCap.base200", "Base Capacity", 200, { maxed: true }),
                        flatContributor("sushi.fuelCap.knowledgeCat3", "Sushi Knowledge — Base Fuel Capacity", this.getKnowledgeBonusTotal(3), { sourceDomain: "sushi" }),
                    ],
                },
                {
                    id: "sushi.fuelCap.earlyMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sushi.fuelCap.bundle", "Gem Shop — Sushi Bundle", 1 + Math.min(1, this.bundleBonus), { sourceDomain: "bundles" }),
                        multiplierContributor("sushi.fuelCap.eventShop66", "Event Shop — Full Kitchen Simmer", 1 + 9 * this.fullKitchenSimmerOwned, { sourceDomain: "eventShop" }),
                    ],
                },
                {
                    id: "sushi.fuelCap.upgradesAdditive",
                    label: "Capacity Upgrades",
                    displayGroup: MULTI,
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("sushi.fuelCap.upg1", `Sushi Upgrade — ${this.upgradeLabel(1)}`, this.getUpgradeBonus(1), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuelCap.upg2", `Sushi Upgrade — ${this.upgradeLabel(2)}`, this.getUpgradeBonus(2), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuelCap.upg3", `Sushi Upgrade — ${this.upgradeLabel(3)}`, this.getUpgradeBonus(3), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuelCap.upg4", `Sushi Upgrade — ${this.upgradeLabel(4)}`, this.getUpgradeBonus(4), { sourceDomain: "sushi" }),
                        percentContributor("sushi.fuelCap.upg5", `Sushi Upgrade — ${this.upgradeLabel(5)}`, this.getUpgradeBonus(5), { sourceDomain: "sushi" }),
                    ],
                },
                {
                    id: "sushi.fuelCap.levelMulti",
                    label: "Upgrade Level Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sushi.fuelCap.upg2Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(2)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 2) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuelCap.upg3Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(3)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 3) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuelCap.upg4Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(4)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 4) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.fuelCap.upg5Lvl", `Upgrade Level Bonus — ${this.upgradeLabel(5)}`, 1 + this.getUpgradeLevelFrom(this.upgrades, 5) / 100, { sourceDomain: "sushi" }),
                    ],
                },
            ],
        });
    }

    getFuelCapacity(): number {
        return this.getFuelCapacityBreakdown().value;
    }

    getBucksPerHour(): number {
        return this.getBucksPerHourBreakdown().value;
    }

    private getSlotTierBaseBucks(sushiTier: number): number {
        return sushiTier < 10
            ? [1, 3, 8, 20, 50, 115, 250, 560, 1220, 2650, 2650][sushiTier]
            : sushiTier < 16
                ? Math.pow(2.46 - sushiTier / 100, sushiTier) + (5 * sushiTier + Math.pow(sushiTier, 2))
                : Math.pow(2.31, sushiTier);
    }

    private getSlotBoardBaseBucks(slot: SushiBoardSlot): {
        baseBucks: number;
        tierBase: number;
        plateBonus: number;
        fireplaceBonus: number;
    } {
        const sushiTier = slot.sushi!.index;
        const tierBase = this.getSlotTierBaseBucks(sushiTier);
        const plateBonus = slot.plateKind === 1 ? this.getSlotEffect(1) : 0;
        const fireplaceBonus = this.fireplaces[slot.index % 15]?.kind === 1 ? this.getFireplaceEffect(1) : 0;
        let slotMultiplier = 1;
        if (plateBonus > 0) slotMultiplier *= 1 + plateBonus / 100;
        if (fireplaceBonus > 0) slotMultiplier *= 1 + fireplaceBonus / 100;
        return {
            baseBucks: slotMultiplier * tierBase,
            tierBase,
            plateBonus,
            fireplaceBonus,
        };
    }

    getBucksPerHourBreakdown(): StatBreakdown {
        const occupiedSlots = this.board.filter(slot => slot.sushi != null);
        if (occupiedSlots.length === 0) {
            return createStatBreakdown({
                id: "sushi.bucksPerHour",
                name: "Bucks per Hour",
                format: "ratePerHour",
                suffix: "/hr",
                pools: [],
            });
        }

        // Compute the shared multiplier once for the entire board.
        const multiplierBreakdown = this.getBucksMultiplierBreakdown();
        const slotContributors = occupiedSlots.map(slot => {
            const { baseBucks, plateBonus, fireplaceBonus } = this.getSlotBoardBaseBucks(slot);
            const noteParts: string[] = [`Tier ${slot.sushi!.index + 1}`];
            if (plateBonus > 0) {
                noteParts.push(`+${notateNumber(plateBonus, "Smaller")}% Plate`);
            }
            if (fireplaceBonus > 0) {
                noteParts.push(`+${notateNumber(fireplaceBonus, "Smaller")}% Fireplace`);
            }
            return baseContributor(
                `sushi.bucksPerHour.slot.${slot.index}`,
                `Slot ${slot.index + 1} — ${slot.sushi!.data.name}`,
                baseBucks,
                {
                    sourceDomain: "sushi",
                    note: noteParts.join(" · "),
                },
            );
        });

        return createStatBreakdown({
            id: "sushi.bucksPerHour",
            name: "Bucks per Hour",
            format: "ratePerHour",
            suffix: "/hr",
            pools: [
                {
                    id: "sushi.bucksPerHour.board",
                    label: "Placed Sushi (Tier, Plate & Fireplace)",
                    kind: "base",
                    contributors: slotContributors,
                },
                ...multiplierBreakdown.pools.slice(1),
            ],
        });
    }

    getBucksMultiplierBreakdown(): StatBreakdown {
        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        return createStatBreakdown({
            id: "sushi.bucksMultiplier",
            name: "Sushi Bucks Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: [
                {
                    id: "sushi.bucks.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("sushi.bucks.base1", "Base", 1, { maxed: true })],
                },
                {
                    id: "sushi.bucks.earlyMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sushi.bucks.arcade67", "Arcade — Sushi Bucks", 1 + this.arcade67 / 100, { sourceDomain: "arcade" }),
                        multiplierContributor("sushi.bucks.eventShop45", "Event Shop — Sushi Bucks", 1 + (100 * this.eventShop45) / 100, { sourceDomain: "eventShop" }),
                        multiplierContributor("sushi.bucks.combo", "Sushi — Best Combo", this.getComboMultiplier(), { sourceDomain: "sushi", note: `Best combo: ${this.bestComboScore}` }),
                        multiplierContributor("sushi.bucks.uniqueSushi", "Sushi — Unique Sushi Discovered", Math.pow(1.1, this.getUniqueSushi()), { sourceDomain: "sushi", note: `${this.getUniqueSushi()} unique` }),
                        multiplierContributor("sushi.bucks.bundle", "Gem Shop — Sushi Bundle", 1 + Math.min(1, this.bundleBonus), { sourceDomain: "bundles" }),
                    ],
                },
                {
                    id: "sushi.bucks.upgradesAndSuperbit",
                    label: "Bucks Upgrades & Superbit",
                    displayGroup: MULTI,
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("sushi.bucks.upg30", `Sushi Upgrade — ${this.upgradeLabel(30)}`, this.getUpgradeBonus(30), { sourceDomain: "sushi" }),
                        percentContributor("sushi.bucks.upg31", `Sushi Upgrade — ${this.upgradeLabel(31)}`, this.getUpgradeBonus(31), { sourceDomain: "sushi" }),
                        percentContributor("sushi.bucks.upg32", `Sushi Upgrade — ${this.upgradeLabel(32)}`, this.getUpgradeBonus(32), { sourceDomain: "sushi" }),
                        percentContributor("sushi.bucks.upg33", `Sushi Upgrade — ${this.upgradeLabel(33)}`, this.getUpgradeBonus(33), { sourceDomain: "sushi" }),
                        percentContributor("sushi.bucks.upg34", `Sushi Upgrade — ${this.upgradeLabel(34)}`, this.getUpgradeBonus(34), { sourceDomain: "sushi" }),
                        percentContributor("sushi.bucks.gaming67", "Gaming Superbit — Sushi Bucks", 100 * this.gaming67, { sourceDomain: "gaming" }),
                    ],
                },
                {
                    id: "sushi.bucks.midMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sushi.bucks.knowledgeCat0", "Sushi Knowledge — Bucks", 1 + this.getKnowledgeBonusTotal(0) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.bucks.oreMunch32", "Ore Munchers — Glausse Pancakes with Maple Syrup", 1 + this.oreMunch32 / 100, { sourceDomain: "oreMunchers" }),
                        multiplierContributor("sushi.bucks.button2", "The Button — Sushi Bucks", 1 + this.button2 / 100, { sourceDomain: "button" }),
                        multiplierContributor("sushi.bucks.bundleBanJ", "Gem Shop — Companion Bundle", 1 + this.bundleBanJ, { sourceDomain: "bundles" }),
                        multiplierContributor("sushi.bucks.research189", "Research Grid — Sushi Bucks", 1 + this.research189 / 100, { sourceDomain: "research" }),
                        multiplierContributor("sushi.bucks.upg40", `Sushi Upgrade — ${this.upgradeLabel(40)}`, 1 + this.getUpgradeBonus(40) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.bucks.minehead11", "Minehead — Sushi Bucks", Math.max(1, Math.min(1.25, 1 + this.minehead11 / 100)), { sourceDomain: "minehead", cap: 1.25 }),
                    ],
                },
                {
                    id: "sushi.bucks.lateUpgrades",
                    label: "Late Bucks Upgrades",
                    displayGroup: MULTI,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("sushi.bucks.upg41", `Sushi Upgrade — ${this.upgradeLabel(41)}`, this.getUpgradeBonus(41), { sourceDomain: "sushi" }),
                        percentContributor("sushi.bucks.upg43", `Sushi Upgrade — ${this.upgradeLabel(43)}`, this.getUpgradeBonus(43), { sourceDomain: "sushi" }),
                    ],
                },
                {
                    id: "sushi.bucks.lateMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sushi.bucks.overtuned", "Sushi — Overtuned Fuel Overflow", this.getOvertunedBucksFactor(), { sourceDomain: "sushi" }),
                        multiplierContributor("sushi.bucks.atom14", "Atom Collider — Sushi Bucks", 1 + this.atom14 / 100, { sourceDomain: "collider" }),
                        multiplierContributor("sushi.bucks.artifact39", "Sailing Artifact — Sushi Bucks", 1 + this.sailingArtifact39, { sourceDomain: "sailing" }),
                    ],
                },
            ],
        });
    }

    private getOvertunedMultiplier(): number {
        return 5 * lavaLog2(this.fuelOverflow / 1e6) + 10 * lavaLog(this.fuelOverflow / 1e6);
    }

    getOvertunedBucksFactor(): number {
        return 1 + this.getOvertunedMultiplier() / 100;
    }

    getFreeShakerChance(): number {
        return Math.min(0.6, (this.getUpgradeBonus(21) + (this.getKnowledgeBonusTotal(5) + this.research188)) / 100);
    }

    getKnowledgePerfectoChanceMultiplier(): number {
        return 1 + this.getKnowledgeBonusTotal(10) / 100;
    }

    getPerfectoChance(tier: number): number {
        return ((0.6 * Math.pow(0.81, tier)) / (1 + tier / 8)) * this.getKnowledgePerfectoChanceMultiplier();
    }

    getSaltTierUpChance(tier: number): number {
        return Math.pow(0.5, Math.max(0, tier - (Math.min(this.getUniqueSushi(), 53) - 8)));
    }

    getSaffronBucksPerUse(): number {
        return Math.round(1 + this.getUpgradeBonus(22)) * this.getBucksPerHour();
    }

    getShakerFuelPerUse(): number {
        return this.getUpgradeBonus(20) > 0 ? this.getFuelPerHour() : 0;
    }

    getShakerBonusFuelChance(): number {
        return this.getUpgradeBonus(20) > 0 ? this.getUpgradeBonus(20) / 100 : 0;
    }

    // TODO: Integrate the user-provided font-embedded Bucks and Fuel icons.

    getShakerImageData(kind: SushiShaker["kind"]): ImageData {
        const index = kind === "salt" ? 7 : kind === "pepper" ? 8 : 9;
        return { location: `SushiButton${index}`, width: 52, height: 56 };
    }


    private calculatePassiveKnowledge(): void {
        this.sushi.forEach(sushi => { sushi.passiveKnowledgeExperiencePerDay = 0; });
        if (!this.dailyKnowledgeEnabled) return;
        this.board.forEach(slot => {
            if (!slot.sushi || (slot.plateKind !== 2 && slot.plateKind !== 3)) return;
            const gain = this.getSlotEffect(slot.plateKind) * this.getKnowledgeExperienceMultiplier(slot.index);
            if (slot.plateKind === 2) {
                this.sushi.forEach(target => {
                    if (target.index < slot.sushi!.index) target.passiveKnowledgeExperiencePerDay += gain;
                });
            } else {
                slot.sushi.passiveKnowledgeExperiencePerDay += gain;
            }
        });
        this.sushi.forEach(sushi => { sushi.nextDailyResetSeconds = this.nextDailyResetSeconds; });
    }
    prepareMenagerieDoublerSelections(menagerie: { isSushiUpgradeDoubled(index: number): boolean }): void {
        this.upgrades.forEach(upgrade => {
            upgrade.menagerieDoubled = menagerie.isSushiUpgradeDoubled(upgrade.index);
        });
    }

    getKnowledgeExpPerCook(): number {
        return this.calculateKnowledgeExpPerCookWithUpgrades(this.upgrades);
    }

    private getBoardBaseBucksTotal(): number {
        let total = 0;
        for (const slot of this.board) {
            if (slot.sushi != null) {
                total += this.getSlotBoardBaseBucks(slot).baseBucks;
            }
        }
        return total;
    }

    /** Evaluates Bucks per hour against a simulated upgrade list without mutating station state. */
    calculateBucksPerHourWithUpgrades(simulatedUpgrades: SushiUpgrade[]): number {
        const boardBaseBucks = this.getBoardBaseBucksTotal();
        if (boardBaseBucks === 0) {
            return 0;
        }

        // Preserve exact left-to-right multiplication and right-nested sum order from getBucksPerHourBreakdown.
        let total = boardBaseBucks;
        total *= 1 + this.arcade67 / 100;
        total *= 1 + (100 * this.eventShop45) / 100;
        total *= this.getComboMultiplier();
        total *= Math.pow(1.1, this.getUniqueSushi());
        total *= 1 + Math.min(1, this.bundleBonus);

        const additiveBucksUpgrades = this.getUpgradeBonusFrom(simulatedUpgrades, 30)
            + (this.getUpgradeBonusFrom(simulatedUpgrades, 31)
                + (this.getUpgradeBonusFrom(simulatedUpgrades, 32)
                    + (this.getUpgradeBonusFrom(simulatedUpgrades, 33)
                        + (this.getUpgradeBonusFrom(simulatedUpgrades, 34) + 100 * this.gaming67))));
        total *= 1 + additiveBucksUpgrades / 100;

        total *= 1 + this.getKnowledgeBonusTotal(0) / 100;
        total *= 1 + this.oreMunch32 / 100;
        total *= 1 + this.button2 / 100;
        total *= 1 + this.bundleBanJ;
        total *= 1 + this.research189 / 100;
        total *= 1 + this.getUpgradeBonusFrom(simulatedUpgrades, 40) / 100;
        total *= Math.max(1, Math.min(1.25, 1 + this.minehead11 / 100));

        const lateBucksUpgrades = this.getUpgradeBonusFrom(simulatedUpgrades, 41)
            + this.getUpgradeBonusFrom(simulatedUpgrades, 43);
        total *= 1 + lateBucksUpgrades / 100;

        total *= this.getOvertunedBucksFactor();
        total *= 1 + this.atom14 / 100;
        total *= 1 + this.sailingArtifact39;
        return total;
    }

    /** Evaluates Fuel per hour against a simulated upgrade list without mutating station state. */
    calculateFuelPerHourWithUpgrades(simulatedUpgrades: SushiUpgrade[]): number {
        let total = 50;
        total *= 1 + Math.min(1, this.bundleBonus);

        const additiveFuelUpgrades = this.getUpgradeBonusFrom(simulatedUpgrades, 8)
            + (this.getUpgradeBonusFrom(simulatedUpgrades, 9)
                + (this.getUpgradeBonusFrom(simulatedUpgrades, 10)
                    + (this.getUpgradeBonusFrom(simulatedUpgrades, 11)
                        + this.getUpgradeBonusFrom(simulatedUpgrades, 12))));
        total *= 1 + additiveFuelUpgrades / 100;

        total *= 1 + this.getOrangeFireSum() / 100;
        total *= 1 + this.getKnowledgeBonusTotal(4) / 100;
        total *= 1 + this.sushi[27].getKnowledgeBonus() / 100;
        total *= 1 + this.sushi[36].getKnowledgeBonus() / 100;
        total *= 1 + this.sushi[45].getKnowledgeBonus() / 100;
        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 9) / 100;
        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 10) / 100;
        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 11) / 100;
        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 12) / 100;
        return total;
    }

    /** Evaluates Fuel Capacity against a simulated upgrade list without mutating station state. */
    calculateFuelCapacityWithUpgrades(simulatedUpgrades: SushiUpgrade[]): number {
        let total = 200 + this.getKnowledgeBonusTotal(3);
        total *= 1 + Math.min(1, this.bundleBonus);
        total *= 1 + 9 * this.fullKitchenSimmerOwned;

        const additiveCapacityUpgrades = this.getUpgradeBonusFrom(simulatedUpgrades, 1)
            + (this.getUpgradeBonusFrom(simulatedUpgrades, 2)
                + (this.getUpgradeBonusFrom(simulatedUpgrades, 3)
                    + (this.getUpgradeBonusFrom(simulatedUpgrades, 4)
                        + this.getUpgradeBonusFrom(simulatedUpgrades, 5))));
        total *= 1 + additiveCapacityUpgrades / 100;

        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 2) / 100;
        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 3) / 100;
        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 4) / 100;
        total *= 1 + this.getUpgradeLevelFrom(simulatedUpgrades, 5) / 100;
        return total;
    }

    /** Evaluates base-slot Knowledge EXP per newly created Sushi without mutating station state. */
    calculateKnowledgeExpPerCookWithUpgrades(simulatedUpgrades: SushiUpgrade[]): number {
        const baseExp = 1 + this.getUpgradeBonusFrom(simulatedUpgrades, 37) / 10;
        const searingMultiplier = 1 + this.getUpgradeBonusFrom(simulatedUpgrades, 38) / 100;
        return baseExp * searingMultiplier * this.getKnowledgeExperienceCollectionMultiplier();
    }

    // EfficiencyDomain<'bucks'> implementation
    getResourceCount(resourceType: SushiResourceType): number {
        return resourceType === "bucks" ? this.bucks : 0;
    }

    getResourceImageData(_resourceType: SushiResourceType): ImageData {
        return SUSHI_BUCKS_IMAGE;
    }

    canAffordUpgrade(upgrade: EfficiencyUpgrade<SushiResourceType>, cost?: number): boolean {
        const upgradeCost = cost ?? upgrade.getCost(this.upgrades);
        return this.bucks >= upgradeCost;
    }

    copyUpgrade(upgrade: EfficiencyUpgrade<SushiResourceType>): EfficiencyUpgrade<SushiResourceType> {
        return upgrade.copyUpgrade();
    }

    recalculateUpgrades(upgrades: EfficiencyUpgrade<SushiResourceType>[]): void {
        const sushiUpgrades = upgrades as SushiUpgrade[];
        const wholesaleQuantity = this.getUpgradeBonusFrom(sushiUpgrades, 36);
        const levelByDisplayOrder = new Map<number, number>();
        for (const upgrade of sushiUpgrades) {
            if (!levelByDisplayOrder.has(upgrade.data.displayOrder)) {
                levelByDisplayOrder.set(upgrade.data.displayOrder, upgrade.level);
            }
        }

        for (const upgrade of sushiUpgrades) {
            upgrade.costModifiers = {
                ...upgrade.costModifiers,
                wholesaleQuantity,
            };
            upgrade.unlocked = upgrade.data.displayOrder === 0
                || (levelByDisplayOrder.get(upgrade.data.displayOrder - 1) ?? 0) >= 1;
        }
    }

    getResources(): Record<SushiResourceType, number> {
        return { bucks: this.bucks };
    }

    getResourceTypes(): Record<string, SushiResourceType> {
        return { "Sushi Bucks": "bucks" };
    }

    getResourceGeneralName(): string {
        return "Sushi Bucks";
    }

    getAdditionalCostArgs(): any[] {
        return [];
    }

    computeEfficiencyResults(
        maxUpgrades: number = 100,
        options?: EfficiencyCalculateOptions,
    ): Map<string, EfficiencyPathInfo<SushiResourceType>> {
        const engine = new EfficiencyEngine<SushiStation, SushiResourceType>();
        const results = new Map<string, EfficiencyPathInfo<SushiResourceType>>();

        const calculators: EfficiencyCalculator<SushiStation, SushiResourceType>[] = [
            new SushiMetricCalculator(
                "Bucks / Hour",
                BUCKS_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateBucksPerHourWithUpgrades(upgrades),
            ),
            new SushiMetricCalculator(
                "Fuel / Hour",
                FUEL_PER_HOUR_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateFuelPerHourWithUpgrades(upgrades),
            ),
            new SushiMetricCalculator(
                "Fuel Capacity",
                FUEL_CAPACITY_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateFuelCapacityWithUpgrades(upgrades),
            ),
            new SushiMetricCalculator(
                "Knowledge EXP / Cook",
                KNOWLEDGE_EXP_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateKnowledgeExpPerCookWithUpgrades(upgrades),
            ),
        ];

        for (const calculator of calculators) {
            results.set(calculator.name, engine.calculateEfficiency(this, calculator, maxUpgrades, undefined, options));
        }

        const cheapestCalculator = new CheapestPathCalculator<SushiStation, SushiResourceType>();
        cheapestCalculator.name = "Cheapest Levels";
        results.set("Cheapest Levels", engine.calculateEfficiency(this, cheapestCalculator, maxUpgrades, undefined, options));

        return results;
    }
}

export const sushiCoreStep = defineStep({
    id: "sushi.core",
    owner: "sushi",
    requires: [
        "menagerie.prepared",
        "research.core",
        "jellyOperator.core",
        "arcade.bonuses",
        "button.core",
        "minehead.core",
        "gaming.core",
        "collider.core",
        "sailing.artifacts",
        "eventShop.parsed",
        "oreMunchers.parsed",
    ],
    run: (station, deps) => {
        station.prepareCalculationInputs({
            menagerie: deps.get("menagerie.prepared"),
            research: deps.get("research.core"),
            jelly: deps.get("jellyOperator.core"),
            arcade: deps.get("arcade.bonuses"),
            button: deps.get("button.core"),
            minehead: deps.get("minehead.core"),
            gaming: deps.get("gaming.core"),
            collider: deps.get("collider.core"),
            sailing: deps.get("sailing.artifacts"),
            eventShop: deps.get("eventShop.parsed"),
            oreMunchers: deps.get("oreMunchers.parsed"),
        });
        return station;
    },
});

