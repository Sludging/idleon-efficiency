import { Domain, RawData } from "./base/domain";
import { defineStep } from "./base/pipeline";
import { initMenagerieMissionRepo, MenagerieMissionBase } from "./data/MenagerieMissionRepo";
import { MenagerieMissionModel } from "./model/menagerieMissionModel";
import { initMenagerieBonusRepo, MenagerieBonusBase } from "./data/MenagerieBonusRepo";
import { initMenagerieUnlockRepo, MenagerieUnlockBase } from "./data/MenagerieUnlockRepo";
import { MenagerieBonusModel } from "./model/menagerieBonusModel";
import { MenagerieUnlockModel } from "./model/menagerieUnlockModel";
import { Item } from "./items";
import { ImageData } from "./imageData";
import type { Account } from "./account";
import type { Card } from "./cards";
import { EventShop } from "./eventShop";
import { Companion, getCompanionActiveBonus } from "./companions";
import type { Player } from "./player";
import type { Storage } from "./storage";
import type { Alchemy } from "./world-2/alchemy/alchemy";
import type { ArcadeBonusesOutput } from "./world-2/arcade";
import type { Bubba } from "./world-3/bubba";
import type { AtomCollider } from "./world-3/construction/atomCollider";
import type { Printer } from "./world-3/construction/printer";
import type { Worship } from "./world-3/worship";
import type { Breeding } from "./world-4/breeding";
import type { Cooking } from "./world-4/cooking";
import type { Tome } from "./world-4/tome";
import type { Gaming } from "./world-5/gaming";
import type { Hole } from "./world-5/hole/hole";
import type { Sailing } from "./world-5/sailing/sailing";
import type { Sigils } from "./world-2/alchemy/sigils";
import type { Farming } from "./world-6/farming";
import type { Sneaking } from "./world-6/sneaking";
import type { Clamworks } from "./world-7/clamworks";
import type { CoralKid } from "./world-7/coralKid";
import type { DancingCoral } from "./world-7/dancingCoral";
import type { Glimbo } from "./world-7/glimbo";
import type { ResearchCoreOutput } from "./world-7/research";
import type { SushiStation } from "./world-7/sushi";
import type { ZenithMarket } from "./world-7/zenithShop";
import type { OreMunchers } from "./world-1/oreMunchers";

/** Read-only Menagerie unlock, bonus, and doubler state published before missions run. */
export interface MenageriePreparedOutput {
    readonly unlocks: readonly MenagerieUnlock[];
    readonly resourceBalances: Readonly<MenagerieResourceBalances>;
    readonly silverJellyfishMiscMultiplier: number;
    getBonusValue(index: number): number;
    getBonusMultiplier(index: number): number;
    isMineheadUpgradeDoubled(index: number): boolean;
    isSushiUpgradeDoubled(index: number): boolean;
    isJellyOperatorUpgradeDoubled(index: number): boolean;
}

declare module "./pipeline/capabilities" {
    interface DomainRegistry {
        menagerie: Menagerie;
    }
    interface CapabilityMap {
        "menagerie.prepared": MenageriePreparedOutput;
        "menagerie.missions": Menagerie;
    }
}

import { initMenagerieJellyfishRepo } from "./data/MenagerieJellyfishRepo";
import {
    MenagerieBlueJellyfish,
    MenagerieGreenJellyfish,
    MenageriePurpleJellyfish,
    MenagerieRedJellyfish,
    MenagerieSilverJellyfish,
    MenagerieYellowJellyfish,
} from "./menagerieJellyfish";
export class MenagerieMission {
    progress = 0;
    claimCount = 0;
    currentRequirement = 0;
    nextRequirement = 0;
    available = false;
    ready = false;

    constructor(public index: number, public data: MenagerieMissionModel) { }

    parse(claimCount: number): void {
        this.claimCount = claimCount;
        this.currentRequirement = this.getRequirementAfterClaims(0);
        this.nextRequirement = this.getRequirementAfterClaims(1);
    }

    getRequirementAfterClaims(additionalClaims: number): number {
        return Math.floor(this.data.initialRequirement + this.data.requirementIncrement * (this.claimCount + additionalClaims));
    }

    get remainingProgress(): number {
        return Math.max(0, this.currentRequirement - this.progress);
    }

    update(progress: number, available: boolean): void {
        this.progress = progress;
        this.available = available;
        this.ready = available && progress >= this.currentRequirement;
    }

    getImageData(): ImageData {
        // MenaIconY33 is an empty placeholder in the game assets; mission 33's Celestial Skull icon is at MenaIconY34.
        const iconIndex = this.index === 33 ? 34 : this.index;
        return { location: `MenaIconY${iconIndex}`, width: 38, height: 38 };
    }

    static fromBase(data: MenagerieMissionBase[]): MenagerieMission[] {
        return data.map(mission => new MenagerieMission(mission.index, mission.data));
    }
}

export class MenagerieUnlock {
    owned = false;
    available = false;
    requiredRank = 0;
    nextCost = 0;
    affordable = false;

    constructor(public index: number, public data: MenagerieUnlockModel) { }

    parse(owned: number): void {
        this.owned = owned >= 1;
    }

    getImageData(): ImageData {
        return { location: `MenaIconO${this.index}`, width: 44, height: 55 };
    }

    update(available: boolean, lumi: number, requiredRank: number): void {
        this.available = available;
        this.requiredRank = requiredRank;
        this.nextCost = (10 + this.index ** 2) * Math.max(1.6, 2.5 - 0.15 * this.index / 4) ** this.index;
        this.affordable = lumi >= this.nextCost && !this.owned;
    }

    static fromBase(data: MenagerieUnlockBase[]): MenagerieUnlock[] {
        return data.map(unlock => new MenagerieUnlock(unlock.index, unlock.data));
    }
}

const getMenageriePercentageMultiplier = (effect: number): number => 1 + effect / 100;

export class MenagerieBonus {
    level = 0;
    effect = 0;
    nextEffect = 0;
    nextCost = 0;
    available = false;
    requiredRank = 0;
    affordable = false;

    constructor(public index: number, public data: MenagerieBonusModel) { }

    parse(level: number): void {
        this.level = level;
    }

    update(available: boolean, lumi: number, requiredRank: number): void {
        this.effect = this.data.bonusPerLevel * this.level;
        this.nextEffect = this.data.bonusPerLevel * (this.level + 1);
        this.nextCost = 3 * this.level + this.level ** 1.5
            + (5 + this.index ** 1.5) * Math.max(1.45, 2.25 - 0.15 * this.index / 4) ** this.index
            * this.data.costExponent ** this.level;
        this.available = available;
        this.requiredRank = requiredRank;
        this.affordable = lumi >= this.nextCost;
    }

    getImageData(): ImageData {
        return { location: `MenaIconP${this.index}`, width: 42, height: 55 };
    }
    getPercentageMultiplier(): number {
        return getMenageriePercentageMultiplier(this.effect);
    }


    getDescriptionEffect(effect: number, placeholder: '{' | '}'): number {
        return placeholder === '}' ? getMenageriePercentageMultiplier(effect) : effect;
    }

    static fromBase(data: MenagerieBonusBase[]): MenagerieBonus[] {
        return data.map(bonus => new MenagerieBonus(bonus.index, bonus.data));
    }
}

export interface MenagerieProgression {
    lumi: number;
    shells: number;
    rank: number;
    shellThreshold: number;
    shellRankReady: boolean;
    lumiPerHour: number;
}

export interface MenagerieResourceBalances {
    blackStarsOwned: number;
    blackStarsAvailable: number;
    organicLabels: number;
    organicLabelsAvailable: number;
    mineheadDoublersOwned: number;
    mineheadDoublers: number;
    sushiDoublersOwned: number;
    sushiDoublers: number;
    jellyOperatorDoublersOwned: number;
    jellyOperatorDoublers: number;
}
export type MenagerieUsableResource = "blackStarsOwned" | "organicLabels" | "mineheadDoublers" | "sushiDoublers" | "jellyOperatorDoublers";

export interface MenagerieMissionAvailability {
    baseline: number;
    menagerieBonus: number;
    researchBonus: number;
    jadeEmporium: number;
    bankBundle: number;
    missionLimit: number;
}

export interface MenagerieLumiInputs {
    coralKidBonus10: number;
    superbitType69: number;
    arcadeBonus73: number;
    ninjaEmporium47: number;
    menagerieBonus1: number;
    researchBonus165: number;
    bankBundleK: number;
    bankBundleL: number;
    bankBundleM: number;
    purpleJellyBonus: number;
    clamWorkBonus8: number;
    crucibleBonus4: number;
    crucibleBonus14: number;
    yellowConstructionBonus: number;
    atomBonus16: number;
    zenithMarketBonus11: number;
    dancingCoralBonus6: number;
    lumiVialBonus: number;
    researchBonus164: number;
    cardLevel: number;
    eventShopLumiBonus: number;
    maccieLumiPercent: number;
    oreMuncherLumiBonus: number;
}

export interface MenagerieLumiSaveInputs {
    purpleJellyBonus: number;
    yellowConstructionBonus: number;
}


export class Menagerie extends Domain {
    missions: MenagerieMission[] = [];
    unlocks: MenagerieUnlock[] = [];
    bonuses: MenagerieBonus[] = [];
    purpleJellyfish!: MenageriePurpleJellyfish;
    blueJellyfish!: MenagerieBlueJellyfish;
    redJellyfish!: MenagerieRedJellyfish;
    silverJellyfish!: MenagerieSilverJellyfish;
    yellowJellyfish!: MenagerieYellowJellyfish;
    greenJellyfish!: MenagerieGreenJellyfish;
    lumiBalance = 0;
    scurgeExp = 0;
    scurgeLevel = 0;
    scurgeSpentLevels: number[] = [];
    scurgeUnlocked = false;
    shellBalance = 0;
    rank = 0;
    lumiPerHour = 0;
    availableMissionCount = 0;
    availableUnlockCount = 0;
    availableBonusCount = 0;
    missionAvailability: MenagerieMissionAvailability = {
        baseline: 1,
        menagerieBonus: 0,
        researchBonus: 0,
        jadeEmporium: 0,
        bankBundle: 0,
        missionLimit: 0,
    };
    private lumiInputs: MenagerieLumiInputs = {
        coralKidBonus10: 0,
        superbitType69: 0,
        arcadeBonus73: 0,
        ninjaEmporium47: 0,
        menagerieBonus1: 0,
        researchBonus165: 0,
        bankBundleK: 0,
        bankBundleL: 0,
        bankBundleM: 0,
        purpleJellyBonus: 0,
        clamWorkBonus8: 0,
        crucibleBonus4: 0,
        crucibleBonus14: 0,
        yellowConstructionBonus: 0,
        atomBonus16: 0,
        zenithMarketBonus11: 0,
        dancingCoralBonus6: 0,
        lumiVialBonus: 0,
        researchBonus164: 0,
        cardLevel: 0,
        eventShopLumiBonus: 0,
        maccieLumiPercent: 0,
        oreMuncherLumiBonus: 0,
    };
    private mineheadDoubledUpgradeIds = new Set<number>();
    private sushiDoubledUpgradeIds = new Set<number>();
    private jellyOperatorDoubledUpgradeIds = new Set<number>();
    private consumedDoublerCounts: [number, number, number] = [0, 0, 0];
    private blackStarsConsumed = 0;
    private organicLabelsConsumed = 0;
    private purpleJellyBonus = 0;
    private yellowConstructionBonus = 0;
    private resourceBalances: MenagerieResourceBalances = {
        blackStarsOwned: 0,
        blackStarsAvailable: 0,
        organicLabels: 0,
        organicLabelsAvailable: 0,
        mineheadDoublersOwned: 0,
        mineheadDoublers: 0,
        sushiDoublersOwned: 0,
        sushiDoublers: 0,
        jellyOperatorDoublersOwned: 0,
        jellyOperatorDoublers: 0,
    };

    getRawKeys(): RawData[] {
        return [
            { key: "Menagerie", perPlayer: false, default: [] },
            { key: "OptLacc", perPlayer: false, default: [] },
            { key: "Research", perPlayer: false, default: [] },
            { key: "Divinity", perPlayer: false, default: [] },
            { key: "Cards1", perPlayer: false, default: [] },
            { key: "GreenStacks", perPlayer: false, default: [] },
            { key: "Holes", perPlayer: false, default: [] },
            { key: "FarmCrop", perPlayer: false, default: [] },
            { key: "KRbest", perPlayer: false, default: {} },
            { key: "Spelunk", perPlayer: false, default: [] },
            { key: "Ninja", perPlayer: false, default: [] },
        ];
    }

    init(allItems: Item[], _charCount: number): Menagerie {
        this.missions = MenagerieMission.fromBase(initMenagerieMissionRepo());
        this.unlocks = MenagerieUnlock.fromBase(initMenagerieUnlockRepo());
        this.bonuses = MenagerieBonus.fromBase(initMenagerieBonusRepo());
        const jellyfishData = initMenagerieJellyfishRepo().map(record => record.data);
        this.purpleJellyfish = new MenageriePurpleJellyfish(jellyfishData[0]);
        this.blueJellyfish = new MenagerieBlueJellyfish(jellyfishData[1]);
        const redPageItems = Array.from({ length: 7 }, (_, index) => ({
            index,
            item: allItems.find(item => item.internalName === `Spelunking${index}`)!,
        }));
        this.redJellyfish = new MenagerieRedJellyfish(jellyfishData[2], redPageItems);
        this.silverJellyfish = new MenagerieSilverJellyfish(jellyfishData[3]);
        this.yellowJellyfish = new MenagerieYellowJellyfish(jellyfishData[4]);
        this.greenJellyfish = new MenagerieGreenJellyfish(jellyfishData[5]);
        return this;
    }

    parse(data: Map<string, unknown>): void {
        const menagerie = data.get(this.getDataKey()) as Menagerie;
        const savedMenagerie = data.get("Menagerie") as (number | string)[][];
        menagerie.lumiInputs.eventShopLumiBonus = 0;
        menagerie.lumiInputs.maccieLumiPercent = 0;
        if (!savedMenagerie || savedMenagerie.length === 0) {
            return;
        }
        const savedMissionClaims = savedMenagerie[1] ?? [];
        menagerie.missions.forEach(mission => mission.parse(Number(savedMissionClaims[mission.index] ?? 0)));
        menagerie.lumiBalance = Number(savedMenagerie[0]?.[0] ?? 0);
        menagerie.rank = Number(savedMenagerie[0]?.[2] ?? 0);
        menagerie.purpleJellyfish.parse(savedMenagerie[0]);
        menagerie.blueJellyfish.parse(savedMenagerie[0]);
        menagerie.redJellyfish.parse(savedMenagerie[0], savedMenagerie[4]);
        menagerie.silverJellyfish.parse(savedMenagerie[0]);
        menagerie.yellowJellyfish.parse(savedMenagerie[0]);
        menagerie.shellBalance = menagerie.purpleJellyfish.shellBalance;
        menagerie.purpleJellyBonus = menagerie.purpleJellyfish.lumiContribution;
        menagerie.yellowConstructionBonus = menagerie.yellowJellyfish.lumiContribution;
        menagerie.savedTomeRank = menagerie.rank;
        const savedUnlocks = savedMenagerie[2] ?? [];
        menagerie.unlocks.forEach(unlock => unlock.parse(Number(savedUnlocks[unlock.index] ?? 0)));
        menagerie.scurgeExp = Number(savedMenagerie[0]?.[7] ?? 0);
        menagerie.scurgeLevel = Number(savedMenagerie[0]?.[8] ?? 0);
        menagerie.scurgeSpentLevels = Array.from({ length: 9 }, (_, index) => Number((savedMenagerie[5] ?? [])[index] ?? 0));
        menagerie.scurgeUnlocked = menagerie.unlocks.find(unlock => unlock.index === 4)!.owned;
        const savedBonusLevels = savedMenagerie[3] ?? [];
        menagerie.totalMenagerieBonusLevels = savedBonusLevels.reduce<number>((total, level) => total + Number(level), 0);
        menagerie.bonuses.forEach(bonus => bonus.parse(Number(savedBonusLevels[bonus.index] ?? 0)));
        const options = data.get("OptLacc") as number[];
        const research = data.get("Research") as number[][];
        const divinity = data.get("Divinity") as number[];
        const cardData = data.get("Cards1") as unknown[];
        const greenStacks = data.get("GreenStacks") as unknown[];
        const spelunk = data.get("Spelunk") as (number | string)[][];
        menagerie.greenJellyfish.parse(Number(spelunk[17]?.[28] ?? 0));
        const mineheadDoubledUpgradeIds = spelunk[51] ?? [];
        const sushiDoubledUpgradeIds = spelunk[52] ?? [];
        const jellyOperatorDoubledUpgradeIds = spelunk[53] ?? [];
        menagerie.mineheadDoubledUpgradeIds = new Set(mineheadDoubledUpgradeIds.map(Number));
        menagerie.sushiDoubledUpgradeIds = new Set(sushiDoubledUpgradeIds.map(Number));
        menagerie.jellyOperatorDoubledUpgradeIds = new Set(jellyOperatorDoubledUpgradeIds.map(Number));
        const blackStarSelections = spelunk[49] ?? [];
        let blackStarsConsumed = 0;
        for (let index = 0; index < 37; index += 1) {
            blackStarsConsumed += Number(blackStarSelections[index] ?? 0);
        }
        menagerie.blackStarsConsumed = blackStarsConsumed;
        menagerie.organicLabelsConsumed = (spelunk[50] ?? []).length;
        menagerie.consumedDoublerCounts = [
            mineheadDoubledUpgradeIds.length,
            sushiDoubledUpgradeIds.length,
            jellyOperatorDoubledUpgradeIds.length,
        ];
        const holes = data.get("Holes") as number[][];
        const crops = data.get("FarmCrop") as object;
        const killroy = data.get("KRbest") as Record<string, number>;
        const ninja = data.get("Ninja") as number[][];
        const ninjaBossKillCounts = ninja[105];
        menagerie.deathnoteBossPoints = ninjaBossKillCounts.reduce((total, kills) => {
            const bossRank = kills < 100 ? 0
                : kills < 250 ? 1
                    : kills < 1_000 ? 2
                        : kills < 5_000 ? 3
                            : kills < 25_000 ? 4
                                : kills < 100_000 ? 5
                                    : kills < 1_000_000 ? 7
                                        : 10;
            return total + bossRank;
        }, 0);
        menagerie.greenStackCount = greenStacks.length;
        menagerie.depthProgress = Math.round([...spelunk[47], ...spelunk[1]].reduce<number>((total, depth) => total + Number(depth), 0));
        menagerie.summoningBossKills = Math.round(Object.entries(killroy).reduce<number>((total, [key, value]) => key.includes("SummzTrz") ? total + Number(value) : total, 0));
        

        menagerie.missions.forEach(mission => {
            switch (mission.index) {
                case 1: mission.progress = Number(options[232]); break;
                case 4: mission.progress = Number(options[319]); break;
                case 8: mission.progress = Number(options[464]); break;
                case 14: mission.progress = Number(options[594]); break;
                case 22: mission.progress = Number(options[369]); break;
                case 6: mission.progress = Math.round(Number(divinity[25]) - 10); break;
                case 9: mission.progress = Number(research[7]?.[4]); break;
                case 11: mission.progress = Number(research[7]?.[9]); break;
                case 19: mission.progress = cardData.length; break;
                case 23: mission.progress = Math.round(Number(holes[11][1]) + Number(holes[11][3]) + Number(holes[11][5]) + Number(holes[11][7])); break;
                case 25: mission.progress = Math.round(Number(options[262]) - 9); break;
                case 26: mission.progress = Math.round(Number(options[279]) - 11); break;
                case 32: mission.progress = Math.round(Object.entries(killroy).reduce((total, [key, value]) => key.includes("SummzTrz") ? total : total + Number(value), 0)); break;
                case 33: mission.progress = Number(options[670] ?? 0); break;
            }
        });

        menagerie.cropCount = Object.keys(crops).length;
    }

    private cropCount = 0;
    private greenStackCount = 0;
    private depthProgress = 0;
    private summoningBossKills = 0;
    savedTomeRank = 0;
    totalMenagerieBonusLevels = 0;
    private deathnoteBossPoints = 0;

    static getShellImageData(): ImageData {
        return { location: "MenaShell1", width: 54, height: 52 };
    }

    getShellImageData(): ImageData {
        return Menagerie.getShellImageData();
    }

    getLumiImageData(): ImageData {
        return { location: "LumiCurrency", width: 14, height: 14 };
    }

    getMissions(): MenagerieMission[] {
        return this.missions;
    }

    getUnlocks(): MenagerieUnlock[] {
        return this.unlocks;
    }

    getBonuses(): MenagerieBonus[] {
        return this.bonuses;
    }

    getBonusValue(index: number): number {
        return this.bonuses[index].effect;
    }
    getBonusMultiplier(index: number): number {
        return this.bonuses[index].getPercentageMultiplier();
    }

    getScurgeNextExpRequirement(): number {
        return (50 + 15 * this.scurgeLevel) * Math.pow(1.08, this.scurgeLevel);
    }

    getProgression(): MenagerieProgression {
        const shellThreshold = Math.round(Math.min(
            15,
            1
                + Math.min(1, Math.floor(this.rank / 3))
                + Math.min(1, Math.floor(this.rank / 1))
                + Math.min(8, Math.floor(Math.max(0, this.rank - 5) / 5))
                + Math.min(1, Math.floor(this.rank / 8))
                + Math.min(2, Math.floor(this.rank / 22)),
        ));
        return {
            lumi: this.lumiBalance,
            shells: this.shellBalance,
            rank: this.rank,
            shellThreshold,
            shellRankReady: this.shellBalance >= shellThreshold,
            lumiPerHour: this.lumiPerHour,
        };
    }

    getResourceBalances(): MenagerieResourceBalances {
        return { ...this.resourceBalances };
    }
    static getUsableResourceImageData(resource: MenagerieUsableResource): ImageData {
        const imageData: Record<MenagerieUsableResource, ImageData> = {
            blackStarsOwned: { location: "MenaBlackStar", width: 18, height: 17 },
            organicLabels: { location: "MenaOrganicLabelSeal", width: 29, height: 29 },
            mineheadDoublers: { location: "MenaMineheadDoubler", width: 32, height: 32 },
            sushiDoublers: { location: "MenaSushiDoubler", width: 32, height: 22 },
            jellyOperatorDoublers: { location: "MenaJellyOperatorDoublerIcon", width: 40, height: 36 },
        };
        return imageData[resource];
    }

    isMineheadUpgradeDoubled(index: number): boolean {
        return this.mineheadDoubledUpgradeIds.has(index);
    }

    isSushiUpgradeDoubled(index: number): boolean {
        return this.sushiDoubledUpgradeIds.has(index);
    }

    isJellyOperatorUpgradeDoubled(index: number): boolean {
        return this.jellyOperatorDoubledUpgradeIds.has(index);
    }

    getMissionAvailability(): MenagerieMissionAvailability {
        return { ...this.missionAvailability };
    }

    getLumiInputs(): MenagerieLumiInputs {
        return { ...this.lumiInputs };
    }


    getLumiSaveInputs(): MenagerieLumiSaveInputs {
        return {
            purpleJellyBonus: this.purpleJellyBonus,
            yellowConstructionBonus: this.yellowConstructionBonus,
        };
    }

    getPreparedOutput(): MenageriePreparedOutput {
        return {
            unlocks: this.unlocks,
            resourceBalances: this.resourceBalances,
            silverJellyfishMiscMultiplier: this.silverJellyfish.miscMultiplier,
            getBonusValue: index => this.getBonusValue(index),
            getBonusMultiplier: index => this.getBonusMultiplier(index),
            isMineheadUpgradeDoubled: index => this.isMineheadUpgradeDoubled(index),
            isSushiUpgradeDoubled: index => this.isSushiUpgradeDoubled(index),
            isJellyOperatorUpgradeDoubled: index => this.isJellyOperatorUpgradeDoubled(index),
        };
    }

    prepare(
        account: Readonly<Account>,
        eventShop: Readonly<EventShop>,
        companions: readonly Companion[],
    ): MenageriePreparedOutput {
        const bankBundleL = Number(account.hasBundleL);
        const bankBundleM = Number(account.hasBundleM);
        const eventShopBlackStars = Number(eventShop.isBonusOwned(60));
        const eventShopOrganicLabels = 5 * Number(eventShop.isBonusOwned(61));
        const ancientfishDoublers = getCompanionActiveBonus(companions, 149);

        this.availableUnlockCount = Math.round(
            Math.min(7, this.rank) + Math.floor(Math.max(0, this.rank - 7) / 2),
        );
        this.availableBonusCount = Math.round(
            Math.min(6, this.rank) + Math.floor(Math.max(0, this.rank - 6) / 2),
        );
        const getRequiredRank = (index: number, unlock: boolean): number => {
            let rank = 0;
            let count = 0;
            while (count <= index) {
                count = Math.round(unlock
                    ? Math.min(7, rank) + Math.floor(Math.max(0, rank - 7) / 2)
                    : Math.min(6, rank) + Math.floor(Math.max(0, rank - 6) / 2));
                if (count <= index) rank += 1;
            }
            return rank;
        };
        this.unlocks.forEach(unlock => {
            unlock.update(
                unlock.index < this.availableUnlockCount,
                this.lumiBalance,
                getRequiredRank(unlock.index, true),
            );
        });
        this.yellowJellyfish.update(this.unlocks[this.yellowJellyfish.data.unlockId].owned);
        this.bonuses.forEach(bonus => {
            bonus.update(
                bonus.index < this.availableBonusCount,
                this.lumiBalance,
                getRequiredRank(bonus.index, false),
            );
        });

        // Ancientfish adds selection capacity without selecting upgrades.
        const mineheadDoublersOwned = Math.round(this.getBonusValue(8) + (3 * bankBundleL + ancientfishDoublers));
        const sushiDoublersOwned = Math.round(this.getBonusValue(10) + (3 * bankBundleL + ancientfishDoublers));
        const jellyOperatorDoublersOwned = Math.round(this.getBonusValue(12) + (3 * bankBundleL + ancientfishDoublers));
        const blackStarsOwned = Math.round(this.getBonusValue(2) + (4 * bankBundleM + eventShopBlackStars));
        const organicLabels = Math.round(this.getBonusValue(6) + eventShopOrganicLabels);
        this.resourceBalances = {
            blackStarsOwned,
            blackStarsAvailable: Math.round(blackStarsOwned - this.blackStarsConsumed),
            organicLabels,
            organicLabelsAvailable: Math.round(organicLabels - this.organicLabelsConsumed),
            mineheadDoublersOwned,
            mineheadDoublers: Math.round(mineheadDoublersOwned - this.consumedDoublerCounts[0]),
            sushiDoublersOwned,
            sushiDoublers: Math.round(sushiDoublersOwned - this.consumedDoublerCounts[1]),
            jellyOperatorDoublersOwned,
            jellyOperatorDoublers: Math.round(jellyOperatorDoublersOwned - this.consumedDoublerCounts[2]),
        };

        return this.getPreparedOutput();
    }

    private updateSideJellyfish(
        account: Readonly<Account>,
        storage: Readonly<Storage>,
        players: readonly Player[],
    ): void {
        const equippedCount = (item: string): number => players.reduce(
            (count, player) => count + player.gear.equipment.filter(equipped => equipped?.internalName === item).length,
            0,
        );

        this.purpleJellyfish.update(
            this.unlocks[this.purpleJellyfish.data.unlockId].owned,
            account.totalMoney,
        );
        this.blueJellyfish.update(
            this.unlocks[this.blueJellyfish.data.unlockId].owned,
            storage.amountInStorage("Ladle"),
        );
        this.redJellyfish.update(
            this.unlocks[this.redJellyfish.data.unlockId].owned,
        );
        this.silverJellyfish.update(
            this.unlocks[this.silverJellyfish.data.unlockId].owned,
            account.obolFragments,
        );
        this.greenJellyfish.update(
            this.unlocks[this.greenJellyfish.data.unlockId].owned,
            item => storage.amountInStorage(item),
            equippedCount,
        );
    }

    updateMissions(inputs: {
        tome: Readonly<Tome>;
        farming: Readonly<Farming>;
        cooking: Readonly<Cooking>;
        sushi: Readonly<SushiStation>;
        hole: Readonly<Hole>;
        gaming: Readonly<Gaming>;
        bubba: Readonly<Bubba>;
        sailing: Readonly<Sailing>;
        sigils: Readonly<Sigils>;
        printer: Readonly<Printer>;
        worship: Readonly<Worship>;
        research: Readonly<ResearchCoreOutput>;
        sneaking: Readonly<Sneaking>;
        account: Readonly<Account>;
        coralKid: Readonly<CoralKid>;
        arcade: Readonly<ArcadeBonusesOutput>;
        clamworks: Readonly<Clamworks>;
        collider: Readonly<AtomCollider>;
        zenithMarket: Readonly<ZenithMarket>;
        dancingCoral: Readonly<DancingCoral>;
        alchemy: Readonly<Alchemy>;
        cards: readonly Card[];
        breeding: Readonly<Breeding>;
        eventShop: Readonly<EventShop>;
        companions: readonly Companion[];
        glimbo: Readonly<Glimbo>;
        storage: Readonly<Storage>;
        players: readonly Player[];
        oreMunchers: Readonly<OreMunchers>;
    }): void {
        const {
            tome,
            farming,
            cooking,
            sushi,
            hole,
            gaming,
            bubba,
            sailing,
            sigils,
            printer,
            worship,
            research,
            sneaking,
            account,
            coralKid,
            arcade,
            clamworks,
            collider,
            zenithMarket,
            dancingCoral,
            alchemy,
            cards,
            breeding,
            eventShop,
            companions,
            glimbo,
            storage,
            players,
            oreMunchers,
        } = inputs;
        const bankBundleK = Number(account.hasBankBundle);
        const bankBundleL = Number(account.hasBundleL);
        const bankBundleM = Number(account.hasBundleM);
        const jadeUpgrade47 = sneaking.jadeUpgrades.find(upgrade => upgrade.index === 47)!;
        const researchMissionBonus = research.getBonusForId(164, 1);
        this.missionAvailability = {
            baseline: 1,
            menagerieBonus: this.getBonusValue(0),
            researchBonus: researchMissionBonus,
            jadeEmporium: Number(jadeUpgrade47.purchased),
            bankBundle: 3 * bankBundleK,
            missionLimit: this.missions.length,
        };
        this.availableMissionCount = Math.round(Math.min(
            this.missionAvailability.missionLimit,
            this.missionAvailability.baseline
                + this.missionAvailability.menagerieBonus
                + this.missionAvailability.researchBonus
                + this.missionAvailability.jadeEmporium
                + this.missionAvailability.bankBundle,
        ));
        const savedLumiInputs = this.getLumiSaveInputs();
        this.lumiInputs = {
            coralKidBonus10: coralKid.getLumiGenerationBonus(),
            superbitType69: Number(gaming.isSuperbitPurchased(69)),
            arcadeBonus73: arcade.getBonus(73),
            ninjaEmporium47: Number(jadeUpgrade47.purchased),
            menagerieBonus1: this.getBonusValue(1),
            researchBonus165: research.getBonusForId(165),
            bankBundleK,
            bankBundleL,
            bankBundleM,
            purpleJellyBonus: savedLumiInputs.purpleJellyBonus,
            clamWorkBonus8: Number(clamworks.isBonusUnlocked(8)),
            crucibleBonus4: breeding.getCrucibleBonus(4),
            crucibleBonus14: breeding.getCrucibleBonus(14),
            yellowConstructionBonus: savedLumiInputs.yellowConstructionBonus,
            atomBonus16: collider.atoms[16].getBonus(),
            zenithMarketBonus11: zenithMarket.getBonusForId(11),
            dancingCoralBonus6: dancingCoral.getBonusFromIndex(6),
            lumiVialBonus: alchemy.getVialBonusForKey("7lumiadd"),
            researchBonus164: research.getBonusForId(164),
            cardLevel: cards.find(card => card.id === "w7b10")!.getLevels(),
            // Extra Lumi adds percentage points to the existing additive rate pool.
            eventShopLumiBonus: 50 * Number(eventShop.isBonusOwned(62)),
            maccieLumiPercent: getCompanionActiveBonus(companions, 116),
            oreMuncherLumiBonus: oreMunchers.getUpgradeBonus(3, 4),
        };

        if (this.rank === 0) {
            this.lumiPerHour = 0;
        } else {
            const lumiInputs = this.lumiInputs;
            const additivePool = lumiInputs.purpleJellyBonus
                + (25 * lumiInputs.clamWorkBonus8
                    + (10 * lumiInputs.crucibleBonus4
                        + (25 * lumiInputs.crucibleBonus14
                            + (lumiInputs.yellowConstructionBonus
                                + (lumiInputs.atomBonus16
                                    + (lumiInputs.zenithMarketBonus11
                                        + (lumiInputs.dancingCoralBonus6
                                            + (lumiInputs.lumiVialBonus
                                                + (lumiInputs.researchBonus164 + (Math.min(5 * lumiInputs.cardLevel, 50)
                                                    + (lumiInputs.eventShopLumiBonus + lumiInputs.maccieLumiPercent)))))))))));
            this.lumiPerHour = 10
                * (1 + lumiInputs.coralKidBonus10 / 100)
                * (1 + Math.min(0.25, lumiInputs.superbitType69))
                * (1 + lumiInputs.arcadeBonus73 / 100)
                * (1 + 10 * lumiInputs.ninjaEmporium47 / 100)
                * (1 + lumiInputs.menagerieBonus1 * this.rank / 100)
                * (1 + lumiInputs.researchBonus165 / 100)
                * (1 + lumiInputs.bankBundleK)
                * (1 + 2 * lumiInputs.bankBundleL)
                * (1 + 2 * lumiInputs.bankBundleM)
                * (1 + lumiInputs.oreMuncherLumiBonus / 100)
                * (1 + additivePool / 100);
        }

        this.missions.forEach(mission => {
            switch (mission.index) {
                case 0: mission.progress = tome.totalAccountLevel; break;
                case 2: mission.progress = this.depthProgress; break;
                case 3: mission.progress = this.cropCount; break;
                case 5: mission.progress = worship.totemInfo.reduce((total, totem) => total + totem.maxWave, 0); break;
                case 7: mission.progress = cooking.meals[0].level; break;
                case 10: mission.progress = sushi.getUniqueSushi(); break;
                case 12: mission.progress = hole.opalLedger.earned!; break;
                case 13: mission.progress = glimbo.totalTrades; break;
                case 15: mission.progress = farming.getTotalStickers(); break;
                case 16: mission.progress = tome.getHighestScore(); break;
                case 17: mission.progress = gaming.reclaimedCrownCount; break;
                case 20: {
                    const copperSample = printer.samples.flat().find(sample => sample.item === "Copper");
                    mission.progress = copperSample ? Math.ceil(Math.log10(copperSample.quantity)) : 0;
                    break;
                }
                case 21: mission.progress = this.greenStackCount; break;
                case 24: mission.progress = Math.floor(Math.log10(gaming.bits)); break;
                case 27: mission.progress = Math.round(bubba.ownedMegaflesh - 11); break;
                case 28: mission.progress = Math.round(gaming.palette.totalLevels); break;
                case 29: mission.progress = this.summoningBossKills; break;
                case 18: mission.progress = Math.round(sailing.artifacts.reduce((total, artifact) => total + Math.max(0, artifact.status), 0)); break;
                case 30: mission.progress = this.deathnoteBossPoints; break;
                case 31: mission.progress = Math.round(sigils.sigils.reduce((sum, sigil) => sum + sigil.boostLevel + 1, 0)); break;
            }
        });
        this.missions.forEach(mission => mission.update(
            mission.progress,
            mission.index < this.availableMissionCount,
        ));
        this.updateSideJellyfish(account, storage, players);
    }
}

export const menageriePreparedStep = defineStep({
    id: "menagerie.prepared",
    owner: "menagerie",
    requires: ["account.parsed", "eventShop.parsed", "companions.parsed"],
    run: (menagerie, deps) => menagerie.prepare(
        deps.get("account.parsed"),
        deps.get("eventShop.parsed"),
        deps.get("companions.parsed"),
    ),
    fallback: menagerie => menagerie.getPreparedOutput(),
});

export const menagerieMissionsStep = defineStep({
    id: "menagerie.missions",
    owner: "menagerie",
    requires: [
        "menagerie.prepared",
        "tome.bonuses",
        "farming.stickers",
        "cooking.parsed",
        "sushi.parsed",
        "hole.presentation",
        "gaming.core",
        "bubba.core",
        "sailing.artifacts",
        "sigils.core",
        "printer.core",
        "worship.totalizer",
        "research.core",
        "sneaking.parsed",
        "account.core",
        "coralKid.core",
        "arcade.bonuses",
        "clamworks.core",
        "collider.core",
        "zenithMarket.parsed",
        "dancingCoral.parsed",
        "alchemy.tomeBubbles",
        "cards.core",
        "breeding.shinies",
        "eventShop.parsed",
        "companions.parsed",
        "glimbo.core",
        "storage.core",
        "players.final",
        "oreMunchers.parsed",
    ],
    run: (menagerie, deps) => {
        menagerie.updateMissions({
            tome: deps.get("tome.bonuses"),
            farming: deps.get("farming.stickers"),
            cooking: deps.get("cooking.parsed"),
            sushi: deps.get("sushi.parsed"),
            hole: deps.get("hole.presentation"),
            gaming: deps.get("gaming.core"),
            bubba: deps.get("bubba.core"),
            sailing: deps.get("sailing.artifacts"),
            sigils: deps.get("sigils.core"),
            printer: deps.get("printer.core"),
            worship: deps.get("worship.totalizer"),
            research: deps.get("research.core"),
            sneaking: deps.get("sneaking.parsed"),
            account: deps.get("account.core"),
            coralKid: deps.get("coralKid.core"),
            arcade: deps.get("arcade.bonuses"),
            clamworks: deps.get("clamworks.core"),
            collider: deps.get("collider.core"),
            zenithMarket: deps.get("zenithMarket.parsed"),
            dancingCoral: deps.get("dancingCoral.parsed"),
            alchemy: deps.get("alchemy.tomeBubbles"),
            cards: deps.get("cards.core"),
            breeding: deps.get("breeding.shinies"),
            eventShop: deps.get("eventShop.parsed"),
            companions: deps.get("companions.parsed"),
            glimbo: deps.get("glimbo.core"),
            storage: deps.get("storage.core"),
            players: deps.get("players.final"),
            oreMunchers: deps.get("oreMunchers.parsed"),
        });
        return menagerie;
    },
});

