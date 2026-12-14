import { lavaFunc, range } from "../../utility";
import type { Achievement } from "../achievements";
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
import type { Card } from "../cards";
import { GemStore } from "../gemPurchases";
import { Item } from "../items";
import type { MenageriePreparedOutput } from "../menagerie";
import type { ResourceFund } from "../resourceFund";
import { SkillsIndex } from "../SkillsIndex";
import type { UpgradeVault } from "../upgradeVault";
import type { ArcadeBonusesOutput } from "../world-2/arcade";
import type { Rift, SkillMastery } from "../world-4/rift";
import type { Hole } from "../world-5/hole/hole";
import type { Bribe } from "./bribes";
import { getStampBonusForKey, type Stamp } from "./stamps";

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
            case "Ore Capacity Boost": return 20 + lavaFunc("add", this.level, 10, 10)
            case "Forge Speed": return 100 + 5 * this.level
            case "Puff Puff Go": return 2 * this.level;
            default: return 1
        }
    }
}

const MAX_FORGE_ORE_CAPACITY = 2e9;

const createEmptyOreCapacityBreakdown = (): StatBreakdown => createStatBreakdown({
    id: "forge.oreCapacity",
    name: "Ore capacity per slot",
    format: "number",
    max: MAX_FORGE_ORE_CAPACITY,
    pools: [
        {
            id: "base",
            label: "Base",
            kind: "base",
            contributors: [baseContributor("forge-base-capacity", "Base capacity", 20)],
        },
    ],
});

export class Forge extends Domain {
    upgrades: ForgeUpgrade[] = [];
    slots: ForgeSlot[] = [];
    oreCapacity: number = 20;
    oreCapacityBreakdown: StatBreakdown = createEmptyOreCapacityBreakdown();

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

    update(inputs: UpdateForgeInputs): this {
        const {
            gemStore,
            menagerie,
            cards,
            resourceFund,
            hole,
            arcade,
            stamps,
            bribes,
            upgradeVault,
            achievements,
            rift,
        } = inputs;
        const brimeStoneBought = gemStore.purchases.find(purchase => purchase.no == 104)?.pucrhased ?? 0;
        const godshardCardBonus = 30 * (cards.find(card => card.id === "Godshard")?.getLevels() ?? 0);
        const menagerieMultiplier = menagerie.getBonusMultiplier(11);
        const resourceFundSpeedBonus = resourceFund.getBonusTotal(0, 4);

        this.slots.forEach((slot, index) => {
            slot.brimestone = index < brimeStoneBought;
            slot.godshardCardBonus = godshardCardBonus;
            slot.menagerieMultiplier = menagerieMultiplier;
            slot.resourceFundSpeedBonus = resourceFundSpeedBonus;
        });

        // ForgeStats(1): account-wide ore capacity per slot, capped at 2e9.
        const cosmoUpgrade = hole.majiks.IdleonUpgrades[1];
        const cosmoMultiplier = cosmoUpgrade.getBonus();
        const upgradeLevel = Math.round(this.upgrades[1]?.level ?? 0);
        const upgradeCapacity = lavaFunc("add", upgradeLevel, 10, 10);
        const resourceFundCapacity = resourceFund.getBonusTotal(0, 5);
        const arcadeCapBonus = arcade.bonuses.find(bonus => bonus.index === 26)?.getBonus() ?? 0;
        const stampCapBonus = getStampBonusForKey(stamps, "ForgeCap");
        const bribe = bribes.find(entry => entry.bribeIndex === 35);
        const bribeCapBonus = bribe?.getBonus() ?? 0;
        const vaultCapBonus = upgradeVault.getBonusForId(26);
        const achieve = achievements[281];
        const achieveCapBonus = 50 * Number(achieve?.completed ?? false);
        const skillMastery = rift.bonuses.find(bonus => bonus.name === "Skill Mastery") as SkillMastery | undefined;
        // ForgeStats(1) checks Smithing Skill Mastery rank > 1 (total Smithing Lv >= 200).
        const riftCapBonus = skillMastery?.active && skillMastery.getSkillRank(SkillsIndex.Smithing) > 1 ? 25 : 0;

        this.oreCapacityBreakdown = createStatBreakdown({
            id: "forge.oreCapacity",
            name: "Ore capacity per slot",
            format: "number",
            max: MAX_FORGE_ORE_CAPACITY,
            pools: [
                {
                    id: "base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("forge-base-capacity", "Base capacity", 20)],
                },
                {
                    id: "flat",
                    label: "Flat capacity",
                    kind: "addFlat",
                    contributors: [
                        flatContributor("forge-upgrade-capacity", "Ore Capacity Boost upgrade", upgradeCapacity, {
                            note: `Lv. ${upgradeLevel}`,
                        }),
                        flatContributor("resource-fund-forge-capacity", "Mining Resource Fund", resourceFundCapacity, {
                            sourceDomain: "resourceFund",
                        }),
                    ],
                },
                {
                    id: "cosmo",
                    label: "Cosmo multiplier",
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("hole-cosmo-forge-capacity", cosmoUpgrade.data.name, cosmoMultiplier, {
                            sourceDomain: "hole",
                        }),
                    ],
                },
                {
                    id: "arcade-and-cards",
                    label: "Arcade & Cards",
                    kind: "addPercent",
                    contributors: [
                        percentContributor("arcade-forge-capacity", "Forge Ore Capacity", arcadeCapBonus, {
                            sourceDomain: "arcade",
                        }),
                        percentContributor("card-godshard-forge-capacity", "Godshard Card", godshardCardBonus, {
                            sourceDomain: "cards",
                        }),
                    ],
                },
                {
                    id: "stamps",
                    label: "Stamps",
                    kind: "addPercent",
                    contributors: [
                        percentContributor("stamp-forge-capacity", "Forge Capacity Stamp", stampCapBonus, {
                            sourceDomain: "stamps",
                        }),
                    ],
                },
                {
                    id: "bribe-and-vault",
                    label: "Bribe & Upgrade Vault",
                    kind: "addPercent",
                    contributors: [
                        percentContributor("bribe-forge-capacity", bribe?.name ?? "Forge Cap Smuggling", bribeCapBonus, {
                            sourceDomain: "bribes",
                            potentialValue: bribeCapBonus === 0 ? 30 : undefined,
                        }),
                        percentContributor("vault-forge-capacity", "Beeg Forge", vaultCapBonus, {
                            sourceDomain: "upgradeVault",
                        }),
                    ],
                },
                {
                    id: "achieve-and-rift",
                    label: "Achievement & Rift",
                    kind: "addPercent",
                    contributors: [
                        percentContributor("achieve-forge-capacity", achieve?.data.name ?? "Vitamin D-licious", achieveCapBonus, {
                            sourceDomain: "achievements",
                            potentialValue: achieveCapBonus === 0 ? 50 : undefined,
                        }),
                        percentContributor("rift-smithing-mastery-forge-capacity", "Smithing Skill Mastery", riftCapBonus, {
                            sourceDomain: "rift",
                            potentialValue: riftCapBonus === 0 ? 25 : undefined,
                            gate: riftCapBonus === 0 ? "Rift Skill Mastery & 200+ total Smithing Lv." : undefined,
                        }),
                    ],
                },
                {
                    id: "cap",
                    label: "Hard cap",
                    kind: "clamp",
                    max: MAX_FORGE_ORE_CAPACITY,
                    contributors: [],
                },
            ],
        });
        this.oreCapacity = this.oreCapacityBreakdown.value;

        return this;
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

export interface UpdateForgeInputs {
    readonly gemStore: Readonly<GemStore>;
    readonly menagerie: Readonly<MenageriePreparedOutput>;
    readonly cards: readonly Card[];
    readonly resourceFund: Readonly<ResourceFund>;
    readonly hole: Readonly<Hole>;
    readonly arcade: Readonly<ArcadeBonusesOutput>;
    readonly stamps: readonly (readonly Stamp[])[];
    readonly bribes: readonly Bribe[];
    readonly upgradeVault: Readonly<UpgradeVault>;
    readonly achievements: readonly Achievement[];
    readonly rift: Readonly<Rift>;
}

export const updateForge = (forge: Forge, inputs: UpdateForgeInputs) => forge.update(inputs);

export const forgeCoreStep = defineStep({
    id: "forge.core",
    owner: "forge",
    requires: [
        "gems.parsed",
        "menagerie.prepared",
        "cards.core",
        "resourceFund.parsed",
        "hole.core",
        "arcade.bonuses",
        "stamps.settled",
        "bribes.parsed",
        "upgradeVault.core",
        "achievements.parsed",
        "rift.parsed",
    ],
    run: (forge, deps) => updateForge(forge, {
        gemStore: deps.get("gems.parsed"),
        menagerie: deps.get("menagerie.prepared"),
        cards: deps.get("cards.core"),
        resourceFund: deps.get("resourceFund.parsed"),
        hole: deps.get("hole.core"),
        arcade: deps.get("arcade.bonuses"),
        stamps: deps.get("stamps.settled"),
        bribes: deps.get("bribes.parsed"),
        upgradeVault: deps.get("upgradeVault.core"),
        achievements: deps.get("achievements.parsed"),
        rift: deps.get("rift.parsed"),
    }),
});
