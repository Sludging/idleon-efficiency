import { round } from '../../../utility';
import { Domain, RawData } from '../../base/domain';
import { defineStep } from '../../base/pipeline';
import { initShrineRepo, ShrineBase } from '../../data/ShrineRepo';
import { ImageData } from '../../imageData';
import { Item } from '../../items';

export const ShrineConstants = {
    DmgShrine: 0,
    HpDefShrine: 1,
    CarryShrine: 3,
    DropRateShrine: 4,
    ExpShrine: 5,
    CrystalShrine: 6
}

export class Shrine {
    currentMap: number = 0;
    level: number = 0;
    accumulatedHours: number = 0;

    worldTour: boolean = false;
    artifactAcquired: boolean = false;
    cchizBonus: number = 0;

    constructor(public name: string, public boost: string, public initialBonus: number, public increment: number, public iconName: string) { }

    isShrineActive = (map: number | undefined = undefined) => {
        // If user has Moai Head, shrines are always active.
        if (this.artifactAcquired) {
            return true;
        }

        // if map is valid, and we are on the same map, shrine is active.
        if (map != undefined && map == this.currentMap) {
            return true;
        }

        // if map is valid and world tour is active, check if shrine in the same world.

        if (map != undefined && this.worldTour) {
            const playerWorld = Math.floor(map / 50);
            const shrineWorld = Math.floor(this.currentMap / 50);
            return playerWorld == shrineWorld;
        }

        return false;
    }

    getBonus = (map: number | undefined = undefined) => {
        if (!this.isShrineActive(map) || this.level == 0) {
            return 0;
        }

        return (1 + this.cchizBonus / 100) * (((this.level - 1) * this.increment) + this.initialBonus);
    }

    getMapIndependentBonus(): number {
        // Source 1.22: only Moai Head's permanent activation survives map-independent calculations.
        if (!this.artifactAcquired || !(this.level > 0.5)) {
            return 0;
        }

        return this.getBonus();
    }

    getBonusText = (map: number | undefined = undefined) => {
        const bonus = this.getBonus(map);
        return this.boost.split('.')[0].replace(/\+/g, round(bonus).toString());
    }

    getHourRequirement = () => {
        const shrineLevel = Math.max(this.level, 1);
        return Math.floor(20 * (shrineLevel - 1) + 6 * shrineLevel * Math.pow(1.63, shrineLevel - 1))
    }

    getImageData = (): ImageData => {
        return {
            location: this.iconName,
            width: 66,
            height: 66
        }
    }

    static fromBase = (data: ShrineBase[]) => {
        return data.map(shrine => new Shrine(shrine.data.name, shrine.data.desc, shrine.data.baseBonus, shrine.data.increment, `ConTowerB${18 + shrine.index}`))
    }
}

export class Shrines extends Domain {
    getRawKeys(): RawData[] {
        return [
            { key: "Shrine", perPlayer: false, default: [] }
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        return Shrine.fromBase(initShrineRepo());
    }

    parse(data: Map<string, any>): void {
        const shrineData = data.get(this.getDataKey()) as Shrine[];
        const rawData = data.get("Shrine") as number[][];

        rawData.forEach((shrine, index) => { // for each shrine
            shrineData[index].currentMap = shrine[0];
            shrineData[index].level = shrine[3];
            shrineData[index].accumulatedHours = shrine[4];
        });

    }

}

// shrine math: https://discord.com/channels/912156088873418792/912156088873418795/1068153373817327646

declare module '../../pipeline/capabilities' {
    interface DomainRegistry {
        shrines: Shrine[];
    }

    interface CapabilityMap {
        "shrines.core": Shrine[];
    }
}

export const shrinesCoreStep = defineStep({
    id: "shrines.core",
    owner: "shrines",
    requires: ["lab.network", "sailing.artifacts", "cards.core"],
    run: (shrines, deps) => {
        const lab = deps.get("lab.network");
        const sailing = deps.get("sailing.artifacts");
        const cards = deps.get("cards.core");

        // Source 1.22: Chaotic Chizoar adds five percentage points per native card level, without bonus amplification.
        const cchizBonus = 5 * cards.find((card) => card.id == "Boss3B")!.getLevels();
        const worldTour = lab.bonuses.find(bonus => bonus.name == "Shrine World Tour")?.active ?? false;
        const artifactAcquired = sailing.artifacts[0].getBonus() >= 1;
        shrines.forEach(shrine => {
            shrine.worldTour = worldTour;
            shrine.artifactAcquired = artifactAcquired;
            shrine.cchizBonus = cchizBonus;
        });

        return shrines;
    },
});
