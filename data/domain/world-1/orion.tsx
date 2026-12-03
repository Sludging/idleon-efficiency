import { Domain, RawData } from "../base/domain";
import {
    baseContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../base/statBreakdown";
import { ImageData } from "../imageData";
import { Companion, getCompanionActiveBonus } from "../companions";
import { initOrionUpgradeRepo, OrionUpgradeBase } from "../data/OrionUpgradeRepo";
import { Item } from "../items";
import { ClickerUpgradeModel } from "../model/clickerUpgradeModel";
import { UpgradeVault } from "../upgradeVault";
import { Hole } from "../world-5/hole/hole";
import { LegendTalents } from "../world-7/legendTalents";
import { Meritocraty } from "../world-7/meritocraty";
import { Menagerie } from "../menagerie";
import type { Breeding } from "../world-4/breeding";

export class OrionGlobalBonus {
    constructor(public index: number, public desc: string, public value: number) { }

    getImageData(): ImageData {
        return { location: `ClickerOwlBonus${this.index}`, width: 24, height: 24 };
    }

    static fromBase() {
        return [
            new OrionGlobalBonus(0, "+{% Class XP", 5),
            new OrionGlobalBonus(1, "+{ Base DMG", 10),
            new OrionGlobalBonus(2, "+{% Total DMG", 2),
            new OrionGlobalBonus(3, "+{% Skill XP", 4),
            new OrionGlobalBonus(4, "+{% Drop Rate", 1),
            new OrionGlobalBonus(5, "+{ All Stat", 2),
        ];
    }
}

export class OrionUpgrade {
    unlocked: boolean = false;
    level: number = 0;

    constructor(public index: number, public data: ClickerUpgradeModel) { }

    static fromBase(data : OrionUpgradeBase[]) {
        return data.map(d => new OrionUpgrade(d.index, d.data));
    }
}

export class Orion extends Domain {
    upgrades: OrionUpgrade[] = [];
    bonuses: OrionGlobalBonus[] = OrionGlobalBonus.fromBase();
    
    ownedFeather: number = 0;
    ownedShinyFeather: number = 0;
    totalProducedFeather: number = 0;
    ownedMegafeathers: number = 0;

    // Global bonus boost
    companionBonus51: number = 0;
    legendTalent26: number = 0;

    // Feather rate boost
    vaultUpgrade21: number = 0;
    meritoBonus12: number = 0;
    gambitBonus8: number = 0;
    fountainWater0Upgrade18 = 0;
    petArenaCrucBonus1 = 0;
    menagerieCostReduction: number = 1;
    
    getCurrencyImageData(): ImageData {
        return { location: "ClickerFeatherCurrency", width: 72, height: 72 };
    }

    getRawKeys(): RawData[] {
        return [];
    }

    init(_allItems: Item[]) {
        this.upgrades = OrionUpgrade.fromBase(initOrionUpgradeRepo());
        return this;
    }

    parse(data: Map<string, any>): void {
        const orion = data.get(this.getDataKey()) as Orion;
        const optionList = data.get("OptLacc") as number[];

        orion.ownedFeather = optionList[253] || 0;
        orion.ownedMegafeathers = optionList[262] || 0;
        orion.totalProducedFeather = optionList[263] || 0;
        orion.ownedShinyFeather = optionList[264] || 0;

        orion.upgrades.forEach(upgrade => {
            upgrade.level = optionList[254 + upgrade.index] || 0;
            upgrade.unlocked = orion.totalProducedFeather >= upgrade.data.unlock;
        });
    }

    getFeatherRateBreakdown(): StatBreakdown {
        const baseRate = this.getUpgradeLevel(0) + 5 * this.getUpgradeLevel(5)
            + 2 * this.getMegafeatherQuantity(4) * this.getUpgradeLevel(3)
            + 4 * this.getMegafeatherQuantity(4) * this.getUpgradeLevel(7);
        if (baseRate === 0) {
            return createStatBreakdown({
                id: "orion.featherRate",
                name: "Orion Feather Rate",
                format: "number",
                suffix: " / sec",
                pools: [{ id: "orion.base", label: "Base", kind: "base", contributors: [baseContributor("orion.base0", "No Feather Upgrades", 0, { sourceDomain: "orion" })] }],
            });
        }
        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        const baseSubPools: ContributionPool[] = [
            {
                id: "orion.baseRate",
                label: "Base Feather Rate",
                kind: "base",
                contributors: [
                    flatContributor("orion.upg0", `Orion Upgrade — ${this.upgrades[0].data.name}`, this.getUpgradeLevel(0), { sourceDomain: "orion" }),
                    flatContributor("orion.upg5", `Orion Upgrade — ${this.upgrades[5].data.name}`, 5 * this.getUpgradeLevel(5), { sourceDomain: "orion" }),
                    flatContributor("orion.upg3Mega4", `Orion Upgrade — ${this.upgrades[3].data.name} (Megafeather 5)`, 2 * this.getMegafeatherQuantity(4) * this.getUpgradeLevel(3), { sourceDomain: "orion" }),
                    flatContributor("orion.upg7Mega4", `Orion Upgrade — ${this.upgrades[7].data.name} (Megafeather 5)`, 4 * this.getMegafeatherQuantity(4) * this.getUpgradeLevel(7), { sourceDomain: "orion" }),
                ],
            },
        ];
        return createStatBreakdown({
            id: "orion.featherRate",
            name: "Orion Feather Rate",
            format: "number",
            suffix: " / sec",
            pools: [
                {
                    id: "orion.mega0Base",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "base",
                    contributors: [baseContributor("orion.mega0", "Megafeather — Megafeather #1", 1 + 9 * this.getMegafeatherQuantity(0), { sourceDomain: "orion" })],
                },
                {
                    id: "orion.earlyMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("orion.fountain", "Hole Fountain — Feather Rate", 1 + this.fountainWater0Upgrade18 / 100, { sourceDomain: "hole" }),
                        multiplierContributor("orion.crucible1", "Breeding Crucible — Feather Rate", 1 + 4 * this.petArenaCrucBonus1, { sourceDomain: "breeding" }),
                        multiplierContributor("orion.vault21", "Upgrade Vault — Feather Rate", 1 + this.vaultUpgrade21 / 100, { sourceDomain: "upgradeVault" }),
                        multiplierContributor("orion.meritocraty12", "Meritocracy — Clicker Rate", 1 + this.meritoBonus12 / 100, { sourceDomain: "meritocraty" }),
                        multiplierContributor("orion.gambit8", "Hole Gambit — Feather Rate", 1 + this.gambitBonus8 / 100, { sourceDomain: "hole" }),
                    ],
                },
                {
                    id: "orion.baseSumFactor",
                    label: "Base Feather Rate",
                    kind: "multiply",
                    subPools: baseSubPools,
                    contributors: [],
                },
                {
                    id: "orion.lateMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("orion.upg2", `Orion Upgrade — ${this.upgrades[2].data.name}`, 1 + 5 * this.getUpgradeLevel(2) / 100, { sourceDomain: "orion" }),
                        multiplierContributor("orion.upg4", `Orion Upgrade — ${this.upgrades[4].data.name}`, Math.pow(3 + 2 * this.getMegafeatherQuantity(6), this.getUpgradeLevel(4)), { sourceDomain: "orion" }),
                        multiplierContributor("orion.shinyFeathers", "Orion — Shiny Feathers", 1 + this.ownedShinyFeather * this.getUpgradeLevel(6) / 100, { sourceDomain: "orion", note: `${this.ownedShinyFeather} Shiny Feathers` }),
                    ],
                },
            ],
        });
    }

    // This rate is per second
    getFeatherRate(): number {
        return this.getFeatherRateBreakdown().value;
    }

    getUpgradeCost(index: number): number {
        const upgrade = this.upgrades.find(upgrade => upgrade.index == index);

        if (!upgrade) {
            return 0;
        }

        const menagerieCostReduction = index == 0 ? this.menagerieCostReduction : 1;

        if (index == 0) {
            return 1 / (1 + 10 * this.getUpgradeLevel(3) / 100) * (1 / (1 + 20 * this.getUpgradeLevel(7) / 100)) * (1 / (1 + this.getMegafeatherQuantity(2) * this.getUpgradeLevel(0) / 100)) * menagerieCostReduction * upgrade.data.x0 * upgrade.level * Math.pow(Math.max(1.05, upgrade.data.x1 - .025 * this.getMegafeatherQuantity(8)), upgrade.level);
        } else {
            return 1 / (1 + 10 * this.getUpgradeLevel(3) / 100) * (1 / (1 + 20 * this.getUpgradeLevel(7) / 100)) * (1 / (1 + this.getMegafeatherQuantity(2) * this.getUpgradeLevel(0) / 100)) * upgrade.data.x0 * Math.pow(upgrade.data.x1, upgrade.level);
        }
    }

    getNextGlobalBonusUpgrade(): {
        bonusIndex: number;
        cost: number;
        resourceBalance: number;
        canAfford: boolean;
    } {
        const bonusIndex = this.getUpgradeLevel(1) % this.bonuses.length;
        const cost = this.getUpgradeCost(1);

        return {
            bonusIndex,
            cost,
            resourceBalance: this.ownedFeather,
            canAfford: this.ownedFeather >= cost,
        };
    }

    getUpgradeLevel(index: number): number {
        return this.upgrades.find(upgrade => upgrade.index == index)?.level || 0;
    }

    getGlobalBonusMulti(): number {
        return 100 * this.getMegafeatherQuantity(1) + 100 * this.getMegafeatherQuantity(3) + 100 * this.getMegafeatherQuantity(5) 
            + 100 * this.getMegafeatherQuantity(7) + 100 * Math.min(1, this.getMegafeatherQuantity(9)) + 50 * Math.max(0, this.getMegafeatherQuantity(9) - 1);
    }

    getGlobalBonus(index: number): number {
        const bonus = this.bonuses.find(bonus => bonus.index == index);

        if (!bonus) return 0;

        return bonus.value * (1 + this.legendTalent26 / 100) * (1 + this.companionBonus51) * (1 + this.getGlobalBonusMulti() / 100) 
            * Math.max(0, Math.ceil((this.getUpgradeLevel(1) - bonus.index) / 6));
    }

    getMegafeatherQuantity(index: number): number {
        // If we don't own this megafeather yet, return 0
        if (index > this.ownedMegafeathers) {
            return 0;
        }

        // If this is the last megafeather, we can have multiples
        if (index == 9) {
            return this.ownedMegafeathers - 9;
        }

        // For everything else, quantity is simply 1.
        return 1;
    }
}

export const updateOrionGlobalBonus = (data: Map<string, any>) => {
    const orion = data.get("orion") as Orion;
    const companions = data.get("companions") as Companion[];
    const legendTalents = data.get("legendTalents") as LegendTalents;
    const menagerie = data.get("menagerie") as Menagerie;

    orion.companionBonus51 = getCompanionActiveBonus(companions, 51);
    orion.legendTalent26 = legendTalents.getBonusFromIndex(26);
    orion.menagerieCostReduction = 1 / (1 + menagerie.getBonusValue(16) / 100);

    return orion;
}

export const updateOrionFeatherRate = (data: Map<string, any>) => {
    const orion = data.get("orion") as Orion;
    const upgradeVault = data.get("upgradeVault") as UpgradeVault;
    const meritocraty = data.get("meritocraty") as Meritocraty;
    const hole = data.get("hole") as Hole;
    const breeding = data.get("breeding") as Breeding;

    orion.vaultUpgrade21 = upgradeVault.getBonusForId(21);
    orion.meritoBonus12 = meritocraty.getCurrentBonus(12);
    orion.gambitBonus8 = hole.gambit.getBonus(8);
    orion.fountainWater0Upgrade18 = hole.getFountainBonus(0, 18);
    orion.petArenaCrucBonus1 = breeding.getCrucibleBonus(1);

    return orion;
}
