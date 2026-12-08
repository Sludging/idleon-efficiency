import { Domain, RawData } from "../../base/domain";
import { defineStep } from "../../base/pipeline";
import { initSigilRepo, SigilBase } from "../../data/SigilRepo";
import { ImageData } from "../../imageData";
import { Item } from "../../items";
import { SigilModel } from "../../model/sigilModel";

export class Sigil {
    progress: number = 0
    boostLevel: number = -1;

    activePlayers: number = 0;

    artifactBoost: number = 0;

    canBeIonized: boolean = false;

    constructor(public index: number, public data: SigilModel) { }

    getImageData = (): ImageData => {

        return {
            location: `aSiga${this.index}`,
            width: 36,
            height: 36
        }
    }

    getBonus = (): number => {
        // If locked, no bonus.
        if (this.boostLevel < 0) {
            return 0;
        }

        let baseBoost = 1;
        switch (this.boostLevel) {
            // Unlocked
            case 0:
                baseBoost = this.data.unlockBonus;
                break;
            // Boosted
            case 1:
                baseBoost = this.data.boostBonus;
                break;
            // Ionized
            case 2:
                baseBoost = this.data.x2!
                break;
            // Ethereal
            case 3:
                baseBoost = this.data.x4!;
                break;
            // Eclectic
            case 4:
                baseBoost = this.data.x6!;
                break;
        }
        return baseBoost * (1 + this.artifactBoost);
    }

    getBonusText = (): string => {
        return this.data.desc.replace(/{/, this.getBonus().toString());
    }

    static fromBase = (data: SigilBase[]) => {
        return data.map(sigil => new Sigil(sigil.index, sigil.data));
    }
}


export class Sigils extends Domain {
    sigils: Sigil[] = [];

    chargeSpeed: number = 0;

    // "SigilBonusSpeed" == d
    setSigilSpeed = (achievBonus112: number, gemStoreBonus110: number, stampStampC12: number, vialBonus61: number, summoningBonus8: number, vialBonusTurtle: number) => {
        this.chargeSpeed = (1 + ((achievBonus112 + stampStampC12 + this.sigils[12].getBonus() + gemStoreBonus110 + vialBonus61) / 100)) * summoningBonus8 * (1 + vialBonusTurtle / 100);
    }

    getRawKeys(): RawData[] {
        return [
            {key: "CauldronP2W", perPlayer: false, default: []},
            {key: "CauldronJobs1", perPlayer: false, default: []},
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.sigils = Sigil.fromBase(initSigilRepo());

        return this;
    }

    parse(data: Map<string, any>): void {
        const sigils = data.get(this.getDataKey()) as Sigils;
        const cauldronP2w = data.get("CauldronP2W") as number[][];
        const cauldronJobs1 = data.get("CauldronJobs1") as number[];

        sigils.sigils.forEach(sigil => {
            sigil.boostLevel = cauldronP2w[4][1 + 2 * sigil.index]
            sigil.progress = cauldronP2w[4][2 * sigil.index]
        })

        // Reset active players to 0 before parse.
        sigils.sigils.forEach(sigil => sigil.activePlayers = 0);
        
        const jobsThatMatter = cauldronJobs1.slice(0, 11); // Only the first 11 character assignments contribute to Sigil progress.
        jobsThatMatter.forEach((job, _) => {
            const sigilIndex = Math.round(job) - 100;
            if (sigilIndex >= 0) {
                sigils.sigils[sigilIndex].activePlayers += 1;
            }
        })
    }
}

declare module "../../pipeline/capabilities" {
    interface DomainRegistry {
        sigils: Sigils;
    }

    interface CapabilityMap {
        "sigils.core": Sigils;
        "sigils.chargeSpeed": Sigils;
    }
}

export const sigilsCoreStep = defineStep({
    id: "sigils.core",
    owner: "sigils",
    requires: ["sailing.artifacts", "sneaking.parsed"],
    run: (sigils, deps) => {
        const artifactBonus = deps.get("sailing.artifacts").artifacts[16].getBonus();
        const canBeIonized = deps.get("sneaking.parsed").jadeUpgrades.find(upgrade => upgrade.data.name == "Ionized Sigils")?.purchased ?? false;
        sigils.sigils.forEach(sigil => {
            sigil.artifactBoost = artifactBonus;
            sigil.canBeIonized = canBeIonized;
        });

        return sigils;
    },
});

export const sigilsChargeSpeedStep = defineStep({
    id: "sigils.chargeSpeed",
    owner: "sigils",
    requires: [
        "sigils.core",
        "gems.parsed",
        "achievements.parsed",
        "stamps.settled",
        "alchemy.tomeBubbles",
        "summoning.core",
    ],
    run: (sigils, deps) => {
        const gemStore = deps.get("gems.parsed");
        const achievements = deps.get("achievements.parsed");
        const stampData = deps.get("stamps.settled");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const summoning = deps.get("summoning.core");

        const sigilAchiev = achievements[112].completed ? 20 : 0;
        const sigilGemBonus = (gemStore.purchases.find(purchase => purchase.no == 110)?.pucrhased ?? 0) * 20;
        const stampBonus = stampData[2]?.find(stamp => stamp.raw_name == "StampC12")?.getBonus() || 0;
        const vialBonus61 = alchemy.vials?.find(vial => vial.vialIndex == 61)?.getBonus() || 0;
        const turtleVialBonus = alchemy.getVialBonusForKey("6turtle");
        const summoningBonus = 1 + (summoning.summonBonuses?.find(bonus => bonus.data.bonusId == 8)?.getBonus() ?? 0) / 100;

        sigils.setSigilSpeed(sigilAchiev, sigilGemBonus, stampBonus, vialBonus61, summoningBonus, turtleVialBonus);

        return sigils;
    },
});
