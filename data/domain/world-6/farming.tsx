import { SkillsIndex } from "../SkillsIndex";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import { initMarketInfoRepo } from "../data/MarketInfoRepo";
import { ExoticMarketUpgradeBase, initExoticMarketRepo } from "../data/ExoticMarketRepo";
import { initSeedInfoRepo } from "../data/SeedInfoRepo";
import { Item } from "../items";
import { MarketInfoModel } from "../model/marketInfoModel";
import { SeedInfoModel } from "../model/seedInfoModel";
import { Player } from "../player";
import { ImageData } from "../imageData";
import { nFormatter } from '../../utility';
import { JadeUpgrade } from "./sneaking";
import { SkillMastery } from '../world-4/rift';
import { FarmingStickerBase, initFarmingStickerRepo } from "../data/FarmingStickerRepo";
import { FarmingStickerModel } from "../model/farmingStickerModel";
import { Talent } from "../talents";
import { ExoticMarketUpgradeModel } from "../model/exoticMarketUpgradeModel";
import LavaRand from "../base/lavaRand";
import { getCompanionActiveBonus } from "../companions";
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type BreakdownContributor,
    type StatBreakdown,
} from "../base/statBreakdown";

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        farming: Farming;
    }
    interface CapabilityMap {
        "farming.stickers": Farming;
        "farming.core": Farming;
        "farming.landRanks": Farming;
        "farming.display": Farming;
    }
}

export interface ExoticMarketRotation {
    upgradeIds: number[];
}

export class ExoticMarketUpgrade {
    level: number = 0;
    isOrganic: boolean = false;
    isDiminishing: boolean;

    constructor(public index: number, public data: ExoticMarketUpgradeModel) {
        this.isDiminishing = data.x4 === 1;
    }

    static fromBase(base: ExoticMarketUpgradeBase[]): ExoticMarketUpgrade[] {
        return base.map(upgrade => new ExoticMarketUpgrade(upgrade.index, upgrade.data));
    }

    getImageData(): ImageData {
        return Crop.getCropIconData(this.data.cropId);
    }

    parse(level: number, isOrganic: boolean): void {
        this.level = level;
        this.isOrganic = isOrganic;
    }

    getBonus(level: number = this.level): number {
        let bonus = this.isDiminishing
            ? this.data.effect * level / (1000 + level)
            : this.data.effect * level;
        if (this.isOrganic) {
            bonus *= 2;
        }
        return this.index === 39 ? Math.min(50, bonus) : bonus;
    }

    /** Return the effect limit, or null when the effect scales without a finite limit. */
    getEffectCap(): number | null {
        if (!this.isDiminishing) {
            return null;
        }
        const cap = this.data.effect * (this.isOrganic ? 2 : 1);
        return this.index === 39 ? Math.min(50, cap) : cap;
    }

    /** Return 0–100 percent of the effect limit, or null when no limit applies. */
    getCapProgress(): number | null {
        const cap = this.getEffectCap();
        return cap === null ? null : Math.min(100, Math.max(0, 100 * this.getBonus() / cap));
    }
}

export class LandRankDataBase {
    unlocked: boolean = false;
    upgrades: LandRankUpgrade[] = [];
    totalLandRanks: number = 0;
    spentLandRanksPoints: number = 0;
    private recipientDankRanksBonuses: Map<number, number> = new Map();

    constructor() {
        // Do this until the wiki bot can send us those data
        // TODO : Create a proper Model + Repo for this
        this.upgrades.push(new LandRankUpgrade(0, "Evolution Boost", "Increases next crop chance by +{% per rank of the land plot", 250, 1, false));
        this.upgrades.push(new LandRankUpgrade(1, "Production Boost", "Boosts value of crops harvested by +{% per rank of the land plot", 5, 5, false));
        this.upgrades.push(new LandRankUpgrade(2, "Soil Exp Boost", "Each land gains +{% extra Rank EXP per rank of the previous land", 25, 20, false));
        this.upgrades.push(new LandRankUpgrade(3, "Evolution Megaboost", "Increases next crop chance by +{% multiplicatively!", 600, 30, false));
        this.upgrades.push(new LandRankUpgrade(4, "Seed of Stealth", "Increases the Stealth of all Ninja Twins by +{% per Farming LV", 2, 60, true));
        this.upgrades.push(new LandRankUpgrade(5, "Farmtastic Boost", "Increases Farming Skill EXP gained by +{%", 90, 80, false));
        this.upgrades.push(new LandRankUpgrade(6, "Soil Exp Megaboost", "All plots of land gain +{% more Rank EXP", 200, 125, false));
        this.upgrades.push(new LandRankUpgrade(7, "Overgrowth Boost", "Increases chance for Overgrowth by +{%", 120, 180, false));
        this.upgrades.push(new LandRankUpgrade(8, "Production Megaboost", "Increases the amount of crops harvested by +{%", 100, 250, false));
        this.upgrades.push(new LandRankUpgrade(9, "Seed of Loot", "Increases the Drop Rarity of all characters by +{%", 10, 400, true));
        this.upgrades.push(new LandRankUpgrade(10, "Evolution Superboost", "Increases next crop chance by +{% multiplicatively!", 3000, 500, false));
        this.upgrades.push(new LandRankUpgrade(11, "Overgrowth Megaboost", "Increases chance for Overgrowth by +{%", 340, 600, false));
        this.upgrades.push(new LandRankUpgrade(12, "Farmtastic Megaboost", "Increases Farming Skill EXP gained by +{%", 110, 700, false));
        this.upgrades.push(new LandRankUpgrade(13, "Soil Exp Superboost", "All plots of land gain +{% more Rank EXP", 520, 900, false));
        this.upgrades.push(new LandRankUpgrade(14, "Seed of Damage", "Gives a +{% Total Damage bonus to all characters", 20, 1200, true));
        this.upgrades.push(new LandRankUpgrade(15, "Evolution Ultraboost", "Increases next crop chance by +{% multiplicatively!", 40000, 1300, false));
        this.upgrades.push(new LandRankUpgrade(16, "Farmtastic Superboost", "Increases Farming Skill EXP gained by +{%", 220, 1500, false));
        this.upgrades.push(new LandRankUpgrade(17, "Production Superboost", "Increases the amount of crops harvested by +{%", 600, 1750, false));
        this.upgrades.push(new LandRankUpgrade(18, "Overgrowth Superboost", "Increases chance for Overgrowth by +{%", 1500, 2000, false));
        this.upgrades.push(new LandRankUpgrade(19, "Seed of Stats", "Gives a +{% All Stat bonus to your characters", 5, 3500, true));
    }

    resetBonusInputs(): void {
        this.recipientDankRanksBonuses.clear();
        for (const upgrade of this.upgrades) {
            upgrade.resetBonusInputs();
        }
    }

    updateBonusInputs(players: readonly Player[], plumpDatabaseBonus: number): void {
        this.resetBonusInputs();
        let bestDankRanksBonus = 1;
        for (const player of players) {
            // Candidates supply allocations and presets; each recipient supplies the final talent modifiers.
            const dankRanksBonus = Talent.getAccountTalentBonus(players, 207, player.finalTalentInputs);
            this.recipientDankRanksBonuses.set(player.playerID, dankRanksBonus);
            bestDankRanksBonus = Math.max(bestDankRanksBonus, dankRanksBonus);
        }

        // Account Farming displays project the strongest recipient, not a selected character.
        for (const upgrade of this.upgrades) {
            upgrade.updateBonusInputs(bestDankRanksBonus, plumpDatabaseBonus);
        }
    }

    getUpgradeBonusForPlayer(index: number, player: Player): number {
        const dankRanksBonus = this.recipientDankRanksBonuses.get(player.playerID) ?? 1;
        return this.upgrades[index].getUpgradeBonus(dankRanksBonus);
    }

    // This function send the sum of all bonus from a same type, Lava use this in his code so having it here helps to "translate" his code into IE code
    getTotalUpgradeBonusForBonus = (bonusType: LandRankBonusType): number => {
        switch (bonusType) {
            case LandRankBonusType.NextCropChance:
                return (1 + this.getUpgradeBonusByIndex(3) / 100) * (1 + this.getUpgradeBonusByIndex(10) / 100) * (1 + this.getUpgradeBonusByIndex(15) / 100);
            case LandRankBonusType.AmountHarvested:
                return this.getUpgradeBonusByIndex(8) + this.getUpgradeBonusByIndex(17);
            case LandRankBonusType.LandRankEXP:
                return this.getUpgradeBonusByIndex(6) + this.getUpgradeBonusByIndex(13);
            case LandRankBonusType.OGChance:
                return this.getUpgradeBonusByIndex(7) + (this.getUpgradeBonusByIndex(11) + this.getUpgradeBonusByIndex(18));
            case LandRankBonusType.FarmingSkillExp:
                return this.getUpgradeBonusByIndex(5) + (this.getUpgradeBonusByIndex(12) + this.getUpgradeBonusByIndex(16));
            default: return 1;
        }
    }

    /** Return the prepared best-recipient projection for account Farming displays. */
    getUpgradeBonusByIndex = (index: number): number => {
        const upgrade = this.upgrades.find(upgrade => upgrade.index == index);
        if (upgrade) {
            return upgrade.getUpgradeBonus();
        }
        return 0;
    }
}

export class LandRankUpgrade {
    level: number = 0;
    unlocked: boolean = false;
    maxLevel: number = 1;
    private dankRanksBonus: number = 1;
    private plumpDatabaseBonus: number = 0;

    constructor(public index: number, public name: string, public bonusText: string, public bonus: number, public unlockThreshold: number, public fifthColumnBonus: boolean) { }

    resetBonusInputs(): void {
        this.dankRanksBonus = 1;
        this.plumpDatabaseBonus = 0;
    }

    updateBonusInputs(dankRanksBonus: number, plumpDatabaseBonus: number): void {
        this.dankRanksBonus = dankRanksBonus;
        this.plumpDatabaseBonus = plumpDatabaseBonus;
    }

    getUpgradeBonus = (dankRanksBonus?: number, level: number = this.level): number => {
        // Dank Ranks cannot reduce bonuses. An explicit recipient replaces only the display projection.
        const talentMultiplier = Math.max(1, dankRanksBonus === undefined ? this.dankRanksBonus : dankRanksBonus);
        const exoticMultiplier = 1 + this.plumpDatabaseBonus / 100;

        // Allocated ranks determine the bonus; purchase availability affects only UI labels.
        switch (this.index) {
            case 4:
            case 9:
            case 14:
            case 19:
                return talentMultiplier * exoticMultiplier * this.bonus * level;
            default:
                return talentMultiplier * exoticMultiplier * ((1.7 * this.bonus * level) / (level + 80));
        }
    }

    copy = (): LandRankUpgrade => {
        const clone = new LandRankUpgrade(
            this.index,
            this.name,
            this.bonusText,
            this.bonus,
            this.unlockThreshold,
            this.fifthColumnBonus,
        );
        clone.level = this.level;
        clone.unlocked = this.unlocked;
        clone.maxLevel = this.maxLevel;
        clone.updateBonusInputs(this.dankRanksBonus, this.plumpDatabaseBonus);
        return clone;
    }

    getUpgradeBonusText = () => {
        return this.bonusText.replace(/{/, this.getUpgradeBonus().toFixed(2));
    }
}

export class MarketUpgrade {
    level: number = 0;
    unlocked: boolean = false;
    costMultiplier: number = 1;

    constructor(public index: number, public data: MarketInfoModel) { }

    getTotalCostUntilLevel = (currentLevel: number = this.level, targetLevel: number = this.data.maxLvl): MarketUpgradeCost[] => {
        const costs: MarketUpgradeCost[] = [];

        for (let i = currentLevel; i < targetLevel; i++) {
            const cost = this.getNextLevelCost(i);

            const foundCost = costs.find(foundCost => foundCost.cropId == cost.cropId);
            if (foundCost) {
                foundCost.cropQuantity += cost.cropQuantity;
            } else {
                costs.push(cost);
            }
        }

        return costs;
    }

    getNextLevelCost = (currentLevel: number = this.level): MarketUpgradeCost => {
        let cropId = 0;
        if (this.index > 7) {
            // Means it's night market so no crop cost, only magic beans
            cropId = -1;
        } else {
            if (this.index == 0) {
                // Special calcul for the first upgrade
                cropId = Math.floor(this.data.cropId + this.data.cropIdIncrement * (currentLevel + (2 * Math.floor(currentLevel / 3) + Math.floor(currentLevel / 4))));
            } else {
                cropId = Math.floor(this.data.cropId + this.data.cropIdIncrement * currentLevel);
            }
        }

        const cropCost = (this.data.maxLvl > currentLevel ? Math.floor(this.data.cost * Math.pow(this.data.costExponent, (currentLevel)) * this.costMultiplier) : 0);

        return { cropId: cropId, cropQuantity: cropCost };
    }
}

export class Crop {
    discovered: boolean = false;
    quantityOwned: number = 0;

    constructor(public index: number, public seed: Seed) { }

    static getCropIconData = (cropId: number): ImageData => {
        return {
            location: `FarmCrop${cropId}`,
            height: 20,
            width: 20
        }
    }

    static getMagicBeanIconData = (): ImageData => {
        return {
            location: `FarmCropBean`,
            height: 20,
            width: 20
        }
    }

    static getCropTransferTicketIconData = (): ImageData => {
        return {
            location: `Quest80_x1`,
            height: 20,
            width: 20
        }
    }
}

export class Seed {
    constructor(public index: number = -1, public data: SeedInfoModel) { }

    getFullCycleGrowthTime = (growthRate: number = 1): number => {
        if (this.index == -1) {
            return 0;
        }
        if (this.index === 6) {
            return 25200 * growthRate;
        }
        return 14400 * Math.pow(1.5, this.index);
    }
}

interface FarmingEvolutionFormulaInputs {
    farmingLevel: number;
    summoningLevel: number;
    bonusFromMarketUpgrade4: number;
    bonusFromMarketUpgrade9: number;
    bonusFromWinningBonus10: number;
    bonusFromAlchemyBubbleCropChapter: number;
    bonusFromAlchemyBubbleCropiusMapper: number;
    bonusFromVial66: number;
    bonusFromMeal62: number;
    bonusFromMeal66: number;
    bonusFromStampCropEvo: number;
    bonusFromStarSign65: number;
    bonusFromRiftFarming1: number;
    bonusFromAchievement355: number;
    achievementName355: string;
    bonusFromKillRoy1: number;
    landRankBonusTotal: number;
    landRankBonusCurrentRank: number;
    bonusFromVoting29: number;
    lamp20: number;
    sushi35: number;
    cardW7b5Bonus: number;
    cardW7b5Name: string;
    vault78: number;
    monumentWisdom4: number;
    grimoire14: number;
    talent205: number;
    button5: number;
    sticker4: number;
    sticker4Name: string;
    exotic0: number;
    exotic0Name: string;
    exotic1: number;
    exotic1Name: string;
    exotic2: number;
    exotic2Name: string;
    exotic3: number;
    exotic3Name: string;
    exoticLevelAdditive: number;
}

interface FarmingOGFormulaInputs {
    bonusFromMarketUpgrade11: number;
    bonusFromPristineCharm11: number;
    bonusFromStarSign67: number;
    bonusFromTaskBoard: number;
    bonusFromAchievement365: number;
    achievementName365: string;
    landRankTotalOg: number;
    exotic26: number;
    exotic26Name: string;
    exotic27: number;
    exotic27Name: string;
}

interface FarmingQuantityFormulaInputs {
    bonusFromMarket5: number;
    exoticDoublePetal: number;
    landRankBonusTotal: number;
    landRankBonusCurrentRank: number;
    bonusFromVoting29: number;
    valueGmoBonus: number;
    cap: number;
}

interface FarmingBaseCropRollInputs {
    bonusFromMarketUpgrade1: number;
    purchasesFromGemShopBonus139: number;
    exotic31: number;
    exotic31Name: string;
    exotic32: number;
    exotic32Name: string;
    exotic33: number;
    exotic33Name: string;
}

function buildEvolutionMultiplierContributors(
    inputs: FarmingEvolutionFormulaInputs,
    starSignEquipped: boolean,
    silkrodeBonus: boolean,
    plotContext?: { plotIndex: number; landRank: number },
): BreakdownContributor[] {
    const meal66Scaled = inputs.bonusFromMeal66 * Math.ceil((inputs.summoningLevel + 1) / 50);
    const starSignMultiplier = starSignEquipped
        ? 1 + ((inputs.bonusFromStarSign65 * (silkrodeBonus ? 2 : 1)) * inputs.farmingLevel) / 100
        : 1;
    const rankAndVoteLabel = plotContext
        ? `Plot #${plotContext.plotIndex + 1} Land Rank (Lv ${plotContext.landRank}) & Weekly Ballot`
        : 'Weekly Ballot (Account-Wide)';
    const rankAndVoteValue = plotContext
        ? 1 + (inputs.landRankBonusCurrentRank * plotContext.landRank + inputs.bonusFromVoting29) / 100
        : 1 + inputs.bonusFromVoting29 / 100;

    return [
        multiplierContributor('farming.cropEvolution.market4', 'Biology Boost', 1 + inputs.bonusFromMarketUpgrade4 / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.win10', 'Summoning Winner Bonus', 1 + inputs.bonusFromWinningBonus10 / 100, { sourceDomain: 'summoning' }),
        multiplierContributor('farming.cropEvolution.lamp20', 'Hole Lamp Wish', 1 + inputs.lamp20 / 100, { sourceDomain: 'hole' }),
        multiplierContributor('farming.cropEvolution.sushi35', 'Ika Sashimi', 1 + inputs.sushi35 / 100, { sourceDomain: 'sushi' }),
        multiplierContributor('farming.cropEvolution.bubbleW10', 'Crop Chapter Bubble', 1 + inputs.bonusFromAlchemyBubbleCropChapter / 100, { sourceDomain: 'alchemy' }),
        multiplierContributor('farming.cropEvolution.bubbleY6', 'Cropius Mapper Bubble', 1 + inputs.bonusFromAlchemyBubbleCropiusMapper / 100, { sourceDomain: 'alchemy' }),
        multiplierContributor('farming.cropEvolution.vial66', 'Crop Evolution Vial', 1 + inputs.bonusFromVial66 / 100, { sourceDomain: 'alchemy' }),
        multiplierContributor('farming.cropEvolution.cardW7b5', `${inputs.cardW7b5Name} Card`, 1 + inputs.cardW7b5Bonus / 100, { sourceDomain: 'cards' }),
        multiplierContributor('farming.cropEvolution.meal62', 'Crop Evolution Meal', 1 + inputs.bonusFromMeal62 / 100, { sourceDomain: 'cooking' }),
        multiplierContributor('farming.cropEvolution.vault78', 'Croppius Evolvius Vault', 1 + inputs.vault78 / 100, { sourceDomain: 'upgradeVault' }),
        multiplierContributor('farming.cropEvolution.monumentWisdom4', 'Wisdom Monument', 1 + inputs.monumentWisdom4 / 100, { sourceDomain: 'hole' }),
        multiplierContributor('farming.cropEvolution.stamp', 'Crop Evolution Stamps', 1 + inputs.bonusFromStampCropEvo / 100, { sourceDomain: 'stamps' }),
        multiplierContributor('farming.cropEvolution.grimoire14', 'Sacrifice of Harvest', 1 + inputs.grimoire14 / 100, { sourceDomain: 'grimoire' }),
        multiplierContributor('farming.cropEvolution.meal66', 'Summoning Crop Evolution Meal', 1 + meal66Scaled / 100, { sourceDomain: 'cooking' }),
        multiplierContributor('farming.cropEvolution.achieve355', inputs.achievementName355, 1 + inputs.bonusFromAchievement355 / 100, { sourceDomain: 'achievements' }),
        multiplierContributor('farming.cropEvolution.killroy1', 'Killroy Evolution Bonus', Math.max(1, inputs.bonusFromKillRoy1), { sourceDomain: 'killroy' }),
        multiplierContributor('farming.cropEvolution.gmo9', 'Evolution GMO', Math.max(1, inputs.bonusFromMarketUpgrade9), { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.rift', 'Skill Mastery: Farming', 1 + inputs.bonusFromRiftFarming1 / 100, { sourceDomain: 'rift' }),
        multiplierContributor('farming.cropEvolution.starSign65', 'Cropiovo Minor Star Sign', starSignMultiplier, {
            sourceDomain: 'starSigns',
            note: starSignEquipped ? (silkrodeBonus ? 'Doubled by Silkrode Nanochip' : 'Equipped') : 'Not equipped',
        }),
        multiplierContributor('farming.cropEvolution.landRankTotal0', 'Land Rank Evolution Total', Math.max(1, inputs.landRankBonusTotal), { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.talent205', 'Mass Irrigation Talent', Math.max(1, inputs.talent205), { sourceDomain: 'talents' }),
        multiplierContributor('farming.cropEvolution.plotRankAndVote', rankAndVoteLabel, rankAndVoteValue, { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.exotic0', inputs.exotic0Name, 1 + inputs.exotic0 / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.button5', 'The Button Bonus', 1 + inputs.button5 / 100, { sourceDomain: 'button' }),
        multiplierContributor('farming.cropEvolution.exotic1', inputs.exotic1Name, 1 + inputs.exotic1 / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.sticker4', inputs.sticker4Name, 1 + inputs.sticker4 / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.exotic2', inputs.exotic2Name, 1 + inputs.exotic2 / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.exotic3', inputs.exotic3Name, 1 + inputs.exotic3 / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.cropEvolution.exoticLevel', 'Farming Level Exotic Upgrades', 1 + inputs.exoticLevelAdditive / 100, { sourceDomain: 'farming' }),
    ];
}

function buildOGMultiplierContributors(
    inputs: FarmingOGFormulaInputs,
    starSignEquipped: boolean,
    silkrodeBonus: boolean,
): BreakdownContributor[] {
    const starSignMultiplier = starSignEquipped
        ? 1 + (inputs.bonusFromStarSign67 * (silkrodeBonus ? 2 : 1)) / 100
        : 1;

    return [
        multiplierContributor('farming.ogChance.pristine11', 'Pristine Charm: Taffy Disc', 1 + inputs.bonusFromPristineCharm11 / 100, { sourceDomain: 'sneaking' }),
        multiplierContributor('farming.ogChance.starSign67', 'O.G. Signalais Star Sign', starSignMultiplier, {
            sourceDomain: 'starSigns',
            note: starSignEquipped ? (silkrodeBonus ? 'Doubled by Silkrode Nanochip' : 'Equipped') : 'Not equipped',
        }),
        multiplierContributor('farming.ogChance.w6Merit2', 'World 6 Merit: OG Chance', 1 + inputs.bonusFromTaskBoard / 100, { sourceDomain: 'taskBoard' }),
        multiplierContributor('farming.ogChance.achieve365', inputs.achievementName365, 1 + inputs.bonusFromAchievement365 / 100, { sourceDomain: 'achievements' }),
        multiplierContributor('farming.ogChance.landRankTotal3', 'Land Rank OG Chance', 1 + inputs.landRankTotalOg / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.ogChance.exotic26', inputs.exotic26Name, 1 + inputs.exotic26 / 100, { sourceDomain: 'farming' }),
        multiplierContributor('farming.ogChance.exotic27', inputs.exotic27Name, 1 + inputs.exotic27 / 100, { sourceDomain: 'farming' }),
    ];
}

export interface PlotGrowthProjection {
    readonly growthTime: number;
    readonly overgrowthTime: number;
    readonly readyToCollect: boolean;
    readonly completedOgCycles: number;
}

/**
 * Pure constant-time growth projection from a plot's save-time baseline.
 * Matches the game's strict-'>' cycle completion boundary without mutating the plot.
 */
export const projectPlotGrowthFromSave = (plot: Plot, atMs: number): PlotGrowthProjection => {
    let growthTime = plot.savedGrowthTime;
    let overgrowthTime = plot.savedOvergrowthTime;
    let readyToCollect = plot.savedReadyToCollect;
    let completedOgCycles = 0;

    const cycleDuration = plot.getFullCycleGrowthTime();
    let timeLeft = Math.max(0, (atMs / 1000 - plot.saveTime) * plot.growthRate);

    if (cycleDuration <= 0 || timeLeft <= 0) {
        return { growthTime, overgrowthTime, readyToCollect, completedOgCycles };
    }

    if (!readyToCollect && growthTime <= cycleDuration) {
        const firstGrowthNeed = cycleDuration - growthTime;
        if (timeLeft > firstGrowthNeed) {
            timeLeft -= firstGrowthNeed;
            growthTime = cycleDuration;
            readyToCollect = true;
        } else {
            growthTime += timeLeft;
            return { growthTime, overgrowthTime, readyToCollect, completedOgCycles };
        }
    }

    if (timeLeft > 0) {
        const firstOgNeed = cycleDuration - overgrowthTime;
        if (timeLeft > firstOgNeed) {
            timeLeft -= firstOgNeed;
            completedOgCycles += 1;
            overgrowthTime = 0;

            const extraFullCycles = Math.ceil(timeLeft / cycleDuration) - 1;
            if (extraFullCycles > 0) {
                completedOgCycles += extraFullCycles;
                timeLeft -= extraFullCycles * cycleDuration;
            }
            overgrowthTime = timeLeft;
        } else {
            overgrowthTime += timeLeft;
        }
    }

    return { growthTime, overgrowthTime, readyToCollect, completedOgCycles };
};

export class Plot {
    seed: Seed | undefined = undefined;
    // CropId
    cropIndex: number = 0;
    // If true can't evolve, but can still OverGrow
    locked: boolean = false;
    // Time in seconds since last Collecting or Planting, it stop incrementing once the plant is fully grown
    growthTime: number = 0;
    // Base quantity of crops to be collected 
    quantityToCollect: number = 0;
    // Level of Overgrowth 
    OGlevel: number = 0;
    // seconds since last cycle have ended, reset to 0 once an overgrow cycle end
    // Only start incrementing when plant is fully grown
    overgrowthTime: number = 0;

    // Multiplyer from multiples sources
    minimumQuantityMultiplyer: number = 0;
    maximumQuantityMultiplyer: number = 0;
    deterministicQuantityMultiplier: number = 0;

    growthRate: number = 0;

    possibleBaseQtyToCollectMin: number = 0;
    possibleBaseQtyToCollectMax: number = 0;

    nextOGChanceAllBonusEffect: number = 0;
    bonusOGChanceFromStarSign67: number = 0;

    landRank: number = 0;
    previousPlotLandRank: number = 0;
    landExp: number = 0;

    overgrowthCycleCompletedSinceLastLoggin: number = 0;
    saveTime: number = 0;
    lastRefresh: number = 0;
    savedGrowthTime: number = 0;
    savedOvergrowthTime: number = 0;
    savedReadyToCollect: boolean = false;

    // used to calculate Next Crop Chance
    farmingLevel: number = 0;
    nextCropChanceAllBonusEffect: number = 0;
    bonusCropChanceFromStarSign65: number = 0;
    private evolutionInputs?: FarmingEvolutionFormulaInputs;
    private ogInputs?: FarmingOGFormulaInputs;
    private quantityInputs?: FarmingQuantityFormulaInputs;
    private baseCropRollInputs?: FarmingBaseCropRollInputs;

    readyToCollect: boolean = false;

    constructor(public index: number) { }

    getFullCycleGrowthTime = (): number => {
        return this.seed?.getFullCycleGrowthTime(this.growthRate) ?? 0;
    }

    updateNextCropChanceFromInputs = (inputs: FarmingEvolutionFormulaInputs): void => {
        this.evolutionInputs = inputs;
        this.bonusCropChanceFromStarSign65 = inputs.bonusFromStarSign65;
        this.farmingLevel = inputs.farmingLevel;
        this.nextCropChanceAllBonusEffect = this.getEvolutionMultiplierBreakdown(false, false).value;
    }

    updateNextCropChance = (
        farmingLevel: number,
        summoningLevel: number,
        bonusFromMarketUpgrade4: number,
        bonusFromMarketUpgrade9: number,
        bonusFromWinningBonus10: number,
        bonusFromAlchemyBubbleCropChapter: number,
        bonusFromAlchemyBubbleCropiusMapper: number,
        bonusFromVial66: number,
        bonusFromMeal62: number,
        bonusFromMeal66: number,
        bonusFromStampCropEvo: number,
        bonusFromStarSign65: number,
        bonusFromRiftFarming1: number,
        bonusFromAchievement355: number,
        bonusFromKillRoy1: number,
        bonusFromLandRankTotalEvoChance: number,
        bonusFromLandRankEvoChanceFromCurrentRank: number,
        bonusFromVoting29: number,
        extra?: {
            lamp20: number;
            sushi35: number;
            cardW7b5Bonus: number;
            cardW7b5Name?: string;
            achievementName355?: string;
            vault78: number;
            monumentWisdom4: number;
            grimoire14: number;
            talent205: number;
            button5: number;
            sticker4: number;
            sticker4Name?: string;
            exotic0: number;
            exotic0Name?: string;
            exotic1: number;
            exotic1Name?: string;
            exotic2: number;
            exotic2Name?: string;
            exotic3: number;
            exotic3Name?: string;
            exoticLevelAdditive: number;
        },
    ) => {
        this.updateNextCropChanceFromInputs({
            farmingLevel,
            summoningLevel,
            bonusFromMarketUpgrade4,
            bonusFromMarketUpgrade9,
            bonusFromWinningBonus10,
            bonusFromAlchemyBubbleCropChapter,
            bonusFromAlchemyBubbleCropiusMapper,
            bonusFromVial66,
            bonusFromMeal62,
            bonusFromMeal66,
            bonusFromStampCropEvo,
            bonusFromStarSign65,
            bonusFromRiftFarming1,
            bonusFromAchievement355,
            achievementName355: extra?.achievementName355 ?? 'World 6 Achievement',
            bonusFromKillRoy1,
            landRankBonusTotal: bonusFromLandRankTotalEvoChance,
            landRankBonusCurrentRank: bonusFromLandRankEvoChanceFromCurrentRank,
            bonusFromVoting29,
            lamp20: extra?.lamp20 ?? 0,
            sushi35: extra?.sushi35 ?? 0,
            cardW7b5Bonus: extra?.cardW7b5Bonus ?? 0,
            cardW7b5Name: extra?.cardW7b5Name ?? 'World 7',
            vault78: extra?.vault78 ?? 0,
            monumentWisdom4: extra?.monumentWisdom4 ?? 0,
            grimoire14: extra?.grimoire14 ?? 0,
            talent205: extra?.talent205 ?? 1,
            button5: extra?.button5 ?? 0,
            sticker4: extra?.sticker4 ?? 0,
            sticker4Name: extra?.sticker4Name ?? 'Farming Sticker',
            exotic0: extra?.exotic0 ?? 0,
            exotic0Name: extra?.exotic0Name ?? 'Exotic Market',
            exotic1: extra?.exotic1 ?? 0,
            exotic1Name: extra?.exotic1Name ?? 'Exotic Market',
            exotic2: extra?.exotic2 ?? 0,
            exotic2Name: extra?.exotic2Name ?? 'Exotic Market',
            exotic3: extra?.exotic3 ?? 0,
            exotic3Name: extra?.exotic3Name ?? 'Exotic Market',
            exoticLevelAdditive: extra?.exoticLevelAdditive ?? 0,
        });
    }

    updatePlotNextOGChanceFromInputs = (inputs: FarmingOGFormulaInputs): void => {
        this.ogInputs = inputs;
        this.bonusOGChanceFromStarSign67 = inputs.bonusFromStarSign67;
        this.nextOGChanceAllBonusEffect = this.getOGMultiplierBreakdown(false, false).value;
    }

    updatePlotNextOGchance = (bonusFromMarketUpgrade11: number, bonusFromPristineCharm11: number, bonusFromStarSign67: number, bonusFromTaskBoard: number, bonusFromAchievement365: number, bonusOGChanceFromLandRankTotal: number, exotic26: number = 0, exotic27: number = 0) => {
        this.updatePlotNextOGChanceFromInputs({
            bonusFromMarketUpgrade11,
            bonusFromPristineCharm11,
            bonusFromStarSign67,
            bonusFromTaskBoard,
            bonusFromAchievement365,
            achievementName365: 'World 6 Achievement',
            landRankTotalOg: bonusOGChanceFromLandRankTotal,
            exotic26,
            exotic26Name: 'Exotic Market',
            exotic27,
            exotic27Name: 'Exotic Market',
        });
    }

    updatePlotCropQuantityMultiplyer = (
        bonusFromMarket5: number,
        bonusFromLandRankTotal: number,
        bonusFromLandRankCurrent: number,
        bonusFromVoting: number,
        valueGmoBonus: number = 1,
        cap: number = 1e4,
        exoticDoublePetal: number = 0,
    ) => {
        this.quantityInputs = {
            bonusFromMarket5,
            exoticDoublePetal,
            landRankBonusTotal: bonusFromLandRankTotal,
            landRankBonusCurrentRank: bonusFromLandRankCurrent,
            bonusFromVoting29: bonusFromVoting,
            valueGmoBonus,
            cap,
        };
        this.deterministicQuantityMultiplier = this.getCropQuantityMultiplierBreakdown('deterministic').value;
        this.minimumQuantityMultiplyer = this.getCropQuantityMultiplierBreakdown('min').value;
        this.maximumQuantityMultiplyer = this.getCropQuantityMultiplierBreakdown('max').value;
    }

    getEvolutionMultiplierBreakdown = (starSignEquipped: boolean, silkrodeBonus: boolean): StatBreakdown => {
        const inputs = this.evolutionInputs;
        if (!inputs || inputs.farmingLevel < 2) {
            return createStatBreakdown({
                id: `farming.plot.${this.index}.evolutionMultiplier`,
                name: `Plot #${this.index + 1} Evolution Multiplier`,
                format: 'multiplier',
                suffix: 'x',
                pools: [],
            });
        }

        return createStatBreakdown({
            id: `farming.plot.${this.index}.evolutionMultiplier`,
            name: `Plot #${this.index + 1} Evolution Multiplier`,
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'farming.cropEvolution.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.cropEvolution.baseValue', 'Base Multiplier', 1, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.cropEvolution.multipliers',
                    label: 'Evolution Multipliers',
                    kind: 'multiply',
                    contributors: buildEvolutionMultiplierContributors(inputs, starSignEquipped, silkrodeBonus, {
                        plotIndex: this.index,
                        landRank: this.landRank,
                    }),
                },
            ],
        });
    }

    getEvolutionChanceBreakdown = (starSignEquipped: boolean, silkrodeBonus: boolean): StatBreakdown => {
        const inputs = this.evolutionInputs;
        if (!inputs || this.farmingLevel < 2 || !this.seed || this.cropIndex == this.seed.data.cropIdMax) {
            return createStatBreakdown({
                id: `farming.plot.${this.index}.evolutionChance`,
                name: `Plot #${this.index + 1} Crop Evolution Chance`,
                format: 'percent',
                pools: [],
            });
        }

        const seedBaseEvolutionChance = 0.3;
        const decayBase = this.seed.data.nextCropDecay === 6942e-8 ? 1 / Math.pow(10, 110) : this.seed.data.nextCropDecay;
        const tierSteps = this.cropIndex - this.seed.data.cropIdMin;
        const tierDecayFactor = Math.pow(decayBase, tierSteps);

        return createStatBreakdown({
            id: `farming.plot.${this.index}.evolutionChance`,
            name: `Plot #${this.index + 1} Crop Evolution Chance`,
            format: 'percent',
            pools: [
                {
                    id: 'farming.plot.evolution.base',
                    label: 'Base Multiplier',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.plot.evolution.baseValue', 'Base', 1, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.plot.evolution.multipliers',
                    label: 'Evolution Multipliers',
                    kind: 'multiply',
                    contributors: buildEvolutionMultiplierContributors(inputs, starSignEquipped, silkrodeBonus, {
                        plotIndex: this.index,
                        landRank: this.landRank,
                    }),
                },
                {
                    id: 'farming.plot.evolution.seedDecay',
                    label: 'Seed Evolution Odds',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('farming.plot.evolution.seedBase', `${this.seed.data.name} Seed Base Chance`, seedBaseEvolutionChance, { sourceDomain: 'farming' }),
                        multiplierContributor('farming.plot.evolution.tierDecay', `Crop Tier Decay (Tier ${tierSteps})`, tierDecayFactor, { sourceDomain: 'farming' }),
                    ],
                },
            ],
        });
    }

    getOGMultiplierBreakdown = (starSignEquipped: boolean, silkrodeBonus: boolean): StatBreakdown => {
        const inputs = this.ogInputs;
        if (!inputs) {
            return createStatBreakdown({
                id: `farming.plot.${this.index}.ogMultiplier`,
                name: `Plot #${this.index + 1} OG Multiplier`,
                format: 'multiplier',
                suffix: 'x',
                pools: [],
            });
        }

        return createStatBreakdown({
            id: `farming.plot.${this.index}.ogMultiplier`,
            name: `Plot #${this.index + 1} OG Multiplier`,
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'farming.ogChance.base',
                    label: 'OG Fertilizer',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.ogChance.market11', 'OG Fertilizer', Math.max(1, inputs.bonusFromMarketUpgrade11), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.ogChance.multipliers',
                    label: 'Multipliers',
                    kind: 'multiply',
                    contributors: buildOGMultiplierContributors(inputs, starSignEquipped, silkrodeBonus),
                },
            ],
        });
    }

    getNextOGChanceBreakdown = (
        starSignEquipped: boolean,
        silkrodeBonus: boolean,
        currentOGlevel: number = this.OGlevel,
    ): StatBreakdown => {
        const inputs = this.ogInputs;
        if (!inputs) {
            return createStatBreakdown({
                id: `farming.plot.${this.index}.ogChance`,
                name: `Plot #${this.index + 1} Next OG Chance`,
                format: 'percent',
                pools: [],
            });
        }

        return createStatBreakdown({
            id: `farming.plot.${this.index}.ogChance`,
            name: `Plot #${this.index + 1} Next OG Chance`,
            format: 'percent',
            pools: [
                {
                    id: 'farming.plot.og.decay',
                    label: 'Overgrowth Level Decay',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.plot.og.levelDecay', `OG Level ${currentOGlevel} Base Odds`, Math.pow(0.4, currentOGlevel + 1), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.plot.og.multipliers',
                    label: 'Overgrowth Multipliers',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('farming.ogChance.market11', 'OG Fertilizer', Math.max(1, inputs.bonusFromMarketUpgrade11), { sourceDomain: 'farming' }),
                        ...buildOGMultiplierContributors(inputs, starSignEquipped, silkrodeBonus),
                    ],
                },
            ],
        });
    }

    getCropQuantityMultiplierBreakdown = (
        rollMode: 'deterministic' | 'min' | 'max' = 'deterministic',
    ): StatBreakdown => {
        const inputs = this.quantityInputs;
        if (!inputs) {
            return createStatBreakdown({
                id: `farming.plot.${this.index}.cropQuantity`,
                name: `Plot #${this.index + 1} Crop Quantity Multiplier`,
                format: 'multiplier',
                suffix: 'x',
                pools: [],
            });
        }

        const totalRollBonus = inputs.bonusFromMarket5 + inputs.exoticDoublePetal;
        const rollBase = rollMode === 'deterministic'
            ? 1
            : Math.max(1, Math.floor(1 + ((rollMode === 'max' ? 0.9999 : 0) + totalRollBonus / 100)));
        const baseLabel = rollMode === 'deterministic'
            ? 'Base Multiplier'
            : rollMode === 'max'
                ? 'Double Crop Roll (Max)'
                : 'Double Crop Roll (Min)';

        return createStatBreakdown({
            id: `farming.plot.${this.index}.cropQuantity`,
            name: `Plot #${this.index + 1} Crop Quantity Multiplier`,
            format: 'multiplier',
            suffix: 'x',
            max: inputs.cap,
            pools: [
                {
                    id: 'farming.cropQuantity.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.cropQuantity.baseValue', baseLabel, rollBase, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.cropQuantity.multipliers',
                    label: 'Quantity Multipliers',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('farming.cropQuantity.landRankTotal1', 'Land Rank Harvest Total', 1 + inputs.landRankBonusTotal / 100, { sourceDomain: 'farming' }),
                        multiplierContributor('farming.cropQuantity.gmo14', 'Value GMO', Math.max(1, inputs.valueGmoBonus), { sourceDomain: 'farming' }),
                        multiplierContributor(
                            'farming.cropQuantity.plotRankAndVote',
                            `Plot #${this.index + 1} Land Rank (Lv ${this.landRank}) & Weekly Ballot`,
                            1 + (inputs.landRankBonusCurrentRank * this.landRank + inputs.bonusFromVoting29) / 100,
                            { sourceDomain: 'farming' },
                        ),
                    ],
                },
                {
                    id: 'farming.cropQuantity.round',
                    label: 'Rounding',
                    kind: 'round',
                    contributors: [],
                },
                {
                    id: 'farming.cropQuantity.cap',
                    label: 'Crop Value Cap',
                    kind: 'clamp',
                    max: inputs.cap,
                    transformLabel: 'Crop Value Cap',
                    contributors: [],
                },
            ],
        });
    }

    updatePossibleBaseQuantityFromInputs = (inputs: FarmingBaseCropRollInputs): void => {
        this.baseCropRollInputs = inputs;
        this.possibleBaseQtyToCollectMin = this.getBaseCropRollBreakdown('min').value;
        this.possibleBaseQtyToCollectMax = this.getBaseCropRollBreakdown('max').value;
    }

    getBaseCropRollBreakdown = (bound: 'min' | 'max' = 'min'): StatBreakdown => {
        const inputs = this.baseCropRollInputs;
        const boundLabel = bound === 'max' ? 'Maximum' : 'Minimum';
        if (!inputs) {
            return createStatBreakdown({
                id: `farming.plot.${this.index}.baseCropRoll.${bound}`,
                name: `Plot #${this.index + 1} Base Crop Roll (${boundLabel})`,
                format: 'number',
                pools: [],
            });
        }

        const baseRoll = bound === 'max' ? 1.9999 : 1;
        return createStatBreakdown({
            id: `farming.plot.${this.index}.baseCropRoll.${bound}`,
            name: `Plot #${this.index + 1} Base Crop Roll (${boundLabel})`,
            format: 'number',
            pools: [
                {
                    id: 'farming.baseCropRoll.base',
                    label: 'Base Roll',
                    kind: 'base',
                    contributors: [
                        baseContributor(
                            'farming.baseCropRoll.baseRoll',
                            bound === 'max' ? 'Base Crop Roll (Upper Bound)' : 'Base Crop Roll (Lower Bound)',
                            baseRoll,
                            { sourceDomain: 'farming' },
                        ),
                    ],
                },
                {
                    id: 'farming.baseCropRoll.bonusChance',
                    label: 'Extra Base Crop Chance',
                    kind: 'addPercent',
                    percentMode: 'direct',
                    contributors: [
                        percentContributor('farming.baseCropRoll.market1', 'Day Market — Product Doubler', inputs.bonusFromMarketUpgrade1, { sourceDomain: 'farming' }),
                        percentContributor('farming.baseCropRoll.gemShop139', 'Gem Shop — Insta-Grow / Plot Bonus', 20 * inputs.purchasesFromGemShopBonus139, { sourceDomain: 'gemShop' }),
                        percentContributor('farming.baseCropRoll.exotic31', inputs.exotic31Name, inputs.exotic31, { sourceDomain: 'farming' }),
                        percentContributor('farming.baseCropRoll.exotic32', inputs.exotic32Name, inputs.exotic32, { sourceDomain: 'farming' }),
                        percentContributor('farming.baseCropRoll.exotic33', inputs.exotic33Name, inputs.exotic33, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.baseCropRoll.floor',
                    label: 'Floor',
                    kind: 'floor',
                    contributors: [],
                },
            ],
        });
    }

    getHarvestQuantityBreakdown = (rollMode: 'min' | 'max' = 'min'): StatBreakdown => {
        const multiplierBreakdown = this.getCropQuantityMultiplierBreakdown(rollMode);
        const ogMultiplier = Math.max(1, this.getOGmultiplyer());
        const boundLabel = rollMode === 'max' ? 'Maximum' : 'Minimum';
        return createStatBreakdown({
            id: `farming.plot.${this.index}.harvestQuantity.${rollMode}`,
            name: `Plot #${this.index + 1} Harvest Quantity (${boundLabel})`,
            format: 'number',
            pools: [
                {
                    id: 'farming.plot.harvest.base',
                    label: 'Base Harvest',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.plot.harvest.baseQty', 'Base Crops Ready', this.quantityToCollect, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.plot.harvest.og',
                    label: 'Overgrowth Multiplier',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('farming.plot.harvest.ogMult', `Overgrowth (OG Lv ${this.OGlevel})`, ogMultiplier, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.plot.harvest.quantityMult',
                    label: 'Crop Quantity Multiplier',
                    kind: 'multiply',
                    subPools: multiplierBreakdown.pools,
                    contributors: [],
                },
            ],
        });
    }

    updatePlotGrowthSinceLastRefresh = (atMs: number = Date.now()) => {
        const projected = projectPlotGrowthFromSave(this, atMs);
        this.lastRefresh = atMs / 1000;
        this.growthTime = projected.growthTime;
        this.overgrowthTime = projected.overgrowthTime;
        this.readyToCollect = projected.readyToCollect;
        this.overgrowthCycleCompletedSinceLastLoggin = projected.completedOgCycles;
    }

    getEvolutionChance = (starSignEquipped: boolean, silkrodeBonus: boolean) => {
        return this.getEvolutionChanceBreakdown(starSignEquipped, silkrodeBonus).value;
    }

    getPlotNextOGChance = (starSignEquipped: boolean, silkrodeBonus: boolean, currentOGlevel: number = this.OGlevel) => {
        return this.getNextOGChanceBreakdown(starSignEquipped, silkrodeBonus, currentOGlevel).value;
    }

    getNextCropChanceStarSignBonus = (starSignEquipped: boolean, silkrodeBonus: boolean) => {
        return starSignEquipped ? (silkrodeBonus ? (1 + ((this.bonusCropChanceFromStarSign65 * 2) * this.farmingLevel) / 100) : (1 + (this.bonusCropChanceFromStarSign65 * this.farmingLevel) / 100)) : 1;
    }

    getOGChanceStarSignBonus = (starSignEquipped: boolean, silkrodeBonus: boolean) => {
        return starSignEquipped ? (silkrodeBonus ? (1 + (this.bonusOGChanceFromStarSign67 * 2) / 100) : (1 + this.bonusOGChanceFromStarSign67 / 100)) : 1;
    }

    getGrowthStage(
        growthTime: number = this.growthTime,
        readyToCollect: boolean = this.readyToCollect,
    ): PlotGrowthStage {
        const cycleTime = this.getFullCycleGrowthTime();

        switch (true) {
            case this.seed == undefined || this.seed?.index == -1 || cycleTime == 0: return PlotGrowthStage.Empty;
            case readyToCollect == true: return PlotGrowthStage.Grown;
            case growthTime >= (cycleTime * 4 / 5): return PlotGrowthStage.GrowStage4;
            case growthTime >= (cycleTime * 3 / 5): return PlotGrowthStage.GrowStage3;
            case growthTime >= (cycleTime * 2 / 5): return PlotGrowthStage.GrowStage2;
            case growthTime >= (cycleTime * 1 / 5): return PlotGrowthStage.GrowStage1;
            case growthTime >= 0: return PlotGrowthStage.Planted;
            default: return PlotGrowthStage.Empty;
        }
    }

    getExpToNextRank = () => {
        return (10 + (7 * this.landRank + 25 * Math.floor(this.landRank / 5))) * Math.pow(1.11, this.landRank);
    }

    getMinQuantityToCollect(baseQuantity: number = this.quantityToCollect): number {
        return baseQuantity * Math.max(1, this.getOGmultiplyer()) * this.minimumQuantityMultiplyer;
    }

    getMaxQuantityToCollect(baseQuantity: number = this.quantityToCollect): number {
        return baseQuantity * Math.max(1, this.getOGmultiplyer()) * this.maximumQuantityMultiplyer;
    }

    getOGmultiplyer = (): number => {
        return Math.min(1E9, Math.max(1, Math.pow(2, this.OGlevel)));
    }

    static getPlotGrowStageImageData(stage: PlotGrowthStage, seedId: number): ImageData {
        if (stage == PlotGrowthStage.Empty || seedId < 0) {
            return {
                location: `FarmPlant0`,
                height: 78,
                width: 86
            }
        } else {
            return {
                location: `FarmPlant${stage + (6 * seedId)}`,
                height: 78,
                width: 86
            }
        }
    }
}

export class CropScientistBonus {
    unlocked: boolean = false;
    bonusValue: number = 0;

    constructor(public bonusText: CropScientistBonusText, public bonusPerCrop: number, public jadeUpgradeId: number) { }
}

export class CropScientist {
    unlocked: boolean = false;
    bonuses: CropScientistBonus[] = [];
    discoveredCrops: number = 0;
    jadeUpgradeId = 22;

    constructor() {
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.TotalDamage, 20, 27));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.PlantEvolutionChance, 1.02, 24));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.JadeCoinGain, 8, 25));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.CookingSpeed, 1.10, 26));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.CashBonus, 15, 23));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.ShinyPetLvlUpRate, 7, 28));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.BaseCritterPerTrap, 0.1, 29));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.DropRate, 1, 38));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.Spelunky, 5, 40));
        this.bonuses.push(new CropScientistBonus(CropScientistBonusText.ResearchExp, 1, 44));
    }

    updateCropScientistBonusValues = (cropsFound: number, bonusFromLabBonus17: number, bonusFromGrimoireBonus22: number, bonusFromExoticMarket40: number, bonusFromVault79: number) => {
        this.discoveredCrops = cropsFound;
        const multiplier = (1 + bonusFromLabBonus17 / 100) * (1 + (bonusFromGrimoireBonus22 + bonusFromExoticMarket40 + bonusFromVault79) / 100);
        const roundedCropsFound = Math.round(cropsFound);

        this.bonuses.forEach(bonus => {
            switch (bonus.bonusText) {
                case CropScientistBonusText.CookingSpeed:
                case CropScientistBonusText.PlantEvolutionChance:
                    bonus.bonusValue = Math.pow(bonus.bonusPerCrop, roundedCropsFound) * multiplier;
                    break;
                case CropScientistBonusText.DropRate:
                    bonus.bonusValue = Math.round(Math.max(0, roundedCropsFound - 100)) * multiplier;
                    break;
                case CropScientistBonusText.Spelunky:
                    bonus.bonusValue = 5 * Math.round(Math.max(0, roundedCropsFound - 200)) * multiplier;
                    break;
                case CropScientistBonusText.ResearchExp:
                    bonus.bonusValue = Math.round(Math.max(0, Math.floor((roundedCropsFound - 200) / 10))) * multiplier;
                    break;
                case CropScientistBonusText.ShinyPetLvlUpRate:
                case CropScientistBonusText.CashBonus:
                case CropScientistBonusText.JadeCoinGain:
                case CropScientistBonusText.TotalDamage:
                case CropScientistBonusText.BaseCritterPerTrap:
                default:
                    bonus.bonusValue = (bonus.bonusPerCrop * roundedCropsFound) * multiplier;
                    break;
            }
        })
    }

    updateUnlockedCropScientist = (jadeUpgrades: JadeUpgrade[]) => {
        this.unlocked = jadeUpgrades.find(upgrade => upgrade.index == this.jadeUpgradeId)?.purchased ?? false;

        if (this.unlocked) {
            this.bonuses.forEach(bonus => {
                bonus.unlocked = jadeUpgrades.find(upgrade => upgrade.index == bonus.jadeUpgradeId)?.purchased ?? false;
            })
        }
    }

    getBonus(bonus: CropScientistBonusText): number {
        const foundBonus = this.bonuses.find(foundBonus => foundBonus.bonusText == bonus && foundBonus.unlocked == true);

        if (foundBonus) {
            return foundBonus.bonusValue;
        } else {
            return 0;
        }
    }

    getBonusText(bonus: CropScientistBonusText): string {
        return bonus.replace(/{/, nFormatter(this.getBonus(bonus)));
    }

    getShortBonusText(bonus: CropScientistBonusText): string {
        const bonusValue = this.getBonus(bonus);

        switch (bonus) {
            case CropScientistBonusText.CookingSpeed:
            case CropScientistBonusText.PlantEvolutionChance:
                return `x${nFormatter(bonusValue)}`;
            case CropScientistBonusText.BaseCritterPerTrap:
                return `+${nFormatter(bonusValue)}`;
            case CropScientistBonusText.DropRate:
            case CropScientistBonusText.Spelunky:
            case CropScientistBonusText.ResearchExp:
            case CropScientistBonusText.ShinyPetLvlUpRate:
            case CropScientistBonusText.CashBonus:
            case CropScientistBonusText.JadeCoinGain:
            case CropScientistBonusText.TotalDamage:
            default:
                return `+${nFormatter(bonusValue)}%`;
        }
    }

    static getBonusTitle(bonus: CropScientistBonusText): string {
        switch (bonus) {
            case CropScientistBonusText.CookingSpeed:
                return "Meal Speed";
            case CropScientistBonusText.PlantEvolutionChance:
                return "Gaming Evo";
            case CropScientistBonusText.ShinyPetLvlUpRate:
                return "Pet Rate";
            case CropScientistBonusText.CashBonus:
                return "Cash";
            case CropScientistBonusText.JadeCoinGain:
                return "Jade coins";
            case CropScientistBonusText.TotalDamage:
                return "Damage";
            case CropScientistBonusText.BaseCritterPerTrap:
                return "Critters";
            case CropScientistBonusText.DropRate:
                return "Drop Rate";
            case CropScientistBonusText.Spelunky:
                return "Spelunky";
            case CropScientistBonusText.ResearchExp:
                return "Research EXP";
            default:
                return "Unknown bonus";
        }
    }
}

export class FarmingSticker {
    index: number;
    name: string;
    description: string;
    bonusPerSticker: number;

    count: number = 0;
    bonusValue: number = 0;
    isMultiplicative: boolean;
    private findOddsMultiplier: number = 0;

    constructor(data: FarmingStickerModel) {
        this.index = data.index;
        this.name = data.name;
        this.description = data.description;
        this.bonusPerSticker = data.bonusPerSticker;
        this.isMultiplicative = this.index !== 1 && this.index !== 2;
    }

    static fromBase(data: FarmingStickerBase[]): FarmingSticker[] {
        return data.map(sticker => new FarmingSticker(sticker.data));
    }

    getImageData(): ImageData {
        return { location: `FarmStickerB${this.index}`, width: 80, height: 80 };
    }

    parse(count: number): void {
        this.count = count;
        this.bonusValue = 0;
        this.findOddsMultiplier = 0;
        this.isMultiplicative = this.index !== 1 && this.index !== 2;
    }

    updateFindInputs(oddsMultiplier: number, multiplicativeResearchAndArtifact: boolean): void {
        this.findOddsMultiplier = oddsMultiplier;
        this.isMultiplicative = (this.index !== 1 && this.index !== 2) || multiplicativeResearchAndArtifact;
    }

    getFindProbability(): number {
        return this.findOddsMultiplier
            / (5000 * Math.pow(7, this.index) * Math.pow(Math.max(10 - this.count, 5), this.count));
    }

    updateBonus(researchAndEventMultiplier: number, superbitMultiplier: number): void {
        this.bonusValue = researchAndEventMultiplier * superbitMultiplier * this.count * this.bonusPerSticker;
    }

    getBonus(): number {
        return this.bonusValue;
    }
}

export class Farming extends Domain {
    farmPlots: Plot[] = [];
    landrankDatabase: LandRankDataBase = new LandRankDataBase(); // Should init here like marketUpgrades and seeds when available from wiki bot
    marketUpgrades: MarketUpgrade[] = initMarketInfoRepo().map((upgrade) => { return new MarketUpgrade(upgrade.index, upgrade.data) });
    seeds: Seed[] = initSeedInfoRepo().map((seed) => { return new Seed(seed.index, seed.data) });
    starSignEvoUnlocked: boolean = false;
    starSignEvoInfinity: boolean = false;
    starSignOGUnlocked: boolean = false;
    starSignOGInfinity: boolean = false;

    cropDepot: Crop[] = [];
    cropsToCollect: CropQuantity[] = [];
    cropScientist: CropScientist = new CropScientist();
    growthRateBreakdown: StatBreakdown = createStatBreakdown({
        id: 'farming.growthRate',
        name: 'Crop Growth Speed',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    cropEvolutionBreakdown: StatBreakdown = createStatBreakdown({
        id: 'farming.cropEvolution',
        name: 'Account Crop Evolution',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    ogChanceBreakdown: StatBreakdown = createStatBreakdown({
        id: 'farming.ogChance',
        name: 'Account OG Chance',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    cropQuantityBreakdown: StatBreakdown = createStatBreakdown({
        id: 'farming.cropQuantity',
        name: 'Account Crop Value',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    private evolutionFormulaInputs?: FarmingEvolutionFormulaInputs;
    private ogFormulaInputs?: FarmingOGFormulaInputs;
    private quantityFormulaInputs?: FarmingQuantityFormulaInputs;
    magicBeansFromDepotBreakdown: StatBreakdown = createStatBreakdown({
        id: 'farming.magicBeansFromDepot',
        name: 'Magic Beans from Trade',
        format: 'number',
        pools: [],
    });
    stickerOddsMultiplierBreakdown: StatBreakdown = createStatBreakdown({
        id: 'farming.stickerOddsMultiplier',
        name: 'Sticker Find Multiplier',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });

    canOvergrow: boolean = false;
    canLevelLandRank: boolean = false;
    magicBeansOwned: number = 0;
    landRankPointsTotal: number = 0;
    landRankPointsSpent: number = 0;
    instaGrowToolLeft: number = 0;
    farmingLevel: number = 0;
    growthRate: number = 0;
    magicBeansFromDepot: number = 0;
    discoveredCrops: number = 0;
    registeredCropCount: number = 0;
    stickers: FarmingSticker[] = FarmingSticker.fromBase(initFarmingStickerRepo());
    totalStickers: number = 0;
    exoticMarketUpgrades: ExoticMarketUpgrade[] = ExoticMarketUpgrade.fromBase(
        initExoticMarketRepo().filter(upgrade => upgrade.index < 60));
    private exoticMarketWeek: number = 0;
    private exoticMarketRotations: ExoticMarketRotation[] = [];
    private stickerOddsResetCount: number = 0;
    private stickerDamagePercent: number = 0;
    private landRankExpMenagerieBonus: number = 0;
    private landRankExpTalentBonus: number = 0;
    marketCostMultiplier: number = 1;
    organicLabelsOwned: number = 0;
    organicLabelsAvailable: number = 0;

    cropNames = ["Apple", "Orange", "Lemon", "Pear", "Strawberry", "Bananas", "Blueberry", "Red Grapes", "Red Pear", "Pineapple", "Lime", "Raspberry", "Fig", "Peach", "Purple Grapes", "Yellow Pear", "Watermelon", "Green Grapes", "Dragon Fruit", "Mango", "Gold Blueberry",
        "Carrot", "Potato", "Beat", "Tomato", "Artichoke", "Roma Tomato", "Butternut Squash", "Avocado", "Red Pepper", "Broccoli", "Beatroot", "Coconut", "Sliced Tomato", "Cashew", "Turnip", "Coffee Bean", "Pumpkin", "Sliced Cucumber", "Eggplant", "Lettuce", "Garlic", "Green Beans", "Bell Pepper", "Corn", "Gold Sliced Tomato",
        "Daisy", "Flour", "Stargazer Lily", "Rose", "Sunflower", "Blue Daisy", "Pansy", "Tulip", "Pink Daisy", "Cauliflower", "Cape Marguerite Daisy", "Papua Black Orchid", "Muffin", "Black Rose", "Golden Tulip",
        "Sake Maki", "Salmon Nigiri", "Temaki", "Hamaguri", "Onigiri", "Ama-ebi", "Cup Ramen", "Daikon Maki", "Sushi 9", "Kake Soba", "Ikura", "Sushi 12", "Miso Soup", "Sushi 13", "Avocado Maki", "Ebi Nigiri", "Instant Noodles", "Blue Ikura", "Tako Nigiri", "Soy Sauce", "Sushi 14", "Neko Rice", "Shrimp Tempura",
        "Mushroom 1", "Mushroom 2", "Mushroom 3", "Mushroom 4", "Mushroom 5", "Mushroom 6", "Mushroom 7", "Mushroom 8", "Mushroom 9", "Mushroom 10", "Mushroom 11", "Mushroom 12", "Mushroom 13", "Mushroom 14", "Mushroom 15", "Mushroom 16", "Mushroom 17", "Mushroom 18", "Mushroom 19", "Mushroom 20", "Mushroom 21", "Mushroom 22", "Mushroom 23",
        "Glassy Bananas", "Glassy Mango", "Glassy Mushroom 21", "Glassy Maki", "Glassy Broccoli", "Glassy Carrot", "Glassy Sliced Tomato", "Glassy Watermellon", "Glassy Shrimp Tempura", "Glassy Rose", "Glassy Lettuce", "Glassy Onigiri", "Glassy Corn",
        "Red Glassy Bananas", "Red Glassy Mango", "Red Glassy Broccoli", "Red Glassy Carrot", "Red Glassy Sliced Tomato", "Red Glassy Watermellon", "Red Glassy Shrimp Tempura", "Red Glassy Rose", "Red Glassy Onigiri", "Red Glassy Corn",
        "Green Glassy Bananas", "Green Glassy Mango", "Green Glassy Broccoli", "Green Glassy Carrot", "Green Glassy Sliced Tomato", "Green Glassy Watermellon", "Green Glassy Shrimp Tempura", "Green Glassy Rose", "Green Glassy Onigiri", "Green Glassy Corn",
        "White Glassy Bananas", "White Glassy Mango", "White Glassy Broccoli", "White Glassy Carrot", "White Glassy Sliced Tomato", "White Glassy Watermellon", "White Glassy Shrimp Tempura", "White Glassy Rose", "White Glassy Onigiri", "White Glassy Corn",
        "Purple Glassy Bananas", "Purple Glassy Mango", "Purple Glassy Broccoli", "Purple Glassy Carrot", "Purple Glassy Sliced Tomato", "Purple Glassy Watermellon", "Purple Glassy Shrimp Tempura", "Purple Glassy Rose", "Purple Glassy Onigiri", "Purple Glassy Corn"];

    getRawKeys(): RawData[] {
        return [
            { key: "FarmPlot", perPlayer: false, default: [] },
            { key: "FarmCrop", perPlayer: false, default: [] },
            { key: "FarmUpg", perPlayer: false, default: [] },
            { key: "FarmRank", perPlayer: false, default: [] },
            { key: "Research", perPlayer: false, default: [] },
            { key: "Spelunk", perPlayer: false, default: [] },
            { key: "TimeAway", perPlayer: false, default: {} },
            { key: "OptLacc", perPlayer: false, default: [] },
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        return this;
    }

    parse(data: Map<string, any>): void {
        const farming = data.get(this.dataKey) as Farming;
        const cropsData = data.get("FarmCrop") as object;
        farming.registeredCropCount = Object.keys(cropsData).length;
        const plotsData = data.get("FarmPlot") as number[][];
        const landRankData = data.get("FarmRank") as number[][];
        const upgradesData = data.get("FarmUpg") as number[];
        const researchData = data.get("Research") as number[][] | undefined;
        // Clear touched inputs before an old account can exit parsing without Farming data.
        const organicUpgradeIds = (data.get("Spelunk") as number[][])?.[50] ?? [];
        farming.exoticMarketUpgrades.forEach(upgrade => {
            upgrade.parse(Number(upgradesData?.[20 + upgrade.index]) || 0, organicUpgradeIds.includes(upgrade.index));
        });
        const savedGlobalTime = Number(data.get("TimeAway")?.GlobalTime) || 0;
        const savedWeek = Math.floor(savedGlobalTime / 604800);
        if (savedWeek !== farming.exoticMarketWeek) {
            farming.exoticMarketWeek = savedWeek;
            farming.exoticMarketRotations = [];
        }
        farming.stickerOddsResetCount = Number((data.get("OptLacc") as number[])?.[607]) || 0;
        farming.stickerDamagePercent = 0;
        farming.organicLabelsOwned = 0;
        farming.organicLabelsAvailable = 0;
        farming.landRankExpMenagerieBonus = 0;
        farming.landRankExpTalentBonus = 0;
        farming.landrankDatabase.resetBonusInputs();
        for (const upgrade of farming.landrankDatabase.upgrades) {
            upgrade.level = 0;
        }
        farming.stickers.forEach(sticker => {
            sticker.parse(Number(researchData?.[9]?.[sticker.index]) || 0);
        });
        farming.totalStickers = (researchData?.[9] ?? []).reduce(
            (total, stickers) => Math.round(total + (Number(stickers) || 0)),
            0,
        );

        // Old accounts won't have this data, exit early.
        if (!cropsData || (!plotsData || plotsData.length == 0) || (!upgradesData || upgradesData.length == 0) || (!landRankData || landRankData.length == 0)) {
            return;
        }

        const upgradesLevels = upgradesData.slice(2, -2);

        farming.magicBeansOwned = upgradesData[1];
        farming.instaGrowToolLeft = upgradesData[19];

        farming.cropDepot = [];
        farming.seeds.forEach((seed) => {
            for (let i = (seed.data.cropIdMin); i <= (seed.data.cropIdMax); i++) {
                farming.cropDepot.push(new Crop(i, seed));
            }
        })

        farming.discoveredCrops = 0;
        for (const [cropId, qty] of Object.entries(cropsData)) {
            const crop = farming.cropDepot.find(crop => crop.index == Number(cropId));
            if (crop) {
                crop.discovered = true;
                crop.quantityOwned = Number(qty);
                farming.discoveredCrops++;
            }
        }

        farming.updateUnlockedMarketBonuses();
        farming.marketUpgrades.forEach((upgrade) => {
            if (upgrade.index < upgradesLevels.length) {
                upgrade.level = upgradesLevels[upgrade.index];
            }
        });
        farming.canOvergrow = (farming.getMarketUpgradeBonusValue(8) > 0);
        farming.canLevelLandRank = (farming.getMarketUpgradeBonusValue(13) > 0);

        // landRankData[0] contains all land rank levels
        farming.landRankPointsTotal = landRankData[0].reduce((sum, rank) => sum + rank, 0);
        // landRankData[2] contains all upgrades levels
        farming.landRankPointsSpent = landRankData[2].reduce((sum, rank) => sum + rank, 0);
        farming.updateUnlockedLandRankUpgrades();
        farming.landrankDatabase.upgrades.forEach((upgrade) => {
            if (upgrade.index < landRankData[2].length) {
                upgrade.level = landRankData[2][upgrade.index];
            }
        });

        farming.farmPlots = [];
        plotsData.forEach((plotInfo, index) => {
            const plot: Plot = new Plot(index);
            // If seedIndex = -1 then the plot is empty, so no more information are needed (all other plotInfo should be at 0 anyway in this case)
            plot.seed = farming.seeds.find(seed => seed.index == plotInfo[0]) ?? undefined;
            if (plot.seed) {
                plot.growthTime = plotInfo[1];
                plot.cropIndex = plotInfo[2] + (plot.seed.data?.cropIdMin ?? 0);
                plot.locked = (plotInfo[3] == 1);
                plot.quantityToCollect = plotInfo[4];
                plot.OGlevel = plotInfo[5];
                plot.overgrowthTime = plotInfo[6];

                if (index < landRankData[0].length) {
                    plot.landRank = landRankData[0][index] ?? 0;
                }
                if (index < landRankData[1].length) {
                    plot.landExp = landRankData[1][index] ?? 0;
                }

                plot.readyToCollect = (plot.quantityToCollect > 0)
                plot.saveTime = savedGlobalTime;
                plot.savedGrowthTime = plot.growthTime;
                plot.savedOvergrowthTime = plot.overgrowthTime;
                plot.savedReadyToCollect = plot.readyToCollect;
            }
            farming.farmPlots.push(plot);
        });
    }

    getTotalStickers = (): number => {
        return this.totalStickers;
    }

    updateStickerDamageInput(researchDamagePercent: number): void {
        this.stickerDamagePercent = researchDamagePercent >= 1 ? researchDamagePercent : 0;
    }

    getStickerDamageMultiplier(): number {
        return 1 + this.stickerDamagePercent * this.getTotalStickers() / 100;
    }

    /** Return the raw sticker bonus in percentage points. */
    getStickerBonus(index: number): number {
        const sticker = this.stickers.find(sticker => sticker.index === index);
        return sticker?.getBonus() ?? 0;
    }

    updateLandRankExpInputs(players: readonly Player[], menagerieBonus: number): void {
        this.landRankExpMenagerieBonus = menagerieBonus;
        this.landRankExpTalentBonus = 0;

        // Account Farming displays project the strongest recipient's first talent effect.
        for (const player of players) {
            const talentBonus = Talent.getAccountTalentBonus(players, 206, player.finalTalentInputs);
            this.landRankExpTalentBonus = Math.max(this.landRankExpTalentBonus, talentBonus);
        }
    }

    /** Return the global Rank EXP multiplier breakdown, separate from Land Rank Database Soil EXP bonuses. */
    getLandRankExpBreakdown(): StatBreakdown {
        const exotic9 = this.getExoticMarketBonusValue(9);
        const exotic10 = this.getExoticMarketBonusValue(10);
        return createStatBreakdown({
            id: 'farming.landRankExp',
            name: 'Land Rank EXP Multiplier',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'farming.landRankExp.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.landRankExp.baseValue', 'Base Multiplier', 1, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.landRankExp.menagerie',
                    label: 'Menagerie',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.landRankExp.menagerieBonus', 'Menagerie: Land Rank EXP', this.landRankExpMenagerieBonus, { sourceDomain: 'menagerie' }),
                    ],
                },
                {
                    id: 'farming.landRankExp.talent',
                    label: 'Talent',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.landRankExp.talentBonus', 'Farming Talent: Land Rank EXP', this.landRankExpTalentBonus, { sourceDomain: 'talents' }),
                    ],
                },
                {
                    id: 'farming.landRankExp.additive',
                    label: 'Market & Exotic Additive',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.landRankExp.market7', this.marketUpgrades.find(upgrade => upgrade.index === 7)!.data.name, this.getMarketUpgradeBonusValue(7), { sourceDomain: 'farming' }),
                        compositeContributor(
                            'farming.landRankExp.exotic9_10',
                            'Exotic Market: Land Rank EXP I & II',
                            'addPercent',
                            [
                                percentContributor('farming.landRankExp.exotic9', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 9)!.data.name, exotic9, { sourceDomain: 'farming' }),
                                percentContributor('farming.landRankExp.exotic10', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 10)!.data.name, exotic10, { sourceDomain: 'farming' }),
                            ],
                            items => items[0].currentValue + items[1].currentValue,
                            { sourceDomain: 'farming' },
                        ),
                        percentContributor('farming.landRankExp.exotic11', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 11)!.data.name, this.getExoticMarketBonusValue(11), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.landRankExp.exotic12',
                    label: 'Exotic Multiplier I',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.landRankExp.exotic12Bonus', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 12)!.data.name, this.getExoticMarketBonusValue(12), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.landRankExp.exotic13',
                    label: 'Exotic Multiplier II',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.landRankExp.exotic13Bonus', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 13)!.data.name, this.getExoticMarketBonusValue(13), { sourceDomain: 'farming' }),
                    ],
                },
            ],
        });
    }

    /** Return the global Rank EXP multiplier, separate from Land Rank Database Soil EXP bonuses. */
    getLandRankExpMultiplier(): number {
        return this.getLandRankExpBreakdown().value;
    }

    updateUnlockedMarketBonuses = () => {
        this.marketUpgrades.forEach(upgrade => {
            upgrade.unlocked = (upgrade.data.cropReq <= this.discoveredCrops);
        });
    }

    updateUnlockedLandRankUpgrades = () => {
        this.landrankDatabase.upgrades.forEach(upgrade => {
            upgrade.unlocked = this.canLevelLandRank ? (this.landRankPointsTotal >= upgrade.unlockThreshold) : false;
        });
    }

    updateGrowthRate = (bonusFromVial64: number, bonusFromWinnerBonus2: number) => {
        const gmoSpeed = Math.max(1, this.getMarketUpgradeBonusValue(10));
        const market2 = this.getMarketUpgradeBonusValue(2);
        const exotic30 = this.getExoticMarketBonusValue(30);

        this.growthRateBreakdown = createStatBreakdown({
            id: 'farming.growthRate',
            name: 'Crop Growth Speed',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'farming.growthRate.base',
                    label: 'Speed GMO',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.growthRate.gmo10', 'Speed GMO', gmoSpeed, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.growthRate.additive',
                    label: 'Additive Bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('farming.growthRate.market2', this.marketUpgrades.find(upgrade => upgrade.index === 2)!.data.name, market2, { sourceDomain: 'farming' }),
                        percentContributor('farming.growthRate.vial64', 'Farming Speed Vial', bonusFromVial64, { sourceDomain: 'alchemy' }),
                        percentContributor('farming.growthRate.exotic30', this.exoticMarketUpgrades[30].data.name, exotic30, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.growthRate.summoning',
                    label: 'Summoning',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.growthRate.win2', 'Summoning Winner Bonus', bonusFromWinnerBonus2, { sourceDomain: 'summoning' }),
                    ],
                },
            ],
        });

        const growthRate = this.growthRateBreakdown.value;
        this.growthRate = growthRate;
        this.farmPlots.forEach(plot => {
            plot.growthRate = growthRate;
        });
    }

    updateCropsToCollect = () => {
        this.cropsToCollect = [];

        this.farmPlots.forEach(plot => {
            if (plot.quantityToCollect > 0) {
                const collect = this.cropsToCollect.find(collect => collect.crop.index == plot.cropIndex);
                if (collect) {
                    collect.minQuantity += plot.getMinQuantityToCollect();
                    collect.maxQuantity += plot.getMaxQuantityToCollect();
                } else {
                    const crop = this.cropDepot.find(crop => crop.index == plot.cropIndex);
                    if (crop) {
                        this.cropsToCollect.push({ crop: crop, minQuantity: plot.getMinQuantityToCollect(), maxQuantity: plot.getMaxQuantityToCollect() });
                    }
                }
            }
        })

        this.cropsToCollect.sort((collect1, collect2) => { return collect1.crop.index > collect2.crop.index ? 1 : -1 });
    }

    updateBeansFromConvertinCurrentDepot = (emporiumBonus15: number, achievementBonus363: number, vaultBonus85: number, achievementName363: string = 'World 6 Achievement: Magic Beans') => {
        let fromCrops = 0;

        this.cropDepot.filter(crop => crop.quantityOwned > 0).forEach(crop => {
            fromCrops += crop.quantityOwned * Math.pow(2.5, crop.seed.index) * Math.pow(1.08, crop.index - crop.seed.data.cropIdMin);
        });

        // Magic Bean trade value applies additive bonuses before its two separate multiplicative Exotic upgrades.
        this.magicBeansFromDepotBreakdown = createStatBreakdown({
            id: 'farming.magicBeansFromDepot',
            name: 'Magic Beans from Trade',
            format: 'number',
            pools: [
                {
                    id: 'farming.magicBeansFromDepot.base',
                    label: 'Crop Depot Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.magicBeansFromDepot.crops', 'Depot Crops Value', Math.sqrt(fromCrops), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.magicBeansFromDepot.market6',
                    label: 'Market Upgrade',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.magicBeansFromDepot.market6Bonus', this.marketUpgrades.find(upgrade => upgrade.index === 6)!.data.name, this.getMarketUpgradeBonusValue(6), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.magicBeansFromDepot.additive',
                    label: 'Additive Bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.magicBeansFromDepot.emporium15', 'Jade Emporium: Deal Sweetening', 25 * emporiumBonus15, { sourceDomain: 'sneaking' }),
                        percentContributor('farming.magicBeansFromDepot.achievement363', achievementName363, 5 * achievementBonus363, { sourceDomain: 'achievements' }),
                        percentContributor('farming.magicBeansFromDepot.exotic16', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 16)!.data.name, this.getExoticMarketBonusValue(16), { sourceDomain: 'farming' }),
                        percentContributor('farming.magicBeansFromDepot.exotic17', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 17)!.data.name, this.getExoticMarketBonusValue(17), { sourceDomain: 'farming' }),
                        percentContributor('farming.magicBeansFromDepot.exotic18', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 18)!.data.name, this.getExoticMarketBonusValue(18), { sourceDomain: 'farming' }),
                        percentContributor('farming.magicBeansFromDepot.vault85', 'Upgrade Vault: Magic Beans', vaultBonus85, { sourceDomain: 'upgradeVault' }),
                    ],
                },
                {
                    id: 'farming.magicBeansFromDepot.exotic19',
                    label: 'Exotic Multiplier I',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.magicBeansFromDepot.exotic19Bonus', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 19)!.data.name, this.getExoticMarketBonusValue(19), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.magicBeansFromDepot.exotic20',
                    label: 'Exotic Multiplier II',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.magicBeansFromDepot.exotic20Bonus', this.exoticMarketUpgrades.find(upgrade => upgrade.index === 20)!.data.name, this.getExoticMarketBonusValue(20), { sourceDomain: 'farming' }),
                    ],
                },
            ],
        });
        this.magicBeansFromDepot = this.magicBeansFromDepotBreakdown.value;
    }

    getAccountOGChanceBreakdown = (starSignEquipped: boolean, silkrodeBonus: boolean): StatBreakdown => {
        const inputs = this.ogFormulaInputs;
        if (!inputs) {
            return this.ogChanceBreakdown;
        }
        return createStatBreakdown({
            id: 'farming.ogChance',
            name: 'Account OG Chance',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'farming.ogChance.base',
                    label: 'OG Fertilizer',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.ogChance.market11', 'OG Fertilizer', Math.max(1, inputs.bonusFromMarketUpgrade11), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.ogChance.multipliers',
                    label: 'Multipliers',
                    kind: 'multiply',
                    contributors: buildOGMultiplierContributors(inputs, starSignEquipped, silkrodeBonus),
                },
            ],
        });
    }

    getAccountCropEvolutionBreakdown = (starSignEquipped: boolean, silkrodeBonus: boolean): StatBreakdown => {
        const inputs = this.evolutionFormulaInputs;
        if (!inputs || inputs.farmingLevel < 2) {
            return createStatBreakdown({
                id: 'farming.cropEvolution',
                name: 'Account Crop Evolution',
                format: 'multiplier',
                suffix: 'x',
                pools: [],
            });
        }
        return createStatBreakdown({
            id: 'farming.cropEvolution',
            name: 'Account Crop Evolution',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'farming.cropEvolution.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.cropEvolution.baseValue', 'Base Multiplier', 1, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.cropEvolution.multipliers',
                    label: 'Account-Wide Multipliers (excludes plot Land Rank)',
                    kind: 'multiply',
                    contributors: buildEvolutionMultiplierContributors(inputs, starSignEquipped, silkrodeBonus),
                },
            ],
        });
    }

    getAccountCropQuantityBreakdown = (): StatBreakdown => {
        const inputs = this.quantityFormulaInputs;
        if (!inputs) {
            return this.cropQuantityBreakdown;
        }
        return createStatBreakdown({
            id: 'farming.cropQuantity',
            name: 'Account Crop Value',
            format: 'multiplier',
            suffix: 'x',
            max: inputs.cap,
            pools: [
                {
                    id: 'farming.cropQuantity.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.cropQuantity.baseValue', 'Base Multiplier', 1, { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.cropQuantity.multipliers',
                    label: 'Account-Wide Multipliers (excludes plot Land Rank)',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('farming.cropQuantity.landRankTotal1', 'Land Rank Harvest Total', 1 + inputs.landRankBonusTotal / 100, { sourceDomain: 'farming' }),
                        multiplierContributor('farming.cropQuantity.gmo14', 'Value GMO', Math.max(1, inputs.valueGmoBonus), { sourceDomain: 'farming' }),
                        multiplierContributor('farming.cropQuantity.vote', 'Weekly Ballot (Account-Wide)', 1 + inputs.bonusFromVoting29 / 100, { sourceDomain: 'votes' }),
                    ],
                },
                {
                    id: 'farming.cropQuantity.round',
                    label: 'Rounding',
                    kind: 'round',
                    contributors: [],
                },
                {
                    id: 'farming.cropQuantity.cap',
                    label: 'Crop Value Cap',
                    kind: 'clamp',
                    max: inputs.cap,
                    transformLabel: 'Crop Value Cap',
                    contributors: [],
                },
            ],
        });
    }

    updatePlotsOGChance = (bonusFromMarketUpgrade11: number, bonusFromPristineCharm11: number, bonusFromStarSign67: number, bonusFromTaskBoard: number, bonusFromAchievement365: number, achievementName365: string = 'World 6 Achievement') => {
        const landRankTotalOg = this.landrankDatabase.getTotalUpgradeBonusForBonus(LandRankBonusType.OGChance);
        const exotic26 = this.getExoticMarketBonusValue(26);
        const exotic27 = this.getExoticMarketBonusValue(27);
        const inputs: FarmingOGFormulaInputs = {
            bonusFromMarketUpgrade11,
            bonusFromPristineCharm11,
            bonusFromStarSign67,
            bonusFromTaskBoard,
            bonusFromAchievement365,
            achievementName365,
            landRankTotalOg,
            exotic26,
            exotic26Name: this.exoticMarketUpgrades[26].data.name,
            exotic27,
            exotic27Name: this.exoticMarketUpgrades[27].data.name,
        };
        this.ogFormulaInputs = inputs;
        this.farmPlots.forEach(plot => {
            plot.updatePlotNextOGChanceFromInputs(inputs);
        });
        this.ogChanceBreakdown = this.getAccountOGChanceBreakdown(this.starSignOGInfinity, false);
    }

    updateCropsEvolutionChance = (
        summoningLevel: number,
        bonusFromMarketUpgrade4: number,
        bonusFromMarketUpgrade9: number,
        bonusFromWinningBonus10: number,
        bonusFromAlchemyBubbleCropChapter: number,
        bonusFromAlchemyBubbleCropiusMapper: number,
        bonusFromVial66: number,
        bonusFromMeal62: number,
        bonusFromMeal66: number,
        bonusFromStampCropEvo: number,
        bonusFromStarSign65: number,
        bonusFromRiftFarming1: number,
        bonusFromAchievement355: number,
        bonusFromKillRoy1: number,
        bonusFromVoting29: number,
        extra?: {
            lamp20: number;
            sushi35: number;
            cardW7b5Bonus: number;
            cardW7b5Name?: string;
            achievementName355?: string;
            vault78: number;
            monumentWisdom4: number;
            grimoire14: number;
            talent205: number;
            button5: number;
            sticker4: number;
        },
    ) => {
        const landRankBonusTotal = this.landrankDatabase.getTotalUpgradeBonusForBonus(LandRankBonusType.NextCropChance);
        const landRankBonusCurrentRank = this.landrankDatabase.getUpgradeBonusByIndex(0);
        const exotic0 = this.getExoticMarketBonusValue(0);
        const exotic1 = this.getExoticMarketBonusValue(1);
        const exotic2 = this.getExoticMarketBonusValue(2);
        const exotic3 = this.getExoticMarketBonusValue(3);
        const exoticLevelAdditive = Math.max(0, this.farmingLevel - 50) * this.getExoticMarketBonusValue(4)
            + (Math.max(0, this.farmingLevel - 100) * this.getExoticMarketBonusValue(5)
                + (Math.max(0, this.farmingLevel - 150) * this.getExoticMarketBonusValue(6)
                    + (Math.max(0, this.farmingLevel - 200) * this.getExoticMarketBonusValue(7)
                        + Math.max(0, this.farmingLevel - 250) * this.getExoticMarketBonusValue(8))));

        const inputs: FarmingEvolutionFormulaInputs = {
            farmingLevel: this.farmingLevel,
            summoningLevel,
            bonusFromMarketUpgrade4,
            bonusFromMarketUpgrade9,
            bonusFromWinningBonus10,
            bonusFromAlchemyBubbleCropChapter,
            bonusFromAlchemyBubbleCropiusMapper,
            bonusFromVial66,
            bonusFromMeal62,
            bonusFromMeal66,
            bonusFromStampCropEvo,
            bonusFromStarSign65,
            bonusFromRiftFarming1,
            bonusFromAchievement355,
            achievementName355: extra?.achievementName355 ?? 'World 6 Achievement',
            bonusFromKillRoy1,
            landRankBonusTotal,
            landRankBonusCurrentRank,
            bonusFromVoting29,
            lamp20: extra?.lamp20 ?? 0,
            sushi35: extra?.sushi35 ?? 0,
            cardW7b5Bonus: extra?.cardW7b5Bonus ?? 0,
            cardW7b5Name: extra?.cardW7b5Name ?? 'World 7',
            vault78: extra?.vault78 ?? 0,
            monumentWisdom4: extra?.monumentWisdom4 ?? 0,
            grimoire14: extra?.grimoire14 ?? 0,
            talent205: extra?.talent205 ?? 1,
            button5: extra?.button5 ?? 0,
            sticker4: extra?.sticker4 ?? 0,
            sticker4Name: this.stickers[4].name,
            exotic0,
            exotic0Name: this.exoticMarketUpgrades[0].data.name,
            exotic1,
            exotic1Name: this.exoticMarketUpgrades[1].data.name,
            exotic2,
            exotic2Name: this.exoticMarketUpgrades[2].data.name,
            exotic3,
            exotic3Name: this.exoticMarketUpgrades[3].data.name,
            exoticLevelAdditive,
        };
        this.evolutionFormulaInputs = inputs;

        this.farmPlots.forEach(plot => {
            plot.updateNextCropChanceFromInputs(inputs);
        });

        this.cropEvolutionBreakdown = this.getAccountCropEvolutionBreakdown(this.starSignEvoInfinity, false);
    }

    updatePossibleQuantityToCollect = (bonusFromMarketUpgrade1: number, purchasesFromGemShopBonus139: number) => {
        const inputs: FarmingBaseCropRollInputs = {
            bonusFromMarketUpgrade1,
            purchasesFromGemShopBonus139,
            exotic31: this.getExoticMarketBonusValue(31),
            exotic31Name: this.exoticMarketUpgrades[31].data.name,
            exotic32: this.getExoticMarketBonusValue(32),
            exotic32Name: this.exoticMarketUpgrades[32].data.name,
            exotic33: this.getExoticMarketBonusValue(33),
            exotic33Name: this.exoticMarketUpgrades[33].data.name,
        };

        this.farmPlots.forEach(plot => {
            plot.updatePossibleBaseQuantityFromInputs(inputs);
        });
    }

    updateMarketCostDiscount = (discountValue: number) => {
        const discount = Math.max(0, discountValue);
        this.marketCostMultiplier = Math.max(0.001, 1 - discount / (discount + 100));
        this.marketUpgrades.forEach(upgrade => {
            upgrade.costMultiplier = this.marketCostMultiplier;
        });
    }

    updatePlotGrowthSinceSave = (atMs: number = Date.now()) => {
        this.farmPlots.forEach(plot => {
            plot.updatePlotGrowthSinceLastRefresh(atMs);
        });
    }

    updatePlotQuantityMultiplyer = (bonusFromMarketUpgrade5: number, bonusFromVoting29: number) => {
        const landRankBonusTotal = this.landrankDatabase.getTotalUpgradeBonusForBonus(LandRankBonusType.AmountHarvested);
        const landRankBonusCurrentRank = this.landrankDatabase.getUpgradeBonusByIndex(1);
        const valueGmoBonus = Math.max(1, this.getMarketUpgradeBonusValue(14));
        const exoticCapBonus = this.getExoticMarketBonusValue(23)
            + (this.getExoticMarketBonusValue(24) + this.getExoticMarketBonusValue(25));
        const cap = 1e4 * (1 + exoticCapBonus / 100);
        const exoticDoublePetal = this.getExoticMarketBonusValue(28) + this.getExoticMarketBonusValue(29);
        this.quantityFormulaInputs = {
            bonusFromMarket5: bonusFromMarketUpgrade5,
            exoticDoublePetal,
            landRankBonusTotal,
            landRankBonusCurrentRank,
            bonusFromVoting29,
            valueGmoBonus,
            cap,
        };
        this.farmPlots.forEach(plot => {
            plot.updatePlotCropQuantityMultiplyer(
                bonusFromMarketUpgrade5,
                landRankBonusTotal,
                landRankBonusCurrentRank,
                bonusFromVoting29,
                valueGmoBonus,
                cap,
                exoticDoublePetal,
            );
        });
        this.cropQuantityBreakdown = this.getAccountCropQuantityBreakdown();
    }

    getCropsWithStockEqualOrGreaterThan = (stockLimit: number): number => {
        return this.cropDepot.filter(crop => crop.quantityOwned >= stockLimit).length;
    }

    getCropValueCap = (): number => {
        return this.quantityFormulaInputs?.cap ?? 1e4;
    }

    /** Evaluates account Crop Value multiplier for a simulated Value GMO multiplier. */
    calculateAccountCropQuantityWithOverrides(overrides?: {
        readonly valueGmoBonus?: number;
        readonly landRankBonusTotal?: number;
        readonly rounded?: boolean;
    }): number {
        const inputs = this.quantityFormulaInputs;
        if (!inputs) {
            return this.cropQuantityBreakdown.value;
        }
        const landRankTotal = overrides?.landRankBonusTotal ?? inputs.landRankBonusTotal;
        const valueGmo = Math.max(1, overrides?.valueGmoBonus ?? inputs.valueGmoBonus);
        const raw = (1 + landRankTotal / 100) * valueGmo * (1 + inputs.bonusFromVoting29 / 100);
        return Math.min(inputs.cap, overrides?.rounded === false ? raw : Math.round(raw));
    }

    /** Evaluates a plot's deterministic Crop Value multiplier for simulated Land Rank bonuses. */
    calculatePlotCropQuantityWithOverrides(
        plotIndex: number,
        overrides?: {
            readonly landRankBonusTotal?: number;
            readonly landRankBonusCurrentRank?: number;
            readonly valueGmoBonus?: number;
            readonly rounded?: boolean;
        },
    ): number {
        const inputs = this.quantityFormulaInputs;
        const plot = this.farmPlots[plotIndex];
        if (!inputs || !plot) {
            return 0;
        }
        const landRankTotal = overrides?.landRankBonusTotal ?? inputs.landRankBonusTotal;
        const landRankCurrent = overrides?.landRankBonusCurrentRank ?? inputs.landRankBonusCurrentRank;
        const valueGmo = Math.max(1, overrides?.valueGmoBonus ?? inputs.valueGmoBonus);
        const raw = (1 + landRankTotal / 100)
            * valueGmo
            * (1 + (landRankCurrent * plot.landRank + inputs.bonusFromVoting29) / 100);
        return Math.min(inputs.cap, overrides?.rounded === false ? raw : Math.round(raw));
    }

    /** Evaluates account or per-plot Crop Evolution multiplier for simulated GMO or Land Rank bonuses. */
    calculateEvolutionMultiplierWithOverrides = (
        starSignEquipped: boolean,
        silkrodeBonus: boolean,
        overrides?: {
            readonly bonusFromMarketUpgrade9?: number;
            readonly landRankBonusTotal?: number;
            readonly landRankBonusCurrentRank?: number;
            readonly plotContext?: { readonly plotIndex: number; readonly landRank: number };
        },
    ): number => {
        const inputs = this.evolutionFormulaInputs;
        if (!inputs || inputs.farmingLevel < 2) {
            return 0;
        }
        const mergedInputs: FarmingEvolutionFormulaInputs = {
            ...inputs,
            bonusFromMarketUpgrade9: overrides?.bonusFromMarketUpgrade9 ?? inputs.bonusFromMarketUpgrade9,
            landRankBonusTotal: overrides?.landRankBonusTotal ?? inputs.landRankBonusTotal,
            landRankBonusCurrentRank: overrides?.landRankBonusCurrentRank ?? inputs.landRankBonusCurrentRank,
        };
        const contributors = buildEvolutionMultiplierContributors(
            mergedInputs,
            starSignEquipped,
            silkrodeBonus,
            overrides?.plotContext,
        );
        let value = 1;
        for (const contributor of contributors) {
            value *= contributor.currentValue;
        }
        return value;
    }

    /** Evaluates account Overgrowth multiplier for a simulated Land Rank OG total. */
    calculateOGMultiplierWithOverrides = (
        starSignEquipped: boolean,
        silkrodeBonus: boolean,
        overrides?: {
            readonly landRankTotalOg?: number;
        },
    ): number => {
        const inputs = this.ogFormulaInputs;
        if (!inputs) {
            return this.ogChanceBreakdown.value;
        }
        const mergedInputs: FarmingOGFormulaInputs = {
            ...inputs,
            landRankTotalOg: overrides?.landRankTotalOg ?? inputs.landRankTotalOg,
        };
        const contributors = buildOGMultiplierContributors(mergedInputs, starSignEquipped, silkrodeBonus);
        let value = Math.max(1, mergedInputs.bonusFromMarketUpgrade11);
        for (const contributor of contributors) {
            value *= contributor.currentValue;
        }
        return value;
    }

    getMarketUpgradeBonusValue = (upgradeId: number): number => {
        const upgrade = this.marketUpgrades.find(upgrade => upgrade.index == upgradeId);

        if (upgrade) {
            switch (upgradeId) {
                case 9: // GMO
                    return this.getMarketUpgradeBonusValue(15) * Math.pow(1 + upgrade.level * upgrade.data.bonusPerLvl / 100, this.getCropsWithStockEqualOrGreaterThan(200));
                case 11:
                    return 1 + (upgrade.level * upgrade.data.bonusPerLvl) / 100;
                case 10: //GMO
                    return this.getMarketUpgradeBonusValue(15) * (1 + upgrade.level * upgrade.data.bonusPerLvl * this.getCropsWithStockEqualOrGreaterThan(1000) / 100);
                case 12: //GMO
                    return this.getMarketUpgradeBonusValue(15) * (1 + upgrade.level * upgrade.data.bonusPerLvl * this.getCropsWithStockEqualOrGreaterThan(2500) / 100);
                case 14: //GMO
                    return this.getMarketUpgradeBonusValue(15) * (1 + (upgrade.level * upgrade.data.bonusPerLvl * this.getCropsWithStockEqualOrGreaterThan(10000)) / 100);
                case 15: //GMO
                    return 1 + (upgrade.level * upgrade.data.bonusPerLvl * this.getCropsWithStockEqualOrGreaterThan(100000)) / 100;
                default:
                    return upgrade.level * upgrade.data.bonusPerLvl;
            }
        } else {
            return 0;
        }
    }

    getExoticMarketBonusValue = (bonusId: number): number => {
        return this.exoticMarketUpgrades[bonusId].getBonus();
    }

    private prepareExoticMarketRotations(weekCount: number): void {
        for (let weekOffset = this.exoticMarketRotations.length; weekOffset < weekCount; weekOffset++) {
            const weekNumber = this.exoticMarketWeek + weekOffset;
            const upgradeIds: number[] = [];
            for (let slot = 0; slot < 8; slot++) {
                let seed = Math.round(100 * weekNumber + slot);
                let upgradeId: number;
                do {
                    upgradeId = Math.floor(Math.max(0, Math.min(59, 60 * new LavaRand(seed).rand())));
                    seed += 1000;
                } while (upgradeIds.includes(upgradeId));
                upgradeIds.push(upgradeId);
            }
            this.exoticMarketRotations.push({ upgradeIds });
        }
    }

    getCurrentExoticMarketRotation(): ExoticMarketRotation {
        this.prepareExoticMarketRotations(1);
        return this.exoticMarketRotations[0];
    }

    getNextExoticMarketRotationTime(): number {
        return (this.exoticMarketWeek + 1) * 604800 * 1000;
    }

    getExoticMarketReturnSearchEndTime(): number {
        return (this.exoticMarketWeek + 104) * 604800 * 1000;
    }

    getExoticMarketReturnWeeks(upgradeId: number): number | null {
        this.prepareExoticMarketRotations(105);
        for (let weekOffset = 1; weekOffset <= 104; weekOffset++) {
            if (this.exoticMarketRotations[weekOffset].upgradeIds.includes(upgradeId)) {
                return weekOffset;
            }
        }
        return null;
    }

    getExoticMarketCapMilestones(): { percentage: number; level: number }[] {
        // These milestones describe the normal curve, not Freexotic's clipped effect cap.
        return [50, 75, 90, 95, 99].map(percentage => ({
            percentage,
            level: Math.ceil(1000 * percentage / (100 - percentage)),
        }));
    }

    updateStickerFindInputs(
        researchOddsMultiplier: number,
        researchUnlockMultiplier: number,
        arcadeMultiplier: number,
        farmingLevelMultiplier: number,
        sushiMultiplier: number,
        companionMultiplier: number,
        multiplicativeResearchAndArtifact: boolean,
    ): void {
        const resetMultiplier = Math.max(1, Math.pow(2, Math.min(12, this.stickerOddsResetCount))
            + 1500 * Math.max(0, this.stickerOddsResetCount - 11));
        this.stickerOddsMultiplierBreakdown = createStatBreakdown({
            id: 'farming.stickerOddsMultiplier',
            name: 'Sticker Find Multiplier',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'farming.stickerOdds.base',
                    label: 'Sticker Reset Bonus',
                    kind: 'base',
                    contributors: [
                        baseContributor('farming.stickerOdds.reset', 'Sticker Reset Bonus', resetMultiplier, {
                            sourceDomain: 'farming',
                            note: `${this.stickerOddsResetCount} resets`,
                        }),
                    ],
                },
                {
                    id: 'farming.stickerOdds.research',
                    label: 'Research',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('farming.stickerOdds.researchOdds', 'Research: Sticker Odds', researchOddsMultiplier, { sourceDomain: 'research' }),
                        multiplierContributor('farming.stickerOdds.researchUnlock', 'Research: Sticker Unlock', researchUnlockMultiplier, { sourceDomain: 'research' }),
                    ],
                },
                {
                    id: 'farming.stickerOdds.sticker5',
                    label: 'Sticker Bonus',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('farming.stickerOdds.sticker5Bonus', this.stickers.find(sticker => sticker.index === 5)!.name, this.getStickerBonus(5), { sourceDomain: 'farming' }),
                    ],
                },
                {
                    id: 'farming.stickerOdds.multipliers',
                    label: 'Account Multipliers',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('farming.stickerOdds.arcade', 'Arcade: Sticker Odds', arcadeMultiplier, { sourceDomain: 'arcade' }),
                        multiplierContributor('farming.stickerOdds.farmingLevel', 'Farming Level', farmingLevelMultiplier, { sourceDomain: 'farming' }),
                        multiplierContributor('farming.stickerOdds.sushi', 'Sushi Station: Sticker Odds', sushiMultiplier, { sourceDomain: 'sushi' }),
                        multiplierContributor('farming.stickerOdds.companion', 'Companion: Sticker Odds', companionMultiplier, { sourceDomain: 'companions' }),
                    ],
                },
            ],
        });
        const oddsMultiplier = this.stickerOddsMultiplierBreakdown.value;
        this.stickers.forEach(sticker => sticker.updateFindInputs(oddsMultiplier, multiplicativeResearchAndArtifact));
    }

    getMarketUpgradeBonusText = (upgradeId: number): string => {
        const upgrade = this.marketUpgrades.find(upgrade => upgrade.index == upgradeId);

        if (upgrade) {
            switch (upgradeId) {
                case 9: // GMO
                    return upgrade.data.bonus.replace(/}/, nFormatter(1 + upgrade.level * upgrade.data.bonusPerLvl / 100)) + " (Total bonus : x" + nFormatter(this.getMarketUpgradeBonusValue(upgradeId)) + ")";
                case 11:
                    return upgrade.data.bonus.replace(/}/, nFormatter(this.getMarketUpgradeBonusValue(upgradeId)));
                case 10: //GMO
                case 12: //GMO
                case 15: //GMO
                    return upgrade.data.bonus.replace(/{/, nFormatter(upgrade.level * upgrade.data.bonusPerLvl)) + " (Total bonus : +" + nFormatter((this.getMarketUpgradeBonusValue(upgradeId) - 1) * 100) + "%)";
                case 14: //GMO
                    return upgrade.data.bonus.replace(/{/, nFormatter(upgrade.level * upgrade.data.bonusPerLvl)) + " (Total bonus : +" + nFormatter((this.getMarketUpgradeBonusValue(upgradeId) - 1) * 100) + "%)";
                default:
                    return upgrade.data.bonus.replace(/{/, nFormatter(this.getMarketUpgradeBonusValue(upgradeId)));
            }
        } else {
            return "";
        }
    }

    getCropName = (cropIndex: number): string => {
        if (cropIndex < this.cropNames.length) {
            return this.cropNames[cropIndex];
        } else {
            return "";
        }
    }

    static getDayMarketImageData = (): ImageData => {
        return {
            location: `FarmStT0`,
            height: 53,
            width: 60
        }
    }

    static getNightMarketImageData = (): ImageData => {
        return {
            location: `FarmStT1`,
            height: 53,
            width: 60
        }
    }

    static getCropDepotImageData = (): ImageData => {
        return {
            location: `FarmStT2`,
            height: 53,
            width: 60
        }
    }

    static getInstaGrowImageData = (): ImageData => {
        return {
            location: `GemP31`,
            height: 20,
            width: 20
        }
    }
}

export const farmingStickersStep = defineStep({
    id: "farming.stickers",
    owner: "farming",
    requires: [
        "menagerie.prepared",
        "players.parsed",
        "research.core",
        "eventShop.parsed",
        "gaming.parsed",
        "arcade.bonuses",
        "sushi.parsed",
        "companions.parsed",
    ],
    run: (farming, deps) => {
        const menagerie = deps.get("menagerie.prepared");
        const players = deps.get("players.parsed");
        const research = deps.get("research.core");
        const eventShop = deps.get("eventShop.parsed");
        const gaming = deps.get("gaming.parsed");
        const arcade = deps.get("arcade.bonuses");
        const sushi = deps.get("sushi.parsed");
        const companions = deps.get("companions.parsed");

        const resources = menagerie.resourceBalances;
        farming.organicLabelsOwned = resources.organicLabels;
        farming.organicLabelsAvailable = resources.organicLabelsAvailable;

        let farmingLevel = 0;
        let farmingEXP = 0;
        for (const player of players) {
            const farmingSkill = player.skills.get(SkillsIndex.Farming);
            const level = farmingSkill?.level ?? 0;
            const currentXP = farmingSkill?.currentXP ?? 0;
            if (level > farmingLevel || (level === farmingLevel && currentXP > farmingEXP)) {
                farmingLevel = level;
                farmingEXP = currentXP;
            }
        }
        farming.farmingLevel = farmingLevel;

        const researchAndEventMultiplier = 1 + (research.getBonusForId(68, 2) + 30 * (eventShop.isBonusOwned(37) ? 1 : 0)) / 100;
        const superbitMultiplier = 1 + 20 * (gaming.isSuperbitPurchased(62) ? 1 : 0) / 100;
        farming.stickers.forEach(sticker => {
            sticker.updateBonus(researchAndEventMultiplier, superbitMultiplier);
        });
        farming.updateStickerDamageInput(research.getBonusForId(47, 0));

        farming.updateStickerFindInputs(
            1 + research.getBonusForId(67, 2) / 100,
            1 + research.getBonusForId(88) / 100,
            1 + arcade.getBonus(64) / 100,
            1 + 0.02 * Number(gaming.isSuperbitPurchased(55)) * Math.max(0, farming.farmingLevel - 300),
            1 + sushi.getBonusFromIndex(55) / 100,
            1 + getCompanionActiveBonus(companions, 109),
            menagerie.unlocks[22].owned,
        );

        return farming;
    },
});

export const farmingCoreStep = defineStep({
    id: "farming.core",
    owner: "farming",
    requires: [
        "farming.stickers",
        "lab.network",
        "sneaking.parsed",
        "grimoire.parsed",
        "upgradeVault.parsed",
    ],
    run: (farming, deps) => {
        const mainframe = deps.get("lab.network");
        const sneaking = deps.get("sneaking.parsed");
        const grimoire = deps.get("grimoire.parsed");
        const upgradeVault = deps.get("upgradeVault.parsed");

        // Set bonus to unlocked if the corresponding Jade Upgrade has been purchased.
        farming.cropScientist.updateUnlockedCropScientist(sneaking.jadeUpgrades as JadeUpgrade[]);

        // Update all CropScientist bonuses so other domains can read them.
        const labBonusCropScientist = mainframe.bonuses.find(bonus => bonus.index == 17)?.getBonus() ?? 0;
        const grimoire22Bonus = grimoire.getUpgradeBonus(22);
        const exoticMarket40Bonus = farming.getExoticMarketBonusValue(40);
        const vault79Bonus = upgradeVault.getBonusForId(79);
        farming.cropScientist.updateCropScientistBonusValues(
            farming.discoveredCrops,
            labBonusCropScientist,
            grimoire22Bonus,
            exoticMarket40Bonus,
            vault79Bonus,
        );

        return farming;
    },
});

export const farmingLandRanksStep = defineStep({
    id: "farming.landRanks",
    owner: "farming",
    requires: ["farming.core", "players.talentContexts"],
    run: (farming, deps) => {
        const players = deps.get("players.talentContexts");
        farming.landrankDatabase.updateBonusInputs(players, farming.getExoticMarketBonusValue(14));
        return farming;
    },
});

export const farmingDisplayStep = defineStep({
    id: "farming.display",
    owner: "farming",
    requires: [
        "farming.landRanks",
        "gems.parsed",
        "alchemy.tomeBubbles",
        "stamps.settled",
        "cooking.core",
        "summoning.upgrades",
        "sneaking.parsed",
        "rift.parsed",
        "starsigns.labChip",
        "achievements.parsed",
        "killroy.core",
        "votes.core",
        "taskboard.parsed",
        "legendTalents.core",
        "grimoire.parsed",
        "emperor.core",
        "players.final",
        "menagerie.prepared",
        "hole.core",
        "sushi.core",
        "cards.core",
        "button.core",
        "upgradeVault.parsed",
    ],
    run: (farming, deps, context) => {
        const gemStore = deps.get("gems.parsed");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const stamps = deps.get("stamps.settled");
        const cooking = deps.get("cooking.core");
        const summoning = deps.get("summoning.upgrades");
        const sneaking = deps.get("sneaking.parsed");
        const rift = deps.get("rift.parsed");
        const starSigns = deps.get("starsigns.labChip");
        const achievements = deps.get("achievements.parsed");
        const killroy = deps.get("killroy.core");
        const votes = deps.get("votes.core");
        const taskBoard = deps.get("taskboard.parsed");
        const legendTalents = deps.get("legendTalents.core");
        const grimoire = deps.get("grimoire.parsed");
        const emperor = deps.get("emperor.core");
        const players = deps.get("players.final");
        const menagerie = deps.get("menagerie.prepared");
        const hole = deps.get("hole.core");
        const sushi = deps.get("sushi.core");
        const cards = deps.get("cards.core");
        const button = deps.get("button.core");
        const upgradeVault = deps.get("upgradeVault.parsed");

        farming.updateLandRankExpInputs(players as Player[], menagerie.getBonusValue(19));

        const skillMastery = rift.bonuses.find(bonus => bonus.name == "Skill Mastery") as SkillMastery;

        const emperorFarmingDiscount = emperor.getEffectiveBonus(2);
        farming.updateMarketCostDiscount(emperorFarmingDiscount);

        // Update Min and Max possible quantity to collect from one fully grown crop.
        const gemInstagrowPurchase = gemStore.purchases.find(purchase => purchase.no == 139)!.pucrhased;
        farming.updatePossibleQuantityToCollect(farming.getMarketUpgradeBonusValue(1), gemInstagrowPurchase);

        // Update growth speed for displaying when crops will be ready.
        const vialGrowthSpeedBonus = alchemy.getVialBonusForKey("6FarmSpd");
        const summoningWinnerBonus2 = summoning.summonBonuses.find(bonus => bonus.index == 2)!.getBonus();
        farming.updateGrowthRate(vialGrowthSpeedBonus, summoningWinnerBonus2);

        // Update Magic beans collected if collecting now.
        const emporiumBonus15 = Number(sneaking.jadeUpgrades.find(upgrade => upgrade.index === 15)!.purchased);
        const achievementBonus363 = achievements[363].completed ? 1 : 0;
        farming.updateBeansFromConvertinCurrentDepot(emporiumBonus15, achievementBonus363, upgradeVault.getBonusForId(85), achievements[363].data.name);

        // Update each Crop's Evolution chance in plots.
        const summoningWinnerBonus10 = summoning.summonBonuses.find(bonus => bonus.index == 10)!.getBonus();
        const bubbleBonusCropChapter = alchemy.getBubbleBonusForKey("W10AllCharz");
        const bubbleBonusCropiusMapper = alchemy.getBubbleBonusForKey("Y6");
        const vialEvolutionChanceBonus = alchemy.getVialBonusForKey("6FarmEvo");
        const mealBonusZCropEvo = cooking.getMealBonusForKey("zCropEvo");
        const mealBonusZCropEvoSumm = cooking.getMealBonusForKey("zCropEvoSumm");
        const stampCropEvolutionChance = stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "CropEvo" ? stamp.getBonus() : 0), 0);
        const starSignBonus65 = starSigns.unlockedStarSigns.find(sign => sign.name == "Cropiovo Minor")?.getBonus("Crop Evo chance per Farming LV") ?? 0;
        const riftBonusCropEvolutionChance = skillMastery.getSkillBonus(SkillsIndex.Farming, 1);
        const achievementBonus355 = achievements[355].completed ? 5 : 0; // x1.05
        const killroyBonus1 = killroy.farmingNextEvoChanceBonus;
        const votingBonus29 = votes.getCurrentBonus(29);
        const lamp20 = hole.lamp.getBonus(false, 2, 0);
        const sushi35 = sushi.getBonusFromIndex(35);
        const cardW7b5 = cards.find(card => card.id === "w7b5")!;
        const cardW7b5Bonus = 50 * cardW7b5.getLevels();
        const vault78 = upgradeVault.getBonusForId(78);
        const monumentWisdom4 = hole.getMonumentBonus("Wisdom", 4);
        const grimoire14 = grimoire.getUpgradeBonus(14);
        let talent205 = 1;
        for (const recipient of players) {
            talent205 = Math.max(talent205, Talent.getAccountTalentBonus(players as Player[], 205, recipient.finalTalentInputs));
        }
        const button5 = button.getBonusForIndex(5);
        const sticker4 = farming.getStickerBonus(4);
        farming.updateCropsEvolutionChance(
            summoning.summoningLevel,
            farming.getMarketUpgradeBonusValue(4),
            farming.getMarketUpgradeBonusValue(9),
            summoningWinnerBonus10,
            bubbleBonusCropChapter,
            bubbleBonusCropiusMapper,
            vialEvolutionChanceBonus,
            mealBonusZCropEvo,
            mealBonusZCropEvoSumm,
            stampCropEvolutionChance,
            starSignBonus65,
            riftBonusCropEvolutionChance,
            achievementBonus355,
            killroyBonus1,
            votingBonus29,
            {
                lamp20,
                sushi35,
                cardW7b5Bonus,
                cardW7b5Name: cardW7b5.displayName,
                achievementName355: achievements[355].data.name,
                vault78,
                monumentWisdom4,
                grimoire14,
                talent205,
                button5,
                sticker4,
            },
        );
        // Update each Crop's multiplier when collecting for each plot.
        farming.updatePlotQuantityMultiplyer(farming.getMarketUpgradeBonusValue(5), votingBonus29);

        // Update OG chances for all plots.
        const marketBonus11 = farming.getMarketUpgradeBonusValue(11);
        const pristineCharm11 = sneaking.pristineCharms.find(charm => charm.data.itemId == 11)!;
        const starSignBonus67 = starSigns.unlockedStarSigns.find(sign => sign.name == "O.G. Signalais")?.getBonus("OG Chance") ?? 0;
        const taskBoardOGChanceBonus = taskBoard.merits.find(merit => merit.index == 42)!.level * 2;
        const achievementBonus365 = achievements[365].completed ? 15 : 0; // x1.15;
        farming.updatePlotsOGChance(marketBonus11, pristineCharm11.unlocked ? pristineCharm11.data.x1 : 0, starSignBonus67, taskBoardOGChanceBonus, achievementBonus365, achievements[365].data.name);

        farming.updateCropsToCollect();

        farming.updatePlotGrowthSinceSave(context.nowMs);

        // Fifth land ranks column bonuses max level.
        const grimoireBonus = grimoire.getUpgradeBonus(9);
        const exoticMarketBonus = farming.getExoticMarketBonusValue(15);
        const legendTalentsBonus = legendTalents.getBonusFromIndex(3);
        farming.landrankDatabase.upgrades.filter(upgrade => upgrade.fifthColumnBonus).forEach(upgrade => {
            upgrade.maxLevel = Math.round(1 + (grimoireBonus + Math.ceil(exoticMarketBonus)) + legendTalentsBonus);
        });

        // Nice info to have for the UI.
        farming.starSignOGUnlocked = starSigns.isStarSignUnlocked("O.G. Signalais");
        farming.starSignOGInfinity = starSigns.infinityStarSigns.find(sign => sign.name == "O.G. Signalais") != undefined;
        farming.starSignEvoUnlocked = starSigns.isStarSignUnlocked("Cropiovo Minor");
        farming.starSignEvoInfinity = starSigns.infinityStarSigns.find(sign => sign.name == "Cropiovo Minor") != undefined;

        return farming;
    },
});

export interface MarketUpgradeCost {
    cropId: number,
    cropQuantity: number,
}

export interface CropQuantity {
    crop: Crop,
    minQuantity: number,
    maxQuantity: number
}

export enum CropScientistBonusText {
    CashBonus = "+{% cash from mobs",
    PlantEvolutionChance = "{x Plant Evolution Chance in Gaming (multiplicative)",
    JadeCoinGain = "+{% Jade Coin Gain",
    CookingSpeed = "{x Cooking Speed (multiplicative)",
    TotalDamage = "+{% Total Damage",
    ShinyPetLvlUpRate = "+{% Shiny Pet Lv Up Rate and Pet Breeding Rate",
    BaseCritterPerTrap = "+{ Base Critter caught in Trapping",
    DropRate = "+{% Drop Rate",
    Spelunky = "+{% Spelunky",
    ResearchExp = "+{% Research EXP"
}

export enum PlotGrowthStage {
    Empty = 0,
    Planted = 1,
    GrowStage1 = 2,
    GrowStage2 = 3,
    GrowStage3 = 4,
    GrowStage4 = 5,
    Grown = 6,
}

// It's the same number as in-game function 
// q._customBlock_FarmingStuffs("LandRankUpgBonusTOTAL",1,0) will be used in-game code to retrieve the sum of all bonuses from land rank upgrades that grant increased amount harvested
export enum LandRankBonusType {
    NextCropChance = 0,
    AmountHarvested = 1,
    LandRankEXP = 2,
    OGChance = 3,
    FarmingSkillExp = 4
}
