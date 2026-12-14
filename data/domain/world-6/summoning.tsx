import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import { SummonUpgradeBase, initSummonUpgradeRepo } from "../data/SummonUpgradeRepo";
import { initSummonEnemyRepo } from "../data/SummonEnemyRepo";
import { initSummonEnemyBonusRepo } from "../data/SummonEnemyBonusRepo";
import { ImageData } from "../imageData";
import { Item } from "../items";
import { SummonUpgradeModel } from "../model/summonUpgradeModel";
import { SkillsIndex } from "../SkillsIndex";
import { Player } from "../player";
import { SummonEnemyBonusModel } from "../model/summonEnemyBonusModel";
import type { Sneaking } from "./sneaking";
import { nFormatter } from "../../utility";
import { deathNoteMobOrder } from '../world-3/construction/deathnote';
import { SummonEnemyModel } from "../model/summonEnemyModel";
import type { Sailing } from "../world-5/sailing/sailing";
import type { TaskBoard } from "../tasks";
import type { Achievement } from "../achievements";
import type { Cooking } from "../world-4/cooking";
import type { Emperor } from "./emperor";
import type { EquipmentSets } from "../misc/equipmentSets";
import type { Tesseract } from "../tesseract";
import type { GemStore } from "../gemPurchases";
import type { MenageriePreparedOutput } from "../menagerie";
import type { Spelunking } from "../world-7/spelunking";
import { initSummonEssenceRepo } from "../data/SummonEssenceRepo";
import { SummonEssenceModel } from "../model/summonEssenceModel";
import { initSummonStoneBossMetadataRepo } from "../data/SummonStoneBossMetadataRepo";
import { SummonStoneBossModel } from "../model/summonStoneBossModel";
import { Talent } from "../talents";
import type { Hole } from "../world-5/hole/hole";
import type { Alchemy } from "../world-2/alchemy/alchemy";
import { Stamp, getStampBonusForKey } from "../world-1/stamps";
import { Rift, SkillMastery } from "../world-4/rift";
import type { JellyOperatorCoreOutput } from "../world-7/jellyOperator";
import type { SushiStation } from "../world-7/sushi";
import type { PlayerStatues } from "../world-1/statues";
import type { ArcadeBonusesOutput } from "../world-2/arcade";
import type { UpgradeVault } from "../upgradeVault";
import type { Votes } from "../world-2/votes";
import type { Slab } from "../world-5/slab";
import type { Lab } from "../world-4/lab";
import { Worship, TotalizerBonus } from "../world-3/worship";
import type { EventShop } from "../eventShop";
import type { OreMunchers } from "../world-1/oreMunchers";
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../base/statBreakdown";

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        summoning: Summoning;
    }
    interface CapabilityMap {
        "summoning.core": Summoning;
        "summoning.upgrades": Summoning;
    }
}

const WhiteBattleOrder = [
    "Pet1", "Pet2", "Pet3", "Pet0", "Pet4", "Pet6", "Pet5", "Pet10", "Pet11"
]

const EndlessModeBattleOrder = [
    "rift1", "rift2", "rift3", "rift4", "rift5"
]

// engine.GameAttribute.h.CustomList.h.SummonEnemies[9]
const EndlessModeBonusIndexes = [
    21,22,23,24,25,27,23,22,24,29,25,26,24,23,22,32,30,31,25,24,26,29,24,22,21,23,31,28,27,24,26,22,30,25,29,28,23,26,24,32
]

// engine.GameAttribute.h.CustomList.h.SummonEnemies[10]
const EndlessModeBonusIncrease = [
    1,3,1,12,1,7,2,4,15,3,1,4,18,2,4,3,2,2,2,20,5,4,24,4,1,2,3,5,9,26,5,5,3,1,5,8,2,6,30,3
]

// engine.GameAttribute.h.CustomList.h.SummonEnemies[11]
const EndlessModeModifierID = [
    4,5,1,6,4,0,5,6,7,8,3,10,2,9,7,1,6,5,2,8,3,4,10,6,1,7,2,0,6,3,5,8,9,4,6,2,1,5,10,8
]

// engine.GameAttribute.h.CustomList.h.SummonEnemies[12]
const EndlessModeEnemyModifier = [
    ["Slow Motion", "All units, both yours and my own, move at 60% speed."],
    ["Fast Forward", "All of our units, yours and mine, move at 170% speed."],
    ["Glass Cannon", "You have but a single health point, as do I."],
    ["Zerg Surprise", "You best be ready, I'm playing all my minions on turn 1!"],
    ["Extra Time", "I've doubled our health points so we can play longer."],
    ["Fair Play", "No lane stacking! When you hurt me, all your units in that lane take damage."],
    ["Invincibility", "Just let me play my units, I will forfeit one health each time, but you must deal the final blow."],
    ["Offsides Rule", "When you hurt me, all your minions beyond the midfield perish."],
    ["Triple Overtime", "Ten times the health points. I wanna see your deck's lategame viability."],
    ["Truce", "No mods, no effects, no tricks. I want a proper match this time."],
    ["Uno Draw 7", "You're playing with a 7 card hand. It's more fun this way, trust me you'll love it!"]
]

export enum SummonEssenceColor {
    White = 0,
    Green = 1,
    Yellow = 2,
    Blue = 3,
    Purple = 4,
    Red = 5,
    Cyan = 6,
    Teal = 7,
    FutureContent4 = 8,
    Endless = 9
}

export class SummonUpgrade {
    unlocked: boolean = false;
    level: number = 0;
    shouldBeDisplayed: boolean = true;
    bonusMultiplyer: number = 1;
    isDoubled: boolean = false;
    doublerBonus: number = 1;
    stoneBossBonus: number = 1;
    totalCostReduction: number = 1;

    constructor(public index: number, public data: SummonUpgradeModel, level: number = 0, doubled: boolean = false) {
        this.shouldBeDisplayed = (data.name != "Name");
        this.level = level;
        this.isDoubled = doubled;
    }

    nextLevelCost = (): number => {
        return this.totalCostReduction * this.data.cost * Math.pow(this.data.costExponent, this.level);
    }

    getBaseBonus = (level: number = this.level): number => {
        return this.doublerBonus * this.stoneBossBonus * level * this.data.bonusQty;
    }

    getFullBonus = (level: number = this.level): number => {
        return this.getBaseBonus(level) * this.bonusMultiplyer;
    }

    getImageData = (): ImageData => {
        return {
            location: `SumUpgIc${this.index}`,
            height: 42,
            width: 42
        }
    }

    getBorderImageData = (): ImageData => {
        return {
            location: `SumUpgBr${this.data.colour}`,
            height: 42,
            width: 42
        }
    }

    getLevelDisplay = (): string => {
        if (this.data.maxLvl == this.level) {
            return "MAX LV";
        }

        if (this.data.maxLvl == 9999) {
            return `Lv.${this.level}`;
        } else {
            return `Lv.${this.level}/${this.data.maxLvl}`;
        }
    }

    getBonusText = (level: number = this.level): string => {
        if (this.index == 2) {
            // This bonus is special so we make a special case
            return this.data.bonus.slice(0, this.data.bonus.indexOf('@')) + "Cost (and level) reset by cycle of 4 days (but you keep summoned familiars)";
        } else if ([49, 57, 72, 75].indexOf(this.index) >= 0) {
            // Those are the cost reduction upgrades, so we need to format the bonus to get the same display as in-game
            return this.data.bonus.replace(/@/, '\r\n').replace(/{/, nFormatter(this.getBaseBonus(level), "CommaNotation")).replace(/}/, nFormatter((1 - 1 / (1 + this.getFullBonus(level) / 100)) * 100, "MultiplierInfo"));
        } else {
            return this.data.bonus.replace(/@/, '\r\n').replace(/{/, nFormatter(this.getBaseBonus(level), "CommaNotation")).replace(/}/, nFormatter(this.getFullBonus(level), "CommaNotation"));
        }
    }

    static fromBase = (data: SummonUpgradeBase[]): SummonUpgrade[] => {
        return data.map((value) => new SummonUpgrade(value.index, value.data));
    }
}

export class SummonBonus {
    bonusValue: number = 0;
    pristineCharmBonus: number = 1;
    artifactBonus: number = 0;
    taskBoardBonus: number = 0;
    achievement379Bonus: number = 0;
    achievement373Bonus: number = 0;
    summoning31Bonus: number = 0;
    godshardSetBonus: number = 0;
    emperorBonus: number = 0;
    gemItemPurchased: number = 0;
    hasDreamPack: boolean = false;

    constructor(public index: number, public data: SummonEnemyBonusModel, bonusValue: number = 0) {
        this.bonusValue = bonusValue;
    }

    getBonusWithArtifactBonus = (artifactBonus: number): number => {
        switch (true)
        {
            case this.index == 20:
            case this.index == 22:
            case this.index == 24:
            case this.index == 31:
                return this.bonusValue;
            case this.index == 19:
                return 3.5 * this.bonusValue * this.pristineCharmBonus * (1 + 10 * this.gemItemPurchased / 100) * (1 + (artifactBonus + Math.min(10, this.taskBoardBonus) + this.achievement379Bonus + this.achievement373Bonus + this.godshardSetBonus + 50 * Number(this.hasDreamPack)) / 100);
            case 20 <= this.index && 33 >= this.index:
                return this.bonusValue * this.pristineCharmBonus * (1 + 10 * this.gemItemPurchased / 100) * (1 + (artifactBonus + Math.min(10, this.taskBoardBonus) + this.achievement379Bonus + this.achievement373Bonus + this.summoning31Bonus + this.godshardSetBonus + this.emperorBonus + 50 * Number(this.hasDreamPack)) / 100);
            default:
                return 3.5 * this.bonusValue * this.pristineCharmBonus * (1 + 10 * this.gemItemPurchased / 100) * (1 + (artifactBonus + Math.min(10, this.taskBoardBonus) + this.achievement379Bonus + this.achievement373Bonus + this.summoning31Bonus + this.godshardSetBonus + this.emperorBonus + 50 * Number(this.hasDreamPack)) / 100);
        }
    }

    getBonus = (): number => this.getBonusWithArtifactBonus(this.artifactBonus);

    static getBonusValueForDisplay = (bonusId: number, bonusValue: number): number => {
        switch (true)
        {
            // +1 from in-game indexes as it starts from 1
            case bonusId == 21:
            case bonusId == 23:
            case bonusId == 25:
            case bonusId == 32:
                return bonusValue;
            case bonusId == 20:
                return 3.5 * bonusValue;
            case 21 <= bonusId && 34 >= bonusId:
                return bonusValue;
            default:
                return 3.5 * bonusValue;
        }
    }

    getBonusText = (): string => {
        // Can't have the two at the same time, so no worries with displaying two times the bonus
        return this.data.bonus.replace(/{/, nFormatter(this.getBonus())).replace(/</, nFormatter(1 + this.getBonus() / 100, "MultiplierInfo"));
    }
}

export class SummonEssence {
    quantity: number = 0;
    generationPerHour: number = 0;
    generationBreakdown: StatBreakdown = createStatBreakdown({
        id: 'summoning.essence.generation',
        name: 'Essence Generation',
        format: 'ratePerHour',
        suffix: ' / hr',
        pools: [],
    });
    displayBattles: boolean = false;
    displayEssence: boolean = false;
    unlocked: boolean = false;
    victories: number = 0;
    stoneBossVictories: number = 0;

    constructor(
        public color: SummonEssenceColor,
        public battles: SummonEnemyModel[],
        private readonly data?: SummonEssenceModel,
        private readonly stoneBoss?: {
            readonly data: Readonly<SummonStoneBossModel>;
            readonly trialWinScalingBase: number;
        },
    ) {}

    get nextStoneBossHp(): number | undefined {
        if (!this.stoneBoss) {
            return undefined;
        }

        // The exported base HP already includes the stone trial's factor of two.
        return this.stoneBoss.data.baseHp * Math.pow(this.stoneBoss.trialWinScalingBase, this.stoneBossVictories);
    }

    get stoneBonusMultiplier(): number {
        return 1 + this.stoneBossVictories;
    }

    updateUpgradeUnlock(upgrades: readonly SummonUpgrade[]): void {
        if (this.data?.unlockUpgradeId !== undefined) {
            this.unlocked = upgrades[this.data.unlockUpgradeId].level > 0;
        }
    }

    updateGeneration(
        summoning: Summoning,
        allEssenceBreakdown: StatBreakdown,
        alchemyInfo: { label: string; value: number },
        colorContributors: BreakdownContributor[],
        stampInfo: { label: string; value: number },
    ): void {
        const colorName = SummonEssenceColor[this.color];
        const breakdownId = `summoning.essence.${colorName.toLowerCase()}.generation`;
        this.generationPerHour = 0;
        if (!this.unlocked || !this.data) {
            this.generationBreakdown = createStatBreakdown({
                id: breakdownId,
                name: `${colorName} Essence Generation`,
                format: 'ratePerHour',
                suffix: ' / hr',
                pools: [],
            });
            return;
        }

        const knowledgeUpgrade = summoning.summonUpgrades[this.data.knowledgeUpgradeId];
        const victoryUpgrade = summoning.summonUpgrades[this.data.victoryUpgradeId];
        // White counts every victory, including Endless battles. Other colors count their own victories.
        const victories = this.color === SummonEssenceColor.White
            ? summoning.summonBattles.getTotalVictories()
            : this.victories;

        const pools: ContributionPool[] = [
            {
                id: `${breakdownId}.base`,
                label: 'Base',
                kind: 'base',
                contributors: [
                    baseContributor(`${breakdownId}.baseValue`, 'Base Generation', 10, { sourceDomain: 'summoning' }),
                ],
            },
            {
                id: `${breakdownId}.allEssence`,
                label: 'All Essence Multiplier',
                kind: 'multiply',
                contributors: [],
                subPools: allEssenceBreakdown.pools,
            },
            {
                id: `${breakdownId}.knowledge`,
                label: 'Knowledge Upgrade',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(
                        `${breakdownId}.knowledgeUpgrade`,
                        knowledgeUpgrade.data.name,
                        knowledgeUpgrade.getBaseBonus() * summoning.summoningLevel,
                        { sourceDomain: 'summoning', note: `Summoning Level ${summoning.summoningLevel}` },
                    ),
                ],
            },
            {
                id: `${breakdownId}.alchemy`,
                label: 'Alchemy Bubble',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${breakdownId}.alchemyBubble`, alchemyInfo.label, alchemyInfo.value, { sourceDomain: 'alchemy' }),
                ],
            },
            {
                id: `${breakdownId}.victory`,
                label: 'Victory Upgrade',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(
                        `${breakdownId}.victoryUpgrade`,
                        victoryUpgrade.data.name,
                        victories * victoryUpgrade.getBaseBonus(),
                        { sourceDomain: 'summoning', note: `${victories} victories` },
                    ),
                ],
            },
        ];

        if (this.data.unlockUpgradeId !== undefined) {
            const unlockUpgrade = summoning.summonUpgrades[this.data.unlockUpgradeId];
            pools.push({
                id: `${breakdownId}.unlockUpgrade`,
                label: 'Color Unlock Upgrade',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${breakdownId}.unlockUpgradeBonus`, unlockUpgrade.data.name, unlockUpgrade.getBaseBonus(), { sourceDomain: 'summoning' }),
                ],
            });
        }

        pools.push(
            {
                id: `${breakdownId}.colorAdditive`,
                label: `${colorName} Essence Bonuses`,
                kind: 'addPercent',
                percentMode: 'factor',
                reductionOrder: 'right',
                contributors: colorContributors,
            },
            {
                id: `${breakdownId}.stamp`,
                label: 'Stamp',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${breakdownId}.stampBonus`, stampInfo.label, stampInfo.value, { sourceDomain: 'stamps' }),
                ],
            },
        );

        this.generationBreakdown = createStatBreakdown({
            id: breakdownId,
            name: `${colorName} Essence Generation`,
            format: 'ratePerHour',
            suffix: ' / hr',
            pools,
        });
        this.generationPerHour = this.generationBreakdown.value;
    }
}

export interface EndlessFight {
    enemy: SummonEnemyModel,
    hp: number,
    atk: number,
    bonus: string,
    modifier: string[],
}

export class BattlesInfo {
    allVictories: number[] = [];
    allBattles: SummonEnemyModel[][] = [];
    currentHealth: number = 0;
    maxHealth: number = 0;
    playerUnitsHP: number = 0;
    playerUnitsAtk: number = 0;

    constructor() {}

    // This should now be used anywhere this value is needed
    getTotalVictories = (): number => {
        return this.allVictories.reduce((sum, victories) => sum + victories, 0);
    }

    // Get info to display for the next 10 fights
    getTenNextEndlessFights = (): EndlessFight[] => {
        const fights: EndlessFight[] = [];
        const bonuses = initSummonEnemyBonusRepo();

        for (let i = 0; i < 10; i++) {
            const battlenumber = this.allVictories[SummonEssenceColor.Endless]+i;
            // to avoid to modify the original info if updating some values inside the fight
            const battle: SummonEnemyModel = JSON.parse(JSON.stringify(this.allBattles[SummonEssenceColor.Endless][0 + Math.min(4, Math.floor(battlenumber / 20))]));
            fights.push({enemy: battle, hp: 0, atk: 0, 
                    modifier: BattlesInfo.getEndlessBattleFightModifier(battlenumber), 
                    bonus: BattlesInfo.getBattleBonusText(bonuses.find(bonus => bonus.data.bonusId == BattlesInfo.getEndlessBattleFightBonusIndex(battlenumber))?.data, EndlessModeBonusIncrease[BattlesInfo.getEndlessBattleFightIndex(battlenumber)])});
        }

        return fights;
    }

    static getBattleBonusText = (battle: SummonEnemyBonusModel | undefined, bonusValue: number): string => {
        if (battle) {
            const bonus = SummonBonus.getBonusValueForDisplay(battle.bonusId, bonusValue);

            return battle.bonus.replace(/{/, nFormatter(bonus)).replace(/</, nFormatter(1 + bonus / 100));
        } else {
            return "";
        }
    }

    static getEndlessBattleFightIndex = (endlessFightIndex: number): number => {
        return Math.round(endlessFightIndex - 40 * Math.floor(endlessFightIndex / 40));
    }

    static getEndlessBattleFightModifier = (endlessFightIndex: number): string[] => {
        return EndlessModeEnemyModifier[EndlessModeModifierID[this.getEndlessBattleFightIndex(endlessFightIndex)]];
    }

    static getEndlessBattleFightBonusIndex = (endlessFightIndex: number): number => {
        return EndlessModeBonusIndexes[this.getEndlessBattleFightIndex(endlessFightIndex)];
    }
}

export class Summoning extends Domain {
    summonUpgrades: SummonUpgrade[] = [];
    summonBonuses: SummonBonus[] = [];
    summonEssences: SummonEssence[] = [];
    summoningLevel: number = 0;
    summonBattles: BattlesInfo = new BattlesInfo();
    summonFamiliarRaw: number[] = [];
    summoningDoublersOwned: number = 0;
    summoningDoublersAvailable: number = 0;
    summoningDoublersUsed: number = 0;
    summoningDoublerMultiplier: number = 1;
    allEssenceMultiplierBreakdown: StatBreakdown = createStatBreakdown({
        id: 'summoning.allEssenceMultiplier',
        name: 'All Essence Multiplier',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    private summonEnemyLookup: SummonEnemyModel[] = [];

    updateUnlockedUpgrades = () => {
        this.summonUpgrades.forEach(upgrade => {
            // If filler upgrade, should neither be displayed nor considered unlocked
            if(!upgrade.shouldBeDisplayed) {
                upgrade.unlocked = false;
                return;
            }

            // If idReq under 0 that means it's unlocked from the beginning
            if(upgrade.data.idReq < 0) {
                upgrade.unlocked = true;
                return;
            }

            // if required upgrade to unlock have a level higher than 0, then it's displayed in-game so it's considered unlocked
            upgrade.unlocked = (this.summonUpgrades.find(searchedUpgrade => searchedUpgrade.index == upgrade.data.idReq)?.level ?? 0) > 0;
        });
    }

    updateSecondaryBonus = () => {
        this.summonUpgrades.forEach(upgrade => {
            switch (upgrade.index) {
                case 0:
                    // Multiply bonus by all color victories
                    const allVictories: number = this.summonBattles.getTotalVictories();
                    upgrade.bonusMultiplyer = allVictories;
                    break;
                case 11:
                    // Multiply bonus by green victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Green)?.victories ?? 0);
                    break;
                case 18:
                    // Multiply bonus by yellow victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Yellow)?.victories ?? 0);
                    break;
                case 27:
                    // Multiply bonus by blue victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Blue)?.victories ?? 0);
                    break;
                case 38:
                    // Multiply bonus by purple victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Purple)?.victories ?? 0);
                    break;
                case 46:
                    // Multiply bonus by red victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Red)?.victories ?? 0);
                    break;
                case 54:
                    // Multiply bonus by cyan victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Cyan)?.victories ?? 0);
                    break;
                case 73:
                    // Multiply bonus by teal victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Teal)?.victories ?? 0);
                    break;
                case 62:
                case 63:
                case 64:
                    // Multiply bonus by endless summoning victory
                    upgrade.bonusMultiplyer = (this.summonEssences?.find(essence => essence.color == SummonEssenceColor.Endless)?.victories ?? 0);
                    break;
                case 30:
                case 40:
                case 52:
                case 58:
                case 65:
                case 66:
                case 67:
                case 80:
                    // Multiply bonus by summoning level
                    upgrade.bonusMultiplyer = this.summoningLevel;
                    break;
                case 60:
                case 61:
                case 75:
                    // Multiply bonus for every 100 total summoning upgrades purchased
                    upgrade.bonusMultiplyer = Math.max(0, Math.floor(this.summonUpgrades.reduce((sum, upgrade) => sum + upgrade.level, 0)/100));
                    break;
                default:
                    upgrade.bonusMultiplyer = 1;
                    break;
            }
        });
    }

    updatePlayersUnitStats = () => {
        const healthFlatBonus = [1,10,35,37];
        const healthFlat = 2 + (1 + this.summonUpgrades.filter(upgrade => healthFlatBonus.indexOf(upgrade.index) > -1)?.reduce((sum, upgrade) => sum + upgrade.getFullBonus(), 0));
        this.summonBattles.playerUnitsHP = healthFlat * (1 + (this.getUpgradeBonusFromIndex(20) + this.getUpgradeBonusFromIndex(81)) / 100) 
                                        * (1 + (this.getUpgradeBonusFromIndex(50) + this.getUpgradeBonusFromIndex(59) + this.getUpgradeBonusFromIndex(63)) / 100)
                                        * (1 + this.getUpgradeBonusFromIndex(61) / 100);

        const attackFlatBonus = [3,12,21,31];
        const attackFlat = (1 + this.summonUpgrades.filter(upgrade => attackFlatBonus.indexOf(upgrade.index) > -1)?.reduce((sum, upgrade) => sum + upgrade.getFullBonus(), 0));
        this.summonBattles.playerUnitsAtk = attackFlat * (1 + (this.getUpgradeBonusFromIndex(43) + this.getUpgradeBonusFromIndex(74)) / 100) 
                                        * (1 + (this.getUpgradeBonusFromIndex(51) + this.getUpgradeBonusFromIndex(56) + this.getUpgradeBonusFromIndex(64)) / 100)
                                        * (1 + this.getUpgradeBonusFromIndex(60) / 100);

        // This bonus is based on attack damage of units, so can't update it before
        const sharpenedSpikeUpgrade = this.summonUpgrades.find(upgrade => upgrade.index == 68);
        if (sharpenedSpikeUpgrade) {
            sharpenedSpikeUpgrade.bonusMultiplyer = this.summonBattles.playerUnitsAtk;
        }
    }

    updateDoublerCapacity(gambitBonus: number, hasSummoningStar: boolean): void {
        this.summoningDoublersOwned = gambitBonus + 10 * Number(hasSummoningStar);
        this.summoningDoublersAvailable = Math.max(0, Math.round(this.summoningDoublersOwned - this.summoningDoublersUsed));
    }

    public updateTealEssenceUnlock(spelunking: Readonly<Spelunking>): void {
        const chucklemire = spelunking.tunnels.find(tunnel => tunnel.index === 4)!;
        const tealEssence = this.summonEssences.find(essence => essence.color === SummonEssenceColor.Teal)!;

        // Chucklemire Lore unlocks Teal Summoning.
        tealEssence.unlocked = chucklemire.loreCompleted;
    }

    private updateEssenceUnlocks = () => {
        this.summonEssences.forEach(essence => {
            switch (essence.color) {
                case SummonEssenceColor.White:
                    essence.unlocked = true;
                    essence.displayBattles = true;
                    essence.displayEssence = true;
                    break;
                case SummonEssenceColor.Green:
                case SummonEssenceColor.Yellow:
                case SummonEssenceColor.Blue:
                case SummonEssenceColor.Purple:
                case SummonEssenceColor.Red:
                case SummonEssenceColor.Cyan:
                    essence.updateUpgradeUnlock(this.summonUpgrades);
                    essence.displayBattles = true;
                    essence.displayEssence = true;
                    break;
                case SummonEssenceColor.Teal:
                    // Spelunking supplies this unlock during calculation.
                    essence.unlocked = false;
                    essence.displayBattles = true;
                    essence.displayEssence = true;
                    break;
                case SummonEssenceColor.Endless:
                    essence.unlocked = (this.summonUpgrades.find(upgrade => upgrade.index == 70)?.level ?? 0) > 0;
                    essence.displayBattles = true;
                    // There's no real Endless essence, so never display it
                    essence.displayEssence = false;
                    break;
                case SummonEssenceColor.FutureContent4:
                default:
                    essence.unlocked = false;
                    essence.displayBattles = false;
                    essence.displayEssence = false;
                    break;
            }
        });
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Summon", perPlayer: false, default: [] },
            { key: "OptLacc", perPlayer: false, default: [] },
            { key: "Holes", perPlayer: false, default:[] },
            { key: "KRbest", perPlayer: false, default:[] },
            { key: "BundlesReceived", perPlayer: false, default: {} },
        ]
    }

    // Initialize full Summoning catalogues once; parse only applies the current save to these records.
    init(_allItems: Item[], _charCount: number) {
        this.summonUpgrades = SummonUpgrade.fromBase(initSummonUpgradeRepo());
        this.summonBonuses = initSummonEnemyBonusRepo().map(base => new SummonBonus(base.index, base.data));
        this.summonEnemyLookup = initSummonEnemyRepo().map(enemy => enemy.data);

        const essenceCount = Object.keys(SummonEssenceColor).filter(key => isNaN(Number(key))).length;
        this.summonBattles.allVictories = Array(essenceCount).fill(0);
        this.summonBattles.allBattles = Array.from({ length: essenceCount }, () => []);

        WhiteBattleOrder.forEach(battle => {
            const enemyData = this.summonEnemyLookup.find(enemy => enemy.enemyId == battle);
            if (enemyData) {
                this.summonBattles.allBattles[SummonEssenceColor.White].push(enemyData);
            }
        });
        for (let i = 0; i < deathNoteMobOrder.length; i++) {
            deathNoteMobOrder[i].forEach(mob => {
                const enemyData = this.summonEnemyLookup.find(enemy => enemy.enemyId == mob);
                if (enemyData) {
                    this.summonBattles.allBattles[i + 1].push(enemyData);
                }
            });
        }
        EndlessModeBattleOrder.forEach(battle => {
            const enemyData = this.summonEnemyLookup.find(enemy => enemy.enemyId == battle);
            if (enemyData) {
                this.summonBattles.allBattles[SummonEssenceColor.Endless].push(enemyData);
            }
        });

        const essenceData = initSummonEssenceRepo();
        const stoneBossMetadata = initSummonStoneBossMetadataRepo()[0].data;
        this.summonEssences = Array.from({ length: essenceCount }, (_, color) => {
            // Later metadata rows are future boss placeholders, not Teal stones.
            const stoneBoss = color <= SummonEssenceColor.Cyan
                ? stoneBossMetadata.bosses.find(boss => boss.stoneIndex === color)
                : undefined;
            return new SummonEssence(
                color,
                this.summonBattles.allBattles[color],
                essenceData.find(essence => essence.data.colour === color)?.data,
                stoneBoss ? { data: stoneBoss, trialWinScalingBase: stoneBossMetadata.trialWinScalingBase } : undefined,
            );
        });
        this.updateEssenceUnlocks();
        this.updateUnlockedUpgrades();
        this.updateSecondaryBonus();
        this.updatePlayersUnitStats();
        return this;
    }

    parse(data: Map<string, any>): void {
        const summoningData = (data.get("Summon") as unknown[] | undefined) ?? [];
        const optionList = (data.get("OptLacc") as number[] | undefined) ?? [];
        const holeData = (data.get("Holes") as unknown[] | undefined) ?? [];
        const killroyKillsData = (data.get("KRbest") as Record<string, number> | undefined) ?? {};
        const bundlesReceived: unknown = data.get("BundlesReceived");
        const hasDreamPack = typeof bundlesReceived === "object"
            && bundlesReceived !== null
            && "ban_i" in bundlesReceived
            && Number(bundlesReceived.ban_i) === 1;
        const upgradeLevels = (summoningData[0] ?? []) as number[];
        const doublerData = (holeData[28] || []) as number[];
        this.summoningDoublersOwned = 0;
        this.summoningDoublersAvailable = 0;
        this.summoningDoublerMultiplier = 1;
        // Empty allocation slots do not consume Summoning Doublers.
        this.summoningDoublersUsed = doublerData.reduce((used, upgradeId) => used + Number(upgradeId !== -1), 0);

        this.summonUpgrades.forEach(upgrade => {
            upgrade.level = upgradeLevels[upgrade.index] ?? 0;
            upgrade.isDoubled = doublerData.includes(upgrade.index);
            upgrade.bonusMultiplyer = 1;
            upgrade.doublerBonus = 1;
            upgrade.stoneBossBonus = 1;
            upgrade.totalCostReduction = 1;
        });
        this.summonBonuses.forEach(bonus => {
            bonus.bonusValue = 0;
            bonus.pristineCharmBonus = 1;
            bonus.artifactBonus = 0;
            bonus.taskBoardBonus = 0;
            bonus.achievement379Bonus = 0;
            bonus.achievement373Bonus = 0;
            bonus.summoning31Bonus = 0;
            bonus.godshardSetBonus = 0;
            bonus.emperorBonus = 0;
            bonus.gemItemPurchased = 0;
            bonus.hasDreamPack = hasDreamPack;
        });
        this.summonBattles.allVictories.fill(0);
        this.summonEssences.forEach(essence => {
            essence.quantity = 0;
            essence.generationPerHour = 0;
            essence.victories = 0;
            essence.stoneBossVictories = 0;
        });

        const wonBattles = (summoningData[1] ?? []) as string[];
        wonBattles.forEach(battle => {
            // ignore if endless mode enemy
            if (EndlessModeBattleOrder.indexOf(battle) >= 0) {
                return;
            }

            // Preserve bonus contributions even for enemies outside modeled battle orders.
            const enemyData = this.summonEnemyLookup.find(enemy => enemy.enemyId == battle);
            if (enemyData) {
                const relevantBonus = this.summonBonuses.find(bonus => bonus.data.bonusId == enemyData.bonusId);
                if (relevantBonus) {
                    // Some bonusQty are stored in string, so need to cast it to avoid concatening strings instead of making a sum of bonuses
                    relevantBonus.bonusValue += Number(enemyData.bonusQty);
                }

                // Add a victory to the corresponding color
                for (let i = 0; i < this.summonBattles.allBattles.length; i++) {
                    if (this.summonBattles.allBattles[i].includes(enemyData)) {
                        this.summonBattles.allVictories[i]++;
                        return;
                    }
                }
            }
        });
        for (let i = 0; i < (optionList[319] ?? 0); i++) {
            const index = BattlesInfo.getEndlessBattleFightIndex(i);
            const relevantBonus = this.summonBonuses.find(bonus => bonus.data.bonusId == BattlesInfo.getEndlessBattleFightBonusIndex(i));
            if (relevantBonus) {
                relevantBonus.bonusValue += EndlessModeBonusIncrease[index];
            }
            this.summonBattles.allVictories[SummonEssenceColor.Endless]++;
        }

        const essences = (summoningData[2] ?? []) as number[];
        this.summonEssences.forEach(essence => {
            essence.quantity = essences[essence.color] ?? 0;
            essence.victories = this.summonBattles.allVictories[essence.color] ?? 0;
            essence.stoneBossVictories = killroyKillsData[`SummzTrz${essence.color}`] ?? 0;
        });
        this.updateEssenceUnlocks();
        this.updateUnlockedUpgrades();

        const healthData = (summoningData[3] ?? []) as number[];
        this.summonBattles.currentHealth = healthData[0] ?? 0;
        this.summonBattles.maxHealth = healthData[2] ?? 0;
        this.summonFamiliarRaw.splice(0, this.summonFamiliarRaw.length, ...((summoningData[4] ?? []) as number[]));
    }

    getUpgradeBonusFromIndex(index: number): number {
        return this.summonUpgrades.find(upgrade => upgrade.index == index)?.getFullBonus() || 0;
    }

    getSummoningWinnerBonusFromIndex(index: number): number {
        return this.summonBonuses.find(bonus => bonus.index == index)?.getBonus() || 0;
    }

    getEssenceSummoningStoneBossmap(index: number): string {
        switch (index) {
            case SummonEssenceColor.White: return "Bamboo Laboredge (W6)";
            case SummonEssenceColor.Green: return "Lightway Path (W6)";
            case SummonEssenceColor.Yellow: return "Yolrock Basin (W6)";
            case SummonEssenceColor.Blue: return "Equinox Valley (W3)";
            case SummonEssenceColor.Purple: return "Jelly Cube Bridge (W4)";
            case SummonEssenceColor.Red: return "Crawly Catacombs (W5)";
            case SummonEssenceColor.Cyan: return "Emperor's Castle Doorstep (W6)";
            default: return "We don't know yet";
        }
    }

     getEssenceSummoningStoneBossName(index: number): string {
        switch (index) {
            case SummonEssenceColor.White: return "The Aetherdoot";
            case SummonEssenceColor.Green: return "The Grover Glunko";
            case SummonEssenceColor.Yellow: return "The Shimmerlord";
            case SummonEssenceColor.Blue: return "The Freezerslush";
            case SummonEssenceColor.Purple: return "The Hexermush";
            case SummonEssenceColor.Red: return "The Cinderdomeo";
            case SummonEssenceColor.Cyan: return "The Zephyeror";
            default: return "No boss yet";
        }
    }

    static getDoublerImageData(): ImageData {
        return { location: "SummoningDoubler", width: 26, height: 21 };
    }

    static getSummoningStoneIcon(color: SummonEssenceColor): ImageData {
        if (color == SummonEssenceColor.Endless) {
            return {
                location: `SumUpgIc70`,
                height: 25,
                width: 25
            }
        }

        return {
            location: `SummC${color+1}`,
            height: 25,
            width: 25
        }
    }

    static getEssenceIcon(color: SummonEssenceColor): ImageData {
        let location = "";
        switch(color) {
            case SummonEssenceColor.Red:
                location = "red_custom";
                break;
            case SummonEssenceColor.Cyan:
                location = "cyan_custom";
                break;
            case SummonEssenceColor.Teal:
                location = "teal_custom";
                break;
            default:
                location = `W6item${color + 6}_x1`;
                break;
        }
        return {
            location: location,
            height: 25,
            width: 25
        }
    }

    static getEssenceColorName = (color: SummonEssenceColor): string => {
        return Object.keys(SummonEssenceColor)[Object.values(SummonEssenceColor).indexOf(color as number as SummonEssenceColor)];
    }
    updateWinnerBonusBoost(inputs: {
        sneaking: Readonly<Sneaking>;
        sailing: Readonly<Sailing>;
        taskboard: Readonly<TaskBoard>;
        achievements: readonly Achievement[];
        emperor: Readonly<Emperor>;
        equipmentSets: Readonly<EquipmentSets>;
        gemStore: Readonly<GemStore>;
    }): void {
        const { sneaking, sailing, taskboard, achievements, emperor, equipmentSets, gemStore } = inputs;
        const crystalComb = sneaking.pristineCharms.find(charm => charm.data.itemId == 8);
        const charmBonus = (crystalComb && crystalComb.unlocked) ? (1 + crystalComb.data.x1 / 100) : 1;
        const sailingArtifactBonus = sailing.artifacts[32].getBonus();

        const achiev379 = achievements[379].completed ? 1 : 0; // x1.01
        const achiev373 = achievements[373].completed ? 1 : 0; // x1.01
        const taskBonus = taskboard.merits[44].getBonus();
        const emperorBonus = emperor.getEffectiveBonus(8);
        const godshardSetBonus = equipmentSets.getSetBonus("GODSHARD_SET", true);
        const gemItemPurchased = gemStore.purchases.find(purchase => purchase.no == 11)?.pucrhased || 0;

        // This bonus isn't affected by any boost, so we can calculate it first.
        const summonBonus = this.getSummoningWinnerBonusFromIndex(31);

        this.summonBonuses.forEach(bonus => {
            bonus.pristineCharmBonus = charmBonus;
            bonus.artifactBonus = sailingArtifactBonus;
            bonus.taskBoardBonus = taskBonus;
            bonus.achievement373Bonus = achiev373;
            bonus.achievement379Bonus = achiev379;
            bonus.summoning31Bonus = summonBonus;
            bonus.godshardSetBonus = godshardSetBonus;
            bonus.emperorBonus = emperorBonus;
            bonus.gemItemPurchased = gemItemPurchased;
        });
    }

    updateUpgradesAndEssences(inputs: {
        players: readonly Player[];
        tesseract: Readonly<Tesseract>;
        menagerie: Readonly<MenageriePreparedOutput>;
        spelunking: Readonly<Spelunking>;
        jellyOperator: Readonly<JellyOperatorCoreOutput>;
        sushi: Readonly<SushiStation>;
        hole: Readonly<Hole>;
        eventShop: Readonly<EventShop>;
        gems: Readonly<GemStore>;
        sneaking: Readonly<Sneaking>;
        rift: Readonly<Rift>;
        alchemy: Readonly<Alchemy>;
        cooking: Readonly<Cooking>;
        worship: Readonly<Worship>;
        slab: Readonly<Slab>;
        lab: Readonly<Lab>;
        achievements: readonly Achievement[];
        votes: Readonly<Votes>;
        statues: readonly PlayerStatues[];
        arcade: Readonly<ArcadeBonusesOutput>;
        upgradeVault: Readonly<UpgradeVault>;
        stamps: readonly (readonly Stamp[])[];
        oreMunchers: Readonly<OreMunchers>;
    }): void {
        const {
            players,
            tesseract,
            menagerie,
            spelunking,
            jellyOperator,
            sushi,
            hole,
            eventShop,
            gems,
            sneaking,
            rift,
            alchemy,
            cooking,
            worship,
            slab,
            lab,
            achievements,
            votes,
            statues,
            arcade,
            upgradeVault: vault,
            stamps,
            oreMunchers,
        } = inputs;

        this.updateDoublerCapacity(hole.gambit.getBonus(0), eventShop.isBonusOwned(15));

        // Account projections use the strongest recipient context, not the currently selected character.
        this.summoningLevel = players.reduce(
            (highest, player) => Math.max(highest, player.skills.get(SkillsIndex.Summoning)?.level ?? 0),
            0,
        );
        const talentBonus597 = players.reduce(
            (highest, recipient) => Math.max(highest, Talent.getAccountTalentBonus(players as Player[], 597, recipient.finalTalentInputs)),
            0,
        );
        const doublerBonus = 2 + (Math.max(0, talentBonus597 / 100 - 1) + this.getUpgradeBonusFromIndex(78) / 100);
        this.summoningDoublerMultiplier = doublerBonus;

        this.summonUpgrades.forEach(upgrade => {
            upgrade.doublerBonus = upgrade.isDoubled ? doublerBonus : 1;
            upgrade.stoneBossBonus = parseInt(upgrade.data.filler) == 1
                ? this.summonEssences[upgrade.data.colour].stoneBonusMultiplier
                : 1;
        });
        this.updateSecondaryBonus();
        this.updatePlayersUnitStats();

        // Update cost reduction for upgrades
        const talentBonus595 = players.reduce(
            (highest, recipient) => Math.max(highest, Talent.getAccountTalentBonus(players as Player[], 595, recipient.finalTalentInputs)),
            0,
        );
        // Initialized native prices count each complete group of 100 purchased levels.
        const purchasedUpgradeGroups = Math.max(0, Math.floor(this.summonUpgrades.reduce((sum, upgrade) => sum + upgrade.level, 0) / 100));
        const costReductionFromTalent595 = 1 / (1 + talentBonus595 * purchasedUpgradeGroups / 100);
        const costReductionFromTesseract54 = 1 / (1 + tesseract.getUpgradeBonus(54) * (this.summonEssences.find(essence => essence.color == SummonEssenceColor.Endless)?.victories ?? 0) / 100);
        const costReductionFromUpgrade49 = 1 / (1 + this.getUpgradeBonusFromIndex(49) / 100);
        const costReductionFromJelly = 1 / (1 + jellyOperator.getObstructionBonus(27) / 100);
        const costReductionFromSushi = Math.max(0.1, 1 - Math.max(sushi.getBonusFromIndex(9), sushi.getBonusFromIndex(34)) / 100);
        const costReductionFromUpgrade57 = 1 / (1 + this.getUpgradeBonusFromIndex(57) / 100);
        const costReductionFromUpgrade72 = 1 / (1 + this.getUpgradeBonusFromIndex(72) / 100);
        const costReductionFromUpgrade75 = 1 / (1 + this.getUpgradeBonusFromIndex(75) / 100);

        const totalCostReductionBeforeMenagerie = costReductionFromTalent595 * costReductionFromUpgrade49
            * costReductionFromJelly * costReductionFromSushi * costReductionFromTesseract54
            * costReductionFromUpgrade57 * costReductionFromUpgrade72;

        const boostQuantity = menagerie.getBonusValue(7);
        this.summonUpgrades.forEach(upgrade => {
            const menagerieCostReduction = 1 / Math.max(1, Math.pow(Math.min(50, 1 + boostQuantity / 100), Math.floor(upgrade.level / 50)));
            upgrade.totalCostReduction = totalCostReductionBeforeMenagerie * menagerieCostReduction * costReductionFromUpgrade75;
        });

        this.updateTealEssenceUnlock(spelunking);

        const pristineCharm = sneaking.pristineCharms.find(charm => charm.data.itemId === 12)!;
        const pristineMultiplier = pristineCharm.unlocked ? pristineCharm.getBonus() : 1;
        const essencePurchases = gems.purchases.find(purchase => purchase.no === 137)!.pucrhased;
        const skillMastery = rift.bonuses.find(bonus => bonus.name === SkillMastery.displayName) as SkillMastery;
        const essenceConfetti = sneaking.jadeUpgrades.find(upgrade => upgrade.index === 18)!;
        const slabEssenceBonus = slab.getAllEssenceGainBonus(lab.bonuses[15].getBonus(), essenceConfetti.purchased);
        const endlessVictories = this.summonEssences[SummonEssenceColor.Endless].victories;

        // Alchemy, meals, Worship Totalizer, and Slab share one additive group.
        const alchemyAllEssence = alchemy.getBubbleBonusForKey("M10AllCharz");
        const mealAllEssence = cooking.getMealBonusForKey("zSumEss");
        const totalizerAllEssence = worship.totalizer.getBonus(TotalizerBonus.EssenceGain);
        const ach372 = 5 * Number(achievements[372].completed);
        const ach374 = 5 * Number(achievements[374].completed);

        this.allEssenceMultiplierBreakdown = createStatBreakdown({
            id: 'summoning.allEssenceMultiplier',
            name: 'All Essence Multiplier',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'summoning.allEssence.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('summoning.allEssence.baseValue', 'Base Multiplier', 1, { sourceDomain: 'summoning' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.winner',
                    label: 'Summoning Winner Bonus',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.winnerBonus', 'All Essence Winner Bonus', this.getSummoningWinnerBonusFromIndex(5), { sourceDomain: 'summoning' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.lamp',
                    label: 'The Hole Lamp',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.lampBonus', 'Lamp Wish: Essence Gain', hole.lamp.getBonus(false, 2, 2), { sourceDomain: 'hole' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.oreMunch33',
                    label: 'Ore Munchers',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.oreMunch33Bonus', `Ore Munchers — ${oreMunchers.munchers[3].upgrades[3].data.name}`, oreMunchers.getUpgradeBonus(3, 3), { sourceDomain: 'oreMunchers' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.gambit',
                    label: 'The Hole Gambit',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.gambitBonus', 'Gambit: Essence Gain', hole.gambit.getBonus(5), { sourceDomain: 'hole' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.menagerie',
                    label: 'Menagerie',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.menagerieBonus', 'Menagerie: All Essence', menagerie.getBonusValue(14), { sourceDomain: 'menagerie' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.gemAndCharm',
                    label: 'Gem Shop & Sneaking',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('summoning.allEssence.gemShop', 'Gem Shop: Essence Boost', Math.pow(1.4, essencePurchases), {
                            sourceDomain: 'gemShop',
                            note: `${essencePurchases} purchased`,
                        }),
                        multiplierContributor('summoning.allEssence.pristineCharm', pristineCharm.data.name, pristineMultiplier, { sourceDomain: 'sneaking' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.fountain',
                    label: 'The Hole Fountain',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.fountainBonus', 'The Hole Fountain: Essence', hole.getFountainBonus(1, 17), { sourceDomain: 'hole' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.monument',
                    label: 'Justice Monument',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.justiceBonus', 'Justice Monument: Essence', hole.getMonumentBonus("Justice", 4), { sourceDomain: 'hole' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.skillMastery',
                    label: 'Rift Skill Mastery',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.skillMasteryBonus', 'Skill Mastery: Summoning', skillMastery.getSkillBonus(SkillsIndex.Summoning, 1), { sourceDomain: 'rift' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.endless',
                    label: 'Endless Summoning',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor(
                            'summoning.allEssence.upgrade62',
                            this.summonUpgrades[62].data.name,
                            this.summonUpgrades[62].getBaseBonus() * endlessVictories,
                            { sourceDomain: 'summoning', note: `${endlessVictories} endless victories` },
                        ),
                    ],
                },
                {
                    id: 'summoning.allEssence.additive',
                    label: 'Shared Additive Bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('summoning.allEssence.alchemyBubble', 'Alchemy Bubble: All Essence', alchemyAllEssence, { sourceDomain: 'alchemy' }),
                        percentContributor('summoning.allEssence.meal', 'Cooking Meals: All Essence', mealAllEssence, { sourceDomain: 'cooking' }),
                        percentContributor('summoning.allEssence.totalizer', 'Worship Totalizer: Essence Gain', totalizerAllEssence, { sourceDomain: 'worship' }),
                        percentContributor('summoning.allEssence.slab', 'The Slab: Essence Gain', slabEssenceBonus, { sourceDomain: 'slab' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.achievements',
                    label: 'Achievements',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.ach372', achievements[372].data.name, ach372, { sourceDomain: 'achievements' }),
                        percentContributor('summoning.allEssence.ach374', achievements[374].data.name, ach374, { sourceDomain: 'achievements' }),
                    ],
                },
                {
                    id: 'summoning.allEssence.votes',
                    label: 'Ballot Bonus',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('summoning.allEssence.voteBonus', 'Ballot: Essence Gain', votes.getCurrentBonus(28), { sourceDomain: 'votes' }),
                    ],
                },
            ],
        });

        const whiteStatueBonus = players.reduce((highest, player) => Math.max(
            highest,
            statues.find(record => record.playerID === player.playerID)!.statues.find(statue => statue.index === 27)!.getBonus(player),
        ), 0);
        const whiteVialBonus = alchemy.getVialBonusForKey("6WhiteEss");
        const whiteArcadeBonus = arcade.getBonus(34);
        const whiteVaultBonus = vault.getBonusForId(83);
        const vaultEssenceBonus = vault.getBonusForId(87);
        const earlyStampBonus = getStampBonusForKey(stamps as Stamp[][], "123Ess");
        const lateStampBonus = getStampBonusForKey(stamps as Stamp[][], "456Ess");
        const whiteStampBonus = getStampBonusForKey(stamps as Stamp[][], "WhiteEss");

        for (const essence of this.summonEssences) {
            const prefix = `summoning.essence.${SummonEssenceColor[essence.color].toLowerCase()}`;
            let alchemyInfo = { label: 'Alchemy Bubble', value: 0 };
            let colorContributors: BreakdownContributor[] = [
                percentContributor(`${prefix}.vault87`, 'Upgrade Vault: Essence Gain', vaultEssenceBonus, { sourceDomain: 'upgradeVault' }),
            ];
            let stampInfo = { label: 'Essence Stamp', value: 0 };
            switch (essence.color) {
                case SummonEssenceColor.White:
                    colorContributors = [
                        percentContributor(`${prefix}.whiteVial`, 'Alchemy Vial: White Essence', whiteVialBonus, { sourceDomain: 'alchemy' }),
                        percentContributor(`${prefix}.whiteStatue`, statues[0].statues[27].displayName, whiteStatueBonus, { sourceDomain: 'statues' }),
                        percentContributor(`${prefix}.whiteArcade`, 'Arcade: White Essence', whiteArcadeBonus, { sourceDomain: 'arcade' }),
                        percentContributor(`${prefix}.whiteVault`, 'Upgrade Vault: White Essence', whiteVaultBonus, { sourceDomain: 'upgradeVault' }),
                    ];
                    stampInfo = { label: 'White Essence Stamp', value: whiteStampBonus };
                    break;
                case SummonEssenceColor.Green:
                    alchemyInfo = { label: 'Alchemy Bubble: Green Essence', value: alchemy.getAllCharacterBubbleBonusForKey("A7AllCharz", players as Player[]) };
                    colorContributors = [
                        percentContributor(`${prefix}.earlyStamp`, 'Early Essence Stamp', earlyStampBonus, { sourceDomain: 'stamps' }),
                        percentContributor(`${prefix}.vault87`, 'Upgrade Vault: Essence Gain', vaultEssenceBonus, { sourceDomain: 'upgradeVault' }),
                    ];
                    break;
                case SummonEssenceColor.Yellow:
                    alchemyInfo = { label: 'Alchemy Bubble: Yellow Essence', value: alchemy.getBubbleBonusForKey("Y7") };
                    colorContributors = [
                        percentContributor(`${prefix}.earlyStamp`, 'Early Essence Stamp', earlyStampBonus, { sourceDomain: 'stamps' }),
                        percentContributor(`${prefix}.vault87`, 'Upgrade Vault: Essence Gain', vaultEssenceBonus, { sourceDomain: 'upgradeVault' }),
                    ];
                    break;
                case SummonEssenceColor.Blue:
                    colorContributors = [
                        percentContributor(`${prefix}.earlyStamp`, 'Early Essence Stamp', earlyStampBonus, { sourceDomain: 'stamps' }),
                        percentContributor(`${prefix}.vault87`, 'Upgrade Vault: Essence Gain', vaultEssenceBonus, { sourceDomain: 'upgradeVault' }),
                    ];
                    break;
                case SummonEssenceColor.Purple:
                    alchemyInfo = { label: 'Alchemy Bubble: Purple Essence', value: alchemy.getAllCharacterBubbleBonusForKey("M8AllCharz", players as Player[]) };
                    colorContributors = [
                        percentContributor(`${prefix}.lateStamp`, 'Late Essence Stamp', lateStampBonus, { sourceDomain: 'stamps' }),
                        percentContributor(`${prefix}.vault87`, 'Upgrade Vault: Essence Gain', vaultEssenceBonus, { sourceDomain: 'upgradeVault' }),
                    ];
                    break;
                case SummonEssenceColor.Red:
                    alchemyInfo = { label: 'Alchemy Bubble: Red Essence', value: alchemy.getAllCharacterBubbleBonusForKey("W9AllCharz", players as Player[]) };
                    colorContributors = [
                        percentContributor(`${prefix}.lateStamp`, 'Late Essence Stamp', lateStampBonus, { sourceDomain: 'stamps' }),
                        percentContributor(`${prefix}.vault87`, 'Upgrade Vault: Essence Gain', vaultEssenceBonus, { sourceDomain: 'upgradeVault' }),
                    ];
                    break;
                case SummonEssenceColor.Cyan:
                    colorContributors = [
                        percentContributor(`${prefix}.lateStamp`, 'Late Essence Stamp', lateStampBonus, { sourceDomain: 'stamps' }),
                        percentContributor(`${prefix}.vault87`, 'Upgrade Vault: Essence Gain', vaultEssenceBonus, { sourceDomain: 'upgradeVault' }),
                    ];
                    break;
            }
            essence.updateGeneration(this, this.allEssenceMultiplierBreakdown, alchemyInfo, colorContributors, stampInfo);
        }
    }
}

export const summoningCoreStep = defineStep({
    id: "summoning.core",
    owner: "summoning",
    requires: [
        "sneaking.parsed",
        "sailing.parsed",
        "taskboard.parsed",
        "achievements.parsed",
        "emperor.core",
        "equipmentSets.parsed",
        "gems.parsed",
    ],
    run: (summoning, deps) => {
        summoning.updateWinnerBonusBoost({
            sneaking: deps.get("sneaking.parsed"),
            sailing: deps.get("sailing.parsed"),
            taskboard: deps.get("taskboard.parsed"),
            achievements: deps.get("achievements.parsed"),
            emperor: deps.get("emperor.core"),
            equipmentSets: deps.get("equipmentSets.parsed"),
            gemStore: deps.get("gems.parsed"),
        });
        return summoning;
    },
});

export const summoningUpgradesStep = defineStep({
    id: "summoning.upgrades",
    owner: "summoning",
    requires: [
        "summoning.core",
        "players.final",
        "tesseract.parsed",
        "menagerie.prepared",
        "spelunking.parsed",
        "jellyOperator.core",
        "sushi.core",
        "hole.core",
        "eventShop.parsed",
        "gems.parsed",
        "sneaking.parsed",
        "rift.parsed",
        "alchemy.tomeBubbles",
        "cooking.core",
        "worship.totalizer",
        "slab.core",
        "lab.network",
        "achievements.parsed",
        "votes.core",
        "statues.core",
        "arcade.bonuses",
        "upgradeVault.parsed",
        "stamps.settled",
        "oreMunchers.parsed",
    ],
    run: (summoning, deps) => {
        summoning.updateUpgradesAndEssences({
            players: deps.get("players.final"),
            tesseract: deps.get("tesseract.parsed"),
            menagerie: deps.get("menagerie.prepared"),
            spelunking: deps.get("spelunking.parsed"),
            jellyOperator: deps.get("jellyOperator.core"),
            sushi: deps.get("sushi.core"),
            hole: deps.get("hole.core"),
            eventShop: deps.get("eventShop.parsed"),
            gems: deps.get("gems.parsed"),
            sneaking: deps.get("sneaking.parsed"),
            rift: deps.get("rift.parsed"),
            alchemy: deps.get("alchemy.tomeBubbles"),
            cooking: deps.get("cooking.core"),
            worship: deps.get("worship.totalizer"),
            slab: deps.get("slab.core"),
            lab: deps.get("lab.network"),
            achievements: deps.get("achievements.parsed"),
            votes: deps.get("votes.core"),
            statues: deps.get("statues.core"),
            arcade: deps.get("arcade.bonuses"),
            upgradeVault: deps.get("upgradeVault.parsed"),
            stamps: deps.get("stamps.settled"),
            oreMunchers: deps.get("oreMunchers.parsed"),
        });
        return summoning;
    },
});
