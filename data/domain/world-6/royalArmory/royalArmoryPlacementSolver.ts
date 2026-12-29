import type {
    CombinatorialSolver,
    SolverContext,
    SolverResult,
} from '../../../../lib/efficiencyEngine/combinatorialSolver';
import { registerCombinatorialSolver } from '../../../../lib/efficiencyEngine/solverRegistry';
import type { OutpostKind, OutpostRank } from './outposts';
import type { RoyalUnitRole } from './units';

// Worker-safe numeric enum mirrors so the solver module never imports heavy map/repo tables.
const KIND_RESOURCE_DEPOT = 0 as OutpostKind;
const KIND_SUPPORT_CAMP = 1 as OutpostKind;
const KIND_SAVAGE_STRONGHOLD = 2 as OutpostKind;

const RANK_TRADING = 0 as OutpostRank;
const RANK_INTEL = 1 as OutpostRank;
const RANK_MILITARY = 3 as OutpostRank;

const ROLE_TRADER = 1 as RoyalUnitRole.Trader;
const ROLE_GUARD = 2 as RoyalUnitRole.Guard;
const ROLE_SURVEYOR = 3 as RoyalUnitRole.Surveyor;
const ROLE_MILITIA = 4 as RoyalUnitRole.Militia;
const ROLE_COMMANDER = 5 as RoyalUnitRole.Commander;

export const ROYAL_ARMORY_PLACEMENT_SOLVER_ID = 'royal-armory-placement';

const SCORE_EPSILON = 1e-12;
const STAY_PUT_EPSILON = 1e-9;

export type RoyalArmoryPlacementObjective =
    | 'max-production'
    | 'max-rank-exp'
    | 'map-clearing'
    | 'node-upgrades';

export interface RoyalArmorySolverResourceNodeInput {
    readonly nodeId: number;
    readonly world: number;
    readonly order: number;
    readonly resourceType: number;
    readonly x: number;
    readonly y: number;
    readonly grade: number;
    readonly depleted: boolean;
    readonly availableQuantity: number;
    readonly maxQuantity: number;
}

export interface RoyalArmorySolverOutpostInput {
    readonly mapId: number;
    readonly mapName: string;
    readonly world: number;
    readonly x: number;
    readonly y: number;
    readonly outpostEligible: boolean;
    readonly expandedBarracksLevel: number;
    readonly advancedLogisticsLevel: number;
    readonly unlockedSlots: number;
    readonly militaryRankLevel: number;
    readonly purified: boolean;
    readonly glorified: boolean;
    readonly passiveWorkers: number;
    readonly passiveTraders: number;
    readonly passiveGuards: number;
    readonly passiveSurveyors: number;
    /** Exact collection rate when totalSupports = 0 and totalWorkers = 0. */
    readonly baseCollectionRateZeroSupportZeroWorker: number;
    /** Exact Rank EXP multipliers for ranks 0..4 when totalSupports = 0. */
    readonly baseRankExpMultipliersZeroSupport: readonly [number, number, number, number, number];
    /** Current rank levels 0..4 (for militia highest-rank tie-breaking). */
    readonly rankLevels: readonly [number, number, number, number, number];
    readonly currentKind: OutpostKind;
    readonly currentAssignedWorkers: number;
    readonly currentAssignedTraders: number;
    readonly currentAssignedGuards: number;
    readonly currentAssignedSurveyors: number;
    readonly currentLinks: readonly (
        | { readonly kind: 'resource'; readonly resourceId: number }
        | { readonly kind: 'support'; readonly mapId: number }
        | null
    )[];
}

export interface RoyalArmorySolverUnbuiltMapInput {
    readonly mapId: number;
    readonly mapName: string;
    readonly world: number;
    readonly clearedMonsters: number;
    readonly requiredKills: number;
    readonly remainingKills: number;
}

export interface RoyalArmorySolverMovableUnitInput {
    readonly unitKey: string;
    readonly world: number;
    readonly rosterIndex: number;
    readonly role: RoyalUnitRole.Militia | RoyalUnitRole.Commander | RoyalUnitRole.Knight | RoyalUnitRole.Priest;
    readonly currentMapId: number;
}

export interface RoyalArmoryOutpostAssignment {
    readonly mapId: number;
    readonly kind: OutpostKind;
    readonly assignedWorkers: number;
    readonly assignedTraders: number;
    readonly assignedGuards: number;
    readonly assignedSurveyors: number;
    readonly links: readonly (
        | { readonly kind: 'resource'; readonly resourceId: number }
        | { readonly kind: 'support'; readonly mapId: number }
        | null
    )[];
}

export interface RoyalArmoryMovableAssignment {
    readonly unitKey: string;
    readonly world: number;
    readonly rosterIndex: number;
    readonly role: RoyalUnitRole.Militia | RoyalUnitRole.Commander | RoyalUnitRole.Knight | RoyalUnitRole.Priest;
    readonly mapId: number;
}

export interface RoyalArmoryPlacementLayout {
    readonly outposts: readonly RoyalArmoryOutpostAssignment[];
    readonly movableUnits: readonly RoyalArmoryMovableAssignment[];
}

export interface RoyalArmoryPlacementSolverInput {
    readonly objective: RoyalArmoryPlacementObjective;
    readonly worldFilter: number | null;
    readonly resourceGradesUnlocked?: boolean;
    readonly maxSupportCampsPerWorld: number;
    readonly maxSavageStrongholdsPerWorld: number;
    readonly unlockedStationaryRoles: readonly (
        | RoyalUnitRole.Worker
        | RoyalUnitRole.Trader
        | RoyalUnitRole.Guard
        | RoyalUnitRole.Surveyor
    )[];
    readonly orbletRangeBonus: number;
    readonly guardRangeBonus: number;
    readonly militaryRankRangeBonus: number;
    readonly supportCollectionBonus: number;
    readonly supportExperienceBonus: number;
    readonly workerCollectionBonus: number;
    readonly savageCollectionMultiplier: number;
    readonly militiaClearRatePerHour: number;
    readonly militiaExperienceEnabled: boolean;
    readonly outposts: readonly RoyalArmorySolverOutpostInput[];
    readonly unbuiltMaps: readonly RoyalArmorySolverUnbuiltMapInput[];
    readonly resourceNodes: readonly RoyalArmorySolverResourceNodeInput[];
    readonly movableUnits: readonly RoyalArmorySolverMovableUnitInput[];
    readonly baselineLayout: RoyalArmoryPlacementLayout;
}

export interface RoyalArmoryPlacementEvaluation {
    readonly score: number;
    readonly totalProductionPerHour: number;
    readonly totalRankExpPerHour: number;
    readonly totalMilitiaClearPerHour: number;
    readonly fastestUnbuiltClearHours: number | null;
    readonly savageNodeGradesPer24h: number;
    readonly productionByResource: Readonly<Record<number, number>>;
}

export interface RoyalArmoryOutpostMove {
    readonly mapId: number;
    readonly mapName: string;
    readonly world: number;
    readonly current: RoyalArmoryOutpostAssignment;
    readonly recommended: RoyalArmoryOutpostAssignment;
    readonly kindChanged: boolean;
    readonly unitsChanged: boolean;
    readonly linksChanged: boolean;
}

export interface RoyalArmoryMovableMove {
    readonly unitKey: string;
    readonly world: number;
    readonly role: RoyalUnitRole.Militia | RoyalUnitRole.Commander | RoyalUnitRole.Knight | RoyalUnitRole.Priest;
    readonly currentMapId: number;
    readonly recommendedMapId: number;
}

export interface RoyalArmoryPlacementMoves {
    readonly outpostMoves: readonly RoyalArmoryOutpostMove[];
    readonly movableMoves: readonly RoyalArmoryMovableMove[];
    readonly totalMoves: number;
}

function nowMs(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
}

function computeConnectionRange(
    input: RoyalArmoryPlacementSolverInput,
    outpost: RoyalArmorySolverOutpostInput,
    assignedGuards: number,
): number {
    const totalGuards = assignedGuards + outpost.passiveGuards;
    return Math.floor(
        Math.min(
            999,
            80
                + input.orbletRangeBonus
                + (250 * (outpost.advancedLogisticsLevel / (outpost.advancedLogisticsLevel + 100))
                    + (input.guardRangeBonus * totalGuards
                        + outpost.militaryRankLevel * input.militaryRankRangeBonus)),
        ),
    );
}

function isResourceNodeInRange(
    outpost: RoyalArmorySolverOutpostInput,
    node: RoyalArmorySolverResourceNodeInput,
    connectionRange: number,
    allowDepleted: boolean = false,
): boolean {
    if (node.world !== outpost.world || (!allowDepleted && node.depleted) || node.y + 26 >= 800) {
        return false;
    }
    const dx = outpost.x + 15 - (node.x + 28);
    const dy = outpost.y + 13 - (node.y + 26);
    return Math.sqrt(dx * dx + dy * dy) <= Math.floor(connectionRange) + 15;
}

function isSupportTargetInRange(
    source: RoyalArmorySolverOutpostInput,
    target: RoyalArmorySolverOutpostInput,
    connectionRange: number,
): boolean {
    if (source.world !== target.world || source.mapId === target.mapId) {
        return false;
    }
    const dx = source.x - target.x;
    const dy = source.y - target.y;
    return Math.sqrt(dx * dx + dy * dy) <= Math.floor(connectionRange) + 8;
}

function getCollectionRate(
    input: RoyalArmoryPlacementSolverInput,
    outpost: RoyalArmorySolverOutpostInput,
    totalSupports: number,
    assignedWorkers: number,
): number {
    const totalWorkers = assignedWorkers + outpost.passiveWorkers;
    return outpost.baseCollectionRateZeroSupportZeroWorker
        * (1 + (input.supportCollectionBonus * totalSupports) / 100)
        * (1 + (input.workerCollectionBonus * totalWorkers) / 100);
}

function getRankExpMultiplier(
    input: RoyalArmoryPlacementSolverInput,
    outpost: RoyalArmorySolverOutpostInput,
    rank: OutpostRank,
    totalSupports: number,
): number {
    return outpost.baseRankExpMultipliersZeroSupport[rank]
        * (1 + (input.supportExperienceBonus * totalSupports) / 100);
}

function getActiveWorlds(input: RoyalArmoryPlacementSolverInput): number[] {
    if (input.worldFilter !== null) {
        return [input.worldFilter];
    }
    const worlds = new Set<number>();
    for (const o of input.outposts) worlds.add(o.world);
    for (const u of input.movableUnits) worlds.add(u.world);
    return Array.from(worlds).sort((a, b) => a - b);
}

function linksEqual(
    a: RoyalArmoryOutpostAssignment['links'],
    b: RoyalArmoryOutpostAssignment['links'],
): boolean {
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
        const la = a[i] ?? null;
        const lb = b[i] ?? null;
        if (la === null && lb === null) continue;
        if (la === null || lb === null) return false;
        if (la.kind !== lb.kind) return false;
        if (la.kind === 'resource' && lb.kind === 'resource' && la.resourceId !== lb.resourceId) return false;
        if (la.kind === 'support' && lb.kind === 'support' && la.mapId !== lb.mapId) return false;
    }
    return true;
}

/** Evaluates a Royal Armory Outpost & Unit layout with exact parity against `Outpost` & `RoyalArmory`. */
export function evaluateRoyalArmoryPlacement(
    input: RoyalArmoryPlacementSolverInput,
    layout: RoyalArmoryPlacementLayout,
): RoyalArmoryPlacementEvaluation {
    const outpostById = new Map<number, RoyalArmorySolverOutpostInput>();
    for (const o of input.outposts) {
        if (input.worldFilter === null || o.world === input.worldFilter) {
            outpostById.set(o.mapId, o);
        }
    }
    const unbuiltById = new Map<number, RoyalArmorySolverUnbuiltMapInput>();
    for (const m of input.unbuiltMaps) {
        if (input.worldFilter === null || m.world === input.worldFilter) {
            unbuiltById.set(m.mapId, m);
        }
    }
    const nodeById = new Map<number, RoyalArmorySolverResourceNodeInput>();
    for (const n of input.resourceNodes) {
        nodeById.set(n.nodeId, n);
    }

    const assignmentByMap = new Map<number, RoyalArmoryOutpostAssignment>();
    for (const a of layout.outposts) {
        if (outpostById.has(a.mapId)) {
            assignmentByMap.set(a.mapId, a);
        }
    }

    // Step 1: Count incoming support links to every outpost (mirrors `RoyalArmory.getTotalSupports`).
    const totalSupportsByMap = new Map<number, number>();
    for (const a of assignmentByMap.values()) {
        if (a.kind !== KIND_SUPPORT_CAMP) continue;
        for (const link of a.links) {
            if (link?.kind === 'support') {
                totalSupportsByMap.set(link.mapId, (totalSupportsByMap.get(link.mapId) ?? 0) + 1);
            }
        }
    }

    // Step 2: Evaluate production, savage depletion, and stationary rank XP per outpost.
    const productionByResource: Record<number, number> = {};
    let totalProductionPerHour = 0;
    let totalRankExpPerHour = 0;
    const nodeDepletionByNodeId = new Map<number, number>();

    for (const outpost of outpostById.values()) {
        const assign = assignmentByMap.get(outpost.mapId);
        if (!assign) continue;
        const supports = totalSupportsByMap.get(outpost.mapId) ?? 0;

        if (outpost.outpostEligible) {
            totalRankExpPerHour += getRankExpMultiplier(input, outpost, RANK_TRADING, supports)
                * (assign.assignedTraders + outpost.passiveTraders);
            totalRankExpPerHour += getRankExpMultiplier(input, outpost, RANK_INTEL, supports)
                * (assign.assignedSurveyors + outpost.passiveSurveyors);
        }

        const collectionRate = getCollectionRate(input, outpost, supports, assign.assignedWorkers);
        for (const link of assign.links) {
            if (!outpost.outpostEligible || link?.kind !== 'resource') continue;
            const node = nodeById.get(link.resourceId);
            if (!node || node.depleted) continue;
            const rate = collectionRate * (1 + (25 * node.grade) / 100);
            if (assign.kind === KIND_RESOURCE_DEPOT) {
                productionByResource[node.resourceType] = (productionByResource[node.resourceType] ?? 0) + rate;
                totalProductionPerHour += rate;
                nodeDepletionByNodeId.set(node.nodeId, (nodeDepletionByNodeId.get(node.nodeId) ?? 0) + rate);
            } else if (assign.kind === KIND_SAVAGE_STRONGHOLD) {
                const savageRate = input.savageCollectionMultiplier * rate;
                nodeDepletionByNodeId.set(node.nodeId, (nodeDepletionByNodeId.get(node.nodeId) ?? 0) + savageRate);
            }
        }
    }

    // Step 3: Evaluate movable units (world-locked).
    let totalMilitiaClearPerHour = 0;
    const militiaClearByUnbuiltMap = new Map<number, number>();
    for (const unit of layout.movableUnits) {
        if (input.worldFilter !== null && unit.world !== input.worldFilter) {
            continue;
        }
        const outpost = outpostById.get(unit.mapId);
        if (outpost) {
            const supports = totalSupportsByMap.get(outpost.mapId) ?? 0;
            if (unit.role >= ROLE_COMMANDER) {
                const rank = (unit.role - 3) as OutpostRank;
                totalRankExpPerHour += getRankExpMultiplier(input, outpost, rank, supports);
            } else if (input.militiaExperienceEnabled) {
                totalRankExpPerHour += getRankExpMultiplier(input, outpost, RANK_MILITARY, supports) / 2;
            }
        } else if (unit.role === ROLE_MILITIA) {
            const unbuilt = unbuiltById.get(unit.mapId);
            if (unbuilt && unbuilt.remainingKills > 0) {
                totalMilitiaClearPerHour += input.militiaClearRatePerHour;
                militiaClearByUnbuiltMap.set(
                    unbuilt.mapId,
                    (militiaClearByUnbuiltMap.get(unbuilt.mapId) ?? 0) + input.militiaClearRatePerHour,
                );
            }
        }
    }

    let fastestUnbuiltClearHours: number | null = null;
    let mapClearingScore = 0;
    for (const [mapId, clearRate] of militiaClearByUnbuiltMap.entries()) {
        const unbuilt = unbuiltById.get(mapId);
        if (!unbuilt || unbuilt.remainingKills <= 0 || clearRate <= 0) continue;
        const hours = unbuilt.remainingKills / clearRate;
        if (fastestUnbuiltClearHours === null || hours < fastestUnbuiltClearHours) {
            fastestUnbuiltClearHours = hours;
        }
        // Score weighted by 1 / hours (faster unlock of unbuilt outposts dominates).
        mapClearingScore += 1 / Math.max(0.01, hours);
    }

    let savageNodeGradesPer24h = 0;
    for (const [nodeId, depletionRate] of nodeDepletionByNodeId.entries()) {
        const node = nodeById.get(nodeId);
        if (!node || node.depleted || node.availableQuantity <= 0 || depletionRate <= 0) continue;
        savageNodeGradesPer24h += Math.min(1, (depletionRate * 24) / node.availableQuantity);
    }

    let score = 0;
    switch (input.objective) {
        case 'max-production':
            score = totalProductionPerHour;
            break;
        case 'max-rank-exp':
            score = totalRankExpPerHour;
            break;
        case 'map-clearing':
            score = mapClearingScore > 0 ? mapClearingScore * 1e6 + totalRankExpPerHour * 1e-6 : totalRankExpPerHour;
            break;
        case 'node-upgrades':
            // Maximize 24h node grade-ups across both Resource Depots and Savage Strongholds,
            // preferring Resource Depots (which keep the collected resources) on any tie.
            score = savageNodeGradesPer24h * 1e6 + Math.log10(1 + Math.max(0, totalProductionPerHour)) * 1e-2;
            break;
    }

    return {
        score,
        totalProductionPerHour,
        totalRankExpPerHour,
        totalMilitiaClearPerHour,
        fastestUnbuiltClearHours,
        savageNodeGradesPer24h,
        productionByResource,
    };
}

export function isRoyalArmoryLayoutCompatibleWithInput(
    input: RoyalArmoryPlacementSolverInput,
    layout: RoyalArmoryPlacementLayout,
): boolean {
    if (!layout || !Array.isArray(layout.outposts) || !Array.isArray(layout.movableUnits)) {
        return false;
    }
    const outpostById = new Map<number, RoyalArmorySolverOutpostInput>();
    for (const o of input.outposts) outpostById.set(o.mapId, o);

    const nodeById = new Map<number, RoyalArmorySolverResourceNodeInput>();
    for (const n of input.resourceNodes) nodeById.set(n.nodeId, n);

    const supportCountByWorld = new Map<number, number>();
    const savageCountByWorld = new Map<number, number>();

    for (const a of layout.outposts) {
        const o = outpostById.get(a.mapId);
        if (!o) return false;
        const totalAssigned = a.assignedWorkers + a.assignedTraders + a.assignedGuards + a.assignedSurveyors;
        if (totalAssigned > o.unlockedSlots) return false;
        if (a.kind === KIND_SUPPORT_CAMP) {
            const count = (supportCountByWorld.get(o.world) ?? 0) + 1;
            if (count > input.maxSupportCampsPerWorld) return false;
            supportCountByWorld.set(o.world, count);
        } else if (a.kind === KIND_SAVAGE_STRONGHOLD) {
            const count = (savageCountByWorld.get(o.world) ?? 0) + 1;
            if (count > input.maxSavageStrongholdsPerWorld) return false;
            savageCountByWorld.set(o.world, count);
        }
        const range = computeConnectionRange(input, o, a.assignedGuards);
        for (const link of a.links) {
            if (!link) continue;
            if (link.kind === 'resource') {
                const node = nodeById.get(link.resourceId);
                if (!node || !isResourceNodeInRange(o, node, range, true)) return false;
            } else {
                const target = outpostById.get(link.mapId);
                if (!target || !isSupportTargetInRange(o, target, range)) return false;
            }
        }
    }

    const unitByKey = new Map<string, RoyalArmorySolverMovableUnitInput>();
    for (const u of input.movableUnits) unitByKey.set(u.unitKey, u);
    if (layout.movableUnits.length !== input.movableUnits.length) return false;
    for (const u of layout.movableUnits) {
        const spec = unitByKey.get(u.unitKey);
        if (!spec || spec.world !== u.world || spec.role !== u.role) return false;
    }

    return true;
}

export function diffRoyalArmoryPlacements(
    input: RoyalArmoryPlacementSolverInput,
    current: RoyalArmoryPlacementLayout,
    recommended: RoyalArmoryPlacementLayout,
): RoyalArmoryPlacementMoves {
    const curOutpostById = new Map<number, RoyalArmoryOutpostAssignment>();
    for (const o of current.outposts) curOutpostById.set(o.mapId, o);

    const metaById = new Map<number, RoyalArmorySolverOutpostInput>();
    for (const o of input.outposts) metaById.set(o.mapId, o);

    const outpostMoves: RoyalArmoryOutpostMove[] = [];
    for (const rec of recommended.outposts) {
        const meta = metaById.get(rec.mapId);
        const cur = curOutpostById.get(rec.mapId);
        if (!meta || !cur) continue;
        if (input.worldFilter !== null && meta.world !== input.worldFilter) continue;

        const kindChanged = cur.kind !== rec.kind;
        const unitsChanged = (
            cur.assignedWorkers !== rec.assignedWorkers
            || cur.assignedTraders !== rec.assignedTraders
            || cur.assignedGuards !== rec.assignedGuards
            || cur.assignedSurveyors !== rec.assignedSurveyors
        );
        const linksChanged = !linksEqual(cur.links, rec.links);

        if (kindChanged || unitsChanged || linksChanged) {
            outpostMoves.push({
                mapId: rec.mapId,
                mapName: meta.mapName,
                world: meta.world,
                current: cur,
                recommended: rec,
                kindChanged,
                unitsChanged,
                linksChanged,
            });
        }
    }

    const curUnitByKey = new Map<string, RoyalArmoryMovableAssignment>();
    for (const u of current.movableUnits) curUnitByKey.set(u.unitKey, u);

    const movableMoves: RoyalArmoryMovableMove[] = [];
    for (const rec of recommended.movableUnits) {
        if (input.worldFilter !== null && rec.world !== input.worldFilter) continue;
        const cur = curUnitByKey.get(rec.unitKey);
        if (!cur) continue;
        if (cur.mapId !== rec.mapId) {
            movableMoves.push({
                unitKey: rec.unitKey,
                world: rec.world,
                role: rec.role,
                currentMapId: cur.mapId,
                recommendedMapId: rec.mapId,
            });
        }
    }

    outpostMoves.sort((a, b) => a.world - b.world || a.mapId - b.mapId);
    movableMoves.sort((a, b) => a.world - b.world || a.role - b.role || a.unitKey.localeCompare(b.unitKey));

    return {
        outpostMoves,
        movableMoves,
        totalMoves: outpostMoves.length + movableMoves.length,
    };
}

/**
 * Given a fixed Support Camp set + Savage Stronghold set + incoming support counts for one world,
 * computes the exact optimal stationary unit allocation + connection for every Outpost in that world.
 */
function optimizeOutpostForFixedSupports(
    input: RoyalArmoryPlacementSolverInput,
    outpost: RoyalArmorySolverOutpostInput,
    kind: OutpostKind,
    incomingSupports: number,
    worldNodes: readonly RoyalArmorySolverResourceNodeInput[],
    supportTargetMapId: number | null,
    supportTargetOutpost: RoyalArmorySolverOutpostInput | null,
): RoyalArmoryOutpostAssignment {
    const canTrader = input.unlockedStationaryRoles.includes(ROLE_TRADER);
    const canGuard = input.unlockedStationaryRoles.includes(ROLE_GUARD);
    const canSurveyor = input.unlockedStationaryRoles.includes(ROLE_SURVEYOR);

    const maxGuards = canGuard ? outpost.unlockedSlots : 0;
    const hasSecondLinkSlot = outpost.glorified || outpost.currentLinks[1] !== null;
    const fillRankXpSlots = (remainingSlots: number): { traders: number; surveyors: number; workers: number } => {
        if (remainingSlots <= 0) return { traders: 0, surveyors: 0, workers: 0 };
        const traderRate = canTrader ? getRankExpMultiplier(input, outpost, RANK_TRADING, incomingSupports) : -1;
        const surveyorRate = canSurveyor ? getRankExpMultiplier(input, outpost, RANK_INTEL, incomingSupports) : -1;
        const tied = Math.abs(traderRate - surveyorRate) <= Math.max(1, Math.abs(traderRate)) * SCORE_EPSILON;
        if (tied && traderRate > 0 && outpost.currentAssignedSurveyors > outpost.currentAssignedTraders) {
            return { traders: 0, surveyors: remainingSlots, workers: 0 };
        }
        if (traderRate >= surveyorRate && traderRate > 0) {
            return { traders: remainingSlots, surveyors: 0, workers: 0 };
        }
        if (surveyorRate > 0) {
            return { traders: 0, surveyors: remainingSlots, workers: 0 };
        }
        return { traders: 0, surveyors: 0, workers: remainingSlots };
    };

    if (kind === KIND_SUPPORT_CAMP) {
        // Find minimum Guards required to reach `supportTargetOutpost`.
        let neededGuards = 0;
        let reachable = false;
        if (supportTargetOutpost) {
            for (let g = 0; g <= maxGuards; g++) {
                const range = computeConnectionRange(input, outpost, g);
                if (isSupportTargetInRange(outpost, supportTargetOutpost, range)) {
                    neededGuards = g;
                    reachable = true;
                    break;
                }
            }
        }
        const rem = Math.max(0, outpost.unlockedSlots - neededGuards);
        const fill = fillRankXpSlots(rem);
        const primaryLink = reachable && supportTargetMapId !== null
            ? ({ kind: 'support', mapId: supportTargetMapId } as const)
            : null;
        return {
            mapId: outpost.mapId,
            kind: KIND_SUPPORT_CAMP,
            assignedWorkers: fill.workers,
            assignedTraders: fill.traders,
            assignedGuards: neededGuards,
            assignedSurveyors: fill.surveyors,
            links: [primaryLink, hasSecondLinkSlot ? primaryLink : null],
        };
    }

    if (input.objective === 'max-rank-exp') {
        // Maximize stationary Rank EXP/hr; keep any in-range resource link(s) as a free bonus with stay-put tie-breaks.
        const fill = fillRankXpSlots(outpost.unlockedSlots);
        const range = computeConnectionRange(input, outpost, 0);
        const cur0Id = outpost.currentLinks[0]?.kind === 'resource' ? outpost.currentLinks[0].resourceId : null;
        const cur1Id = outpost.currentLinks[1]?.kind === 'resource' ? outpost.currentLinks[1].resourceId : null;
        const activeInRange = worldNodes.filter((n) => isResourceNodeInRange(outpost, n, range, false));
        const inRange = activeInRange.length > 0
            ? activeInRange
            : worldNodes.filter((n) => isResourceNodeInRange(outpost, n, range, true));
        inRange.sort((a, b) => {
            if (b.grade !== a.grade) return b.grade - a.grade;
            const aCur = a.nodeId === cur0Id || a.nodeId === cur1Id ? 1 : 0;
            const bCur = b.nodeId === cur0Id || b.nodeId === cur1Id ? 1 : 0;
            if (bCur !== aCur) return bCur - aCur;
            return a.nodeId - b.nodeId;
        });
        const best0 = inRange[0] ?? null;
        const best1 = hasSecondLinkSlot ? (inRange[1] ?? best0) : null;
        return {
            mapId: outpost.mapId,
            kind: KIND_RESOURCE_DEPOT,
            assignedWorkers: fill.workers,
            assignedTraders: fill.traders,
            assignedGuards: 0,
            assignedSurveyors: fill.surveyors,
            links: [
                best0 ? { kind: 'resource', resourceId: best0.nodeId } : null,
                best1 ? { kind: 'resource', resourceId: best1.nodeId } : null,
            ],
        };
    }

    // ResourceDepot or SavageStronghold: test every valid guard count 0..maxGuards,
    // putting all remaining slots into Workers, and pick the best in-range node(s).
    const currentLink0NodeId = outpost.currentLinks[0]?.kind === 'resource' ? outpost.currentLinks[0].resourceId : null;
    const currentLink1NodeId = outpost.currentLinks[1]?.kind === 'resource' ? outpost.currentLinks[1].resourceId : null;
    let bestScore = -1;
    let bestResult: RoyalArmoryOutpostAssignment = {
        mapId: outpost.mapId,
        kind,
        assignedWorkers: outpost.unlockedSlots,
        assignedTraders: 0,
        assignedGuards: 0,
        assignedSurveyors: 0,
        links: [null, null],
    };

    const scoreNode = (collectionRate: number, node: RoyalArmorySolverResourceNodeInput): number => {
        const prodRate = collectionRate * (1 + (25 * node.grade) / 100);
        if (kind === KIND_SAVAGE_STRONGHOLD) {
            const savageRate = input.savageCollectionMultiplier * prodRate;
            return node.availableQuantity > 0
                ? Math.min(1, (savageRate * 24) / node.availableQuantity) * 1e9 + savageRate
                : 0;
        }
        return prodRate;
    };

    for (let g = 0; g <= maxGuards; g++) {
        const workers = outpost.unlockedSlots - g;
        const range = computeConnectionRange(input, outpost, g);
        const collectionRate = getCollectionRate(input, outpost, incomingSupports, workers);

        const activeNodes = worldNodes.filter((node) => isResourceNodeInRange(outpost, node, range, false));
        const candidateNodes = activeNodes.length > 0
            ? activeNodes
            : worldNodes.filter((node) => isResourceNodeInRange(outpost, node, range, true));
        const scoredNodes = candidateNodes
            .map((node) => ({
                node,
                score: node.depleted ? 1e-9 * (1 + node.grade) : scoreNode(collectionRate, node),
            }));
        if (scoredNodes.length === 0) continue;

        scoredNodes.sort((a, b) => {
            const diff = b.score - a.score;
            if (Math.abs(diff) > Math.max(1, Math.abs(b.score)) * SCORE_EPSILON) return diff;
            const aCur = a.node.nodeId === currentLink0NodeId || a.node.nodeId === currentLink1NodeId ? 1 : 0;
            const bCur = b.node.nodeId === currentLink0NodeId || b.node.nodeId === currentLink1NodeId ? 1 : 0;
            if (bCur !== aCur) return bCur - aCur;
            return a.node.nodeId - b.node.nodeId;
        });

        const top0 = scoredNodes[0];
        const top1 = hasSecondLinkSlot ? (scoredNodes[1] ?? top0) : null;
        const candidateScore = top0.score + (top1 ? top1.score : 0);
        const matchesCurrentLinks =
            currentLink0NodeId === top0.node.nodeId
            && (hasSecondLinkSlot ? currentLink1NodeId === top1?.node.nodeId : currentLink1NodeId === null);
        const stayPutBonus = (
            outpost.currentKind === kind
            && outpost.currentAssignedGuards === g
            && outpost.currentAssignedWorkers === workers
            && matchesCurrentLinks
                ? Math.max(1, Math.abs(candidateScore)) * STAY_PUT_EPSILON
                : 0
        );
        if (candidateScore + stayPutBonus > bestScore) {
            bestScore = candidateScore + stayPutBonus;
            bestResult = {
                mapId: outpost.mapId,
                kind,
                assignedWorkers: workers,
                assignedTraders: 0,
                assignedGuards: g,
                assignedSurveyors: 0,
                links: [
                    { kind: 'resource', resourceId: top0.node.nodeId },
                    top1 ? { kind: 'resource', resourceId: top1.node.nodeId } : null,
                ],
            };
        }
    }

    return bestResult;
}

/**
 * Assigns movable units for one world with stay-put tie-breaking among identical-role units.
 */
function assignMovableUnitsForWorld(
    input: RoyalArmoryPlacementSolverInput,
    worldOutposts: readonly RoyalArmorySolverOutpostInput[],
    worldUnbuilt: readonly RoyalArmorySolverUnbuiltMapInput[],
    worldMovables: readonly RoyalArmorySolverMovableUnitInput[],
    incomingSupportsByMap: ReadonlyMap<number, number>,
): RoyalArmoryMovableAssignment[] {
    if (worldMovables.length === 0) return [];

    // Group units by role so identical-role units stay on their current map when assigned to a multiset of target maps.
    const byRole = new Map<RoyalUnitRole, RoyalArmorySolverMovableUnitInput[]>();
    for (const u of worldMovables) {
        const list = byRole.get(u.role) ?? [];
        list.push(u);
        byRole.set(u.role, list);
    }

    const result: RoyalArmoryMovableAssignment[] = [];

    for (const [role, units] of byRole.entries()) {
        // Compute target map multiset (canonical, independent of current unit locations).
        const targetMaps: number[] = [];

        if (role === ROLE_MILITIA) {
            const unbuiltWithKills = worldUnbuilt
                .filter((m) => m.remainingKills > 0)
                .sort((a, b) => a.remainingKills - b.remainingKills || a.mapId - b.mapId);

            if (
                (input.objective === 'map-clearing' || !input.militiaExperienceEnabled)
                && unbuiltWithKills.length > 0
            ) {
                // Focus Militia on the fastest-to-clear unbuilt map (stacking unlocks the next Outpost quickest).
                const targetMap = unbuiltWithKills[0].mapId;
                for (let i = 0; i < units.length; i++) targetMaps.push(targetMap);
            } else if (input.militiaExperienceEnabled && worldOutposts.length > 0) {
                let bestOutpost = worldOutposts[0];
                let bestRate = -1;
                for (const o of worldOutposts) {
                    const rate = getRankExpMultiplier(input, o, RANK_MILITARY, incomingSupportsByMap.get(o.mapId) ?? 0);
                    if (rate > bestRate + SCORE_EPSILON * Math.max(1, bestRate) || (Math.abs(rate - bestRate) <= SCORE_EPSILON * Math.max(1, bestRate) && o.mapId < bestOutpost.mapId)) {
                        bestRate = rate;
                        bestOutpost = o;
                    }
                }
                for (let i = 0; i < units.length; i++) targetMaps.push(bestOutpost.mapId);
            } else {
                for (const u of units) targetMaps.push(u.currentMapId);
            }
        } else if (worldOutposts.length > 0) {
            const rank = (role - 3) as OutpostRank;
            let bestOutpost = worldOutposts[0];
            let bestRate = -1;
            for (const o of worldOutposts) {
                const rate = getRankExpMultiplier(input, o, rank, incomingSupportsByMap.get(o.mapId) ?? 0);
                if (rate > bestRate + SCORE_EPSILON * Math.max(1, bestRate) || (Math.abs(rate - bestRate) <= SCORE_EPSILON * Math.max(1, bestRate) && o.mapId < bestOutpost.mapId)) {
                    bestRate = rate;
                    bestOutpost = o;
                }
            }
            for (let i = 0; i < units.length; i++) targetMaps.push(bestOutpost.mapId);
        } else {
            for (const u of units) targetMaps.push(u.currentMapId);
        }

        // Stay-put matching: units already on a target map keep their slot first.
        const remainingCounts = new Map<number, number>();
        for (const mapId of targetMaps) {
            remainingCounts.set(mapId, (remainingCounts.get(mapId) ?? 0) + 1);
        }
        const matched = new Map<string, number>();
        for (const u of units) {
            const avail = remainingCounts.get(u.currentMapId) ?? 0;
            if (avail > 0) {
                matched.set(u.unitKey, u.currentMapId);
                remainingCounts.set(u.currentMapId, avail - 1);
            }
        }
        const leftoverTargets: number[] = [];
        for (const [mapId, count] of remainingCounts.entries()) {
            for (let i = 0; i < count; i++) leftoverTargets.push(mapId);
        }
        let cursor = 0;
        for (const u of units) {
            const assignedMap = matched.get(u.unitKey) ?? leftoverTargets[cursor++] ?? u.currentMapId;
            result.push({
                unitKey: u.unitKey,
                world: u.world,
                rosterIndex: u.rosterIndex,
                role: u.role,
                mapId: assignedMap,
            });
        }
    }

    return result;
}

function solveWorld(
    input: RoyalArmoryPlacementSolverInput,
    world: number,
): {
    outposts: RoyalArmoryOutpostAssignment[];
    movableUnits: RoyalArmoryMovableAssignment[];
} {
    const worldOutposts = input.outposts
        .filter((o) => o.world === world)
        .sort((a, b) => a.mapId - b.mapId);
    const worldUnbuilt = input.unbuiltMaps.filter((m) => m.world === world);
    // Keep all world nodes (including temporarily depleted ones) so we never recommend removing an outpost's link.
    const worldNodes = input.resourceNodes.filter((n) => n.world === world);
    const worldMovables = input.movableUnits.filter((u) => u.world === world);

    if (worldOutposts.length === 0) {
        return {
            outposts: [],
            movableUnits: assignMovableUnitsForWorld(input, worldOutposts, worldUnbuilt, worldMovables, new Map()),
        };
    }

    // For Fastest Map Clearing, Outpost kinds/stationary units/links do not speed up Militia clearing:
    // preserve the player's existing Outpost setup and ONLY optimize Movable Units!
    if (input.objective === 'map-clearing') {
        const worldOutpostIds = new Set(worldOutposts.map((o) => o.mapId));
        const keptOutposts = input.baselineLayout.outposts.filter((o) => worldOutpostIds.has(o.mapId));
        const incomingSupports = new Map<number, number>();
        for (const o of keptOutposts) {
            if (o.kind !== KIND_SUPPORT_CAMP) continue;
            for (const link of o.links) {
                if (link?.kind === 'support') {
                    incomingSupports.set(link.mapId, (incomingSupports.get(link.mapId) ?? 0) + 1);
                }
            }
        }
        const movableUnits = assignMovableUnitsForWorld(
            input,
            worldOutposts,
            worldUnbuilt,
            worldMovables,
            incomingSupports,
        );
        return {
            outposts: keptOutposts,
            movableUnits,
        };
    }

    const outpostById = new Map<number, RoyalArmorySolverOutpostInput>();
    for (const o of worldOutposts) outpostById.set(o.mapId, o);

    // Precompute which target outposts each outpost can support (at max possible guard range).
    const maxGuardsAvailable = input.unlockedStationaryRoles.includes(ROLE_GUARD);
    const reachableTargetsBySource = new Map<number, RoyalArmorySolverOutpostInput[]>();
    for (const src of worldOutposts) {
        const maxRange = computeConnectionRange(input, src, maxGuardsAvailable ? src.unlockedSlots : 0);
        const targets: RoyalArmorySolverOutpostInput[] = [];
        for (const tgt of worldOutposts) {
            if (isSupportTargetInRange(src, tgt, maxRange)) {
                targets.push(tgt);
            }
        }
        reachableTargetsBySource.set(src.mapId, targets);
    }

    const buildWorldCandidate = (
        supportEdges: ReadonlyMap<number, number>,
        savageMapIds: ReadonlySet<number>,
    ): {
        outposts: RoyalArmoryOutpostAssignment[];
        movableUnits: RoyalArmoryMovableAssignment[];
        score: number;
    } => {
        const incomingSupports = new Map<number, number>();
        for (const targetId of supportEdges.values()) {
            incomingSupports.set(targetId, (incomingSupports.get(targetId) ?? 0) + 1);
        }

        const outposts: RoyalArmoryOutpostAssignment[] = worldOutposts.map((o) => {
            if (supportEdges.has(o.mapId)) {
                const targetId = supportEdges.get(o.mapId)!;
                return optimizeOutpostForFixedSupports(
                    input,
                    o,
                    KIND_SUPPORT_CAMP,
                    incomingSupports.get(o.mapId) ?? 0,
                    worldNodes,
                    targetId,
                    outpostById.get(targetId) ?? null,
                );
            }
            const kind = savageMapIds.has(o.mapId) ? KIND_SAVAGE_STRONGHOLD : KIND_RESOURCE_DEPOT;
            return optimizeOutpostForFixedSupports(
                input,
                o,
                kind,
                incomingSupports.get(o.mapId) ?? 0,
                worldNodes,
                null,
                null,
            );
        });

        const movableUnits = assignMovableUnitsForWorld(
            input,
            worldOutposts,
            worldUnbuilt,
            worldMovables,
            incomingSupports,
        );

        const evalInput: RoyalArmoryPlacementSolverInput = {
            ...input,
            worldFilter: world,
        };
        const ev = evaluateRoyalArmoryPlacement(evalInput, { outposts, movableUnits });
        return { outposts, movableUnits, score: ev.score };
    };

    // Start from canonical baseline (zero supports, zero savages — or greedy Savage picks for node-upgrades).
    const supportEdges = new Map<number, number>();
    const savageMapIds = new Set<number>();

    if (input.objective === 'node-upgrades' && input.maxSavageStrongholdsPerWorld > 0) {
        // Greedily pick up to maxSavageStrongholdsPerWorld outposts that maximize node-upgrades score.
        let currentBest = buildWorldCandidate(supportEdges, savageMapIds);
        for (let step = 0; step < input.maxSavageStrongholdsPerWorld; step++) {
            let bestMapId = -1;
            let bestCand = currentBest;
            for (const o of worldOutposts) {
                if (savageMapIds.has(o.mapId)) continue;
                savageMapIds.add(o.mapId);
                const cand = buildWorldCandidate(supportEdges, savageMapIds);
                if (cand.score > bestCand.score + Math.max(1, bestCand.score) * SCORE_EPSILON) {
                    bestCand = cand;
                    bestMapId = o.mapId;
                }
                savageMapIds.delete(o.mapId);
            }
            if (bestMapId === -1) break;
            savageMapIds.add(bestMapId);
            currentBest = bestCand;
        }
    }

    // Greedily add Support Camps up to `maxSupportCampsPerWorld`, choosing best (source -> target) edge.
    let bestCandidate = buildWorldCandidate(supportEdges, savageMapIds);

    if (input.maxSupportCampsPerWorld > 0 && worldOutposts.length >= 2) {
        for (let step = 0; step < input.maxSupportCampsPerWorld; step++) {
            let bestEdge: { src: number; tgt: number } | null = null;
            let bestNext = bestCandidate;

            for (const src of worldOutposts) {
                if (supportEdges.has(src.mapId) || savageMapIds.has(src.mapId)) continue;
                const targets = reachableTargetsBySource.get(src.mapId) ?? [];
                for (const tgt of targets) {
                    if (supportEdges.has(tgt.mapId)) continue;
                    supportEdges.set(src.mapId, tgt.mapId);
                    const cand = buildWorldCandidate(supportEdges, savageMapIds);
                    if (cand.score > bestNext.score + Math.max(1, bestNext.score) * SCORE_EPSILON) {
                        bestNext = cand;
                        bestEdge = { src: src.mapId, tgt: tgt.mapId };
                    }
                    supportEdges.delete(src.mapId);
                }
            }

            if (!bestEdge) break;
            supportEdges.set(bestEdge.src, bestEdge.tgt);
            bestCandidate = bestNext;
        }

        // Single-edge retarget / swap polish for Support Camps.
        if (supportEdges.size > 0) {
            let improved = true;
            let pass = 0;
            while (improved && pass < 3) {
                improved = false;
                pass += 1;
                const currentSources = Array.from(supportEdges.keys());
                for (const srcId of currentSources) {
                    const prevTarget = supportEdges.get(srcId)!;
                    supportEdges.delete(srcId);

                    let bestEdge: { src: number; tgt: number } = { src: srcId, tgt: prevTarget };
                    for (const altSrc of worldOutposts) {
                        if (supportEdges.has(altSrc.mapId) || savageMapIds.has(altSrc.mapId)) continue;
                        const targets = reachableTargetsBySource.get(altSrc.mapId) ?? [];
                        for (const altTgt of targets) {
                            if (supportEdges.has(altTgt.mapId)) continue;
                            supportEdges.set(altSrc.mapId, altTgt.mapId);
                            const cand = buildWorldCandidate(supportEdges, savageMapIds);
                            if (cand.score > bestCandidate.score + Math.max(1, bestCandidate.score) * SCORE_EPSILON) {
                                bestCandidate = cand;
                                bestEdge = { src: altSrc.mapId, tgt: altTgt.mapId };
                                improved = true;
                            }
                            supportEdges.delete(altSrc.mapId);
                        }
                    }
                    supportEdges.set(bestEdge.src, bestEdge.tgt);
                }
            }
        }
    }

    // Compare against this world's exact baseline so we never regress or churn an already-optimal world.
    const worldOutpostIds = new Set(worldOutposts.map((o) => o.mapId));
    const worldBaselineOutposts = input.baselineLayout.outposts.filter((o) => worldOutpostIds.has(o.mapId));
    const worldBaselineMovables = input.baselineLayout.movableUnits.filter((u) => u.world === world);
    const worldScopedInput: RoyalArmoryPlacementSolverInput = {
        ...input,
        worldFilter: world,
    };
    const worldBaselineScore = evaluateRoyalArmoryPlacement(worldScopedInput, {
        outposts: worldBaselineOutposts,
        movableUnits: worldBaselineMovables,
    }).score;

    const worldTol = Math.max(1, Math.abs(bestCandidate.score), Math.abs(worldBaselineScore)) * SCORE_EPSILON;
    if (bestCandidate.score <= worldBaselineScore + worldTol) {
        return {
            outposts: worldBaselineOutposts,
            movableUnits: worldBaselineMovables,
        };
    }

    return {
        outposts: bestCandidate.outposts,
        movableUnits: bestCandidate.movableUnits,
    };
}

/**
 * Combinatorial solver for World 6 Royal Armory Outpost kinds, resource/support connections,
 * stationary unit slots, and world-locked movable unit placements.
 */
export class RoyalArmoryPlacementSolver
    implements CombinatorialSolver<RoyalArmoryPlacementSolverInput, RoyalArmoryPlacementLayout>
{
    readonly id = ROYAL_ARMORY_PLACEMENT_SOLVER_ID;
    readonly name = 'Royal Armory Outpost & Unit Placement';

    evaluate(input: RoyalArmoryPlacementSolverInput, solution: RoyalArmoryPlacementLayout): number {
        return evaluateRoyalArmoryPlacement(input, solution).score;
    }

    solve(
        input: RoyalArmoryPlacementSolverInput,
        context?: SolverContext,
    ): SolverResult<RoyalArmoryPlacementLayout> {
        const startMs = nowMs();
        const baselineEval = evaluateRoyalArmoryPlacement(input, input.baselineLayout);

        if (context?.signal?.aborted) {
            return {
                solution: input.baselineLayout,
                score: baselineEval.score,
                baselineScore: baselineEval.score,
                converged: false,
                iterations: 0,
                elapsedMs: Math.max(0, nowMs() - startMs),
                cancelled: true,
            };
        }

        const activeWorlds = getActiveWorlds(input);
        const solvedOutpostsByMap = new Map<number, RoyalArmoryOutpostAssignment>();
        const solvedMovablesByKey = new Map<string, RoyalArmoryMovableAssignment>();

        // Preserve baseline for any world outside worldFilter.
        for (const o of input.baselineLayout.outposts) solvedOutpostsByMap.set(o.mapId, o);
        for (const u of input.baselineLayout.movableUnits) solvedMovablesByKey.set(u.unitKey, u);

        let iterations = 0;
        let cancelled = false;
        for (const world of activeWorlds) {
            if (context?.signal?.aborted) {
                cancelled = true;
                break;
            }
            const worldResult = solveWorld(input, world);
            iterations += Math.max(1, worldResult.outposts.length);
            for (const o of worldResult.outposts) solvedOutpostsByMap.set(o.mapId, o);
            for (const u of worldResult.movableUnits) solvedMovablesByKey.set(u.unitKey, u);

            context?.onProgress?.({
                evaluated: iterations,
                bestScore: baselineEval.score,
                elapsedMs: nowMs() - startMs,
                phase: `world-${world + 1}`,
            });
        }

        const candidateLayout: RoyalArmoryPlacementLayout = {
            outposts: Array.from(solvedOutpostsByMap.values()).sort((a, b) => a.mapId - b.mapId),
            movableUnits: input.baselineLayout.movableUnits.map(
                (u) => solvedMovablesByKey.get(u.unitKey) ?? u,
            ),
        };
        const candidateEval = evaluateRoyalArmoryPlacement(input, candidateLayout);
        const tol = Math.max(Math.abs(candidateEval.score), Math.abs(baselineEval.score)) * SCORE_EPSILON;
        const useCandidate = !cancelled && candidateEval.score > baselineEval.score + tol;

        return {
            solution: useCandidate ? candidateLayout : input.baselineLayout,
            score: useCandidate ? candidateEval.score : baselineEval.score,
            baselineScore: baselineEval.score,
            converged: !cancelled,
            iterations,
            elapsedMs: Math.max(0, nowMs() - startMs),
            cancelled,
        };
    }
}

export const royalArmoryPlacementSolver = new RoyalArmoryPlacementSolver();
registerCombinatorialSolver(royalArmoryPlacementSolver);
