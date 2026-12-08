import { Domain, RawData } from "../base/domain"
import { defineStep } from "../base/pipeline"
import {
    baseContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    percentContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../base/statBreakdown"
import type { Breeding } from "./breeding"
import type { Card } from "../cards"
import type { Cooking } from "./cooking"
import { ChipBase, initChipRepo } from "../data/ChipRepo"
import { initJewelRepo, JewelBase } from "../data/JewelRepo"
import { initLabBonusRepo, LabBonusBase } from "../data/LabBonusRepo"
import type { Deathnote } from "../world-3/construction/deathnote"
import type { Divinity, DivinityLinksOutput } from "../world-5/divinity"
import type { Equinox } from "../world-3/equinox"
import type { GemStore } from "../gemPurchases"
import { ImageData } from "../imageData"
import { Item } from "../items"
import { ChipModel } from "../model/chipModel"
import { JewelModel } from "../model/jewelModel"
import { LabBonusModel } from "../model/labBonusModel"
import { Activity, type Player } from "../player"
import { SkillsIndex } from "../SkillsIndex"
import type { Storage } from "../storage"
import { Talent } from "../talents"
import type { TaskBoard } from "../tasks"
import type { Summoning } from "../world-6/summoning"
import type { ResearchCoreOutput, ResearchGrid } from "../world-7/research"

export const chipSlotReq = [5, 10, 15, 25, 35, 50, 75];

export class MainframeBonus {
    x: number
    y: number
    range: number
    bonusOn: number
    bonusOff: number
    name: string
    description: string

    unlocked: boolean = false;
    active: boolean = false;

    constructor(public index: number, data: LabBonusModel) {
        this.x = data.x;
        this.y = data.y;
        this.range = data.range;
        this.bonusOn = data.bonusOff;
        this.bonusOff = data.bonusOn;
        this.name = data.name;
        this.description = data.description;
        // First 14 nodes are unlocked by default, the next ones are to be purchased in Emporium bonuses so we check that later
        if (index < 14) {
            this.unlocked = true;
        }
    }

    getImageData = (): ImageData => {
        return {
            location: `LabBonus${this.index}`,
            width: 64,
            height: 64
        }
    }

    getBonusText = () => {
        return this.description.split("@ - @")[0];
    }

    getBonus = () => {
        return this.active ? this.bonusOn : this.bonusOff;
    }

    getRange = (connectionBonus: number, extraPxFromBonuses: number) => {
        return Math.floor((80 * (1 + connectionBonus / 100)) + extraPxFromBonuses);
    }

    static fromBase(data: LabBonusBase[]): MainframeBonus[] {
        const bonuses = data.map(bonus => {
            switch (bonus.index) {
                case 0: return new AnimalFarmBonus(bonus.index, bonus.data);
                case 8: return new SpelunkerObolBonus(bonus.index, bonus.data);
                case 9: return new FungiFingerBonus(bonus.index, bonus.data);
                case 11: return new UnadulteratedBankingBonus(bonus.index, bonus.data);
                case 13: return new ViralConnectionBonus(bonus.index, bonus.data);
                case 15: return new SlabSovereigntyBonus(bonus.index, bonus.data);
                case 17: return new DepotStudiesPhD(bonus.index, bonus.data);
                default: return new MainframeBonus(bonus.index, bonus.data);
            }
        });

        // For some reasons the bonuses are in a strange order
        return bonuses.sort((bonus1, bonus2) => bonus1.index < bonus2.index ? -1 : 1);
    }
}

export class AnimalFarmBonus extends MainframeBonus {
    totalSpecies: number = 0;
    jewelBoost: number = 0;
    override getBonusText = () => {
        return this.description.replace(/{/g, this.getBonus().toString());
    }

    override getBonus = () => {
        return this.active ? (this.bonusOn + this.jewelBoost) * this.totalSpecies : this.bonusOff;
    }
}

export class FungiFingerBonus extends MainframeBonus {
    greenMushroomKilled: number = 0;
    jewelBoost: number = 0;
    override getBonusText = () => {
        return this.description.replace(/{/g, this.getBonus().toString());
    }

    override getBonus = () => {
        return (this.bonusOn + this.jewelBoost) * Math.floor(this.greenMushroomKilled / 1e6);
    }
}

export class UnadulteratedBankingBonus extends MainframeBonus {
    greenStacks: number = 0;
    jewelBoost: number = 0;
    override getBonusText = () => {
        return this.description.replace(/{/g, this.getBonus().toString());
    }

    override getBonus = () => {
        return this.active ? (this.bonusOn + this.jewelBoost) * this.greenStacks : this.bonusOff;
    }
}

export class ViralConnectionBonus extends MainframeBonus {
    override getRange = () => {
        return 80;
    }
}

export class SpelunkerObolBonus extends MainframeBonus {
    jewelBoost: number = 0;

    override getRange = () => {
        return 80;
    }

    override getBonus = () => {
        return this.active ? (this.bonusOn + this.jewelBoost) : this.bonusOff;
    }
}

export class SlabSovereigntyBonus extends MainframeBonus {
    jewelBoost: number = 0;

    override getBonus = () => {
        return this.active ? (this.bonusOn + this.jewelBoost) : this.bonusOff;
    }
}

export class DepotStudiesPhD extends MainframeBonus {
    jewelBoost: number = 0;

    override getBonus = () => {
        return this.active ? (this.bonusOn + this.jewelBoost) : this.bonusOff;
    }
}

export class Jewel {
    available: boolean = false;
    active: boolean = false;

    bonusMultiplier: number = 1;

    constructor(public index: number, public data: JewelModel) { }

    getImageData = (): ImageData => {
        return {
            location: `ConsoleJwl${this.index}`,
            width: 66,
            height: 66
        }
    }

    getBonus = (bonusMultiplier: number = this.bonusMultiplier) => {
        if (!this.active) {
            return 0;
        }

        return this.data.bonusGiven * bonusMultiplier;
    }

    getBonusText = () => {
        return `${this.data.effect.replace(/}/g, this.getBonus().toString())}${this.bonusMultiplier > 1 ? ` (${this.bonusMultiplier}x multiplier from mainframe bonus)` : ""}`;
    }

    getRange = (connectionBonus: number, extraPxFromBonuses: number) => {
        return Math.floor((80 * (1 + connectionBonus / 100)) + extraPxFromBonuses);
    }

    static fromBase(data: JewelBase[]): Jewel[] {
        const jewels = data.map(jewel => {
            switch (jewel.index) {
                case 0: return new AmethystRhinestoneJewel(jewel.index, jewel.data);
                case 3: return new SapphireRhinestoneJewel(jewel.index, jewel.data);
                case 5: return new SapphireRhombolJewel(jewel.index, jewel.data);
                case 9: return new PyriteRhombolJewel(jewel.index, jewel.data);
                case 10: return new PyritePyramiteJewel(jewel.index, jewel.data);
                case 12: return new EmeraldNavetteJewel(jewel.index, jewel.data);
                case 14: return new EmeraldPyramiteJewel(jewel.index, jewel.data);
                case 19: return new PureOpalNavette(jewel.index, jewel.data);
                case 21:
                case 22:
                case 23: return new FixedHundredRangeJewel(jewel.index, jewel.data);
                default: return new Jewel(jewel.index, jewel.data);
            }
        });

        // Like for bonuses, making sure they're in the index order
        return jewels.sort((jewel1, jewel2) => jewel1.index < jewel2.index ? -1 : 1);
    }
}

export class SapphireRhinestoneJewel extends Jewel {
    numberOfActiveBlue: number = 0;
    override getBonus = (bonusMultiplier: number = this.bonusMultiplier) => {
        if (!this.active) {
            return 0;
        }

        const extraMultiplier = this.numberOfActiveBlue >= 4 ? 2 : 1;
        return this.data.bonusGiven * bonusMultiplier * extraMultiplier;
    }
}

export class FixedHundredRangeJewel extends Jewel {
    override getRange = () => {
        return 100;
    }
}

export class SapphireRhombolJewel extends Jewel {
    // Need to make this smarter in the future if I even want to care about breeding EXP.
    // Right now it returns even if the jewel isn't active (which it shouldn't for breeding)
    override getBonus = (bonusMultiplier: number = this.bonusMultiplier) => {
        return this.data.bonusGiven * bonusMultiplier;
    }
}

export class PyriteRhombolJewel extends Jewel {
    override getRange = () => {
        // 1.52 change: Pyrite Rhombol no longer affects itself.
        return 80;
    }
}

export class AmethystRhinestoneJewel extends Jewel {
    numberOfActivePurples: number = 0;
    override getBonus = (bonusMultiplier: number = this.bonusMultiplier) => {
        if (!this.active) {
            return 0;
        }

        const extraMultiplier = this.numberOfActivePurples >= 3 ? 2 : 1;
        return this.data.bonusGiven * bonusMultiplier * extraMultiplier;
    }
}

export class PyritePyramiteJewel extends Jewel {
    numberOfActiveOrange: number = 0;
    override getBonus = (bonusMultiplier: number = this.bonusMultiplier) => {
        if (!this.active) {
            return 0;
        }

        const extraMultiplier = this.numberOfActiveOrange >= 4 ? 2 : 1;
        return this.data.bonusGiven * bonusMultiplier * extraMultiplier;
    }
}

export class EmeraldNavetteJewel extends Jewel {
    numberOfActiveGreen: number = 0;
    override getBonus = (bonusMultiplier: number = this.bonusMultiplier) => {
        if (!this.active) {
            return 0;
        }

        const extraMultiplier = this.numberOfActiveGreen >= 5 ? 2 : 1;
        return this.data.bonusGiven * bonusMultiplier * extraMultiplier;
    }
}

export class EmeraldPyramiteJewel extends Jewel {
    numberOfKitchenLevels: number = 0;
    override getBonus = (bonusMultiplier: number = this.bonusMultiplier) => {
        if (!this.active) {
            return 0;
        }

        const extraMultiplier = Math.floor((this.numberOfKitchenLevels + 0.5) / 25);
        return this.data.bonusGiven * bonusMultiplier * extraMultiplier;
    }

    override getBonusText = () => {
        const increaseBy = this.data.bonusGiven * this.bonusMultiplier;
        return `${this.data.effect.replace(/}/g, increaseBy.toString()).replace(/{/g, this.getBonus().toString())}${this.bonusMultiplier > 1 ? ` (${this.bonusMultiplier}x multiplier from mainframe bonus)` : ""}`;
    }
}

export class PureOpalNavette extends Jewel {
    override getRange = () => {
        return 80;
    }

    override getBonus = () => {
        if (!this.active) {
            return 0;
        }

        return this.data.bonusGiven;
    }
}

export class Chip {
    count: number = 0;
    constructor(public index: number, public data: ChipModel) { }

    getImageData = (): ImageData => {
        return {
            location: `ConsoleChip${this.index}`,
            width: 42,
            height: 42
        }
    }

    getBonus = () => {
        return this.data.baseVal;
    }

    getBonusText = () => {
        return this.data.bonus.replace(/{/g, this.getBonus().toString());
    }

    static fromBase(data: ChipBase[]): Chip[] {
        return data.map(chip => new Chip(chip.index, chip.data));
    }
}

export interface Point {
    x: number
    y: number
}

export class Lab extends Domain {
    bonuses: MainframeBonus[] = [];
    jewels: Jewel[] = [];
    chips: Chip[] = [];
    playerCords: Record<number, Point> = {};
    playerChips: Record<number, Chip[]> = {};
    playersInTubes: Player[] = [];
    playersInChain: Player[] = [];

    bestBuboPlayerID: number = -1;
    playerLineWidthBreakdowns: StatBreakdown[] = [];
    playerSupped: Record<number, boolean> = {};

    getPlayerLineWidthBreakdown = (playerID: number): StatBreakdown => {
        return this.playerLineWidthBreakdowns[playerID] ?? createStatBreakdown({
            id: 'lab.lineWidth',
            name: 'Lab Line Width',
            format: 'number',
            suffix: ' px',
            pools: [],
        });
    }

    getPlayerLineWidth = (playerID: number): number => {
        return this.playerLineWidthBreakdowns[playerID]?.value ?? 0;
    }

    isPlayerSupped = (playerID: number): boolean => {
        return this.playerSupped[playerID] ?? false;
    }

    getPlayerChipBonus = (playerID: number, stat: string): number => {
        const chips = this.playerChips[playerID];
        if (!chips) {
            return 0;
        }
        let bonus = 0;
        for (const chip of chips) {
            if (chip.data.stat == stat) {
                bonus += chip.getBonus();
            }
        }
        return bonus;
    }

    hasGlobalStarSignChip = (): boolean => {
        return Object.values(this.playerChips).some(chips => chips.some(chip => chip.data.name == "Silkrode Nanochip"));
    }


    getDistance = (x1: number, y1: number, x2: number, y2: number) => {
        return 0.9604339 * Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2)) + 0.397824735 * Math.min(Math.abs(x1 - x2), Math.abs(y1 - y2));
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Lab", perPlayer: false, default: [] },
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.bonuses = MainframeBonus.fromBase(initLabBonusRepo());
        this.jewels = Jewel.fromBase(initJewelRepo());
        this.chips = Chip.fromBase(initChipRepo());

        return this;
    }

    parse(data: Map<string, any>): void {
        const lab = data.get(this.getDataKey()) as Lab;
        const labData = data.get("Lab") as number[][];
        const charCount = data.get("charCount") as number;

        if (labData.length == 0) {
            return;
        }
        let cordIndex = 0;
        while (cordIndex < labData[0].length) {
            lab.playerCords[cordIndex / 2] = { x: labData[0][cordIndex], y: labData[0][cordIndex + 1] };
            cordIndex += 2;
        }

        labData[14].forEach((value, index) => {
            if (value == 1 && lab.jewels.length > index) {
                lab.jewels[index].available = true;
            }
        })

        // Figure out what chips players have.
        labData.slice(1, 1 + charCount).forEach((playerChips, index) => {
            // Only the seven equipment slots contribute, even when some slots are empty.
            lab.playerChips[index] = playerChips.slice(0, 7).filter(chip => chip != -1).map(chip => lab.chips[chip]);
        });

        labData[15].forEach((chipCount, index) => {
            if (index < lab.chips.length) {
                lab.chips[index].count = chipCount;
                const usedCount = Object.values(lab.playerChips).flatMap(chips => chips).reduce((sum, chip) => sum += (chip.index == lab.chips[index].index) ? 1 : 0, 0);
                lab.chips[index].count -= usedCount;
            }
        })
    }
}

interface LabNetworkInputs {
    readonly players: readonly Player[];
    readonly cooking: Readonly<Cooking>;
    readonly breeding: Readonly<Breeding>;
    readonly cards: readonly Card[];
    readonly gemStore: Readonly<GemStore>;
    readonly divinity: Pick<DivinityLinksOutput, "getMajorBonus" | "isPlayerLinkedToGod">;
    readonly research: Pick<ResearchCoreOutput, "getBonusForId"> | undefined;
    readonly deathnote: Readonly<Deathnote>;
    readonly storage: Readonly<Storage>;
    readonly taskBoard: Readonly<TaskBoard>;
    readonly equinox: Readonly<Equinox>;
    readonly summoning: Readonly<Summoning>;
}

const _findPrismSource = (lab: Lab) => {
    for (let playerIndex = 0; playerIndex < lab.playersInTubes.length; playerIndex++) {
        const player = lab.playersInTubes[playerIndex];
        const playerCords = lab.playerCords[player.playerID];

        if (playerCords) {
            if (lab.getDistance(43, 229, playerCords.x, playerCords.y) < lab.getPlayerLineWidth(player.playerID)) {
                return player
            }
        }
    }
    return undefined;
}

const _calculatePlayerImpact = (connectedPlayers: Player[], chainIndex: number, lab: Lab, extraPxFromBonuses: number) => {
    const jewelMultiplier = lab.bonuses[8].getBonus();
    const jewelconnectionRangeBonus = lab.jewels.filter(jewel => jewel.active && jewel.index == 9).reduce((sum, jewel) => sum += jewel.getBonus(jewelMultiplier), 0)
    const bonusConnectionRangeBonus = lab.bonuses[13].getBonus();

    const connectionRangeBonus = jewelconnectionRangeBonus + bonusConnectionRangeBonus;

    const player = connectedPlayers[chainIndex];
    const playerCords = lab.playerCords[player.playerID];
    let hasImpact = false
    lab.playersInTubes.forEach(tubePlayer => {
        const tubePlayerCoords = lab.playerCords[tubePlayer.playerID];
        const inRange = lab.getDistance(playerCords.x, playerCords.y, tubePlayerCoords.x, tubePlayerCoords.y) < lab.getPlayerLineWidth(tubePlayer.playerID);
        if (!connectedPlayers.includes(tubePlayer) && inRange) {
            connectedPlayers.push(tubePlayer);
            hasImpact = true;
        }
    })

    lab.bonuses.filter(bonus => !bonus.active).forEach(bonus => {
        const inRange = lab.getDistance(playerCords.x, playerCords.y, bonus.x, bonus.y) < bonus.getRange(connectionRangeBonus, extraPxFromBonuses);
        if (inRange && bonus.unlocked) {
            bonus.active = true;
            hasImpact = true;
        }
    });

    lab.jewels.filter(jewel => jewel.available && !jewel.active).forEach(jewel => {
        const inRange = lab.getDistance(playerCords.x, playerCords.y, jewel.data.x, jewel.data.y) < jewel.getRange(connectionRangeBonus, extraPxFromBonuses);
        if (inRange) {
            jewel.active = true;
            hasImpact = true;
        }
    });

    return hasImpact;
}

const _computePlayersLineWidthBreakdowns = (lab: Lab, inputs: LabNetworkInputs): void => {
    const { players, cooking, breeding, cards, gemStore, divinity, research } = inputs;

    const jewel16Bonus = lab.jewels[16].active ? lab.jewels[16].getBonus() : 0;
    const pxMealBonus = cooking.getMealBonusForKey("PxLine");
    const linePctMealBonus = cooking.meals
        .filter(meal => meal.bonusKey === "LinePct")
        .reduce((sum, meal) => sum + meal.getBonus(false, jewel16Bonus), 0);
    const crystal3CardLevel = cards.find(card => card.id === "Crystal3")?.getLevels() ?? 0;
    const cardLineBonus = Math.min(2 * crystal3CardLevel, 50);
    const petArena13Bonus = breeding.hasBonus(13) ? 20 : 0;
    const shiny19Bonus = breeding.shinyBonuses.find(bonus => bonus.data.index === 19)?.getBonus() ?? 0;
    const gemTubeLimit = (gemStore.purchases.find(purchase => purchase.no === 123)?.pucrhased ?? 0) * 2;
    const researchGrid173Active = (research?.getBonusForId(173) ?? 0) >= 1;

    // Highest character index with points spent in Purple Tube (defaults to 0).
    let buboPositionPlayerId = 0;
    for (const candidate of players) {
        if ((candidate.getTalent(535)?.pointsSpent ?? 0) > 0) {
            buboPositionPlayerId = candidate.playerID;
        }
    }
    lab.bestBuboPlayerID = buboPositionPlayerId;
    const buboX = lab.playerCords[buboPositionPlayerId]?.x ?? 0;

    // Account-wide Purple Tube bonus uses settled final talent inputs when ready,
    // and falls back to the Bubonic Conjuror's current talent bonus during early Lab resolution.
    let accountBuboBoost = 0;
    const hasSettledTalentInputs = players.some(player => player.finalTalentInputs !== undefined);
    if (hasSettledTalentInputs) {
        for (const recipient of players) {
            accountBuboBoost = Math.max(
                accountBuboBoost,
                Talent.getAccountTalentBonus(players as Player[], 535, recipient.finalTalentInputs),
            );
        }
    } else {
        accountBuboBoost = players[buboPositionPlayerId]?.getTalent(535)?.getBonus() ?? 0;
    }

    // Characters physically inside the Lab (excluding Arctis links).
    const physicalLabPlayerIds = players
        .filter(player => player.getActivityType() === Activity.Lab)
        .map(player => player.playerID);

    lab.playerLineWidthBreakdowns = [];
    lab.playerSupped = {};
    for (const player of players) {
        const labLevel = player.skills.get(SkillsIndex.Intellect)?.level ?? 0;
        const playerCords = lab.playerCords[player.playerID];
        const nearSapphireRhombol = Boolean(
            lab.jewels[5].available
            && playerCords
            && lab.getDistance(lab.jewels[5].data.x, lab.jewels[5].data.y, playerCords.x, playerCords.y) < 150,
        );

        const buboBoost = (playerCords && playerCords.x >= buboX) ? accountBuboBoost : 0;

        // Line Width chips multiply equipped copies by the chip's base bonus.
        const chipLineWidthBonus = lab.getPlayerChipBonus(player.playerID, "linewidth");

        const physicalIndex = physicalLabPlayerIds.indexOf(player.playerID);
        let bonusLineWidth = 0;
        if (physicalIndex !== -1) {
            bonusLineWidth = physicalIndex < gemTubeLimit ? 30 : 0;
        } else {
            const arctisActive = researchGrid173Active || divinity.getMajorBonus(player.playerID, 2) === 1;
            bonusLineWidth = player.playerID < gemTubeLimit && arctisActive ? 30 : 0;
        }

        const baseSubPools: ContributionPool[] = [
            {
                id: 'lab.lineWidth.base.raw',
                label: 'Base',
                kind: 'base',
                contributors: [
                    baseContributor('lab.lineWidth.basePx', 'Base Line Width', 50, { sourceDomain: 'lab' }),
                    flatContributor('lab.lineWidth.labLevel', `Lab Level (${labLevel})`, 2 * labLevel, { sourceDomain: 'lab' }),
                ],
            },
            {
                id: 'lab.lineWidth.base.jewel5',
                label: 'Sapphire Rhombol',
                kind: 'multiply',
                contributors: [
                    multiplierContributor('lab.lineWidth.sapphireRhombol', 'Sapphire Rhombol Jewel', nearSapphireRhombol ? 1.25 : 1, { sourceDomain: 'lab' }),
                ],
            },
        ];

        const breakdown = createStatBreakdown({
            id: 'lab.lineWidth',
            name: 'Lab Line Width',
            format: 'number',
            suffix: ' px',
            pools: [
                {
                    id: 'lab.lineWidth.base',
                    label: 'Base Width',
                    kind: 'base',
                    subPools: baseSubPools,
                    contributors: [],
                },
                {
                    id: 'lab.lineWidth.flat',
                    label: 'Flat Width Bonuses',
                    kind: 'addFlat',
                    reductionOrder: 'right',
                    contributors: [
                        flatContributor('lab.lineWidth.pxLineMeal', 'Line Width Meals', pxMealBonus, { sourceDomain: 'cooking' }),
                        flatContributor('lab.lineWidth.crystal3Card', 'Crystal Custard Card', cardLineBonus, { sourceDomain: 'cards', cap: 50 }),
                    ],
                },
                {
                    id: 'lab.lineWidth.percent',
                    label: 'Percentage Bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('lab.lineWidth.bubonicPurple', 'Purple Tube (Bubonic Conjuror)', buboBoost, { sourceDomain: 'talents' }),
                        percentContributor('lab.lineWidth.linePctMeal', 'Eel Meal', linePctMealBonus, { sourceDomain: 'cooking' }),
                        percentContributor('lab.lineWidth.chip', 'Line Width Chips', chipLineWidthBonus, { sourceDomain: 'lab' }),
                        percentContributor('lab.lineWidth.petArena13', 'Pet Arena Wave 175', petArena13Bonus, { sourceDomain: 'breeding', cap: 20 }),
                        percentContributor('lab.lineWidth.gemTube', 'Souped Up Tube', bonusLineWidth, { sourceDomain: 'gemShop', cap: 30 }),
                        percentContributor('lab.lineWidth.shiny19', 'Shiny Pet Line Width', shiny19Bonus, { sourceDomain: 'breeding' }),
                    ],
                },
                {
                    id: 'lab.lineWidth.floor',
                    label: 'Floor',
                    kind: 'floor',
                    contributors: [],
                },
            ],
        });

        lab.playerLineWidthBreakdowns[player.playerID] = breakdown;
        lab.playerSupped[player.playerID] = bonusLineWidth > 0;
    }
};

const _resolveLabConnectionsAndBonuses = (lab: Lab, inputs: LabNetworkInputs): void => {
    const { players, cooking, breeding, deathnote, storage, taskBoard, divinity, equinox, summoning } = inputs;

    // Reset active flags before re-resolving connections with the shared line-width formula.
    lab.bonuses.forEach(bonus => {
        bonus.active = false;
    });
    lab.jewels.forEach(jewel => {
        jewel.active = false;
        jewel.bonusMultiplier = 1;
    });

    const playersInLab = [...players]
        .filter(player =>
            player.currentMonster?.id == "Laboratory"
            || divinity.isPlayerLinkedToGod(player.playerID, 1)
        )
        .sort((player1, player2) => player1.playerID > player2.playerID ? 1 : -1);

    lab.playersInTubes = playersInLab;

    // World 4 merit, Equinox, and Summoning extra connection range.
    const connectionMerit = taskBoard.merits.find(merit => merit.descLine1.includes("connection range in the Lab"));
    let extraPxFromBonuses = 0;
    if (connectionMerit) {
        extraPxFromBonuses = connectionMerit.bonusPerLevel * connectionMerit.level;
    }
    extraPxFromBonuses += equinox.upgrades[6].getBonus();
    extraPxFromBonuses += (summoning.summonBonuses.find(bonus => bonus.index == 4)?.getBonus() ?? 0);

    const connectedPlayers: Player[] = [];
    const applyJewelMultiplier = (): number => {
        // Pure Opal Navette
        (lab.bonuses[8] as SpelunkerObolBonus).jewelBoost = (lab.jewels[19].getBonus() / 100);
        const jewelMultiplier = (lab.bonuses[8] as SpelunkerObolBonus).getBonus();
        lab.jewels.filter(jewel => jewel.index != 19).forEach(jewel => jewel.bonusMultiplier = jewelMultiplier);
        return jewelMultiplier;
    };

    const runConnectionPass = () => {
        let loopAgain = true;
        while (loopAgain) {
            loopAgain = false;
            _computePlayersLineWidthBreakdowns(lab, inputs);

            if (lab.playersInTubes.length > 0 && connectedPlayers.length == 0) {
                const prismPlayer = _findPrismSource(lab);
                if (prismPlayer) {
                    connectedPlayers.push(prismPlayer);
                }
            }

            for (let chainIndex = 0; chainIndex < lab.playersInTubes.length; chainIndex++) {
                if (connectedPlayers.length > chainIndex && _calculatePlayerImpact(connectedPlayers, chainIndex, lab, extraPxFromBonuses)) {
                    loopAgain = true;
                }
            }
        }
    };

    let settled = false;
    while (!settled) {
        const prevMultiplier = applyJewelMultiplier();
        const prevJewel16Active = lab.jewels[16].active;
        runConnectionPass();
        const nextMultiplier = applyJewelMultiplier();
        settled = nextMultiplier === prevMultiplier && lab.jewels[16].active === prevJewel16Active;
    }

    // Special Jewel handling
    (lab.jewels[0] as AmethystRhinestoneJewel).numberOfActivePurples = lab.jewels.filter(jewel => (jewel.data.name.includes("Amethyst") || jewel.data.name.includes("Purple")) && jewel.active).length;
    (lab.jewels[3] as SapphireRhinestoneJewel).numberOfActiveBlue = lab.jewels.filter(jewel => jewel.data.name.includes("Sapphire") && jewel.active).length;
    (lab.jewels[10] as PyritePyramiteJewel).numberOfActiveOrange = lab.jewels.filter(jewel => jewel.data.name.includes("Pyrite") && jewel.active).length;
    (lab.jewels[12] as EmeraldNavetteJewel).numberOfActiveGreen = lab.jewels.filter(jewel => jewel.data.name.includes("Emerald") && jewel.active).length;
    (lab.jewels[14] as EmeraldPyramiteJewel).numberOfKitchenLevels = cooking.kitchens.reduce((sum, kitchen) => sum += kitchen.recipeLevels + kitchen.mealLevels + kitchen.luckLevels, 0);

    const animalFarmBonus = lab.bonuses[0] as AnimalFarmBonus;
    animalFarmBonus.totalSpecies = breeding.getTotalPetsFound();
    animalFarmBonus.jewelBoost = lab.jewels.find(jewel => jewel.index === 1)!.getBonus();

    (lab.bonuses[9] as FungiFingerBonus).greenMushroomKilled = deathnote.mobKillCount.get("mushG")?.reduce((sum, killCount) => sum += Math.round(killCount), 0) ?? 0;
    // Emerald Rhombol
    (lab.bonuses[9] as FungiFingerBonus).jewelBoost = lab.jewels[13].active ? lab.jewels[13].getBonus() : 0;
    // Lab uses saved green-stack credits, not current chest quantities.
    (lab.bonuses[11] as UnadulteratedBankingBonus).greenStacks = storage.creditedGreenStackCount;
    (lab.bonuses[11] as UnadulteratedBankingBonus).jewelBoost = lab.jewels.find(jewel => jewel.index === 17)!.getBonus();

    // Pure Opal Rhinestone
    (lab.bonuses[15] as SlabSovereigntyBonus).jewelBoost = lab.jewels[18].active ? lab.jewels[18].getBonus() : 0;

    // Pure Opal Rhombol
    (lab.bonuses[17] as DepotStudiesPhD).jewelBoost = lab.jewels[20].active ? lab.jewels[20].getBonus() : 0;
};

export const updateLabLineWidths = (data: Map<string, any>): boolean => {
    const lab = data.get("lab") as Lab;
    const divinity = data.get("divinity") as Divinity;
    const prevBonusActive = lab.bonuses.map(bonus => bonus.active);
    const prevJewelActive = lab.jewels.map(jewel => jewel.active);

    _resolveLabConnectionsAndBonuses(lab, {
        players: data.get("players") as Player[],
        cooking: data.get("cooking") as Cooking,
        breeding: data.get("breeding") as Breeding,
        cards: data.get("cards") as Card[],
        gemStore: data.get("gems") as GemStore,
        divinity: {
            getMajorBonus: (playerIndex, bonusIndex) => divinity.getMajorBonus(playerIndex, bonusIndex),
            isPlayerLinkedToGod: (playerIndex, godIndex) => divinity.playerInfo[playerIndex]?.isLinkedToGod(godIndex) ?? false,
        },
        research: data.get("research") as ResearchGrid | undefined,
        deathnote: data.get("deathnote") as Deathnote,
        storage: data.get("storage") as Storage,
        taskBoard: data.get("taskboard") as TaskBoard,
        equinox: data.get("equinox") as Equinox,
        summoning: data.get("summoning") as Summoning,
    });

    const bonusChanged = lab.bonuses.some((bonus, index) => bonus.active !== prevBonusActive[index]);
    const jewelChanged = lab.jewels.some((jewel, index) => jewel.active !== prevJewelActive[index]);
    return bonusChanged || jewelChanged;
};

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        lab: Lab;
    }

    interface CapabilityMap {
        "lab.loadouts": Lab;
        "lab.network": Lab;
    }
}

export const labLoadoutsStep = defineStep({
    id: "lab.loadouts",
    owner: "lab",
    requires: ["sneaking.parsed"],
    run: (lab, deps) => {
        const sneaking = deps.get("sneaking.parsed");
        lab.bonuses[14].unlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 8)?.purchased ?? false;
        lab.bonuses[15].unlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 9)?.purchased ?? false;
        lab.bonuses[16].unlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 10)?.purchased ?? false;
        lab.bonuses[17].unlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 11)?.purchased ?? false;
        return lab;
    },
});

export const labNetworkStep = defineStep({
    id: "lab.network",
    owner: "lab",
    requires: [
        "lab.loadouts",
        "players.talentLevelES",
        "cooking.mealBonuses",
        "breeding.shinies",
        "cards.core",
        "gems.parsed",
        "divinity.links",
        "research.core",
        "deathnote.core",
        "storage.core",
        "taskboard.parsed",
        "equinox.parsed",
        "summoning.core",
    ],
    run: (lab, deps) => {
        _resolveLabConnectionsAndBonuses(lab, {
            players: deps.get("players.talentLevelES"),
            cooking: deps.get("cooking.mealBonuses"),
            breeding: deps.get("breeding.shinies"),
            cards: deps.get("cards.core"),
            gemStore: deps.get("gems.parsed"),
            divinity: deps.get("divinity.links"),
            research: deps.get("research.core"),
            deathnote: deps.get("deathnote.core"),
            storage: deps.get("storage.core"),
            taskBoard: deps.get("taskboard.parsed"),
            equinox: deps.get("equinox.parsed"),
            summoning: deps.get("summoning.core"),
        });
        return lab;
    },
});
