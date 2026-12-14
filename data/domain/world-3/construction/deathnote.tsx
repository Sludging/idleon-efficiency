import { nFormatter, range } from "../../../utility";
import { Domain, RawData } from "../../base/domain";
import { defineStep } from "../../base/pipeline";
import { EnemyInfo } from '../../enemies';
import { ImageData } from '../../imageData';
import { Item } from "../../items";
import { MapInfo } from "../../maps";
import { initEnemyRepo } from "../../data/EnemyRepo";
import { AFKTypeEnum } from "../../enum/aFKTypeEnum";
import type { StaticRepositories } from "../../repositories";

export interface CelestialSkullTask {
    readonly id: 'kills' | 'knockout' | 'medallion' | 'arcane' | 'crystalSkulls';
    readonly label: string;
    readonly completed: boolean;
    readonly detail: string;
    readonly current?: number;
    readonly required?: number;
}

export interface CelestialSkullMobInfo {
    readonly mobId: string;
    readonly name: string;
    readonly world: string;
    readonly mapIndex: number;
    readonly flatIndex: number;
    readonly currentKills: number;
    readonly imageData?: ImageData;
}

export interface CelestialSkullPrepRow {
    readonly flatIndex: number;
    readonly mobId: string;
    readonly name: string;
    readonly world: string;
    readonly imageData?: ImageData;
    readonly currentKills: number;
    readonly requiredKills: number;
    readonly killsDone: boolean;
    readonly knockoutDone: boolean;
    readonly medallionDone: boolean;
    readonly arcaneDone: boolean;
    readonly missingNonKillTasks: readonly string[];
    readonly allPrepDone: boolean;
}

export const deathNoteMobOrder = [
    ["mushG", "mushR", "frogG", "beanG", "slimeG", "snakeG", "carrotO", "goblinG", "plank", "frogBIG", "poopSmall", "ratB", "branch", "acorn", "mushW"],
    ["jarSand", "mimicA", "crabcake", "coconut", "sandcastle", "pincermin", "potato", "steak", "moonman", "sandgiant", "snailZ"],
    ["sheep", "flake", "stache", "bloque", "mamoth", "snowball", "penguin", "thermostat", "glass", "snakeB", "speaker", "eye", "ram", "skele2"],
    ["mushP", "w4a2", "w4a3", "demonP", "w4b2", "w4b1", "w4b3", "w4b4", "w4b5", "w4c1", "w4c2", "w4c3", "w4c4"],
    ["w5a1", "w5a2", "w5a3", "w5a4", "w5a5", "w5b1", "w5b2", "w5b3", "w5b4", "w5b5", "w5b6", "w5c1", "w5c2"],
    ["w6a1", "w6a2", "w6a3", "w6a4", "w6a5", "w6b1", "w6b2", "w6b3", "w6b4", "w6c1", "w6c2", "w6d1", "w6d2", "w6d3"],
    ["w7a1", "w7a2", "w7a3", "w7a4", "w7a5", "w7a6", "w7a7", "w7a8", "w7a9", "w7a10", "w7a11", "w7a12", "w7b1", "w7b2", "w7b3", "w7b4", "w7b5", "w7b6", "w7b7", "w7b8", "w7b9", "w7b10", "w7b11", "w7b12"]
];

export const deathNoteMinibossesOrder = "slimeB poopBig babayaga babaHour babaMummy mini3a mini4a mini5a mini6a fm_rat".split(" ");

export class CelestialSkulls {
    unlocked = false;
    claimedSkulls = 0;
    crystalSkullsDropped = 0;
    deathbringerKnockouts = 0;
    mobOrder: string[] = [];
    knockoutOrder: string[] = [];
    arcaneClearedMapIds: Set<number> = new Set();
    collectedMedallions: Set<string> = new Set();
    private mobKillsById: Map<string, number> = new Map();
    targetMobInfo?: CelestialSkullMobInfo;
    tasks: CelestialSkullTask[] = [];

    reset(): void {
        this.unlocked = false;
        this.claimedSkulls = 0;
        this.crystalSkullsDropped = 0;
        this.deathbringerKnockouts = 0;
        this.arcaneClearedMapIds = new Set();
        this.collectedMedallions = new Set();
        this.mobKillsById = new Map();
        this.targetMobInfo = undefined;
        this.tasks = [];
    }

    getTargetMobId(): string | undefined {
        return this.mobOrder[this.claimedSkulls];
    }

    getTotalMobCount(): number {
        return this.mobOrder.length;
    }

    getMobFlatIndex(mobId: string): number {
        return this.mobOrder.indexOf(mobId);
    }

    isMobCelestial(mobId: string): boolean {
        if (!this.unlocked) {
            return false;
        }
        const index = this.getMobFlatIndex(mobId);
        return index >= 0 && index < this.claimedSkulls;
    }

    getClaimedMobNames(): Set<string> {
        const names = new Set<string>();
        if (!this.unlocked || this.claimedSkulls <= 0) {
            return names;
        }
        const claimedIds = this.mobOrder.slice(0, this.claimedSkulls);
        for (const mobId of claimedIds) {
            const enemy = EnemyInfo.find(entry => entry.id === mobId);
            if (enemy) {
                names.add(enemy.details.Name);
            }
        }
        return names;
    }

    isMobCurrentTarget(mobId: string): boolean {
        return this.unlocked && this.getTargetMobId() === mobId;
    }

    getMaxOverkillTierBonus(): number {
        return this.claimedSkulls;
    }

    getKillsRequired(claimed: number = this.claimedSkulls): number {
        return 1e12 * Math.pow(1.2, claimed);
    }

    getCrystalSkullsRequired(claimed: number = this.claimedSkulls): number {
        return Math.round(1 + claimed + 2 * Math.floor(claimed / 10));
    }

    getCrystalSkullDropDenominator(claimed: number = this.claimedSkulls): number {
        return (1e4 + Math.min(3e4, 5e3 * claimed)) * Math.pow(1.15, claimed);
    }

    getBonus(index: 0 | 1 | 2): number {
        switch (index) {
            case 0:
                return Math.max(1, 1 + (5 * this.claimedSkulls) / 100);
            case 1:
                return Math.max(1, 1 + (this.claimedSkulls - 19) / 100);
            case 2:
                return Math.max(1, 1 + (3 * (this.claimedSkulls - 39)) / 100);
        }
    }

    isReadyToClaim(): boolean {
        return this.unlocked
            && this.targetMobInfo !== undefined
            && this.tasks.length === 5
            && this.tasks.every(task => task.completed);
    }

    getUpcomingMobs(count: number = 3): CelestialSkullMobInfo[] {
        const result: CelestialSkullMobInfo[] = [];
        for (let offset = 1; offset <= count; offset++) {
            const flatIndex = this.claimedSkulls + offset;
            const mobId = this.mobOrder[flatIndex];
            if (!mobId) {
                break;
            }
            const enemy = EnemyInfo.find(entry => entry.id === mobId);
            const map = MapInfo.find(entry => entry.data.enemy === mobId);
            result.push({
                mobId,
                name: enemy?.details.Name ?? mobId,
                world: enemy?.mapData?.world ?? '',
                mapIndex: map?.index ?? -1,
                flatIndex,
                currentKills: 0,
                imageData: enemy?.getImageData(),
            });
        }
        return result;
    }

    getUpcomingPrepRows(): CelestialSkullPrepRow[] {
        const rows: CelestialSkullPrepRow[] = [];
        for (let flatIndex = this.claimedSkulls + 1; flatIndex < this.mobOrder.length; flatIndex++) {
            const mobId = this.mobOrder[flatIndex];
            const enemy = EnemyInfo.find(entry => entry.id === mobId);
            const map = MapInfo.find(entry => entry.data.enemy === mobId);
            const mapIndex = map?.index ?? -1;
            const currentKills = this.mobKillsById.get(mobId) ?? 0;
            const requiredKills = this.getKillsRequired(flatIndex);
            const killsDone = currentKills > requiredKills;
            const knockoutIndex = this.knockoutOrder.indexOf(mobId);
            const knockoutDone = this.deathbringerKnockouts > knockoutIndex;
            const medallionDone = this.collectedMedallions.has(mobId);
            const arcaneDone = mapIndex >= 0 && this.arcaneClearedMapIds.has(mapIndex);

            const missingNonKillTasks: string[] = [];
            if (!knockoutDone) missingNonKillTasks.push('Knockout');
            if (!medallionDone) missingNonKillTasks.push('Medallion');
            if (!arcaneDone) missingNonKillTasks.push('Arcane Cultist Clear');

            rows.push({
                flatIndex,
                mobId,
                name: enemy?.details.Name ?? mobId,
                world: enemy?.mapData?.world ?? '',
                imageData: enemy?.getImageData(),
                currentKills,
                requiredKills,
                killsDone,
                knockoutDone,
                medallionDone,
                arcaneDone,
                missingNonKillTasks,
                allPrepDone: killsDone && missingNonKillTasks.length === 0,
            });
        }
        return rows;
    }

    updateTaskProgress(mobKillCount: Map<string, number[]>, medallionsCollected: readonly unknown[]): void {
        this.collectedMedallions = new Set(medallionsCollected.map(String));
        this.mobKillsById = new Map();
        mobKillCount.forEach((killsList, mobId) => {
            this.mobKillsById.set(
                mobId,
                killsList.reduce((sum, kills) => sum + Math.round(kills), 0),
            );
        });
        const targetMobId = this.getTargetMobId();
        if (!targetMobId) {
            this.targetMobInfo = undefined;
            this.tasks = [];
            return;
        }

        const enemy = EnemyInfo.find(entry => entry.id === targetMobId);
        const map = MapInfo.find(entry => entry.data.enemy === targetMobId);
        const mapIndex = map?.index ?? -1;
        const mobName = enemy?.details.Name ?? targetMobId;
        const currentKills = (mobKillCount.get(targetMobId) ?? []).reduce((sum, kills) => sum + Math.round(kills), 0);

        this.targetMobInfo = {
            mobId: targetMobId,
            name: mobName,
            world: enemy?.mapData?.world ?? '',
            mapIndex,
            flatIndex: this.claimedSkulls,
            currentKills,
            imageData: enemy?.getImageData(),
        };

        const killsRequired = this.getKillsRequired();
        const killsDone = currentKills > killsRequired;

        // Monsters outside the Deathbringer knockout list (index -1) count as complete.
        const knockoutIndex = this.knockoutOrder.indexOf(targetMobId);
        const knockoutDone = this.deathbringerKnockouts > knockoutIndex;

        const medallionDone = this.collectedMedallions.has(targetMobId);

        const arcaneDone = mapIndex >= 0 && this.arcaneClearedMapIds.has(mapIndex);

        const crystalRequired = this.getCrystalSkullsRequired();
        const crystalDone = this.crystalSkullsDropped >= crystalRequired;

        this.tasks = [
            {
                id: 'kills',
                label: 'Death Note Kills',
                completed: killsDone,
                detail: `${nFormatter(currentKills)} / ${nFormatter(killsRequired)}`,
                current: currentKills,
                required: killsRequired,
            },
            {
                id: 'knockout',
                label: 'Deathbringer Knockout',
                completed: knockoutDone,
                detail: knockoutDone ? 'Completed' : 'Not defeated yet',
            },
            {
                id: 'medallion',
                label: 'Windwalker Medallion',
                completed: medallionDone,
                detail: medallionDone ? 'Collected' : 'Not collected yet',
            },
            {
                id: 'arcane',
                label: 'Arcane Cultist Map Clear',
                completed: arcaneDone,
                detail: arcaneDone ? 'Cleared' : 'Not cleared yet',
            },
            {
                id: 'crystalSkulls',
                label: 'Crystal Skulls',
                completed: crystalDone,
                detail: `${this.crystalSkullsDropped} / ${crystalRequired}`,
                current: this.crystalSkullsDropped,
                required: crystalRequired,
            },
        ];
    }
}

export class Deathnote extends Domain {
    mobKillCount: Map<string, number[]> = new Map()
    playerKillsByMap: Map<number, Map<number, number>> = new Map();
    private playerKillsLeftToAdvance: Map<number, number[][]> = new Map();
    hasRiftBonus: boolean = false;
    hasMinibosses: boolean = false;
    celestialSkulls: CelestialSkulls = new CelestialSkulls();
    private totalWorldRank: number = 0;

    getDeathnoteRank = (killCount: number) => {
        switch (true) {
            case killCount < 25000: return 0;
            case killCount > 25000 && killCount < 100000: return 1;
            case killCount > 100000 && killCount < 250000: return 2;
            case killCount > 250000 && killCount < 500000: return 3;
            case killCount > 500000 && killCount < 1000000: return 4;
            case killCount > 1000000 && killCount < 5000000: return 5;
            case killCount > 5000000 && killCount < 100000000: return 7;
            case killCount > 100000000 && killCount < 1000000000: return 10;
            case killCount > 1000000000: return this.hasRiftBonus ? 20 : 10;
            default: return 0;
        }
    }

    getEclipseSkullsDamageBonus = (): number => {
        let skullCount = 0;
        for (let worldIndex = 0; worldIndex < 6; worldIndex++) {
            for (const mob of deathNoteMobOrder[worldIndex]) {
                const mobKills = this.mobKillCount.get(mob);
                let totalKills = 0;
                if (mobKills) {
                    for (const kills of mobKills) {
                        totalKills += kills;
                    }
                }
                if (this.getDeathnoteRank(totalKills) >= 15) {
                    skullCount++;
                }
            }
        }

        return 5 * skullCount;
    }

    getKillsLeftToAdvance(playerID: number, mapIndex: number): number | undefined {
        return this.playerKillsLeftToAdvance.get(playerID)?.[mapIndex]?.[0];
    }

    getNormalWorldRank = (killCount: number, eclipseSkullsActive: boolean): number => {
        switch (true) {
            case killCount < 25000: return 0;
            case killCount < 100000: return 1;
            case killCount < 250000: return 2;
            case killCount < 500000: return 3;
            case killCount < 1000000: return 4;
            case killCount < 5000000: return 5;
            case killCount < 100000000: return 7;
            case killCount > 1000000000 && eclipseSkullsActive: return 20;
            default: return 10;
        }
    }

    getDeathnoteMinibossRank = (killCount: number) => {
        switch (true) {
            case killCount < 100: return 0;
            case killCount < 250: return 1;
            case killCount < 1000: return 2;
            case killCount < 5000: return 3;
            case killCount < 25000: return 4;
            case killCount < 100000: return 5;
            case killCount < 1000000: return 7;
            default: return 10;
        }
    }

    getNextRankReq = (rank: number) => {
        switch (rank) {
            case 0: return 25000;
            case 1: return 100000;
            case 2: return 250000;
            case 3: return 500000;
            case 4: return 1000000;
            case 5: return 5000000;
            case 7: return 100000000;
            case 10: return this.hasRiftBonus ? 1000000000 : 0;
            default: return 0;
        }
    }

    getNextMinibossRankReq = (rank: number) => {
        switch (rank) {
            case 0: return 100;
            case 1: return 250;
            case 2: return 1000;
            case 3: return 5000;
            case 4: return 25000;
            case 5: return 100000;
            case 7: return 1000000;
            default: return 0;
        }
    }

    getRankImageData = (rank: number): ImageData => {
        if (rank == 0) {
            return {
                location: 'Blank',
                height: 25,
                width: 20
            };
        }
        const iconNumber = rank - 1 - Math.floor(rank / 7) - 2 * Math.floor(rank / 10);
        return {
            location: `StatusSkull${iconNumber}`,
            height: 25,
            width: 20
        };
    }

    getKillsMap = (): Map<string, Map<string, number>> => {
        const toReturn = new Map<string, Map<string, number>>();
        const monsterInfo = EnemyInfo;

        this.mobKillCount.forEach((killArray, mobName) => {
            const monsterData = monsterInfo.find((monster) => monster.id == mobName);
            const killCount = killArray.reduce((sum, killCount) => sum += Math.round(killCount), 0);
            if (monsterData?.mapData?.world) {
                if (!toReturn.has(monsterData.mapData.world)) {
                    toReturn.set(monsterData.mapData.world, new Map<string, number>());
                }

                toReturn.get(monsterData.mapData.world)?.set(monsterData.details.Name, killCount);
            } else if (monsterData && this.hasMinibosses && deathNoteMinibossesOrder.includes(monsterData?.id ?? "")) {
                // Need the monster to be loaded, the Jade upgrade purchased and the monster to be part of the miniboss list
                // If all that then mean it should be displayed on the Minibosses section
                if (!toReturn.has("Minibosses")) {
                    toReturn.set("Minibosses", new Map<string, number>());
                }

                toReturn.get("Minibosses")?.set(monsterData.details.Name, killCount);
            }
        });

        return toReturn;
    }

    getTotalRank = (): number => {
        const killsMap = this.getKillsMap();
        let totalRank = 0;
        [...killsMap.entries()].forEach(([worldName, deathnoteMobs]) => {
            totalRank += [...deathnoteMobs.values()].reduce((sum, killCount) => sum + (worldName == "Minibosses" ? this.getDeathnoteMinibossRank(killCount) : this.getDeathnoteRank(killCount)), 0);
        });

        return totalRank;
    }

    prepareWorldRanks = (eclipseSkullsActive: boolean): void => {
        let totalWorldRank = 0;
        for (const world of deathNoteMobOrder) {
            for (const monster of world) {
                const killCount = this.mobKillCount.get(monster)!.reduce((sum, killCount) => sum + Math.round(killCount), 0);
                totalWorldRank += this.getNormalWorldRank(killCount, eclipseSkullsActive);
            }
        }

        this.totalWorldRank = totalWorldRank;
    }

    getTotalWorldRank = (): number => {
        return this.totalWorldRank;
    }

    getMinibossRank = (): number => {
        let rank = 0;
        for (const monster of deathNoteMinibossesOrder) {
            const kills = this.mobKillCount.get(monster)?.reduce((sum, count) => sum + Math.round(count), 0) ?? 0;
            rank += this.getDeathnoteMinibossRank(kills);
        }
        return rank;
    }

    getWorldRank = (worldIndex: number): number => {
        const worldMobs = deathNoteMobOrder[worldIndex];
        if (!worldMobs) {
            return 0;
        }
        let rank = 0;
        for (const monster of worldMobs) {
            const kills = this.mobKillCount.get(monster)?.reduce((sum, count) => sum + Math.round(count), 0) ?? 0;
            rank += this.getNormalWorldRank(kills, this.hasRiftBonus);
        }
        return rank;
    }

    getRawKeys(): RawData[] {
        return [
            { key: "KLA_", perPlayer: true, default: [] },
            { key: "Tess", perPlayer: false, default: [] },
        ]
    }

    init(_allItems: Item[], _charCount: number, repositories?: StaticRepositories) {
        deathNoteMinibossesOrder.forEach((monster) => {
            this.mobKillCount.set(monster, []);
        })
        deathNoteMobOrder.forEach((world) => {
            world.forEach((monster) => {
                this.mobKillCount.set(monster, []);
            })
        })
        if (repositories) {
            this.celestialSkulls.mobOrder = repositories.get("DeathNote").map(entry => entry.data.sourceId);
            this.celestialSkulls.knockoutOrder = [...(repositories.get("RandoList")[104]?.data.elements ?? [])];
        }

        return this;
    }

    parse(data: Map<string, any>): void {
        const deathNote = data.get(this.getDataKey()) as Deathnote;

        // init again to reset the data set;
        // TODO: This is very ugly, need to do better.
        deathNote.init([], 0);
        deathNote.playerKillsLeftToAdvance.clear();
        deathNote.celestialSkulls.reset();
        const optionList = (data.get("OptLacc") ?? []) as (number | string)[];
        deathNote.celestialSkulls.deathbringerKnockouts = Number(optionList[334] ?? 0);
        deathNote.celestialSkulls.claimedSkulls = Number(optionList[670] ?? 0);
        deathNote.celestialSkulls.crystalSkullsDropped = Number(optionList[671] ?? 0);
        const tess = (data.get("Tess") ?? []) as unknown[][];
        const clearedMapEntries = Array.isArray(tess[0]) ? tess[0] : [];
        const clearedMapIds = new Set<number>();
        for (const entry of clearedMapEntries) {
            const match = /^(\d+)_0$/.exec(String(entry));
            if (match) {
                clearedMapIds.add(Number(match[1]));
            }
        }
        deathNote.celestialSkulls.arcaneClearedMapIds = clearedMapIds;

        const enemyRepo = initEnemyRepo();

        const charCount = data.get("charCount") as number;
        const klaData = range(0, charCount).map((_, i) => { return data.get(`KLA_${i}`) }) as number[][][];
        klaData.forEach((playerKillData, playerID) => {
            deathNote.playerKillsLeftToAdvance.set(playerID, playerKillData);
        });

        // Get the kill count per map (so we can get values for strange maps that can be chowed/zowed)
        klaData.forEach((playerKillData, pIndex) => {
            deathNote.playerKillsByMap.set(pIndex, new Map());
            playerKillData.forEach((mapInfo, mapIndex) => {
                if (mapIndex < MapInfo.length) {
                    // Rework this whole section to not use MapInfo
                    const mapData = MapInfo[mapIndex];
                    const killCount = mapData.data.portalRequirements[0] - mapInfo[0];
                    const enemy = enemyRepo.find(enemy => enemy.id == mapData.data.enemy);
                    // Seems like you can kill Nothing and undefined enemies.
                    // TODO: Will be easier to do if we based everything the enemyRepo instead of the old data.
                    if (enemy?.data.details.AFKtype != AFKTypeEnum.Fighting) {
                        return;
                    }

                    deathNote.playerKillsByMap.get(pIndex)?.set(mapIndex, killCount);
                }
            });
        })

        // Get the Deathnote kills for each mob in the death note list
        deathNoteMobOrder.forEach((world) => {
            world.forEach((monster) => {
                const mapData = MapInfo.find(map => map.data.enemy == monster);
                if (mapData) {
                    klaData.forEach(playerKillData => {
                        if (mapData.index < playerKillData.length) {
                            const killCount = mapData.data.portalRequirements[0] - playerKillData[mapData.index][0];
                            // Every mob should be there as they're inserted during init
                            deathNote.mobKillCount.get(monster)?.push(killCount);
                        }
                    })
                }
            })
        })
    }
}

declare module "../../pipeline/capabilities" {
    interface DomainRegistry {
        deathnote: Deathnote;
    }

    interface CapabilityMap {
        "deathnote.core": Deathnote;
    }
}

export const deathnoteCoreStep = defineStep({
    id: "deathnote.core",
    owner: "deathnote",
    requires: ["sneaking.parsed", "rift.parsed", "compass.parsed"],
    run: (deathNote, deps) => {
        const sneaking = deps.get("sneaking.parsed");
        const rift = deps.get("rift.parsed");
        const compass = deps.get("compass.parsed");

        deathNote.hasMinibosses = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 7)?.purchased ?? false;
        if (deathNote.hasMinibosses) {
            sneaking.minibossKills.forEach((killCount, index) => {
                if (index < deathNoteMinibossesOrder.length && deathNote.mobKillCount.has(deathNoteMinibossesOrder[index])) {
                    deathNote.mobKillCount.get(deathNoteMinibossesOrder[index])?.push(killCount);
                }
            });
        }

        const eclipseSkullsActive = rift.bonuses.find(bonus => bonus.name == "Eclipse Skulls")?.active ?? false;
        deathNote.hasRiftBonus = eclipseSkullsActive;
        deathNote.celestialSkulls.unlocked = rift.hasCelestialSkullsUnlocked();
        deathNote.celestialSkulls.updateTaskProgress(deathNote.mobKillCount, compass.medallionsCollected);
        deathNote.prepareWorldRanks(eclipseSkullsActive);

        return deathNote;
    },
});
