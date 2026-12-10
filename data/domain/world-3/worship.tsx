import { round } from "../../utility";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
    baseContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "../base/statBreakdown";
import { Card } from "../cards";
import { MapDataBase } from "../data/MapDataRepo";
import { Item } from "../items";
import { MapInfo } from "../maps";
import { SkullItemModel } from "../model/skullItemModel";
import type { Player } from "../player";
import { getStatCards } from "../player-stats";
import { SkillsIndex } from "../SkillsIndex";
import { getStampBonusForKey, type Stamp } from "../world-1/stamps";
import { ClassIndex, TalentConst } from "../talents";

const totemNames: string[] = "Goblin_Gorefest Wakawaka_War Acorn_Assault Frosty_Firefight Clash_of_Cans Citric_Conflict Breezy_Battle Pufferblob_Brawl".split(" ");
const totemMapIds: number[] = [26, 63, 30, 107, 155, 208, 259, 308];

const worshipBaseInfo: string[][] = [
    "3 130 goblinG 0 170 570 25 60 1".split(" "),
    "5 70 moonman 21 42 357 40 250 10".split(" "),
    "9 40 acorn 38 655 200 60 1000 30".split(" "),
    "18 190 snowball 56 42 357 90 3000 40".split(" "),
    "34 300 w4b2 74 2 493 120 8000 50".split(" "),
    "55 45 w5b3 91 158 362 250 25000 60".split(" "),
    "120 65 w6b4 108 53 842 700 250000 80".split(" "),
    "250 210 w7a8 126 109 508 1000 2500000 100".split(" "),
]

export class Totem {
    bubbaBonus3: number = 0;
    dementiaSetBonus: number = 0;
    arcadeBonus24: number = 0;
    vaultUpgrade50: number = 0;

    constructor(public name: string, public map: MapDataBase, public maxWave: number, public index: number) { }

    getWaveMultiplier = () => {
        if (this.maxWave == 0) {
            return 0;
        }

        return Math.pow((5 + this.maxWave) / 10, 2.6);
    }

    getExpRewards = (expMultiplier: number = 1) => {
        return Math.floor(15 * Math.pow(this.index + 1, 2) * expMultiplier * Math.pow(this.getWaveMultiplier(), 0.9));
    }

    getEfficiencyBonus = (efficiency: number = 0) => {
        const baseInfo = Number(worshipBaseInfo[this.index][7]);
        if (efficiency >= baseInfo) {
            return Math.floor(100 * Math.pow(efficiency / (10 * baseInfo), 0.25))
        }
        return 0;
    }

    getChargeCost = () => {
        return Number(worshipBaseInfo[this.index][6]);
    }

    getSoulRewardsBreakdown = (efficiency: number = 0, foodBonus: number = 0, talent57: number = 0, useDementiaSetBonus: boolean = true): StatBreakdown => {
        const effBonus = this.getEfficiencyBonus(efficiency);
        const waveMulti = this.getWaveMultiplier();
        const dementiaBonus = useDementiaSetBonus ? this.dementiaSetBonus : 0;
        return createStatBreakdown({
            id: `worship.totem.${this.index}.soulRewards`,
            name: `${this.name} Soul Gain`,
            format: 'number',
            pools: [
                {
                    id: `worship.totem.${this.index}.soulRewards.base`,
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor(`worship.totem.${this.index}.base`, 'Base Souls', 5, { sourceDomain: 'worship' }),
                    ],
                },
                {
                    id: `worship.totem.${this.index}.soulRewards.efficiency`,
                    label: 'Worship Efficiency',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor(`worship.totem.${this.index}.eff`, 'Worship Efficiency Bonus', effBonus, { sourceDomain: 'worship' }),
                    ],
                },
                {
                    id: `worship.totem.${this.index}.soulRewards.wave`,
                    label: 'Wave Multiplier',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(`worship.totem.${this.index}.wave`, `Max Wave (${this.maxWave})`, waveMulti, { sourceDomain: 'worship' }),
                    ],
                },
                {
                    id: `worship.totem.${this.index}.soulRewards.additive`,
                    label: 'Food, Set & Bubba',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor(`worship.totem.${this.index}.food`, 'Soul Boost Food', foodBonus, { sourceDomain: 'food' }),
                        percentContributor(`worship.totem.${this.index}.dementiaSet`, 'Dementia Set Bonus', dementiaBonus, { sourceDomain: 'equipmentSets' }),
                        percentContributor(`worship.totem.${this.index}.bubba3`, 'Bubba Soul Bonus', this.bubbaBonus3, { sourceDomain: 'bubba' }),
                    ],
                },
                {
                    id: `worship.totem.${this.index}.soulRewards.talent57`,
                    label: 'Species Epoch',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor(`worship.totem.${this.index}.talent57`, 'Species Epoch', talent57, { sourceDomain: 'talents' }),
                    ],
                },
                {
                    id: `worship.totem.${this.index}.soulRewards.arcade24`,
                    label: 'Arcade',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor(`worship.totem.${this.index}.arcade24`, 'Worship Souls', this.arcadeBonus24, { sourceDomain: 'arcade' }),
                    ],
                },
                {
                    id: `worship.totem.${this.index}.soulRewards.vault50`,
                    label: 'Upgrade Vault',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor(`worship.totem.${this.index}.vault50`, 'Soul Boost', this.vaultUpgrade50, { sourceDomain: 'upgradeVault' }),
                    ],
                },
                {
                    id: `worship.totem.${this.index}.soulRewards.floor`,
                    label: 'Floor',
                    kind: 'floor',
                    contributors: [],
                },
            ],
        });
    }

    getSoulRewards = (efficiency: number = 0, foodBonus: number = 0, talent57: number = 0, useDementiaSetBonus: boolean = true) => {
        return this.getSoulRewardsBreakdown(efficiency, foodBonus, talent57, useDementiaSetBonus).value;
    }
}

export enum TotalizerBonus {
    Damage = 0,
    Cooking = 1,
    BoatSpeed = 2,
    BitValue = 3,
    ExpMulti = 4,
    SkillExp = 5,
    FarmingExp = 6,
    JadeCoin = 7,
    EssenceGain = 8,
    SpelunkingPow = 9,
    ResearchExp = 10,
}

export class Totalizer {
    totalWaves: number = 0;
    unlocked: boolean = false;
    unlockedBonuses: TotalizerBonus[] = [];

    // Research needs its own Superbit, not the Totalizer's general unlock.
    getResearchExpBonus(): number {
        if (!this.unlockedBonuses.includes(TotalizerBonus.ResearchExp)) {
            return 0;
        }

        return 0.3 * Math.max(0, Math.floor((this.totalWaves - 300) / 10));
    }

    getBonus = (bonus: TotalizerBonus) => {
        if (!this.unlocked || this.unlockedBonuses.length == 0 || !this.unlockedBonuses.includes(bonus)) {
            return 0;
        }

        switch (bonus) {
            case TotalizerBonus.Damage:
            case TotalizerBonus.BoatSpeed:
            case TotalizerBonus.SkillExp:
                return Math.floor(this.totalWaves / 10);
            case TotalizerBonus.EssenceGain: return 1.5 * Math.floor(this.totalWaves / 10);
            case TotalizerBonus.FarmingExp: return 1.75 * Math.floor(this.totalWaves / 10);
            case TotalizerBonus.JadeCoin: return 2 * Math.floor(this.totalWaves / 10);
            case TotalizerBonus.ExpMulti: return 1.12 * Math.floor(this.totalWaves / 10);
            case TotalizerBonus.Cooking: return 13 * Math.floor(this.totalWaves / 10);
            case TotalizerBonus.BitValue: return 50 * Math.floor(this.totalWaves / 10);
            case TotalizerBonus.SpelunkingPow: return 2.5 * Math.max(0, Math.floor((this.totalWaves - 300) / 10));
            case TotalizerBonus.ResearchExp: return this.getResearchExpBonus();
            default: return 0;
        }
    }

    getText = (bonus: TotalizerBonus): string => {
        switch (bonus) {
            case TotalizerBonus.Damage: return "+{% Damage";
            case TotalizerBonus.BoatSpeed: return "+{% Sailing Speed";
            case TotalizerBonus.ExpMulti: return "+{% Class EXP";
            case TotalizerBonus.SkillExp: return "+{% Skill EXP";
            case TotalizerBonus.Cooking: return "+{% Meal Cooking speed";
            case TotalizerBonus.BitValue: return "+{% Bits for Gaming";
            case TotalizerBonus.FarmingExp: return "+{% Farming EXP";
            case TotalizerBonus.JadeCoin: return "+{% Jade Coins ";
            case TotalizerBonus.EssenceGain: return "+{% All Essence Gain";
            case TotalizerBonus.SpelunkingPow: return "+{% Spelunking Power";
            case TotalizerBonus.ResearchExp: return "+{% Research EXP";
            default: return "";
        }
    }

    getBonusText = (bonus: TotalizerBonus): string => {
        return this.getText(bonus).replace(/{/, this.getBonus(bonus).toString());
    }
}

interface PlayerWorshipData {
    currentCharge: number
    estimatedCharge: number
    chargeRate: number
    maxCharge: number
    chargeRateBreakdown: StatBreakdown
    maxChargeBreakdown: StatBreakdown
    playerID: number
}

interface TotalWorshipData {
    currentCharge: number
    chargeRate: number
    maxCharge: number
    overFlowTime: number
}

export class Worship extends Domain {
    playerData: PlayerWorshipData[] = [];
    totalData: TotalWorshipData = {
        currentCharge: 0,
        chargeRate: 0,
        maxCharge: 0,
        overFlowTime: 0
    };
    bestWizardPlayerID: number = -1;
    totemInfo: Totem[] = [];

    totalizer: Totalizer = new Totalizer();

    dementiaSetAlwaysActive: boolean = false;

    static getEstimatedCharge = (currentCharge: number, chargeRate: number, maxCharge: number, timeAwayInSeconds: number) => {
        return Math.min(currentCharge + chargeRate * (timeAwayInSeconds / 3600), maxCharge);
    }

    static getChargeRateBreakdown = (skullSpeed: number, worshipLevel: number = 0, popeRate: number = 0, cardBonus: number = 0, stampBonus: number = 0, talentBonus: number = 0): StatBreakdown => {
        const levelMath = (0.9 * Math.pow(worshipLevel, 0.5)) / (Math.pow(worshipLevel, 0.5) + 250);
        const levelTerm = levelMath + (0.6 * worshipLevel) / (worshipLevel + 40);
        const base = skullSpeed < 3
            ? 6 / Math.max(5.7 + Math.pow(4 - skullSpeed, 2.2) - levelTerm, 0.57)
            : 6 / Math.max(5.7 - (0.2 * Math.pow(skullSpeed, 1.3) + levelTerm), 0.57);

        return createStatBreakdown({
            id: 'worship.chargeRate',
            name: 'Worship Charge Rate',
            format: 'ratePerHour',
            suffix: '/HR',
            pools: [
                {
                    id: 'worship.chargeRate.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('worship.chargeRate.skullAndLevel', 'Skull Speed & Worship Level', base, { sourceDomain: 'worship' }),
                    ],
                },
                {
                    id: 'worship.chargeRate.pope',
                    label: 'Alchemy Bubble',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('worship.chargeRate.pope', 'Call Me Pope', Math.max(1, popeRate), { sourceDomain: 'alchemy' }),
                    ],
                },
                {
                    id: 'worship.chargeRate.additive',
                    label: 'Cards & Stamps',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('worship.chargeRate.cards', 'Charge Rate Cards', cardBonus, { sourceDomain: 'cards' }),
                        percentContributor('worship.chargeRate.stamps', 'Flowin Stamp', stampBonus, { sourceDomain: 'stamps' }),
                    ],
                },
                {
                    id: 'worship.chargeRate.talent',
                    label: 'Talent Multiplier',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('worship.chargeRate.nearbyOutlet', 'Nearby Outlet', Math.max(talentBonus, 1), { sourceDomain: 'talents' }),
                    ],
                },
            ],
        });
    }

    static getChargeRate = (skullSpeed: number, worshipLevel: number = 0, popeRate: number = 0, cardBonus: number = 0, stampBonus: number = 0, talentBonus: number = 0) => {
        return Worship.getChargeRateBreakdown(skullSpeed, worshipLevel, popeRate, cardBonus, stampBonus, talentBonus).value;
    }

    static getMaxChargeBreakdown = (skullMaxCharge: number, cardBonus: number = 0, buffBonus: number = 0, stampBonus: number = 0, alchemyBonus: number = 0, worshipLevel: number = 0, popeRate: number = 0, postofficeBonus: number = 0): StatBreakdown => {
        const skullWithPope = Math.round(skullMaxCharge) * Math.max(popeRate, 1);
        const gospelBonus = alchemyBonus * Math.floor(worshipLevel / 10);
        return createStatBreakdown({
            id: 'worship.maxCharge',
            name: 'Worship Max Charge',
            format: 'number',
            pools: [
                {
                    id: 'worship.maxCharge.sources',
                    label: 'Max Charge Sources',
                    kind: 'addFlat',
                    contributors: [
                        flatContributor('worship.maxCharge.cards', 'Max Charge Cards', cardBonus, { sourceDomain: 'cards' }),
                        flatContributor('worship.maxCharge.postOffice', 'Crate of the Creator', postofficeBonus, { sourceDomain: 'postOffice' }),
                        flatContributor('worship.maxCharge.chargeSiphon', 'Charge Siphon', buffBonus, { sourceDomain: 'talents' }),
                        flatContributor('worship.maxCharge.stamps', 'Prayday Stamp', stampBonus, { sourceDomain: 'stamps' }),
                        flatContributor('worship.maxCharge.gospelLeader', 'Gospel Leader Bubble', gospelBonus, { sourceDomain: 'alchemy' }),
                        flatContributor('worship.maxCharge.skull', 'Skull & Call Me Pope', skullWithPope, { sourceDomain: 'worship' }),
                    ],
                },
                {
                    id: 'worship.maxCharge.clamp',
                    label: 'Minimum Max Charge',
                    kind: 'clamp',
                    min: 50,
                    contributors: [],
                },
                {
                    id: 'worship.maxCharge.floor',
                    label: 'Floor',
                    kind: 'floor',
                    contributors: [],
                },
            ],
        });
    }

    static getMaxCharge = (skullMaxCharge: number, cardBonus: number = 0, buffBonus: number = 0, stampBonus: number = 0, alchemyBonus: number = 0, worshipLevel: number = 0, popeRate: number = 0, postofficeBonus: number = 0) => {
        return Worship.getMaxChargeBreakdown(skullMaxCharge, cardBonus, buffBonus, stampBonus, alchemyBonus, worshipLevel, popeRate, postofficeBonus).value;
    }

    getRawKeys(): RawData[] {
        return [
            {key: "TotemInfo", perPlayer: false, default: []},
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.totemInfo = [];
        [...Array(8)].forEach((_, index) => {
            this.totemInfo.push(new Totem(totemNames[index].replace(/_/g, " "), MapInfo[totemMapIds[index]], 0, index));
        });

        return this;
    }

    parse(data: Map<string, any>): void {
        const worship = data.get(this.getDataKey()) as Worship;
        const totemInfo = data.get("TotemInfo") as number[][];

        const waveInfo = totemInfo[0];
        worship.totemInfo.forEach(totem => {
            if (waveInfo.length > totem.index) {
                totem.maxWave = waveInfo[totem.index];
            }
        });
    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        worship: Worship;
    }

    interface CapabilityMap {
        "worship.totalizer": Worship;
        "worship.core": Worship;
    }
}

export const worshipTotalizerStep = defineStep({
    id: "worship.totalizer",
    owner: "worship",
    requires: ["gaming.core", "sneaking.parsed"],
    run: (worship, deps) => {
        const gaming = deps.get("gaming.core");
        const sneaking = deps.get("sneaking.parsed");

        worship.totalizer.totalWaves = worship.totemInfo.reduce((sum, totem) => sum += totem.maxWave, 0);

        worship.totalizer.unlockedBonuses = [];
        worship.totalizer.unlocked = gaming.isSuperbitPurchased(7);

        if (gaming.isSuperbitPurchased(7)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.Damage);
        }
        if (gaming.isSuperbitPurchased(13)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.Cooking);
        }
        if (gaming.isSuperbitPurchased(3)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.BoatSpeed);
        }
        if (gaming.isSuperbitPurchased(20)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.BitValue);
        }
        if (gaming.isSuperbitPurchased(11)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.ExpMulti);
        }
        if (gaming.isSuperbitPurchased(16)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.SkillExp);
        }
        if (sneaking.jadeUpgrades.find(upgrade => upgrade.index == 12)?.purchased ?? false) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.FarmingExp);
        }
        if (sneaking.jadeUpgrades.find(upgrade => upgrade.index == 13)?.purchased ?? false) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.JadeCoin);
        }
        if (sneaking.jadeUpgrades.find(upgrade => upgrade.index == 14)?.purchased ?? false) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.EssenceGain);
        }
        if (gaming.isSuperbitPurchased(27)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.SpelunkingPow);
        }
        if (gaming.isSuperbitPurchased(44)) {
            worship.totalizer.unlockedBonuses.push(TotalizerBonus.ResearchExp);
        }

        return worship;
    },
});

export const worshipCoreStep = defineStep({
    id: "worship.core",
    owner: "worship",
    requires: [
        "worship.totalizer",
        "players.final",
        "alchemy.tomeBubbles",
        "stamps.settled",
        "upgradeVault.core",
        "arcade.bonuses",
        "equipmentSets.core",
        "bubba.core",
    ],
    run: (worship, deps) => {
        const players = deps.get("players.final");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const stamps = deps.get("stamps.settled") as Stamp[][];
        const upgradeVault = deps.get("upgradeVault.core");
        const arcade = deps.get("arcade.bonuses");
        const equipmentSets = deps.get("equipmentSets.core");
        const bubba = deps.get("bubba.core");

        // Reset the data since it will all be calculated in the next section.
        worship.playerData = [];

        if (worship.totemInfo.length > 0) {
            players.forEach(player => {
                const worshipLevel = player.skills.get(SkillsIndex.Worship)?.level ?? 0;
                const gospelLeaderBonus = alchemy.getBubbleBonusForKey("maxCharge", player);
                const popeFromActive = player.activeBubbles.find(bubble => bubble.data.bonusKey == "worshipACTIVE");
                const popeBonus = popeFromActive ? alchemy.getBubbleBonusForKey("worshipACTIVE", player) : 0;

                // Make skull info available.
                const playerSkull = player.gear.tools[5] ? (player.gear.tools[5].data.item as SkullItemModel) : undefined;
                const statCards = getStatCards(player as Player);

                // max charge
                const maxChargeCardBonus = Card.GetTotalBonusForId(statCards, 52);
                const talentChargeBonus = player.activeBuffs.some(x => x.skillIndex == TalentConst.ChargeSiphonIndex)
                    ? player.getTalentBonusAtInputs(TalentConst.ChargeSiphonIndex, player.finalTalentInputs, true)
                    : 0;
                const postOfficeBonus = player.getPostOfficeBonus("18b");
                const maxChargeStampBonus = getStampBonusForKey(stamps, "WorshipMax", player);
                const maxChargeBreakdown = playerSkull
                    ? Worship.getMaxChargeBreakdown(playerSkull.maxCharge, maxChargeCardBonus, talentChargeBonus, maxChargeStampBonus, gospelLeaderBonus, worshipLevel, popeBonus, postOfficeBonus)
                    : createStatBreakdown({ id: 'worship.maxCharge', name: 'Worship Max Charge', format: 'number', pools: [] });
                const maxCharge = maxChargeBreakdown.value;

                // charge rate
                const chargeStampBonus = getStampBonusForKey(stamps, "WorshipCharge", player);
                const talentBonus = player.getTalentBonusAtInputs(TalentConst.NearbyOutletIndex, player.finalTalentInputs);
                const chargeCardBonus = Card.GetTotalBonusForId(statCards, 54);
                const chargeRateBreakdown = playerSkull
                    ? Worship.getChargeRateBreakdown(playerSkull.Speed, worshipLevel, popeBonus, chargeCardBonus, chargeStampBonus, talentBonus)
                    : createStatBreakdown({ id: 'worship.chargeRate', name: 'Worship Charge Rate', format: 'ratePerHour', suffix: '/HR', pools: [] });
                const chargeRate = chargeRateBreakdown.value;

                worship.playerData.push({
                    maxCharge,
                    chargeRate,
                    maxChargeBreakdown,
                    chargeRateBreakdown,
                    currentCharge: round(player.currentCharge),
                    estimatedCharge: round(Worship.getEstimatedCharge(player.currentCharge, chargeRate, maxCharge, player.afkFor)),
                    playerID: player.playerID
                });
            });
        }

        const bestWizard = players
            .filter(player => [ClassIndex.Wizard, ClassIndex.Elemental_Sorcerer].includes(player.classId))
            .sort((player1, player2) => player1.getTalentMaxLevel(475) > player2.getTalentMaxLevel(475) ? -1 : 1)[0];
        if (bestWizard) {
            worship.bestWizardPlayerID = bestWizard.playerID;

            worship.totalData.currentCharge = worship.playerData.filter(player => player.playerID != bestWizard.playerID).reduce((sum, player) => sum += player.estimatedCharge, 0) ?? 0;
            worship.totalData.chargeRate = worship.playerData.filter(player => player.playerID != bestWizard.playerID).reduce((sum, player) => sum += player.chargeRate, 0) ?? 0;
            worship.totalData.maxCharge = worship.playerData[bestWizard.playerID].maxCharge + (bestWizard.talents.find(talent => talent.skillIndex == 475)?.getBonus(false, true, true) ?? 0);
            worship.totalData.overFlowTime = (worship.totalData.maxCharge - worship.totalData.currentCharge) / (worship.totalData.chargeRate / 60 / 60);
        }

        // Totem soul gain bonuses
        const bubbaBonus3 = bubba.getGlobalBonus(3);
        const dementiaSet = equipmentSets.equipmentSets.find(set => set.data.name == "DEMENTIA_SET");
        const dementiaSetBonus = dementiaSet?.getBonus(true) || 0;
        const arcadeBonus24 = arcade.getBonus(24);
        const vaultUpgrade50 = upgradeVault.getBonusForId(50);

        worship.dementiaSetAlwaysActive = dementiaSet?.unlocked || false;
        worship.totemInfo.forEach(totem => {
            totem.bubbaBonus3 = bubbaBonus3;
            totem.dementiaSetBonus = dementiaSetBonus;
            totem.arcadeBonus24 = arcadeBonus24;
            totem.vaultUpgrade50 = vaultUpgrade50;
        });

        return worship;
    },
});