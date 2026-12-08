import { Domain, RawData } from '../base/domain';
import { defineStep } from '../base/pipeline';
import { initSlabItemSortRepo } from '../data/SlabItemSortRepo';
import { Item } from '../items';
import { Lab } from '../world-4/lab';
import type { Sailing } from './sailing/sailing';
import type { SlabInfluencedArtifact } from './sailing/artifacts';
import { Sneaking } from '../world-6/sneaking';
import { ImageData } from "../imageData";
import { Meritocraty } from '../world-7/meritocraty';
import { LegendTalents } from '../world-7/legendTalents';
import { UpgradeVault } from '../upgradeVault';

declare module '../pipeline/capabilities' {
    interface DomainRegistry {
        slab: Slab;
    }
    interface CapabilityMap {
        "slab.core": Slab;
        "slab.display": Slab;
    }
}

export enum SlabBonusesText {
    TotalDamage = "Total Damage",
    DivinityPoints = "Divinity Points",
    SailingSpeed = "Sailing Speed",
    MoreBits = "Gaming Bits",
    JadeCoins = "Jade Coins",
    AllEssenceGain = "All Essences Gain"
}

export class SlabBonus {
    bonus: number = 0;
    icon: ImageData = {
        location: ``,
        width: 0,
        height: 0
    };

    constructor(public type: SlabBonusesText) { }
}

export class Slab extends Domain {
    obtainableItems: Item[] = [];
    // Keeping track of the raw number from cloudsave because it has fake items and therefore doesn't match up with our "realistic" obtainableItems array.
    rawObtainedCount: number = 0;
    rawObtainedItems: Set<string> = new Set();
    // Tracks filtered Slab items obtained in this save without mutating shared Item instances.
    obtainedItems: Set<string> = new Set();
    // Count every saved registration, including entries excluded from the displayed Slab.
    registeredItemCount: number = 0;

    hasObtainedItem = (internalName: string): boolean => {
        return this.rawObtainedItems.has(internalName);
    }

    isItemObtained = (internalName: string): boolean => {
        return this.obtainedItems.has(internalName);
    }
    // Keeping track of the max possible slab items to make it easy to display.
    obtainableCount: number = 0;

    bonuses: SlabBonus[] = [];

    private slabBonusMultiplier: number = 1;

    getSlabBonusMultiplier(): number {
        return this.slabBonusMultiplier;
    }
    getSpelunkingPowerBonus(mainframeBonusPercent: number, unlocked: boolean): number {
        if (!unlocked) {
            return 0;
        }

        const bonusLevels = Math.floor(Math.max(0, this.registeredItemCount - 1300) / 5);
        return 3 * (1 + mainframeBonusPercent / 100) * this.getSlabBonusMultiplier() * bonusLevels;
    }

    getJadeCoinsBonus(mainframeBonusPercent: number, unlocked: boolean): number {
        if (!unlocked) {
            return 0;
        }

        const bonusLevels = Math.floor(Math.max(0, this.registeredItemCount - 1000) / 10);
        return 5 * (1 + mainframeBonusPercent / 100) * this.getSlabBonusMultiplier() * bonusLevels;
    }

    getAllEssenceGainBonus(mainframeBonusPercent: number, unlocked: boolean): number {
        if (!unlocked) {
            return 0;
        }

        const bonusLevels = Math.floor(Math.max(0, this.registeredItemCount - 1000) / 10);
        return 3 * (1 + mainframeBonusPercent / 100) * this.getSlabBonusMultiplier() * bonusLevels;
    }


    updateCalculationState(
        meritocraty: Readonly<Meritocraty>,
        legendTalents: Readonly<LegendTalents>,
        upgradeVault: Readonly<UpgradeVault>,
    ): void {
        // Multi Meritocracy, Legend Talents, and Super Slab multiply every Slab bonus.
        this.slabBonusMultiplier = (1 + meritocraty.getCurrentBonus(23) / 100)
            * (1 + legendTalents.getBonusFromIndex(28) / 100)
            * (1 + upgradeVault.getBonusForId(74) / 100);
    }

    updateBonusDisplay(
        sneaking: Readonly<Sneaking>,
        sailing: Readonly<Sailing>,
        lab: Readonly<Lab>,
    ): void {
        this.bonuses.forEach(bonus => {
            switch (bonus.type) {
                case SlabBonusesText.AllEssenceGain:
                    bonus.bonus = this.getAllEssenceGainBonus(
                        lab.bonuses[15].getBonus(),
                        sneaking.jadeUpgrades.find(upgrade => upgrade.index === 18)!.purchased,
                    );
                    bonus.icon = {
                        location: 'Slab5',
                        width: 22,
                        height: 20,
                    };
                    break;
                case SlabBonusesText.DivinityPoints:
                    bonus.bonus = (sailing.artifacts[18] as SlabInfluencedArtifact).getBonus();
                    bonus.icon = (sailing.artifacts[18] as SlabInfluencedArtifact).getImageData();
                    bonus.icon.width = 22;
                    bonus.icon.height = 20;
                    break;
                case SlabBonusesText.JadeCoins:
                    bonus.bonus = this.getJadeCoinsBonus(
                        lab.bonuses[15].getBonus(),
                        sneaking.jadeUpgrades.find(upgrade => upgrade.index === 17)!.purchased,
                    );
                    bonus.icon = {
                        location: 'Slab4',
                        width: 22,
                        height: 20,
                    };
                    break;
                case SlabBonusesText.MoreBits:
                    bonus.bonus = (sailing.artifacts[20] as SlabInfluencedArtifact).getBonus();
                    bonus.icon = (sailing.artifacts[20] as SlabInfluencedArtifact).getImageData();
                    bonus.icon.width = 22;
                    bonus.icon.height = 20;
                    break;
                case SlabBonusesText.SailingSpeed:
                    bonus.bonus = (sailing.artifacts[10] as SlabInfluencedArtifact).getBonus();
                    bonus.icon = (sailing.artifacts[10] as SlabInfluencedArtifact).getImageData();
                    bonus.icon.width = 22;
                    bonus.icon.height = 20;
                    break;
                case SlabBonusesText.TotalDamage:
                    bonus.bonus = (sailing.artifacts[2] as SlabInfluencedArtifact).getBonus();
                    bonus.icon = (sailing.artifacts[2] as SlabInfluencedArtifact).getImageData();
                    bonus.icon.width = 22;
                    bonus.icon.height = 20;
                    break;
            }
        });
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Cards1", perPlayer: false, default: [] }
        ]
    }

    init(allItems: Item[], _charCount: number) {
        this.registeredItemCount = 0;
        this.obtainableItems = allItems.filter(item => item.data.slabSort != undefined);

        // Sort all items based on slab sort to match up the game better.
        this.obtainableItems.sort((item1, item2) => {
            const item1Order = slabOrderByItem.get(item1.internalName) ?? 0;
            const item2Order = slabOrderByItem.get(item2.internalName) ?? 0;
            return item1Order > item2Order ? 1 : -1;
        });

        return this;
    }

    parse(data: Map<string, any>): void {
        const slab = data.get(this.getDataKey()) as Slab;
        const rawItems = data.get("Cards1") as string[];
        slab.registeredItemCount = rawItems.length;
        slab.rawObtainedItems = new Set(rawItems.filter((item): item is string => typeof item === 'string'));

        // Clean up items that shouldn't be here, happens on older profiles.
        const lootedInfo = rawItems.filter(item => item && typeof item === 'string').filter(item =>
            item != "null" &&
            item.indexOf("Cards") == -1 &&
            item.indexOf("SailTr") == -1 &&
            item != "Bits" &&
            item.indexOf("Spice") == -1
        )
        const lootedSet = new Set(lootedInfo);
        slab.obtainedItems = lootedSet;

        const obtainableNames = new Set(slab.obtainableItems.map(item => item.internalName));

        // All Items doesn't contain certain things that don't naturally drop (refinery books / anvil recipes etc). So add them in as fake items
        lootedInfo.forEach(looted => {
            if (!obtainableNames.has(looted) && slabOrderByItem.has(looted)) {
                slab.obtainableItems.push(Item.emptyItem(looted));
                obtainableNames.add(looted);
            }
        })

        // Keep track of raw data for easy access in the UI and maths.
        slab.rawObtainedCount = lootedInfo.length;
        slab.obtainableCount = slabItems.length;

        slab.bonuses = [];
        Object.values(SlabBonusesText).forEach((key, _) => {
            slab.bonuses.push(new SlabBonus(key));
        });
    }
}

export const slabItems = initSlabItemSortRepo().map(slabItem => {
    return {
        item: slabItem.data.item.item,
        order: slabItem.data.order,
    }
});

const slabOrderByItem = new Map(slabItems.map(entry => [entry.item, entry.order]));

export const slabCoreStep = defineStep({
    id: "slab.core",
    owner: "slab",
    requires: ["meritocraty.core", "legendTalents.core", "upgradeVault.parsed"],
    run: (slab, deps) => {
        slab.updateCalculationState(
            deps.get("meritocraty.core"),
            deps.get("legendTalents.core"),
            deps.get("upgradeVault.parsed"),
        );
        return slab;
    },
});

export const slabDisplayStep = defineStep({
    id: "slab.display",
    owner: "slab",
    requires: ["slab.core", "sneaking.parsed", "sailing.core", "lab.settled"],
    run: (slab, deps) => {
        slab.updateBonusDisplay(
            deps.get("sneaking.parsed"),
            deps.get("sailing.core"),
            deps.get("lab.settled"),
        );
        return slab;
    },
});

export const customHandCraftedListOfUnobtainableItems = [
    "Godshard",
    "GodshardBar",
    "EquipmentShirts7",
    "EquipmentPants7",
    "EquipmentPants13",
    "EquipmentRings4",
    "EquipmentRings5",
    "EquipmentRings8",
    "EquipmentRings9",
    "EquipmentRings10",
    "EquipmentRingsFishing1",
    "EquipmentRingsFishing2",
    "EquipmentRingsFishing3",
    "EquipmentToolsHatchet10",
    "IceMountains2",
    "EquipmentSmithingTabs6",
    "StampB28",
    "StampB29",
    "StampB32",
    "StampB33",
    "StampB35",
    "StampC13",
    "StampC17",
    "InvBag9",
    "Line4",
    "Line9",
    "Line14",
    "Weight14",
    "Weight9",
    "DungWeaponWandE5",
    "DungWeaponWandF1",
    "DungWeaponWandF2",
    "DungWeaponWandF3",
    "DungWeaponWandF4",
    "DungWeaponWandF5",
    "DungWeaponPunchE5",
    "DungWeaponPunchF1",
    "DungWeaponPunchF2",
    "DungWeaponPunchF3",
    "DungWeaponPunchF4",
    "DungWeaponPunchF5",
    "DungWeaponSwordE5",
    "DungWeaponSwordF1",
    "DungWeaponSwordF2",
    "DungWeaponSwordF3",
    "DungWeaponSwordF4",
    "DungWeaponSwordF5",
    "DungWeaponBowE5",
    "DungWeaponBowF1",
    "DungWeaponBowF2",
    "DungWeaponBowF3",
    "DungWeaponBowF4",
    "DungWeaponBowF5",
    "DungEquipmentHats4",
    "DungEquipmentShirt4",
    "DungEquipmentPants4",
    "DungEquipmentShoes4",
    "DungEquipmentPendant4",
    "DungEquipmentRings4",
    "TalentPoint5",
    "Quest31",
    "EquipmentShoes2",
    "EquipmentCape7",
    "Trophy7",
];
