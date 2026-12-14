import { range } from "../../utility";
import { Alchemy } from "../world-2/alchemy/alchemy";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";

/** Read-only King Doot unlock marker published before Divinity links run. */
export interface DivinityDootOutput {
    readonly dootOwned: boolean;
}

/** Read-only Divinity link state published before Nobisect blessings run. */
export interface DivinityLinksOutput {
    readonly dootOwned: boolean;
    readonly godRank: number;
    readonly gamingGrowthMinorLinkBonus: number;
    getMajorBonus(playerIndex: number, bonusIndex: number): number;
    isPlayerLinkedToGod(playerIndex: number, godIndex: number): boolean;
    getGodLinkedPlayerIds(godIndex: number): readonly number[];
    getGodMinorLinkBonus(godIndex: number, player: Player): number;
    getGodPassiveMax(godIndex: number): number;
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        divinity: Divinity;
    }
    interface CapabilityMap {
        "divinity.doot": DivinityDootOutput;
        "divinity.links": DivinityLinksOutput;
        "divinity.blessings": Divinity;
        "divinity.rates": Divinity;
    }
}
import {
    baseContributor,
    createStatBreakdown,
    evaluateStatBreakdown,
    multiplierContributor,
    multiplyContributors,
    percentContributor,
    sumContributors,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../base/statBreakdown";
import { initDivinityStyleRepo } from "../data/DivinityStyleRepo";
import { GodInfoBase, initGodInfoRepo } from "../data/GodInfoRepo";
import { ImageData } from "../imageData";
import { Item } from "../items";
import { DivinityStyleModel } from "../model/divinityStyleModel";
import { GodInfoModel } from "../model/godInfoModel";
import { Activity, Player } from "../player";
import { getCompanionActiveBonus, getCompanionBonus } from "../companions";
import type { Companion } from "../companions";
import { SkillsIndex } from "../SkillsIndex";
import type { Skilling } from "../skilling";
import { Hole } from "./hole/hole";
import { Sneaking } from "../world-6/sneaking";
import { CoralKid } from "../world-7/coralKid";
import { Sailing } from "./sailing/sailing";
import type { Achievement } from "../achievements";
import { Arcade } from "../world-2/arcade";
import { Sigils } from "../world-2/alchemy/sigils";
import { Bribe } from "../world-1/bribes";
import { PlayerStatues } from "../world-1/statues";
import { getStampBonusForKey } from "../world-1/stamps";
import type { Stamp } from "../world-1/stamps";
import { Cooking } from "../world-4/cooking";
import { Rift, SkillMastery } from "../world-4/rift";
import { TaskBoard } from "../tasks";
import { EquipmentBonus } from "../equipment-effects";
import { EquipmentSets } from "../misc/equipmentSets";
import { Guild } from "../guild";
import { GemStore } from "../gemPurchases";
import { UpgradeVault } from "../upgradeVault";
import { LegendTalents } from "../world-7/legendTalents";
import { SushiStation } from "../world-7/sushi";
import { CoralReef } from "../world-7/coralReef";
import { Votes } from "../world-2/votes";
import { Talent } from "../talents";

export class DivinityGod {
    blessLevel: number = 0;
    blessMaxLevel: number = 100;
    unlocked: boolean = false;
    linkedPlayers: Player[] = [];

    // updated values
    activeBubblePassiveBonus: number = 0;
    jadeUpgradeBlessingBonus: number = 0;
    godRank: number = 0;
    coralKidUpgrade3: number = 0;
    constructor(public index: number, public data: GodInfoModel) { }


    static fromBase = (data: GodInfoBase[]): DivinityGod[] => {
        const godData = data.map(god => god.index == 2
            ? new NobisectGod(god.index, god.data)
            : new DivinityGod(god.index, god.data));
        const godCopy = JSON.parse(JSON.stringify(godData));

        // Fix up the bonus texts based on bonus index, because ... Lava.
        godData.forEach(god => {
            god.data.majorBonus = godCopy[god.data.bonusIndex].data.majorBonus;
            god.data.passiveBonus = godCopy[god.data.bonusIndex].data.passiveBonus;
            god.data.passiveMax = godCopy[god.data.bonusIndex].data.passiveMax;
        })
        return godData;
    }

    getMaxMinorLinkBonusText = () => {
        return this.data.passiveBonus.replace(/{/g, this.data.passiveMax.toString());
    }

    getMinorLinkBonus = (player: Player) => {
        // If not linked to this god, return 0.
        if (!this.linkedPlayers.find(linked => linked.playerID == player.playerID)) {
            return 0;
        }
        return this.getMinorBonusForPlayer(player);
    }

    getMinorBonusForPlayer = (player: Player): number => {
        const divinityLevel = player.skills.get(SkillsIndex.Divinity)?.level ?? 0;
        return Math.max(1, this.activeBubblePassiveBonus)
            * ((1 + this.coralKidUpgrade3 / 100) * divinityLevel / (60 + divinityLevel))
            * this.data.passiveMax;
    }

    getBlessingBonusText = () => {
        return this.data.blessingBonus.replace("{", this.getBlessingBonus().toString());
    }

    getBlessingBonus = (_player?: Player): number => {
        return this.blessLevel *
            this.data.blessingPerLevel *
            (1 + (this.jadeUpgradeBlessingBonus / 100) * this.godRank);
    }

    getImageData = (): ImageData => {
        return {
            location: `DivGod${this.index}`,
            width: 108,
            height: 97
        }
    }
}

export class NobisectGod extends DivinityGod {
    private playerBlessings: number[] = [];

    resetBlessings(charCount: number): void {
        this.playerBlessings = Array(charCount).fill(0);
    }

    updateBlessings(players: readonly Player[], alchemy: Readonly<Alchemy>, skilling: Readonly<Skilling>): void {
        this.resetBlessings(players.length);
        for (const player of players) {
            this.playerBlessings[player.playerID] = this.calculateBlessing(player, alchemy, skilling);
        }
    }

    override getBlessingBonusText = (): string => {
        return "Base skill efficiency bonus varies by character.";
    }

    override getBlessingBonus = (player?: Player): number => {
        return player === undefined ? 0 : this.playerBlessings[player.playerID];
    }

    private calculateBlessing(player: Player, alchemy: Readonly<Alchemy>, skilling: Readonly<Skilling>): number {
        const allEfficiencies = skilling.getAllEfficiencies(player);
        const miningEfficiency = alchemy.getBubbleBonusForKey("MinEff", player);
        const choppingEfficiency = alchemy.getBubbleBonusForKey("ChopEff", player);

        // Nobisect adds base efficiency; independent all-skill efficiency, bubbles and attributes set its scaling input.
        // Source: docs/game-snippets/divinity/Divinity.1.22.js:50-55.
        const efficiencyBase = Math.max(
            1,
            allEfficiencies
            + Math.pow((miningEfficiency + choppingEfficiency) / 100, 2)
            + Math.pow((player.stats.strength + (player.stats.agility + player.stats.wisdom)) / 3, 0.5) / 7,
        );
        // Higher efficiency damps the blessing multiplier, clamped from 0.1 to 1.8.
        // Source: docs/game-snippets/divinity/Divinity.1.22.js:57-65.
        const efficiencyFactor = Math.min(
            1.8,
            Math.max(
                0.1,
                4 * Math.pow(((efficiencyBase + 10000) / Math.max(10 * efficiencyBase + 10, 1)) * 0.01, 2),
            ),
        );
        return this.blessLevel * this.data.blessingPerLevel * efficiencyFactor;
    }
}

export class PlayerDivinityInfo {
    // Saved primary link, independent of account-wide and ES effective links.
    primaryGod: DivinityGod | undefined = undefined;

    // es has a second god, jam it in here.
    esGod: DivinityGod | undefined = undefined;
    dootActive: boolean = false;
    dootOwned: boolean = false;
    pocketDivinityActive: boolean = false;
    player: Player | undefined;
    styleIndex: number = 0;

    constructor(public playerIndex: number, public style: DivinityStyleModel, public gods: DivinityGod[], public active: boolean = false) { }

    get ordinaryGods(): DivinityGod[] {
        if (!this.primaryGod) return [];
        if (this.esGod?.unlocked && this.esGod.index !== this.primaryGod.index) {
            return [this.primaryGod, this.esGod];
        }
        return [this.primaryGod];
    }

    expPerHour: number = 0;
    expPerHourBreakdown: StatBreakdown = createStatBreakdown({
        id: "divinity.expPerHour",
        name: "Divinity EXP Rate",
        format: "ratePerHour",
        suffix: " / hr",
        pools: [],
    });
    expPerHourSummaryBreakdown: StatBreakdown = createStatBreakdown({
        id: "divinity.expPerHour.summary",
        name: "Divinity EXP Rate",
        format: "ratePerHour",
        suffix: " / hr",
        pools: [],
    });
    pointsPerHourBreakdown: StatBreakdown = createStatBreakdown({
        id: "divinity.pointsPerHour",
        name: "Divinity Points Rate",
        format: "ratePerHour",
        suffix: " / hr",
        pools: [],
    });
    pointsPerHourSummaryBreakdown: StatBreakdown = createStatBreakdown({
        id: "divinity.pointsPerHour.summary",
        name: "Divinity Points Rate",
        format: "ratePerHour",
        suffix: " / hr",
        pools: [],
    });

    getDivinityExpPerHour = (): number => this.expPerHour;

    isLinkedToGod = (godIndex: number): boolean => {
        return this.gods.some(god => god.index === godIndex);
    }
}

export class GodOffering {
    constructor(public index: number, public odds: number) { }
}

export interface DivinityRateInputs {
    readonly players: readonly Player[];
    readonly coralKid: Readonly<CoralKid>;
    readonly coralReef: Readonly<CoralReef>;
    readonly gems: Readonly<GemStore>;
    readonly companions: readonly Companion[];
    readonly hole: Readonly<Hole>;
    readonly sneaking: Readonly<Sneaking>;
    readonly sailing: Readonly<Sailing>;
    readonly alchemy: Readonly<Alchemy>;
    readonly legendTalents: Readonly<LegendTalents>;
    readonly sushi: Readonly<SushiStation>;
    readonly skilling: Readonly<Skilling>;
    readonly achievements: readonly Achievement[];
    readonly bribes: readonly Bribe[];
    readonly guild: Readonly<Guild>;
    readonly taskboard: Readonly<TaskBoard>;
    readonly arcade: Readonly<Arcade>;
    readonly cooking: Readonly<Cooking>;
    readonly statues: readonly PlayerStatues[];
    readonly sigils: Readonly<Sigils>;
    readonly rift: Readonly<Rift>;
    readonly equipmentSets: Readonly<EquipmentSets>;
    readonly votes: Readonly<Votes>;
    readonly upgradeVault: Readonly<UpgradeVault>;
    readonly stamps: readonly (readonly Stamp[])[];
}

export class Divinity extends Domain {
    playerInfo: PlayerDivinityInfo[] = [];
    pointsPerHourByPlayerIndex: number[] = [];
    currentDivinity: number = 0;
    atomsBalance: number | null = null;
    gods: DivinityGod[] = DivinityGod.fromBase(initGodInfoRepo());
    offerings: GodOffering[] = [];
    godRank: number = 0;
    gamingGrowthMinorLinkBonus: number = 0;
    w7ChosenDivinityBonusIndex: number = -1;
    w7ChosenDivinityRawOption: number = 0;
    dootOwned: boolean = false;
    gemBonus9Purchased: boolean = false;
    pocketDivinityBonusIds: Set<number> = new Set();
    sharedExpMultiplierBreakdown: StatBreakdown = createStatBreakdown({
        id: "divinity.shared.expMultiplier",
        name: "Shared Divinity EXP Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [],
    });
    sharedPointsMultiplierBreakdown: StatBreakdown = createStatBreakdown({
        id: "divinity.shared.pointsMultiplier",
        name: "Shared Divinity Points Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [],
    });

    getGamingGrowthMinorLinkBonus = (): number => this.gamingGrowthMinorLinkBonus;
    private getBasePointsPerHour(style: number): number {
        switch (style) {
            case 0: return 1;
            case 1: return 2;
            case 2: return 4;
            case 3: return 0;
            case 4: return 2;
            case 5: return 0;
            case 6: return 8;
            case 7: return 15;
            default: return 0;
        }
    }

    private getBaseExpPerHour(style: number): number {
        switch (style) {
            case 0: return 1;
            case 1: return 2;
            case 2: return 1;
            case 3: return 1;
            case 4: return 7;
            case 5: return 3;
            case 6: return 8;
            case 7: return 10;
            default: return 0;
        }
    }

    private getDivinityBlessingRateBonus(godIndex: number, emporiumBonus33: number): number {
        const god = this.gods[godIndex];
        return god.blessLevel * god.data.blessingPerLevel * (1 + emporiumBonus33 * 0.05 * this.godRank);
    }

    private getDivinityPointsMultiplier(sneaking: Sneaking, sailing: Sailing): number {
        const emporiumBonus33 = Number(sneaking.jadeUpgrades.find(upgrade => upgrade.index === 33)!.purchased);
        const divider = 100;
        const multiplier = (1 + this.getDivinityBlessingRateBonus(0, emporiumBonus33) / divider)
            * (1 + this.getDivinityBlessingRateBonus(1, emporiumBonus33) / divider)
            * (1 + sailing.artifacts.find(artifact => artifact.index === 11)!.getBonus() / divider)
            * (1 + this.getDivinityBlessingRateBonus(3, emporiumBonus33) / divider)
            * (1 + this.getDivinityBlessingRateBonus(5, emporiumBonus33) / divider)
            * (1 + sailing.artifacts.find(artifact => artifact.index === 18)!.getBonus() / divider);
        return Math.max(1, multiplier);
    }

    private getMajorBonus6Multiplier(companions: readonly Companion[], hole: Readonly<Hole>): number {
        if (getCompanionActiveBonus(companions, 0) === 1
            || hole.majiks.pocketDivinity.selections.some(selection => selection.active && selection.bonusId === 6)
            || this.w7ChosenDivinityBonusIndex === 6) {
            return 2;
        }

        for (let playerIndex = 0; playerIndex < 12 && playerIndex < this.playerInfo.length; playerIndex++) {
            if (this.playerInfo[playerIndex].primaryGod?.data.bonusIndex === 6) {
                return 2;
            }
        }
        return 1;
    }
    getDivinityPointsPerHour = (playerIndex: number): number => this.pointsPerHourByPlayerIndex[playerIndex] ?? 0;

    getDivinityPointsPerHourBreakdown = (playerIndex: number): StatBreakdown | undefined =>
        this.playerInfo[playerIndex]?.pointsPerHourBreakdown;

    getDivinityExpPerHourBreakdown = (playerIndex: number): StatBreakdown | undefined =>
        this.playerInfo[playerIndex]?.expPerHourBreakdown;

    updateRates(inputs: DivinityRateInputs): void {
        const {
            players,
            coralKid,
            coralReef,
            gems: gemStore,
            companions,
            hole,
            sneaking,
            sailing,
            alchemy,
            legendTalents,
            sushi,
            skilling,
            achievements,
            bribes,
            guild,
            taskboard,
            arcade,
            cooking,
            statues,
            sigils,
            rift,
            equipmentSets,
            votes,
            upgradeVault,
            stamps,
        } = inputs;
        const gemPurchaseCount = gemStore.purchases.find(purchase => purchase.no === 130)!.pucrhased;
        const skillMastery = rift.bonuses.find(bonus => bonus.name === SkillMastery.displayName) as SkillMastery;
        const divinityRiftRank = skillMastery.getSkillRank(SkillsIndex.Divinity);
        const riftMode0 = Number(skillMastery.active && divinityRiftRank > 0);
        const riftMode1 = Number(skillMastery.active && divinityRiftRank > 1);
        const emporiumBonus33 = Number(sneaking.jadeUpgrades.find(upgrade => upgrade.index === 33)!.purchased);
        const pointsMultiSubPools: ContributionPool[] = [
            {
                id: "divinity.ptsMulti.base",
                label: "Base",
                kind: "base",
                contributors: [baseContributor("divinity.ptsMulti.base1", "Base", 1)],
            },
            {
                id: "divinity.ptsMulti.blessingsAndArtifacts",
                label: "God Blessings & Artifacts",
                displayGroup: { id: "multipliers", label: "Multipliers" },
                kind: "multiply",
                contributors: [
                    multiplierContributor("divinity.pts.god0", `Divinity Blessing — ${this.gods[0].data.name}`, 1 + this.getDivinityBlessingRateBonus(0, emporiumBonus33) / 100, { sourceDomain: "divinity" }),
                    multiplierContributor("divinity.pts.god1", `Divinity Blessing — ${this.gods[1].data.name}`, 1 + this.getDivinityBlessingRateBonus(1, emporiumBonus33) / 100, { sourceDomain: "divinity" }),
                    multiplierContributor("divinity.pts.art11", `Sailing Artifact — ${sailing.artifacts.find(a => a.index === 11)!.data.name}`, 1 + sailing.artifacts.find(a => a.index === 11)!.getBonus() / 100, { sourceDomain: "sailing" }),
                    multiplierContributor("divinity.pts.god3", `Divinity Blessing — ${this.gods[3].data.name}`, 1 + this.getDivinityBlessingRateBonus(3, emporiumBonus33) / 100, { sourceDomain: "divinity" }),
                    multiplierContributor("divinity.pts.god5", `Divinity Blessing — ${this.gods[5].data.name}`, 1 + this.getDivinityBlessingRateBonus(5, emporiumBonus33) / 100, { sourceDomain: "divinity" }),
                    multiplierContributor("divinity.pts.art18", `Sailing Artifact — ${sailing.artifacts.find(a => a.index === 18)!.data.name}`, 1 + sailing.artifacts.find(a => a.index === 18)!.getBonus() / 100, { sourceDomain: "sailing" }),
                ],
            },
            { id: "divinity.ptsMulti.floor", label: "Floor", kind: "clamp", min: 1, contributors: [] },
        ];
        const majorBonus6Multiplier = this.getMajorBonus6Multiplier(companions, hole);
        const coralReefUpgradeLevels = coralReef.getTotalUpgradeLevels();
        const votingBonus23 = votes.getCurrentBonus(23);
        const companion16 = companions.find(c => c.id === 16)!;
        const MULTI = { id: "multipliers" } as const;
        const pointsMultiplierFromCoralReef = 1 + coralReefUpgradeLevels * coralKid.getBonusFromIndex(4) / 100;

        const sharedPointsEarlyMultipliers: BreakdownContributor[] = [
            multiplierContributor("divinity.pts.gemShop", "Gem Shop — Divinity Points", 1 + gemPurchaseCount / 4, { sourceDomain: "gemShop" }),
            multiplierContributor("divinity.pts.dootLv2", "Companion — King Doot (Level 2)", 1 + 0.25 * getCompanionBonus(companions, 0, 2), { sourceDomain: "companions" }),
            multiplierContributor("divinity.pts.sushi46", "Sushi Station — Divinity Points", 1 + sushi.getBonusFromIndex(46) / 100, { sourceDomain: "sushi" }),
            multiplierContributor("divinity.pts.coralKid6", "Coral Kid — Divinity Points", 1 + coralKid.getBonusFromIndex(6) / 100, { sourceDomain: "coralKid" }),
        ];
        const sharedPointsLateMultipliers: BreakdownContributor[] = [
            multiplierContributor("divinity.pts.major6", "Purrmep Major Link", majorBonus6Multiplier, { sourceDomain: "divinity" }),
            multiplierContributor("divinity.pts.votes23", "Weekly Ballot — Divinity", 1 + votingBonus23 / 100, { sourceDomain: "votes" }),
            multiplierContributor("divinity.pts.lamp", "Hole Lamp — Divinity Points", 1 + hole.lamp.getBonus(false, 1, 2) / 100, { sourceDomain: "hole" }),
            multiplierContributor("divinity.pts.coralReef", "Coral Kid & Reef Levels — Divinity Points", pointsMultiplierFromCoralReef, { sourceDomain: "coralKid", note: `${coralReefUpgradeLevels} reef levels` }),
        ];
        const sharedExpMultipliers: BreakdownContributor[] = [
            multiplierContributor("divinity.exp.gemShop", "Gem Shop — Divinity EXP", 1 + gemPurchaseCount / 4, { sourceDomain: "gemShop" }),
            multiplierContributor("divinity.exp.legend15", "Legend Talent — Divinity EXP", 1 + legendTalents.getBonusFromIndex(15) / 100, { sourceDomain: "legendTalents" }),
            multiplierContributor("divinity.exp.allSkillExp", "Account — All Skill EXP Multiplier", skilling.getAllSkillExperienceMultiplier(), { sourceDomain: "account" }),
            multiplierContributor("divinity.exp.coralKid0", "Coral Kid — Divinity EXP I", 1 + coralKid.getBonusFromIndex(0) / 100, { sourceDomain: "coralKid" }),
            multiplierContributor("divinity.exp.coralKid8", "Coral Kid — Divinity EXP II", 1 + coralKid.getBonusFromIndex(8) / 100, { sourceDomain: "coralKid" }),
            multiplierContributor("divinity.exp.major6", "Purrmep Major Link", majorBonus6Multiplier, { sourceDomain: "divinity" }),
            multiplierContributor("divinity.exp.companion16", `Companion — ${companion16.name}`, 1 + getCompanionActiveBonus(companions, 16), { sourceDomain: "companions" }),
        ];
        const sharedPointsAdditive: BreakdownContributor[] = [
            percentContributor("divinity.pts.ach298", `Achievement — ${achievements[298].data.name}`, 10 * Number(achievements[298].completed), { sourceDomain: "achievements" }),
            percentContributor("divinity.pts.ach304", `Achievement — ${achievements[304].data.name}`, 10 * Number(achievements[304].completed), { sourceDomain: "achievements" }),
            percentContributor("divinity.pts.rift1", "Rift — Skill Mastery Divinity II", 15 * riftMode1, { sourceDomain: "rift" }),
            percentContributor("divinity.pts.bribe38", "Bribe — Divinity Points", bribes.find(bribe => bribe.bribeIndex === 38)!.getBonus(), { sourceDomain: "bribes" }),
            percentContributor("divinity.pts.vault71", "Upgrade Vault — Divinity Points", upgradeVault.getBonusForId(71), { sourceDomain: "upgradeVault" }),
        ];
        const sharedExpAdditive: BreakdownContributor[] = [
            percentContributor("divinity.exp.godRank", "God Rank", 10 * this.godRank, { sourceDomain: "divinity", note: `Rank ${this.godRank}` }),
            percentContributor("divinity.exp.sigil22", `Alchemy Sigil — ${sigils.sigils[22].data.name}`, sigils.sigils[22].getBonus(), { sourceDomain: "sigils" }),
            percentContributor("divinity.exp.stamps", "Stamps — Divinity EXP", getStampBonusForKey(stamps, "DivineExp"), { sourceDomain: "stamps" }),
            percentContributor("divinity.exp.bubbleM3", "Alchemy Bubble — Active Divinity EXP", alchemy.getBubbleBonusForKey("M3ACTIVE"), { sourceDomain: "alchemy" }),
            percentContributor("divinity.exp.meal", "Cooking Meal — Divinity EXP", cooking.getMealBonusForKey("DivExp"), { sourceDomain: "cooking" }),
            percentContributor("divinity.exp.vial", "Alchemy Vial — Divinity EXP", alchemy.getVialBonusForKey("DivXP"), { sourceDomain: "alchemy" }),
            percentContributor("divinity.exp.merit36", "World 5 Merit — Divinity EXP", 10 * taskboard.merits[36].level, { sourceDomain: "taskBoard" }),
            percentContributor("divinity.exp.rift0", "Rift — Skill Mastery Divinity I", 25 * riftMode0, { sourceDomain: "rift" }),
            percentContributor("divinity.exp.guild14", `Guild — ${guild.guildBonuses[14].name}`, guild.guildBonuses[14].getBonus(), { sourceDomain: "guild" }),
            percentContributor("divinity.exp.arcade37", "Arcade — Divinity EXP", arcade.bonuses[37].getBonus(), { sourceDomain: "arcade" }),
            percentContributor("divinity.exp.votes23", "Weekly Ballot — Divinity", votingBonus23, { sourceDomain: "votes" }),
            percentContributor("divinity.exp.magmaSet", "Equipment Set — Magma Set", equipmentSets.getSetBonus("MAGMA_SET"), { sourceDomain: "equipmentSets" }),
            percentContributor("divinity.exp.vault72", "Upgrade Vault — Divinity EXP", upgradeVault.getBonusForId(72), { sourceDomain: "upgradeVault" }),
        ];
        const blessingsFactor = evaluateStatBreakdown(pointsMultiSubPools);
        const sharedPointsMultiTotal = multiplyContributors(sharedPointsEarlyMultipliers)
            * blessingsFactor
            * multiplyContributors(sharedPointsLateMultipliers);
        const sharedPointsAdditiveTotal = sumContributors(sharedPointsAdditive);
        const sharedExpMultiTotal = multiplyContributors(sharedExpMultipliers);
        const sharedExpAdditiveTotal = sumContributors(sharedExpAdditive);

        this.sharedPointsMultiplierBreakdown = createStatBreakdown({
            id: "divinity.shared.pointsMultiplier",
            name: "Shared Divinity Points Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: [
                {
                    id: "divinity.shared.pts.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("divinity.shared.pts.base1", "Base", 1, { maxed: true })],
                },
                {
                    id: "divinity.shared.pts.earlyMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: sharedPointsEarlyMultipliers,
                },
                {
                    id: "divinity.shared.pts.blessings",
                    label: "Blessings & Artifacts",
                    kind: "multiply",
                    subPools: pointsMultiSubPools,
                    contributors: [],
                },
                {
                    id: "divinity.shared.pts.lateMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: sharedPointsLateMultipliers,
                },
                {
                    id: "divinity.shared.pts.additive",
                    label: "Additive Bonuses",
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: sharedPointsAdditive,
                },
            ],
        });

        this.sharedExpMultiplierBreakdown = createStatBreakdown({
            id: "divinity.shared.expMultiplier",
            name: "Shared Divinity EXP Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: [
                {
                    id: "divinity.shared.exp.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("divinity.shared.exp.base1", "Base", 1, { maxed: true })],
                },
                {
                    id: "divinity.shared.exp.multipliers",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: sharedExpMultipliers,
                },
                {
                    id: "divinity.shared.exp.additive",
                    label: "Additive Bonuses",
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: sharedExpAdditive,
                },
            ],
        });

        this.pointsPerHourByPlayerIndex.length = this.playerInfo.length;
        for (const playerInfo of this.playerInfo) {
            const player = players[playerInfo.playerIndex];
            const maxTalent505 = Talent.getAccountTalentBonus(players, 505, player.finalTalentInputs);
            const maxTalent506 = Talent.getAccountTalentBonus(players, 506, player.finalTalentInputs);
            const style = playerInfo.styleIndex;
            const basePointsPerHour = this.getBasePointsPerHour(style);
            const baseExpPerHour = this.getBaseExpPerHour(style);
            const boxReward22c = player.getPostOfficeBonus("22c");
            const statue23 = statues[player.playerID].statues[23];
            const statueBonus23 = statue23.getBonus(player);

            const latePointsMultipliers: BreakdownContributor[] = [
                multiplierContributor("divinity.pts.talent505", "Talents — Polytheism", 1 + maxTalent505 / 100, { sourceDomain: "talents" }),
                ...sharedPointsLateMultipliers,
            ];

            playerInfo.pointsPerHourBreakdown = createStatBreakdown({
                id: `divinity.player.${player.playerID}.pointsPerHour`,
                name: "Divinity Points Rate",
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: "divinity.pts.base",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("divinity.pts.styleBase", `Style Base (${playerInfo.style.name})`, basePointsPerHour, { sourceDomain: "divinity" })],
                    },
                    {
                        id: "divinity.pts.earlyMulti",
                        label: "Multipliers",
                        displayGroup: MULTI,
                        kind: "multiply",
                        contributors: sharedPointsEarlyMultipliers,
                    },
                    {
                        id: "divinity.pts.blessingsGroup",
                        label: "Blessings & Artifacts",
                        kind: "multiply",
                        subPools: pointsMultiSubPools,
                        contributors: [],
                    },
                    {
                        id: "divinity.pts.lateMulti",
                        label: "Multipliers",
                        displayGroup: MULTI,
                        kind: "multiply",
                        contributors: latePointsMultipliers,
                    },
                    {
                        id: "divinity.pts.additive",
                        label: "Additive Bonuses",
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("divinity.pts.postOffice", "Post Office — Divinity", boxReward22c, { sourceDomain: "postOffice" }),
                            ...sharedPointsAdditive,
                        ],
                    },
                ],
            });

            playerInfo.pointsPerHourSummaryBreakdown = createStatBreakdown({
                id: `divinity.player.${player.playerID}.pointsPerHour.summary`,
                name: "Divinity Points Rate",
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: "divinity.pts.summary.base",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("divinity.pts.summary.styleBase", `Style Base (${playerInfo.style.name})`, basePointsPerHour, { sourceDomain: "divinity" })],
                    },
                    {
                        id: "divinity.pts.summary.multi",
                        label: "Multipliers",
                        displayGroup: MULTI,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("divinity.pts.summary.talent505", "Talents — Polytheism", 1 + maxTalent505 / 100, { sourceDomain: "talents" }),
                            multiplierContributor("divinity.pts.summary.sharedMulti", "Account — Shared Multipliers", sharedPointsMultiTotal, { sourceDomain: "account" }),
                        ],
                    },
                    {
                        id: "divinity.pts.summary.additive",
                        label: "Additive Bonuses",
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("divinity.pts.summary.postOffice", "Post Office — Divinity", boxReward22c, { sourceDomain: "postOffice" }),
                            percentContributor("divinity.pts.summary.sharedAdditive", "Account — Shared Additive Bonuses", sharedPointsAdditiveTotal, { sourceDomain: "account" }),
                        ],
                    },
                ],
            });

            const extremeResourcesCardSetBonus = player.cardInfo?.getBonusForId(13) ?? 0;
            const playerAllSkillExpMultiplier = skilling.getAllSkillExperienceMultiplier(player);
            const expMultipliers: BreakdownContributor[] = [
                sharedExpMultipliers[0],
                sharedExpMultipliers[1],
                multiplierContributor("divinity.exp.allSkillExp", "Account — All Skill EXP Multiplier", playerAllSkillExpMultiplier, { sourceDomain: "account" }),
                ...sharedExpMultipliers.slice(3, -1),
                multiplierContributor("divinity.exp.talent506", "Talents — Shared Beliefs", 1 + maxTalent506 / 100, { sourceDomain: "talents" }),
                sharedExpMultipliers[sharedExpMultipliers.length - 1],
            ];
            const charExpAdditive: BreakdownContributor[] = [
                percentContributor("divinity.exp.postOffice", "Post Office — Divinity", boxReward22c, { sourceDomain: "postOffice" }),
                percentContributor("divinity.exp.cardW5a5", `Card — ${player.cardInfo!.cards.find(card => card.id === "w5a5")!.displayName}`, 6 * player.cardInfo!.cards.find(card => card.id === "w5a5")!.getLevels(), { sourceDomain: "cards" }),
                percentContributor("divinity.exp.statue23", `Statue — ${statue23.displayName}`, statueBonus23, { sourceDomain: "statues" }),
                percentContributor("divinity.exp.talent464", "Talent — Divinity EXP", player.getTalentBonus(464), { sourceDomain: "talents" }),
                percentContributor("divinity.exp.starSign", "Star Sign — Divividov", player.starSigns.find(sign => sign.name === "Divividov")?.getBonus("Divinity EXP") ?? 0, { sourceDomain: "starSigns" }),
                percentContributor("divinity.exp.gear", "Equipment — Divinity EXP", player.gear.getBonus(EquipmentBonus.DivinityExp), { sourceDomain: "equipment" }),
            ];

            playerInfo.expPerHourBreakdown = createStatBreakdown({
                id: `divinity.player.${player.playerID}.expPerHour`,
                name: "Divinity EXP Rate",
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: "divinity.exp.base",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("divinity.exp.styleBase", `Style Base (${playerInfo.style.name})`, baseExpPerHour, { sourceDomain: "divinity" })],
                    },
                    {
                        id: "divinity.exp.multipliers",
                        label: "Multipliers",
                        displayGroup: MULTI,
                        kind: "multiply",
                        contributors: expMultipliers,
                    },
                    {
                        id: "divinity.exp.additive",
                        label: "Additive Bonuses",
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            sharedExpAdditive[0],
                            charExpAdditive[0],
                            sharedExpAdditive[1],
                            charExpAdditive[1],
                            sharedExpAdditive[2],
                            sharedExpAdditive[3],
                            charExpAdditive[2],
                            sharedExpAdditive[4],
                            sharedExpAdditive[5],
                            charExpAdditive[3],
                            sharedExpAdditive[6],
                            sharedExpAdditive[7],
                            charExpAdditive[4],
                            sharedExpAdditive[8],
                            sharedExpAdditive[9],
                            charExpAdditive[5],
                            sharedExpAdditive[10],
                            sharedExpAdditive[11],
                            sharedExpAdditive[12],
                        ],
                    },
                ],
            });

            playerInfo.expPerHourSummaryBreakdown = createStatBreakdown({
                id: `divinity.player.${player.playerID}.expPerHour.summary`,
                name: "Divinity EXP Rate",
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: "divinity.exp.summary.base",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("divinity.exp.summary.styleBase", `Style Base (${playerInfo.style.name})`, baseExpPerHour, { sourceDomain: "divinity" })],
                    },
                    {
                        id: "divinity.exp.summary.multi",
                        label: "Multipliers",
                        displayGroup: MULTI,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("divinity.exp.summary.talent506", "Talents — Shared Beliefs", 1 + maxTalent506 / 100, { sourceDomain: "talents" }),
                            multiplierContributor("divinity.exp.summary.cardSet13", "Card Set — Extreme Resources", 1 + extremeResourcesCardSetBonus / 100, { sourceDomain: "cards" }),
                            multiplierContributor("divinity.exp.summary.sharedMulti", "Account — Shared Multipliers", sharedExpMultiTotal, { sourceDomain: "account" }),
                        ],
                    },
                    {
                        id: "divinity.exp.summary.additive",
                        label: "Additive Bonuses",
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            ...charExpAdditive,
                            percentContributor("divinity.exp.summary.sharedAdditive", "Account — Shared Additive Bonuses", sharedExpAdditiveTotal, { sourceDomain: "account" }),
                        ],
                    },
                ],
            });

            this.pointsPerHourByPlayerIndex[playerInfo.playerIndex] = playerInfo.pointsPerHourBreakdown.value;
            playerInfo.expPerHour = playerInfo.expPerHourBreakdown.value;
        }
    }

    getMajorBonus(playerIndex: number, bonusIndex: number): number {
        if (this.dootOwned
            || this.pocketDivinityBonusIds.has(bonusIndex)
            || this.w7ChosenDivinityBonusIndex === Math.round(bonusIndex)
            || (this.gemBonus9Purchased && bonusIndex === 0)) {
            return 1;
        }
        const playerInfo = this.playerInfo[playerIndex];
        if (!playerInfo) {
            return 0;
        }
        if (playerInfo.primaryGod?.data.bonusIndex === bonusIndex) {
            return 1;
        }
        if (playerInfo.esGod?.unlocked && playerInfo.esGod.data.bonusIndex === bonusIndex) {
            return 1;
        }
        return 0;
    }

    getAccountMinorBonus(bonusIndex: 3 | 5): number {
        const targetGod = this.gods.find(candidate => candidate.data.bonusIndex === bonusIndex);
        if (!targetGod) {
            return 0;
        }
        const allPlayersActive = this.dootOwned
            || this.pocketDivinityBonusIds.has(bonusIndex)
            || this.w7ChosenDivinityRawOption === Math.round(bonusIndex + 1);
        let total = 0;
        const limit = Math.min(12, this.playerInfo.length);
        for (let playerIndex = 0; playerIndex < limit; playerIndex++) {
            const playerInfo = this.playerInfo[playerIndex];
            const player = playerInfo?.player;
            if (!player) {
                continue;
            }
            if (allPlayersActive) {
                total += targetGod.getMinorBonusForPlayer(player);
            } else if (playerInfo.primaryGod?.data.bonusIndex === bonusIndex) {
                total += playerInfo.primaryGod.getMinorBonusForPlayer(player);
            }
        }
        return total;
    }

    // The current source-backed callers require categories 4 and 7; other Bonus_Minor categories have additional branches.
    getMinorBonus(playerIndex: number, category: 4 | 7): number {
        const playerInfo = this.playerInfo[playerIndex];
        if (!playerInfo) {
            return 0;
        }

        const currentPlayer = playerInfo.player;
        if (!currentPlayer) {
            return 0;
        }

        if (playerInfo.dootOwned || playerInfo.pocketDivinityActive) {
            const god = this.gods.find(candidate => candidate.data.bonusIndex === category);
            return god?.getMinorBonusForPlayer(currentPlayer) ?? 0;
        }

        if (playerInfo.primaryGod?.data.bonusIndex === category) {
            return playerInfo.primaryGod.getMinorLinkBonus(currentPlayer);
        }
        if (playerInfo.esGod?.unlocked && playerInfo.esGod.data.bonusIndex === category) {
            return playerInfo.esGod.getMinorLinkBonus(currentPlayer);
        }
        return 0;
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Divinity", perPlayer: false, default: [] },
            { key: "AFKtarget_", perPlayer: true, default: [] },
            { key: "SL_", perPlayer: true, default: [] },
        ]
    }

    init(_allItems: Item[], charCount: number) {
        this.gods.forEach(god => {
            god.blessLevel = 0;
        });
        (this.gods[2] as NobisectGod).resetBlessings(charCount);
        return this;
    }

    parse(data: Map<string, any>): void {
        const divinity = data.get(this.getDataKey()) as Divinity;
        const charCount = data.get("charCount") as number;
        const divinityData = data.get("Divinity") as number[] || [];
        const optionListAccount = data.get("OptLacc") as number[];
        divinity.w7ChosenDivinityRawOption = Number(optionListAccount[425] ?? 0);
        const selectedGodIndex = divinity.w7ChosenDivinityRawOption - 1;
        divinity.w7ChosenDivinityBonusIndex = selectedGodIndex >= 0 ? divinity.gods[selectedGodIndex].data.bonusIndex : -1;
        const afkTarget = range(0, charCount).map((_, index) => data.get(`AFKtarget_${index}`)) as string[];
        const talentLevels = range(0, charCount).map((_, index) => data.get(`SL_${index}`)) as Record<number, number>[];

        divinity.playerInfo = [];
        divinity.offerings = [];
        divinity.atomsBalance = divinityData[39] == null ? null : Number(divinityData[39]);
        divinity.gods.forEach(god => {
            god.blessLevel = 0;
            god.linkedPlayers = [];
        });
        (divinity.gods[2] as NobisectGod).resetBlessings(charCount);
        if (divinityData.length === 0) {
            return;
        }

        // Index 25 = Number of gods unlocked?
        const numberOfUnlockedGods = divinityData[25];

        // Index 26 = ? 
        divinity.godRank = Math.max(0, numberOfUnlockedGods - 10);
        // Next 10 indexes = god levels
        divinity.gods.forEach((god, godIndex) => {
            // The index of the god doesn't match up the bonus, yay Lava.
            // Using bonus index instead of godIndex.
            god.blessLevel = divinityData[godIndex + 28];
            god.unlocked = godIndex < numberOfUnlockedGods
        });

        const mantraInfo = initDivinityStyleRepo();
        // Read player data.
        range(0, charCount).forEach((_, playerIndex) => {
            const playerMantra = divinityData[playerIndex];
            const linkedGodIndex = divinityData[playerIndex + 12];
            const playerLinkedGod = linkedGodIndex != -1 && linkedGodIndex < divinity.gods.length ? divinity.gods[linkedGodIndex] : undefined;
            // Player is active if actually on divinity alter or using Goharut as god and being in lab.
            const isActive = afkTarget[playerIndex] == "Divinity" || (playerLinkedGod && playerLinkedGod.index == 4 && afkTarget[playerIndex] == "Laboratory")
            divinity.playerInfo.push(new PlayerDivinityInfo(playerIndex, mantraInfo[playerMantra].data, playerLinkedGod ? [playerLinkedGod] : [], isActive));
            divinity.playerInfo[playerIndex].styleIndex = playerMantra;
            divinity.playerInfo[playerIndex].primaryGod = playerLinkedGod;

            // Handle ES extra link talent.
            if (talentLevels.length > playerIndex) { // This should never fail but better safe than sorry.
                const playerTalents = talentLevels[playerIndex];
                if (playerTalents[505] > 0) {
                    const godIndex = playerTalents[505] % 10;
                    divinity.playerInfo[playerIndex].esGod = divinity.gods[godIndex];
                }
            }
        });

        divinity.currentDivinity = divinityData[24];
        // 24 is the index of the current divinity count, or basically after 12 characters worth of god/mantra info.
        // Index 26 = Odds of first offering
        // Index 27 = Odds of second offering
        divinity.offerings.push(new GodOffering(0, divinityData[26]));
        divinity.offerings.push(new GodOffering(1, divinityData[27]));
    }

    getGodMinorLinkBonus = (godIndex: number, player: Player): number => {
        return this.gods[godIndex].getMinorLinkBonus(player);
    }

    updateDootUnlocks(companions: readonly Companion[], players: readonly Player[]): DivinityDootOutput {
        const dootOwned = getCompanionActiveBonus(companions, 0) > 0;
        if (dootOwned) {
            this.gods.forEach(god => {
                god.unlocked = true;
            });
        }

        this.playerInfo.forEach(info => {
            const player = players.find(candidate => candidate.playerID === info.playerIndex)!;
            info.dootActive = dootOwned && (player.skills.get(SkillsIndex.Divinity)?.level ?? 0) >= 2;
            info.gods = info.dootActive ? [...this.gods] : info.primaryGod ? [info.primaryGod] : [];
        });

        return { dootOwned };
    }

    updateLinks(
        companions: readonly Companion[],
        players: readonly Player[],
        alchemy: Readonly<Alchemy>,
        sneaking: Readonly<Sneaking>,
        coralKid: Readonly<CoralKid>,
        hole: Readonly<Hole>,
        gemStore: Readonly<GemStore>,
    ): DivinityLinksOutput {
        const dootOwned = getCompanionActiveBonus(companions, 0) > 0;
        this.dootOwned = dootOwned;
        this.gemBonus9Purchased = (gemStore.purchases.find(purchase => purchase.no === 9)?.pucrhased ?? 0) === 1;
        this.pocketDivinityBonusIds = new Set(
            hole.majiks.pocketDivinity.selections
                .filter(selection => selection.active)
                .map(selection => selection.bonusId),
        );

        const activeBubblePassiveDivinityBonus = alchemy.getBubbleBonusForKey("Y2ACTIVE");
        const jadeUpgradeBlessingBoost = (sneaking.jadeUpgrades.find(upgrade => upgrade.data.name == "True Godly Blessings")?.purchased ?? false) ? 5 : 0;
        const coralKidBonus1 = coralKid.getBonusFromIndex(1);
        const coralKidBonus3 = coralKid.getBonusFromIndex(3);
        this.gods.forEach(god => {
            god.activeBubblePassiveBonus = Math.max(1, activeBubblePassiveDivinityBonus);
            god.jadeUpgradeBlessingBonus = jadeUpgradeBlessingBoost;
            god.godRank = this.godRank;
            god.coralKidUpgrade3 = coralKidBonus3;
            god.linkedPlayers = [];
            god.blessMaxLevel = 100 + coralKidBonus1;
        });

        this.gamingGrowthMinorLinkBonus = 0;

        // Update each character's effective god links and back-links on each god.
        this.playerInfo.forEach(player => {
            const targetPlayer = players[player.playerIndex];
            player.player = targetPlayer;
            player.dootOwned = dootOwned;
            const pocketGodIds = hole.majiks.pocketDivinity.linkedGods;
            player.pocketDivinityActive = pocketGodIds.length > 0;
            const effectiveGods = player.dootActive ? this.gods
                : [...player.ordinaryGods, ...pocketGodIds.map(id => this.gods[id])];
            player.gods = [...new Map(effectiveGods.map(god => [god.index, god])).values()];
            player.gods.forEach(god => {
                if (!god.linkedPlayers.some(linked => linked.playerID === player.playerIndex)) {
                    god.linkedPlayers.push(targetPlayer);
                }
            });

            // Recompute active status after Doot, Pocket Divinity, and Elemental Sorcerer links settle.
            const activity = targetPlayer.getActivityType();
            player.active = activity == Activity.Divinity || (activity == Activity.Lab && player.isLinkedToGod(4));

            // Account Gaming growth only counts saved primary links, not ES, Doot, or Pocket Divinity.
            if (player.playerIndex < 12 && player.primaryGod?.data.bonusIndex == 6) {
                this.gamingGrowthMinorLinkBonus += player.primaryGod.getMinorLinkBonus(targetPlayer);
            }
        });

        return {
            dootOwned: this.dootOwned,
            godRank: this.godRank,
            gamingGrowthMinorLinkBonus: this.gamingGrowthMinorLinkBonus,
            getMajorBonus: (playerIndex: number, bonusIndex: number) => this.getMajorBonus(playerIndex, bonusIndex),
            isPlayerLinkedToGod: (playerIndex: number, godIndex: number) =>
                this.playerInfo[playerIndex]?.isLinkedToGod(godIndex) ?? false,
            getGodLinkedPlayerIds: (godIndex: number) =>
                this.gods[godIndex]?.linkedPlayers.map(linked => linked.playerID) ?? [],
            getGodMinorLinkBonus: (godIndex: number, player: Player) => this.gods[godIndex].getMinorLinkBonus(player),
            getGodPassiveMax: (godIndex: number) => this.gods[godIndex].data.passiveMax,
        };
    }
}

export const divinityDootStep = defineStep({
    id: "divinity.doot",
    owner: "divinity",
    requires: ["companions.parsed", "players.parsed"],
    run: (divinity, deps) => divinity.updateDootUnlocks(
        deps.get("companions.parsed"),
        deps.get("players.parsed"),
    ),
    fallback: divinity => ({ dootOwned: divinity.dootOwned }),
});

export const divinityLinksStep = defineStep({
    id: "divinity.links",
    owner: "divinity",
    requires: [
        "divinity.doot",
        "companions.parsed",
        "players.parsed",
        "alchemy.parsed",
        "sneaking.parsed",
        "coralKid.parsed",
        "hole.upgradeEffects",
        "gems.parsed",
    ],
    run: (divinity, deps) => divinity.updateLinks(
        deps.get("companions.parsed"),
        deps.get("players.parsed"),
        deps.get("alchemy.parsed"),
        deps.get("sneaking.parsed"),
        deps.get("coralKid.parsed"),
        deps.get("hole.upgradeEffects"),
        deps.get("gems.parsed"),
    ),
    fallback: divinity => ({
        dootOwned: divinity.dootOwned,
        godRank: divinity.godRank,
        gamingGrowthMinorLinkBonus: divinity.gamingGrowthMinorLinkBonus,
        getMajorBonus: () => 0,
        isPlayerLinkedToGod: () => false,
        getGodLinkedPlayerIds: () => [],
        getGodMinorLinkBonus: () => 0,
        getGodPassiveMax: () => 0,
    }),
});

export const divinityBlessingsStep = defineStep({
    id: "divinity.blessings",
    owner: "divinity",
    requires: ["divinity.links", "players.final", "alchemy.tomeBubbles", "skilling.allEfficiencies"],
    run: (divinity, deps) => {
        (divinity.gods[2] as NobisectGod).updateBlessings(
            deps.get("players.final"),
            deps.get("alchemy.tomeBubbles"),
            deps.get("skilling.allEfficiencies"),
        );
        return divinity;
    },
});

export const divinityRatesStep = defineStep({
    id: "divinity.rates",
    owner: "divinity",
    requires: [
        "divinity.blessings",
        "players.starSignMeritocracy",
        "coralKid.core",
        "coralReef.dailyGain",
        "gems.parsed",
        "companions.parsed",
        "hole.presentation",
        "sneaking.core",
        "sailing.artifactSlabBoost",
        "alchemy.tomeBubbles",
        "legendTalents.core",
        "sushi.core",
        "skilling.allSkillExperienceMultiplier",
        "achievements.parsed",
        "bribes.parsed",
        "guild.parsed",
        "taskboard.parsed",
        "arcade.rates",
        "cooking.core",
        "statues.core",
        "sigils.core",
        "rift.infiniteStars",
        "equipmentSets.core",
        "votes.core",
        "upgradeVault.core",
        "stamps.settled",
    ],
    run: (divinity, deps) => {
        divinity.updateRates({
            players: deps.get("players.starSignMeritocracy"),
            coralKid: deps.get("coralKid.core"),
            coralReef: deps.get("coralReef.dailyGain"),
            gems: deps.get("gems.parsed"),
            companions: deps.get("companions.parsed"),
            hole: deps.get("hole.presentation"),
            sneaking: deps.get("sneaking.core"),
            sailing: deps.get("sailing.artifactSlabBoost"),
            alchemy: deps.get("alchemy.tomeBubbles"),
            legendTalents: deps.get("legendTalents.core"),
            sushi: deps.get("sushi.core"),
            skilling: deps.get("skilling.allSkillExperienceMultiplier"),
            achievements: deps.get("achievements.parsed"),
            bribes: deps.get("bribes.parsed"),
            guild: deps.get("guild.parsed"),
            taskboard: deps.get("taskboard.parsed"),
            arcade: deps.get("arcade.rates"),
            cooking: deps.get("cooking.core"),
            statues: deps.get("statues.core"),
            sigils: deps.get("sigils.core"),
            rift: deps.get("rift.infiniteStars"),
            equipmentSets: deps.get("equipmentSets.core"),
            votes: deps.get("votes.core"),
            upgradeVault: deps.get("upgradeVault.core"),
            stamps: deps.get("stamps.settled"),
        });
        return divinity;
    },
});
