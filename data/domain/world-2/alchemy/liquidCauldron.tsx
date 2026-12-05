import type { GemStore } from "../../gemPurchases";
import { Item } from "../../items";
import type { ImageData } from "../../imageData";
import type { Player } from "../../player";
import { SkillsIndex } from "../../SkillsIndex";
import { getStampBonusForKey, type Stamp } from "../../world-1/stamps";
import type { SaltLick } from "../../world-3/construction/saltLick";
import type { Cooking } from "../../world-4/cooking";
import type { Lab } from "../../world-4/lab";
import { SkillMastery, type Rift } from "../../world-4/rift";
import type { Arcade } from "../arcade";
import type { Alchemy } from "./alchemy";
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
} from "../../base/statBreakdown";

export interface LiquidCapacityInputs {
    unlocked: boolean;
    bleached: boolean;
    saltLickBonus: number;
    mealCapacityBonus: number;
    riftCapacityBonus: number;
    labCapacityMultiplier: number;
    vialCapacityBonus: number;
    p2wCapacityBonus: number;
    bubbleCapacityBonus: number;
    stampCapacityBonus: number;
    arcadeCapacityBonus: number;
}

type LiquidUpgrade = {
    level: number;
    progress: number;
    requirement: number;
    readyToRegister: boolean;
};

export class LiquidCauldron {
    amount: number = 0;
    capacity: number = 0;
    capacityBreakdown: StatBreakdown = createStatBreakdown({
        id: "alchemy.liquid.capacity",
        name: "Liquid Capacity",
        format: "number",
        pools: [],
    });
    fillPercent: number = 0;
    capacityUpgrade: LiquidUpgrade = { level: 0, progress: 0, requirement: 0, readyToRegister: false };
    rateUpgrade: LiquidUpgrade = { level: 0, progress: 0, requirement: 0, readyToRegister: false };
    assignedPlayers: Player[] = [];
    dragonic: boolean = false;
    private assignedPlayerIds: number[] = [];

    constructor(public liquidIndex: number, public name: string) { }

    getImageData(): ImageData {
        return Item.getImageData(`Liquid${this.liquidIndex + 1}`);
    }

    parse(amount: unknown, levels: unknown[], progress: unknown[], jobs: unknown[], dragonicCount: number): void {
        const capacityOffset = 18 + 4 * this.liquidIndex;
        const rateOffset = capacityOffset + 1;
        this.amount = Number(amount ?? 0);
        this.capacityUpgrade = {
            level: Number(levels[capacityOffset] ?? 0),
            progress: Number(progress[capacityOffset] ?? 0),
            requirement: 0,
            readyToRegister: false,
        };
        this.rateUpgrade = {
            level: Number(levels[rateOffset] ?? 0),
            progress: Number(progress[rateOffset] ?? 0),
            requirement: 0,
            readyToRegister: false,
        };
        this.dragonic = dragonicCount > this.liquidIndex;
        this.assignedPlayerIds = [];
        jobs.forEach((job, playerId) => {
            if (Number(job) === this.liquidIndex + 4) {
                this.assignedPlayerIds.push(playerId);
            }
        });
        this.assignedPlayers = [];
        this.capacity = 0;
        this.fillPercent = 0;
    }

    prepare(players: Player[], inputs: LiquidCapacityInputs): void {
        this.assignedPlayers = players.filter(player => this.assignedPlayerIds.includes(player.playerID));
        this.capacityUpgrade.requirement = Math.floor(1.6 + Math.pow(1.25 * (this.capacityUpgrade.level + 1), 1.8));
        this.rateUpgrade.requirement = Math.floor(1.6 + Math.pow(1.25 * (this.rateUpgrade.level + 1), 1.8));
        this.capacityUpgrade.readyToRegister = this.capacityUpgrade.progress >= this.capacityUpgrade.requirement;
        this.rateUpgrade.readyToRegister = this.rateUpgrade.progress >= this.rateUpgrade.requirement;
        this.capacityBreakdown = inputs.unlocked
            ? this.buildCapacityBreakdown(inputs)
            : createStatBreakdown({
                id: `alchemy.liquid.${this.liquidIndex}.capacity`,
                name: `${this.name} Capacity`,
                format: "number",
                pools: [{
                    id: "liquid.cap.locked",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("liquid.cap.locked", "Cauldron Locked", 0, { sourceDomain: "alchemy" })],
                }],
            });
        this.capacity = this.capacityBreakdown.value;
        this.fillPercent = this.capacity === 0 ? 0 : 100 * this.amount / this.capacity;
    }

    private buildCapacityBreakdown(inputs: LiquidCapacityInputs): StatBreakdown {
        let purchaseBonus = inputs.bleached ? 0.5 + inputs.saltLickBonus / 100 : 0;
        if (this.dragonic) {
            purchaseBonus = purchaseBonus === 0 ? 1 : inputs.saltLickBonus / 100 + 2;
        }
        const capacityUpgradeBonus = Math.round(this.capacityUpgrade.level);
        const arcadeBonus = Math.ceil(inputs.arcadeCapacityBonus);
        const sumLeft = (items: readonly BreakdownContributor[]): number => sumContributors(items, "left");
        const sumRight = (items: readonly BreakdownContributor[]): number => sumContributors(items, "right");

        const base10 = baseContributor("liquid.cap.base10", "Base Capacity", 10, { maxed: true });
        const upgCap = flatContributor("liquid.cap.upgrade", "Cauldron Capacity Upgrade", capacityUpgradeBonus, { sourceDomain: "alchemy" });
        const vialCap = flatContributor("liquid.cap.vial", "Alchemy Vial — Liquid Capacity", inputs.vialCapacityBonus, { sourceDomain: "alchemy" });
        const p2wCap = flatContributor("liquid.cap.p2w", "Pay2Win — Liquid Capacity", inputs.p2wCapacityBonus, { sourceDomain: "alchemy" });
        const bubbleCap = flatContributor("liquid.cap.bubble", "Alchemy Bubble — Liquid Capacity", inputs.bubbleCapacityBonus, { sourceDomain: "alchemy" });
        const stampCap = flatContributor("liquid.cap.stamp", "Stamps — Liquid Capacity", inputs.stampCapacityBonus, { sourceDomain: "stamps" });
        const arcadeCap = flatContributor("liquid.cap.arcade", "Arcade — Liquid Capacity", arcadeBonus, { sourceDomain: "arcade" });

        let flatContributors: BreakdownContributor[];
        switch (this.liquidIndex) {
            case 0:
                flatContributors = [
                    base10,
                    compositeContributor("liquid.cap.c0Tail", "Upgrades & Account Capacity", "addFlat", [
                        upgCap,
                        vialCap,
                        p2wCap,
                        bubbleCap,
                        stampCap,
                        arcadeCap,
                    ], sumRight, { transparent: true }),
                ];
                break;
            case 1:
                flatContributors = [
                    base10,
                    upgCap,
                    compositeContributor("liquid.cap.c1Tail", "Account Capacity", "addFlat", [
                        vialCap,
                        p2wCap,
                        bubbleCap,
                        stampCap,
                        arcadeCap,
                    ], sumRight, { transparent: true }),
                ];
                break;
            case 2:
                flatContributors = [
                    base10,
                    upgCap,
                    compositeContributor("liquid.cap.c2Tail", "Account Capacity", "addFlat", [
                        p2wCap,
                        bubbleCap,
                        compositeContributor("liquid.cap.c2Right", "Stamp, Arcade & Vial", "addFlat", [
                            stampCap,
                            arcadeCap,
                            vialCap,
                        ], sumRight, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ];
                break;
            default:
                flatContributors = [
                    base10,
                    compositeContributor("liquid.cap.c3Tail", "Upgrades & Account Capacity", "addFlat", [
                        upgCap,
                        compositeContributor("liquid.cap.c3Inner", "Account Capacity", "addFlat", [
                            p2wCap,
                            bubbleCap,
                            compositeContributor("liquid.cap.c3StampArcade", "Stamp & Arcade", "addFlat", [
                                stampCap,
                                arcadeCap,
                            ], sumLeft, { transparent: true }),
                        ], sumLeft, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ];
                break;
        }

        const capMultiSubPools: ContributionPool[] = [
            {
                id: "liquid.cap.multiBase",
                label: "Base",
                kind: "base",
                contributors: [baseContributor("liquid.cap.multiBase1", "Base", 1)],
            },
            {
                id: "liquid.cap.purchaseAndMealRift",
                label: "Cauldron & Account Multipliers",
                displayGroup: { id: "multipliers" },
                kind: "addFlat",
                contributors: [
                    compositeContributor(
                        "liquid.cap.purchaseMealRift",
                        "Bleach, Dragonic, Meal & Rift",
                        "addFlat",
                        [
                            flatContributor("liquid.cap.bleachDragonic", this.dragonic ? "Dragonic & Bleach Cauldron + Salt Lick" : "Bleach Cauldron + Salt Lick", purchaseBonus, { sourceDomain: "gemShop" }),
                            compositeContributor(
                                "liquid.cap.mealRift",
                                "Meal & Rift",
                                "addFlat",
                                [
                                    percentContributor("liquid.cap.meal", "Cooking Meal — Liquid Capacity", inputs.mealCapacityBonus, { sourceDomain: "cooking" }),
                                    percentContributor("liquid.cap.rift", "Rift — Skill Mastery Alchemy", inputs.riftCapacityBonus, { sourceDomain: "rift" }),
                                ],
                                items => (items[0].currentValue + items[1].currentValue) / 100,
                                { sourceDomain: "cooking", transparent: true },
                            ),
                        ],
                        sumLeft,
                        { transparent: true },
                    ),
                ],
            },
            {
                id: "liquid.cap.labMulti",
                label: "Lab Multiplier",
                displayGroup: { id: "multipliers", label: "Multipliers" },
                kind: "multiply" as const,
                contributors: [
                    multiplierContributor("liquid.cap.lab", "Lab — Liquid Capacity Mainframe", inputs.labCapacityMultiplier, { sourceDomain: "lab" }),
                ],
            },
        ];

        return createStatBreakdown({
            id: `alchemy.liquid.${this.liquidIndex}.capacity`,
            name: `${this.name} Capacity`,
            format: "number",
            pools: [
                {
                    id: "liquid.cap.multiplier",
                    label: "Multipliers",
                    kind: "base",
                    subPools: capMultiSubPools,
                    contributors: [],
                },
                {
                    id: "liquid.cap.flatGroup",
                    label: "Base Capacity",
                    kind: "multiply",
                    subPools: [{
                        id: "liquid.cap.flat",
                        label: "Base Capacity",
                        kind: "base",
                        contributors: flatContributors,
                    }],
                    contributors: [],
                },
            ],
        });
    }
}

export function updateAlchemyLiquids(data: Map<string, any>): Alchemy {
    const alchemy = data.get("alchemy") as Alchemy;
    const players = data.get("players") as Player[];
    const gems = data.get("gems") as GemStore;
    const saltLick = data.get("saltLick") as SaltLick;
    const cooking = data.get("cooking") as Cooking;
    const lab = data.get("lab") as Lab;
    const rift = data.get("rift") as Rift;
    const stamps = data.get("stamps") as Stamp[][];
    const arcade = data.get("arcade") as Arcade;

    const bleachCount = gems.purchases.find(purchase => purchase.no === 106)!.pucrhased;
    const saltLickBonus = saltLick.getBonus(5);
    const skillMastery = rift.bonuses.find(bonus => bonus.name === SkillMastery.displayName) as SkillMastery;
    const riftCapacityBonus = skillMastery.getSkillBonus(SkillsIndex.Alchemy, 1);
    const labCapacityMultiplier = lab.bonuses[6].getBonus();
    const bubbleCapacityBonus = alchemy.getBubbleBonusForKey("LqdCap");
    const stampCapacityBonus = getStampBonusForKey(stamps, "LiquidCap");
    const arcadeCapacityBonus = arcade.bonuses[7].getBonus();
    const firstMealCapacityBonus = cooking.getMealBonusForKey("Liquid12");
    const lastMealCapacityBonus = cooking.getMealBonusForKey("Liquid34");
    const liquidP2wUpgrades = Object.values(alchemy.p2w.liquidLevels);
    let highestAlchemyLevel = 0;
    for (const player of players) {
        highestAlchemyLevel = Math.max(highestAlchemyLevel, player.skills.get(SkillsIndex.Alchemy)!.level);
    }

    for (const liquid of alchemy.liquids) {
        const liquidIndex = liquid.liquidIndex;
        const requiredLevel = liquidIndex === 0 ? 0 : liquidIndex === 1 ? 20 : liquidIndex === 2 ? 35 : 80;
        liquid.prepare(players, {
            unlocked: highestAlchemyLevel >= requiredLevel,
            bleached: bleachCount > liquidIndex,
            saltLickBonus,
            mealCapacityBonus: liquidIndex < 2 ? firstMealCapacityBonus : lastMealCapacityBonus,
            riftCapacityBonus,
            labCapacityMultiplier,
            vialCapacityBonus: liquidIndex < 3 ? alchemy.getVialBonusForKey(`Liquid${liquidIndex + 1}Cap`) : 0,
            p2wCapacityBonus: Math.max(0, liquidP2wUpgrades[liquidIndex].capacity),
            bubbleCapacityBonus,
            stampCapacityBonus,
            arcadeCapacityBonus,
        });
    }
    return alchemy;
}
