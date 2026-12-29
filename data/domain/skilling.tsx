import { Card } from "./cards";
import { Companion, getCompanionActiveBonus } from "./companions";
import { Domain, RawData } from "./base/domain";
import { defineStep } from "./base/pipeline";
import { Dungeons, PassiveType } from "./dungeons";
import { Family } from "./family";
import { Item } from "./items";
import { Player } from "./player";
import { SkillsIndex } from "./SkillsIndex";
import { Prayer } from "./world-3/prayers";
import { ShrineConstants, Shrine } from "./world-3/construction/shrines";
import { SaltLick } from "./world-3/construction/saltLick";
import { PlayerStatues, StatueConst } from "./world-1/statues";
import { ClassIndex, getRightHandOfActionBonus, Talent } from "./talents";
import { ImageData } from "./imageData";
import { Divinity } from "./world-5/divinity";
import { Achievement } from "./achievements";
import { Rift, SkillMastery } from "./world-4/rift";
import { Breeding } from "./world-4/breeding";
import { Worship, TotalizerBonus } from "./world-3/worship";
import { Votes } from "./world-2/votes";
import { Summoning } from "./world-6/summoning";
import { Guild } from './guild';
import { Cooking } from "./world-4/cooking";
import { EquipmentBonus } from "./equipment-effects";
import { Alchemy } from "./world-2/alchemy/alchemy";
import { Quests } from "./quests";
import { Sailing } from "./world-5/sailing/sailing";
import { Tome } from "./world-4/tome";
import { Gaming } from "./world-5/gaming";
import { Friends } from "./friends";
import { Hole } from "./world-5/hole/hole";
import { Hoops } from "./world-1/hoops";
import { IslandExpeditions } from "./world-2/islandExpedition";
import { Poppy } from "./world-2/poppy";
import { getStampBonusForKey, Stamp } from "./world-1/stamps";
import { EquipmentSets } from "./misc/equipmentSets";
import { AtomCollider } from "./world-3/construction/atomCollider";
import { Storage } from "./storage";
import { Lab } from "./world-4/lab";
import { GoldenFood } from "./golden-food";
import { Bribe } from "./world-1/bribes";
import { getStatCards } from "./player-stats";
import type { SkillStatsDNSkill } from "./player-stats";
import { lavaLog } from "../utility";
import type { Sneaking } from "./world-6/sneaking";
import { Arcade, type ArcadeBonusesOutput } from "./world-2/arcade";
import { Orion } from "./world-1/orion";
import type { OreMunchers } from "./world-1/oreMunchers";
import type { ResourceFund } from "./resourceFund";
import type { DailyGifts } from "./dailyGifts";
import type { EventShop } from "./eventShop";
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    percentContributor,
    sumContributors,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from "./base/statBreakdown";

export type SkillingSkill = SkillStatsDNSkill | SkillsIndex.Worship;

const sumLeft = (items: readonly BreakdownContributor[]): number => sumContributors(items, "left");
const sumRight = (items: readonly BreakdownContributor[]): number => sumContributors(items, "right");

const createEmptySkillingBreakdown = (id: string, name: string, format: StatBreakdown["format"] = "number", suffix?: string, baseValue = 0): StatBreakdown =>
    createStatBreakdown({
        id,
        name,
        format,
        suffix,
        pools: baseValue !== 0 ? [{ id: "base", label: "Base", kind: "base", contributors: [baseContributor(`${id}.base`, "Base", baseValue)] }] : [],
    });

const getStarSignEfficiency = (player: Player, bonusText: string): number =>
    player.starSigns.reduce((total, sign) => total + sign.getBonus(bonusText), 0);



export interface AllEfficienciesInputs {
    readonly players: readonly Player[];
    readonly family: Readonly<Family>;
    readonly alchemy: Readonly<Alchemy>;
    readonly sailing: Readonly<Sailing>;
    readonly quests: Readonly<Quests>;
    readonly cooking: Readonly<Cooking>;
    readonly tome: Readonly<Tome>;
    readonly gaming: Readonly<Gaming>;
    readonly cards: readonly Card[];
    readonly friends: Readonly<Friends>;
    readonly rift: Readonly<Rift>;
    readonly hole: Readonly<Hole>;
    readonly hoops: Readonly<Hoops>;
    readonly islandExpeditions: Readonly<IslandExpeditions>;
    readonly companions: readonly Companion[];
    readonly summoning: Readonly<Summoning>;
    readonly guild: Readonly<Guild>;
    readonly prayers: readonly Prayer[];
}

export interface SkillEfficienciesInputs {
    readonly players: readonly Player[];
    readonly stamps: readonly (readonly Stamp[])[];
    readonly breeding: Readonly<Breeding>;
    readonly divinity: Readonly<Divinity>;
    readonly alchemy: Readonly<Alchemy>;
    readonly hole: Readonly<Hole>;
    readonly rift: Readonly<Rift>;
    readonly votes: Readonly<Votes>;
    readonly equipmentSets: Readonly<EquipmentSets>;
    readonly goldenFood: Readonly<GoldenFood>;
    readonly collider: Readonly<AtomCollider>;
    readonly storage: Readonly<Storage>;
    readonly statues: readonly PlayerStatues[];
    readonly achievements: readonly Achievement[];
    readonly bribes: readonly Bribe[];
    readonly lab: Readonly<Lab>;
    readonly sneaking: Readonly<Sneaking>;
    readonly poppy: Readonly<Poppy>;
    readonly arcade: Readonly<ArcadeBonusesOutput>;
    readonly oreMunchers: Readonly<OreMunchers>;
    readonly resourceFund: Readonly<ResourceFund>;
    readonly dailyGifts: Readonly<DailyGifts>;
    readonly eventShop: Readonly<EventShop>;
}

export interface AllSkillExperienceBonusesInputs {
    readonly players: readonly Player[];
    readonly cards: readonly Card[];
    readonly arcade: Readonly<Arcade>;
    readonly lab: Readonly<Lab>;
    readonly achievements: readonly Achievement[];
    readonly companions: readonly Companion[];
    readonly orion: Readonly<Orion>;
    readonly hole: Readonly<Hole>;
    readonly equipmentSets: Readonly<EquipmentSets>;
    readonly friends: Readonly<Friends>;
}

export interface MiningExperienceInputs {
    readonly players: readonly Player[];
    readonly stamps: readonly (readonly Stamp[])[];
    readonly cards: readonly Card[];
    readonly alchemy: Readonly<Alchemy>;
    readonly arcade: Readonly<ArcadeBonusesOutput>;
    readonly achievements: readonly Achievement[];
    readonly rift: Readonly<Rift>;
    readonly votes: Readonly<Votes>;
    readonly shrines: readonly Shrine[];
    readonly statues: readonly PlayerStatues[];
    readonly prayers: readonly Prayer[];
    readonly saltLick: Readonly<SaltLick>;
    readonly dungeons: Readonly<Dungeons>;
    readonly divinity: Readonly<Divinity>;
    readonly breeding: Readonly<Breeding>;
    readonly worship: Readonly<Worship>;
    readonly guild: Readonly<Guild>;
    readonly summoning: Readonly<Summoning>;
    readonly goldenFood: Readonly<GoldenFood>;
    readonly oreMunchers: Readonly<OreMunchers>;
    readonly resourceFund: Readonly<ResourceFund>;
    readonly dailyGifts: Readonly<DailyGifts>;
}

export class Skilling extends Domain {
    private allEfficiencies = new Map<number, number>();
    private allEfficienciesBreakdowns = new Map<number, StatBreakdown>();
    private skillEfficiencies = new Map<number, Record<SkillingSkill, number>>();
    private skillEfficiencyBreakdowns = new Map<number, Record<SkillingSkill, StatBreakdown>>();
    private allBaseSkillEfficiencies = new Map<number, number>();
    private allBaseSkillEfficiencyBreakdowns = new Map<number, StatBreakdown>();
    private preparedSkillExperienceBonuses = new Map<number, number>();
    private miningExperienceMultipliers = new Map<number, number>();
    private miningExperienceBreakdowns = new Map<number, StatBreakdown>();

    private allSkillExperienceMultiplier = 1;

    private resetEfficiencies(charCount: number): void {
        this.allEfficiencies.clear();
        this.allEfficienciesBreakdowns.clear();
        this.skillEfficiencies.clear();
        this.skillEfficiencyBreakdowns.clear();
        this.allBaseSkillEfficiencies.clear();
        this.allBaseSkillEfficiencyBreakdowns.clear();
        this.preparedSkillExperienceBonuses.clear();
        this.miningExperienceMultipliers.clear();
        this.miningExperienceBreakdowns.clear();

        for (let playerID = 0; playerID < charCount; playerID++) {
            this.allEfficiencies.set(playerID, 1);
            this.allEfficienciesBreakdowns.set(playerID, createEmptySkillingBreakdown(`player.${playerID}.allEfficiencies`, "All Skill Efficiency", "multiplier", "x", 1));
            this.allBaseSkillEfficiencies.set(playerID, 0);
            this.allBaseSkillEfficiencyBreakdowns.set(playerID, createEmptySkillingBreakdown(`player.${playerID}.allBaseSkillEfficiency`, "All Base Skill Efficiency"));
            this.preparedSkillExperienceBonuses.set(playerID, 0);
            this.miningExperienceMultipliers.set(playerID, 1);
            this.miningExperienceBreakdowns.set(playerID, createEmptySkillingBreakdown(`player.${playerID}.miningExperienceMultiplier`, "Mining EXP Multiplier", "multiplier", "x", 1));
            this.skillEfficiencies.set(playerID, {
                [SkillsIndex.Mining]: 0,
                [SkillsIndex.Chopping]: 0,
                [SkillsIndex.Fishing]: 0,
                [SkillsIndex.Catching]: 0,
                [SkillsIndex.Worship]: 0,
            });
            this.skillEfficiencyBreakdowns.set(playerID, {
                [SkillsIndex.Mining]: createEmptySkillingBreakdown(`player.${playerID}.efficiency.mining`, "Mining Efficiency"),
                [SkillsIndex.Chopping]: createEmptySkillingBreakdown(`player.${playerID}.efficiency.chopping`, "Chopping Efficiency"),
                [SkillsIndex.Fishing]: createEmptySkillingBreakdown(`player.${playerID}.efficiency.fishing`, "Fishing Efficiency"),
                [SkillsIndex.Catching]: createEmptySkillingBreakdown(`player.${playerID}.efficiency.catching`, "Catching Efficiency"),
                [SkillsIndex.Worship]: createEmptySkillingBreakdown(`player.${playerID}.efficiency.worship`, "Worship Efficiency"),
            });
        }
    }

    updateAllSkillExperienceMultiplier(
        meritocracyBonus: number,
        legendPointsBonus: number,
        companionBonus: number,
    ): void {
        this.allSkillExperienceMultiplier =
            (1 + meritocracyBonus / 100)
            * (1 + legendPointsBonus / 100)
            * (1 + companionBonus);
    }

    getAllSkillExperienceMultiplier(player?: Player): number {
        const extremeResourcesCardSetBonus = player?.cardInfo?.getBonusForId(13) ?? 0;
        return this.allSkillExperienceMultiplier * (1 + extremeResourcesCardSetBonus / 100);
    }

    updateAllSkillExperienceBonuses(inputs: AllSkillExperienceBonusesInputs): void {
        const {
            players,
            cards,
            arcade,
            lab,
            achievements,
            companions,
            orion,
            hole,
            equipmentSets,
            friends,
        } = inputs;

        const springCardBonus = 2 * (cards.find(card => card.id === "springEvent2")?.getLevels() ?? 0);
        const accountBonus = springCardBonus + arcade.bonuses[18].getBonus()
            + 15 * Number(achievements[359].completed)
            + getCompanionActiveBonus(companions, 9)
            + orion.getGlobalBonus(3)
            + hole.getSchematicBonus(49, 10)
            + equipmentSets.getSetBonus("CHIZOAR_SET")
            + friends.getFriendBonus(4);

        let enhancementBonus = 0;
        for (const player of players) {
            const enhancementTalent = player.getTalent(49);
            if (enhancementTalent) {
                // Enhancement Eclipse uses saved allocations without extra talent levels.
                enhancementBonus = Math.max(
                    enhancementBonus,
                    enhancementTalent.getBonusAtLevel(enhancementTalent.pointsSpent),
                );
            }
        }

        const anchorCoordinates = lab.playerCords[lab.bestBuboPlayerID];
        for (const player of players) {
            let greenTubeBonus = 0;
            const playerCoordinates = lab.playerCords[player.playerID];
            if (enhancementBonus >= 200 && playerCoordinates && anchorCoordinates
                && playerCoordinates.x <= anchorCoordinates.x) {
                // The anchor comes from Purple Tube. Green Tube uses the best account bonus for this recipient.
                const accountGreenTubeBonus = Talent.getAccountTalentBonus(players, 536, player.currentTalentInputs);
                greenTubeBonus = accountGreenTubeBonus * Math.min(1, accountGreenTubeBonus);
            }

            let luckyCharmsBonus = 0;
            const talentBonus = player.getTalentBonusAtInputs(35, player.finalTalentInputs);
            if (enhancementBonus >= 250 && talentBonus > 0) {
                // Enhancement Eclipse unlocks this bonus at 250 points and caps it at 150%.
                const luck = player.stats.luck;
                const luckTransform = luck < 1000
                    ? (Math.pow(luck + 1, 0.37) - 1) / 30
                    : ((luck - 1000) / (luck + 2500)) * 0.8 + 0.3963;
                luckyCharmsBonus = Math.min(150, 100 * (luckTransform * (1 + talentBonus / 100) / 1.8));
            }

            this.preparedSkillExperienceBonuses.set(player.playerID, accountBonus + greenTubeBonus + luckyCharmsBonus);
        }
    }

    getSkillEfficiency(playerID: number, skill: SkillingSkill): number {
        return this.skillEfficiencies.get(playerID)![skill];
    }

    getSkillEfficiencyBreakdown(playerID: number, skill: SkillingSkill): StatBreakdown {
        return this.skillEfficiencyBreakdowns.get(playerID)![skill];
    }

    getAllBaseSkillEfficiency(player: Player): number {
        return this.allBaseSkillEfficiencies.get(player.playerID)!;
    }

    getAllBaseSkillEfficiencyBreakdown(player: Player): StatBreakdown {
        return this.allBaseSkillEfficiencyBreakdowns.get(player.playerID)!;
    }

    getMiningExperienceMultiplier(playerID: number): number {
        return this.miningExperienceMultipliers.get(playerID) ?? 1;
    }

    getMiningExperienceBreakdown(playerID: number): StatBreakdown {
        return this.miningExperienceBreakdowns.get(playerID)!;
    }

    updateMiningExperienceMultipliers(inputs: MiningExperienceInputs): void {
        const {
            players,
            stamps,
            cards,
            alchemy,
            arcade,
            achievements,
            rift,
            votes,
            shrines,
            statues,
            prayers,
            saltLick,
            dungeons,
            divinity,
            breeding,
            worship,
            guild,
            summoning,
            goldenFood,
            oreMunchers,
            resourceFund,
            dailyGifts,
        } = inputs;

        const skillMastery = rift.bonuses.find(bonus => bonus.name === "Skill Mastery") as SkillMastery;
        const resourceFundMiningExp = resourceFund.getBonusTotal(0, 6);
        const arcadeMiningExpMulti = arcade.bonuses.find(bonus => bonus.index === 74)?.getBonus() ?? 0;
        const arcadeMiningExpAdd = arcade.bonuses.find(bonus => bonus.index === 3)?.getBonus() ?? 0;
        const oreMuncher0 = oreMunchers.getUpgradeBonus(0, 0);
        const oreMuncher2 = oreMunchers.getUpgradeBonus(2, 0);
        const oreMuncher4 = oreMunchers.getUpgradeBonus(4, 0);
        const dailyGiftsMiningExp = dailyGifts.getBonusTotal(0, 1);
        const achieve27Bonus = achievements[27]?.completed ? 5 : 0;
        const riftMiningExpBonus = skillMastery.getSkillBonus(SkillsIndex.Mining, 0);
        const votingMiningBonus = votes.getCurrentBonus(7);
        const saltLickBonus = saltLick.getBonus(3);
        const dungeonBonus = (dungeons.passives.get(PassiveType.Flurbo) ?? [])[2]?.getBonus() ?? 0;

        // The last Maestro/Voidwalker in character order supplies Left Hand of Learning.
        let maestro: Player | undefined;
        for (const player of players) {
            if (player.classId >= ClassIndex.Maestro && player.classId <= ClassIndex.Infinilyte) {
                maestro = player;
            }
        }
        const leftHandTalent = maestro?.getTalent(42);
        const leftHandBonus = leftHandTalent ? leftHandTalent.getBonusAtLevel(leftHandTalent.pointsSpent) : 0;
        const enhancedLeftHand = players.some(player => player.getTalentBonus(49) >= 25);
        const maestroMiningLevel = maestro?.skills.get(SkillsIndex.Mining)?.level ?? 0;

        const MULTI_GROUP = { id: "multipliers", label: "Multipliers" } as const;
        const ADDITIVE_GROUP = { id: "additive", label: "Additive EXP Pool" } as const;

        for (const player of players) {
            const miningLevel = player.skills.get(SkillsIndex.Mining)?.level ?? 0;
            const fishingLevel = player.skills.get(SkillsIndex.Fishing)?.level ?? 0;
            const cardLevel = (cardId: string) => player.cardInfo?.cards.find(card => card.id === cardId)?.getLevels() ?? 0;
            const statCards = getStatCards(player);

            const allSkillExpMulti = this.getAllSkillExperienceMultiplier(player);
            const gearMiningExpMulti = player.gear.getBonus(EquipmentBonus.MiningExpMulti);
            const cardOre2 = 1 + 0.8 * cardLevel("Ore2");
            const cardOre5 = 1 + 1.5 * cardLevel("Ore5");
            const cardOre8 = 1 + 2.5 * cardLevel("Ore8");
            const cardOre10 = 1 + 3 * cardLevel("Ore10");
            const cardOre12 = 1 + 5 * cardLevel("Ore12");

            const talent104 = player.getTalentBonus(104);
            const stampMinExp = getStampBonusForKey(stamps, "MinExp", player);
            const cardBonus25 = Card.GetTotalBonusForId(statCards, 25);
            const minFishBubble = alchemy.getBubbleBonusForKey("MinFishEXP", player) * (miningLevel < fishingLevel ? 2 : 1);
            const talent75 = player.getTalentBonus(75);
            const gearMiningExpGain = player.gear.getBonus(EquipmentBonus.MiningXpGain);

            const allSkillXP = this.getAllSkillXP(
                player,
                players as Player[],
                shrines as Shrine[],
                statues[player.playerID],
                prayers as Prayer[],
                saltLickBonus,
                dungeonBonus,
                divinity as Divinity,
                cards as Card[],
                achievements as Achievement[],
                skillMastery,
                breeding as Breeding,
                worship as Worship,
                guild as Guild,
                summoning as Summoning,
                goldenFood as GoldenFood,
            );
            let leftHandMiningBonus = 0;
            if (maestro) {
                if (maestro.playerID === player.playerID) {
                    leftHandMiningBonus = enhancedLeftHand ? 2 * leftHandBonus : 0;
                } else if (miningLevel < maestroMiningLevel) {
                    leftHandMiningBonus = leftHandBonus;
                }
            }

            const additivePercent = talent104
                + stampMinExp
                + cardBonus25
                + minFishBubble
                + talent75
                + arcadeMiningExpAdd
                + achieve27Bonus
                + gearMiningExpGain
                + riftMiningExpBonus
                + votingMiningBonus
                + allSkillXP
                + leftHandMiningBonus;

            const rawMultiplier = allSkillExpMulti
                * (1 + gearMiningExpMulti / 100)
                * (1 + resourceFundMiningExp / 100)
                * cardOre2
                * cardOre5
                * cardOre8
                * cardOre10
                * cardOre12
                * (1 + arcadeMiningExpMulti / 100)
                * (1 + oreMuncher0 / 100)
                * (1 + oreMuncher2 / 100)
                * (1 + oreMuncher4 / 100)
                * (1 + dailyGiftsMiningExp / 100)
                * (1 + additivePercent / 100);

            const finalMultiplier = Math.max(0.1, rawMultiplier);
            this.miningExperienceMultipliers.set(player.playerID, finalMultiplier);

            const breakdown = createStatBreakdown({
                id: `player.${player.playerID}.miningExperienceMultiplier`,
                name: "Mining EXP Multiplier",
                format: "multiplier",
                suffix: "x",
                pools: [
                    {
                        id: "miningExp.base",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("miningExp.baseOne", "Base", 1)],
                    },
                    {
                        id: "miningExp.multiplicative",
                        label: "Multiplicative Sources",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("miningExp.allSkillExpMulti", "All Skill EXP Multiplier", allSkillExpMulti, { sourceDomain: "playerStats" }),
                            multiplierContributor("miningExp.gearMulti", "Equipment — Mining EXP Multi", 1 + gearMiningExpMulti / 100, { sourceDomain: "equipment" }),
                            multiplierContributor("miningExp.resourceFund", "Resource Fund — Mining EXP Gain", 1 + resourceFundMiningExp / 100, { sourceDomain: "resourceFund" }),
                            multiplierContributor("miningExp.cardOre2", "Card — Flintil Ore", cardOre2, { sourceDomain: "cards" }),
                            multiplierContributor("miningExp.cardOre5", "Card — Faberge Ore", cardOre5, { sourceDomain: "cards" }),
                            multiplierContributor("miningExp.cardOre8", "Card — Evermere Ore", cardOre8, { sourceDomain: "cards" }),
                            multiplierContributor("miningExp.cardOre10", "Card — Bauble Ore", cardOre10, { sourceDomain: "cards" }),
                            multiplierContributor("miningExp.cardOre12", "Card — Topazium Ore", cardOre12, { sourceDomain: "cards" }),
                            multiplierContributor("miningExp.arcade74", "Arcade — Mining EXP Multi", 1 + arcadeMiningExpMulti / 100, { sourceDomain: "arcade" }),
                            multiplierContributor("miningExp.oreMunch0", "Ore Muncher 1 — Sparkie Bites", 1 + oreMuncher0 / 100, { sourceDomain: "oreMunchers" }),
                            multiplierContributor("miningExp.oreMunch2", "Ore Muncher 3 — Faberge Eggwhites", 1 + oreMuncher2 / 100, { sourceDomain: "oreMunchers" }),
                            multiplierContributor("miningExp.oreMunch4", "Ore Muncher 5 — Molt Nuggets", 1 + oreMuncher4 / 100, { sourceDomain: "oreMunchers" }),
                            multiplierContributor("miningExp.dailyGifts", "Daily Gifts — Mining EXP Gain", 1 + dailyGiftsMiningExp / 100, { sourceDomain: "dailyGifts" }),
                        ],
                    },
                    {
                        id: "miningExp.additivePool",
                        label: "Additive Mining & All Skill EXP",
                        displayGroup: ADDITIVE_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("miningExp.talent104", "Talent — Tempestuous Emotions", talent104, { sourceDomain: "talents" }),
                            percentContributor("miningExp.stamp", "Stamps — Mining EXP", stampMinExp, { sourceDomain: "stamps" }),
                            percentContributor("miningExp.cards", "Cards — Mining EXP", cardBonus25, { sourceDomain: "cards" }),
                            percentContributor("miningExp.bubble", "Alchemy Bubble — Mining & Fishing EXP", minFishBubble, { sourceDomain: "alchemy" }),
                            percentContributor("miningExp.talent75", "Talent — Happy Dude", talent75, { sourceDomain: "talents" }),
                            percentContributor("miningExp.arcade3", "Arcade — Mining EXP", arcadeMiningExpAdd, { sourceDomain: "arcade" }),
                            percentContributor("miningExp.achieve27", "Achievement — Minecart Maniac", achieve27Bonus, { sourceDomain: "achievements" }),
                            percentContributor("miningExp.gearGain", "Equipment — Mining EXP Gain", gearMiningExpGain, { sourceDomain: "equipment" }),
                            percentContributor("miningExp.rift", "Rift — Skill Mastery Mining", riftMiningExpBonus, { sourceDomain: "rift" }),
                            percentContributor("miningExp.votes", "Weekly Ballot — Mining EXP", votingMiningBonus, { sourceDomain: "votes" }),
                            percentContributor("miningExp.allSkillXP", "All Skill EXP Bonuses", allSkillXP, { sourceDomain: "playerStats" }),
                            percentContributor("miningExp.leftHand", "Talent — Left Hand of Learning", leftHandMiningBonus, { sourceDomain: "talents" }),
                        ],
                    },
                ],
            });
            this.miningExperienceBreakdowns.set(player.playerID, {
                ...breakdown,
                value: finalMultiplier,
            });
        }
    }

    updateSkillEfficiencies(inputs: SkillEfficienciesInputs): void {
        const {
            players,
            stamps,
            breeding,
            divinity,
            alchemy,
            hole,
            rift,
            votes,
            equipmentSets,
            goldenFood,
            collider: atomCollider,
            storage,
            statues,
            achievements,
            bribes,
            lab,
            sneaking,
            poppy,
            arcade,
            oreMunchers,
            resourceFund,
            dailyGifts,
            eventShop,
        } = inputs;
        const skillMastery = rift.bonuses.find(bonus => bonus.name === "Skill Mastery") as SkillMastery;
        const arcadeMiningEfficiency = arcade.bonuses.find(bonus => bonus.index === 75)?.getBonus() ?? 0;
        const resourceFundMiningBase = resourceFund.getBonusTotal(0, 0);
        const resourceFundMiningPercent = resourceFund.getBonusTotal(0, 1);
        const resourceFundMiningMulti = resourceFund.getBonusTotal(0, 2);
        const oreMuncherMining1 = oreMunchers.getUpgradeBonus(1, 0);
        const oreMuncherMining3 = oreMunchers.getUpgradeBonus(3, 0);
        const oreMuncherMining5 = oreMunchers.getUpgradeBonus(5, 0);
        const oreMuncherMining6 = oreMunchers.getUpgradeBonus(6, 0);
        const dailyGiftsMiningEfficiency = dailyGifts.getBonusTotal(0, 0);
        const eventShopMiningMulti = Math.max(1, 1 + Number(eventShop.isBonusOwned(68)));

        const atomEfficiency = atomCollider.atoms.find(atom => atom.index === 1)!.getBonus();
        const fishingRooBonus = poppy.getGlobalBonus(0);
        const fishingBribe = bribes.find(bribe => bribe.bribeIndex === 29)!.getBonus();

        const BASE_GROUP = { id: "base", label: "Base Efficiency" } as const;
        const MULTI_GROUP = { id: "multipliers", label: "Multipliers" } as const;

        for (const player of players) {
            // Toilet Paper Postage applies character-specific efficiency stamp bonuses.
            const efficiencyStampMultiplier = Math.max(player.getTalentBonus(625), 1);
            const postOfficeBox = player.postOffice.find(box => box.index === 20)!;
            const allBaseBreakdown = createStatBreakdown({
                id: `player.${player.playerID}.allBaseSkillEfficiency`,
                name: "All Base Skill Efficiency",
                format: "number",
                pools: [
                    {
                        id: "allBaseSkillEfficiency",
                        label: "Base Efficiency",
                        kind: "base",
                        contributors: [
                            flatContributor("allBaseEff.shiny22", "Breeding Shiny Pet — Base Skill Efficiency", breeding.shinyBonuses.find(bonus => bonus.data.index === 22)!.getBonus(), { sourceDomain: "breeding" }),
                            flatContributor("allBaseEff.stamps", "Stamps — Base All Efficiency", getStampBonusForKey(stamps, "BaseAllEff", player) * efficiencyStampMultiplier, { sourceDomain: "stamps" }),
                            flatContributor("allBaseEff.divinity", "Divinity — God Blessing Base Efficiency", divinity.gods.find(god => god.index === 2)!.getBlessingBonus(player), { sourceDomain: "divinity" }),
                            compositeContributor(
                                "allBaseEff.poChipTalentJewel",
                                "Post Office, Chip, Talent & Jewel",
                                "addFlat",
                                [
                                    flatContributor("allBaseEff.postOffice", "Post Office — Base Skill Efficiency", postOfficeBox.bonuses[1].getBonus(postOfficeBox.level, 1), { sourceDomain: "postOffice" }),
                                    flatContributor("allBaseEff.chip", "Lab Chip — Base Skill Efficiency", player.getChipBonus("eff"), { sourceDomain: "lab" }),
                                    flatContributor("allBaseEff.talent636", "Star Talent — Base Skill Efficiency", player.getTalentBonus(636), { sourceDomain: "talents" }),
                                    flatContributor("allBaseEff.jewel12", "Lab Jewel — Base Skill Efficiency", lab.jewels[12].getBonus(), { sourceDomain: "lab" }),
                                ],
                                sumRight,
                                { transparent: true },
                            ),
                        ],
                    },
                ],
            });
            this.allBaseSkillEfficiencyBreakdowns.set(player.playerID, allBaseBreakdown);
            const allBaseSkillEfficiency = allBaseBreakdown.value;
            this.allBaseSkillEfficiencies.set(player.playerID, allBaseSkillEfficiency);

            const miningLevel = player.skills.get(SkillsIndex.Mining)!.level;
            const choppingLevel = player.skills.get(SkillsIndex.Chopping)!.level;
            const fishingLevel = player.skills.get(SkillsIndex.Fishing)!.level;
            const catchingLevel = player.skills.get(SkillsIndex.Catching)!.level;
            const miningPower = player.stats.getSkillStatsDN(SkillsIndex.Mining);
            const choppingPower = player.stats.getSkillStatsDN(SkillsIndex.Chopping);
            const fishingPower = player.stats.getSkillStatsDN(SkillsIndex.Fishing);
            const catchingPower = player.stats.getSkillStatsDN(SkillsIndex.Catching);
            const strength = player.stats.strength;
            const agility = player.stats.agility;
            const wisdom = player.stats.wisdom;
            const miningTalent142 = player.getTalentBonus(142);
            const miningTalent101 = player.getTalentBonus(101);
            const rightHandMining = getRightHandOfActionBonus(players, player, SkillsIndex.Mining);
            const rightHandChopping = getRightHandOfActionBonus(players, player, SkillsIndex.Chopping);
            const rightHandFishing = getRightHandOfActionBonus(players, player, SkillsIndex.Fishing);
            const rightHandCatching = getRightHandOfActionBonus(players, player, SkillsIndex.Catching);
            const allEfficiencies = this.getAllEfficiencies(player);
            const statCards = getStatCards(player);
            const cardBonus = (index: number) => Card.GetTotalBonusForId(statCards, index);
            const cardLevel = (cardId: string) => player.cardInfo?.cards.find(card => card.id === cardId)?.getLevels() ?? 0;
            const achievement = (index: number) => achievements.find(value => value.index === index)!;
            const copperSet = equipmentSets.getSetBonus("COPPER_SET", true);
            const platinumSet = equipmentSets.getSetBonus("PLATINUM_SET", true);
            const starSignMining = getStarSignEfficiency(player, "Mining Efficiency");
            const starSignChopping = getStarSignEfficiency(player, "Chop Efficiency");
            const starSignFishing = getStarSignEfficiency(player, "Fishing Efficiency");
            const starSignCatching = getStarSignEfficiency(player, "Catch Efficiency");
            const baseMiningStamp = getStampBonusForKey(stamps, "BaseMinEff", player) * efficiencyStampMultiplier;
            const baseChoppingStamp = getStampBonusForKey(stamps, "BaseChopEff", player) * efficiencyStampMultiplier;
            const baseFishingStamp = getStampBonusForKey(stamps, "BaseFishEff", player) * efficiencyStampMultiplier;
            const baseCatchingStamp = getStampBonusForKey(stamps, "BaseCatchEff", player) * efficiencyStampMultiplier;
            const miningVial = alchemy.getVialBonusForKey("MinEff");
            const choppingVial = alchemy.getVialBonusForKey("ChopEff");
            const fishingVial = alchemy.getVialBonusForKey("FishEff");
            const catchingVial = alchemy.getVialBonusForKey("CatchEff");
            const miningBubble = alchemy.getBubbleBonusForKey("MinEff", player);
            const choppingBubble = alchemy.getBubbleBonusForKey("ChopEff", player);
            const miningMonument = hole.getMonumentBonus("Bravery", 0);
            const choppingMonument = hole.getMonumentBonus("Wisdom", 0);
            const catchingMonument = hole.getMonumentBonus("Justice", 0);
            const miningExtraEfficiency = 1;
            // Material bonuses count only the active character's inventory, chest, and refinery.
            const miningAtomLog = lavaLog(storage.amountInStorage("Copper", player.playerID));
            const choppingLog = lavaLog(storage.amountInStorage("Leaf1", player.playerID));
            const catchingLog = lavaLog(storage.amountInStorage("OakTree", player.playerID));
            const miningGoldFood = goldenFood.getSkillEfficiencyMultiplier(player, sneaking, "MiningEff");
            const fishingGoldFood = goldenFood.getSkillEfficiencyMultiplier(player, sneaking, "FishingEff");
            const miningSkillEffPct = player.getPostOfficeBonus("MinEffPct");
            const choppingSkillEffPct = player.getPostOfficeBonus("ChopEffPct");
            const fishingSkillEffPct = player.getPostOfficeBonus("FishEffPct");
            const catchingSkillEffPct = player.getPostOfficeBonus("CatchEffPct");
            const miningRiftBonus = skillMastery.getSkillBonus(SkillsIndex.Mining, 1);
            const choppingRiftBonus = skillMastery.getSkillBonus(SkillsIndex.Chopping, 1);
            const fishingRiftBonus = skillMastery.getSkillBonus(SkillsIndex.Fishing, 1);
            const catchingRiftBonus = skillMastery.getSkillBonus(SkillsIndex.Catching, 1);

            const miningCorePools: ContributionPool[] = [
                {
                    id: "mining.baseCore",
                    label: "Base Mining Efficiency",
                    displayGroup: BASE_GROUP,
                    kind: "base",
                    reductionOrder: "right",
                    contributors: [
                        baseContributor("mining.powerBase", "Mining Power Curve", Math.pow(miningPower, 1.3), { sourceDomain: "playerStats" }),
                        flatContributor("mining.strBase", "STR Scaling", Math.pow(strength + 1, 0.6) * (1 + miningTalent142 / 100), { sourceDomain: "playerStats" }),
                        compositeContributor("mining.baseStampsAndAll", "Base Stamps & All Efficiency", "addFlat", [
                            flatContributor("mining.baseStamp", "Stamps — Base Mining Efficiency", baseMiningStamp, { sourceDomain: "stamps" }),
                            flatContributor("mining.allBaseEff", "All Base Skill Efficiency", allBaseSkillEfficiency, { sourceDomain: "playerStats" }),
                            flatContributor("mining.resourceFundBase", "Resource Fund — Base Mining Efficiency", resourceFundMiningBase, { sourceDomain: "resourceFund" }),
                        ], sumLeft, { transparent: true }),
                    ],
                },
                {
                    id: "mining.levelMulti",
                    label: "Skill Level",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("mining.level", "Mining Level", 1 + miningLevel / 200, { sourceDomain: "playerStats", note: `Lv ${miningLevel}` }),
                        multiplierContributor("mining.eventShop68", "Event Shop — Sharp Pickaxe", eventShopMiningMulti, { sourceDomain: "eventShop" }),
                    ],
                },
                {
                    id: "mining.poRightHand",
                    label: "Post Office & Maestro",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("mining.postOffice", "Post Office — Mining Efficiency", miningSkillEffPct, { sourceDomain: "postOffice" }),
                        percentContributor("mining.rightHand", "Talent — Right Hand of Action", rightHandMining, { sourceDomain: "talents" }),
                    ],
                },
                {
                    id: "mining.strAndFoodMulti",
                    label: "STR & Golden Food",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("mining.strMulti", "STR Efficiency Multiplier", 1 + Math.pow(strength / 100, 0.35) * (1 + miningTalent142 / 100), { sourceDomain: "playerStats" }),
                        multiplierContributor("mining.goldenFood", "Golden Food — Mining Efficiency", miningGoldFood, { sourceDomain: "goldenFood" }),
                    ],
                },
                {
                    id: "mining.gearRiftVotesSet",
                    label: "Talent, Gear, Rift & Ballot",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("mining.talent85", "Talent — Mining Efficiency", player.getTalentBonus(85), { sourceDomain: "talents" }),
                        percentContributor("mining.gear", "Equipment — Mining Efficiency", player.gear.getBonus(EquipmentBonus.MiningEfficiency), { sourceDomain: "equipment" }),
                        percentContributor("mining.rift", "Rift — Skill Mastery Mining", miningRiftBonus, { sourceDomain: "rift" }),
                        percentContributor("mining.votes", "Weekly Ballot — Mining Efficiency", votes.getCurrentBonus(7), { sourceDomain: "votes" }),
                        percentContributor("mining.copperSet", "Equipment Set — Copper Set", copperSet, { sourceDomain: "equipmentSets" }),
                        percentContributor("mining.resourceFundPct", "Resource Fund — Mining Efficiency", resourceFundMiningPercent, { sourceDomain: "resourceFund" }),
                    ],
                },
                {
                    id: "mining.cardsSignsVialMonument",
                    label: "Cards, Signs, Vial & Monument",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("mining.cards", "Cards — Mining Efficiency", cardBonus(24), { sourceDomain: "cards" }),
                        percentContributor("mining.starSigns", "Star Signs — Mining Efficiency", starSignMining, { sourceDomain: "starSigns" }),
                        percentContributor("mining.vial", "Alchemy Vial — Mining Efficiency", miningVial, { sourceDomain: "alchemy" }),
                        percentContributor("mining.monument", "Hole — Bravery Monument", miningMonument, { sourceDomain: "hole" }),
                    ],
                },
                {
                    id: "mining.powerExtraBubbleTalentAll",
                    label: "Power, Alchemy & All Efficiency",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("mining.powerMulti", "Mining Power Multiplier", 1 + miningPower / 100, { sourceDomain: "playerStats" }),
                        multiplierContributor("mining.resourceFundMulti", "Resource Fund — Mining Efficiency Multi", 1 + resourceFundMiningMulti / 100, { sourceDomain: "resourceFund" }),
                        multiplierContributor("mining.cardOre1", "Card — Sparkie", 1 + 0.25 * cardLevel("Ore1"), { sourceDomain: "cards" }),
                        multiplierContributor("mining.gearEffMulti", "Equipment — Mining Efficiency Multi", 1 + player.gear.getBonus(EquipmentBonus.MiningEffMulti) / 100, { sourceDomain: "equipment" }),
                        multiplierContributor("mining.gearExtraEff", "Equipment — Extra Mining Efficiency", 1 + player.gear.getBonus(EquipmentBonus.ExtraMiningEff) / 100, { sourceDomain: "equipment" }),
                        multiplierContributor("mining.cardOre3", "Card — Lunarite", 1 + 0.5 * cardLevel("Ore3"), { sourceDomain: "cards" }),
                        multiplierContributor("mining.arcade75", "Arcade — Mining Efficiency", 1 + arcadeMiningEfficiency / 100, { sourceDomain: "arcade" }),
                        multiplierContributor("mining.cardOre6", "Card — Vampirium", 1 + 0.75 * cardLevel("Ore6"), { sourceDomain: "cards" }),
                        multiplierContributor("mining.cardOre7", "Card — Aurorite", 1 + cardLevel("Ore7"), { sourceDomain: "cards" }),
                        multiplierContributor("mining.cardOre11", "Card — Celestial Ore", 1 + 1.5 * cardLevel("Ore11"), { sourceDomain: "cards" }),
                        multiplierContributor("mining.cardOre13", "Card — Void Ore", 1 + 2 * cardLevel("Ore13"), { sourceDomain: "cards" }),
                        multiplierContributor("mining.oreMuncher1", "Ore Muncher 2 — Mining Efficiency", 1 + oreMuncherMining1 / 100, { sourceDomain: "oreMunchers" }),
                        multiplierContributor("mining.oreMuncher3", "Ore Muncher 4 — Mining Efficiency", 1 + oreMuncherMining3 / 100, { sourceDomain: "oreMunchers" }),
                        multiplierContributor("mining.dailyGifts", "Daily Gifts — Mining Efficiency", 1 + dailyGiftsMiningEfficiency / 100, { sourceDomain: "dailyGifts" }),
                        multiplierContributor("mining.oreMuncher5", "Ore Muncher 6 — Mining Efficiency", 1 + oreMuncherMining5 / 100, { sourceDomain: "oreMunchers" }),
                        multiplierContributor("mining.oreMuncher6", "Ore Muncher 7 — Mining Efficiency", 1 + oreMuncherMining6 / 100, { sourceDomain: "oreMunchers" }),
                        multiplierContributor("mining.extra", "Extra Efficiency", miningExtraEfficiency, { sourceDomain: "account" }),
                        multiplierContributor("mining.bubble", "Alchemy Bubble — Hearty Diggy", 1 + miningBubble / 100, { sourceDomain: "alchemy" }),
                        multiplierContributor("mining.talent101", "Talent — Copper Collector", 1 + (miningTalent101 * (atomEfficiency + miningAtomLog)) / 100, { sourceDomain: "talents" }),
                        multiplierContributor("mining.allEfficiencies", "All Skill Efficiency", allEfficiencies, { sourceDomain: "playerStats" }),
                    ],
                },
            ];
            const miningBreakdown = createStatBreakdown({
                id: `player.${player.playerID}.efficiency.mining`,
                name: "Mining Efficiency",
                format: "number",
                pools: [
                    { id: "mining.scaled", label: "Scaled Mining Efficiency", kind: "base", subPools: miningCorePools, contributors: [] },
                    {
                        id: "mining.outerBase",
                        label: "Base Efficiency",
                        displayGroup: BASE_GROUP,
                        kind: "addFlat",
                        contributors: [flatContributor("mining.outerFlat12", "Base Mining Efficiency", 12, { maxed: true })],
                    },
                ],
            });

            const choppingCorePools: ContributionPool[] = [
                {
                    id: "chopping.baseCore",
                    label: "Base Chopping Efficiency",
                    displayGroup: BASE_GROUP,
                    kind: "base",
                    reductionOrder: "right",
                    contributors: [
                        baseContributor("chopping.powerBase", "Chopping Power Curve", Math.pow(choppingPower, 1.3), { sourceDomain: "playerStats" }),
                        flatContributor("chopping.wisBase", "WIS Scaling", Math.pow((wisdom + 2) * (1 + player.getTalentBonus(462) / 100) * (1 + player.getTalentBonus(532) / 100), 0.6), { sourceDomain: "playerStats" }),
                        compositeContributor("chopping.baseStampsAndAll", "Base Stamps & All Efficiency", "addFlat", [
                            flatContributor("chopping.baseStamp", "Stamps — Base Chopping Efficiency", baseChoppingStamp, { sourceDomain: "stamps" }),
                            flatContributor("chopping.allBaseEff", "All Base Skill Efficiency", allBaseSkillEfficiency, { sourceDomain: "playerStats" }),
                        ], sumLeft, { transparent: true }),
                    ],
                },
                {
                    id: "chopping.levelMulti",
                    label: "Skill Level",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("chopping.level", "Chopping Level", 1 + choppingLevel / 200, { sourceDomain: "playerStats", note: `Lv ${choppingLevel}` }),
                    ],
                },
                {
                    id: "chopping.poRightHandSign",
                    label: "Post Office, Maestro & Star Signs",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("chopping.postOffice", "Post Office — Chopping Efficiency", choppingSkillEffPct, { sourceDomain: "postOffice" }),
                        percentContributor("chopping.rightHand", "Talent — Right Hand of Action", rightHandChopping, { sourceDomain: "talents" }),
                        percentContributor("chopping.starSigns", "Star Signs — Chopping Efficiency", starSignChopping, { sourceDomain: "starSigns" }),
                    ],
                },
                {
                    id: "chopping.bubbleMonument",
                    label: "Alchemy & Monument",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("chopping.bubble", "Alchemy Bubble — Hocus Choppus", choppingBubble, { sourceDomain: "alchemy" }),
                        percentContributor("chopping.monument", "Hole — Wisdom Monument", choppingMonument, { sourceDomain: "hole" }),
                    ],
                },
                {
                    id: "chopping.wisMulti",
                    label: "WIS Multiplier",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("chopping.wisMulti", "WIS Efficiency Multiplier", 1 + Math.pow((wisdom * (1 + player.getTalentBonus(462) / 100)) / 100, 0.35) * (1 + player.getTalentBonus(532) / 100), { sourceDomain: "playerStats" }),
                    ],
                },
                {
                    id: "chopping.gearRiftVotesSet",
                    label: "Talent, Gear, Rift & Ballot",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("chopping.talent445", "Talent — Chopping Efficiency", player.getTalentBonus(445), { sourceDomain: "talents" }),
                        percentContributor("chopping.gear", "Equipment — Chopping Efficiency", player.gear.getBonus(EquipmentBonus.ChopEfficiency), { sourceDomain: "equipment" }),
                        percentContributor("chopping.rift", "Rift — Skill Mastery Chopping", choppingRiftBonus, { sourceDomain: "rift" }),
                        percentContributor("chopping.votes", "Weekly Ballot — Chopping Efficiency", votes.getCurrentBonus(9), { sourceDomain: "votes" }),
                        percentContributor("chopping.copperSet", "Equipment Set — Copper Set", copperSet, { sourceDomain: "equipmentSets" }),
                    ],
                },
                {
                    id: "chopping.cardsVialAch",
                    label: "Cards, Vial & Achievement",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("chopping.cards", "Cards — Chopping Efficiency", cardBonus(27), { sourceDomain: "cards" }),
                        percentContributor("chopping.vial", "Alchemy Vial — Chopping Efficiency", choppingVial, { sourceDomain: "alchemy" }),
                        percentContributor("chopping.achievement352", `Achievement — ${achievement(352).data.name}`, 10 * (achievement(352).completed ? 1 : 0), { sourceDomain: "achievements" }),
                    ],
                },
                {
                    id: "chopping.powerTalentAll",
                    label: "Power, Talent & All Efficiency",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("chopping.powerMulti", "Chopping Power Multiplier", 1 + choppingPower / 100, { sourceDomain: "playerStats" }),
                        multiplierContributor("chopping.talent461", "Talent — Leaf Thief", 1 + (player.getTalentBonus(461) * choppingLog) / 100, { sourceDomain: "talents" }),
                        multiplierContributor("chopping.allEfficiencies", "All Skill Efficiency", allEfficiencies, { sourceDomain: "playerStats" }),
                    ],
                },
            ];
            const choppingBreakdown = createStatBreakdown({
                id: `player.${player.playerID}.efficiency.chopping`,
                name: "Chopping Efficiency",
                format: "number",
                pools: [
                    { id: "chopping.scaled", label: "Scaled Chopping Efficiency", kind: "base", subPools: choppingCorePools, contributors: [] },
                    {
                        id: "chopping.outerBase",
                        label: "Base Efficiency",
                        displayGroup: BASE_GROUP,
                        kind: "addFlat",
                        contributors: [flatContributor("chopping.outerFlat8", "Base Chopping Efficiency", 8, { maxed: true })],
                    },
                ],
            });

            const fishingBreakdown = createStatBreakdown({
                id: `player.${player.playerID}.efficiency.fishing`,
                name: "Fishing Efficiency",
                format: "number",
                pools: [
                    {
                        id: "fishing.baseCore",
                        label: "Base Fishing Efficiency",
                        displayGroup: BASE_GROUP,
                        kind: "base",
                        reductionOrder: "right",
                        contributors: [
                            baseContributor("fishing.powerBase", "Fishing Power Curve", Math.pow(fishingPower, 1.3), { sourceDomain: "playerStats" }),
                            flatContributor("fishing.strBase", "STR Scaling", Math.pow(strength, 0.6) * (1 + miningTalent142 / 100), { sourceDomain: "playerStats" }),
                            compositeContributor("fishing.baseStampsAndAll", "Base Stamps & All Efficiency", "addFlat", [
                                flatContributor("fishing.baseStamp", "Stamps — Base Fishing Efficiency", baseFishingStamp, { sourceDomain: "stamps" }),
                                flatContributor("fishing.allBaseEff", "All Base Skill Efficiency", allBaseSkillEfficiency, { sourceDomain: "playerStats" }),
                            ], sumLeft, { transparent: true }),
                        ],
                    },
                    {
                        id: "fishing.levelAndStrMulti",
                        label: "Level & STR Multiplier",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("fishing.level", "Fishing Level", 1 + fishingLevel / 200, { sourceDomain: "playerStats", note: `Lv ${fishingLevel}` }),
                            multiplierContributor(
                                "fishing.strAndAccountMulti",
                                "STR, Rift, Ballot, Bribe & Stamp Multiplier",
                                1 + Math.pow(strength / 100, 0.35) *
                                    (1 + (miningTalent142 +
                                        (fishingRiftBonus + (votes.getCurrentBonus(8) + platinumSet)) +
                                        15 * fishingBribe +
                                        getStampBonusForKey(stamps, "FishEffPerLv", player) * efficiencyStampMultiplier * fishingLevel) / 100),
                                { sourceDomain: "playerStats" },
                            ),
                        ],
                    },
                    {
                        id: "fishing.poRightHand",
                        label: "Post Office & Maestro",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("fishing.postOffice", "Post Office — Fishing Efficiency", fishingSkillEffPct, { sourceDomain: "postOffice" }),
                            percentContributor("fishing.rightHand", "Talent — Right Hand of Action", rightHandFishing, { sourceDomain: "talents" }),
                        ],
                    },
                    {
                        id: "fishing.powerAllFood",
                        label: "Power, All Efficiency & Golden Food",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("fishing.powerMulti", "Fishing Power Multiplier", 1 + fishingPower / 100, { sourceDomain: "playerStats" }),
                            multiplierContributor("fishing.allEfficiencies", "All Skill Efficiency", allEfficiencies, { sourceDomain: "playerStats" }),
                            multiplierContributor("fishing.goldenFood", "Golden Food — Fishing Efficiency", fishingGoldFood, { sourceDomain: "goldenFood" }),
                        ],
                    },
                    {
                        id: "fishing.cardsVialGearPoppy",
                        label: "Cards, Vial, Equipment & Poppy",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("fishing.cards", "Cards — Fishing Efficiency", cardBonus(30), { sourceDomain: "cards" }),
                            percentContributor("fishing.vial", "Alchemy Vial — Fishing Efficiency", fishingVial, { sourceDomain: "alchemy" }),
                            compositeContributor("fishing.gearAndPoppy", "Equipment & Poppy", "addPercent", [
                                percentContributor("fishing.gear", "Equipment — Fishing Efficiency", player.gear.getBonus(EquipmentBonus.FishingEfficiency), { sourceDomain: "equipment" }),
                                percentContributor("fishing.poppy", "Poppy Kangaroo — Fishing Efficiency", fishingRooBonus, { sourceDomain: "poppy" }),
                            ], sumLeft, { transparent: true }),
                        ],
                    },
                    {
                        id: "fishing.talentAndSigns",
                        label: "Talent & Star Signs",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("fishing.talent85", "Talent — Fishing Efficiency", 1 + player.getTalentBonus(85) / 100, { sourceDomain: "talents" }),
                            multiplierContributor("fishing.starSigns", "Star Signs — Fishing Efficiency", 1 + starSignFishing / 100, { sourceDomain: "starSigns" }),
                        ],
                    },
                ],
            });

            const catchingBreakdown = createStatBreakdown({
                id: `player.${player.playerID}.efficiency.catching`,
                name: "Catching Efficiency",
                format: "number",
                pools: [
                    {
                        id: "catching.baseCore",
                        label: "Base Catching Efficiency",
                        displayGroup: BASE_GROUP,
                        kind: "base",
                        reductionOrder: "right",
                        contributors: [
                            baseContributor("catching.powerBase", "Catching Power Curve", Math.pow(catchingPower, 1.3), { sourceDomain: "playerStats" }),
                            flatContributor("catching.agiBase", "AGI Scaling", Math.pow(agility * (1 + player.getTalentBonus(296) / 100), 0.6) * (1 + player.getTalentBonus(367) / 100), { sourceDomain: "playerStats" }),
                            compositeContributor("catching.baseStampsAndAll", "Base Stamps & All Efficiency", "addFlat", [
                                flatContributor("catching.baseStamp", "Stamps — Base Catching Efficiency", baseCatchingStamp, { sourceDomain: "stamps" }),
                                flatContributor("catching.allBaseEff", "All Base Skill Efficiency", allBaseSkillEfficiency, { sourceDomain: "playerStats" }),
                            ], sumLeft, { transparent: true }),
                        ],
                    },
                    {
                        id: "catching.levelAndAgiMulti",
                        label: "Level & AGI Multiplier",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("catching.level", "Catching Level", 1 + catchingLevel / 200, { sourceDomain: "playerStats", note: `Lv ${catchingLevel}` }),
                            multiplierContributor("catching.agiMulti", "AGI Efficiency Multiplier", 1 + Math.pow((agility * (1 + player.getTalentBonus(296) / 100)) / 100, 0.35) * (1 + player.getTalentBonus(367) / 100), { sourceDomain: "playerStats" }),
                        ],
                    },
                    {
                        id: "catching.cardsVialGearRiftVotes",
                        label: "Cards, Vial, Rift, Ballot & Gear",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("catching.cards", "Cards — Catching Efficiency", cardBonus(32), { sourceDomain: "cards" }),
                            compositeContributor("catching.vialMonumentRiftVotes", "Vial, Monument, Rift & Ballot", "addPercent", [
                                percentContributor("catching.vial", "Alchemy Vial — Catching Efficiency", catchingVial, { sourceDomain: "alchemy" }),
                                percentContributor("catching.monument", "Hole — Justice Monument", catchingMonument, { sourceDomain: "hole" }),
                                compositeContributor("catching.riftVotesSet", "Rift, Ballot & Set", "addPercent", [
                                    percentContributor("catching.rift", "Rift — Skill Mastery Catching", catchingRiftBonus, { sourceDomain: "rift" }),
                                    compositeContributor("catching.votesSet", "Ballot & Platinum Set", "addPercent", [
                                        percentContributor("catching.votes", "Weekly Ballot — Catching Efficiency", votes.getCurrentBonus(10), { sourceDomain: "votes" }),
                                        percentContributor("catching.platinumSet", "Equipment Set — Platinum Set", platinumSet, { sourceDomain: "equipmentSets" }),
                                    ], sumLeft, { transparent: true }),
                                ], sumLeft, { transparent: true }),
                            ], sumLeft, { transparent: true }),
                            compositeContributor("catching.gearAndAch351", "Equipment & Achievement", "addPercent", [
                                percentContributor("catching.gear", "Equipment — Catching Efficiency", player.gear.getBonus(EquipmentBonus.CatchEfficiency), { sourceDomain: "equipment" }),
                                percentContributor("catching.achievement351", `Achievement — ${achievement(351).data.name}`, 10 * (achievement(351).completed ? 1 : 0), { sourceDomain: "achievements" }),
                            ], sumLeft, { transparent: true }),
                        ],
                    },
                    {
                        id: "catching.poRightHandSign",
                        label: "Post Office, Maestro & Star Signs",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("catching.postOffice", "Post Office — Catching Efficiency", catchingSkillEffPct, { sourceDomain: "postOffice" }),
                            percentContributor("catching.rightHand", "Talent — Right Hand of Action", rightHandCatching, { sourceDomain: "talents" }),
                            percentContributor("catching.starSigns", "Star Signs — Catching Efficiency", starSignCatching, { sourceDomain: "starSigns" }),
                        ],
                    },
                    {
                        id: "catching.talentPowerAll",
                        label: "Talents, Power & All Efficiency",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("catching.talent295", "Talent — Bug Collector", 1 + (player.getTalentBonus(295) * (atomEfficiency + catchingLog)) / 100, { sourceDomain: "talents" }),
                            multiplierContributor("catching.powerAndAch74", "Catching Power & Achievement", 1 + (catchingPower + Math.min(5, 5 * (achievement(74).completed ? 1 : 0))) / 100, { sourceDomain: "playerStats" }),
                            multiplierContributor("catching.allEfficiencies", "All Skill Efficiency", allEfficiencies, { sourceDomain: "playerStats" }),
                            multiplierContributor("catching.talent263", "Talent — Catching Efficiency", 1 + player.getTalentBonus(263) / 100, { sourceDomain: "talents" }),
                        ],
                    },
                ],
            });

            // Skulls label this upgraded stat as Worship Power; resolve it by its Weapon_Power key.
            const worshipSkullWeaponPower = player.gear.tools[5]?.getProperty("Weapon_Power")?.getValue() ?? 0;
            const worshipStatuePower = statues[player.playerID].statues
                .find(statue => statue.index === 16)!.getBonus(player);
            const worshipPower = player.stats.getSkillPower(SkillsIndex.Worship);
            // The skull contributes here and again through shared Worship Power, matching game source.
            const worshipPowerTerm = Math.pow(
                worshipSkullWeaponPower * (1 + alchemy.getBubbleBonusForKey("ToolM", player) / 100)
                + 4 + worshipPower + worshipStatuePower,
                1.3,
            );
            // Count only this character's inventory and shared chest, not other characters or refinery.
            const worshipSoulCount = storage.playerStorage[player.playerID]
                .reduce((total, item) => total + (item.internalName === "Soul1" ? item.count : 0), 0)
                + storage.chest.reduce((total, item) => total + (item.internalName === "Soul1" ? item.count : 0), 0);
            // Skill Mastery returns the source's 10-point coefficient; do not scale it again.
            const worshipMastery = skillMastery.getSkillBonus(SkillsIndex.Worship, 1);
            const worshipLevel = player.skills.get(SkillsIndex.Worship)!.level;
            // Game adds the outer 10 after every multiplicative efficiency bonus.
            const worshipCorePools: ContributionPool[] = [
                {
                    id: "worship.baseCore",
                    label: "Base Worship Efficiency",
                    displayGroup: BASE_GROUP,
                    kind: "base",
                    reductionOrder: "right",
                    contributors: [
                        baseContributor("worship.powerBase", "Worship Power Curve", worshipPowerTerm, { sourceDomain: "playerStats" }),
                        flatContributor("worship.wisBase", "WIS Scaling", Math.pow(wisdom + 1, 0.6) * (1 + player.getTalentBonus(532) / 100), { sourceDomain: "playerStats" }),
                        compositeContributor("worship.baseStampsAndAll", "Base Stamps & All Efficiency", "addFlat", [
                            flatContributor("worship.baseStamp", "Stamps — Worship Efficiency", getStampBonusForKey(stamps, "WorshipEff", player) * efficiencyStampMultiplier, { sourceDomain: "stamps" }),
                            flatContributor("worship.allBaseEff", "All Base Skill Efficiency", allBaseSkillEfficiency, { sourceDomain: "playerStats" }),
                        ], sumLeft, { transparent: true }),
                    ],
                },
                {
                    id: "worship.levelMulti",
                    label: "Skill Level",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("worship.level", "Worship Level", 1 + worshipLevel / 200, { sourceDomain: "playerStats", note: `Lv ${worshipLevel}` }),
                    ],
                },
                {
                    id: "worship.talentPoRightHandSign",
                    label: "Talent, Post Office, Maestro & Star Signs",
                    displayGroup: MULTI_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("worship.talentMastery", "Talent & Skill Mastery Worship", player.getTalentBonus(445) * worshipMastery, { sourceDomain: "talents" }),
                        percentContributor("worship.postOffice", "Post Office — Worship Efficiency", player.getPostOfficeBonus("18a"), { sourceDomain: "postOffice" }),
                        percentContributor("worship.rightHand", "Talent — Right Hand of Action", getRightHandOfActionBonus(players, player, SkillsIndex.Worship), { sourceDomain: "talents" }),
                        percentContributor("worship.starSigns", "Star Signs — Worship Efficiency", getStarSignEfficiency(player, "Worship Efficiency"), { sourceDomain: "starSigns" }),
                    ],
                },
                {
                    id: "worship.allAndSoulTalent",
                    label: "All Efficiency & Soul Talent",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("worship.allEfficiencies", "All Skill Efficiency", allEfficiencies, { sourceDomain: "playerStats" }),
                        multiplierContributor("worship.talent476", "Talent — Soul Siphon Efficiency", 1 + player.getTalentBonus(476) * (atomEfficiency + lavaLog(worshipSoulCount)) / 100, { sourceDomain: "talents" }),
                    ],
                },
            ];
            const worshipBreakdown = createStatBreakdown({
                id: `player.${player.playerID}.efficiency.worship`,
                name: "Worship Efficiency",
                format: "number",
                pools: [
                    { id: "worship.scaled", label: "Scaled Worship Efficiency", kind: "base", subPools: worshipCorePools, contributors: [] },
                    {
                        id: "worship.outerBase",
                        label: "Base Efficiency",
                        displayGroup: BASE_GROUP,
                        kind: "addFlat",
                        contributors: [flatContributor("worship.outerFlat10", "Base Worship Efficiency", 10, { maxed: true })],
                    },
                ],
            });

            this.skillEfficiencyBreakdowns.set(player.playerID, {
                [SkillsIndex.Mining]: miningBreakdown,
                [SkillsIndex.Chopping]: choppingBreakdown,
                [SkillsIndex.Fishing]: fishingBreakdown,
                [SkillsIndex.Catching]: catchingBreakdown,
                [SkillsIndex.Worship]: worshipBreakdown,
            });
            this.skillEfficiencies.set(player.playerID, {
                [SkillsIndex.Mining]: miningBreakdown.value,
                [SkillsIndex.Chopping]: choppingBreakdown.value,
                [SkillsIndex.Fishing]: fishingBreakdown.value,
                [SkillsIndex.Catching]: catchingBreakdown.value,
                [SkillsIndex.Worship]: worshipBreakdown.value,
            });
        }
    }

    getRawKeys(): RawData[] {
        return [];
    }

    init(_allItems: Item[], charCount: number): Skilling {
        this.resetEfficiencies(charCount);
        return this;
    }

    parse(data: Map<string, any>): void {
        this.resetEfficiencies(data.get("charCount") as number);
    }

    getAllEfficiencies(player: Player): number {
        return this.allEfficiencies.get(player.playerID)!;
    }

    getAllEfficienciesBreakdown(player: Player): StatBreakdown {
        return this.allEfficienciesBreakdowns.get(player.playerID)!;
    }

    updateAllEfficiencies(inputs: AllEfficienciesInputs): void {
        const {
            players,
            family,
            alchemy,
            sailing,
            quests,
            cooking,
            tome,
            gaming,
            cards,
            friends,
            rift,
            hole,
            hoops,
            islandExpeditions,
            companions,
            summoning,
            guild,
            prayers,
        } = inputs;
        const skillMastery = rift.bonuses.find(bonus => bonus.name === "Skill Mastery") as SkillMastery;

        const vialSkillEfficiency = alchemy.getVialBonusForKey("6SkillEff");
        const artifactBonus = sailing.artifacts[15].getBonus();
        const totalQuestsComplete = quests.getTotalQuestsComplete();
        const mealSkillEfficiency = cooking.getMealBonusForKey("Seff");
        const paletteBonus = gaming.getPaletteBonus(10);
        const crystalCardLevel = cards.find(card => card.id === "Crystal4")!.getLevels();
        const friendBonus = friends.getFriendBonus(2);
        const riftBonus = skillMastery.getTotalBonusByIndex(4);
        const holeBonus = hole.getSchematicBonus(49, 15);
        // Hoops owns option 422, while Shimmer owns the complete lantern-multiplied option 180 term.
        const hoopsBonus = hoops.getBonus(3);
        const shimmerBonus = islandExpeditions.getShimmerBonus(6);
        const companionBonus = getCompanionActiveBonus(companions, 5);
        const summoningBonus = summoning.getSummoningWinnerBonusFromIndex(14);
        const guildBonus = guild.guildBonuses.find(bonus => bonus.index === 6)!.getBonus();
        const prayer1 = prayers.find(prayer => prayer.index === 1)!;
        const prayer17 = prayers.find(prayer => prayer.index === 17)!;

        const MULTI_GROUP = { id: "multipliers", label: "Multipliers" } as const;

        for (const player of players) {
            // Quest completion contributes 0.1% each, capped by this character's Talent 617 bonus.
            const questCap = player.getTalentBonus(617);
            const questBonus = Math.min(0.1 * totalQuestsComplete, questCap);
            const prayerBonus = player.activePrayers.includes(1) ? prayer1.getBonus() : 0;
            const prayerCurse = player.activePrayers.includes(17) ? prayer17.getCurse() : 0;
            const buffPenalty = player.activeBuffs.find(talent => talent.skillIndex === 40)?.getBonus(false, true) ?? 0;
            const penaltyFactor = Math.max(1 - (buffPenalty + prayerCurse) / 100, 0.01);

            const breakdown = createStatBreakdown({
                id: `player.${player.playerID}.allEfficiencies`,
                name: "All Skill Efficiency",
                format: "multiplier",
                suffix: "x",
                pools: [
                    {
                        id: "allEff.base",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("allEff.base1", "Base", 1)],
                    },
                    {
                        id: "allEff.factorA",
                        label: "Family, Equipment, Vial, Artifact & Quests",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("allEff.family", "Family — Hunter", family.getClassBonus(ClassIndex.Hunter)?.getBonus(player) ?? 0, { sourceDomain: "family" }),
                            compositeContributor("allEff.gearVialArtQuest", "Equipment, Vial, Artifact & Quests", "addPercent", [
                                percentContributor("allEff.gear", "Equipment — Skill Efficiency", player.gear.getBonus(EquipmentBonus.SkillEfficiency), { sourceDomain: "equipment" }),
                                percentContributor("allEff.vial", "Alchemy Vial — Skill Efficiency", vialSkillEfficiency, { sourceDomain: "alchemy" }),
                                compositeContributor("allEff.artQuest", "Artifact & Quests", "addPercent", [
                                    percentContributor("allEff.artifact", "Sailing Artifact — Skill Efficiency", artifactBonus, { sourceDomain: "sailing" }),
                                    percentContributor("allEff.quests", "Star Talent — Quest Efficiency", questBonus, { sourceDomain: "talents", cap: questCap }),
                                ], sumLeft, { transparent: true }),
                            ], sumLeft, { transparent: true }),
                        ],
                    },
                    {
                        id: "allEff.factorB",
                        label: "Account Skill Efficiency",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("allEff.meal", "Cooking Meal — Skill Efficiency", mealSkillEfficiency, { sourceDomain: "cooking" }),
                            percentContributor("allEff.talent646", "Star Talent — Skill Efficiency", player.getTalentBonus(646), { sourceDomain: "talents" }),
                            compositeContributor("allEff.tomePalette", "Tome & Gaming Palette", "addPercent", [
                                percentContributor("allEff.tome", "Tome — Skill Efficiency", tome.getTomeBonus(1, player), { sourceDomain: "tome" }),
                                percentContributor("allEff.palette", "Gaming Palette — Skill Efficiency", paletteBonus, { sourceDomain: "gaming" }),
                            ], sumLeft, { transparent: true }),
                            compositeContributor("allEff.chipCardFriends", "Chip, Card & Friends", "addPercent", [
                                percentContributor("allEff.chip", "Lab Chip — Total Skill Efficiency", player.getChipBonus("toteff"), { sourceDomain: "lab" }),
                                compositeContributor("allEff.cardFriends", "Card & Friends", "addPercent", [
                                    percentContributor("allEff.crystalCard", "Card — Crystal Capybara", 3 * crystalCardLevel, { sourceDomain: "cards" }),
                                    percentContributor("allEff.friends", "Friends — Skill Efficiency", friendBonus, { sourceDomain: "friends" }),
                                ], sumLeft, { transparent: true }),
                            ], sumLeft, { transparent: true }),
                            compositeContributor("allEff.riftHoleHoopsShimmer", "Rift, Hole, Hoops & Shimmer", "addPercent", [
                                percentContributor("allEff.rift", "Rift — Skill Mastery", riftBonus, { sourceDomain: "rift" }),
                                compositeContributor("allEff.holeHoops", "Hole & Hoops", "addPercent", [
                                    percentContributor("allEff.hole", "Hole Schematic — Skill Efficiency", holeBonus, { sourceDomain: "hole" }),
                                    percentContributor("allEff.hoops", "Hoops — Skill Efficiency", hoopsBonus, { sourceDomain: "account" }),
                                ], sumLeft, { transparent: true }),
                                percentContributor("allEff.shimmer", "Shimmer Island — Skill Efficiency", shimmerBonus, { sourceDomain: "shimmer" }),
                            ], sumLeft, { transparent: true }),
                        ],
                    },
                    {
                        id: "allEff.factorC",
                        label: "Cards & Companions",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("allEff.cards", "Cards — Equipped Skill Efficiency", Card.GetTotalBonusForId(player.cardInfo!.equippedCards, 84), { sourceDomain: "cards" }),
                            percentContributor("allEff.companion", "Companion — Skill Efficiency", companionBonus, { sourceDomain: "companions" }),
                        ],
                    },
                    {
                        id: "allEff.factorD",
                        label: "Summoning",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("allEff.summoning", "Summoning — Skill Efficiency", summoningBonus, { sourceDomain: "summoning" }),
                        ],
                    },
                    {
                        id: "allEff.factorE",
                        label: "Guild, Card Set & Prayer",
                        displayGroup: MULTI_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        reductionOrder: "right",
                        contributors: [
                            percentContributor("allEff.guild", "Guild — Skill Efficiency", guildBonus, { sourceDomain: "guild" }),
                            percentContributor("allEff.cardSet", "Card Set — Skill Efficiency", player.cardInfo!.getBonusForId(2), { sourceDomain: "cards" }),
                            percentContributor("allEff.prayer1", `Prayer — ${prayer1.data.name}`, prayerBonus, { sourceDomain: "prayers" }),
                        ],
                    },
                    {
                        id: "allEff.penalties",
                        label: "Penalties",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("allEff.penalty", "Maestro Transfusion & Prayer Curse", penaltyFactor, { sourceDomain: "prayers" }),
                        ],
                    },
                ],
            });

            this.allEfficienciesBreakdowns.set(player.playerID, breakdown);
            this.allEfficiencies.set(player.playerID, breakdown.value);
        }
    }
    static getXPReq = (skill: SkillsIndex, level: number) => {
        switch (skill) {
            case SkillsIndex.Smithing:
                return (15 + Math.pow(level, 2) + 13 * level) * Math.pow(1.225 - Math.min(0.114, (0.135 * level) / (level + 50)), level) - 26;
            case SkillsIndex.Construction:
                if (level < 71) {
                    return ((10 + Math.pow(level, 2.81) + 4 * level) * Math.pow(1.117 - (0.135 * level) / (level + 5), level) - 6) * (1 + Math.pow(level, 1.72) / 300);
                }
                return (((10 + Math.pow(level, 2.81) + 4 * level) * Math.pow(1.003, level) - 6) / 2.35) * (1 + Math.pow(level, 1.72) / 300);
            case SkillsIndex.Worship:
                return (15 + Math.pow(level, 1.3) + 6 * level) * Math.pow(1.17 - Math.min(0.07, (0.135 * level) / (level + 50)), level) - 26;
            case SkillsIndex.Sneaking:
                return (15 + Math.pow(level, 2) + 13 * level) * Math.pow(1.245 - Math.min(0.114, (0.135 * level) / (level + 50)), level) - 10;
            default:
                return (15 + Math.pow(level, 2) + 15 * level) * Math.pow(1.225 - Math.min(0.18, (0.135 * level) / (level + 50)), level) - 30;
        }
    }

    /** Estimates how many whole levels a character gains in a skill from `xpGain` starting at `(level, currentXp)`. */
    static estimateSkillLevelUps = (skill: SkillsIndex, level: number, currentXp: number, xpGain: number, maxLevels: number = 500): number => {
        if (!Number.isFinite(xpGain) || xpGain <= 0) return 0;
        let remaining = Math.max(0, currentXp) + xpGain;
        let lv = Math.max(0, Math.floor(level));
        let gained = 0;
        while (gained < maxLevels) {
            const req = Skilling.getXPReq(skill, lv);
            if (!Number.isFinite(req) || req <= 0 || remaining < req) {
                break;
            }
            remaining -= req;
            lv += 1;
            gained += 1;
        }
        return gained;
    }

    getAllSkillXP = (
        player: Player,
        players: Player[],
        shrines: Shrine[],
        playerStatues: PlayerStatues,
        prayers: Prayer[],
        saltLickBonus: number = 0,
        dungeonBonus: number = 0,
        divinity: Divinity,
        cards: Card[],
        achievements: Achievement[],
        skillMastery: SkillMastery,
        breeding: Breeding,
        worship: Worship,
        guild: Guild,
        summoning: Summoning,
        goldenFood: GoldenFood
    ) => {
        const skillingCardBonus = Card.GetTotalBonusForId(player.cardInfo?.equippedCards ?? [], 50);

        const goldenFoodBonus = goldenFood.getSkillExp(player);
        const cardSetBonus = player.cardInfo?.getBonusForId(3) ?? 0;
        const shrineBonus = shrines[ShrineConstants.ExpShrine].getBonus(player.currentMapId);
        const statueBonus = playerStatues.statues[StatueConst.SkillXpIndex].getBonus(player);
        const prayerIncrease = prayers.filter(prayer => [2, 17].includes(prayer.index)).reduce((sum, prayer) => sum += prayer.getBonusForPlayer(player), 0) ?? 0;
        const prayerDecrease = prayers.filter(prayer => [1, 9].includes(prayer.index)).reduce((sum, prayer) => sum += prayer.getCurseForPlayer(player), 0) ?? 0;
        const masteroBuff = player.activeBuffs.find(talent => talent.skillIndex == 40)?.getBonus() ?? 0;
        const equipmentBonus = player.gear.getBonus(EquipmentBonus.SkillExp);
        const starSignBonus = player.starSigns.reduce((sum, sign) => sum += sign.getBonus("Skill EXP gain"), 0);
        const summoningBonus = summoning.summonBonuses?.find(bonus => bonus.data.bonusId == 13)?.getBonus() || 0;
        const guildBonus = guild.guildBonuses.find(bonus => bonus.index == 14)?.getBonus() ?? 0;

        const divinityBonus = divinity.gods[7].getMinorLinkBonus(player);
        const w5crystalCardBonus = cards.find(card => card.id == "w5a4")?.getBonus() ?? 0;
        const achieveBonuses = (10 * (achievements[283].completed ? 1 : 0)) +
            (25 * (achievements[284].completed ? 1 : 0)) +
            (10 * (achievements[294].completed ? 1 : 0))

        const riftBonus = skillMastery.getTotalBonusByIndex(3) + skillMastery.getTotalBonusByIndex(6)
        const shinyBonus = breeding.shinyBonuses.find(bonus => bonus.data.index == 2)?.getBonus() ?? 0;
        const worshipBonus = worship.totalizer.getBonus(TotalizerBonus.SkillExp);

        const myriadBox = player.postOffice.find(box => box.index == 20)
        const poBonus = myriadBox?.bonuses[2].getBonus(myriadBox.level, 2) ?? 0;

        return starSignBonus + guildBonus + (skillingCardBonus + goldenFoodBonus) + (cardSetBonus + w5crystalCardBonus + shrineBonus + statueBonus + (prayerIncrease - prayerDecrease + (equipmentBonus + (masteroBuff + (saltLickBonus + dungeonBonus + poBonus + divinityBonus + achieveBonuses + riftBonus + shinyBonus + worshipBonus + summoningBonus)))))
            + this.preparedSkillExperienceBonuses.get(player.playerID)!;
    }

    static getSkillImageData = (skill: SkillsIndex): ImageData => {
        let imageSrc: string;
        switch (skill) {
            case SkillsIndex.Mining:
                imageSrc = 'ClassIcons42';
                break;
            case SkillsIndex.Smithing:
                imageSrc = 'ClassIcons43';
                break;
            case SkillsIndex.Chopping:
                imageSrc = 'ClassIcons44';
                break;
            case SkillsIndex.Fishing:
                imageSrc = 'ClassIcons45';
                break;
            case SkillsIndex.Alchemy:
                imageSrc = 'ClassIcons46';
                break;
            case SkillsIndex.Catching:
                imageSrc = 'ClassIcons47';
                break;
            case SkillsIndex.Trapping:
                imageSrc = 'ClassIcons48';
                break;
            case SkillsIndex.Construction:
                imageSrc = 'ClassIcons49';
                break;
            case SkillsIndex.Worship:
                imageSrc = 'ClassIcons50';
                break;
            case SkillsIndex.Cooking:
                imageSrc = 'ClassIcons51';
                break;
            case SkillsIndex.Breeding:
                imageSrc = 'ClassIcons52';
                break;
            case SkillsIndex.Intellect:
                imageSrc = 'ClassIcons53';
                break;
            case SkillsIndex.Sailing:
                imageSrc = 'ClassIcons54';
                break;
            case SkillsIndex.Divinity:
                imageSrc = 'ClassIcons55';
                break;
            case SkillsIndex.Gaming:
                imageSrc = 'ClassIcons56';
                break;
            case SkillsIndex.Farming:
                imageSrc = 'ClassIcons57';
                break;
            case SkillsIndex.Sneaking:
                imageSrc = 'ClassIcons58';
                break;
            case SkillsIndex.Summoning:
                imageSrc = 'ClassIcons59';
                break;
            case SkillsIndex.Spelunking:
                imageSrc = 'ClassIcons60';
                break;
            case SkillsIndex.Research:
                imageSrc = 'ClassIcons61';
                break;
            default:
                imageSrc = '';
                break;
        }

        return {
            location: imageSrc,
            height: 36,
            width: 38,
        }
    }
}

declare module "./pipeline/capabilities" {
    interface DomainRegistry {
        skilling: Skilling;
    }

    interface CapabilityMap {
        "skilling.allEfficiencies": Skilling;
        "skilling.skillEfficiencies": Skilling;
        "skilling.allSkillExperienceMultiplier": Skilling;
        "skilling.allSkillExperienceBonuses": Skilling;
        "skilling.miningExperience": Skilling;
    }
}

export const skillingAllEfficienciesStep = defineStep({
    id: "skilling.allEfficiencies",
    owner: "skilling",
    requires: [
        "players.final",
        "family.core",
        "alchemy.tomeBubbles",
        "sailing.artifactSlabBoost",
        "quests.parsed",
        "cooking.core",
        "tome.bonuses",
        "gaming.core",
        "cards.core",
        "friends.core",
        "rift.infiniteStars",
        "hole.core",
        "hoops.parsed",
        "islandExpeditions.core",
        "companions.parsed",
        "summoning.core",
        "guild.parsed",
        "prayers.core",
    ],
    run: (skilling, deps) => {
        skilling.updateAllEfficiencies({
            players: deps.get("players.final"),
            family: deps.get("family.core"),
            alchemy: deps.get("alchemy.tomeBubbles"),
            sailing: deps.get("sailing.artifactSlabBoost"),
            quests: deps.get("quests.parsed"),
            cooking: deps.get("cooking.core"),
            tome: deps.get("tome.bonuses"),
            gaming: deps.get("gaming.core"),
            cards: deps.get("cards.core"),
            friends: deps.get("friends.core"),
            rift: deps.get("rift.infiniteStars"),
            hole: deps.get("hole.core"),
            hoops: deps.get("hoops.parsed"),
            islandExpeditions: deps.get("islandExpeditions.core"),
            companions: deps.get("companions.parsed"),
            summoning: deps.get("summoning.core"),
            guild: deps.get("guild.parsed"),
            prayers: deps.get("prayers.core"),
        });
        return skilling;
    },
});

export const skillingSkillEfficienciesStep = defineStep({
    id: "skilling.skillEfficiencies",
    owner: "skilling",
    requires: [
        "skilling.allEfficiencies",
        "players.skillStatsDN",
        "stamps.settled",
        "breeding.shinies",
        "divinity.blessings",
        "alchemy.tomeBubbles",
        "hole.core",
        "rift.infiniteStars",
        "votes.core",
        "equipmentSets.core",
        "goldenFood.core",
        "collider.core",
        "storage.core",
        "statues.core",
        "achievements.parsed",
        "bribes.parsed",
        "lab.network",
        "sneaking.core",
        "poppy.fishPerCatch",
        "arcade.bonuses",
        "oreMunchers.parsed",
        "resourceFund.parsed",
        "dailyGifts.parsed",
        "eventShop.parsed",
    ],
    run: (skilling, deps) => {
        skilling.updateSkillEfficiencies({
            players: deps.get("players.skillStatsDN"),
            stamps: deps.get("stamps.settled"),
            breeding: deps.get("breeding.shinies"),
            divinity: deps.get("divinity.blessings"),
            alchemy: deps.get("alchemy.tomeBubbles"),
            hole: deps.get("hole.core"),
            rift: deps.get("rift.infiniteStars"),
            votes: deps.get("votes.core"),
            equipmentSets: deps.get("equipmentSets.core"),
            goldenFood: deps.get("goldenFood.core"),
            collider: deps.get("collider.core"),
            storage: deps.get("storage.core"),
            statues: deps.get("statues.core"),
            achievements: deps.get("achievements.parsed"),
            bribes: deps.get("bribes.parsed"),
            lab: deps.get("lab.network"),
            sneaking: deps.get("sneaking.core"),
            poppy: deps.get("poppy.fishPerCatch"),
            arcade: deps.get("arcade.bonuses"),
            oreMunchers: deps.get("oreMunchers.parsed"),
            resourceFund: deps.get("resourceFund.parsed"),
            dailyGifts: deps.get("dailyGifts.parsed"),
            eventShop: deps.get("eventShop.parsed"),
        });
        return skilling;
    },
});

export const skillingAllSkillExperienceMultiplierStep = defineStep({
    id: "skilling.allSkillExperienceMultiplier",
    owner: "skilling",
    requires: ["meritocraty.core", "legendTalents.core", "companions.parsed"],
    run: (skilling, deps) => {
        skilling.updateAllSkillExperienceMultiplier(
            deps.get("meritocraty.core").getCurrentBonus(10),
            deps.get("legendTalents.core").getBonusFromIndex(20),
            getCompanionActiveBonus(deps.get("companions.parsed"), 32),
        );
        return skilling;
    },
});

export const skillingAllSkillExperienceBonusesStep = defineStep({
    id: "skilling.allSkillExperienceBonuses",
    owner: "skilling",
    requires: [
        "skilling.allSkillExperienceMultiplier",
        "players.starSignMeritocracy",
        "cards.core",
        "arcade.rates",
        "lab.network",
        "achievements.parsed",
        "companions.parsed",
        "orion.core",
        "hole.core",
        "equipmentSets.core",
        "friends.core",
    ],
    run: (skilling, deps) => {
        skilling.updateAllSkillExperienceBonuses({
            players: deps.get("players.starSignMeritocracy"),
            cards: deps.get("cards.core"),
            arcade: deps.get("arcade.rates"),
            lab: deps.get("lab.network"),
            achievements: deps.get("achievements.parsed"),
            companions: deps.get("companions.parsed"),
            orion: deps.get("orion.core"),
            hole: deps.get("hole.core"),
            equipmentSets: deps.get("equipmentSets.core"),
            friends: deps.get("friends.core"),
        });
        return skilling;
    },
});

export const skillingMiningExperienceStep = defineStep({
    id: "skilling.miningExperience",
    owner: "skilling",
    requires: [
        "skilling.allSkillExperienceBonuses",
        "players.starSignMeritocracy",
        "stamps.settled",
        "cards.core",
        "alchemy.tomeBubbles",
        "arcade.bonuses",
        "achievements.parsed",
        "rift.infiniteStars",
        "votes.core",
        "shrines.core",
        "statues.core",
        "prayers.core",
        "saltLick.parsed",
        "dungeons.parsed",
        "divinity.blessings",
        "breeding.shinies",
        "worship.totalizer",
        "guild.parsed",
        "summoning.core",
        "goldenFood.core",
        "oreMunchers.parsed",
        "resourceFund.parsed",
        "dailyGifts.parsed",
    ],
    run: (skilling, deps) => {
        skilling.updateMiningExperienceMultipliers({
            players: deps.get("players.starSignMeritocracy"),
            stamps: deps.get("stamps.settled"),
            cards: deps.get("cards.core"),
            alchemy: deps.get("alchemy.tomeBubbles"),
            arcade: deps.get("arcade.bonuses"),
            achievements: deps.get("achievements.parsed"),
            rift: deps.get("rift.infiniteStars"),
            votes: deps.get("votes.core"),
            shrines: deps.get("shrines.core"),
            statues: deps.get("statues.core"),
            prayers: deps.get("prayers.core"),
            saltLick: deps.get("saltLick.parsed"),
            dungeons: deps.get("dungeons.parsed"),
            divinity: deps.get("divinity.blessings"),
            breeding: deps.get("breeding.shinies"),
            worship: deps.get("worship.totalizer"),
            guild: deps.get("guild.parsed"),
            summoning: deps.get("summoning.core"),
            goldenFood: deps.get("goldenFood.core"),
            oreMunchers: deps.get("oreMunchers.parsed"),
            resourceFund: deps.get("resourceFund.parsed"),
            dailyGifts: deps.get("dailyGifts.parsed"),
        });
        return skilling;
    },
});