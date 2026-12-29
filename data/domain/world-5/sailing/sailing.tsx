import { initArtifactRepo } from "../../data/ArtifactRepo";
import { initIslandInfoRepo, IslandInfoBase } from "../../data/IslandInfoRepo";
import { CaptainBonusBase, initCaptainBonusRepo } from '../../data/CaptainBonusRepo';
import { CaptainBonusModel } from '../../model/captainBonusModel';
import { ImageData } from "../../imageData";
import { IslandInfoModel } from "../../model/islandInfoModel";
import { Artifact, SlabInfluencedArtifact } from "./artifacts";
import { Player } from "../../player";
import { ClassIndex, Talent } from "../../talents";
import { range } from "../../../utility";
import { SkillMastery } from "../../world-4/rift";
import { SkillsIndex } from "../../SkillsIndex";
import { TotalizerBonus } from "../../world-3/worship";
import { Domain, RawData } from "../../base/domain";
import { defineStep } from "../../base/pipeline";
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    sumContributors,
    type ContributionPool,
    type StatBreakdown,
} from "../../base/statBreakdown";
import { Item } from "../../items";
import type { Gaming } from "../gaming";
import type { Slab } from "../slab";
import type { Lab } from "../../world-4/lab";
import type { MenageriePreparedOutput } from "../../menagerie";
import { getCompanionActiveBonus } from "../../companions";

declare module "../../pipeline/capabilities" {
    interface DomainRegistry {
        sailing: Sailing;
    }
    interface CapabilityMap {
        "sailing.artifacts": Sailing;
        "sailing.artifactSlabBoost": Sailing;
        "sailing.core": Sailing;
        "sailing.artifactBuildSpeed": Sailing;
        "sailing.speed": Sailing;
        "sailing.captainExperience": Sailing;
    }
}

// "Captains": [
//     [0,0,-1,3,6.75,2,0],
//     [0,1,-1,4,259.25,6,0],

// [3] == level
// [0] == Trait1?
// [1] == Trait2?
// [5] == Base of trait 1
// [6] == Base of trait 2

const captainBonuses = initCaptainBonusRepo();

export enum IslandStatus {
    Discoverd,
    Hidden,
}

export class CaptainTrait {
    bonus: CaptainBonusModel;
    traitIndex: number;
    constructor(bonus: CaptainBonusBase, public baseValue: number, public currentBonus: number) {
        this.bonus = bonus.data;
        this.traitIndex = bonus.index;
    }

    getBonusText = (includeBase: boolean = true) => {
        return `+${this.currentBonus}%${includeBase ? `(${this.baseValue})` : ""}`;
        //return this.bonus.bonus.replace("{", this.currentBonus.toString());   
    }

    getImageData = () => {
        return {
            location: `SailTra${this.traitIndex}`,
            width: 28,
            height: 23
        }
    }

    static getLootImageData = () => {
        return {
            location: `SailTra1`,
            width: 28,
            height: 23
        }
    }

    static getSpeedImageData = () => {
        return {
            location: `SailTra0`,
            width: 28,
            height: 23
        }
    }
}

export class Captain {
    traits: CaptainTrait[] = [];

    // bonusValues is array of traits, each array holds another array of [traitIndex, bonusValue].
    constructor(public index: number, public level: number, public currentXP: number, traitInfo: number[][], public tier: number) {
        // If base value is 0, there's no trait.
        traitInfo.forEach(([traitIndex, baseValue]) => {
            if (traitIndex > -1) {
                this.traits.push(new CaptainTrait(captainBonuses[traitIndex], baseValue, baseValue * this.level));
            }
        })
    }

    getExpForNextLevel = () => {
        const firstMath = 9 + Math.pow(this.level, 3);
        const secondMath = Math.pow(1.5, this.level);
        return firstMath * secondMath * Math.pow(1.5, Math.max(this.level - 10, 0));
    }

    getLootBonus = () => {
        return 0;
    }

    getTraitBonus = (traitIndex: number): number => {
        return this.traits
            .filter(trait => trait.traitIndex === traitIndex)
            .reduce((sum, trait) => sum + trait.currentBonus, 0);
    }
}

// [1,1,0,10,89.07241619351657,10],
// [2,3,0,10,637.2757311515547,17],
// [0,0,0,9,15.931893278788872,16],
// [3,3,0,12,637.2757311515547,19],
// [-1,-1,-1,5,0,9]

export enum BoatUpgradeType {
    Loot = 0,
    Speed = 1
}
export class Boat {
    sigilBonus: number = 0;
    genieLampBonus: number = 0;
    holeLampBonus: number = 0;
    unendingSearchBonus: number = 0;
    daveyJonesBonus: number = 1;
    daveyJonesResearchBonus: number = 1;
    arcadeBonus: number = 0;
    activeEnderCaptains: number = 0;
    menagerieMultiplier: number = 1;
    vaultLootBonus: number = 0;
    companionLootMultiplier: number = 1;
    sushiLootBonus: number = 0;
    fountainLootBonus: number = 0;

    speed: number = 0;

    // Helper values.
    speedBaseMath = 0;
    speedBaseMathWithoutStarSign = 0;
    speedBaseMathWithSilkrode = 0;
    speedMultiplierBreakdown: StatBreakdown = createStatBreakdown({
        id: "sailing.boatSpeedMultiplier",
        name: "Boat Speed Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [],
    });
    speedMultiplierBreakdownWithoutStarSign: StatBreakdown = createStatBreakdown({
        id: "sailing.boatSpeedMultiplier",
        name: "Boat Speed Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [],
    });
    speedMultiplierBreakdownWithSilkrode: StatBreakdown = createStatBreakdown({
        id: "sailing.boatSpeedMultiplier",
        name: "Boat Speed Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [],
    });
    minTravelTime = 120;

    constructor(public index: number, public assignIsland: Island | undefined, public distanceTravelled: number, public lootUpgrades: number, public speedUpgrades: number, public captain: Captain | undefined, public routeState: number = 0) { }
    isUndeadBattalionQualified(): boolean {
        return this.lootUpgrades + this.speedUpgrades >= 400;
    }


    getSpeedUpgradeType = () => {
        if (this.index < 2) {
            return this.index;
        }
        if (this.index < 5) {
            return 1 + 2 * (this.index - 2)
        }

        return Math.min(30, 2 * (this.index - 4));
    }

    getLootUpgradeType = () => {
        if (this.index < 4) {
            return 0;
        }

        return Math.min(30, 1 + 2 * (this.index - 4));
    }

    getUpgradeCostTillLevel = (type: BoatUpgradeType, targetLevel: number) => {
        const currentUpgradeLevel = type == BoatUpgradeType.Loot ? this.lootUpgrades : this.speedUpgrades;
        return range(currentUpgradeLevel, targetLevel).reduce((sum, level) => sum += this.getUpgradeCost(type, level), 0);
    }

    getUpgradeCost = (type: BoatUpgradeType, targetLevel?: number) => {
        const lootType = type == BoatUpgradeType.Loot ? this.getLootUpgradeType() : this.getSpeedUpgradeType();
        // Taking a page out of Lava's book, ternary operator FTW.
        const currentUpgradeLevel = targetLevel ? targetLevel : type == BoatUpgradeType.Loot ? this.lootUpgrades : this.speedUpgrades;

        if (lootType == 0) {
            return Math.round((5 + 4 * currentUpgradeLevel) * Math.pow(1.17 - .12 * currentUpgradeLevel / (currentUpgradeLevel + 200), currentUpgradeLevel));
        }

        if (lootType % 2 == 1) {
            return Math.round((5 + 2 * currentUpgradeLevel) * Math.pow(1.15 - .1 * currentUpgradeLevel / (currentUpgradeLevel + 200), currentUpgradeLevel))
        }

        return Math.round((2 + currentUpgradeLevel) * Math.pow(1.12 - .07 * currentUpgradeLevel / (currentUpgradeLevel + 200), currentUpgradeLevel));
    }

    getLootValue = (
        { lootUpgrades = this.lootUpgrades, includeCaptain = true }
            : { lootUpgrades?: number, includeCaptain?: boolean } = {}
    ) => {
        // Check if captain is boosting the value.
        const captainBonus = includeCaptain ?
            this.captain?.traits.filter(trait => trait.bonus.bonus.includes("Loot Value")).reduce((sum, trait) => sum += trait.currentBonus, 0) ?? 0
            : 0;

        const baseLoot = 5 + (2 + Math.pow(Math.floor(lootUpgrades / 8), 2)) * lootUpgrades;
        const additiveLootBonus = this.sigilBonus + (this.genieLampBonus
            + (25 * Math.min(30, this.activeEnderCaptains) + (this.arcadeBonus + this.vaultLootBonus)));
        const lootMultiplier = (1 + additiveLootBonus / 100)
            * (1 + this.unendingSearchBonus / 100)
            * (1 + this.holeLampBonus / 100)
            * this.companionLootMultiplier
            * (1 + this.sushiLootBonus / 100)
            * (1 + this.fountainLootBonus / 100)
            * this.menagerieMultiplier;
        return baseLoot * (1 + captainBonus / 100) * this.daveyJonesBonus * lootMultiplier;
    }

    getSpeedBreakdown = (
        { starSignEquipped, silkRodeEquipped, speedUpgrades = this.speedUpgrades, includeCaptain = true, islandBound = false }
            : { starSignEquipped: boolean, silkRodeEquipped: boolean, speedUpgrades?: number, includeCaptain?: boolean, islandBound?: boolean } = { starSignEquipped: false, silkRodeEquipped: false, speedUpgrades: this.speedUpgrades, includeCaptain: true, islandBound: false }
    ): StatBreakdown => {
        const captainBonus = includeCaptain ?
            this.captain?.traits.filter(trait => trait.bonus.bonus.includes("Boat Speed")).reduce((sum, trait) => sum += trait.currentBonus, 0) ?? 0
            : 0;
        const firstMath = (10 + (5 + Math.pow(Math.floor(speedUpgrades / 7), 2)) * speedUpgrades);
        const multiplierBreakdown = starSignEquipped
            ? (silkRodeEquipped ? this.speedMultiplierBreakdownWithSilkrode : this.speedMultiplierBreakdown)
            : this.speedMultiplierBreakdownWithoutStarSign;

        const pools: ContributionPool[] = [
            {
                id: `sailing.boat.${this.index}.speed.base`,
                label: "Boat Base Speed",
                kind: "base",
                contributors: [
                    baseContributor(
                        `sailing.boat.${this.index}.speed.level`,
                        `Boat #${this.index + 1} Speed Upgrades`,
                        firstMath,
                        { sourceDomain: "sailing", note: `Lv ${speedUpgrades}` },
                    ),
                ],
            },
        ];

        if (includeCaptain) {
            pools.push({
                id: `sailing.boat.${this.index}.speed.captain`,
                label: "Captain",
                kind: "multiply",
                contributors: [
                    multiplierContributor(
                        `sailing.boat.${this.index}.speed.captainTraits`,
                        "Captain Boat Speed Traits",
                        1 + captainBonus / 100,
                        { sourceDomain: "sailing" },
                    ),
                ],
            });
        }

        if (multiplierBreakdown.pools.length > 1) {
            pools.push(...multiplierBreakdown.pools.slice(1));
        }

        if (islandBound && this.assignIsland && this.routeState == 0) {
            pools.push({
                id: `sailing.boat.${this.index}.speed.islandCap`,
                label: "Minimum Travel Time Cap",
                kind: "clamp",
                max: (this.assignIsland.data.distance * 60) / this.minTravelTime,
                transformLabel: "Minimum Travel Time Cap",
                contributors: [],
            });
        }

        return createStatBreakdown({
            id: `sailing.boat.${this.index}.speed`,
            name: `Boat #${this.index + 1} Speed`,
            format: "number",
            pools,
        });
    }

    getSpeedValue = (
        { starSignEquipped, silkRodeEquipped, speedUpgrades = this.speedUpgrades, includeCaptain = true, islandBound = false }
            : { starSignEquipped: boolean, silkRodeEquipped: boolean, speedUpgrades?: number, includeCaptain?: boolean, islandBound?: boolean } = { starSignEquipped: false, silkRodeEquipped: false, speedUpgrades: this.speedUpgrades, includeCaptain: true, islandBound: false }
    ) => {
        return this.getSpeedBreakdown({ starSignEquipped, silkRodeEquipped, speedUpgrades, includeCaptain, islandBound }).value;
    }

    getCloudDiscoverBonus = (captain: Captain | undefined = this.captain): number => {
        const cloudTrait = captain?.getTraitBonus(2) ?? 0;
        return 1 + cloudTrait / 100;
    }
}

export class Island {
    artifacts: Artifact[] = [];
    status: IslandStatus = IslandStatus.Hidden;
    discoverProgress: number = -1;
    unlocked: boolean = true;
    captainExpMultiplier: number = 1;

    constructor(public index: number, public data: IslandInfoModel) {
        if (this.index == 15) this.unlocked = false;
    }

    getCaptainExpPerTrip(): number {
        return this.data.expPerTrip * this.captainExpMultiplier;
    }

    getImageData = (): ImageData => {
        return {
            location: `SailIsland${this.index}`,
            height: 20,
            width: 20,
        }
    }

    static fromBase = (data: IslandInfoBase[]): Island[] => {
        return data.map(island => new Island(island.index, island.data));
    }

    getUnlockText = (): string => {
        switch (this.index) {
            case 15:
                return "Beat the first Spelunking boss in W7";
            default:
                return "Should be unlocked already";
        }
    }
}

export class Ship {
    lootLevel: number = 0;
    speedLevel: number = 0;
}

// Sailing: [
//    [-1,-1,-1,-1,3000,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//    [660.9760136675222,176.57040000000018,3.8640000000000043,151.72152500000084,313.4682,23.24000000000001,-0.01,5512.430243750001,40.99,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01,-0.01],
//    [5,5],
//    [1,1,2,1,1,1,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]]


export class Sailing extends Domain {
    artifacts: Artifact[] = Artifact.fromBase(initArtifactRepo());
    islands: Island[] = Island.fromBase(initIslandInfoRepo());
    boats: Boat[] = [];
    daveyJonesAccountBonus: number = 1;
    captains: Captain[] = [];
    shopCaptains: Captain[] = [];
    loot: number[] = [];

    maxChests: number = 5;
    captainsUnlocked = 1;
    shopCaptainUnlocked = 1;
    boatsUnlocked = 1;

    shinyMinSpeedBonus: number = 0;

    starSignInfinity: boolean = false;
    captainExpMultiplierBreakdown: StatBreakdown = createStatBreakdown({
        id: "sailing.captainExpMultiplier",
        name: "Captain EXP Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [],
    });
    starSignUnlocked: boolean = false;
    highestSailingPlayerName: string = '';
    highestSailingLevel: number = 0;

    enderCaptainUnlocked: boolean = false;
    achievement300Completed: boolean = false;
    arrowheadTierBonus: number = 0;
    eldritchUnlocked: boolean = false;
    sovereignUnlocked: boolean = false;
    omnipotentUnlocked: boolean = false;
    transcendentUnlocked: boolean = false;
    verisimilitudeUnlocked: boolean = false;
    unendingSearchBonus: number = 0;
    ancientOddPerIsland: number = 960;
    ancientArtiPct: number = 0;
    private researchExpSlabBonus: number = 0;
    private mineheadDamageSailingLevel = 0;
    private nightmarinerExcessLevels: number = 0;
    private nightmarinerUnlocked: boolean = false;

    updateSailingLevelProjection(players: readonly Player[]): void {
        // Sailing is shared; use the highest saved level. Equal levels keep roster order.
        this.highestSailingPlayerName = '';
        this.highestSailingLevel = 0;
        let highestPlayer: Player | undefined;
        for (const player of players) {
            const sailingLevel = player.skills.get(SkillsIndex.Sailing)?.level ?? 0;
            if (highestPlayer === undefined || sailingLevel > this.highestSailingLevel) {
                highestPlayer = player;
                this.highestSailingPlayerName = player.playerName;
                this.highestSailingLevel = sailingLevel;
            }
        }
    }

    updateNightmarinerInputs(menagerie: Readonly<MenageriePreparedOutput>): void {
        this.nightmarinerUnlocked = menagerie.unlocks[13].owned;
        this.nightmarinerExcessLevels = 0;
        // Nightmariner counts only the first 20 boats and levels above 600.
        for (let index = 0; index < Math.min(20, this.boats.length); index++) {
            const boat = this.boats[index];
            this.nightmarinerExcessLevels += Math.max(0, boat.lootUpgrades + boat.speedUpgrades - 600);
        }
    }

    getNightmarinerArtifactFindMultiplier(): number {
        if (!this.nightmarinerUnlocked) return 1;
        return Math.max(1, 1 + this.nightmarinerExcessLevels / (this.nightmarinerExcessLevels + 10000) * 1999);
    }

    getNightmarinerCaptainExpMultiplier(): number {
        if (!this.nightmarinerUnlocked) return 1;
        return Math.max(1, 1 + this.nightmarinerExcessLevels / (this.nightmarinerExcessLevels + 10000) * 499);
    }

    getMineheadDamageSailingLevel(): number {
        return this.mineheadDamageSailingLevel;
    }

    // Return percentage points after Slab and Lab prepare their bonuses.
    getResearchExpSlabBonus(): number {
        return this.researchExpSlabBonus;
    }

    updateResearchInputs(slab: Readonly<Slab>, gaming: Readonly<Gaming>, lab: Readonly<Lab>): void {
        if (!gaming.isSuperbitPurchased(34)) {
            this.researchExpSlabBonus = 0;
            return;
        }

        const itemMilestones = Math.floor(Math.max(0, slab.registeredItemCount - 1300) / 5);
        this.researchExpSlabBonus = 0.1 * (1 + lab.bonuses[15].getBonus() / 100)
            * slab.getSlabBonusMultiplier() * itemMilestones;
    }
    getUndeadBattalionQualification(): { qualifyingBoatCount: number; totalBoatCount: number } {
        return {
            qualifyingBoatCount: this.boats.reduce((count, boat) => count + Number(boat.isUndeadBattalionQualified()), 0),
            totalBoatCount: this.boats.length,
        };
    }

    /**
     * Exact probability distribution across chest tiers 0..5 for a freshly delivered chest.
     * Matches `_customBlock_AddChest`: `u = randomFloat() / (1 + (captainRareChest + ArtifactBonus(9, 1)) / 200)`.
     */
    getChestTierProbabilities = (captainRareChestBonus: number): readonly [number, number, number, number, number, number] => {
        const rareDivisor = Math.max(1, 1 + (captainRareChestBonus + this.arrowheadTierBonus) / 200);
        const p5 = Math.min(1, 1e-8 * rareDivisor);
        const p4 = Math.max(0, Math.min(1, 23e-5 * rareDivisor) - p5);
        const p3 = Math.max(0, Math.min(1, 0.006 * rareDivisor) - (p5 + p4));
        const p2 = Math.max(0, Math.min(1, 0.04 * rareDivisor) - (p5 + p4 + p3));
        const p1 = Math.max(0, Math.min(1, 0.2 * rareDivisor) - (p5 + p4 + p3 + p2));
        const p0 = Math.max(0, 1 - (p5 + p4 + p3 + p2 + p1));
        return [p0, p1, p2, p3, p4, p5];
    }

    /**
     * Expected total loot multiplier per delivered chest (relative to `Boat.getLootValue()`),
     * combining chest tier loot scaling (`1.85^t` for tiers 0..4, `20` for tier 5)
     * with treasure stack rolls per chest (`1 + min(4, tier) + achievement300`).
     */
    getExpectedChestLootMultiplier = (captainRareChestBonus: number): number => {
        const probs = this.getChestTierProbabilities(captainRareChestBonus);
        const achStack = this.achievement300Completed ? 1 : 0;
        let expected = 0;
        for (let tier = 0; tier <= 5; tier++) {
            const stacks = 1 + Math.min(4, tier) + achStack;
            const valueMult = tier < 5 ? Math.pow(1.85, tier) : 20;
            expected += probs[tier] * stacks * valueMult;
        }
        return expected;
    }


    nextCaptainCost = () => {
        return (60 * this.captainsUnlocked + 15 * Math.pow(this.captainsUnlocked, 2.2)) * Math.pow(1.52, this.captainsUnlocked) * .6;
    }

    nextBoatCost = () => {
        return (60 * this.boatsUnlocked + 15 * Math.pow(this.boatsUnlocked, 2.25)) * Math.pow(1.55, this.boatsUnlocked);
    }

    // if ("NewCaptBoatSlot" == e) return 0 == s ? (60 * r + 15 * Math.pow(r, 2)) * Math.pow(1.43, r) * .6 : (60 * r + 15 * Math.pow(r, 2)) * Math.pow(1.43, r);
    static getLootImageData = (lootIndex: number): ImageData => {
        return {
            location: `SailT${lootIndex}`,
            height: 22,
            width: 22
        };
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Sailing", perPlayer: false, default: [] },
            { key: "Boats", perPlayer: false, default: [] },
            { key: "Captains", perPlayer: false, default: [] },
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.researchExpSlabBonus = 0;

        // Map artifacts to islands to make display easier.
        let artifactIndex = 0;
        this.islands.forEach(island => {
            const artifactsNumberForIsland = (island.index == 14 ? 4 : island.data.artifactsPerIsland);
            island.artifacts = this.artifacts.slice(artifactIndex, artifactIndex + artifactsNumberForIsland);
            artifactIndex += artifactsNumberForIsland;
        })

        return this;
    }


    parse(data: Map<string, any>): void {
        const sailing = data.get(this.getDataKey()) as Sailing;
        sailing.researchExpSlabBonus = 0;
        const sailingData = data.get("Sailing") as number[][];
        sailing.mineheadDamageSailingLevel = Number(sailingData[3]?.[38] ?? 0);
        const boatData = data.get("Boats") as number[][];
        const captainData = data.get("Captains") as number[][];

        if (sailingData.length == 0) {
            return;
        }

        // Some sailing data has no "persistence", so we reset the previous data.
        sailing.boats = [];
        sailing.captains = [];

        sailing.loot = sailingData[1];

        // Sailing index 3 = array of artifacts found or not.
        sailingData[3].forEach((artifact, index) => {
            if (index < sailing.artifacts.length) {
                sailing.artifacts[index].updateStatus(artifact);
            }
        })

        sailing.islands.forEach(island => {
            if (sailingData[0][island.index] == -1) {
                island.status = IslandStatus.Discoverd;
                island.unlocked = true;
                island.artifacts.forEach(artifact => {
                    if (![30, 31, 32].find(number => number == artifact.index)) {
                        // unlock artifact if not one where you need to buy Jade Emporium upgrade (or maybe something else in the future)
                        artifact.unlocked = true;

                        // Also set the boolean for the base artifact to avoid discrepancy
                        const baseArtifact = sailing.artifacts.find(art => art.index == artifact.index);
                        if (baseArtifact) baseArtifact.unlocked = true;
                    }
                });
            }
            else {
                island.status = IslandStatus.Hidden;
                island.discoverProgress = sailingData[0][island.index];
            }
        });

        sailing.captainsUnlocked = Math.round(sailingData[2][0] + 1);
        sailing.boatsUnlocked = Math.round(sailingData[2][1] + 1);

        captainData.forEach((captain, cIndex) => {
            if (cIndex < sailing.captainsUnlocked && captain[0] != -1) {
                sailing.captains.push(new Captain(cIndex, captain[3], captain[4], [[captain[1], captain[5]], [captain[2], captain[6]]], captain[0]));
            } else if (cIndex >= captainData.length - 4) {
                sailing.shopCaptains.push(new Captain(cIndex, captain[3], captain[4], [[captain[1], captain[5]], [captain[2], captain[6]]], captain[0]));
            }
        })

        // [1,4,1,14,1827.7902880492559,17],
        // [2,4,1,14,1290.5608459374048,23]
        boatData.forEach((boat, bIndex) => {
            if (bIndex < sailing.boatsUnlocked && (boat[3] + boat[5]) != 0) {
                const boatCaptain = sailing.captains.find(captain => captain.index == boat[0]);
                const targetIsland = boat[1] != -1 && boat[1] < sailing.islands.length ? sailing.islands[boat[1]] : undefined;
                sailing.boats.push(new Boat(bIndex, targetIsland, boat[4], boat[3], boat[5], boatCaptain, boat[2]));
            }
        })
    }
}


export const sailingCoreStep = defineStep({
    id: "sailing.core",
    owner: "sailing",
    requires: [
        "sailing.artifactSlabBoost",
        "sigils.core",
        "gems.parsed",
        "taskboard.parsed",
        "achievements.parsed",
        "starsigns.labChip",
        "sneaking.parsed",
        "rift.parsed",
        "spelunking.parsed",
        "arcade.bonuses",
        "hole.core",
        "legendTalents.core",
        "slab.core",
        "gaming.parsed",
        "lab.network",
        "menagerie.prepared",
        "research.core",
        "upgradeVault.parsed",
        "companions.parsed",
        "sushi.core",
    ],
    run: (sailing, deps, context) => {
        const sigils = deps.get("sigils.core");
        const gemStore = deps.get("gems.parsed");
        const taskboard = deps.get("taskboard.parsed");
        const achievements = deps.get("achievements.parsed");
        const starSigns = deps.get("starsigns.labChip");
        const sneaking = deps.get("sneaking.parsed");
        const rift = deps.get("rift.parsed");
        const spelunking = deps.get("spelunking.parsed");
        const arcade = deps.get("arcade.bonuses");
        const hole = deps.get("hole.core");
        const legendTalents = deps.get("legendTalents.core");
        const slab = deps.get("slab.core");
        const gaming = deps.get("gaming.parsed");
        const lab = deps.get("lab.network");
        const menagerie = deps.get("menagerie.prepared");
        const research = deps.get("research.core");
        const upgradeVault = deps.get("upgradeVault.parsed");
        const companions = deps.get("companions.parsed");
        const sushi = deps.get("sushi.core");

        sailing.ancientOddPerIsland = Number(context.serverVars.AncientOddPerIsland ?? 960);
        sailing.ancientArtiPct = Number(context.serverVars.AncientArtiPCT ?? 0);
        sailing.achievement300Completed = achievements[300].completed;
        sailing.arrowheadTierBonus = sailing.artifacts[9].getTierBonusQty();
        sailing.eldritchUnlocked = rift.level > 29;
        sailing.sovereignUnlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index === 35)?.purchased ?? false;
        sailing.omnipotentUnlocked = spelunking.tunnels[0].loreCompleted;
        sailing.transcendentUnlocked = research.getBonusForId(109) >= 1;
        sailing.verisimilitudeUnlocked = menagerie.unlocks[0].owned;

        // Slab's multiplier and Lab's mainframe bonuses are ready before Sailing.
        sailing.updateResearchInputs(slab, gaming, lab);
        sailing.updateNightmarinerInputs(menagerie);

        const chestPurchases = gemStore.purchases.find(upgrade => upgrade.no == 129)?.pucrhased ?? 0;
        const artifactBoost = sailing.artifacts[19].getBonus();
        sailing.maxChests = Math.min(
            Math.round(
                5 + chestPurchases +
                Math.min(12, artifactBoost) +
                (taskboard.merits.find(merit => merit.descLine1.includes("Loot Pile Capacity"))?.getBonus() ?? 0) +
                (achievements[287].completed ? 1 : 0) +
                (achievements[290].completed ? 1 : 0)
            ),
            99,
        );

        // Each boat qualifies for the Research bonus through its combined upgrade levels.
        const gemShopDaveyPurchases = gemStore.purchases.find(upgrade => upgrade.no == 8)?.pucrhased ?? 0;
        const legendTalentBonus = legendTalents.getBonusFromIndex(11);
        const daveyJonesBonus = 1 + (50 * gemShopDaveyPurchases + legendTalentBonus) / 100;
        sailing.daveyJonesAccountBonus = daveyJonesBonus;
        const researchUnlock = research.bonuses[105].getLevel();

        // Various loot bonuses
        const holeLampLootBonus = hole.lamp.getBonus(false, 1, 0);
        const arcadeBonus = arcade.getBonus(33);
        const activeEnderCaptains = sailing.captains.reduce((enderCount, captain) => enderCount + (captain.tier == 6 ? 1 : 0), 0);
        const vaultLootBonus = upgradeVault.getBonusForId(67);
        const companionLootMultiplier = Math.max(1, getCompanionActiveBonus(companions, 56));
        const sushiLootBonus = sushi.getBonusFromIndex(57);
        const fountainLootBonus = hole.getFountainBonus(0, 17);
        const genieLampBonus = sailing.artifacts[5].getBonus();

        // Update boat impacts
        sailing.boats.forEach(boat => {
            boat.genieLampBonus = genieLampBonus;
            boat.sigilBonus = sigils.sigils[21].getBonus();
            const boatResearchBonus = 1 + 2 * Math.max(0, Math.min(1,
                Math.floor((boat.lootUpgrades + boat.speedUpgrades + 99600) / 100000) * researchUnlock));
            boat.daveyJonesResearchBonus = boatResearchBonus;
            boat.daveyJonesBonus = daveyJonesBonus * boatResearchBonus;
            boat.holeLampBonus = holeLampLootBonus;
            boat.arcadeBonus = arcadeBonus;
            boat.activeEnderCaptains = activeEnderCaptains;
            boat.menagerieMultiplier = menagerie.getBonusMultiplier(9);
            boat.vaultLootBonus = vaultLootBonus;
            boat.companionLootMultiplier = companionLootMultiplier;
            boat.sushiLootBonus = sushiLootBonus;
            boat.fountainLootBonus = fountainLootBonus;
        });

        // Nice info to have for the UI
        sailing.starSignUnlocked = starSigns.isStarSignUnlocked("C. Shanti Minor");
        sailing.starSignInfinity = starSigns.infinityStarSigns.find(sign => sign.name == "C. Shanti Minor") != undefined;

        // Update unlocked artifacts from Emporium Upgrades
        const theEdgeIsland = sailing.islands.find(island => island.index == 14);
        if (theEdgeIsland && sneaking.jadeUpgrades.find(upgrade => upgrade.data.name == "Brighter Lighthouse Bulb")?.purchased && theEdgeIsland.status == IslandStatus.Discoverd) {
            theEdgeIsland.artifacts.forEach(artifact => {
                if ([30, 31, 32].includes(artifact.index)) {
                    artifact.unlocked = true;

                    const baseArtifact = sailing.artifacts.find(art => art.index == artifact.index);
                    if (baseArtifact) baseArtifact.unlocked = true;
                }
            });
        }
        // TODO : Update this once spelunking is done to manage the last island locked/unlocked state
        const spelunkingFirstBossBeaten = false;
        const worldsEndIsland = sailing.islands.find(island => island.index == 15);
        if (spelunkingFirstBossBeaten && worldsEndIsland && worldsEndIsland.status != IslandStatus.Discoverd) {
            worldsEndIsland.unlocked = true;
        }

        // Nice to have to create an alert
        sailing.enderCaptainUnlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 32)?.purchased ?? false;
        const sailingLevel = sailing.highestSailingLevel;
        switch (true) {
            case sailingLevel >= 35:
                sailing.shopCaptainUnlocked = 4;
                break;
            case sailingLevel >= 25:
                sailing.shopCaptainUnlocked = 3;
                break;
            case sailingLevel >= 15:
                sailing.shopCaptainUnlocked = 2;
                break;
            default:
                sailing.shopCaptainUnlocked = 1;
                break;
        }

        return sailing;
    },
});

export const sailingSpeedStep = defineStep({
    id: "sailing.speed",
    owner: "sailing",
    requires: [
        "sailing.core",
        "breeding.shinies",
        "family.core",
        "gems.parsed",
        "legendTalents.core",
        "cooking.core",
        "divinity.blessings",
        "cards.core",
        "stamps.settled",
        "statues.core",
        "alchemy.tomeBubbles",
        "rift.parsed",
        "worship.totalizer",
        "votes.core",
        "starsigns.labChip",
        "upgradeVault.parsed",
    ],
    run: (sailing, deps) => {
        const breeding = deps.get("breeding.shinies");
        const family = deps.get("family.core");
        const gemStore = deps.get("gems.parsed");
        const legendTalents = deps.get("legendTalents.core");
        const cooking = deps.get("cooking.core");
        const divinity = deps.get("divinity.blessings");
        const cards = deps.get("cards.core");
        const stamps = deps.get("stamps.settled");
        const statues = deps.get("statues.core");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const rift = deps.get("rift.parsed");
        const worship = deps.get("worship.totalizer");
        const votes = deps.get("votes.core");
        const starSigns = deps.get("starsigns.labChip");
        const upgradeVault = deps.get("upgradeVault.parsed");

        const skillMastery = rift.bonuses.find(bonus => bonus.name == "Skill Mastery") as SkillMastery;
        const cardBonus = cards.filter(card => card.data.effect.includes("Sailing Speed (Passive)")).reduce((sum, card) => sum + card.getBonus(), 0);
        const divinityMinorBonus = divinity.gamingGrowthMinorLinkBonus;
        const stampBonus = stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "SailSpd" ? stamp.getBonus() : 0), 0);
        const mealBonus = cooking.getMealBonusForKey("Sailing");
        const skillMasteryBonus = skillMastery.getSkillBonus(SkillsIndex.Sailing, 1);
        const worshipBonus = worship.totalizer.getBonus(TotalizerBonus.BoatSpeed);
        const starsignBonus = starSigns.unlockedStarSigns.find(sign => sign.name == "C. Shanti Minor")?.getBonus("Sailing SPD") ?? 0;
        const vaultUpgradeBonus = upgradeVault.getBonusForId(62);

        // Each boat applies its own prepared Davey Jones multiplier before the shared speed factors.
        const firstMathContributor = compositeContributor(
            "sailing.speed.firstGroup",
            "Divinity, Cards & Alchemy Speed",
            "multiply",
            [
                percentContributor("sailing.speed.divinityMinor", "Divinity — Minor Link Sailing Speed", divinityMinorBonus, { sourceDomain: "divinity" }),
                percentContributor("sailing.speed.cards", "Cards — Sailing Speed (Passive)", cardBonus, { sourceDomain: "cards" }),
                percentContributor("sailing.speed.bubbleY1", "Alchemy Bubble — Sailing Speed", alchemy.getBubbleBonusForKey("Y1"), { sourceDomain: "alchemy" }),
            ],
            items => 1 + sumContributors(items, "right") / 125,
            { sourceDomain: "sailing" },
        );
        const divinityBlessing4Multiplier = 1 + divinity.gods[4].getBlessingBonus() / 100;
        const divinityBlessing6Multiplier = 1 + divinity.gods[6].getBlessingBonus() / 100;
        const voteMultiplier = 1 + votes.getCurrentBonus(24) / 100;
        const buildSecondMathContributor = (starsignValue: number) => compositeContributor(
            "sailing.speed.secondGroup",
            "Account Sailing Speed Bonuses",
            "multiply",
            [
                percentContributor("sailing.speed.god9", `Divinity Blessing — ${divinity.gods[9].data.name}`, divinity.gods[9].getBlessingBonus(), { sourceDomain: "divinity" }),
                percentContributor("sailing.speed.artifact10", `Sailing Artifact — ${sailing.artifacts[10].data.name}`, (sailing.artifacts[10] as SlabInfluencedArtifact).getBonus(), { sourceDomain: "sailing" }),
                percentContributor("sailing.speed.stamps", "Stamps — Sailing Speed", stampBonus, { sourceDomain: "stamps" }),
                percentContributor("sailing.speed.statue24", `Statue — ${statues[0].statues[24].displayName}`, statues[0].statues[24].getBonus(), { sourceDomain: "statues" }),
                percentContributor("sailing.speed.meal", "Cooking Meal — Sailing Speed", mealBonus, { sourceDomain: "cooking" }),
                percentContributor("sailing.speed.vial", "Alchemy Vial — Sailing Speed", alchemy.getVialBonusForKey("SailSpd"), { sourceDomain: "alchemy" }),
                percentContributor("sailing.speed.mastery", "Rift — Skill Mastery Sailing", skillMasteryBonus, { sourceDomain: "rift" }),
                percentContributor("sailing.speed.totalizer", "Worship Totalizer — Boat Speed", worshipBonus, { sourceDomain: "worship" }),
                percentContributor("sailing.speed.starSign", "Star Sign — C. Shanti Minor", starsignValue, { sourceDomain: "starSigns" }),
                percentContributor("sailing.speed.vault62", "Upgrade Vault — Sailing Speed", vaultUpgradeBonus, { sourceDomain: "upgradeVault" }),
            ],
            items => 1 + sumContributors(items, "right") / 125,
            { sourceDomain: "sailing" },
        );
        const secondMathWithSign = buildSecondMathContributor(starsignBonus);
        const secondMathSilkrode = buildSecondMathContributor(starsignBonus * 2);
        const secondMathNoSign = buildSecondMathContributor(0);

        // Minimum travel time
        sailing.shinyMinSpeedBonus = breeding.shinyBonuses.find(bonus => bonus.data.index == 18)?.getBonus() ?? 0;
        const siegeBonus = family.classBonus.get(ClassIndex.Siege_Breaker)?.getBonus() ?? 0;
        const gemShopPurchases = gemStore.purchases.find(upgrade => upgrade.no == 8)?.pucrhased ?? 0;
        const legendPointsBonus = legendTalents.getBonusFromIndex(11);
        // Gem reduction applies before the 15-minute floor and final rounding.
        const minTravelTime = Math.round(Math.max(15, 120 / (1 + (siegeBonus + (sailing.shinyMinSpeedBonus + legendPointsBonus)) / 100) - 4 * gemShopPurchases));

        // Update boat impacts
        sailing.boats.forEach(boat => {
            boat.minTravelTime = minTravelTime;
            const buildSpeedBreakdown = (secondContrib: ReturnType<typeof buildSecondMathContributor>) => createStatBreakdown({
                id: `sailing.boat.${boat.index}.speedMultiplier`,
                name: "Boat Speed Multiplier",
                format: "multiplier",
                suffix: "x",
                pools: [
                    {
                        id: "sailing.speed.base",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("sailing.speed.base1", "Base", 1, { maxed: true })],
                    },
                    {
                        id: "sailing.speed.multipliers",
                        label: "Multipliers",
                        kind: "multiply",
                        contributors: [
                            firstMathContributor,
                            multiplierContributor("sailing.speed.daveyJones", "Sailing — Davey Jones & Legend Talent", boat.daveyJonesBonus, { sourceDomain: "sailing" }),
                            multiplierContributor("sailing.speed.god4", `Divinity Blessing — ${divinity.gods[4].data.name}`, divinityBlessing4Multiplier, { sourceDomain: "divinity" }),
                            multiplierContributor("sailing.speed.god6", `Divinity Blessing — ${divinity.gods[6].data.name}`, divinityBlessing6Multiplier, { sourceDomain: "divinity" }),
                            multiplierContributor("sailing.speed.votes24", "Weekly Ballot — Sailing Speed", voteMultiplier, { sourceDomain: "votes" }),
                            secondContrib,
                        ],
                    },
                ],
            });
            const withSignBreakdown = buildSpeedBreakdown(secondMathWithSign);
            const withoutSignBreakdown = buildSpeedBreakdown(secondMathNoSign);
            const withSilkrodeBreakdown = buildSpeedBreakdown(secondMathSilkrode);
            boat.speedMultiplierBreakdown = withSignBreakdown;
            boat.speedMultiplierBreakdownWithoutStarSign = withoutSignBreakdown;
            boat.speedMultiplierBreakdownWithSilkrode = withSilkrodeBreakdown;
            boat.speedBaseMath = withSignBreakdown.value;
            boat.speedBaseMathWithoutStarSign = withoutSignBreakdown.value;
            boat.speedBaseMathWithSilkrode = withSilkrodeBreakdown.value;
        });

        return sailing;
    },
});

export const sailingCaptainExperienceStep = defineStep({
    id: "sailing.captainExperience",
    owner: "sailing",
    requires: [
        "sailing.core",
        "votes.core",
        "upgradeVault.parsed",
        "companions.parsed",
        "sushi.core",
        "breeding.shinies",
        "achievements.parsed",
        "players.final",
    ],
    run: (sailing, deps) => {
        const votes = deps.get("votes.core");
        const upgradeVault = deps.get("upgradeVault.parsed");
        const companions = deps.get("companions.parsed");
        const sushi = deps.get("sushi.core");
        const breeding = deps.get("breeding.shinies");
        const achievements = deps.get("achievements.parsed");
        const players = deps.get("players.final");

        let unendingSearchBonus = 0;
        let captainExpTalentBonus = 0;
        // Account candidates retain their allocations and presets while final recipient modifiers apply.
        // The account display uses the best recipient bonus.
        for (const player of players) {
            unendingSearchBonus = Math.max(unendingSearchBonus, Talent.getAccountTalentBonus(players as Player[], 325, player.finalTalentInputs));
            captainExpTalentBonus = Math.max(captainExpTalentBonus, Talent.getAccountTalentBonus(players as Player[], 327, player.finalTalentInputs));
        }
        sailing.unendingSearchBonus = unendingSearchBonus;
        sailing.boats.forEach(boat => {
            boat.unendingSearchBonus = unendingSearchBonus;
        });
        const shinyCaptainExpBonus = breeding.shinyBonuses.find(bonus => bonus.data.index === 17)!.getBonus();
        const companion56 = companions.find(c => c.id === 56)!;
        // Trip EXP uses boat 0's bonus, regardless of which boat visits the island.
        // Votes and character talent contexts are ready in this late calculation step.
        sailing.captainExpMultiplierBreakdown = createStatBreakdown({
            id: "sailing.captainExpMultiplier",
            name: "Captain EXP Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: [
                {
                    id: "sailing.capExp.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("sailing.capExp.daveyJones", "Sailing — Boat 1 Davey Jones", sailing.boats[0]?.daveyJonesBonus ?? 1, { sourceDomain: "sailing" })],
                },
                {
                    id: "sailing.capExp.multipliers",
                    label: "Multipliers",
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("sailing.capExp.votes24", "Weekly Ballot — Captain EXP", 1 + votes.getCurrentBonus(24) / 100, { sourceDomain: "votes" }),
                        multiplierContributor("sailing.capExp.companion56", `Companion — ${companion56.name}`, Math.max(1, 4 * getCompanionActiveBonus(companions, 56)), { sourceDomain: "companions" }),
                        multiplierContributor("sailing.capExp.sushi45", "Sushi Station — Captain EXP", 1 + sushi.getBonusFromIndex(45) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("sailing.capExp.nightmariner", "Menagerie — Nightmariner Captain EXP", sailing.getNightmarinerCaptainExpMultiplier(), { sourceDomain: "menagerie" }),
                    ],
                },
                {
                    id: "sailing.capExp.additive",
                    label: "Additive Bonuses",
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("sailing.capExp.talent327", "Talent — Captain EXP", captainExpTalentBonus, { sourceDomain: "talents" }),
                        percentContributor("sailing.capExp.ach301", `Achievement — ${achievements[301].data.name}`, 20 * Number(achievements[301].completed), { sourceDomain: "achievements" }),
                        percentContributor("sailing.capExp.ach310", `Achievement — ${achievements[310].data.name}`, 3 * Number(achievements[310].completed), { sourceDomain: "achievements" }),
                        percentContributor("sailing.capExp.shiny17", "Breeding Shiny Pet — Captain EXP", shinyCaptainExpBonus, { sourceDomain: "breeding" }),
                        percentContributor("sailing.capExp.vault75", "Upgrade Vault — Captain EXP", upgradeVault.getBonusForId(75), { sourceDomain: "upgradeVault" }),
                    ],
                },
            ],
        });
        const captainExpMultiplier = sailing.captainExpMultiplierBreakdown.value;
        sailing.islands.forEach(island => {
            island.captainExpMultiplier = captainExpMultiplier;
        });

        return sailing;
    },
});
