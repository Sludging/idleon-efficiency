import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
    baseContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../base/statBreakdown";
import { ImageData } from "../imageData";
import { getCompanionActiveBonus } from "../companions";
import { initPoppyUpgradeRepo, PoppyUpgradeBase } from "../data/PoppyUpgradeRepo";
import { Item } from "../items";
import { ClickerUpgradeModel } from "../model/clickerUpgradeModel";

const FisherooBonuses = [
    "{x bluefin fish caught",
    "{x shiny fishing speed and luck",
    "All upgrades are {x cheaper",
    "Other Reset bonuses are {x higher",
    "{x Tartar fish caught"
];

const PoppyShinyFishMultipliers = [30, 50, 100, 150, 250, 500];

export class PoppyFisherooBonus {
    level: number = 0;

    constructor(public index: number, public desc: string) { }

    static fromBase() {
        return FisherooBonuses.map((desc, index) => new PoppyFisherooBonus(index, desc));
    }
}

export class PoppyGlobalBonus {
    constructor(public index: number, public desc: string, public value: number) { }

    getImageData(): ImageData {
        return { location: `ClickerRooBonus${this.index}`, width: 24, height: 24 };
    }

    static fromBase() {
        return [
            new PoppyGlobalBonus(0, "+{% Fish Efficiency", 3),
            new PoppyGlobalBonus(1, "+{ Defence", 3),
            new PoppyGlobalBonus(2, "+{% Fishing XP", 5),
            new PoppyGlobalBonus(3, "+{% Accuracy", 2),
            new PoppyGlobalBonus(4, "+{% Total DMG", 2),
            new PoppyGlobalBonus(5, "+{% AFK Gains", .5),
            new PoppyGlobalBonus(6, "+{% Cash", 3),
        ];
    }
}

export class PoppyUpgrade {
    unlocked: boolean = false;
    level: number = 0;

    constructor(public index: number, public data: ClickerUpgradeModel) { }

    static fromBase(data: PoppyUpgradeBase[]) {
        return data.map(d => new PoppyUpgrade(d.index, d.data));
    }
}

export class TarpitUpgrade {
    unlocked: boolean = false;
    level: number = 0;

    constructor(public index: number, public data: ClickerUpgradeModel) { }

    static fromBase(data: PoppyUpgradeBase[]) {
        return data.map(d => new TarpitUpgrade(d.index, d.data));
    }
}

export class Poppy extends Domain {
    upgrades: PoppyUpgrade[] = [];
    tarpitUpgrades: TarpitUpgrade[] = [];
    bonuses: PoppyGlobalBonus[] = PoppyGlobalBonus.fromBase();
    fisherooBonuses: PoppyFisherooBonus[] = PoppyFisherooBonus.fromBase();

    ownedFishes: number = 0;
    ownedTartarFishes: number = 0;
    totalProducedFishes: number = 0;
    ownedMegafishes: number = 0;

    shinyFishes: number[] = [0, 0, 0, 0, 0, 0];

    // Global bonus boost
    companionBonus51: number = 0;
    legendTalent26: number = 0;
    menagerieCostReduction: number = 1;

    // Fish rate boost
    vaultUpgrade21: number = 0;
    meritoBonus12: number = 0;
    gambitBonus8: number = 0;
    eventShopBonus52 = 0;

    // Fish-per-catch inputs
    vaultUpgrade45 = 0;
    petArenaCrucBonus7 = 0;
    jellyBonus20 = 0;
    oreMunch42Bonus = 0;
    fountainWater1Upgrade18 = 0;

    getCurrencyImageData(): ImageData {
        return { location: "ClickerFishCurrency", width: 72, height: 72 };
    }

    getRawKeys(): RawData[] {
        return [];
    }

    init(_allItems: Item[]) {
        const allUpgrades = initPoppyUpgradeRepo();
        this.upgrades = PoppyUpgrade.fromBase(allUpgrades.filter(u => u.index < 12));
        this.tarpitUpgrades = TarpitUpgrade.fromBase(
            allUpgrades.filter(u => u.index >= 12).map(b => new PoppyUpgradeBase(b.index - 12, b.data))
        );
        return this;
    }

    parse(data: Map<string, any>): void {
        const poppy = data.get(this.getDataKey()) as Poppy;
        const optionList = data.get("OptLacc") as number[];

        // Start this save with neutral account contributions.
        poppy.companionBonus51 = 0;
        poppy.legendTalent26 = 0;
        poppy.meritoBonus12 = 0;
        poppy.gambitBonus8 = 0;
        poppy.eventShopBonus52 = 0;
        poppy.vaultUpgrade45 = 0;
        poppy.petArenaCrucBonus7 = 0;
        poppy.jellyBonus20 = 0;
        poppy.oreMunch42Bonus = 0;
        poppy.fountainWater1Upgrade18 = 0;

        poppy.ownedFishes = optionList[267] || 0;
        poppy.ownedTartarFishes = optionList[296] || 0;
        poppy.totalProducedFishes = 0;
        poppy.ownedMegafishes = optionList[279] || 0;

        poppy.upgrades.forEach(upgrade => {
            upgrade.level = optionList[268 + upgrade.index] || 0;
            upgrade.unlocked = poppy.totalProducedFishes >= upgrade.data.unlock;
        });

        poppy.fisherooBonuses.forEach(bonus => {
            bonus.level = optionList[291 + bonus.index] || 0;
        });

        const tarpitUpgradesOwned = poppy.getTarpitUpgradesOwned();
        poppy.tarpitUpgrades.forEach(upgrade => {
            upgrade.level = optionList[297 + upgrade.index] || 0;
            upgrade.unlocked = upgrade.index < tarpitUpgradesOwned;
        });

        poppy.shinyFishes[0] = optionList[281] || 0;
        poppy.shinyFishes[1] = optionList[282] || 0;
        poppy.shinyFishes[2] = optionList[283] || 0;
        poppy.shinyFishes[3] = optionList[284] || 0;
        poppy.shinyFishes[4] = optionList[285] || 0;
        poppy.shinyFishes[5] = optionList[286] || 0;
    }

    getTarpitUpgradesOwned(): number {
        return Math.min(8, Math.round(3 * this.getMegafishQuantity(0) + 3 * this.getMegafishQuantity(4) + 2 * this.getMegafishQuantity(7)));
    }

    getUpgradeCost(index: number): number {
        const upgrade = this.upgrades.find(upgrade => upgrade.index == index);

        if (!upgrade) {
            return 0;
        }
        const reductionBase = upgrade.index == 0 ? 1 + upgrade.level : 1;
        const reduction = reductionBase * (1 / (1 + 10 * this.getUpgradeLevel(4) / 100))
            * (1 / (1 + 3 * this.eventShopBonus52))
            * (1 / (1 + 15 * this.getTarpitUpgradeLevel(3) / 100))
            * (1 / (1 + 5 * this.getMegafishQuantity(10) * this.getTarpitUpgradeLevel(7) / 100));
        const menagerieCostReduction = index == 0 ? this.menagerieCostReduction : 1;

        return reduction * (1 / Math.max(1, this.getFisherooBonus(2))) * menagerieCostReduction * upgrade.data.x0 * Math.pow(upgrade.data.x1, upgrade.level);
    }

    getFishPerCatchBreakdown(): StatBreakdown {
        const fishLevel = this.getUpgradeLevel(7);
        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        const baseCatchSubPools: ContributionPool[] = [
            {
                id: "poppy.baseCatch",
                label: "Base Fish per Catch",
                kind: "base",
                contributors: [
                    flatContributor("poppy.upg0", `Poppy Upgrade — ${this.upgrades[0].data.name}`, 10 * this.getUpgradeLevel(0), { sourceDomain: "poppy" }),
                    flatContributor("poppy.tarpit0", `Tar Pit — ${this.tarpitUpgrades[0].data.name}`, 100 * this.getTarpitUpgradeLevel(0), { sourceDomain: "poppy" }),
                    flatContributor("poppy.tarpit7", `Tar Pit — ${this.tarpitUpgrades[7].data.name}`, 1000 * this.getTarpitUpgradeLevel(7), { sourceDomain: "poppy" }),
                    flatContributor("poppy.upg5", `Poppy Upgrade — ${this.upgrades[5].data.name}`, 50 * this.getUpgradeLevel(5), { sourceDomain: "poppy" }),
                    flatContributor("poppy.upg10", `Poppy Upgrade — ${this.upgrades[10].data.name}`, 200 * this.getUpgradeLevel(10), { sourceDomain: "poppy" }),
                ],
            },
        ];
        const shinySubPools: ContributionPool[] = [
            {
                id: "poppy.shinyBase",
                label: "Base",
                kind: "base",
                contributors: [baseContributor("poppy.shinyBase1", "Base", 1)],
            },
            {
                id: "poppy.shinyMulti",
                label: "Shiny Fish Multipliers",
                displayGroup: MULTI,
                kind: "multiply",
                contributors: this.shinyFishes.map((count, index) =>
                    multiplierContributor(
                        `poppy.shiny.${index}`,
                        `Shiny Fish Tier ${index + 1}`,
                        1 + PoppyShinyFishMultipliers[index] * Math.log(Math.max(1, count)) / 100,
                        { sourceDomain: "poppy", note: `${count} caught` },
                    )
                ),
            },
        ];
        return createStatBreakdown({
            id: "poppy.fishPerCatch",
            name: "Poppy Fish per Catch",
            format: "number",
            pools: [
                {
                    id: "poppy.fishLvlBase",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "base",
                    contributors: [baseContributor("poppy.upg7Base", `Poppy Upgrade — ${this.upgrades[7].data.name}`, 1 + Math.min(5, fishLevel), { sourceDomain: "poppy" })],
                },
                {
                    id: "poppy.earlyMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("poppy.upg7Mega5", "Megafish #6 — Extra Fish Multiplier", Math.max(1, 1 + 0.5 * (fishLevel - 5) * this.getMegafishQuantity(5)), { sourceDomain: "poppy" }),
                        multiplierContributor("poppy.fisheroo0", "Fisheroo Reset — Fish Multi", this.getFisherooBonus(0), { sourceDomain: "poppy" }),
                        multiplierContributor("poppy.vault45", "Upgrade Vault — Fish Rate", 1 + this.vaultUpgrade45 / 100, { sourceDomain: "upgradeVault" }),
                        multiplierContributor("poppy.crucible7", "Breeding Crucible — Fish Rate", 1 + 3 * this.petArenaCrucBonus7, { sourceDomain: "breeding" }),
                        multiplierContributor("poppy.gambit8", "Hole Gambit — Clicker Rate", 1 + this.gambitBonus8 / 100, { sourceDomain: "hole" }),
                        multiplierContributor("poppy.oreMunch42", "Ore Munchers — Molt Melt with Grilled Onions", 1 + this.oreMunch42Bonus / 100, { sourceDomain: "oreMunchers" }),
                        multiplierContributor("poppy.jelly20", "Jelly Operator — Stud Pendant", 1 + this.jellyBonus20 / 100, { sourceDomain: "jellyOperator" }),
                        multiplierContributor("poppy.fountain", "Hole Fountain — Fish Rate", 1 + this.fountainWater1Upgrade18 / 100, { sourceDomain: "hole" }),
                        multiplierContributor("poppy.meritocraty12", "Meritocracy — Clicker Rate", 1 + this.meritoBonus12 / 100, { sourceDomain: "meritocraty" }),
                        multiplierContributor("poppy.eventShop52", "Event Shop — Poppy Fish Rate", 1 + 4 * this.eventShopBonus52, { sourceDomain: "eventShop" }),
                    ],
                },
                {
                    id: "poppy.baseSumFactor",
                    label: "Base Fish per Catch",
                    kind: "multiply",
                    subPools: baseCatchSubPools,
                    contributors: [],
                },
                {
                    id: "poppy.shinyGroup",
                    label: "Shiny Fish",
                    kind: "multiply",
                    subPools: shinySubPools,
                    contributors: [],
                },
                {
                    id: "poppy.tarpit2Multi",
                    label: "Tar Pit Multiplier",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("poppy.tarpit2", `Tar Pit — ${this.tarpitUpgrades[2].data.name}`, 1 + 8 * this.getTarpitUpgradeLevel(2) / 100, { sourceDomain: "poppy" }),
                    ],
                },
            ],
        });
    }

    getFishPerCatch(): number {
        return this.getFishPerCatchBreakdown().value;
    }

    getNextGlobalBonusUpgrade(): {
        bonusIndex: number;
        cost: number;
        resourceBalance: number;
        canAfford: boolean;
    } {
        const bonusIndex = this.getUpgradeLevel(3) % this.bonuses.length;
        const cost = this.getUpgradeCost(3);

        return {
            bonusIndex,
            cost,
            resourceBalance: this.ownedFishes,
            canAfford: this.ownedFishes >= cost,
        };
    }

    getTarpitUpgradeCost(index: number): number {
        const upgrade = this.tarpitUpgrades.find(upgrade => upgrade.index == index);

        if (!upgrade) {
            return 0;
        }

        const reduction = 1 / (1 + 5 * this.getMegafishQuantity(10) * this.getTarpitUpgradeLevel(7) / 100);

        return upgrade.level + reduction * upgrade.data.x0 * Math.pow(upgrade.data.x1, upgrade.level);
    }

    getFisherooBonus(index: number): number {
        const bonus = this.fisherooBonuses.find(bonus => bonus.index == index);

        if (!bonus) return 0;

        const otherResetBonus = index !== 3 && bonus.level > 0 ? this.getFisherooBonus(3) : 1;
        switch (index) {
            case 0: return (1 + 0.4 * bonus.level) * otherResetBonus;
            case 1: return (1 + 0.3 * bonus.level) * otherResetBonus;
            case 2: return (1 + 0.15 * bonus.level) * otherResetBonus;
            case 3: return 1 + 0.04 * bonus.level;
            case 4: return (1 + 0.2 * bonus.level) * otherResetBonus;
        }

        return 0;
    }
    getUpgradeLevel(index: number): number {
        return this.upgrades.find(upgrade => upgrade.index == index)?.level || 0;
    }

    getTarpitUpgradeLevel(index: number): number {
        return this.tarpitUpgrades.find(upgrade => upgrade.index == index)?.level || 0;
    }

    getGlobalBonusMulti(): number {
        return 50 * this.getMegafishQuantity(1) + 50 * this.getMegafishQuantity(3) + 50 * this.getMegafishQuantity(6) + 50 * this.getMegafishQuantity(8)
            + 50 * Math.min(1, this.getMegafishQuantity(11)) + 25 * Math.max(0, this.getMegafishQuantity(11) - 1);
    }

    getGlobalBonus(index: number): number {
        const bonus = this.bonuses.find(bonus => bonus.index == index);

        if (!bonus) return 0;

        return bonus.value * (1 + this.legendTalent26 / 100) * (1 + this.companionBonus51) * (1 + this.getGlobalBonusMulti() / 100)
            * Math.max(0, Math.ceil((this.getUpgradeLevel(3) - bonus.index) / 7));
    }

    getMegafishQuantity(index: number): number {
        // If we don't own this megafish yet, return 0
        if (index >= this.ownedMegafishes) {
            return 0;
        }

        // If this is the last megafish, we can have multiples
        if (index == 11) {
            return this.ownedMegafishes - 11;
        }

        // For everything else, quantity is simply 1.
        return 1;
    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        poppy: Poppy;
    }

    interface CapabilityMap {
        "poppy.core": Poppy;
        "poppy.fishPerCatch": Poppy;
        "poppy.fishRate": Poppy;
    }
}

export const poppyCoreStep = defineStep({
    id: "poppy.core",
    owner: "poppy",
    requires: ["companions.parsed", "legendTalents.core", "menagerie.prepared", "eventShop.parsed"],
    run: (poppy, deps) => {
        poppy.companionBonus51 = getCompanionActiveBonus(deps.get("companions.parsed"), 51);
        poppy.legendTalent26 = deps.get("legendTalents.core").getBonusFromIndex(26);
        poppy.menagerieCostReduction = 1 / (1 + deps.get("menagerie.prepared").getBonusValue(18) / 100);
        poppy.eventShopBonus52 = Number(deps.get("eventShop.parsed").isBonusOwned(52));
        return poppy;
    },
});

export const poppyFishPerCatchStep = defineStep({
    id: "poppy.fishPerCatch",
    owner: "poppy",
    requires: ["poppy.core", "upgradeVault.core", "meritocraty.core", "hole.core", "breeding.parsed", "jellyOperator.core", "oreMunchers.parsed"],
    run: (poppy, deps) => {
        const hole = deps.get("hole.core");
        poppy.vaultUpgrade45 = deps.get("upgradeVault.core").getBonusForId(45);
        poppy.petArenaCrucBonus7 = deps.get("breeding.parsed").getCrucibleBonus(7);
        poppy.gambitBonus8 = hole.gambit.getBonus(8);
        poppy.oreMunch42Bonus = deps.get("oreMunchers.parsed").getUpgradeBonus(4, 2);
        poppy.jellyBonus20 = deps.get("jellyOperator.core").getObstructionBonus(20);
        poppy.fountainWater1Upgrade18 = hole.getFountainBonus(1, 18);
        poppy.meritoBonus12 = deps.get("meritocraty.core").getCurrentBonus(12);
        return poppy;
    },
});

export const poppyFishRateStep = defineStep({
    id: "poppy.fishRate",
    owner: "poppy",
    requires: ["poppy.fishPerCatch", "upgradeVault.core", "meritocraty.core", "hole.core"],
    run: (poppy, deps) => {
        poppy.vaultUpgrade21 = deps.get("upgradeVault.core").getBonusForId(21);
        poppy.meritoBonus12 = deps.get("meritocraty.core").getCurrentBonus(12);
        poppy.gambitBonus8 = deps.get("hole.core").gambit.getBonus(8);
        return poppy;
    },
});
