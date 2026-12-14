import { lavaFunc, range } from "../../utility";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import { GemStore } from "../gemPurchases";
import type { MenageriePreparedOutput } from "../menagerie";
import type { Card } from "../cards";
import { Item } from "../items";
import type { ResourceFund } from "../resourceFund";

const getDescRegex = () => { return /Smelt down (\d+) Ores into 1 Bar at the Forge. Smelting will take (\d+) Seconds per Bar using Forge Slot 1./g; };
const getOilRegex = () => { return /Increases (.*) by (\d+)% for (.*) it's in. (\d+)% chance to be consumed when a bar is forged./g; };

export class ForgeSlot {
    brimestone: boolean = false
    menagerieMultiplier: number = 1;
    godshardCardBonus: number = 0;
    resourceFundSpeedBonus: number = 0;

    constructor(public ores: Item, public oils: Item, public bars: Item, public progress: number) { }

    getOreInterval = () => {
        const match = getDescRegex().exec(this.ores.description);
        if (match && match.length > 2) {
            return parseInt(match[2]);
        }
        return 0;
    }

    getTimeTillEmpty = (upgradeBonus: number) => {
        return Math.round(this.ores.count / this.getOrePerInterval()) * (this.getOreInterval() / (4 * this.getSpeed(upgradeBonus)));
    }

    getOrePerInterval = () => {
        const match = getDescRegex().exec(this.ores.description);
        if (match && match.length > 2) {
            return parseInt(match[1]);
        }
        return 0;
    }

    getOilSpeed = () => {
        const match = getOilRegex().exec(this.oils.description);
        if (match && match.length > 4 && match[1] === "Forging Speed") {
            return parseInt(match[2]);
        }
        return 0;
    }

    getSpeed = (upgradeBonus: number) => {
        let speed = Math.round((upgradeBonus + this.godshardCardBonus + this.resourceFundSpeedBonus) * this.menagerieMultiplier) / 100;
        speed *= 1 + this.getOilSpeed() / 100;
        if (this.brimestone) {
            speed *= 1.5;
        }
        // The native Forge loop applies four times this quarter-scaled progress multiplier.
        return speed * 0.25;
    }
}

export class ForgeUpgrade {
    level = 0;

    constructor(public name: string, public maxLevel: number, public bonus: string, public costExp: number | undefined) { }

    getBonus = () => {
        switch (this.name) {
            case "New Forge Slot":
            case "Forge EXP Gain":
            case "Bar Bonanza":
            case "Puff Puff Go":
                return this.level;
            case "Forge Speed":
                return this.level * 5;
            case "Ore Capacity Boost":
                return 10 * (2 + this.level);
            default:
                return -1;
        }
    }

    getBonusText = () => {
        return this.bonus.replace(/{/g, this.getStat().toString());
    }

    getCost = (level: number = this.level) => {
        if (this.costExp == undefined) {
            // this is forge slots, has it's own math.
            return Math.round(200 * Math.pow(5.4, Math.pow(level, 0.83)));
        }
        if (level < 5) {
            return Math.round(50 * Math.pow(2.5, Math.pow(level, 0.51)));
        }
        return Math.round(400 * Math.pow(this.costExp, level - 5))
    }

    getMaxCost = () => {
        return range(this.level, this.maxLevel).reduce((sum, level) => sum += this.getCost(level), 0);
    }

    // TODO: Think of a better name? this is based on '_customBlock_ForgeStats'
    getStat = () => {
        switch (this.name) {
            case "New Forge Slot":
            case "Forge EXP Gain":
            case "Bar Bonanza":
                return this.level
            case "Ore Capacity Boost": return 20 + lavaFunc("add", 10, 10, this.level)
            case "Forge Speed": return 100 + 5 * this.level
            case "Puff Puff Go": return 2 * this.level;
            default: return 1
        }
    }
}

export class Forge extends Domain {
    upgrades: ForgeUpgrade[] = [];
    slots: ForgeSlot[] = [];

    getRawKeys(): RawData[] {
        return [
            {key: "ForgeItemQty", perPlayer: false, default: []},
            {key: "ForgeIntProg", perPlayer: false, default: []},
            {key: "ForgeItemOrder", perPlayer: false, default: []},
            {key: "ForgeLV", perPlayer: false, default: []},
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.upgrades = [];
        this.upgrades.push(new ForgeUpgrade(
            "New Forge Slot",
            16,
            "{ extra slots to smelt ores.",
            undefined
        ))

        this.upgrades.push(new ForgeUpgrade(
            "Ore Capacity Boost",
            50,
            "Increases max ores per slot by +{.",
            1.41
        ))

        this.upgrades.push(new ForgeUpgrade(
            "Forge Speed",
            90,
            "Ores are turned into bars +{% faster.",
            1.2
        ))

        this.upgrades.push(new ForgeUpgrade(
            "Forge EXP Gain",
            85,
            "+{% EXP gain from using the forge.",
            1.21
        ))

        this.upgrades.push(new ForgeUpgrade(
            "Bar Bonanza",
            75,
            "+{% chance to make an extra bar.",
            1.25
        ))

        this.upgrades.push(new ForgeUpgrade(
            "Puff Puff Go",
            60,
            "+{% for a card drop while afk.",
            1.33
        ))

        return this;
    }

    parse(data: Map<string, any>): void {
        const forge = data.get(this.getDataKey()) as Forge;
        const forgeItemQuantity = data.get("ForgeItemQty") as number[];
        const forgeProgress = data.get("ForgeIntProg") as number[];
        const forgeItemOrder = data.get("ForgeItemOrder") as string[];
        const forgeLevels = data.get("ForgeLV") as number[];
        const allItems = data.get("itemsData") as Item[];

        forgeLevels.forEach((level, index) => {
            if (index < forge.upgrades.length) {
                forge.upgrades[index].level = level;
            }
        });

        // Reset any previous info, next section will re-calculate it if needed.
        forge.slots = [];

        let index = 0;
        while (index < forgeItemQuantity.length) {
            const oreItem = allItems.find(item => item.internalName == forgeItemOrder[index])?.duplicate() ?? Item.emptyItem(forgeItemOrder[index]);
            oreItem.count = forgeItemQuantity[index];

            const oilItem = allItems.find(item => item.internalName == forgeItemOrder[index + 1])?.duplicate() ?? Item.emptyItem(forgeItemOrder[index + 1]);
            oilItem.count = forgeItemQuantity[index + 1];

            const barItem = allItems.find(item => item.internalName == forgeItemOrder[index + 2])?.duplicate() ?? Item.emptyItem(forgeItemOrder[index + 2]);
            barItem.count = forgeItemQuantity[index + 2];

            forge.slots.push(new ForgeSlot(oreItem, oilItem, barItem, forgeProgress[index / 3]));
            index += 3;
        }

    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        forge: Forge;
    }

    interface CapabilityMap {
        "forge.core": Forge;
    }
}

export const updateForge = (
    forge: Forge,
    gemStore: Readonly<GemStore>,
    menagerie: Readonly<MenageriePreparedOutput>,
    cards: readonly Card[],
    resourceFund: Readonly<ResourceFund>,
) => {
    const brimeStoneBought = gemStore.purchases.find(purchase => purchase.no == 104)?.pucrhased ?? 0;
    const godshardCardBonus = 30 * cards.find(card => card.id === "Godshard")!.getLevels();
    const menagerieMultiplier = menagerie.getBonusMultiplier(11);
    const resourceFundSpeedBonus = resourceFund.getBonusTotal(0, 4);

    forge.slots.forEach((slot, index) => {
        slot.brimestone = index < brimeStoneBought;
        slot.godshardCardBonus = godshardCardBonus;
        slot.menagerieMultiplier = menagerieMultiplier;
        slot.resourceFundSpeedBonus = resourceFundSpeedBonus;
    });

    return forge;
}

export const forgeCoreStep = defineStep({
    id: "forge.core",
    owner: "forge",
    requires: ["gems.parsed", "menagerie.prepared", "cards.core", "resourceFund.parsed"],
    run: (forge, deps) => updateForge(
        forge,
        deps.get("gems.parsed"),
        deps.get("menagerie.prepared"),
        deps.get("cards.core"),
        deps.get("resourceFund.parsed"),
    ),
});
