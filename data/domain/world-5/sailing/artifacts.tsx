import { lavaLog, nFormatter } from "../../../utility";
import { defineStep } from "../../base/pipeline";
import { ArtifactBase } from "../../data/ArtifactRepo";
import { ImageData } from "../../imageData";
import { SlabSovereigntyBonus } from "../../world-4/lab";
import { ArtifactModel } from "../../model/artifactModel";
import { Player } from "../../player";
import { getCogPlayerBuildSpeed } from "../../world-3/construction/playerBuildSpeed";
import { ClassIndex } from "../../talents";
import type { Summoning } from "../../world-6/summoning";
import { SkillsIndex } from "../../SkillsIndex";

export enum ArtifactStatus {
    Unobtained,
    Obtained,
    Ancient,
    Eldritch,
    Sovereign,
    Omnipotent,
    Transcendent,
    Verisimilitude,
}

export class Artifact {
    unlocked: boolean = false;
    status: ArtifactStatus = ArtifactStatus.Unobtained;

    constructor(public index: number, public data: ArtifactModel) { }

    static fromBase = (data: ArtifactBase[]): Artifact[] => {
        return data.map(artifact => {
            switch (artifact.index) {
                case 1:
                    return new ManekiKatArtifact(artifact.index, artifact.data);
                case 3:
                    return new FauxoryTuskArtifact(artifact.index, artifact.data);
                case 4:
                    return new GoldRelicArtifact(artifact.index, artifact.data);
                case 5:
                    return new GenieLampArtifact(artifact.index, artifact.data);
                case 2:
                case 10:
                case 18:
                case 20:
                    return new SlabInfluencedArtifact(artifact.index, artifact.data);
                case 11:
                    return new AshenUrnArtifact(artifact.index, artifact.data);
                case 12:
                    return new AmberiteArtifact(artifact.index, artifact.data);
                case 23:
                    return new WeatherbookArtifact(artifact.index, artifact.data);
                case 13:
                    return new TriagulonArtifact(artifact.index, artifact.data);
                case 27:
                    return new OperaMaskArtifact(artifact.index, artifact.data);
                case 29:
                    return new TheTrueLanternArtifact(artifact.index, artifact.data);
                case 25:
                    return new CrystalSteakArtifact(artifact.index, artifact.data);
                case 8:
                    return new FunHippoeteArtifact(artifact.index, artifact.data);
                case 33:
                    return new DeathskullArtifact(artifact.index, artifact.data);
                default: return new Artifact(artifact.index, artifact.data)
            }
        });
    }

    updateStatus = (artifactStatus: number) => {
        switch (artifactStatus) {
            case 1:
                this.status = ArtifactStatus.Obtained;
                break;
            case 2:
                this.status = ArtifactStatus.Ancient;
                break;
            case 3:
                this.status = ArtifactStatus.Eldritch;
                break;
            case 4:
                this.status = ArtifactStatus.Sovereign;
                break;
            case 5:
                this.status = ArtifactStatus.Omnipotent;
                break;
            case 6:
                this.status = ArtifactStatus.Transcendent;
                break;
            case 7:
                this.status = ArtifactStatus.Verisimilitude;
                break;
            default:
                // Account reloads must clear tiers that the new save does not own.
                this.status = ArtifactStatus.Unobtained;
                break;
        }
    }

    getImageData = (): ImageData => {
        return {
            location: `Arti${this.index}`,
            width: 22,
            height: 20,
        }
    }

    getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }

    getAncientBonus = () => {
        if (this.data.ancientBonus == "The artifact's main bonus is doubled!") {
            return this.data.qtyBonus;
        }
        return this.data.ancientBonusQty;
    }

    getEldritchBonus = () => {
        if (this.data.eldritchBonus == "The artifact's main bonus is tripled!") {
            return this.data.qtyBonus;
        }
        return this.data.eldritchBonusQty;
    }

    getSovereignBonus = () => {
        if (this.data.sovereignBonus == "The artifact's main bonus is quadrupled!") {
            return this.data.qtyBonus;
        }
        return this.data.sovereignBonusQty;
    }

    getOmnipotentBonus = () => {
        if (this.data.omnipotentBonus == "The artifact's main bonus is quintupled!") {
            return this.data.qtyBonus;
        }
        return this.data.omnipotentBonusQty;
    }

    /** Returns the tier-specific secondary quantity (`ArtifactBonus(index, 1)`), or 0 below Ancient. */
    getTierBonusQty = (): number => {
        switch (this.status) {
            case ArtifactStatus.Ancient:
                return this.data.ancientBonusQty ?? 0;
            case ArtifactStatus.Eldritch:
                return this.data.eldritchBonusQty ?? 0;
            case ArtifactStatus.Sovereign:
                return this.data.sovereignBonusQty ?? 0;
            case ArtifactStatus.Omnipotent:
                return this.data.omnipotentBonusQty ?? 0;
            case ArtifactStatus.Transcendent:
                return this.data.transcendentBonusQty ?? 0;
            case ArtifactStatus.Verisimilitude:
                return this.data.verisimilitudeBonusQty ?? 0;
            default:
                return 0;
        }
    }

    hasCalculatedBonus = () => {
        return this.data.bonus.includes("Total Bonus: ");
    }

    getCalculatedBonusText = () => {
        if (!this.hasCalculatedBonus()) {
            return "";
        }
        return this.data.bonus.split("Total Bonus: ")[1].trim().replace("}", nFormatter(this.getBonus(true)));
    }

    getBonusText = () => {
        if (this.hasCalculatedBonus()) {
            return this.data.bonus.split("Total Bonus: ")[0].replace("@", "").trim().replace("{", this.data.qtyBonus.toString())
        }
        return this.data.bonus.replace("{", this.data.qtyBonus.toString());
    }

    getBonusMultiplier = (): number => {
        // Artifact tiers scale the main quantity only when that tier's description says so.
        switch (this.status) {
            case ArtifactStatus.Ancient:
                return this.data.ancientBonus == "The artifact's main bonus is doubled!" ? 2 : 1;
            case ArtifactStatus.Eldritch:
                return this.data.eldritchBonus == "The artifact's main bonus is tripled!" ? 3 : 1;
            case ArtifactStatus.Sovereign:
                return this.data.sovereignBonus == "The artifact's main bonus is quadrupled!" ? 4 : 1;
            case ArtifactStatus.Omnipotent:
                return this.data.omnipotentBonus == "The artifact's main bonus is quintupled!" ? 5 : 1;
            case ArtifactStatus.Transcendent:
                return this.data.transcendentBonus == "The artifact's main bonus is sixtupled!" ? 6 : 1;
            case ArtifactStatus.Verisimilitude:
                return this.data.verisimilitudeBonus == "The artifact's main bonus is seventupled!" ? 7 : 1;
            default:
                return 1;
        }
    }

    getUnlockText = (): string => {
        switch (this.index) {
            case 30:
            case 31:
            case 32:
                return "Unlocked through Jade Emporium in W6"
            default:
                return "First unlock this artifact's island";
        }
    }
}

export class GoldRelicArtifact extends Artifact {
    getTierIncrement = (): number => {
        // Sailing's selector 1 uses Gold Relic's tier quantities, separate from its general artifact bonus.
        switch (this.status) {
            case ArtifactStatus.Ancient:
                return this.data.ancientBonusQty;
            case ArtifactStatus.Eldritch:
                return this.data.eldritchBonusQty ?? 0;
            case ArtifactStatus.Sovereign:
                return this.data.sovereignBonusQty ?? 0;
            case ArtifactStatus.Omnipotent:
                return this.data.omnipotentBonusQty ?? 0;
            case ArtifactStatus.Transcendent:
                return this.data.transcendentBonusQty ?? 0;
            case ArtifactStatus.Verisimilitude:
                return this.data.verisimilitudeBonusQty ?? 0;
            default:
                return 0;
        }
    }
}

export class GenieLampArtifact extends Artifact {
    sailingLevel: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return this.sailingLevel * this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }
}


export class SlabInfluencedArtifact extends Artifact {
    lootyCount: number = 0;
    mainframeBonus: number = 0;
    slabBonusMultiplier: number = 1;

    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            // Slab artifacts apply Mainframe and the complete account Slab multiplier before the floored item-count term.
            return this.data.qtyBonus
                * (1 + this.mainframeBonus / 100)
                * this.slabBonusMultiplier
                * Math.floor(Math.max(0, this.lootyCount - 500) / 10)
                * this.getBonusMultiplier();
        }

        return 0;
    }
}

export class ManekiKatArtifact extends Artifact {
    highestLevel: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return this.highestLevel * this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }
}

export class AshenUrnArtifact extends Artifact {
    highestLevel: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            const bonusCap = this.getBonusMultiplier();
            return Math.min(bonusCap, this.highestLevel) * this.data.qtyBonus;
        }

        return 0;
    }

    override getBonusMultiplier = (): number => {
        // Hard coded numbers because .. that's what Lava also did :facepalm:.
        if (this.status == ArtifactStatus.Ancient) {
            return 400;
        }
        if (this.status == ArtifactStatus.Eldritch) {
            return 600;
        }
        if (this.status == ArtifactStatus.Sovereign) {
            return 800;
        }
        if (this.status == ArtifactStatus.Omnipotent) {
            return 1000;
        }
        if (this.status == ArtifactStatus.Transcendent) {
            return 1200;
        }
        if (this.status == ArtifactStatus.Verisimilitude) {
            return 1400;
        }

        return 200;
    }

    override hasCalculatedBonus = () => {
        return true;
    }

    override getCalculatedBonusText = () => {
        return `+${this.getBonus(true).toString()}% Divinity Gain`;
    }
}

export class AmberiteArtifact extends Artifact {
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return this.data.qtyBonus * this.getBonusMultiplier();
        }
        return 0
    }
}

export class FauxoryTuskArtifact extends Artifact {
    sailingLevel: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return this.sailingLevel * this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }
}

export class WeatherbookArtifact extends Artifact {
    gamingLevel: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return this.gamingLevel * this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }
}

export class TriagulonArtifact extends Artifact {
    turkeyOwned: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return lavaLog(this.turkeyOwned) * this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }
}

export class OperaMaskArtifact extends Artifact {
    goldOwned: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return lavaLog(this.goldOwned) * this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }
}

export class TheTrueLanternArtifact extends Artifact {
    particlesOwned: number = 0;
    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return lavaLog(this.particlesOwned) * this.data.qtyBonus * this.getBonusMultiplier();
        }

        return 0;
    }
}

export class CrystalSteakArtifact extends Artifact {
    getBonusForPlayer = (player: Player, showUnobtained: boolean = false) => {
        if (!showUnobtained && this.status == ArtifactStatus.Unobtained) {
            return 0;
        }

        // Crystal Steak uses the selected character's class main stat in groups of 100.
        let mainStat = player.stats.luck;
        switch (player.getBaseClass()) {
            case ClassIndex.Warrior:
                mainStat = player.stats.strength;
                break;
            case ClassIndex.Archer:
                mainStat = player.stats.agility;
                break;
            case ClassIndex.Mage:
                mainStat = player.stats.wisdom;
                break;
        }

        return this.data.qtyBonus * Math.floor(mainStat / 100) * this.getBonusMultiplier();
    }

    override hasCalculatedBonus = () => {
        return true;
    }

    override getCalculatedBonusText = () => {
        return "Character-dependent bonus";
    }
}

export class FunHippoeteArtifact extends Artifact {
    constructionSpeed: number = 0;

    override getBonus = (showUnobtained: boolean = false) => {
        if (showUnobtained || this.status != ArtifactStatus.Unobtained) {
            return this.data.qtyBonus * lavaLog(this.constructionSpeed) * this.getBonusMultiplier();
        }

        return 0;
    }

    getBonusForPlayer = (player: Player, data: Map<string, any>, showUnobtained: boolean = false) => {
        if (!showUnobtained && this.status == ArtifactStatus.Unobtained) {
            return 0;
        }

        const players = data.get("players") as Player[];
        const summoning = data.get("summoning") as Summoning;
        // ArtifactBonus builds artifacts in index order; WinBonus(13) sees unbuilt ArtifactBonus(32) while constructing index 8.
        const winnerBonus13 = summoning.summonBonuses.find(bonus => bonus.index === 13)?.getBonusWithArtifactBonus(0) ?? 0;
        const constructionSpeed = players.reduce((total, targetPlayer) =>
            total + getCogPlayerBuildSpeed(targetPlayer, player, data, winnerBonus13), 0);
        return this.data.qtyBonus * lavaLog(constructionSpeed) * this.getBonusMultiplier();
    }
}

export class DeathskullArtifact extends Artifact {
    override getBonusText = () => {
        return "+1 Gallery Slot";
    }
}

export const sailingArtifactsStep = defineStep({
    id: "sailing.artifacts",
    owner: "sailing",
    requires: ["players.parsed", "cooking.parsed", "collider.parsed", "slab.parsed"],
    run: (sailing, deps) => {
        const players = deps.get("players.parsed");
        const cooking = deps.get("cooking.parsed");
        const collider = deps.get("collider.parsed");
        const slab = deps.get("slab.parsed");

        // Sailing related (parsed data)
        (sailing.artifacts[27] as OperaMaskArtifact).goldOwned = sailing.loot[0];

        // Skills related (parsed data)
        sailing.updateSailingLevelProjection(players);
        (sailing.artifacts[5] as GenieLampArtifact).sailingLevel = sailing.highestSailingLevel;
        (sailing.artifacts[3] as FauxoryTuskArtifact).sailingLevel = sailing.highestSailingLevel;
        (sailing.artifacts[23] as WeatherbookArtifact).gamingLevel = players.reduce(
            (highestLevel, player) => Math.max(highestLevel, player.skills.get(SkillsIndex.Gaming)?.level ?? 0),
            0,
        );

        // Slab related (parsed data)
        (sailing.artifacts[2] as SlabInfluencedArtifact).lootyCount = slab.rawObtainedCount;
        (sailing.artifacts[10] as SlabInfluencedArtifact).lootyCount = slab.rawObtainedCount;
        (sailing.artifacts[18] as SlabInfluencedArtifact).lootyCount = slab.rawObtainedCount;
        (sailing.artifacts[20] as SlabInfluencedArtifact).lootyCount = slab.rawObtainedCount;

        // Highest level (parsed data)
        const highestLevel = players.reduce((maxLevel, player) => (player.level > maxLevel ? player.level : maxLevel), 0);
        (sailing.artifacts[1] as ManekiKatArtifact).highestLevel = highestLevel;
        (sailing.artifacts[11] as AshenUrnArtifact).highestLevel = highestLevel;

        // Cooking related (parsed data)
        (sailing.artifacts[13] as TriagulonArtifact).turkeyOwned = cooking.meals[0].count;

        // Collider related (parsed data)
        (sailing.artifacts[29] as TheTrueLanternArtifact).particlesOwned = collider.particles;

        return sailing;
    },
});

export const sailingArtifactSlabBoostStep = defineStep({
    id: "sailing.artifactSlabBoost",
    owner: "sailing",
    requires: ["sailing.artifacts", "lab.network", "slab.core"],
    run: (sailing, deps) => {
        const lab = deps.get("lab.network");
        const slab = deps.get("slab.core");

        const mainframeBonus = lab.bonuses[15].active ? (lab.bonuses[15] as SlabSovereigntyBonus).getBonus() : 0;
        const slabBonusMultiplier = slab.getSlabBonusMultiplier();

        [2, 10, 18, 20].forEach(index => {
            const artifact = sailing.artifacts[index] as SlabInfluencedArtifact;
            artifact.mainframeBonus = mainframeBonus;
            artifact.slabBonusMultiplier = slabBonusMultiplier;
        });

        return sailing;
    },
});

export const sailingArtifactBuildSpeedStep = defineStep({
    id: "sailing.artifactBuildSpeed",
    owner: "sailing",
    requires: ["sailing.artifacts", "players.extraMaths"],
    run: (sailing, deps) => {
        const players = deps.get("players.extraMaths");

        // The account display uses finalized per-character rates; player-aware bonuses use their native build context instead.
        (sailing.artifacts[8] as FunHippoeteArtifact).constructionSpeed =
            players.reduce((total, player) => total + player.buildSpeed.value, 0);

        return sailing;
    },
});
