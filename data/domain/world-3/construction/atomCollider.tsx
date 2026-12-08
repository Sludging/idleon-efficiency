import { AtomColliderBase, initAtomColliderRepo } from '../../data/AtomColliderRepo';
import { AtomColliderModel } from '../../model/atomColliderModel';
import { ImageData } from '../../imageData';
import { nFormatter, range } from '../../../utility';
import { Domain, RawData } from '../../base/domain';
import { defineStep } from '../../base/pipeline';
import { Item } from '../../items';
import { getStampBonusForKey } from '../../world-1/stamps';

export class Atom {
    level: number = 0;

    // Cost math related
    nenoBonus: number = 0;
    colliderBuildingLevel: number = 0;
    bubbleBonus: number = 0; // Y5
    meritBonus: number = 0;
    paletteBonus35: number = 0;
    grimoireBonus51: number = 0;
    compassBonus50: number = 0;
    bubbaBonus7: number = 0;

    superbit23MaxLevelBoost: number = 0;
    compass53MaxLevelBoost: number = 0;
    eventShop28MaxLevelBoost: number = 0;
    menagerie17MaxLevelBoost: number = 0;
    superbit21Discount: number = 0;
    stampDiscount: number = 0;

    constructor(public index: number, public data: AtomColliderModel) { }

    getMaxLevel = () => {
        return Math.round(20 + this.superbit23MaxLevelBoost + this.compass53MaxLevelBoost + this.eventShop28MaxLevelBoost + this.menagerie17MaxLevelBoost);
    }

    getBonus = (): number => {
        return this.level * this.data.bonusPerLv;
    }

    getCost = (level: number = this.level): number => {
        const bonusMath = 1 / (1 + (this.paletteBonus35 + this.stampDiscount + this.nenoBonus + this.superbit21Discount + this.grimoireBonus51 + this.compassBonus50 + this.bubbleBonus + (this.colliderBuildingLevel / 10) + this.meritBonus + this.bubbaBonus7) / 100);
        const baseMath = this.data.baseCost + (level * this.data.growthFactor);
        const exponentMath = Math.pow(this.data.baseExponent, level);
        const cost = bonusMath * baseMath * exponentMath;
        // Game only floors costs < 1 million, keeps decimals for larger costs
        return cost < 1e6 ? Math.floor(cost) : cost;
    }

    getCostToUnlock = () => {
        const bonusMath = (1 / (1 + (this.nenoBonus + this.bubbleBonus + (this.colliderBuildingLevel / 10)) / 100));
        return this.data.baseCost * bonusMath;
    }

    getCostToMaxLevel = () => {
        return range(this.level, this.getMaxLevel()).reduce((sum, level) => sum += this.getCost(level), 0);
    }

    getBonusText = () => {
        return this.data.desc.replace(/{/g, (this.level * this.data.bonusPerLv).toString());
    }

    getImageData = (): ImageData => {
        return {
            location: `Atom${this.index}`,
            height: 81,
            width: 100
        }
    }

    static fromBase = (data: AtomColliderBase[]) => {
        return data.map(atom => {
            switch (atom.index) {
                case 0: return new HydrogenAtom(atom.index, atom.data);
                case 5: return new CarbonAtom(atom.index, atom.data);
                case 7: return new OxygenAtom(atom.index, atom.data);
                case 8: return new FluorideAtom(atom.index, atom.data);
                default: return new Atom(atom.index, atom.data)
            }
        });
    }
}

export class HydrogenAtom extends Atom {
    // Stored in OptLacc[134] 
    daysSinceUpgrade: number = 0;
    override getBonus = (): number => {
        if (this.level == 0) {
            return 0;
        }

        return Math.min(90, this.level * this.data.bonusPerLv * this.daysSinceUpgrade);
    }
}

export class CarbonAtom extends Atom {
    wizardTowersOver50: number = 0;
    override getBonus = (): number => {
        if (this.level == 0) {
            return 0;
        }

        return 2 * this.wizardTowersOver50;
    }

    getExtraLevels = (): number => {
        return 2 * this.level;
    }

    override getBonusText = () => {
        return this.data.desc.replace(/{/g, (this.level * this.data.bonusPerLv).toString())
            .replace(/}/, this.getBonus().toString());
    }
}

export class FluorideAtom extends Atom {
    voidMeals: number = 0;
    override getBonus = (): number => {
        if (this.level == 0) {
            return 0;
        }
        return Math.pow(1 + (this.level * this.data.bonusPerLv) / 100, this.voidMeals);
    }

    override getBonusText = () => {
        return this.data.desc.replace(/{/g, (this.level * this.data.bonusPerLv).toString())
            .replace(/>/, nFormatter(Math.max(0, 100 * (this.getBonus() - 1)), "Big"));
    }
}

export class OxygenAtom extends Atom {
    override getBonusText = () => {
        return this.data.desc.replace(/{/g, (this.level * this.data.bonusPerLv).toString())
            .replace(/</, this.level.toString());
    }
}

export class AtomCollider extends Domain {
    particles: number = 0;
    atoms: Atom[] = Atom.fromBase(initAtomColliderRepo())

    static getParticleImageData = (): ImageData => {
        return {
            location: 'Particle',
            height: 29,
            width: 29
        }
    }

    getRawKeys(): RawData[] {
        return [
            {key: "Atoms", perPlayer: false, default: []},
            {key: "Divinity", perPlayer: false, default: []},
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        return this;
    }

    parse(data: Map<string, any>): void {
        const collider = data.get(this.getDataKey()) as AtomCollider;
        const atomsData = data.get("Atoms") as number[] || [];
        const divinityData = data.get("Divinity") as number[] || [];

        collider.atoms.forEach(atom => {
            atom.level = atomsData[atom.index] ?? 0;
        });

        collider.particles = divinityData[39];
    }
}

declare module '../../pipeline/capabilities' {
    interface DomainRegistry {
        collider: AtomCollider;
    }

    interface CapabilityMap {
        "collider.core": AtomCollider;
    }
}

export const atomColliderCoreStep = defineStep({
    id: "collider.core",
    owner: "collider",
    requires: [
        "cooking.parsed",
        "construction.parsed",
        "alchemy.core",
        "taskboard.parsed",
        "stamps.parsed",
        "grimoire.core",
        "compass.upgradeCosts",
        "bubba.core",
        "eventShop.parsed",
        "menagerie.prepared",
        "gaming.core",
    ],
    run: (collider, deps, context) => {
        const cooking = deps.get("cooking.parsed");
        const construction = deps.get("construction.parsed");
        const alchemy = deps.get("alchemy.core");
        const taskBoard = deps.get("taskboard.parsed");
        const stamps = deps.get("stamps.parsed");
        const grimoire = deps.get("grimoire.core");
        const compass = deps.get("compass.upgradeCosts");
        const bubba = deps.get("bubba.core");
        const eventShop = deps.get("eventShop.parsed");
        const menagerie = deps.get("menagerie.prepared");
        const gaming = deps.get("gaming.core");

        (collider.atoms[0] as HydrogenAtom).daysSinceUpgrade = context.optionListAccount[134] as number;
        (collider.atoms[5] as CarbonAtom).wizardTowersOver50 = construction.buildings.slice(9, 18).reduce((sum, tower) => sum += Math.max(0, tower.level - 50), 0);
        (collider.atoms[8] as FluorideAtom).voidMeals = cooking.meals.reduce((count, meal) => count += meal.level >= 30 ? 1 : 0, 0);

        const colliderBuildingLevel = construction.buildings.find(building => building.name == "Atom Collider")?.level ?? 0;
        const nenoBonus = collider.atoms[9].getBonus();
        const bubbleBonusY5 = alchemy.getBubbleBonusForKey("Y5");
        // Not using getBonus here since Lava says the bonus is 5 but it's really 7.
        const meritBonus = (taskBoard.merits.find(merit => merit.descLine1.includes("reduction in Atom Upgrade Costs"))?.level ?? 0) * 7;
        const stampBonus = getStampBonusForKey(stamps, "AtomCost");
        const paletteBonus35 = gaming.getPaletteBonus(35);
        const superbit21Discount = gaming.isSuperbitPurchased(21) ? 10 : 0;
        const superbit23MaxLevelBoost = gaming.isSuperbitPurchased(23) ? 10 : 0;
        const grimoireBonus51 = grimoire.getUpgradeBonus(51);
        const compassBonus50 = compass.getUpgradeBonus(50);
        const bubbaBonus7 = bubba.getGlobalBonus(7);
        const compass53MaxLevelBoost = compass.getUpgradeBonus(53);
        const eventShop28MaxLevelBoost = eventShop.isBonusOwned(28) ? 20 : 0;
        const menagerie17MaxLevelBoost = menagerie.getBonusValue(17);

        collider.atoms.forEach(atom => {
            atom.bubbleBonus = bubbleBonusY5;
            atom.colliderBuildingLevel = colliderBuildingLevel;
            atom.nenoBonus = nenoBonus;
            atom.meritBonus = meritBonus;
            atom.stampDiscount = stampBonus;
            atom.paletteBonus35 = paletteBonus35;
            atom.superbit21Discount = superbit21Discount;
            atom.superbit23MaxLevelBoost = superbit23MaxLevelBoost;
            atom.grimoireBonus51 = grimoireBonus51;
            atom.compassBonus50 = compassBonus50;
            atom.bubbaBonus7 = bubbaBonus7;
            atom.compass53MaxLevelBoost = compass53MaxLevelBoost;
            atom.eventShop28MaxLevelBoost = eventShop28MaxLevelBoost;
            atom.menagerie17MaxLevelBoost = menagerie17MaxLevelBoost;
        });

        return collider;
    },
});
