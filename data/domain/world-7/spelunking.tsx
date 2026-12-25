import {
    EfficiencyEngine,
    type EfficiencyCalculateOptions,
    type EfficiencyCalculator,
    type EfficiencyDomain,
    type EfficiencyPathInfo,
    type EfficiencyUpgrade,
} from "../../../lib/efficiencyEngine/efficiencyEngine";
import { commaNotation, lavaFunc, lavaLog, notateNumber } from "../../utility";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    percentContributor,
    sumContributors,
    type ContributionPool,
    type PoolDisplayGroup,
    type StatBreakdown,
} from "../base/statBreakdown";
import { initSpelunkingChapterRepo, SpelunkingChapterBase } from "../data/SpelunkingChapterRepo";
import { initSpelunkingMetadataRepo } from "../data/SpelunkingMetadataRepo";
import { initSpelunkingTunnelRepo, SpelunkingTunnelBase } from "../data/SpelunkingTunnelRepo";
import { initSpelunkingUpgradeRepo, SpelunkingUpgradeBase } from "../data/SpelunkingUpgradeRepo";
import { initSpelunkingElixirRepo, SpelunkingElixirBase } from "../data/SpelunkingElixirRepo";
import { initSpelunkingToolRepo, SpelunkingToolBase } from "../data/SpelunkingToolRepo";
import { AFKTypeEnum } from "../enum/aFKTypeEnum";
import { Item } from "../items";
import { ChapterBonusModel } from "../model/chapterBonusModel";
import { SpelunkingDiscoveryModel } from "../model/spelunkingDiscoveryModel";
import { SpelunkingItemDropModel } from "../model/spelunkingItemDropModel";
import { SpelunkingRewardLabelModel } from "../model/spelunkingRewardLabelModel";
import { SpelunkingTunnelModel } from "../model/spelunkingTunnelModel";
import { SpelunkingUpgradeModel } from "../model/spelunkingUpgradeModel";
import type { ImageData } from "../imageData";
import { initTomeEpilogueBonusRepo } from "../data/TomeEpilogueBonusRepo";
import type { EquipmentSets } from "../misc/equipmentSets";
import type { Grimoire } from "../grimoire";
import type { Player } from "../player";
import type { Tome } from "../world-4/tome";
import { EnemyData, EnemyInfo } from "../enemies";
import { SpelunkingChapterModel } from "../model/spelunkingChapterModel";
import { SkillsIndex } from "../SkillsIndex";
import { Companion, getCompanionActiveBonus } from "../companions";
import type { Storage } from "../storage";
import type { TaskBoard } from "../tasks";
import type { Sailing } from "../world-5/sailing/sailing";
import type { StaticRepositories } from "../repositories";
import { SkillMastery, type Rift } from "../world-4/rift";
import type { RoyalArmory } from "../world-6/royalArmory/royalArmory";
import { Card } from "../cards";
import type { Alchemy } from "../world-2/alchemy/alchemy";
import type { BigFish } from "./bigFish";
import type { LegendTalents } from "./legendTalents";
import type { Meritocraty } from "./meritocraty";
import type { SushiStation } from "./sushi";
import type { Cooking } from "../world-4/cooking";
import type { JellyOperatorCoreOutput } from "./jellyOperator";
import type { Account } from "../account";
import type { GemStore } from "../gemPurchases";
import type { MenageriePreparedOutput } from "../menagerie";
import type { OreMunchers } from "../world-1/oreMunchers";
import { TotalizerBonus, type Worship } from "../world-3/worship";
import type { Breeding } from "../world-4/breeding";
import type { Lab } from "../world-4/lab";
import type { Gaming } from "../world-5/gaming";
import type { Slab } from "../world-5/slab";
import { CropScientistBonusText, type Farming } from "../world-6/farming";
import type { Summoning } from "../world-6/summoning";
import type { ButtonCoreOutput } from "./button";
import type { Clamworks } from "./clamworks";
import type { DancingCoral } from "./dancingCoral";
import { getStampBonusForKey, type Stamp } from "../world-1/stamps";
import type { ArcadeBonusesOutput } from "../world-2/arcade";
import type { Hole } from "../world-5/hole/hole";
import type { Skilling } from "../skilling";
import type { MineheadCoreOutput } from "./minehead";
import type { ZenithMarket } from "./zenithShop";
import { Talent } from "../talents";

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        spelunking: Spelunking;
    }
    interface CapabilityMap {
        "spelunking.core": Spelunking;
    }
}

const ELIXIR_EFFECT_QUANTITIES = [25, 1, 30, 1, 20, 60, 25, 30, 1, 1, 1, 0];
const GRAND_DISCOVERIES_PER_TUNNEL = 10;
const GRAND_DISCOVERY_UPGRADE_INDEX = 43;
const UNBOUNDED_UPGRADE_LEVEL = 99_999;

export type SpelunkingResourceType = "amber";

const PERSISTENT_POWER_UPGRADE_IDS = [0, 1, 2, 3, 14, 15, 16, 17, 46, 54] as const;
// Exclude Amber Supply Swap [67]: it trades 10x fewer drops for 15x Amber value, and omitting its flat multiplier preserves all relative rankings.
const SAVED_AMBER_UPGRADE_IDS = [6, 7, 8, 9, 10, 20, 21, 41, 44, 51, 60] as const;
const MAX_STAMINA_UPGRADE_IDS = [4, 5, 61] as const;
const STAMINA_RECHARGE_UPGRADE_IDS = [5] as const;
const GRAND_DISCOVERY_UPGRADE_IDS = [43, 55] as const;

class SpelunkingMetricCalculator implements EfficiencyCalculator<Spelunking, SpelunkingResourceType> {
    constructor(
        public readonly name: string,
        private readonly relevantUpgradeIds: readonly number[],
        private readonly evaluate: (domain: Spelunking, upgrades: readonly Upgrade[]) => number,
    ) { }

    getRelevantUpgradeIds(_domain: Spelunking): number[] {
        return [...this.relevantUpgradeIds];
    }

    calculateCurrentValue(domain: Spelunking): number {
        return this.evaluate(domain, domain.upgrades);
    }

    calculateValueWithUpgrade(
        domain: Spelunking,
        simulatedUpgrades: EfficiencyUpgrade<SpelunkingResourceType>[],
        upgradeId: number,
    ): number {
        const shopUpgrades = simulatedUpgrades as Upgrade[];
        const target = shopUpgrades[upgradeId]?.index === upgradeId
            ? shopUpgrades[upgradeId]
            : shopUpgrades.find(upgrade => upgrade.index === upgradeId);
        if (!target) {
            return this.evaluate(domain, shopUpgrades);
        }

        const originalLevel = target.level;
        const originalSourceBonus = target.sourceBonus;
        target.level = originalLevel + 1;
        target.updateSourceBonus(domain.getSourceBonusInputs());
        try {
            return this.evaluate(domain, shopUpgrades);
        } finally {
            target.level = originalLevel;
            target.sourceBonus = originalSourceBonus;
        }
    }
}

export interface SpelunkingUpgradeCostInputs {
    talentDiscount: number;
    mealDiscount: number;
    retention: number;
}

export interface SpelunkingPowerInputs {
    summoningWinnerBonus: number;
    sushiBonus: number;
    clamWorkReward: number;
    crucibleReward3: number;
    crucibleReward8: number;
    menagerieMultiplier: number;
    oreMunch12Bonus: number;
    jellyObstruction38: number;
    jellyObstruction21: number;
    buttonBonus: number;
    meritLevel: number;
    gemPurchaseCount: number;
    companionBonus: number;
    dancingCoralBonus: number;
    cropScientistBonus: number;
    slabBonus: number;
    totalizerBonus: number;
    mealBonus: number;
    accountPowerBonus: number;
    stickerBonus: number;
    paletteBonus: number;
    exoticMarketBonus: number;
    cardLevel: number;
}

export interface SpelunkingAmberInputs {
    arcadeBonus: number;
    sushiBonus: number;
    cropScientistBonus: number;
    lampBonus: number;
    stampBonus: number;
    vialBonus: number;
    mealBonus: number;
    dancingCoralBonus: number;
    cardLevel: number;
    summoningWinnerBonus: number;
    masteryAmberPercent: number;
    loreEpilogueBonus: number;
    exoticMarketBonus: number;
}

export interface SpelunkingCharacterMetricInputs {
    masteryEfficiencyPercent: number;
    efficiencyStampBonus: number;
    efficiencyVialBonus: number;
    efficiencyBubbleBonus: number;
    zenithMarketBonus: number;
    jellyObstructionBonus: number;
    mineheadBonus: number;
    sushiBonus: number;
    coveBonus: number;
    grandTalentMultiplier: number;
}

export interface SpelunkingPlayerMetricInputs {
    playerID: number;
    playerName: string;
    skillLevel: number;
    allEfficiencyMultiplier: number;
    efficiencyTalentMultiplier: number;
    efficiencyCardBonus: number;
}

export interface CaveNodeHarvestOutcome {
    eligible: boolean;
    harvestChance: number;
    pagesPerDrop: number;
}

const NEUTRAL_CAVE_NODE_HARVEST: Readonly<CaveNodeHarvestOutcome> = Object.freeze({
    eligible: false,
    harvestChance: 0,
    pagesPerDrop: 0,
});

export class SpelunkingCharacterResults {
    playerName: string = "";
    skillLevel: number = 0;
    efficiency: number = 0;
    readonly grandDiscoveryChances: number[];
    readonly caveNodeHarvests: Readonly<CaveNodeHarvestOutcome>[];

    constructor(public readonly playerID: number, tunnels: readonly Tunnel[], chapters: readonly Chapter[]) {
        this.grandDiscoveryChances = tunnels.map(() => 0);
        this.caveNodeHarvests = chapters.map(() => NEUTRAL_CAVE_NODE_HARVEST);
    }
}

export class SpelunkingGrandDiscoveryResults {
    playerName: string = "";
    skillLevel: number = 0;
    readonly chances: number[];

    constructor(tunnels: readonly Tunnel[]) {
        this.chances = tunnels.map(() => 0);
    }
}

interface SpelunkingCaveNodeInputs {
    bubbleProwessMultiplier: number;
    mealProwessPercent: number;
}

interface SpelunkingPlayerCaveNodeInputs {
    playerID: number;
    starSignProwess: number;
}

const getLevelSquareSum = (start: number, count: number): number => {
    const squarePrefix = (level: number): number => level * (level + 1) * (2 * level + 1) / 6;
    return squarePrefix(start + count - 1) - squarePrefix(start - 1);
};

const getWeightedLevelPowerSum = (increment: number, start: number, count: number): number => {
    if (increment === 1) {
        return count * (10 + start) + count * (count - 1) / 2;
    }

    // Directly sum near-one powers to avoid cancellation in the closed form.
    if (Math.abs(increment - 1) < 1e-5) {
        let sum = 0;
        let power = 1;
        for (let offset = 0; offset < count; offset++) {
            sum += (10 + start + offset) * power;
            power *= increment;
        }
        return Math.pow(increment, start) * sum;
    }

    const power = Math.pow(increment, count);
    const geometricSum = (power - 1) / (increment - 1);
    const weightedOffsetSum = (increment - count * power + (count - 1) * power * increment)
        / Math.pow(1 - increment, 2);
    return Math.pow(increment, start) * ((10 + start) * geometricSum + weightedOffsetSum);
};

export class AmberDenomination {
    private readonly imageData: ImageData;

    constructor(
        public readonly tier: number,
        public readonly name: string,
        public readonly valueInBaseAmber: number,
        public readonly upgradeIndex?: number
    ) {
        // Keep each denomination's artwork in the same contain-fit frame as other Spelunking icons.
        this.imageData = Object.freeze({ location: `CaveAmber${tier}`, width: 50, height: 50 });
        Object.freeze(this);
    }

    getImageData(): ImageData {
        return this.imageData;
    }

    formatAmount(baseAmount: number): string {
        // Saved hauls stay in base Amber. All records use the account's current denomination, including zero.
        const amount = baseAmount / this.valueInBaseAmber;
        if (amount > 1e14) {
            return notateNumber(amount, "Big");
        }

        // The game's haul renderer uses rounded millions only above 1e9, not at that exact boundary.
        // Its Big branch makes the higher comma-notation suffixes unreachable here.
        if (amount > 1e9) {
            return `${commaNotation(amount / 1e6)}M`;
        }
        return commaNotation(amount);
    }
}

// Amber upgrades activate these account-wide units. Pink's actual conversion differs from its shop description.
const AMBER_DENOMINATIONS: readonly AmberDenomination[] = Object.freeze([
    new AmberDenomination(0, "Orange Amber", 1),
    new AmberDenomination(1, "Blue Amber", 1e3, 20),
    new AmberDenomination(2, "Green Amber", 1e9, 41),
    new AmberDenomination(3, "Red Amber", 1e21, 51),
    new AmberDenomination(4, "Pink Amber", 1e36, 66),
]);

export interface CollectionSummary {
    found: number;
    missing: number;
    capacity: number;
}

export interface NumberedGrandDiscovery {
    tunnelIndex: number;
    number: number;
    found: boolean;
}

export class Discovery {
    public found: boolean = false;

    // x1 is the object POW factor. x2 is object HP.
    // x3 is the Amber factor, not a fixed drop quantity.
    // x4 enables depth scaling. x5 is its multiplier. x6 is the minimum raw spawn depth.
    constructor(public index: number, public tunnelIndex: number, public data: SpelunkingDiscoveryModel) {
    }

    getImageData(): ImageData {
        const tunnelPrefix = this.tunnelIndex === 0
            ? "_"
            : String.fromCharCode("a".charCodeAt(0) + this.tunnelIndex - 1);
        // IconImage uses contain-fit within this logical frame, not the PNG's natural dimensions.
        return { location: `CaveRock${tunnelPrefix}${this.index}`, width: 50, height: 50 };
    }

    static fromBase(data: SpelunkingDiscoveryModel[], tunnelIndex: number): Discovery[] {
        return data.map((discovery, index) => new Discovery(index, tunnelIndex, discovery));
    }
}

export class Tunnel {
    public loreCompleted: boolean = false;
    // Records and spawn thresholds use raw depth.
    // Run depths and data.bossDepth use displayed depth: raw + 1.
    public bestDepth: number = 0;
    // Biggest haul is Amber kept after exit settlement, including the applicable toll or successful-exit bonus.
    // Destruction can reveal descent holes. Escape ropes allow safe exit, but attacking removes the rope.
    public biggestHaul: number = 0;
    public discoveries: Discovery[];
    public loreBoss: SpelunkingDiscoveryModel;
    public grandDiscoveries: NumberedGrandDiscovery[];

    constructor(
        public index: number,
        public data: SpelunkingTunnelModel,
        private spelunking: Spelunking,
        public accessLoreTunnel: Tunnel | undefined,
        public itemDrops: SpelunkingItemDropModel[]
    ) {
        const objects = data.discoveries;
        // The final object is the Lore boss. Its destruction records Lore, not an ordinary discovery.
        this.loreBoss = objects[objects.length - 1];
        this.discoveries = Discovery.fromBase(objects.slice(0, -1), index);
        this.grandDiscoveries = Array.from({ length: GRAND_DISCOVERIES_PER_TUNNEL }, (_, ordinal) => ({
            tunnelIndex: index,
            number: ordinal + 1,
            found: false,
        }));
    }

    getLoreBossImageData(): ImageData {
        // IconImage uses contain-fit within this logical frame, not the PNG's natural dimensions.
        return { location: `CaveBoss${this.index}`, width: 50, height: 50 };
    }

    get available(): boolean {
        return this.index < this.spelunking.availableTunnelCount;
    }

    get tunnelPowerFactor(): number {
        // Only the first object's x7 supplies the tunnel POW factor. Other x7 values are filler.
        return Number(this.data.discoveries[0].x7);
    }

    get finalDiscovery(): Discovery {
        return this.discoveries[this.discoveries.length - 1];
    }

    get discoveryCount(): number {
        return this.discoveries.reduce((found, discovery) => found + Number(discovery.found), 0);
    }

    get ordinarySummary(): CollectionSummary {
        const found = this.discoveryCount;
        const capacity = this.discoveries.length;
        return { found, missing: capacity - found, capacity };
    }

    get grandSummary(): CollectionSummary {
        const found = this.grandDiscoveries.reduce((total, discovery) => total + Number(discovery.found), 0);
        return { found, missing: GRAND_DISCOVERIES_PER_TUNNEL - found, capacity: GRAND_DISCOVERIES_PER_TUNNEL };
    }

    get grandEligible(): boolean {
        // First destruction records the final ordinary discovery. Each later Grand Discovery is twice as rare.
        return this.available
            && this.spelunking.grandDiscoveryUpgrade.unlocked
            && this.spelunking.grandDiscoveryUpgradeBonus >= 1
            && this.finalDiscovery.found
            && this.grandSummary.missing > 0;
    }

    parse(spelunkingData: unknown[][], discoveredNames: Set<string>): void {
        // Overwrite every saved field, including ownership, so missing or changed saves clear old progress.
        this.loreCompleted = Number(spelunkingData[0]?.[this.index] ?? 0) >= 1;
        this.bestDepth = Number(spelunkingData[1]?.[this.index] ?? 0);
        // Cloudsave serializes very large haul values as strings.
        this.biggestHaul = Number(spelunkingData[2]?.[this.index] ?? 0);
        this.discoveries.forEach(discovery => {
            discovery.found = discoveredNames.has(discovery.data.name);
        });

        const grandFoundCount = Number(spelunkingData[44]?.[this.index] ?? 0);
        this.grandDiscoveries.forEach((discovery, ordinal) => {
            discovery.found = grandFoundCount > ordinal;
        });
    }

    static fromBase(
        data: SpelunkingTunnelBase[],
        spelunking: Spelunking,
        itemDrops: SpelunkingItemDropModel[]
    ): Tunnel[] {
        const tunnels: Tunnel[] = [];
        // Future tunnel slots have no objects.
        data.filter(tunnel => tunnel.data.discoveries.length > 0).forEach(tunnel => {
            tunnels.push(new Tunnel(
                tunnel.index,
                tunnel.data,
                spelunking,
                tunnels[tunnels.length - 1],
                itemDrops.filter(drop => drop.tunnelIndex === tunnel.index)
            ));
        });
        return tunnels;
    }
}

export class ChapterBonus {
    level: number = 0;
    artifactBonus: number = 0;

    constructor(public index: number, public data: ChapterBonusModel) {}

    getBonus(): number {
        // Only marked Journal bonuses receive the Sailing artifact's multiplier.
        const multiplier = this.data.x3 === 1 ? 1 + this.artifactBonus / 100 : 1;
        return multiplier * lavaFunc(this.data.func, this.level, this.data.x1, this.data.x2);
    }

    getEffectLimit(): number | undefined {
        const multiplier = this.data.x3 === 1 ? 1 + this.artifactBonus / 100 : 1;
        if (this.data.func === "decay") {
            return this.data.x1 * multiplier;
        }
        if (this.data.func === "decayMulti") {
            return (1 + this.data.x1) * multiplier;
        }
        return undefined;
    }

    getProgressToEffectLimit(): number | undefined {
        if (this.data.func === "decay" || this.data.func === "decayMulti") {
            return this.level / (this.level + this.data.x2);
        }
        return undefined;
    }
}

export class Chapter {
    bonuses: ChapterBonus[];
    chestPageStacks: Item[] = [];
    playerPageStacks: Item[][] = [];

    constructor(
        public index: number,
        public data: SpelunkingChapterModel,
        public pageItem: Item,
        public gatheringSource: EnemyData
    ) {
        this.bonuses = data.bonuses.map((bonus, index) => new ChapterBonus(index, bonus));
    }

    get name(): string {
        return this.data.name;
    }

    parse(savedLevels: (number | string)[]): void {
        // Three-bonus chapters still occupy four saved Journal slots.
        this.bonuses.forEach(bonus => {
            bonus.level = Number(savedLevels[4 * this.index + bonus.index] ?? 0);
        });
    }

    prepareArtifactBonus(artifactBonus: number): void {
        this.bonuses.forEach(bonus => { bonus.artifactBonus = artifactBonus; });
    }

    preparePageStacks(storage: Storage): void {
        // Retain Storage's individual stacks; pooled pages do not establish read eligibility.
        this.chestPageStacks = storage.chest.filter(item => item.internalName === this.pageItem.internalName);
        this.playerPageStacks = storage.playerStorage.map(
            inventory => inventory.filter(item => item.internalName === this.pageItem.internalName)
        );
    }

    static fromBase(data: SpelunkingChapterBase[], allItems: Item[]): Chapter[] {
        return data.flatMap(chapter => {
            const pageItem = allItems.find(item => item.internalName === `Spelunking${chapter.index}`)!;
            const gatheringSource = EnemyInfo.find(enemy =>
                enemy.details.AFKtype === AFKTypeEnum.Spelunking
                && pageItem.sources.sources?.some(source => source.txtName === enemy.details.Name)
            );
            if (!gatheringSource) return [];
            return [new Chapter(chapter.index, chapter.data, pageItem, gatheringSource)];
        });
    }
}

export interface StaminaMaximumNonUpgradeInputs {
    readonly meritStamina: number;
    readonly companion: number;
    readonly chapterStamina: number;
    readonly masteryStamina: number;
    readonly chapterSpecialty: number;
    readonly highestSpecialty: number;
    readonly fishAdvice: number;
}

interface StaminaMaximumInputs extends StaminaMaximumNonUpgradeInputs {
    upgrade4: number;
    upgrade5: number;
    trackometerStamina: number;
}

export const calculateStaminaMaximum = (
    skillLevel: number,
    inputs: StaminaMaximumInputs,
): number => {
    const level = Math.max(0, skillLevel);
    // Journal Specialty and the talent add flat stamina despite their percentage descriptions.
    const base = 14 + level + inputs.upgrade4 * Math.floor(level / 10)
        + inputs.chapterStamina + inputs.masteryStamina
        + inputs.upgrade5 + inputs.chapterSpecialty + inputs.highestSpecialty;
    // Trackometer, merit and the companion's flat stamina stay outside both multipliers.
    return Math.floor(
        inputs.trackometerStamina + inputs.meritStamina + 10 * inputs.companion
        + base * (1 + inputs.fishAdvice / 100) * (1 + inputs.companion / 100)
    );
};

export const calculateGrandDiscoveryBaseChance = (
    inputs: SpelunkingCharacterMetricInputs,
    skillLevel: number,
    upgrade43Bonus: number,
    upgrade55Bonus: number,
    chapter4Bonus0: number,
    chapter6Bonus1: number,
): number => (
    0.00004
    * (1 + upgrade43Bonus / 100)
    * (1 + inputs.zenithMarketBonus / 100)
    * (1 + chapter4Bonus0 / 100)
    * (1 + inputs.jellyObstructionBonus / 100)
    * (1 + skillLevel * (inputs.mineheadBonus + inputs.sushiBonus) / 100)
    * (1 + inputs.coveBonus / 100)
    * Math.max(1, inputs.grandTalentMultiplier)
    * (1 + upgrade55Bonus / 100)
    * Math.max(1, chapter6Bonus1)
);

export class SpelunkingStamina {
    current: number = 0;
    maximum: number = 0;

    constructor(public playerID: number) {}

    getImageData(): ImageData {
        return { location: 'CaveShopUpg4', width: 34, height: 34 };
    }

    parse(savedStamina: (number | string)[]): void {
        this.current = Number(savedStamina[this.playerID] ?? 0);
    }

    prepareMaximum(skillLevel: number, inputs: StaminaMaximumInputs): void {
        this.maximum = calculateStaminaMaximum(skillLevel, inputs);
    }

    getHoursUntilFull(hourlyRecharge: number): number {
        return Math.max(0, this.maximum - this.current) / hourlyRecharge;
    }
    get eligibleForTeam(): boolean {
        return this.current >= this.maximum / 2;
    }
}

export interface UpgradeSourceBonusInputs {
    spelunkingSkillLevelTotal: number;
    ordinaryDiscoveryCount: number;
    bestDepthTotal: number;
    biggestHaulDigitTotal: number;
    grandDiscoveryCount: number;
    manicTotalDepth: number;
    trackometerLevel: number;
}

export class Upgrade implements EfficiencyUpgrade<SpelunkingResourceType> {
    public level: number = -1;
    public sourceBonus: number = 0;
    public nextCost!: number;
    public costToMax!: number | undefined;
    public costNext10!: number;
    private costInputs: SpelunkingUpgradeCostInputs = { talentDiscount: 1, mealDiscount: 1, retention: 1 };

    get remainingCap(): number | undefined {
        return this.data.maxLevel === UNBOUNDED_UPGRADE_LEVEL
            ? undefined
            : Math.max(0, this.data.maxLevel - this.level);
    }


    constructor(public index: number, public data: SpelunkingUpgradeModel) {
    }
    get purchasedLevel(): number {
        return Math.max(0, this.level);
    }

    get unlocked(): boolean {
        return this.level !== -1;
    }

    getId(): number {
        return this.index;
    }

    getLevel(): number {
        return this.purchasedLevel;
    }

    setLevel(level: number): void {
        this.level = level;
    }

    isUnlocked(): boolean {
        return this.unlocked;
    }

    getName(): string {
        return this.data.name;
    }

    getMaxLevel(): number {
        return this.data.maxLevel === UNBOUNDED_UPGRADE_LEVEL
            ? Number.MAX_SAFE_INTEGER
            : this.data.maxLevel;
    }

    getCostType(): SpelunkingResourceType {
        return "amber";
    }

    getImageData(): ImageData {
        return { location: `CaveShopUpg${this.index}`, width: 34, height: 34 };
    }

    copyUpgrade(): Upgrade {
        const copy = new Upgrade(this.index, this.data);
        copy.level = this.level;
        copy.sourceBonus = this.sourceBonus;
        copy.costInputs = { ...this.costInputs };
        copy.nextCost = this.nextCost;
        copy.costToMax = this.costToMax;
        copy.costNext10 = this.costNext10;
        return copy;
    }

    parse(savedLevel: number | string | undefined): void {
        this.level = Number(savedLevel ?? -1);
        this.sourceBonus = this.getBonus();
    }

    getBonus(): number {
        return this.data.bonusPerLevel * this.purchasedLevel;
    }
    prepareCostQuotes(inputs: SpelunkingUpgradeCostInputs): void {
        this.costInputs = inputs;
        this.nextCost = this.getCost();
        this.costToMax = this.getCostToMax();
        this.costNext10 = this.getCostForNextNLevels();
    }

    getCost(level?: number): number;
    getCost(allUpgrades: EfficiencyUpgrade<SpelunkingResourceType>[], ...args: any[]): number;
    getCost(levelOrUpgrades?: number | EfficiencyUpgrade<SpelunkingResourceType>[]): number {
        const level = typeof levelOrUpgrades === "number" ? levelOrUpgrades : this.level;
        const factor = this.getCostFactor(level, this.costInputs);
        if (level === -1) {
            return factor;
        }
        // Preserve native ShopUpgCost grouping for exact floating-point parity.
        return 0.25 * factor * Math.pow(this.data.costIncrement, level)
            + (Math.pow(level, 2) + 5 * level);
    }

    getCostForNextNLevels(levelCount: number = 10): number {
        const remainingCap = this.remainingCap;
        const purchaseCount = remainingCap === undefined
            ? Math.max(0, levelCount)
            : Math.min(Math.max(0, levelCount), remainingCap);
        let total = 0;
        for (let offset = 0; offset < purchaseCount; offset++) {
            total += this.getCost(this.level + offset);
        }
        return total;
    }

    getCostToMax(): number | undefined {
        const remainingCap = this.remainingCap;
        if (remainingCap === undefined) {
            return undefined;
        }
        if (remainingCap === 0) {
            return 0;
        }

        let total = 0;
        let firstLevel = this.level;
        let normalLevelCount = remainingCap;
        if (this.level === -1) {
            total = this.getCost(-1);
            firstLevel = 0;
            normalLevelCount--;
        }
        if (normalLevelCount === 0) {
            return total;
        }

        const increment = this.data.costIncrement;
        const weightedLevels = getWeightedLevelPowerSum(increment, firstLevel, normalLevelCount);
        const levelSum = normalLevelCount * (2 * firstLevel + normalLevelCount - 1) / 2;
        const levelSquareSum = getLevelSquareSum(firstLevel, normalLevelCount);
        const factor = this.getCostBaseFactor(this.costInputs);
        return total + 0.25 * factor * weightedLevels + levelSquareSum + 5 * levelSum;
    }

    private getCostFactor(level: number, inputs: SpelunkingUpgradeCostInputs): number {
        // Preserve native ShopUpgCost multiplication order for exact floating-point parity.
        let factor = inputs.talentDiscount * inputs.mealDiscount * (10 + level) * inputs.retention
            * this.data.costBase * Math.pow(9.5, this.data.column) * Math.pow(6.3, this.data.x2);
        if (this.index >= 52) {
            factor = 1e7 * factor;
        }
        if (this.index >= 66) {
            factor = 1e9 * factor;
        }
        return factor;
    }

    private getCostBaseFactor(inputs: SpelunkingUpgradeCostInputs): number {
        let factor = inputs.talentDiscount * inputs.mealDiscount * inputs.retention * this.data.costBase
            * Math.pow(9.5, this.data.column) * Math.pow(6.3, this.data.x2);
        if (this.index >= 52) {
            factor = 1e7 * factor;
        }
        if (this.index >= 66) {
            factor = 1e9 * factor;
        }
        return factor;
    }

    getSourceBonus(inputs: UpgradeSourceBonusInputs): number {
        const ownedBonus = this.getBonus();
        switch (this.index) {
            case 0:
                return ownedBonus * inputs.spelunkingSkillLevelTotal;
            case 1:
            case 10:
                return ownedBonus * (1 + 5 * inputs.ordinaryDiscoveryCount / 100);
            case 2:
                return ownedBonus * (2 + inputs.bestDepthTotal / 100);
            case 3:
                return ownedBonus * (1 + 3 * inputs.biggestHaulDigitTotal / 100);
            case 7:
                return 15 + ownedBonus / (250 + ownedBonus) * 45;
            case 8:
                return ownedBonus * (1 + inputs.spelunkingSkillLevelTotal / 100);
            case 9:
                return ownedBonus * (1 + inputs.bestDepthTotal / 100);
            case 19:
                return Math.max(10, 50 - ownedBonus);
            case 25:
                return 1 + ownedBonus;
            case 38:
                return 20 + ownedBonus;
            case 44:
            case 45:
            case 46:
                return ownedBonus * inputs.grandDiscoveryCount;
            case 54:
            case 55:
            case 56:
            case 59:
            case 60:
            case 61:
                return this.getEffectiveBonus(inputs.manicTotalDepth, inputs.trackometerLevel);
            default:
                return ownedBonus;
        }
    }

    updateSourceBonus(inputs: UpgradeSourceBonusInputs): void {
        this.sourceBonus = this.getSourceBonus(inputs);
    }

    getEffectiveBonus(manicTotalDepth: number, trackometerLevel: number): number {
        const bonus = this.getBonus();
        if (this.index >= 54 && this.index <= 56) {
            return bonus * (1 + 5 * manicTotalDepth / 100);
        }
        if (this.index >= 59 && this.index <= 61) {
            return bonus * trackometerLevel;
        }
        return bonus;
    }

    static fromBase = (data: SpelunkingUpgradeBase[]): Upgrade[] => {
        return data.map(upgrade => new Upgrade(upgrade.index, upgrade.data));
    }
}

export class SpelunkingTool {
    constructor(public index: number, public data: SpelunkingToolBase["data"]) {
    }

    isUnlocked(getUpgradeBonus: (index: number) => number): boolean {
        const unlock = this.data.unlock;
        if (unlock.kind === "default") {
            return true;
        }
        if (unlock.kind !== "upgrade" || unlock.upgradeIndex === undefined) {
            return false;
        }
        return getUpgradeBonus(unlock.upgradeIndex) >= (unlock.minimumBonus ?? 0);
    }

    static fromBase = (data: SpelunkingToolBase[]): SpelunkingTool[] =>
        data.map(tool => new SpelunkingTool(tool.index, tool.data));
}

interface SpelunkingElixirUpgradeBonuses {
    owned: number;
    equipmentSlots: number;
    duplicates: number;
    memorizedSlots: number;
    consumptionReduction: number;
}

export class SpelunkingElixirs {
    records: SpelunkingElixirBase[] = [];
    descriptions: string[] = [];
    equippedSlots: number[] = [];
    memorizedIndices: number[] = [];
    ownedCount: number = 0;
    slotLimit: number = 1;
    duplicateLimit: number = 0;
    memorizeLimit: number = 0;
    private upgradeConsumptionReduction: number = 0;
    private chapterConsumptionReduction: number = 0;

    get consumptionReduction(): number {
        return Math.min(0.6, (this.upgradeConsumptionReduction + this.chapterConsumptionReduction) / 100);
    }

    getImageData(index: number): ImageData {
        return { location: `CaveElix${index}`, width: 46, height: 46 };
    }

    init(): void {
        this.records = initSpelunkingElixirRepo();
        this.descriptions = this.records.map((record, index) =>
            record.data.description.replace("{", String(ELIXIR_EFFECT_QUANTITIES[index]))
        );
        this.equippedSlots = [];
        this.memorizedIndices = [];
        this.ownedCount = 0;
        this.slotLimit = 1;
        this.duplicateLimit = 0;
        this.memorizeLimit = 0;
        this.upgradeConsumptionReduction = 0;
        this.chapterConsumptionReduction = 0;
    }

    parse(equippedSlots: (number | string)[], memorizedIndices: (number | string)[],
        upgradeBonuses: SpelunkingElixirUpgradeBonuses): void {
        this.equippedSlots = Array.from({ length: 5 }, (_, index) => Number(equippedSlots[index] ?? -1));
        this.memorizedIndices = memorizedIndices.map(index => Number(index));
        this.ownedCount = Math.round(Math.min(12, upgradeBonuses.owned));
        this.slotLimit = Math.round(Math.min(5, 1 + upgradeBonuses.equipmentSlots));
        this.duplicateLimit = Math.round(Math.min(5, upgradeBonuses.duplicates));
        this.memorizeLimit = Math.round(upgradeBonuses.memorizedSlots);
        this.upgradeConsumptionReduction = upgradeBonuses.consumptionReduction;
        this.chapterConsumptionReduction = 0;
    }

    prepareChapterConsumptionReduction(chapterBonus: number): void {
        this.chapterConsumptionReduction = chapterBonus;
    }
}

export class SpelunkingManic {
    unlocked: boolean = false;
    enabled: boolean = false;
    depthByTunnel: number[] = [];
    readonly staminaCostMultiplier: number = 30;
    private powerBonusValue: number = 0;
    private grandDiscoveryChanceBonusValue: number = 0;
    private efficiencyBonusValue: number = 0;

    get powerBonus(): number {
        return this.powerBonusValue;
    }

    get grandDiscoveryChanceBonus(): number {
        return this.grandDiscoveryChanceBonusValue;
    }

    get efficiencyBonus(): number {
        return this.efficiencyBonusValue;
    }

    get totalDepth(): number {
        return this.depthByTunnel.reduce((total, depth) => Math.round(total + depth), 0);
    }

    parse(enabled: number | string | undefined, depthByTunnel: (number | string)[], unlocked: boolean): void {
        this.enabled = Number(enabled ?? 0) === 1;
        this.depthByTunnel = depthByTunnel.map(depth => Number(depth));
        this.unlocked = unlocked;
    }

    prepareUpgradeBonuses(powerBonus: number, grandDiscoveryChanceBonus: number, efficiencyBonus: number): void {
        this.powerBonusValue = powerBonus;
        this.grandDiscoveryChanceBonusValue = grandDiscoveryChanceBonus;
        this.efficiencyBonusValue = efficiencyBonus;
    }
}

export type OverstimNextLevelEstimate =
    | { status: 'estimated'; hours: number }
    | { status: 'locked' | 'unavailable' | 'ready' | 'pending-update' };

export class SpelunkingOverstim {
    unlocked: boolean = false;
    level: number = 0;
    fill: number = 0;
    fillBonusPercent: number = 0;
    potentialFillPerHour: number = 0;
    nextLevelEstimate: OverstimNextLevelEstimate = { status: 'unavailable' };

    get remainingFill(): number {
        return Math.max(0, this.threshold - this.fill);
    }

    get threshold(): number {
        return 100 * Math.pow(1.3, this.level);
    }

    get bonusPerLevel(): number {
        return 30 + this.upgradeBonus;
    }

    get bonus(): number {
        return this.bonusPerLevel * this.level;
    }

    get amberMultiplier(): number {
        return this.getAmberMultiplierForUpgradeBonus(this.upgradeBonus);
    }

    getAmberMultiplierForUpgradeBonus(upgradeBonus: number): number {
        const bonusPerLevel = 30 + upgradeBonus;
        const bonus = bonusPerLevel * this.level;
        return 1 + upgradeBonus * bonus / 100;
    }

    private upgradeBonus: number = 0;

    parse(level: number | string | undefined, fill: number | string | undefined, upgradeBonus: number): void {
        this.level = Number(level ?? 0);
        this.fill = Number(fill ?? 0);
        this.upgradeBonus = upgradeBonus;
        this.unlocked = upgradeBonus >= 1;
        this.fillBonusPercent = 0;
        this.potentialFillPerHour = 0;
        this.nextLevelEstimate = { status: 'unavailable' };
    }

    preparePotentialFillRate(fillBonusPercent: number, totalHourlyRecharge: number): void {
        this.fillBonusPercent = fillBonusPercent;
        this.potentialFillPerHour = this.unlocked
            ? totalHourlyRecharge * (1 + fillBonusPercent / 100)
            : 0;
    }

    prepareNextLevelEstimate(stamina: readonly SpelunkingStamina[], hourlyRecharge: number): void {
        this.nextLevelEstimate = { status: 'unavailable' };
        if (!this.unlocked) {
            this.nextLevelEstimate = { status: 'locked' };
            return;
        }

        let remainingFill = this.remainingFill;
        if (remainingFill <= 0) {
            this.nextLevelEstimate = { status: 'ready' };
            return;
        }

        const fillMultiplier = 1 + this.fillBonusPercent / 100;
        // Saved excess transfers once on a qualifying game update, even without more recharge.
        for (const characterStamina of stamina) {
            remainingFill -= fillMultiplier * Math.max(0, characterStamina.current - characterStamina.maximum);
        }
        if (remainingFill <= 0) {
            this.nextLevelEstimate = { status: 'pending-update' };
            return;
        }
        if (stamina.length === 0 || hourlyRecharge <= 0) {
            return;
        }

        const fullStaminaTimes = stamina
            .map(characterStamina => characterStamina.getHoursUntilFull(hourlyRecharge))
            .sort((left, right) => left - right);
        let elapsedHours = 0;
        let activeFillPerHour = 0;
        for (const fullStaminaTime of fullStaminaTimes) {
            const intervalFill = activeFillPerHour * (fullStaminaTime - elapsedHours);
            if (activeFillPerHour > 0 && remainingFill <= intervalFill) {
                this.nextLevelEstimate = {
                    status: 'estimated',
                    hours: elapsedHours + remainingFill / activeFillPerHour,
                };
                return;
            }
            remainingFill -= intervalFill;
            elapsedHours = fullStaminaTime;
            activeFillPerHour += fillMultiplier * hourlyRecharge;
        }

        this.nextLevelEstimate = {
            status: 'estimated',
            hours: elapsedHours + remainingFill / activeFillPerHour,
        };
    }
}

export class SpelunkingTrackometer {
    level: number = 0;
    fill: number = 0;
    unlocked: boolean = false;
    private staminaExpBonusValue: number = 0;
    private amberBonusValue: number = 0;
    private maxStaminaBonusValue: number = 0;

    get staminaExpBonus(): number {
        return this.staminaExpBonusValue;
    }

    get amberBonus(): number {
        return this.amberBonusValue;
    }

    get maxStaminaBonus(): number {
        return this.maxStaminaBonusValue;
    }

    get threshold(): number {
        return 1000 * Math.pow(1.5, this.level);
    }

    parse(level: number | string | undefined, fill: number | string | undefined, unlocked: boolean): void {
        this.level = Number(level ?? 0);
        this.fill = Number(fill ?? 0);
        this.unlocked = unlocked;
    }

    prepareUpgradeBonuses(staminaExpBonus: number, amberBonus: number, maxStaminaBonus: number): void {
        this.staminaExpBonusValue = staminaExpBonus;
        this.amberBonusValue = amberBonus;
        this.maxStaminaBonusValue = maxStaminaBonus;
    }
}

export class SpelunkingAutomaticToolUse {
    fullClearSetting: boolean = false;
    eligible: boolean = false;

    parse(fullClearSetting: number | string | undefined, accountProgress: number | string | undefined,
        autoButtonBonus: number, gemPurchaseCount: number | string | undefined): void {
        this.fullClearSetting = Number(fullClearSetting ?? 0) === 1;
        this.eligible = (autoButtonBonus >= 1 || Number(gemPurchaseCount ?? 0) > 0)
            && Number(accountProgress ?? 0) >= 15;
    }
}

export interface SpelunkingPowerUpgradeBonuses {
    readonly upgrade0: number;
    readonly upgrade1: number;
    readonly upgrade2: number;
    readonly upgrade3: number;
    readonly upgrade14: number;
    readonly upgrade15: number;
    readonly upgrade16: number;
    readonly upgrade17: number;
    readonly upgrade46: number;
    readonly upgrade54: number;
}

export interface SpelunkingPowerChapterInputs {
    readonly chapter1Bonus2: number;
    readonly chapter5Bonus0: number;
    readonly chapter4Bonus2: number;
    readonly chapter6Bonus2: number;
}

export interface SpelunkingAmberUpgradeBonuses {
    readonly upgrade7: number;
    readonly upgrade8: number;
    readonly upgrade9: number;
    readonly upgrade10: number;
    readonly upgrade20: number;
    readonly upgrade21: number;
    readonly upgrade41: number;
    readonly upgrade44: number;
    readonly upgrade51: number;
    readonly upgrade60: number;
    readonly upgrade67: number;
}

export interface SpelunkingAmberChapterInputs {
    readonly overstimAmberMultiplier: number;
    readonly chapter1Bonus3: number;
    readonly chapter5Bonus1: number;
    readonly chapter4Bonus1: number;
}

export interface SpelunkingRechargeLabels {
    readonly additive: {
        readonly upgrade: string;
        readonly alchemyBubble: string;
        readonly chapterThree: string;
        readonly chapterSix: string;
        readonly skillMastery: string;
        readonly card: string;
    };
    readonly multiplier: {
        readonly meritocracy: string;
        readonly legendTalent: string;
        readonly royalArmory: string;
        readonly sushi: string;
    };
}

export interface SpelunkingRechargeNonUpgradeInputs {
    readonly additive: {
        readonly alchemyBubble: number;
        readonly chapterThree: number;
        readonly chapterSix: number;
        readonly skillMastery: number;
        readonly card: number;
    };
    readonly multiplier: {
        readonly meritocracy: number;
        readonly legendTalent: number;
        readonly royalArmory: number;
        readonly sushi: number;
    };
}

const SPELUNKING_MULTI_GROUP: PoolDisplayGroup = { id: "multipliers", label: "Multipliers" };
const SPELUNKING_ADDITIVE_GROUP: PoolDisplayGroup = { id: "additive", label: "Additive Bonuses" };

/** Pure, upgrade-parameterized Spelunking Persistent Power breakdown builder. */
export const buildPersistentPowerBreakdown = (
    inputs: SpelunkingPowerInputs,
    upgrades: SpelunkingPowerUpgradeBonuses,
    chapters: SpelunkingPowerChapterInputs,
): StatBreakdown => {
    const chapterCompanionSubPools: ContributionPool[] = [
        {
            id: "spelunking.power.chapterBase",
            label: "Base",
            kind: "base",
            contributors: [baseContributor("spelunking.power.chapterBase1", "Base", 1)],
        },
        {
            id: "spelunking.power.chaptersAndCompanion",
            label: "Chapters & Companion",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.power.chapter1", "Spelunking Lore — Chapter 2 Power", Math.max(1, chapters.chapter1Bonus2), { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.chapter5", "Spelunking Lore — Chapter 6 Power", Math.max(1, chapters.chapter5Bonus0), { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.chapter4", "Spelunking Lore — Chapter 5 Power", Math.max(1, chapters.chapter4Bonus2), { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.chapter6", "Spelunking Lore — Chapter 7 Power", Math.max(1, chapters.chapter6Bonus2), { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.companion143", "Companion — Spelunking Power", Math.max(1, inputs.companionBonus), { sourceDomain: "companions" }),
            ],
        },
    ];

    const multiplierSubPools: ContributionPool[] = [
        {
            id: "spelunking.power.multiBase",
            label: "Base",
            kind: "base",
            contributors: [baseContributor("spelunking.power.multiBase1", "Base", 1)],
        },
        {
            id: "spelunking.power.earlyMultipliers",
            label: "Multipliers",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.power.summoning27", "Summoning — Spelunking Power", 1 + inputs.summoningWinnerBonus / 100, { sourceDomain: "summoning" }),
                multiplierContributor("spelunking.power.sushi20", "Sushi Station — Spelunking Power", 1 + inputs.sushiBonus / 100, { sourceDomain: "sushi" }),
                multiplierContributor("spelunking.power.clamworks11", "Clamworks — Spelunking Power", 1 + inputs.clamWorkReward, { sourceDomain: "clamworks" }),
                multiplierContributor("spelunking.power.crucible", "Breeding Crucible — Spelunking Power", 30 * inputs.crucibleReward3 + 50 * inputs.crucibleReward8 + 1, { sourceDomain: "breeding" }),
                multiplierContributor("spelunking.power.menagerie22", "Menagerie — Spelunking Power", inputs.menagerieMultiplier, { sourceDomain: "menagerie" }),
                multiplierContributor("spelunking.power.oreMunch12", "Ore Munchers — Lunarite Pizza with Extra Zs", 1 + inputs.oreMunch12Bonus / 100, { sourceDomain: "oreMunchers" }),
                multiplierContributor("spelunking.power.jelly38", "Jelly Operator — Sody Can", 1 + inputs.jellyObstruction38 / 100, { sourceDomain: "jellyOperator" }),
                multiplierContributor("spelunking.power.jelly21", "Jelly Operator — Wiltrose", 1 + inputs.jellyObstruction21 / 100, { sourceDomain: "jellyOperator" }),
                multiplierContributor("spelunking.power.button6", "The Button — Spelunking Power", 1 + inputs.buttonBonus / 100, { sourceDomain: "button" }),
                multiplierContributor("spelunking.power.merit48", "World 7 Merit — Spelunking Power", 1 + (15 * inputs.meritLevel) / 100, { sourceDomain: "taskBoard" }),
                multiplierContributor("spelunking.power.gemShop43", "Gem Shop — Spelunking Power", Math.max(1, Math.pow(2, inputs.gemPurchaseCount)), { sourceDomain: "gemShop" }),
            ],
        },
        {
            id: "spelunking.power.chaptersGroup",
            label: "Chapters & Companion",
            kind: "multiply",
            subPools: chapterCompanionSubPools,
            contributors: [],
        },
        {
            id: "spelunking.power.midMultipliers",
            label: "Multipliers",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.power.upgrade1", "Spelunking Upgrade — Power Multi I", 1 + upgrades.upgrade1 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.dancingCoral1", "Dancing Coral — Spelunking Power", 1 + inputs.dancingCoralBonus / 100, { sourceDomain: "dancingCoral" }),
            ],
        },
        {
            id: "spelunking.power.accountAdditive",
            label: "Crop Scientist, Slab, Totalizer & Meal",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "addPercent",
            percentMode: "factor",
            reductionOrder: "right",
            contributors: [
                percentContributor("spelunking.power.cropScientist", "Farming — Crop Scientist", inputs.cropScientistBonus, { sourceDomain: "farming" }),
                percentContributor("spelunking.power.slab", "Slab — Spelunking Power", inputs.slabBonus, { sourceDomain: "slab" }),
                percentContributor("spelunking.power.totalizer", "Worship Totalizer — Spelunking Power", inputs.totalizerBonus, { sourceDomain: "worship" }),
                percentContributor("spelunking.power.meal", "Cooking Meal — Spelunking Power", inputs.mealBonus, { sourceDomain: "cooking" }),
            ],
        },
        {
            id: "spelunking.power.lateMultipliers",
            label: "Multipliers",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.power.upgrade2", "Spelunking Upgrade — Power Multi II", 1 + upgrades.upgrade2 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.accountBonus", "Account — Spelunking Power", 1 + inputs.accountPowerBonus / 100, { sourceDomain: "account" }),
                multiplierContributor("spelunking.power.upgrade3", "Spelunking Upgrade — Power Multi III", 1 + upgrades.upgrade3 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.sticker6", "Farming Sticker — Spelunking Power", 1 + inputs.stickerBonus / 100, { sourceDomain: "farming" }),
                multiplierContributor("spelunking.power.palette13", "Gaming Palette — Spelunking Power", 1 + inputs.paletteBonus / 100, { sourceDomain: "gaming" }),
                multiplierContributor("spelunking.power.upgrade46", "Spelunking Upgrade — Power Multi IV", 1 + upgrades.upgrade46 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.power.upgrade54", "Spelunking Upgrade — Manic Power", 1 + upgrades.upgrade54 / 100, { sourceDomain: "spelunking" }),
            ],
        },
        {
            id: "spelunking.power.exoticCard",
            label: "Exotic Market & Card",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "addPercent",
            percentMode: "factor",
            contributors: [
                percentContributor("spelunking.power.exotic42", "Farming Exotic Market — Spelunking Power", inputs.exoticMarketBonus, { sourceDomain: "farming" }),
                percentContributor("spelunking.power.cardW7a5", "Card — Spelunking Power", Math.min(4 * inputs.cardLevel, 30), { sourceDomain: "cards", cap: 30 }),
            ],
        },
        {
            id: "spelunking.power.shopPowerGroup",
            label: "Spelunking Shop Power Group",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "addPercent",
            percentMode: "factor",
            reductionOrder: "right",
            contributors: [
                percentContributor("spelunking.power.upgrade14", "Spelunking Upgrade — Shop Power I", upgrades.upgrade14, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.power.upgrade15", "Spelunking Upgrade — Shop Power II", upgrades.upgrade15, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.power.upgrade16", "Spelunking Upgrade — Shop Power III", upgrades.upgrade16, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.power.upgrade17", "Spelunking Upgrade — Shop Power IV", upgrades.upgrade17, { sourceDomain: "spelunking" }),
            ],
        },
    ];

    return createStatBreakdown({
        id: "spelunking.persistentPower",
        name: "Spelunking Power",
        format: "number",
        pools: [
            {
                id: "spelunking.power.base",
                label: "Base Power",
                kind: "base",
                contributors: [
                    baseContributor("spelunking.power.base1", "Base Power", 1, { maxed: true }),
                    flatContributor("spelunking.power.upgrade0", "Spelunking Upgrade — Base Power", upgrades.upgrade0, { sourceDomain: "spelunking" }),
                ],
            },
            {
                id: "spelunking.power.multipliers",
                label: "Multipliers",
                kind: "multiply",
                subPools: multiplierSubPools,
                contributors: [],
            },
        ],
    });
};

/** Pure, upgrade-parameterized Spelunking Saved Amber Gain breakdown builder. */
export const buildSavedAmberBreakdown = (
    inputs: SpelunkingAmberInputs,
    upgrades: SpelunkingAmberUpgradeBonuses,
    chapters: SpelunkingAmberChapterInputs,
): StatBreakdown => createStatBreakdown({
    id: "spelunking.savedAmberGain",
    name: "Amber Gain Multiplier",
    format: "multiplier",
    suffix: "x",
    pools: [
        {
            id: "spelunking.amber.base",
            label: "Base Amber Multiplier",
            kind: "base",
            contributors: [
                baseContributor("spelunking.amber.base1", "Base", 1, { maxed: true }),
                flatContributor("spelunking.amber.upgrade67", "Spelunking Upgrade — Base Amber", 14 * upgrades.upgrade67, { sourceDomain: "spelunking" }),
            ],
        },
        {
            id: "spelunking.amber.earlyMultipliers",
            label: "Multipliers",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.amber.arcade55", "Arcade — Amber Gain", 1 + inputs.arcadeBonus / 100, { sourceDomain: "arcade" }),
                multiplierContributor("spelunking.amber.sushi28", "Sushi Station — Amber Gain", 1 + inputs.sushiBonus / 100, { sourceDomain: "sushi" }),
            ],
        },
        {
            id: "spelunking.amber.accountAdditive",
            label: "Account Amber Bonuses",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "addPercent",
            percentMode: "factor",
            contributors: [
                percentContributor("spelunking.amber.cropScientist", "Farming — Crop Scientist", inputs.cropScientistBonus, { sourceDomain: "farming" }),
                compositeContributor(
                    "spelunking.amber.lampStampVialMeal",
                    "Lamp, Stamp, Vial & Meal",
                    "addPercent",
                    [
                        percentContributor("spelunking.amber.lamp", "Hole Lamp — Amber Gain", inputs.lampBonus, { sourceDomain: "hole" }),
                        percentContributor("spelunking.amber.stamp", "Stamps — Amber Gain", inputs.stampBonus, { sourceDomain: "stamps" }),
                        percentContributor("spelunking.amber.vial", "Alchemy Vial — Amber Gain", inputs.vialBonus, { sourceDomain: "alchemy" }),
                        percentContributor("spelunking.amber.meal", "Cooking Meal — Amber Gain", inputs.mealBonus, { sourceDomain: "cooking" }),
                    ],
                    sumContributors,
                    { transparent: true },
                ),
            ],
        },
        {
            id: "spelunking.amber.dancingCoral",
            label: "Dancing Coral",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.amber.dancingCoral2", "Dancing Coral — Amber Gain", 1 + inputs.dancingCoralBonus / 100, { sourceDomain: "dancingCoral" }),
            ],
        },
        {
            id: "spelunking.amber.cardW7a7",
            label: "Card Amber Bonus",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "addPercent",
            percentMode: "factor",
            contributors: [
                percentContributor("spelunking.amber.cardBase", "Card — Amber Gain (Base)", Math.min(5 * inputs.cardLevel, 40), { sourceDomain: "cards", cap: 40 }),
                percentContributor("spelunking.amber.cardExtra", "Card — Amber Gain (Bonus)", Math.min(10 * inputs.cardLevel, 100), { sourceDomain: "cards", cap: 100 }),
            ],
        },
        {
            id: "spelunking.amber.summoning",
            label: "Summoning",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.amber.summoning28", "Summoning — Amber Gain", 1 + inputs.summoningWinnerBonus / 100, { sourceDomain: "summoning" }),
            ],
        },
        {
            id: "spelunking.amber.shopUpgradesAdditive",
            label: "Spelunking Shop Amber Group",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "addPercent",
            percentMode: "factor",
            reductionOrder: "right",
            contributors: [
                percentContributor("spelunking.amber.upgrade7", "Spelunking Upgrade — Amber Gain I", upgrades.upgrade7, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.amber.upgrade20", "Spelunking Upgrade — Amber Gain II", upgrades.upgrade20, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.amber.upgrade41", "Spelunking Upgrade — Amber Gain III", upgrades.upgrade41, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.amber.upgrade51", "Spelunking Upgrade — Amber Gain IV", upgrades.upgrade51, { sourceDomain: "spelunking" }),
            ],
        },
        {
            id: "spelunking.amber.lateMultipliers",
            label: "Multipliers",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.amber.overstim", "Spelunking — Overstim Amber", chapters.overstimAmberMultiplier, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.mastery", "Rift — Skill Mastery Amber", 1 + inputs.masteryAmberPercent / 100, { sourceDomain: "rift" }),
                multiplierContributor("spelunking.amber.upgrade44", "Spelunking Upgrade — Amber Multi I", 1 + upgrades.upgrade44 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.upgrade8", "Spelunking Upgrade — Amber Multi II", 1 + upgrades.upgrade8 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.upgrade60", "Spelunking Upgrade — Trackometer Amber", 1 + upgrades.upgrade60 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.tomeEpilogue4", "Tome Epilogue — Amber Gain", 1 + inputs.loreEpilogueBonus / 100, { sourceDomain: "tome" }),
                multiplierContributor("spelunking.amber.chapter1", "Spelunking Lore — Chapter 2 Amber", Math.max(1, chapters.chapter1Bonus3), { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.chapter5", "Spelunking Lore — Chapter 6 Amber", Math.max(1, chapters.chapter5Bonus1), { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.chapter4", "Spelunking Lore — Chapter 5 Amber", Math.max(1, chapters.chapter4Bonus1), { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.exotic43", "Farming Exotic Market — Amber Gain", 1 + inputs.exoticMarketBonus / 100, { sourceDomain: "farming" }),
                multiplierContributor("spelunking.amber.upgrade9", "Spelunking Upgrade — Amber Multi III", 1 + upgrades.upgrade9 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.upgrade10", "Spelunking Upgrade — Amber Multi IV", 1 + upgrades.upgrade10 / 100, { sourceDomain: "spelunking" }),
                multiplierContributor("spelunking.amber.upgrade21", "Spelunking Upgrade — Deep Pockets Amber", 1 + upgrades.upgrade21 / 150, { sourceDomain: "spelunking" }),
            ],
        },
    ],
});

/** Pure, upgrade-parameterized Spelunking Hourly Stamina Recharge breakdown builder. */
export const buildHourlyRechargeBreakdown = (
    inputs: SpelunkingRechargeNonUpgradeInputs,
    upgrade5Bonus: number,
    labels: SpelunkingRechargeLabels,
    baseHourlyRecharge: number = 5,
): StatBreakdown => createStatBreakdown({
    id: "spelunking.hourlyRecharge",
    name: "Stamina Recharge Rate",
    format: "ratePerHour",
    suffix: " / hr",
    pools: [
        {
            id: "spelunking.recharge.base",
            label: "Base",
            kind: "base",
            contributors: [baseContributor("spelunking.recharge.base5", "Base Recharge Rate", baseHourlyRecharge, { maxed: true })],
        },
        {
            id: "spelunking.recharge.multipliers",
            label: "Multipliers",
            displayGroup: SPELUNKING_MULTI_GROUP,
            kind: "multiply",
            contributors: [
                multiplierContributor("spelunking.recharge.meritocracy", `Meritocracy — ${labels.multiplier.meritocracy}`, inputs.multiplier.meritocracy, { sourceDomain: "meritocraty" }),
                multiplierContributor("spelunking.recharge.legendTalent", `Legend Talent — ${labels.multiplier.legendTalent}`, inputs.multiplier.legendTalent, { sourceDomain: "legendTalents" }),
                multiplierContributor("spelunking.recharge.royalArmory", `Royal Armory — ${labels.multiplier.royalArmory}`, inputs.multiplier.royalArmory, { sourceDomain: "royalArmory" }),
                multiplierContributor("spelunking.recharge.sushi", `Sushi Station — ${labels.multiplier.sushi}`, inputs.multiplier.sushi, { sourceDomain: "sushi" }),
            ],
        },
        {
            id: "spelunking.recharge.additive",
            label: "Additive Bonuses",
            displayGroup: SPELUNKING_ADDITIVE_GROUP,
            kind: "addPercent",
            percentMode: "factor",
            contributors: [
                percentContributor("spelunking.recharge.upgrade5", `Spelunking Upgrade — ${labels.additive.upgrade}`, upgrade5Bonus, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.recharge.alchemyBubble", `Alchemy Bubble — ${labels.additive.alchemyBubble}`, inputs.additive.alchemyBubble, { sourceDomain: "alchemy" }),
                percentContributor("spelunking.recharge.chapterThree", `Spelunking Lore — ${labels.additive.chapterThree}`, inputs.additive.chapterThree, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.recharge.chapterSix", `Spelunking Lore — ${labels.additive.chapterSix}`, inputs.additive.chapterSix, { sourceDomain: "spelunking" }),
                percentContributor("spelunking.recharge.skillMastery", `Rift — ${labels.additive.skillMastery}`, inputs.additive.skillMastery, { sourceDomain: "rift" }),
                percentContributor("spelunking.recharge.card", `Card — ${labels.additive.card}`, inputs.additive.card, { sourceDomain: "cards", cap: 20 }),
            ],
        },
    ],
});

export class Spelunking extends Domain implements EfficiencyDomain<SpelunkingResourceType> {
    tunnels: Tunnel[] = []
    chapters: Chapter[] = []
    upgrades: Upgrade[] = []
    tools: SpelunkingTool[] = [];
    elixirs: SpelunkingElixirs = new SpelunkingElixirs();
    manic: SpelunkingManic = new SpelunkingManic();
    overstim: SpelunkingOverstim = new SpelunkingOverstim();
    trackometer: SpelunkingTrackometer = new SpelunkingTrackometer();
    automaticToolUse: SpelunkingAutomaticToolUse = new SpelunkingAutomaticToolUse();
    stamina: SpelunkingStamina[] = []
    persistentPower: number = 1;
    persistentPowerBreakdown: StatBreakdown = createStatBreakdown({
        id: "spelunking.persistentPower",
        name: "Spelunking Power",
        format: "number",
        pools: [{ id: "base", label: "Base", kind: "base", contributors: [baseContributor("base", "Base", 1)] }],
    });
    savedAmberGainMultiplier: number = 1;
    savedAmberGainBreakdown: StatBreakdown = createStatBreakdown({
        id: "spelunking.savedAmberGain",
        name: "Amber Gain Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [{ id: "base", label: "Base", kind: "base", contributors: [baseContributor("base", "Base", 1)] }],
    });
    characters: SpelunkingCharacterResults[] = [];
    grandDiscovery: SpelunkingGrandDiscoveryResults = new SpelunkingGrandDiscoveryResults([]);
    dailyReadLimit: number = 5;
    dailyReadsUsed: number = 0;
    readonly baseHourlyRecharge: number = 5;
    rechargeLabels!: SpelunkingRechargeLabels;
    settledPowerInputs?: SpelunkingPowerInputs;
    settledAmberInputs?: SpelunkingAmberInputs;
    settledRechargeInputs?: SpelunkingRechargeNonUpgradeInputs;
    private settledCharacterMetricInputs?: SpelunkingCharacterMetricInputs;
    private settledGrandCharacterSkillLevel: number = 0;
    private settledStaminaMaximumInputs?: StaminaMaximumNonUpgradeInputs;
    private settledStaminaPlayers: readonly { playerID: number; skillLevel: number }[] = [];
    private lastSourceBonusInputs: UpgradeSourceBonusInputs = {
        spelunkingSkillLevelTotal: 0,
        ordinaryDiscoveryCount: 0,
        bestDepthTotal: 0,
        biggestHaulDigitTotal: 0,
        grandDiscoveryCount: 0,
        manicTotalDepth: 0,
        trackometerLevel: 0,
    };
    hourlyRechargeBreakdown: StatBreakdown = createStatBreakdown({
        id: "spelunking.hourlyRecharge",
        name: "Stamina Recharge Rate",
        format: "ratePerHour",
        suffix: " / hr",
        pools: [{ id: "base", label: "Base", kind: "base", contributors: [baseContributor("base", "Base", 5)] }],
    });
    hourlyRecharge: number = this.baseHourlyRecharge;
    private mineheadDepthChargeCellLevel = 0;

    getMineheadDepthChargeCellLevel(): number {
        return this.mineheadDepthChargeCellLevel;
    }
    get trackometerLevel(): number {
        return this.trackometer.level;
    }

    set trackometerLevel(level: number) {
        this.trackometer.level = level;
    }

    get dailyReadsRemaining(): number {
        return Math.max(0, this.dailyReadLimit - this.dailyReadsUsed);
    }

    getHoursUntilAllFull(): number {
        let hoursUntilAllFull = 0;
        for (const stamina of this.stamina) {
            hoursUntilAllFull = Math.max(hoursUntilAllFull, stamina.getHoursUntilFull(this.hourlyRecharge));
        }
        return hoursUntilAllFull;
    }

    ownedAmber: number = 0;
    exaltedStampFragments: number = 0;
    prismaBubblesFound: number = 0;
    exaltDropChanceDenominator: number = 60;
    prismaDropChanceDenominator: number = 100;
    deepPocketsMultiplier: number = 1;
    spelunkingSkillLevelTotal: number = 0;
    bestDepthTotal: number = 0;
    biggestHaulDigitTotal: number = 0;
    grandDiscoveryCount: number = 0;
    grandDiscoveryUpgrade!: Upgrade;
    ownedEpilogueCount: number = 0;
    private readonly researchExpEpilogue = initTomeEpilogueBonusRepo().find(bonus => bonus.index === 7)!;
    amber!: SpelunkingRewardLabelModel;
    // Destruction rewards are not discoveries or fixed drops. Bling bags only present the generated loot.
    sharedDestructionDrops: {
        data: SpelunkingRewardLabelModel;
        itemDrop?: SpelunkingItemDropModel;
        unlockUpgrade?: Upgrade;
    }[] = [];

    get currentAmberDenomination(): AmberDenomination {
        // The highest active unit applies to every haul, regardless of the recorded amount.
        for (let index = AMBER_DENOMINATIONS.length - 1; index > 0; index--) {
            const denomination = AMBER_DENOMINATIONS[index];
            if (denomination.upgradeIndex !== undefined && this.getUpgradeBonus(denomination.upgradeIndex) >= 1) {
                return denomination;
            }
        }
        return AMBER_DENOMINATIONS[0];
    }

    get bestUnlockedTool(): SpelunkingTool {
        let bestTool = this.tools[0];
        for (const tool of this.tools) {
            if (tool.index <= 4 && tool.isUnlocked(index => this.getUpgradeBonus(index))) {
                bestTool = tool;
            }
        }
        return bestTool;
    }

    get availableTunnelCount(): number {
        let availableCount = 1;
        // The highest scanned Lore completion grants access. The final released tunnel cannot unlock another.
        for (let position = 0; position < this.tunnels.length - 1; position++) {
            const tunnel = this.tunnels[position];
            if (tunnel.loreCompleted) {
                availableCount = Math.max(availableCount, tunnel.index + 2);
            }
        }
        return availableCount;
    }

    get grandDiscoveryUpgradeBonus(): number {
        // The effective Grand gate uses purchased levels, which clamp negative saved levels to zero.
        return this.grandDiscoveryUpgrade.data.bonusPerLevel * this.grandDiscoveryUpgrade.purchasedLevel;
    }


    get ordinarySummary(): CollectionSummary {
        const found = this.getTotalDiscoveries();
        const capacity = this.tunnels.reduce((total, tunnel) => total + tunnel.discoveries.length, 0);
        return { found, missing: capacity - found, capacity };
    }

    get grandSummary(): CollectionSummary {
        const found = this.tunnels.reduce((total, tunnel) => total + tunnel.grandSummary.found, 0);
        const capacity = this.tunnels.length * GRAND_DISCOVERIES_PER_TUNNEL;
        return { found, missing: capacity - found, capacity };
    }

    getDeepestDelveDepth(): number {
        return Math.max(0, ...this.tunnels.map(tunnel => tunnel.bestDepth));
    }

    getBiggestDelveHaul(): number {
        return Math.max(0, ...this.tunnels.map(tunnel => tunnel.biggestHaul));
    }

    getTotalShopUpgradeLevels(): number {
        return this.upgrades.reduce((total, upgrade) => total + Math.max(0, upgrade.level), 0);
    }

    getUpgradeBonus(index: number): number {
        return this.upgrades.find(upgrade => upgrade.index === index)?.getBonus() ?? 0;
    }
    prepareUpgradePrices(inputs: SpelunkingUpgradeCostInputs): void {
        for (const upgrade of this.upgrades) {
            upgrade.prepareCostQuotes(inputs);
        }
    }

    canAffordUpgrade(upgrade: EfficiencyUpgrade<SpelunkingResourceType>, cost?: number): boolean {
        const quote = cost ?? upgrade.getCost(this.upgrades);
        return this.ownedAmber >= quote;
    }

    getSourceBonusInputs(): Readonly<UpgradeSourceBonusInputs> {
        return this.lastSourceBonusInputs;
    }

    getResourceCount(resourceType: SpelunkingResourceType): number {
        return resourceType === "amber" ? this.ownedAmber : 0;
    }

    getResourceImageData(_resourceType: SpelunkingResourceType): ImageData {
        return this.currentAmberDenomination.getImageData();
    }

    copyUpgrade(upgrade: EfficiencyUpgrade<SpelunkingResourceType>): EfficiencyUpgrade<SpelunkingResourceType> {
        return upgrade.copyUpgrade();
    }

    recalculateUpgrades(upgrades: EfficiencyUpgrade<SpelunkingResourceType>[]): void {
        const shopUpgrades = upgrades as Upgrade[];
        for (const upgrade of shopUpgrades) {
            upgrade.updateSourceBonus(this.lastSourceBonusInputs);
        }
    }

    getResources(): Record<SpelunkingResourceType, number> {
        return { amber: this.ownedAmber };
    }

    getResourceTypes(): Record<string, SpelunkingResourceType> {
        return { Amber: "amber" };
    }

    getResourceGeneralName(): string {
        return "Amber";
    }

    getAdditionalCostArgs(): any[] {
        return [];
    }

    getTotalDiscoveries(): number {
        return this.tunnels.reduce((total, tunnel) => total + tunnel.discoveryCount, 0);
    }

    getResearchExpEpilogueBonus(tome: Tome, grimoire: Grimoire, equipmentSets: EquipmentSets): number {
        const epilogue = this.researchExpEpilogue;
        if (!(this.ownedEpilogueCount > epilogue.index)) {
            return 0;
        }

        const score = tome.getHighestScore();
        const grimoireBonus = grimoire.getUpgradeBonus(17);
        const trollSetBonus = equipmentSets.getSetBonus("TROLL_SET", true);
        const scoreBlocks = Math.floor(Math.max(0, score - epilogue.data.x1) / 100);
        const scorePower = Math.pow(scoreBlocks, 0.7);
        return (1 + (grimoireBonus + trollSetBonus) / 100)
            * epilogue.data.x0 * Math.max(0, scorePower / (25 + scorePower));
    }

    getRawKeys(): RawData[] {
        // Account slot 410 records successful Journal reads in the saved daily period.
        return [
            { key: "Spelunk", perPlayer: false, default: [] },
            { key: "OptLacc", perPlayer: false, default: [] },
            { key: "GemItemsPurchased", perPlayer: false, default: [] },
        ]
    }


    /** Prepare neutral catalogue state before save parsing; calculation updates replace account-derived values. */
    init(allItems: Item[], charCount: number, repositories: StaticRepositories) {
        this.persistentPower = 1;
        this.savedAmberGainMultiplier = 1;
        this.chapters = Chapter.fromBase(initSpelunkingChapterRepo(), allItems);
        this.upgrades = Upgrade.fromBase(initSpelunkingUpgradeRepo());
        this.tools = SpelunkingTool.fromBase(initSpelunkingToolRepo());
        this.elixirs.init();
        this.manic = new SpelunkingManic();
        this.overstim = new SpelunkingOverstim();
        this.trackometer = new SpelunkingTrackometer();
        this.automaticToolUse = new SpelunkingAutomaticToolUse();
        const metadata = initSpelunkingMetadataRepo()[0].data;
        this.amber = metadata.rewardLabels.find(label => label.dropCode === "_")!;
        this.sharedDestructionDrops = metadata.rewardLabels
            .filter(label => label.dropCode !== "_" && !metadata.itemDrops.some(
                drop => drop.dropCode === label.dropCode && drop.tunnelIndex !== undefined
            ))
            .map(label => {
                // Non-item rewards can genuinely lack item and shop-gate metadata.
                const itemDrop = metadata.itemDrops.find(drop => drop.dropCode === label.dropCode);
                return {
                    data: label,
                    itemDrop,
                    unlockUpgrade: itemDrop?.unlockUpgradeIndex !== undefined
                        ? this.upgrades[itemDrop.unlockUpgradeIndex]
                        : undefined,
                };
            });
        this.grandDiscoveryUpgrade = this.upgrades[GRAND_DISCOVERY_UPGRADE_INDEX];
        this.tunnels = Tunnel.fromBase(initSpelunkingTunnelRepo(), this, metadata.itemDrops);
        this.stamina = Array.from({ length: charCount }, (_, playerID) => new SpelunkingStamina(playerID));
        this.resetCharacterMetrics();
        this.dailyReadLimit = 5;
        this.dailyReadsUsed = 0;
        const bubble = repositories.get("Bubble")
            .flatMap(cauldron => cauldron.data.bubbles)
            .find(entry => entry.bonusKey === "Y11")!;
        const upgradeFiveName = repositories.get("SpelunkingUpgrade")
            .find(upgrade => upgrade.index === 5)!.data.name;
        const chapterThreePage = this.chapters[2].pageItem.displayName;
        const chapterSixPage = this.chapters[5].pageItem.displayName;
        const rechargeCard = repositories.get("EnemyDetails")
            .find(enemy => enemy.id === "w7a10")!.data.Name;
        this.rechargeLabels = {
            additive: {
                upgrade: upgradeFiveName,
                alchemyBubble: bubble.name,
                chapterThree: chapterThreePage,
                chapterSix: chapterSixPage,
                skillMastery: SkillMastery.displayName,
                card: rechargeCard,
            },
            multiplier: {
                meritocracy: repositories.get("MeritocratyBonus").find(bonus => bonus.index === 17)!.data.text,
                legendTalent: repositories.get("LegendTalents").find(talent => talent.index === 30)!.data.name,
                royalArmory: repositories.get("RoyalArmoryUpgrade").find(upgrade => upgrade.index === 79)!.data.name,
                sushi: repositories.get("Sushi").find(entry => entry.index === 11)!.data.name,
            },
        };
        this.hourlyRecharge = this.baseHourlyRecharge;
        this.trackometerLevel = 0;
        this.trackometer.fill = 0;
        this.trackometer.unlocked = false;
        this.ownedAmber = 0;
        this.exaltedStampFragments = 0;
        this.prismaBubblesFound = 0;
        this.exaltDropChanceDenominator = 60;
        this.prismaDropChanceDenominator = 100;
        this.deepPocketsMultiplier = 1;
        this.spelunkingSkillLevelTotal = 0;
        this.bestDepthTotal = 0;
        this.biggestHaulDigitTotal = 0;
        this.grandDiscoveryCount = 0;
        this.ownedEpilogueCount = 0;
        this.settledPowerInputs = undefined;
        this.settledAmberInputs = undefined;
        this.settledRechargeInputs = undefined;
        this.settledCharacterMetricInputs = undefined;
        this.settledGrandCharacterSkillLevel = 0;
        this.settledStaminaMaximumInputs = undefined;
        this.settledStaminaPlayers = [];
        this.prepareUpgradeBonuses();
        this.prepareUpgradePrices({ talentDiscount: 1, mealDiscount: 1, retention: 1 });
        return this;
    }

    parse(data: Map<string, unknown>): void {
        const spelunking = data.get(this.getDataKey()) as Spelunking;
        spelunking.persistentPower = 1;
        spelunking.savedAmberGainMultiplier = 1;
        const charCount = data.get("charCount") as number;
        spelunking.stamina = Array.from({ length: charCount }, (_, playerID) =>
            spelunking.stamina.find(stamina => stamina.playerID === playerID) ?? new SpelunkingStamina(playerID)
        );
        spelunking.resetCharacterMetrics();
        const spelunkingData = (data.get("Spelunk") ?? []) as unknown[][];
        spelunking.mineheadDepthChargeCellLevel = Number((spelunkingData[18] as unknown[] | undefined)?.[40] ?? 0);
        const savedStamina = (spelunkingData[3] ?? []) as (number | string)[];
        const currencies = (spelunkingData[4] ?? []) as (number | string)[];
        const shopUpgradeLevels = (spelunkingData[5] ?? []) as (number | string)[];
        const savedChapterLevels = (spelunkingData[8] ?? []) as (number | string)[];
        const accountOptions = (data.get("OptLacc") ?? []) as (number | string)[];
        const gemPurchases = (data.get("GemItemsPurchased") ?? []) as (number | string)[];
        spelunking.dailyReadsUsed = Number(accountOptions[410] ?? 0);
        spelunking.trackometerLevel = Number(currencies[8] ?? 0);
        spelunking.chapters.forEach(chapter => chapter.parse(savedChapterLevels));
        spelunking.ownedEpilogueCount = Number(spelunkingData[13]?.[2] ?? 0);
        const discoveredNames = new Set(
            (spelunkingData[6] ?? []).map(discovery => String(discovery).replace(/_/g, " ").trim())
        );

        spelunking.tunnels.forEach(tunnel => tunnel.parse(spelunkingData, discoveredNames));
        spelunking.stamina.forEach(stamina => stamina.parse(savedStamina));
        // Missing shop slots stay locked. Every parse replaces levels; unlocked derives from the saved sentinel.
        spelunking.upgrades.forEach(upgrade => upgrade.parse(shopUpgradeLevels[upgrade.index]));
        spelunking.automaticToolUse.parse(
            accountOptions[538], accountOptions[478], spelunking.getUpgradeBonus(12), gemPurchases[43]
        );
        spelunking.elixirs.parse(
            (spelunkingData[7] ?? []) as (number | string)[],
            (spelunkingData[48] ?? []) as (number | string)[],
            {
                owned: spelunking.getUpgradeBonus(23),
                equipmentSlots: spelunking.getUpgradeBonus(24),
                duplicates: spelunking.getUpgradeBonus(25),
                memorizedSlots: spelunking.getUpgradeBonus(57),
                consumptionReduction: spelunking.getUpgradeBonus(26),
            }
        );
        spelunking.manic.parse(
            spelunkingData[4]?.[10] as number | string | undefined,
            (spelunkingData[47] ?? []) as (number | string)[],
            spelunking.getUpgradeBonus(53) >= 1
        );
        spelunking.overstim.parse(
            currencies[1], currencies[2], spelunking.getUpgradeBonus(6)
        );
        spelunking.trackometer.parse(
            currencies[8], currencies[9], spelunking.getUpgradeBonus(59) >= 1
        );
        spelunking.ownedAmber = Number(currencies[0] ?? 0);
        spelunking.exaltedStampFragments = Number(currencies[3] ?? 0);
        spelunking.prismaBubblesFound = Number(currencies[4] ?? 0);
        spelunking.exaltDropChanceDenominator = 60 * Math.pow(8, spelunking.exaltedStampFragments)
            / (1 + spelunking.getUpgradeBonus(27) / 100);
        spelunking.prismaDropChanceDenominator = 100 * Math.pow(1.5, spelunking.prismaBubblesFound)
            / (1 + spelunking.getUpgradeBonus(28) / 100);
    }

    private buildPowerUpgradeBonuses(upgrades: readonly Upgrade[]): SpelunkingPowerUpgradeBonuses {
        const sourceInputs = this.lastSourceBonusInputs;
        return {
            upgrade0: upgrades[0].getSourceBonus(sourceInputs),
            upgrade1: upgrades[1].getSourceBonus(sourceInputs),
            upgrade2: upgrades[2].getSourceBonus(sourceInputs),
            upgrade3: upgrades[3].getSourceBonus(sourceInputs),
            upgrade14: upgrades[14].getSourceBonus(sourceInputs),
            upgrade15: upgrades[15].getSourceBonus(sourceInputs),
            upgrade16: upgrades[16].getSourceBonus(sourceInputs),
            upgrade17: upgrades[17].getSourceBonus(sourceInputs),
            upgrade46: upgrades[46].getSourceBonus(sourceInputs),
            upgrade54: upgrades[54].getSourceBonus(sourceInputs),
        };
    }

    private buildPowerChapterInputs(): SpelunkingPowerChapterInputs {
        return {
            chapter1Bonus2: this.chapters[1].bonuses[2].getBonus(),
            chapter5Bonus0: this.chapters[5].bonuses[0].getBonus(),
            chapter4Bonus2: this.chapters[4].bonuses[2].getBonus(),
            chapter6Bonus2: this.chapters[6].bonuses[2].getBonus(),
        };
    }

    private buildAmberUpgradeBonuses(upgrades: readonly Upgrade[]): SpelunkingAmberUpgradeBonuses {
        const sourceInputs = this.lastSourceBonusInputs;
        return {
            upgrade7: upgrades[7].getBonus(),
            upgrade8: upgrades[8].getSourceBonus(sourceInputs),
            upgrade9: upgrades[9].getSourceBonus(sourceInputs),
            upgrade10: upgrades[10].getSourceBonus(sourceInputs),
            upgrade20: upgrades[20].getSourceBonus(sourceInputs),
            upgrade21: upgrades[21].getSourceBonus(sourceInputs),
            upgrade41: upgrades[41].getSourceBonus(sourceInputs),
            upgrade44: upgrades[44].getSourceBonus(sourceInputs),
            upgrade51: upgrades[51].getSourceBonus(sourceInputs),
            upgrade60: upgrades[60].getSourceBonus(sourceInputs),
            upgrade67: upgrades[67].getSourceBonus(sourceInputs),
        };
    }

    private buildAmberChapterInputs(upgrades: readonly Upgrade[]): SpelunkingAmberChapterInputs {
        return {
            overstimAmberMultiplier: this.overstim.getAmberMultiplierForUpgradeBonus(upgrades[6].getBonus()),
            chapter1Bonus3: this.chapters[1].bonuses[3].getBonus(),
            chapter5Bonus1: this.chapters[5].bonuses[1].getBonus(),
            chapter4Bonus1: this.chapters[4].bonuses[1].getBonus(),
        };
    }

    /**
     * Calculate normal-world account POW without tutorial overrides or active delve elixirs.
     * Equipped elixir slots do not establish active effects, so run-local multipliers stay neutral.
     */
    calculatePersistentPower(inputs: SpelunkingPowerInputs): void {
        this.settledPowerInputs = inputs;
        this.persistentPowerBreakdown = buildPersistentPowerBreakdown(
            inputs,
            this.buildPowerUpgradeBonuses(this.upgrades),
            this.buildPowerChapterInputs(),
        );
        this.persistentPower = this.persistentPowerBreakdown.value;
    }

    /** Evaluates persistent POW for a simulated upgrade list without mutating domain state. */
    calculatePersistentPowerWithUpgrades(upgrades: readonly Upgrade[] = this.upgrades): number {
        if (!this.settledPowerInputs) {
            return this.persistentPower;
        }
        return buildPersistentPowerBreakdown(
            this.settledPowerInputs,
            this.buildPowerUpgradeBonuses(upgrades),
            this.buildPowerChapterInputs(),
        ).value;
    }

    prepareSavedAmberGain(inputs: SpelunkingAmberInputs): void {
        this.settledAmberInputs = inputs;
        // Saved preview uses depth zero and no destroyed objects or active elixir effects.
        // Preserve native multiplication order and nested sums.
        this.savedAmberGainBreakdown = buildSavedAmberBreakdown(
            inputs,
            this.buildAmberUpgradeBonuses(this.upgrades),
            this.buildAmberChapterInputs(this.upgrades),
        );
        this.savedAmberGainMultiplier = this.savedAmberGainBreakdown.value;
    }

    /** Evaluates saved Amber gain multiplier for a simulated upgrade list without mutating domain state. */
    calculateSavedAmberGainWithUpgrades(upgrades: readonly Upgrade[] = this.upgrades): number {
        if (!this.settledAmberInputs) {
            return this.savedAmberGainMultiplier;
        }
        return buildSavedAmberBreakdown(
            this.settledAmberInputs,
            this.buildAmberUpgradeBonuses(upgrades),
            this.buildAmberChapterInputs(upgrades),
        ).value;
    }

    /** Evaluates hourly stamina recharge for a simulated upgrade list without mutating domain state. */
    calculateHourlyRechargeWithUpgrades(upgrades: readonly Upgrade[] = this.upgrades): number {
        if (!this.settledRechargeInputs) {
            return this.hourlyRecharge;
        }
        return buildHourlyRechargeBreakdown(
            this.settledRechargeInputs,
            upgrades[5].getBonus(),
            this.rechargeLabels,
            this.baseHourlyRecharge,
        ).value;
    }

    /** Evaluates max stamina for one character against a simulated upgrade list without mutating domain state. */
    calculatePlayerMaxStaminaWithUpgrades(playerID: number, upgrades: readonly Upgrade[] = this.upgrades): number {
        if (!this.settledStaminaMaximumInputs) {
            return this.stamina[playerID]?.maximum ?? 0;
        }
        const player = this.settledStaminaPlayers.find(entry => entry.playerID === playerID);
        if (!player) {
            return this.stamina[playerID]?.maximum ?? 0;
        }
        return calculateStaminaMaximum(player.skillLevel, {
            ...this.settledStaminaMaximumInputs,
            upgrade4: upgrades[4].getBonus(),
            upgrade5: upgrades[5].getBonus(),
            trackometerStamina: upgrades[61].getSourceBonus(this.lastSourceBonusInputs),
        });
    }

    /** Evaluates the highest character max stamina against a simulated upgrade list without mutating domain state. */
    calculateMaxStaminaWithUpgrades(upgrades: readonly Upgrade[] = this.upgrades): number {
        if (!this.settledStaminaMaximumInputs || this.settledStaminaPlayers.length === 0) {
            return Math.max(0, ...this.stamina.map(entry => entry.maximum));
        }
        let highestSkillLevel = 0;
        for (const player of this.settledStaminaPlayers) {
            highestSkillLevel = Math.max(highestSkillLevel, player.skillLevel);
        }
        return calculateStaminaMaximum(highestSkillLevel, {
            ...this.settledStaminaMaximumInputs,
            upgrade4: upgrades[4].getBonus(),
            upgrade5: upgrades[5].getBonus(),
            trackometerStamina: upgrades[61].getSourceBonus(this.lastSourceBonusInputs),
        });
    }

    /** Evaluates next eligible Grand Discovery chances per tunnel against a simulated upgrade list without mutating domain state. */
    calculateGrandDiscoveryChancesWithUpgrades(upgrades: readonly Upgrade[] = this.upgrades): number[] {
        if (!this.settledCharacterMetricInputs || this.grandDiscovery.playerName === "") {
            return [...this.grandDiscovery.chances];
        }
        const sourceInputs = this.lastSourceBonusInputs;
        const grandUpgrade = upgrades[GRAND_DISCOVERY_UPGRADE_INDEX];
        const grandUnlocked = grandUpgrade.unlocked && grandUpgrade.getBonus() >= 1;
        const grandBase = calculateGrandDiscoveryBaseChance(
            this.settledCharacterMetricInputs,
            this.settledGrandCharacterSkillLevel,
            grandUpgrade.getSourceBonus(sourceInputs),
            upgrades[55].getSourceBonus(sourceInputs),
            this.chapters[4].bonuses[0].getBonus(),
            this.chapters[6].bonuses[1].getBonus(),
        );
        return this.tunnels.map(tunnel => {
            const eligible = tunnel.available
                && grandUnlocked
                && tunnel.finalDiscovery.found
                && tunnel.grandSummary.missing > 0;
            return eligible ? grandBase * Math.pow(2, -tunnel.grandSummary.found) : 0;
        });
    }

    /** Evaluates the highest eligible tunnel Grand Discovery chance against a simulated upgrade list. */
    calculateGrandDiscoveryChanceWithUpgrades(upgrades: readonly Upgrade[] = this.upgrades): number {
        return Math.max(0, ...this.calculateGrandDiscoveryChancesWithUpgrades(upgrades));
    }

    computeEfficiencyResults(
        maxUpgrades: number = 100,
        options?: EfficiencyCalculateOptions,
    ): Map<string, EfficiencyPathInfo<SpelunkingResourceType>> {
        const engine = new EfficiencyEngine<Spelunking, SpelunkingResourceType>();
        const results = new Map<string, EfficiencyPathInfo<SpelunkingResourceType>>();

        const calculators: EfficiencyCalculator<Spelunking, SpelunkingResourceType>[] = [
            new SpelunkingMetricCalculator(
                "Persistent POW",
                PERSISTENT_POWER_UPGRADE_IDS,
                (domain, upgrades) => domain.calculatePersistentPowerWithUpgrades(upgrades),
            ),
            new SpelunkingMetricCalculator(
                "Saved Amber Gain",
                SAVED_AMBER_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateSavedAmberGainWithUpgrades(upgrades),
            ),
            new SpelunkingMetricCalculator(
                "Max Stamina",
                MAX_STAMINA_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateMaxStaminaWithUpgrades(upgrades),
            ),
            new SpelunkingMetricCalculator(
                "Stamina Recharge / Hour",
                STAMINA_RECHARGE_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateHourlyRechargeWithUpgrades(upgrades),
            ),
            new SpelunkingMetricCalculator(
                "Grand Discovery Chance",
                GRAND_DISCOVERY_UPGRADE_IDS,
                (domain, upgrades) => domain.calculateGrandDiscoveryChanceWithUpgrades(upgrades),
            ),
        ];

        for (const calculator of calculators) {
            results.set(calculator.name, engine.calculateEfficiency(this, calculator, maxUpgrades, undefined, options));
        }

        return results;
    }

    private resetCharacterMetrics(): void {
        this.characters = this.stamina.map(stamina =>
            new SpelunkingCharacterResults(stamina.playerID, this.tunnels, this.chapters)
        );
        this.grandDiscovery = new SpelunkingGrandDiscoveryResults(this.tunnels);
    }

    prepareCharacterMetrics(
        inputs: SpelunkingCharacterMetricInputs,
        players: readonly SpelunkingPlayerMetricInputs[]
    ): void {
        this.settledCharacterMetricInputs = inputs;
        this.settledGrandCharacterSkillLevel = 0;
        this.resetCharacterMetrics();
        let grandCharacter: SpelunkingCharacterResults | undefined;
        for (const player of players) {
            const character = this.characters[player.playerID];
            character.playerName = player.playerName;
            character.skillLevel = player.skillLevel;
            if (grandCharacter === undefined || player.skillLevel > grandCharacter.skillLevel) {
                grandCharacter = character;
            }
            const efficiency = (10 + (this.chapters[0].bonuses[0].getBonus()
                + this.chapters[1].bonuses[0].getBonus()))
                * Math.max(1, 1 + (player.allEfficiencyMultiplier - 1) / 20)
                * (1 + inputs.masteryEfficiencyPercent / 100)
                * (1 + this.upgrades[56].sourceBonus / 100)
                * (1 + this.chapters[0].bonuses[1].getBonus() / 100)
                * Math.max(1, player.efficiencyTalentMultiplier)
                * (1 + (inputs.efficiencyStampBonus
                    + (player.efficiencyCardBonus
                        + (inputs.efficiencyVialBonus + inputs.efficiencyBubbleBonus))) / 100);
            character.efficiency = efficiency;

            const grandBase = calculateGrandDiscoveryBaseChance(
                inputs,
                player.skillLevel,
                this.upgrades[43].sourceBonus,
                this.upgrades[55].sourceBonus,
                this.chapters[4].bonuses[0].getBonus(),
                this.chapters[6].bonuses[1].getBonus(),
            );
            for (const tunnel of this.tunnels) {
                character.grandDiscoveryChances[tunnel.index] = tunnel.grandEligible
                    ? grandBase * Math.pow(2, -tunnel.grandSummary.found)
                    : 0;
            }
        }
        if (grandCharacter !== undefined) {
            this.settledGrandCharacterSkillLevel = grandCharacter.skillLevel;
            this.grandDiscovery.playerName = grandCharacter.playerName;
            this.grandDiscovery.skillLevel = grandCharacter.skillLevel;
            for (const tunnel of this.tunnels) {
                this.grandDiscovery.chances[tunnel.index] = grandCharacter.grandDiscoveryChances[tunnel.index];
            }
        }
    }

    private resetCaveNodeHarvests(): void {
        for (const character of this.characters) {
            character.caveNodeHarvests.fill(NEUTRAL_CAVE_NODE_HARVEST);
        }
    }

    prepareCaveNodeHarvests(
        inputs: SpelunkingCaveNodeInputs,
        players: readonly SpelunkingPlayerCaveNodeInputs[]
    ): void {
        this.resetCaveNodeHarvests();
        for (const player of players) {
            const character = this.characters[player.playerID];
            const efficiency = character.efficiency;
            const prowess = Math.max(0, Math.min(0.1,
                (inputs.bubbleProwessMultiplier - 1) / 10
                + (0.001 * player.starSignProwess + 0.0005 * inputs.mealProwessPercent)
            ));
            for (const chapter of this.chapters) {
                const difficulty = chapter.gatheringSource.details.Defence;
                const ratio = efficiency / difficulty;
                const harvestChance = ratio >= 0.25
                    ? Math.min(1.512 * (ratio - 0.0763) / (ratio + 5), 1)
                    : 0;
                const eligible = harvestChance > 0.05;
                const pagesPerDrop = eligible
                    ? Math.floor(Math.max(Math.pow(efficiency / (10 * difficulty), 0.25 + prowess), 1))
                    : 0;
                character.caveNodeHarvests[chapter.index] = { eligible, harvestChance, pagesPerDrop };
            }
        }
    }

    prepareUpgradeBonuses(): void {
        const sourceBonusInputs: UpgradeSourceBonusInputs = {
            spelunkingSkillLevelTotal: this.spelunkingSkillLevelTotal,
            ordinaryDiscoveryCount: this.getTotalDiscoveries(),
            bestDepthTotal: this.bestDepthTotal,
            biggestHaulDigitTotal: this.biggestHaulDigitTotal,
            grandDiscoveryCount: this.grandDiscoveryCount,
            manicTotalDepth: this.manic.totalDepth,
            trackometerLevel: this.trackometerLevel,
        };
        this.lastSourceBonusInputs = sourceBonusInputs;
        for (const upgrade of this.upgrades) {
            upgrade.updateSourceBonus(sourceBonusInputs);
        }
        this.manic.prepareUpgradeBonuses(
            this.upgrades.find(upgrade => upgrade.index === 54)!.sourceBonus,
            this.upgrades.find(upgrade => upgrade.index === 55)!.sourceBonus,
            this.upgrades.find(upgrade => upgrade.index === 56)!.sourceBonus
        );
        this.trackometer.prepareUpgradeBonuses(
            this.upgrades.find(upgrade => upgrade.index === 59)!.sourceBonus,
            this.upgrades.find(upgrade => upgrade.index === 60)!.sourceBonus,
            this.upgrades.find(upgrade => upgrade.index === 61)!.sourceBonus
        );
    }
    updateRechargeContributors(values: {
        additive: {
            upgrade: number;
            alchemyBubble: number;
            chapterThree: number;
            chapterSix: number;
            skillMastery: number;
            card: number;
        };
        multiplier: {
            meritocracy: number;
            legendTalent: number;
            royalArmory: number;
            sushi: number;
        };
    }): void {
        const nonUpgradeInputs: SpelunkingRechargeNonUpgradeInputs = {
            additive: {
                alchemyBubble: values.additive.alchemyBubble,
                chapterThree: values.additive.chapterThree,
                chapterSix: values.additive.chapterSix,
                skillMastery: values.additive.skillMastery,
                card: values.additive.card,
            },
            multiplier: { ...values.multiplier },
        };
        this.settledRechargeInputs = nonUpgradeInputs;
        this.hourlyRechargeBreakdown = buildHourlyRechargeBreakdown(
            nonUpgradeInputs,
            values.additive.upgrade,
            this.rechargeLabels,
            this.baseHourlyRecharge,
        );
        this.hourlyRecharge = this.hourlyRechargeBreakdown.value;
    }

    updateChapterBonuses(sailing: Readonly<Sailing>): void {
        const artifactBonus = sailing.artifacts[35].getBonus();
        this.chapters.forEach(chapter => chapter.prepareArtifactBonus(artifactBonus));
        this.elixirs.prepareChapterConsumptionReduction(this.chapters[3].bonuses[2].getBonus());
    }

    updateUpgradeBonuses(players: readonly Player[]): void {
        let skillLevelTotal = 0;
        for (const player of players) {
            skillLevelTotal = Math.round(skillLevelTotal + Math.max(0, player.skills.get(SkillsIndex.Spelunking)!.level));
        }
        this.spelunkingSkillLevelTotal = skillLevelTotal;

        let bestDepthTotal = 0;
        let biggestHaulDigitTotal = 0;
        for (const tunnel of this.tunnels) {
            bestDepthTotal = Math.round(bestDepthTotal + tunnel.bestDepth);
            biggestHaulDigitTotal = Math.round(biggestHaulDigitTotal + Math.ceil(lavaLog(tunnel.biggestHaul)));
        }
        this.bestDepthTotal = bestDepthTotal;
        this.biggestHaulDigitTotal = biggestHaulDigitTotal;
        this.grandDiscoveryCount = this.grandSummary.found;
        this.prepareUpgradeBonuses();
    }

    updatePower(inputs: {
        summoning: Readonly<Summoning>;
        sushi: Readonly<SushiStation>;
        clamworks: Readonly<Clamworks>;
        breeding: Readonly<Breeding>;
        menagerie: Readonly<MenageriePreparedOutput>;
        jellyOperator: Readonly<JellyOperatorCoreOutput>;
        button: Readonly<ButtonCoreOutput>;
        taskBoard: Readonly<TaskBoard>;
        gems: Readonly<GemStore>;
        companions: readonly Companion[];
        dancingCoral: Readonly<DancingCoral>;
        farming: Readonly<Farming>;
        slab: Readonly<Slab>;
        lab: Readonly<Lab>;
        gaming: Readonly<Gaming>;
        worship: Readonly<Worship>;
        cooking: Readonly<Cooking>;
        account: Readonly<Account>;
        cards: readonly Card[];
        oreMunchers: Readonly<OreMunchers>;
    }): void {
        const {
            summoning,
            sushi,
            clamworks,
            breeding,
            menagerie,
            jellyOperator,
            button,
            taskBoard,
            gems,
            companions,
            dancingCoral,
            farming,
            slab,
            lab,
            gaming,
            worship,
            cooking,
            account,
            cards,
            oreMunchers,
        } = inputs;

        this.calculatePersistentPower({
            summoningWinnerBonus: summoning.getSummoningWinnerBonusFromIndex(27),
            sushiBonus: sushi.getBonusFromIndex(20),
            clamWorkReward: Number(clamworks.isBonusUnlocked(11)),
            crucibleReward3: breeding.getCrucibleBonus(3),
            crucibleReward8: breeding.getCrucibleBonus(8),
            menagerieMultiplier: menagerie.getBonusMultiplier(22),
            oreMunch12Bonus: oreMunchers.getUpgradeBonus(1, 2),
            jellyObstruction38: jellyOperator.getObstructionBonus(38),
            jellyObstruction21: jellyOperator.getObstructionBonus(21),
            buttonBonus: button.getBonusForIndex(6),
            meritLevel: taskBoard.merits.find(merit => merit.index === 48)!.level,
            gemPurchaseCount: gems.purchases.find(purchase => purchase.no === 43)?.pucrhased ?? 0,
            companionBonus: getCompanionActiveBonus(companions, 143),
            dancingCoralBonus: dancingCoral.getBonusFromIndex(1),
            cropScientistBonus: farming.cropScientist.getBonus(CropScientistBonusText.Spelunky),
            slabBonus: slab.getSpelunkingPowerBonus(lab.bonuses[15].getBonus(), gaming.isSuperbitPurchased(25)),
            totalizerBonus: worship.totalizer.getBonus(TotalizerBonus.SpelunkingPow),
            mealBonus: cooking.getMealBonusForKey("SplkPOW"),
            accountPowerBonus: account.spelunkingPowerBonus,
            stickerBonus: farming.getStickerBonus(6),
            paletteBonus: gaming.getPaletteBonus(13),
            exoticMarketBonus: farming.getExoticMarketBonusValue(42),
            cardLevel: cards.find(card => card.id === "w7a5")!.getLevels(),
        });
    }

    updateAccountMetrics(inputs: {
        players: readonly Player[];
        cards: readonly Card[];
        stamps: readonly (readonly Stamp[])[];
        arcade: Readonly<ArcadeBonusesOutput>;
        sushi: Readonly<SushiStation>;
        farming: Readonly<Farming>;
        hole: Readonly<Hole>;
        alchemy: Readonly<Alchemy>;
        cooking: Readonly<Cooking>;
        dancingCoral: Readonly<DancingCoral>;
        summoning: Readonly<Summoning>;
        tome: Readonly<Tome>;
        rift: Readonly<Rift>;
        skilling: Readonly<Skilling>;
        zenithMarket: Readonly<ZenithMarket>;
        jellyOperator: Readonly<JellyOperatorCoreOutput>;
        minehead: Readonly<MineheadCoreOutput>;
    }): void {
        const {
            players,
            cards,
            stamps,
            arcade,
            sushi,
            farming,
            hole,
            alchemy,
            cooking,
            dancingCoral,
            summoning,
            tome,
            rift,
            skilling,
            zenithMarket,
            jellyOperator,
            minehead,
        } = inputs;
        const mastery = rift.bonuses.find(bonus => bonus.name === SkillMastery.displayName) as SkillMastery;

        this.prepareSavedAmberGain({
            arcadeBonus: arcade.getBonus(55),
            sushiBonus: sushi.getBonusFromIndex(28),
            cropScientistBonus: farming.cropScientist.getBonus(CropScientistBonusText.Spelunky),
            lampBonus: hole.lamp.getBonus(false, 3, 0),
            stampBonus: getStampBonusForKey(stamps as Stamp[][], "spelunkamb"),
            vialBonus: alchemy.getVialBonusForKey("7amber"),
            mealBonus: cooking.getMealBonusForKey("SplkAmb"),
            dancingCoralBonus: dancingCoral.getBonusFromIndex(2),
            cardLevel: cards.find(card => card.id === "w7a7")!.getLevels(),
            summoningWinnerBonus: summoning.getSummoningWinnerBonusFromIndex(28),
            masteryAmberPercent: mastery.getSkillBonus(SkillsIndex.Spelunking, 6),
            loreEpilogueBonus: tome.getEpilogueBonus(4),
            exoticMarketBonus: farming.getExoticMarketBonusValue(43),
        });

        let grandTalentMultiplier = 0;
        for (const player of players) {
            grandTalentMultiplier = Math.max(grandTalentMultiplier,
                player.getTalentBonusAtInputs(238, player.finalTalentInputs));
        }
        this.prepareCharacterMetrics({
            masteryEfficiencyPercent: mastery.getSkillBonus(SkillsIndex.Spelunking, 1),
            efficiencyStampBonus: getStampBonusForKey(stamps as Stamp[][], "spelunkeff"),
            efficiencyVialBonus: alchemy.getVialBonusForKey("7spelunkeff"),
            efficiencyBubbleBonus: alchemy.getBubbleBonusForKey("A11"),
            zenithMarketBonus: zenithMarket.getBonusForId(6),
            jellyObstructionBonus: jellyOperator.getObstructionBonus(31),
            mineheadBonus: minehead.getBonusFromIndex(14),
            sushiBonus: sushi.getBonusFromIndex(21),
            coveBonus: hole.cove.upgrades[20].getBonus(),
            grandTalentMultiplier,
        }, players.map(player => ({
            playerID: player.playerID,
            playerName: player.playerName,
            skillLevel: player.skills.get(SkillsIndex.Spelunking)!.level,
            allEfficiencyMultiplier: skilling.getAllEfficiencies(player),
            efficiencyTalentMultiplier: Talent.getAccountTalentBonus(players as Player[], 237, player.finalTalentInputs),
            efficiencyCardBonus: Card.GetTotalBonusForId(
                player.cardInfo!.cards.filter(card => card.passive || player.cardInfo!.equippedCards.includes(card)), 98
            ),
        })));
    }

    updateLateCalculations(inputs: {
        players: readonly Player[];
        playerNames: readonly string[];
        taskBoard: Readonly<TaskBoard>;
        companions: readonly Companion[];
        rift: Readonly<Rift>;
        bigFish: Readonly<BigFish>;
        meritocracy: Readonly<Meritocraty>;
        legendTalents: Readonly<LegendTalents>;
        royalArmory: Readonly<RoyalArmory>;
        sushi: Readonly<SushiStation>;
        alchemy: Readonly<Alchemy>;
        cards: readonly Card[];
        cooking: Readonly<Cooking>;
        jellyOperator: Readonly<JellyOperatorCoreOutput>;
        storage: Readonly<Storage>;
    }): void {
        const {
            players,
            playerNames,
            taskBoard,
            companions,
            rift,
            bigFish,
            meritocracy,
            legendTalents,
            royalArmory,
            sushi,
            alchemy,
            cards,
            cooking,
            jellyOperator,
            storage,
        } = inputs;
        const mastery = rift.bonuses.find(bonus => bonus.name === SkillMastery.displayName) as SkillMastery;
        const rechargeCard = cards.find(card => card.id === "w7a10")!;
        const nativeCardLevel = rechargeCard.getLevels();
        let highestSpecialty = 0;
        // Each contributor supplies its own final talent context, not the recipient's context.
        players.forEach(player => {
            highestSpecialty = Math.max(highestSpecialty, player.getTalentBonus(236));
        });

        this.deepPocketsMultiplier = 1 + 7 * this.getUpgradeBonus(21) / 100;

        const firstSavedUsernamePlayer = players.find(player => player.playerName === playerNames[0])!;
        // Cave Node prowess needs each player's final Star Sign bonuses after late Meritocracy.
        this.prepareCaveNodeHarvests({
            bubbleProwessMultiplier: alchemy.getBubbleBonusForKey("ProwessMulti"),
            mealProwessPercent: cooking.getMealBonusForKey("Sprow"),
        }, players.map(player => ({
            playerID: player.playerID,
            starSignProwess: player.starSigns.reduce(
                (sum, sign) => sum + sign.getBonus("All Skill Prowess"), 0
            ),
        })));
        let maximumTalentBonus = 0;
        for (const player of players) {
            maximumTalentBonus = Math.max(maximumTalentBonus,
                player.getTalentBonusAtInputs(235, player.finalTalentInputs));
        }

        const talentDiscount = 1 / (1
            + Math.max(0, maximumTalentBonus * royalArmory.getTotalRoyalStatueLevels()) / 100);
        const mealLevelScale = Math.min(2,
            Math.max(1, 1 + Math.floor(firstSavedUsernamePlayer.skills.get(SkillsIndex.Spelunking)!.level / 50)));
        const mealDiscount = 1 / (1 + cooking.getMealBonusForKey("SplkUpg") * mealLevelScale / 100);
        const retention = Math.max(0.1, 1
            - (Math.max(sushi.getBonusFromIndex(6), sushi.getBonusFromIndex(27))
                + jellyOperator.getObstructionBonus(22)) / 100);
        this.prepareUpgradePrices({ talentDiscount, mealDiscount, retention });

        const upgrade5 = this.getUpgradeBonus(5);
        const staminaNonUpgradeInputs: StaminaMaximumNonUpgradeInputs = {
            meritStamina: taskBoard.merits.find(merit => merit.index === 50)!.getBonus(),
            companion: getCompanionActiveBonus(companions, 148),
            chapterStamina: this.chapters[2].bonuses[0].getBonus(),
            masteryStamina: mastery.getSkillBonus(SkillsIndex.Spelunking, 3),
            chapterSpecialty: this.chapters[3].bonuses[0].getBonus(),
            highestSpecialty,
            fishAdvice: bigFish.getBonusFromIndex(1),
        };
        this.settledStaminaMaximumInputs = staminaNonUpgradeInputs;
        this.settledStaminaPlayers = players.map(player => ({
            playerID: player.playerID,
            skillLevel: player.skills.get(SkillsIndex.Spelunking)!.level,
        }));
        const maximumInputs: StaminaMaximumInputs = {
            upgrade4: this.getUpgradeBonus(4),
            upgrade5,
            trackometerStamina: this.trackometer.maxStaminaBonus,
            ...staminaNonUpgradeInputs,
        };
        // Mastery already returns the full reward amounts, not unlock indicators.
        this.dailyReadLimit = 5 + mastery.getSkillBonus(SkillsIndex.Spelunking, 4);
        // Recharge uses the native card level; equipped card boosts do not apply.
        this.updateRechargeContributors({
            additive: {
                upgrade: upgrade5,
                alchemyBubble: alchemy.getBubbleBonusForKey("Y11"),
                chapterThree: this.chapters[2].bonuses[1].getBonus(),
                chapterSix: this.chapters[5].bonuses[2].getBonus(),
                skillMastery: mastery.getSkillBonus(SkillsIndex.Spelunking, 5),
                card: Math.min(2 * nativeCardLevel, 20),
            },
            multiplier: {
                meritocracy: 1 + meritocracy.getCurrentBonus(17) / 100,
                legendTalent: 1 + legendTalents.getBonusFromIndex(30) / 100,
                royalArmory: Math.max(1, royalArmory.getSpelunkingRechargeOutpostMultiplier()),
                sushi: 1 + sushi.getBonusFromIndex(11) / 100,
            },
        });

        players.forEach(player => {
            this.stamina[player.playerID].prepareMaximum(
                player.skills.get(SkillsIndex.Spelunking)!.level, maximumInputs
            );
        });
        // Native overflow pools recharge from actual characters, not padded saved stamina slots.
        let totalHourlyRecharge = 0;
        for (let playerIndex = 0; playerIndex < players.length; playerIndex++) {
            totalHourlyRecharge += this.hourlyRecharge;
        }
        this.overstim.preparePotentialFillRate(
            this.chapters[2].bonuses[2].getBonus(), totalHourlyRecharge
        );
        this.overstim.prepareNextLevelEstimate(
            players.map(player => this.stamina[player.playerID]), this.hourlyRecharge
        );
        this.chapters.forEach(chapter => chapter.preparePageStacks(storage as Storage));
    }
}

export const spelunkingCoreStep = defineStep({
    id: "spelunking.core",
    owner: "spelunking",
    requires: [
        "sailing.artifacts",
        "players.starSignMeritocracy",
        "summoning.core",
        "sushi.core",
        "clamworks.core",
        "breeding.shinies",
        "menagerie.prepared",
        "jellyOperator.core",
        "button.core",
        "taskboard.parsed",
        "gems.parsed",
        "companions.parsed",
        "dancingCoral.parsed",
        "farming.core",
        "slab.core",
        "lab.network",
        "gaming.core",
        "worship.totalizer",
        "cooking.core",
        "account.core",
        "cards.core",
        "stamps.settled",
        "arcade.bonuses",
        "hole.core",
        "alchemy.tomeBubbles",
        "tome.bonuses",
        "rift.parsed",
        "skilling.allEfficiencies",
        "zenithMarket.parsed",
        "minehead.core",
        "bigFish.core",
        "meritocraty.core",
        "legendTalents.core",
        "royalArmory.final",
        "storage.core",
        "oreMunchers.parsed",
    ],
    run: (spelunking, deps, context) => {
        const players = deps.get("players.starSignMeritocracy");
        const sushi = deps.get("sushi.core");
        const jellyOperator = deps.get("jellyOperator.core");
        const taskBoard = deps.get("taskboard.parsed");
        const companions = deps.get("companions.parsed");
        const dancingCoral = deps.get("dancingCoral.parsed");
        const farming = deps.get("farming.core");
        const cooking = deps.get("cooking.core");
        const cards = deps.get("cards.core");
        const summoning = deps.get("summoning.core");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const rift = deps.get("rift.parsed");

        spelunking.updateChapterBonuses(deps.get("sailing.artifacts"));
        spelunking.updateUpgradeBonuses(players);
        spelunking.updatePower({
            summoning,
            sushi,
            clamworks: deps.get("clamworks.core"),
            breeding: deps.get("breeding.shinies"),
            menagerie: deps.get("menagerie.prepared"),
            jellyOperator,
            button: deps.get("button.core"),
            taskBoard,
            gems: deps.get("gems.parsed"),
            companions,
            dancingCoral,
            farming,
            slab: deps.get("slab.core"),
            lab: deps.get("lab.network"),
            gaming: deps.get("gaming.core"),
            worship: deps.get("worship.totalizer"),
            cooking,
            account: deps.get("account.core"),
            cards,
            oreMunchers: deps.get("oreMunchers.parsed"),
        });
        spelunking.updateAccountMetrics({
            players,
            cards,
            stamps: deps.get("stamps.settled"),
            arcade: deps.get("arcade.bonuses"),
            sushi,
            farming,
            hole: deps.get("hole.core"),
            alchemy,
            cooking,
            dancingCoral,
            summoning,
            tome: deps.get("tome.bonuses"),
            rift,
            skilling: deps.get("skilling.allEfficiencies"),
            zenithMarket: deps.get("zenithMarket.parsed"),
            jellyOperator,
            minehead: deps.get("minehead.core"),
        });
        spelunking.updateLateCalculations({
            players,
            playerNames: context.playerNames,
            taskBoard,
            companions,
            rift,
            bigFish: deps.get("bigFish.core"),
            meritocracy: deps.get("meritocraty.core"),
            legendTalents: deps.get("legendTalents.core"),
            royalArmory: deps.get("royalArmory.final"),
            sushi,
            alchemy,
            cards,
            cooking,
            jellyOperator,
            storage: deps.get("storage.core"),
        });
        return spelunking;
    },
});
