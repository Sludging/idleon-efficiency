import { range } from "../../utility";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import { Item, ItemStat, StoneProps } from "../items";
import { EquipmentBonus, getEquipmentEffect, getItemEquipmentEffect } from "../equipment-effects";
import type { EquipmentProperty, PrimaryAttribute } from "../equipment-effects";
import type { Player } from "../player";
import { initEquipmentMetadataRepo } from "../data/EquipmentMetadataRepo";

const powerSuffixes = initEquipmentMetadataRepo()[0].data.powerSuffixes;

export interface AttributeObolModifier {
    talentPercent: number;
    superbitBonus: number;
}


export const obolExtraData: number[][][] = [
    [
        [264, 134, 1, 32],
        [330, 154, 0, 0],
        [398, 134, 2, 105],
        [466, 154, 0, 40],
        [532, 134, 1, 60],
        [286, 196, 0, 25],
        [346, 212, 0, 130],
        [450, 212, 0, 152],
        [512, 196, 0, 48],
        [274, 260, 1, 190],
        [398, 260, 3, 250],
        [522, 260, 1, 140],
        [346, 308, 0, 210],
        [450, 308, 0, 170],
        [286, 324, 0, 112],
        [330, 366, 0, 98],
        [466, 366, 0, 70],
        [512, 324, 0, 80],
        [264, 386, 1, 120],
        [398, 386, 2, 180],
        [532, 386, 1, 90],
    ],
    [
        [262, 132, 0, 60],
        [332, 128, 0, 250],
        [398, 134, 1, 200],
        [464, 128, 0, 350],
        [534, 132, 0, 100],
        [260, 200, 0, 1250],
        [324, 192, 2, 400],
        [398, 204, 3, 650],
        [472, 192, 2, 900],
        [536, 200, 0, 1500],
        [284, 262, 1, 1150],
        [356, 262, 3, 1200],
        [440, 262, 3, 2500],
        [512, 262, 1, 2000],
        [260, 324, 0, 2100],
        [324, 330, 2, 3000],
        [398, 322, 3, 5000],
        [472, 330, 2, 1750],
        [536, 324, 0, 400],
        [262, 388, 0, 160],
        [332, 394, 0, 875],
        [398, 392, 1, 700],
        [464, 394, 0, 470],
        [534, 388, 0, 80],
    ]
];

export enum ObolType {
    Circle = 0,
    Square = 1,
    Hexagon = 2,
    Sparkle = 3
}

export class Obol {
    type: ObolType
    lvlReq: number
    locked: boolean
    constructor(public item: Item, public position: number, isPlayer: boolean, type?: ObolType) {
        // If we don't already know the type in advance, figure it out from game data.
        if (type == undefined) {
            if (isPlayer) {
                this.type = obolExtraData[0][position][2]
                this.lvlReq = obolExtraData[0][position][3]
            }
            else {
                this.type = obolExtraData[1][position][2]
                this.lvlReq = obolExtraData[1][position][3]
            }
        }
        else {
            this.lvlReq = -1;
            this.type = type;
        }
        this.locked = item.internalName.includes("Locked")
    }

    getRarity = () => {
        switch (true) {
            case this.item.internalName.includes("Bronze"): return 0;
            case this.item.internalName.includes("Silver"): return 1;
            case this.item.internalName.includes("Gold"): return 2;
            case this.item.internalName.includes("Platinum"): return 3;
            case this.item.internalName.includes("Pink"): return 4;
            case this.item.internalName.includes("Void"): return 5;
            case this.item.internalName.includes("Granite"): return 6;
            case this.item.internalName.includes("Skeletal"): return 7;
            case this.item.internalName.includes("Frozen"): return 8;
            case this.item.internalName.includes("Slushy"): return 9;
            default: return -1;
        }
    }
}

export class ObolStats {
    stats: ItemStat[] = [];
    private properties = new Map<string, number>();
    private effects = new Map<string, number>();
    private miscMultiplier = 1;

    addStat = (newStat: ItemStat) => {
        const value = newStat.getValue();
        // Obols accept only positive complete item contributions, including upgrades.
        if (value <= 0) return;
        this.properties.clear();
        const effect = newStat.extra.replace(/_/g, " ").toUpperCase();
        const existing = this.stats.find(stat => newStat.extra === ''
            ? stat.extra === '' && stat.stoneName === newStat.stoneName
            : stat.extra.replace(/_/g, " ").toUpperCase() === effect);
        if (existing) {
            existing.value += value;
        } else {
            // Display rows hold the complete collection total, not a base/stone split.
            this.stats.push(new ItemStat(newStat.displayName, newStat.stoneName, value, newStat.extra));
        }
        const equipmentEffect = getItemEquipmentEffect(newStat.extra);
        if (equipmentEffect !== undefined) this.effects.set(equipmentEffect, (this.effects.get(equipmentEffect) ?? 0) + value);
    }

    updateMiscMultiplier(miscMultiplier: number): void {
        this.miscMultiplier = miscMultiplier;
    }

    updateProperties(
        modifiers: Readonly<Record<PrimaryAttribute, AttributeObolModifier>>,
        miscMultiplier: number,
    ): void {
        this.miscMultiplier = miscMultiplier;
        const properties = new Map<string, number>();
        for (const stat of this.stats) {
            if (stat.extra !== '') continue;
            let value = stat.getValue();
            const property = stat.stoneName;
            if (property === 'STR' || property === 'AGI' || property === 'WIS' || property === 'LUK') {
                const modifier = modifiers[property];
                // Obol attributes use their own talent and the 40% Superbit bonus, not equipment stamps.
                value *= 1 + (modifier.talentPercent + 40 * modifier.superbitBonus) / 100;
            } else if (property !== 'Accuracy') {
                // Native TotalStats applies Silver to non-attribute Obol stats; Accuracy is not an Obol stat key.
                value *= miscMultiplier;
            }
            properties.set(property, value);
        }
        this.properties = properties;
    }

    getProperty(property: EquipmentProperty): number {
        return this.properties.get(property) ?? 0;
    }

    getBonus(bonus: EquipmentBonus): number {
        const effect = getEquipmentEffect(bonus);
        return effect === undefined ? 0 : (this.effects.get(effect) ?? 0) * this.miscMultiplier;
    }
}

export class ObolsData extends Domain {
    playerObols: Obol[][] = [];
    playerStats: ObolStats[] = [];
    familyObols: Obol[] = [];
    familyStats: ObolStats = new ObolStats();
    upgradeTab: Obol[] = [];
    inventory: Map<ObolType, Obol[]> = new Map();
    private combinedStats = new Map<number, ObolStats>();

    getStats(playerID: number): ObolStats {
        return this.combinedStats.get(playerID)!;
    }

    updateCombinedStats(players: readonly Player[], miscMultiplier: number = 1): void {
        this.playerStats = this.playerObols.map(obols => this.calculateCollection(obols));
        this.familyStats = this.calculateCollection(this.familyObols);
        this.combinedStats.clear();
        for (let playerID = 0; playerID < this.playerStats.length; playerID++) {
            this.combinedStats.set(playerID, new ObolStats());
        }
        for (const player of players) {
            const combined = this.getStats(player.playerID);
            // Personal collection comes first. Each row then adds the complete family collection total.
            for (const stat of this.playerStats[player.playerID].stats) combined.addStat(stat);
            for (const stat of this.familyStats.stats) combined.addStat(stat);
            combined.updateMiscMultiplier(miscMultiplier);
        }
    }

    private calculateCollection(obols: readonly Obol[]): ObolStats {
        const result = new ObolStats();
        for (const obol of obols) {
            if (obol.locked || obol.item.internalName === 'Blank') continue;
            for (const stat of obol.item.itemStats) {
                if (stat.stoneName === 'Upgrade_Slots_Left' || stat.stoneName === 'Speed') continue;
                if (stat.stoneName !== 'Weapon_Power' || stat.extra !== '') {
                    result.addStat(stat);
                    continue;
                }
                // Named tool Obols retain their power family; ordinary Obols supply weapon power.
                let property = 'Weapon_Power';
                for (const family of powerSuffixes) {
                    if (family !== 'Dung' && obol.item.internalName.includes(family)) {
                        property = `${family}_Power`;
                        break;
                    }
                }
                if (property === 'Weapon_Power') {
                    if (obol.item.type === 'PICKAXE') property = 'Mining_Power';
                    else if (obol.item.type === 'HATCHET') property = 'Choppin_Power';
                }
                if (property === stat.stoneName) {
                    result.addStat(stat);
                } else {
                    result.addStat(new ItemStat(property.replace('_', ' '), property, stat.getValue()));
                }
            }
        }
        return result;
    }

    getRawKeys(): RawData[] {
        return [
            {key: "ObolEqO0_", perPlayer: true, default: []},
            {key: "ObolEqMAP_", perPlayer: true, default: []},
            {key: "ObolEqO1", perPlayer: false, default: []},
            {key: "ObolEqMAPz1", perPlayer: false, default: {}},
            {key: "ObolInvOr", perPlayer: false, default: {}},
            {key: "ObolInvMAP_", perPlayer: true, default: {}},
        ]
    }

    init(_allItems: Item[], charCount: number) {
        this.playerObols = Array.from({ length: charCount }, () => []);
        this.playerStats = this.playerObols.map(() => new ObolStats());
        this.familyObols = [];
        this.familyStats = new ObolStats();
        this.combinedStats.clear();
        for (let playerID = 0; playerID < charCount; playerID++) {
            this.combinedStats.set(playerID, new ObolStats());
        }
        return this;
    }

    parse(data: Map<string, any>): void {
        const obols = data.get(this.getDataKey()) as ObolsData;
        const charCount = data.get("charCount") as number;
        const allItems = data.get("itemsData") as Item[];

        // Some obol data has no "persistence", so we reset the previous data.
        obols.init(allItems, charCount);

        range(0, charCount).forEach((_, playerIndex) => {
            const playerObols = data.get(`ObolEqO0_${playerIndex}`) as string[];
            const playerObolsMods = data.get(`ObolEqMAP_${playerIndex}`) as Record<number, StoneProps>;
            const playerObolArray: Obol[] = [];
            playerObols.forEach((obol, obolIndex) => {
                const itemInfo = allItems.find(item => item.internalName == obol)?.duplicate() ?? Item.emptyItem(obol);
                if (!obol.includes("Locked") && obol != "Blank" && Object.keys(playerObolsMods).includes(obolIndex.toString())) {
                    itemInfo.addStone(playerObolsMods[obolIndex]);
                }
                playerObolArray.push(new Obol(itemInfo, obolIndex, true));
            });
            obols.playerObols[playerIndex] = playerObolArray;
        })

        const familyObols = data.get(`ObolEqO1`) as string[];
        const familyObolsMods = data.get('ObolEqMAPz1') as Record<number, StoneProps>;
        familyObols.forEach((obol, obolIndex) => {
            const itemInfo = allItems.find(item => item.internalName == obol)?.duplicate() ?? Item.emptyItem(obol);
            if (!obol.includes("Locked") && obol != "Blank" && Object.keys(familyObolsMods).includes(obolIndex.toString())) {
                itemInfo.addStone(familyObolsMods[obolIndex]);
            }
            obols.familyObols.push(new Obol(itemInfo, obolIndex, false))
        });

        const inventory = data.get(`ObolInvOr`) as Record<string, string>[];
        inventory.forEach((typeInventory, index) => {
            const tabModifications = data.get(`ObolInvMAP_${index}`) as Record<string, string>[];
            obols.inventory.set(index as ObolType, []);
            [...Object.entries(typeInventory)].forEach(([key, obol], obolIndex) => {
                if (key == "length") {  // ignore the length key, we don't care.
                    return;
                }
                const itemInfo = allItems.find(item => item.internalName == obol)?.duplicate() ?? Item.emptyItem(obol);
                if (!obol.includes("Locked") && obol != "Blank" && (tabModifications && Object.keys(tabModifications).includes(obolIndex.toString()))) {
                    itemInfo.addStone(tabModifications[obolIndex]);
                }
                obols.inventory.get(index)?.push(new Obol(itemInfo, -1, false, index as ObolType));
            })
        });
    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        obols: ObolsData;
    }

    interface CapabilityMap {
        "obols.combinedStats": ObolsData;
        "obols.properties": ObolsData;
    }
}

export const obolsCombinedStatsStep = defineStep({
    id: "obols.combinedStats",
    owner: "obols",
    requires: ["players.parsed", "menagerie.prepared"],
    run: (obols, deps) => {
        const miscMultiplier = deps.get("menagerie.prepared").silverJellyfishMiscMultiplier;
        obols.updateCombinedStats(deps.get("players.parsed"), miscMultiplier);
        return obols;
    },
});

export const obolsPropertiesStep = defineStep({
    id: "obols.properties",
    owner: "obols",
    requires: ["obols.combinedStats", "players.talentContexts", "gaming.core", "menagerie.prepared"],
    run: (obols, deps) => {
        const players = deps.get("players.talentContexts");
        const superbitBonus = Number(deps.get("gaming.core").isSuperbitPurchased(2));
        const miscMultiplier = deps.get("menagerie.prepared").silverJellyfishMiscMultiplier;
        for (const player of players) {
            obols.getStats(player.playerID).updateProperties({
                STR: { talentPercent: player.getTalentBonus(111), superbitBonus },
                AGI: { talentPercent: player.getTalentBonus(291), superbitBonus },
                WIS: { talentPercent: player.getTalentBonus(486), superbitBonus },
                LUK: { talentPercent: player.getTalentBonus(36), superbitBonus },
            }, miscMultiplier);
        }
        return obols;
    },
});

