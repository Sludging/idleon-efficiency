import { MapInfo } from '../../maps';
import { OUTPOST_RANKS, OutpostRank } from './outposts';
import type { RoyalArmory } from './royalArmory';
import {
    type RoyalArmoryMovableAssignment,
    type RoyalArmoryOutpostAssignment,
    type RoyalArmoryPlacementLayout,
    type RoyalArmoryPlacementObjective,
    type RoyalArmoryPlacementSolverInput,
    type RoyalArmorySolverMovableUnitInput,
    type RoyalArmorySolverOutpostInput,
    type RoyalArmorySolverResourceNodeInput,
    type RoyalArmorySolverUnbuiltMapInput,
} from './royalArmoryPlacementSolver';
import { RoyalUnitRole } from './units';

/** Extracts current Royal Armory Outpost & Unit layout into a plain structured-cloneable layout. */
export function extractCurrentRoyalArmoryLayout(armory: RoyalArmory): RoyalArmoryPlacementLayout {
    const outposts: RoyalArmoryOutpostAssignment[] = [];
    for (const map of armory.mapStates.values()) {
        if (!map.isOutpost()) continue;
        outposts.push({
            mapId: map.mapId,
            kind: map.kind,
            assignedWorkers: map.units.getAssignedCount(RoyalUnitRole.Worker),
            assignedTraders: map.units.getAssignedCount(RoyalUnitRole.Trader),
            assignedGuards: map.units.getAssignedCount(RoyalUnitRole.Guard),
            assignedSurveyors: map.units.getAssignedCount(RoyalUnitRole.Surveyor),
            links: [map.connections[0] ?? null, map.connections[1] ?? null],
        });
    }
    outposts.sort((a, b) => a.mapId - b.mapId);

    const movableUnits: RoyalArmoryMovableAssignment[] = armory.units.roster.map((unit) => ({
        unitKey: `${unit.world}:${unit.rosterIndex}`,
        world: unit.world,
        rosterIndex: unit.rosterIndex,
        role: unit.role,
        mapId: unit.stationedMapId,
    }));

    return { outposts, movableUnits };
}

/** Builds a plain structured-cloneable input for the Royal Armory Outpost & Unit Placement Solver. */
export function buildRoyalArmoryPlacementSolverInput(
    armory: RoyalArmory,
    objective: RoyalArmoryPlacementObjective,
    worldFilter: number | null = null,
): RoyalArmoryPlacementSolverInput {
    const unlockedStationaryRoles: (
        | RoyalUnitRole.Worker
        | RoyalUnitRole.Trader
        | RoyalUnitRole.Guard
        | RoyalUnitRole.Surveyor
    )[] = [RoyalUnitRole.Worker];
    if (armory.getUpgradeBonus(27) > 0) unlockedStationaryRoles.push(RoyalUnitRole.Trader);
    if (armory.getUpgradeBonus(28) > 0) unlockedStationaryRoles.push(RoyalUnitRole.Guard);
    if (armory.getUpgradeBonus(29) > 0) unlockedStationaryRoles.push(RoyalUnitRole.Surveyor);

    const outposts: RoyalArmorySolverOutpostInput[] = [];
    const unbuiltMaps: RoyalArmorySolverUnbuiltMapInput[] = [];

    const supportCollBonus = armory.resourceCollectionBonuses.supportCollectionBonus;
    const workerCollBonus = armory.resourceCollectionBonuses.workerCollectionBonus;
    const supportExpBonus = armory.rankExperienceBonuses.supportExperienceBonus;

    for (const map of armory.mapStates.values()) {
        const meta = MapInfo[map.mapId]?.data;
        if (!meta) continue;
        if (map.isOutpost()) {
            const curRate = armory.getOutpostResourceRate(map.mapId);
            const curSupportFactor = 1 + (supportCollBonus * map.totalSupports) / 100;
            const curWorkerFactor = 1 + (workerCollBonus * map.units.getTotalCount(RoyalUnitRole.Worker)) / 100;
            const baseRateZero = curSupportFactor > 0 && curWorkerFactor > 0
                ? curRate / (curSupportFactor * curWorkerFactor)
                : 0;

            const curExpSupportFactor = 1 + (supportExpBonus * map.totalSupports) / 100;
            const baseRankExp: [number, number, number, number, number] = [0, 0, 0, 0, 0];
            const rankLevels: [number, number, number, number, number] = [0, 0, 0, 0, 0];
            for (const rank of OUTPOST_RANKS) {
                const mult = map.getRankExperienceMultiplier(rank);
                baseRankExp[rank] = curExpSupportFactor > 0 ? mult / curExpSupportFactor : 0;
                rankLevels[rank] = map.getRankProgress(rank).level;
            }

            const currentAssignedWorkers = map.units.getAssignedCount(RoyalUnitRole.Worker);
            const currentAssignedTraders = map.units.getAssignedCount(RoyalUnitRole.Trader);
            const currentAssignedGuards = map.units.getAssignedCount(RoyalUnitRole.Guard);
            const currentAssignedSurveyors = map.units.getAssignedCount(RoyalUnitRole.Surveyor);
            const currentAssignedTotal = currentAssignedWorkers + currentAssignedTraders + currentAssignedGuards + currentAssignedSurveyors;

            outposts.push({
                mapId: map.mapId,
                mapName: meta.map.name,
                world: map.worldIndex,
                x: meta.x,
                y: meta.y,
                outpostEligible: map.outpostEligible,
                expandedBarracksLevel: map.expandedBarracksLevel,
                advancedLogisticsLevel: map.advancedLogisticsLevel,
                unlockedSlots: Math.max(currentAssignedTotal, Math.min(9, 1 + map.expandedBarracksLevel)),
                militaryRankLevel: map.getRankProgress(OutpostRank.Military).level,
                purified: map.purified,
                glorified: map.glorified,
                passiveWorkers: map.units.getPassiveCount(RoyalUnitRole.Worker),
                passiveTraders: map.units.getPassiveCount(RoyalUnitRole.Trader),
                passiveGuards: map.units.getPassiveCount(RoyalUnitRole.Guard),
                passiveSurveyors: map.units.getPassiveCount(RoyalUnitRole.Surveyor),
                baseCollectionRateZeroSupportZeroWorker: baseRateZero,
                baseRankExpMultipliersZeroSupport: baseRankExp,
                rankLevels,
                currentKind: map.kind,
                currentAssignedWorkers,
                currentAssignedTraders,
                currentAssignedGuards,
                currentAssignedSurveyors,
                currentLinks: [map.connections[0] ?? null, map.connections[1] ?? null],
            });
        } else if (map.outpostEligible && armory.getOutpostWorldUnlock(map.worldIndex).unlocked) {
            const req = map.requiredOutpostKills ?? 0;
            unbuiltMaps.push({
                mapId: map.mapId,
                mapName: meta.map.name,
                world: map.worldIndex,
                clearedMonsters: map.clearedMonsters,
                requiredKills: req,
                remainingKills: Math.max(0, req - map.clearedMonsters),
            });
        }
    }

    outposts.sort((a, b) => a.mapId - b.mapId);
    unbuiltMaps.sort((a, b) => a.mapId - b.mapId);

    const resourceNodes: RoyalArmorySolverResourceNodeInput[] = armory.resourceNodes.nodes.map((node) => ({
        nodeId: node.nodeId,
        world: node.world,
        order: node.order,
        resourceType: node.resourceType,
        x: node.x,
        y: node.y,
        grade: node.grade,
        depleted: node.depleted,
        availableQuantity: node.getAvailableQuantity(),
        maxQuantity: node.getMaximumQuantity(),
    }));

    const movableUnits: RoyalArmorySolverMovableUnitInput[] = armory.units.roster.map((unit) => ({
        unitKey: `${unit.world}:${unit.rosterIndex}`,
        world: unit.world,
        rosterIndex: unit.rosterIndex,
        role: unit.role,
        currentMapId: unit.stationedMapId,
    }));

    const baselineLayout = extractCurrentRoyalArmoryLayout(armory);

    return {
        objective,
        worldFilter,
        resourceGradesUnlocked: armory.getUpgradeBonus(0) > 0,
        maxSupportCampsPerWorld: Math.max(0, Math.floor(armory.getUpgradeBonus(42))),
        maxSavageStrongholdsPerWorld: Math.max(0, Math.floor(armory.getUpgradeBonus(44))),
        unlockedStationaryRoles,
        orbletRangeBonus: armory.getOrbletMarketBonus(8),
        guardRangeBonus: armory.units.getRole(RoyalUnitRole.Guard).effect,
        militaryRankRangeBonus: armory.getUpgradeBonus(74),
        supportCollectionBonus: supportCollBonus,
        supportExperienceBonus: supportExpBonus,
        workerCollectionBonus: workerCollBonus,
        savageCollectionMultiplier: armory.productionBonuses.savageCollectionMultiplier,
        militiaClearRatePerHour: armory.units.getRole(RoyalUnitRole.Militia).effect,
        militiaExperienceEnabled: armory.rankExperienceBonuses.militiaExperienceEnabled,
        outposts,
        unbuiltMaps,
        resourceNodes,
        movableUnits,
        baselineLayout,
    };
}
