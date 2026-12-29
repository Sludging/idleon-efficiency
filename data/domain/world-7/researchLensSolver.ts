import type {
    CombinatorialSolver,
    SolverContext,
    SolverResult,
} from '../../../lib/efficiencyEngine/combinatorialSolver';
import { registerCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';
import type { ResearchGrid, ResearchLensKind } from './research';

export const RESEARCH_LENS_SOLVER_ID = 'research-lens';

const DEFAULT_OBSERVATION_COLUMNS = 8;
const COOPERATIVE_CHECK_STRIDE = 256;
const SCORE_EPSILON = 1e-12;
const LARGE_KALEIDOSCOPE_THRESHOLD = 6;
const BALANCED_REFERENCE_MAX_ITERATIONS = 50_000;
const LOCAL_SEARCH_MAX_STEPS = 200;

export type ResearchLensObjective =
    | 'max-exp'
    | 'insight-exp-roi'
    | 'max-insight'
    | 'fastest-insight-levels'
    | 'balanced';

export interface ResearchLensObservationInput {
    readonly index: number;
    readonly eligibleForStudy: boolean;
    readonly kaleidoscopeLegal: boolean;
    readonly baseExpPerGlassPerHour: number;
    readonly localInsightFactor: number;
    readonly remainingInsightExp: number;
    readonly insightLevel?: number;
}

export interface ObservationLensAssignment {
    readonly observationIndex: number;
    readonly magnifyingGlasses: number;
    readonly opticalMonocles: number;
    readonly kaleidoscopes: number;
}

export interface ResearchLensLayout {
    readonly assignments: readonly ObservationLensAssignment[];
}

export interface ResearchLensSolverInput {
    readonly columns: number;
    readonly capacityPerObservation: number;
    readonly magnifyingGlasses: number;
    readonly opticalMonocles: number;
    readonly kaleidoscopes: number;
    readonly kaleidoscopeBoostPercent: number;
    readonly sharedExpMultiplier: number;
    readonly sharedInsightMultiplier: number;
    readonly objective: ResearchLensObjective;
    readonly balancedExpWeight?: number;
    /** Grid Node 93 bonus (% Research EXP per Insight level on that Observation). */
    readonly localInsightExpPerLevelPercent?: number;
    /** Grid Node 94 bonus (% additive Research EXP per total Insight level across all Observations). */
    readonly totalInsightExpPerLevelPercent?: number;
    /** Current sum of additive Research EXP% contributors (Grid 94 adds into 1 + additiveExpPercent / 100). */
    readonly additiveExpPercent?: number;
    readonly observations: readonly ResearchLensObservationInput[];
    readonly baselineLayout: ResearchLensLayout;
}

export interface ResearchLensRates {
    readonly expPerHour: number;
    readonly insightAccrualPerHour: number;
    readonly insightLevelsPerHour: number;
    /** Projected future permanent Research EXP/hr gained per hour spent leveling Insight with current Monocles. */
    readonly monocleExpRoiPerHour: number;
}

export interface ResearchLensEvaluation extends ResearchLensRates {
    readonly score: number;
}

export interface ResearchLensObservationRate {
    readonly observationIndex: number;
    readonly magnifyingGlasses: number;
    readonly opticalMonocles: number;
    readonly kaleidoscopes: number;
    readonly supportingKaleidoscopes: number;
    readonly kaleidoscopeMultiplier: number;
    readonly expPerHour: number;
    readonly insightAccrualPerHour: number;
    readonly insightLevelsPerHour: number;
}

export interface ResearchInsightBreakEvenRow {
    readonly observationIndex: number;
    readonly insightLevel: number;
    readonly monoclesAssigned: number;
    readonly glassesAssigned: number;
    readonly insightPerHour: number;
    readonly remainingInsightExp: number;
    readonly hoursToNextLevel: number;
    readonly globalExpGainPerHour: number;
    readonly localExpGainPerHour: number;
    readonly totalExpGainPerHour: number;
    /** Future permanent Research EXP/hr gained per hour spent leveling this Observation. */
    readonly expRoiPerHourSpent: number;
    /** Hours of permanent gain needed to recoup EXP if 1 Glass were displaced, or 0 when no Glass is displaced. */
    readonly recoupHoursIfSwappingGlass: number;
    /** True when all Magnifying Glasses are already placed in this layout (so Monocles displace 0 EXP). */
    readonly zeroExpOpportunityCost: boolean;
}

export interface ResearchLensMove {
    readonly observationIndex: number;
    readonly currentGlasses: number;
    readonly recommendedGlasses: number;
    readonly glassDelta: number;
    readonly currentMonocles: number;
    readonly recommendedMonocles: number;
    readonly monocleDelta: number;
    readonly currentKaleidoscopes: number;
    readonly recommendedKaleidoscopes: number;
    readonly kaleidoscopeDelta: number;
}

interface BalancedReferenceMaxima {
    readonly maxExpPerHour: number;
    readonly maxInsightAccrualPerHour: number;
}

interface PreparedObservationGrid {
    readonly count: number;
    readonly columns: number;
    readonly capacity: number;
    readonly magnifyingGlasses: number;
    readonly opticalMonocles: number;
    readonly kaleidoscopes: number;
    readonly kaleidoscopeBoostFactor: number;
    readonly sharedExpMultiplier: number;
    readonly sharedInsightMultiplier: number;
    readonly localInsightExpPerLevelPercent: number;
    readonly totalInsightExpPerLevelPercent: number;
    readonly additiveExpPercent: number;
    /** Reference fleet EXP/hr with zero Kaleidoscopes, used to weight Node 94 vs Node 93 in pure ROI mode. */
    readonly referenceBaseFleetExpPerHour: number;
    readonly byIndex: readonly (ResearchLensObservationInput | undefined)[];
    readonly neighbors: readonly (readonly number[])[];
    readonly eligibleIndices: readonly number[];
}

interface InnerAssignmentResult {
    readonly score: number;
    readonly secondaryScore: number;
    readonly glasses: Int32Array;
    readonly monocles: Int32Array;
}

interface SearchRunResult {
    readonly bestKCounts: Int32Array;
    readonly bestGlasses: Int32Array;
    readonly bestMonocles: Int32Array;
    readonly bestScore: number;
    readonly bestSecondaryScore: number;
    readonly usedBaselineIncumbent: boolean;
    readonly iterations: number;
    readonly converged: boolean;
    readonly cancelled: boolean;
}

const balancedReferenceCache = new WeakMap<ResearchLensSolverInput, BalancedReferenceMaxima>();

function nowMs(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
}

function clampUnit(value: number): number {
    if (!Number.isFinite(value)) {
        return 0.5;
    }
    return Math.min(1, Math.max(0, value));
}

function sanitizeNonNegativeInt(value: number): number {
    if (!Number.isFinite(value) || value <= 0) {
        return 0;
    }
    return Math.floor(value);
}

function scoreTolerance(a: number, b: number): number {
    return Math.max(Math.abs(a), Math.abs(b)) * SCORE_EPSILON;
}

/**
 * Computes orthogonal neighbors on an N-slot grid with the given column count.
 * Matches `ResearchLens.supports()` in `data/domain/world-7/research.tsx`.
 */
function buildOrthogonalNeighbors(count: number, columns: number): number[][] {
    const neighbors: number[][] = Array.from({ length: count }, () => []);

    for (let index = 0; index < count; index++) {
        const column = index % columns;
        const adjacent = neighbors[index];

        if (column > 0) {
            adjacent.push(index - 1);
        }
        if (column < columns - 1 && index + 1 < count) {
            adjacent.push(index + 1);
        }
        if (index >= columns) {
            adjacent.push(index - columns);
        }
        if (index + columns < count) {
            adjacent.push(index + columns);
        }
    }

    return neighbors;
}

function computeReferenceBaseFleetExpPerHour(
    byIndex: readonly (ResearchLensObservationInput | undefined)[],
    eligibleIndices: readonly number[],
    magnifyingGlasses: number,
    capacity: number,
    sharedExpMultiplier: number,
): number {
    if (eligibleIndices.length === 0 || capacity <= 0 || sharedExpMultiplier <= 0) {
        return 0;
    }
    const perGlassRates = eligibleIndices
        .map((index) => {
            const obs = byIndex[index]!;
            return obs.baseExpPerGlassPerHour * obs.localInsightFactor * sharedExpMultiplier;
        })
        .sort((a, b) => b - a);
    let remaining = Math.max(1, magnifyingGlasses);
    let total = 0;
    for (const rate of perGlassRates) {
        const take = Math.min(capacity, remaining);
        if (take <= 0) {
            break;
        }
        total += take * rate;
        remaining -= take;
    }
    return total;
}

function prepareObservationGrid(input: ResearchLensSolverInput): PreparedObservationGrid {
    const columns = Math.max(1, sanitizeNonNegativeInt(input.columns || DEFAULT_OBSERVATION_COLUMNS));
    let maxIndex = input.observations.length - 1;

    for (const observation of input.observations) {
        if (observation.index > maxIndex) {
            maxIndex = observation.index;
        }
    }

    const count = maxIndex + 1;
    const byIndex: (ResearchLensObservationInput | undefined)[] = new Array(count);
    const eligibleIndices: number[] = [];

    for (const observation of input.observations) {
        if (observation.index >= 0 && observation.index < count) {
            byIndex[observation.index] = observation;
        }
    }

    for (let index = 0; index < count; index++) {
        if (byIndex[index]?.eligibleForStudy) {
            eligibleIndices.push(index);
        }
    }

    const capacity = sanitizeNonNegativeInt(input.capacityPerObservation);
    const magnifyingGlasses = sanitizeNonNegativeInt(input.magnifyingGlasses);
    const sharedExpMultiplier = Math.max(0, input.sharedExpMultiplier);

    return {
        count,
        columns,
        capacity,
        magnifyingGlasses,
        opticalMonocles: sanitizeNonNegativeInt(input.opticalMonocles),
        kaleidoscopes: sanitizeNonNegativeInt(input.kaleidoscopes),
        kaleidoscopeBoostFactor: Math.max(0, input.kaleidoscopeBoostPercent) / 100,
        sharedExpMultiplier,
        sharedInsightMultiplier: Math.max(0, input.sharedInsightMultiplier),
        localInsightExpPerLevelPercent: Math.max(0, input.localInsightExpPerLevelPercent ?? 0),
        totalInsightExpPerLevelPercent: Math.max(0, input.totalInsightExpPerLevelPercent ?? 0),
        additiveExpPercent: Math.max(0, input.additiveExpPercent ?? 0),
        referenceBaseFleetExpPerHour: computeReferenceBaseFleetExpPerHour(
            byIndex,
            eligibleIndices,
            magnifyingGlasses,
            capacity,
            sharedExpMultiplier,
        ),
        byIndex,
        neighbors: buildOrthogonalNeighbors(count, columns),
        eligibleIndices,
    };
}

/**
 * Computes the permanent future Research EXP/hr gained when Observation `slot` gains +1 Insight level.
 * Combines Grid Node 94 (global additive EXP% across all Observations) and Grid Node 93 (local EXP% on `slot`).
 */
function computeNextInsightLevelExpGain(
    grid: PreparedObservationGrid,
    observation: ResearchLensObservationInput,
    fleetExpPerHour: number,
    slotExpPerHour: number,
): { globalGain: number; localGain: number; totalGain: number } {
    const effectiveFleetExp = fleetExpPerHour > 0 ? fleetExpPerHour : grid.referenceBaseFleetExpPerHour;
    const additiveDenom = 100 + grid.additiveExpPercent;
    const globalGain = (
        grid.totalInsightExpPerLevelPercent > 0 && additiveDenom > 0 && effectiveFleetExp > 0
            ? effectiveFleetExp * (grid.totalInsightExpPerLevelPercent / additiveDenom)
            : 0
    );

    const localFactor = Math.max(1, observation.localInsightFactor);
    const localGain = (
        grid.localInsightExpPerLevelPercent > 0 && slotExpPerHour > 0
            ? slotExpPerHour * (grid.localInsightExpPerLevelPercent / (100 * localFactor))
            : 0
    );

    return {
        globalGain,
        localGain,
        totalGain: globalGain + localGain,
    };
}

/**
 * Computes future EXP/hr gained per hour spent leveling Insight, per unit of Monocle × Kaleidoscope multiplier
 * at Observation `slot`. Returns 0 if both Grid 93 & Grid 94 bonuses are 0 or remaining Insight EXP is 0.
 */
function computeMonocleRoiPerUnit(
    grid: PreparedObservationGrid,
    observation: ResearchLensObservationInput,
    fleetExpPerHour: number,
    slotExpPerHour: number,
): number {
    if (observation.remainingInsightExp <= 0 || !Number.isFinite(observation.remainingInsightExp)) {
        return 0;
    }
    const { totalGain } = computeNextInsightLevelExpGain(grid, observation, fleetExpPerHour, slotExpPerHour);
    if (totalGain <= 0) {
        return 0;
    }
    const insightPerMonocle = 3 * grid.sharedInsightMultiplier;
    return (totalGain * insightPerMonocle) / observation.remainingInsightExp;
}

function unpackLayoutCounts(
    layout: ResearchLensLayout,
    count: number,
): { glasses: Int32Array; monocles: Int32Array; kaleidoscopes: Int32Array } {
    const glasses = new Int32Array(count);
    const monocles = new Int32Array(count);
    const kaleidoscopes = new Int32Array(count);

    for (const assignment of layout.assignments) {
        const index = assignment.observationIndex;
        if (!Number.isInteger(index) || index < 0 || index >= count) {
            continue;
        }

        glasses[index] += sanitizeNonNegativeInt(assignment.magnifyingGlasses);
        monocles[index] += sanitizeNonNegativeInt(assignment.opticalMonocles);
        kaleidoscopes[index] += sanitizeNonNegativeInt(assignment.kaleidoscopes);
    }

    return { glasses, monocles, kaleidoscopes };
}

function packLayoutCounts(
    count: number,
    glasses: Int32Array,
    monocles: Int32Array,
    kaleidoscopes: Int32Array,
): ResearchLensLayout {
    const assignments: ObservationLensAssignment[] = [];

    for (let index = 0; index < count; index++) {
        const g = glasses[index];
        const m = monocles[index];
        const k = kaleidoscopes[index];
        if (g > 0 || m > 0 || k > 0) {
            assignments.push({
                observationIndex: index,
                magnifyingGlasses: g,
                opticalMonocles: m,
                kaleidoscopes: k,
            });
        }
    }

    return { assignments };
}

function isLayoutValidForGrid(
    grid: PreparedObservationGrid,
    glasses: Int32Array,
    monocles: Int32Array,
    kaleidoscopes: Int32Array,
): boolean {
    let totalG = 0;
    let totalM = 0;
    let totalK = 0;

    for (let index = 0; index < grid.count; index++) {
        const g = glasses[index];
        const m = monocles[index];
        const k = kaleidoscopes[index];

        if (g === 0 && m === 0 && k === 0) {
            continue;
        }

        const observation = grid.byIndex[index];
        if (!observation) {
            return false;
        }
        if ((g > 0 || m > 0) && !observation.eligibleForStudy) {
            return false;
        }
        if (k > 0 && !observation.kaleidoscopeLegal) {
            return false;
        }
        if (g + m + k > grid.capacity) {
            return false;
        }

        totalG += g;
        totalM += m;
        totalK += k;
    }

    return (
        totalG <= grid.magnifyingGlasses
        && totalM <= grid.opticalMonocles
        && totalK <= grid.kaleidoscopes
    );
}

/** Validates whether a persisted lens layout is still legal for the current save input. */
export function isResearchLensLayoutCompatibleWithInput(
    input: ResearchLensSolverInput,
    layout: ResearchLensLayout,
): boolean {
    const grid = prepareObservationGrid(input);
    const { glasses, monocles, kaleidoscopes } = unpackLayoutCounts(layout, grid.count);
    return isLayoutValidForGrid(grid, glasses, monocles, kaleidoscopes);
}

function computeSupportingCounts(
    grid: PreparedObservationGrid,
    kaleidoscopes: Int32Array,
): Int32Array {
    const supportCounts = new Int32Array(grid.count);

    for (let index = 0; index < grid.count; index++) {
        const count = kaleidoscopes[index];
        if (count <= 0) {
            continue;
        }
        for (const neighbor of grid.neighbors[index]) {
            supportCounts[neighbor] += count;
        }
    }

    return supportCounts;
}

/**
 * Evaluates raw production rates for every observation in exact `Observation.update()` order.
 */
function evaluateRawProduction(
    grid: PreparedObservationGrid,
    kaleidoscopeBoostPercent: number,
    glasses: Int32Array,
    monocles: Int32Array,
    kaleidoscopes: Int32Array,
): {
    expPerHour: number;
    insightAccrualPerHour: number;
    insightLevelsPerHour: number;
    monocleExpRoiPerHour: number;
    perObservation: Map<number, ResearchLensObservationRate>;
} {
    const supportCounts = computeSupportingCounts(grid, kaleidoscopes);
    const perObservation = new Map<number, ResearchLensObservationRate>();

    let expBeforeSharedSum = 0;
    let insightAccrualPerHour = 0;
    let insightLevelsPerHour = 0;

    for (let index = 0; index < grid.count; index++) {
        const observation = grid.byIndex[index];
        if (!observation) {
            continue;
        }

        const g = glasses[index];
        const m = monocles[index];
        const k = kaleidoscopes[index];
        const supportingKaleidoscopes = supportCounts[index];

        // Mirror Observation.update() multiplication order so saved layouts match with zero drift.
        const kaleidoscopeMultiplier = 1 + supportingKaleidoscopes * kaleidoscopeBoostPercent / 100;
        const expBeforeShared = g * observation.baseExpPerGlassPerHour * observation.localInsightFactor * kaleidoscopeMultiplier;
        const obsExpPerHour = expBeforeShared * grid.sharedExpMultiplier;
        const obsInsightPerHour = 3 * m * grid.sharedInsightMultiplier * kaleidoscopeMultiplier;
        const obsInsightLevelsPerHour = (
            observation.remainingInsightExp > 0 && Number.isFinite(observation.remainingInsightExp)
                ? obsInsightPerHour / observation.remainingInsightExp
                : 0
        );

        expBeforeSharedSum += expBeforeShared;
        insightAccrualPerHour += obsInsightPerHour;
        insightLevelsPerHour += obsInsightLevelsPerHour;

        perObservation.set(index, {
            observationIndex: index,
            magnifyingGlasses: g,
            opticalMonocles: m,
            kaleidoscopes: k,
            supportingKaleidoscopes,
            kaleidoscopeMultiplier,
            expPerHour: obsExpPerHour,
            insightAccrualPerHour: obsInsightPerHour,
            insightLevelsPerHour: obsInsightLevelsPerHour,
        });
    }

    const expPerHour = expBeforeSharedSum * grid.sharedExpMultiplier;

    let monocleExpRoiPerHour = 0;
    for (let index = 0; index < grid.count; index++) {
        const m = monocles[index];
        if (m <= 0) {
            continue;
        }
        const observation = grid.byIndex[index];
        const obsRate = perObservation.get(index);
        if (!observation || !obsRate) {
            continue;
        }
        const roiPerUnit = computeMonocleRoiPerUnit(grid, observation, expPerHour, obsRate.expPerHour);
        monocleExpRoiPerHour += m * roiPerUnit * obsRate.kaleidoscopeMultiplier;
    }

    return {
        expPerHour,
        insightAccrualPerHour,
        insightLevelsPerHour,
        monocleExpRoiPerHour,
        perObservation,
    };
}

function scoreObjectiveFromRates(
    objective: ResearchLensObjective,
    expPerHour: number,
    insightAccrualPerHour: number,
    insightLevelsPerHour: number,
    monocleExpRoiPerHour: number,
    balancedExpWeight: number,
    balancedRef?: BalancedReferenceMaxima,
): { score: number; secondaryScore: number } {
    switch (objective) {
        case 'max-exp':
            return {
                score: expPerHour,
                secondaryScore: monocleExpRoiPerHour > 0 ? monocleExpRoiPerHour : insightAccrualPerHour,
            };
        case 'insight-exp-roi':
            return {
                score: monocleExpRoiPerHour > 0 ? monocleExpRoiPerHour : insightLevelsPerHour,
                secondaryScore: expPerHour,
            };
        case 'max-insight':
            return { score: insightAccrualPerHour, secondaryScore: expPerHour };
        case 'fastest-insight-levels':
            return { score: insightLevelsPerHour, secondaryScore: insightAccrualPerHour };
        case 'balanced': {
            const wExp = clampUnit(balancedExpWeight);
            const wIns = 1 - wExp;
            const normExp = balancedRef && balancedRef.maxExpPerHour > 0
                ? expPerHour / balancedRef.maxExpPerHour
                : 0;
            const normIns = balancedRef && balancedRef.maxInsightAccrualPerHour > 0
                ? insightAccrualPerHour / balancedRef.maxInsightAccrualPerHour
                : 0;
            return { score: wExp * normExp + wIns * normIns, secondaryScore: 0 };
        }
    }
}

function buildPerLensObjectiveValues(
    grid: PreparedObservationGrid,
    objective: ResearchLensObjective,
    balancedExpWeight: number,
    balancedRef?: BalancedReferenceMaxima,
): {
    primaryGlass: Float64Array;
    primaryMonocle: Float64Array;
    secondaryGlass: Float64Array;
    secondaryMonocle: Float64Array;
} {
    const primaryGlass = new Float64Array(grid.count);
    const primaryMonocle = new Float64Array(grid.count);
    const secondaryGlass = new Float64Array(grid.count);
    const secondaryMonocle = new Float64Array(grid.count);

    const wExp = clampUnit(balancedExpWeight);
    const wIns = 1 - wExp;
    const expScale = balancedRef && balancedRef.maxExpPerHour > 0 ? wExp / balancedRef.maxExpPerHour : 0;
    const insScale = balancedRef && balancedRef.maxInsightAccrualPerHour > 0 ? wIns / balancedRef.maxInsightAccrualPerHour : 0;

    // For insight-exp-roi, compute an optimistic upper-bound local slot EXP per slot for B&B admissibility
    // while exact scoring uses the actual placed glass allocation on that slot.
    const maxGlassesPerSlot = Math.min(grid.capacity, grid.magnifyingGlasses);

    for (const index of grid.eligibleIndices) {
        const observation = grid.byIndex[index]!;
        const expPerGlass = observation.baseExpPerGlassPerHour * observation.localInsightFactor * grid.sharedExpMultiplier;
        const insightPerMonocle = 3 * grid.sharedInsightMultiplier;
        const levelsPerMonocle = (
            observation.remainingInsightExp > 0 && Number.isFinite(observation.remainingInsightExp)
                ? insightPerMonocle / observation.remainingInsightExp
                : 0
        );
        const refSlotExp = maxGlassesPerSlot * expPerGlass;
        const refRoiPerMonocle = computeMonocleRoiPerUnit(
            grid,
            observation,
            grid.referenceBaseFleetExpPerHour,
            refSlotExp,
        );

        switch (objective) {
            case 'max-exp':
                primaryGlass[index] = expPerGlass;
                secondaryMonocle[index] = refRoiPerMonocle > 0 ? refRoiPerMonocle : insightPerMonocle;
                break;
            case 'insight-exp-roi':
                primaryMonocle[index] = refRoiPerMonocle > 0 ? refRoiPerMonocle : levelsPerMonocle;
                secondaryMonocle[index] = insightPerMonocle;
                secondaryGlass[index] = expPerGlass;
                break;
            case 'max-insight':
                primaryMonocle[index] = insightPerMonocle;
                secondaryGlass[index] = expPerGlass;
                break;
            case 'fastest-insight-levels':
                primaryMonocle[index] = levelsPerMonocle;
                secondaryMonocle[index] = insightPerMonocle;
                secondaryGlass[index] = expPerGlass;
                break;
            case 'balanced':
                primaryGlass[index] = expPerGlass * expScale;
                primaryMonocle[index] = insightPerMonocle * insScale;
                break;
        }
    }

    return { primaryGlass, primaryMonocle, secondaryGlass, secondaryMonocle };
}

/**
 * Exact inner solver for single-primary objectives (`max-exp`, `insight-exp-roi`, `max-insight`, `fastest-insight-levels`).
 * Greedily fills the primary lens kind first, then uses leftover capacity for the secondary lens
 * as a non-interfering tie-breaker.
 */
function solveSinglePrimaryInner(
    grid: PreparedObservationGrid,
    objective: Exclude<ResearchLensObjective, 'balanced'>,
    kCounts: Int32Array,
    supportCounts: Int32Array,
    primaryGlass: Float64Array,
    primaryMonocle: Float64Array,
    secondaryGlass: Float64Array,
    secondaryMonocle: Float64Array,
): InnerAssignmentResult {
    const glasses = new Int32Array(grid.count);
    const monocles = new Int32Array(grid.count);
    const eligible = grid.eligibleIndices;
    const eligibleCount = eligible.length;

    if (eligibleCount === 0 || grid.capacity <= 0) {
        return { score: 0, secondaryScore: 0, glasses, monocles };
    }

    const residual = new Int32Array(grid.count);
    const multipliers = new Float64Array(grid.count);

    for (let i = 0; i < eligibleCount; i++) {
        const slot = eligible[i];
        residual[slot] = Math.max(0, grid.capacity - kCounts[slot]);
        multipliers[slot] = 1 + supportCounts[slot] * grid.kaleidoscopeBoostFactor;
    }

    const glassOrder = Array.from(eligible);
    const monocleOrder = Array.from(eligible);

    let score = 0;
    let secondaryScore = 0;

    if (objective === 'max-exp') {
        glassOrder.sort((a, b) => {
            const diff = primaryGlass[b] * multipliers[b] - primaryGlass[a] * multipliers[a];
            return diff !== 0 ? diff : a - b;
        });

        let gRem = grid.magnifyingGlasses;
        for (let i = 0; i < eligibleCount && gRem > 0; i++) {
            const slot = glassOrder[i];
            const value = primaryGlass[slot] * multipliers[slot];
            if (value <= 0 || residual[slot] <= 0) {
                continue;
            }
            const assign = Math.min(residual[slot], gRem);
            glasses[slot] = assign;
            residual[slot] -= assign;
            gRem -= assign;
            score += assign * value;
        }

        // Fill residual capacity with Monocles ranked by exact projected future Research EXP/hr ROI
        // (via Grid Nodes 93 & 94), using the actual placed Glasses on each Observation.
        if (grid.opticalMonocles > 0) {
            const exactMonocleScore = new Float64Array(grid.count);
            const hasRoiSources = grid.localInsightExpPerLevelPercent > 0 || grid.totalInsightExpPerLevelPercent > 0;
            for (let i = 0; i < eligibleCount; i++) {
                const slot = eligible[i];
                if (hasRoiSources) {
                    const obs = grid.byIndex[slot]!;
                    const slotExp = glasses[slot] * primaryGlass[slot] * multipliers[slot];
                    exactMonocleScore[slot] = computeMonocleRoiPerUnit(grid, obs, score, slotExp) * multipliers[slot];
                } else {
                    exactMonocleScore[slot] = secondaryMonocle[slot] * multipliers[slot];
                }
            }

            monocleOrder.sort((a, b) => {
                const diff = exactMonocleScore[b] - exactMonocleScore[a];
                if (diff !== 0) {
                    return diff;
                }
                const fallbackDiff = secondaryMonocle[b] * multipliers[b] - secondaryMonocle[a] * multipliers[a];
                return fallbackDiff !== 0 ? fallbackDiff : a - b;
            });

            let mRem = grid.opticalMonocles;
            for (let i = 0; i < eligibleCount && mRem > 0; i++) {
                const slot = monocleOrder[i];
                const value = exactMonocleScore[slot];
                if (value <= 0 || residual[slot] <= 0) {
                    continue;
                }
                const assign = Math.min(residual[slot], mRem);
                monocles[slot] = assign;
                residual[slot] -= assign;
                mRem -= assign;
                secondaryScore += assign * value;
            }
        }
    } else if (objective === 'insight-exp-roi') {
        // Place Monocles by EXP-ROI first, then fill residual slots with Glasses for max EXP/hr,
        // and evaluate exact ROI with the combined placement.
        monocleOrder.sort((a, b) => {
            const diff = primaryMonocle[b] * multipliers[b] - primaryMonocle[a] * multipliers[a];
            if (diff !== 0) {
                return diff;
            }
            const secDiff = secondaryMonocle[b] * multipliers[b] - secondaryMonocle[a] * multipliers[a];
            return secDiff !== 0 ? secDiff : a - b;
        });

        let mRem = grid.opticalMonocles;
        for (let i = 0; i < eligibleCount && mRem > 0; i++) {
            const slot = monocleOrder[i];
            const value = primaryMonocle[slot] * multipliers[slot];
            if (value <= 0 || residual[slot] <= 0) {
                continue;
            }
            const assign = Math.min(residual[slot], mRem);
            monocles[slot] = assign;
            residual[slot] -= assign;
            mRem -= assign;
        }

        if (grid.magnifyingGlasses > 0) {
            glassOrder.sort((a, b) => {
                const diff = secondaryGlass[b] * multipliers[b] - secondaryGlass[a] * multipliers[a];
                return diff !== 0 ? diff : a - b;
            });

            let gRem = grid.magnifyingGlasses;
            for (let i = 0; i < eligibleCount && gRem > 0; i++) {
                const slot = glassOrder[i];
                const value = secondaryGlass[slot] * multipliers[slot];
                if (value <= 0 || residual[slot] <= 0) {
                    continue;
                }
                const assign = Math.min(residual[slot], gRem);
                glasses[slot] = assign;
                residual[slot] -= assign;
                gRem -= assign;
                secondaryScore += assign * value;
            }
        }

        const hasRoiSources = grid.localInsightExpPerLevelPercent > 0 || grid.totalInsightExpPerLevelPercent > 0;
        for (let i = 0; i < eligibleCount; i++) {
            const slot = eligible[i];
            if (monocles[slot] <= 0) {
                continue;
            }
            if (hasRoiSources) {
                const obs = grid.byIndex[slot]!;
                const slotExp = glasses[slot] * secondaryGlass[slot] * multipliers[slot];
                score += monocles[slot] * computeMonocleRoiPerUnit(grid, obs, secondaryScore, slotExp) * multipliers[slot];
            } else {
                score += monocles[slot] * primaryMonocle[slot] * multipliers[slot];
            }
        }
    } else {
        monocleOrder.sort((a, b) => {
            const diff = primaryMonocle[b] * multipliers[b] - primaryMonocle[a] * multipliers[a];
            if (diff !== 0) {
                return diff;
            }
            const secDiff = secondaryMonocle[b] * multipliers[b] - secondaryMonocle[a] * multipliers[a];
            return secDiff !== 0 ? secDiff : a - b;
        });

        let mRem = grid.opticalMonocles;
        for (let i = 0; i < eligibleCount && mRem > 0; i++) {
            const slot = monocleOrder[i];
            const value = primaryMonocle[slot] * multipliers[slot];
            if (value <= 0 || residual[slot] <= 0) {
                continue;
            }
            const assign = Math.min(residual[slot], mRem);
            monocles[slot] = assign;
            residual[slot] -= assign;
            mRem -= assign;
            score += assign * value;
            if (objective === 'fastest-insight-levels') {
                secondaryScore += assign * secondaryMonocle[slot] * multipliers[slot];
            }
        }

        // Fill residual capacity with Glasses as a tie-breaker without displacing Monocles.
        if (grid.magnifyingGlasses > 0) {
            glassOrder.sort((a, b) => {
                const diff = secondaryGlass[b] * multipliers[b] - secondaryGlass[a] * multipliers[a];
                return diff !== 0 ? diff : a - b;
            });

            let gRem = grid.magnifyingGlasses;
            for (let i = 0; i < eligibleCount && gRem > 0; i++) {
                const slot = glassOrder[i];
                const value = secondaryGlass[slot] * multipliers[slot];
                if (value <= 0 || residual[slot] <= 0) {
                    continue;
                }
                const assign = Math.min(residual[slot], gRem);
                glasses[slot] = assign;
                residual[slot] -= assign;
                gRem -= assign;
                if (objective === 'max-insight') {
                    secondaryScore += assign * value;
                }
            }
        }
    }

    return { score, secondaryScore, glasses, monocles };
}

/**
 * Exact O(|E| log |E| + M * |E|) two-commodity linear capacitated inner solver for `'balanced'`.
 */
function solveBalancedInner(
    grid: PreparedObservationGrid,
    kCounts: Int32Array,
    supportCounts: Int32Array,
    primaryGlass: Float64Array,
    primaryMonocle: Float64Array,
): InnerAssignmentResult {
    const glasses = new Int32Array(grid.count);
    const monocles = new Int32Array(grid.count);
    const eligible = grid.eligibleIndices;
    const eligibleCount = eligible.length;

    if (eligibleCount === 0 || grid.capacity <= 0) {
        return { score: 0, secondaryScore: 0, glasses, monocles };
    }

    const residual = new Int32Array(grid.count);
    const glassVal = new Float64Array(grid.count);
    const monocleVal = new Float64Array(grid.count);

    for (let i = 0; i < eligibleCount; i++) {
        const slot = eligible[i];
        residual[slot] = Math.max(0, grid.capacity - kCounts[slot]);
        const mult = 1 + supportCounts[slot] * grid.kaleidoscopeBoostFactor;
        glassVal[slot] = primaryGlass[slot] * mult;
        monocleVal[slot] = primaryMonocle[slot] * mult;
    }

    const glassOrder = Array.from(eligible).sort((a, b) => {
        const diff = glassVal[b] - glassVal[a];
        return diff !== 0 ? diff : a - b;
    });

    let score = 0;
    let gRem = grid.magnifyingGlasses;

    for (let i = 0; i < eligibleCount && gRem > 0; i++) {
        const slot = glassOrder[i];
        if (glassVal[slot] <= 0 || residual[slot] <= 0) {
            continue;
        }
        const assign = Math.min(residual[slot], gRem);
        glasses[slot] = assign;
        residual[slot] -= assign;
        gRem -= assign;
        score += assign * glassVal[slot];
    }

    // Successive maximum-weight augmenting paths for each Optical Monocle.
    for (let step = 0; step < grid.opticalMonocles; step++) {
        let bestDirectSlot = -1;
        let bestDirectGain = 0;

        let bestFreeGlassSlot = -1;
        let bestFreeGlassGain = 0;

        for (let i = 0; i < eligibleCount; i++) {
            const slot = eligible[i];
            if (residual[slot] <= 0) {
                continue;
            }
            if (monocleVal[slot] > bestDirectGain) {
                bestDirectGain = monocleVal[slot];
                bestDirectSlot = slot;
            }
            if (glassVal[slot] > bestFreeGlassGain) {
                bestFreeGlassGain = glassVal[slot];
                bestFreeGlassSlot = slot;
            }
        }

        let bestDisplaceSlot = -1;
        let bestDisplaceGain = 0;

        for (let i = 0; i < eligibleCount; i++) {
            const slot = eligible[i];
            if (glasses[slot] <= 0 || residual[slot] > 0) {
                continue;
            }
            const gain = monocleVal[slot] - glassVal[slot] + bestFreeGlassGain;
            if (gain > bestDisplaceGain) {
                bestDisplaceGain = gain;
                bestDisplaceSlot = slot;
            }
        }

        if (bestDirectGain <= 0 && bestDisplaceGain <= 0) {
            break;
        }

        if (bestDisplaceSlot !== -1 && bestDisplaceGain > bestDirectGain) {
            glasses[bestDisplaceSlot] -= 1;
            monocles[bestDisplaceSlot] += 1;
            if (bestFreeGlassSlot !== -1) {
                glasses[bestFreeGlassSlot] += 1;
                residual[bestFreeGlassSlot] -= 1;
            } else {
                gRem += 1;
            }
            score += bestDisplaceGain;
        } else if (bestDirectSlot !== -1) {
            monocles[bestDirectSlot] += 1;
            residual[bestDirectSlot] -= 1;
            score += bestDirectGain;
        }
    }

    return { score, secondaryScore: 0, glasses, monocles };
}

function createMulberry32(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function runBranchAndBound(
    input: ResearchLensSolverInput,
    grid: PreparedObservationGrid,
    objective: ResearchLensObjective,
    balancedRef: BalancedReferenceMaxima | undefined,
    context?: SolverContext,
): SearchRunResult {
    const startMs = nowMs();
    const balancedExpWeight = clampUnit(input.balancedExpWeight ?? 0.5);
    const {
        primaryGlass,
        primaryMonocle,
        secondaryGlass,
        secondaryMonocle,
    } = buildPerLensObjectiveValues(grid, objective, balancedExpWeight, balancedRef);

    const solveInner = (kCounts: Int32Array, supportCounts: Int32Array): InnerAssignmentResult => {
        if (objective === 'balanced') {
            return solveBalancedInner(grid, kCounts, supportCounts, primaryGlass, primaryMonocle);
        }
        return solveSinglePrimaryInner(
            grid,
            objective,
            kCounts,
            supportCounts,
            primaryGlass,
            primaryMonocle,
            secondaryGlass,
            secondaryMonocle,
        );
    };

    const emptyK = new Int32Array(grid.count);
    const emptySupport = new Int32Array(grid.count);

    // Pre-check baseline layout so an already-optimal valid baseline avoids zero-gain shuffles.
    const baselineCounts = unpackLayoutCounts(input.baselineLayout, grid.count);
    const baselineValid = isLayoutValidForGrid(
        grid,
        baselineCounts.glasses,
        baselineCounts.monocles,
        baselineCounts.kaleidoscopes,
    );

    let bestKCounts = new Int32Array(grid.count);
    let bestGlasses = new Int32Array(grid.count);
    let bestMonocles = new Int32Array(grid.count);
    let bestScore = -1;
    let bestSecondaryScore = -1;
    let usedBaselineIncumbent = false;

    if (baselineValid) {
        const baselineRaw = evaluateRawProduction(
            grid,
            input.kaleidoscopeBoostPercent,
            baselineCounts.glasses,
            baselineCounts.monocles,
            baselineCounts.kaleidoscopes,
        );
        const baselineScored = scoreObjectiveFromRates(
            objective,
            baselineRaw.expPerHour,
            baselineRaw.insightAccrualPerHour,
            baselineRaw.insightLevelsPerHour,
            baselineRaw.monocleExpRoiPerHour,
            balancedExpWeight,
            balancedRef,
        );
        bestKCounts = baselineCounts.kaleidoscopes.slice();
        bestGlasses = baselineCounts.glasses.slice();
        bestMonocles = baselineCounts.monocles.slice();
        bestScore = baselineScored.score;
        bestSecondaryScore = baselineScored.secondaryScore;
        usedBaselineIncumbent = true;
    }

    const updateIncumbent = (
        kCounts: Int32Array,
        inner: InnerAssignmentResult,
    ): boolean => {
        const tol = scoreTolerance(inner.score, bestScore);
        const primaryImproves = inner.score > bestScore + tol;
        const primaryTies = Math.abs(inner.score - bestScore) <= tol;
        const secondaryTol = scoreTolerance(inner.secondaryScore, bestSecondaryScore);
        const secondaryImproves = primaryTies && inner.secondaryScore > bestSecondaryScore + secondaryTol;

        if (bestScore < 0 || primaryImproves || secondaryImproves) {
            bestScore = inner.score;
            bestSecondaryScore = inner.secondaryScore;
            bestKCounts = kCounts.slice();
            bestGlasses = inner.glasses.slice();
            bestMonocles = inner.monocles.slice();
            usedBaselineIncumbent = false;
            return true;
        }
        return false;
    };

    if (context?.signal?.aborted) {
        return {
            bestKCounts,
            bestGlasses,
            bestMonocles,
            bestScore: Math.max(0, bestScore),
            bestSecondaryScore: Math.max(0, bestSecondaryScore),
            usedBaselineIncumbent,
            iterations: 0,
            converged: false,
            cancelled: true,
        };
    }

    // Evaluate zero-Kaleidoscope root assignment first.
    const rootInner = solveInner(emptyK, emptySupport);
    updateIncumbent(emptyK, rootInner);

    if (
        grid.kaleidoscopes <= 0
        || grid.kaleidoscopeBoostFactor <= 0
        || grid.capacity <= 0
        || grid.eligibleIndices.length === 0
    ) {
        return {
            bestKCounts,
            bestGlasses,
            bestMonocles,
            bestScore: Math.max(0, bestScore),
            bestSecondaryScore: Math.max(0, bestSecondaryScore),
            usedBaselineIncumbent,
            iterations: 1,
            converged: true,
            cancelled: false,
        };
    }

    const eligibleSet = new Uint8Array(grid.count);
    for (const index of grid.eligibleIndices) {
        eligibleSet[index] = 1;
    }

    const maxSlotBaseValue = new Float64Array(grid.count);
    // Scale upper bound generously for insight-exp-roi because Kaleidoscopes can also raise fleet EXP/hr (Node 94).
    const roiBoundScale = objective === 'insight-exp-roi'
        ? 1 + grid.kaleidoscopes * grid.kaleidoscopeBoostFactor
        : 1;
    // Upper bound on Node 94 global-EXP ROI gain per unit of Glass EXP/hr added on a neighbor slot.
    let roiGlobalGlassFactor = 0;
    if (objective === 'insight-exp-roi' && grid.opticalMonocles > 0) {
        const totalInsightPct = input.totalInsightExpPerLevelPercent ?? 0;
        const addExpDenom = 100 + Math.max(0, input.additiveExpPercent ?? 0);
        const globalDeltaPerInsightLevel = totalInsightPct > 0 && addExpDenom > 0
            ? totalInsightPct / addExpDenom
            : 0;
        let maxInsightLevelRate = 0;
        for (const slot of grid.eligibleIndices) {
            const obs = grid.byIndex[slot];
            if (obs && obs.remainingInsightExp > 0) {
                const rate = (grid.sharedInsightMultiplier * roiBoundScale) / obs.remainingInsightExp;
                if (rate > maxInsightLevelRate) maxInsightLevelRate = rate;
            }
        }
        roiGlobalGlassFactor = globalDeltaPerInsightLevel * maxInsightLevelRate * grid.opticalMonocles;
    }
    for (const slot of grid.eligibleIndices) {
        const obs = grid.byIndex[slot];
        const glassRoiContribution = objective === 'insight-exp-roi' && obs
            ? obs.baseExpPerGlassPerHour * grid.sharedExpMultiplier * roiGlobalGlassFactor
            : 0;
        const gVal = Math.max(primaryGlass[slot], glassRoiContribution);
        const mVal = primaryMonocle[slot] * roiBoundScale;
        if (gVal >= mVal) {
            const gCount = Math.min(grid.capacity, grid.magnifyingGlasses);
            const mCount = Math.min(grid.capacity - gCount, grid.opticalMonocles);
            maxSlotBaseValue[slot] = gCount * gVal + mCount * mVal;
        } else {
            const mCount = Math.min(grid.capacity, grid.opticalMonocles);
            const gCount = Math.min(grid.capacity - mCount, grid.magnifyingGlasses);
            maxSlotBaseValue[slot] = mCount * mVal + gCount * gVal;
        }
    }

    const perchEligibleNeighbors: number[][] = Array.from({ length: grid.count }, () => []);
    const maxSingleKaleiGain = new Float64Array(grid.count);
    const perches: number[] = [];

    for (let slot = 0; slot < grid.count; slot++) {
        const observation = grid.byIndex[slot];
        if (!observation?.kaleidoscopeLegal) {
            continue;
        }

        const adjacentEligible: number[] = [];
        let neighborIndependentSum = 0;
        for (const neighbor of grid.neighbors[slot]) {
            if (eligibleSet[neighbor]) {
                adjacentEligible.push(neighbor);
                neighborIndependentSum += maxSlotBaseValue[neighbor];
            }
        }

        let maxNeighborGlassSum = 0;
        if (grid.magnifyingGlasses > 0) {
            const glassValues = adjacentEligible
                .map((neighbor) => {
                    const obs = grid.byIndex[neighbor];
                    const roiG = objective === 'insight-exp-roi' && obs
                        ? obs.baseExpPerGlassPerHour * grid.sharedExpMultiplier * roiGlobalGlassFactor
                        : 0;
                    return Math.max(primaryGlass[neighbor], roiG);
                })
                .filter((value) => value > 0)
                .sort((a, b) => b - a);
            let remainingGlasses = grid.magnifyingGlasses;
            for (const value of glassValues) {
                const placed = Math.min(grid.capacity, remainingGlasses);
                if (placed <= 0) {
                    break;
                }
                maxNeighborGlassSum += placed * value;
                remainingGlasses -= placed;
            }
        }

        let maxNeighborMonocleSum = 0;
        if (grid.opticalMonocles > 0) {
            const monocleValues = adjacentEligible
                .map((neighbor) => primaryMonocle[neighbor] * roiBoundScale)
                .filter((value) => value > 0)
                .sort((a, b) => b - a);
            let remainingMonocles = grid.opticalMonocles;
            for (const value of monocleValues) {
                const placed = Math.min(grid.capacity, remainingMonocles);
                if (placed <= 0) {
                    break;
                }
                maxNeighborMonocleSum += placed * value;
                remainingMonocles -= placed;
            }
        }

        const neighborBaseSum = Math.min(
            neighborIndependentSum,
            maxNeighborGlassSum + maxNeighborMonocleSum,
        );

        const gain = grid.kaleidoscopeBoostFactor * neighborBaseSum;
        if (adjacentEligible.length > 0 && gain > 0) {
            perchEligibleNeighbors[slot] = adjacentEligible;
            maxSingleKaleiGain[slot] = gain;
            perches.push(slot);
        }
    }

    if (perches.length === 0) {
        return {
            bestKCounts,
            bestGlasses,
            bestMonocles,
            bestScore: Math.max(0, bestScore),
            bestSecondaryScore: Math.max(0, bestSecondaryScore),
            usedBaselineIncumbent,
            iterations: 1,
            converged: true,
            cancelled: false,
        };
    }

    perches.sort((a, b) => {
        const diff = maxSingleKaleiGain[b] - maxSingleKaleiGain[a];
        return diff !== 0 ? diff : a - b;
    });

    const kCounts = new Int32Array(grid.count);
    const supportCounts = new Int32Array(grid.count);

    const maxIterations = context?.maxIterations;
    const timeBudgetMs = context?.timeBudgetMs;

    let nodesVisited = 1;
    let cancelled = false;
    let stoppedByIterations = false;
    let stoppedByTimeBudget = false;

    const checkCooperativeLimits = (): boolean => {
        if ((nodesVisited & (COOPERATIVE_CHECK_STRIDE - 1)) !== 0) {
            return false;
        }

        if (context?.signal?.aborted) {
            cancelled = true;
            return true;
        }

        if (maxIterations !== undefined && nodesVisited >= maxIterations) {
            stoppedByIterations = true;
            return true;
        }

        const elapsedMs = nowMs() - startMs;
        if (timeBudgetMs !== undefined && elapsedMs >= timeBudgetMs) {
            stoppedByTimeBudget = true;
            return true;
        }

        context?.onProgress?.({
            evaluated: nodesVisited,
            bestScore,
            elapsedMs,
            phase: 'branch-and-bound',
        });

        if (context?.signal?.aborted) {
            cancelled = true;
            return true;
        }

        return false;
    };

    const dfs = (perchCursor: number, kRem: number, currentFixedKScore: number): void => {
        if (cancelled || stoppedByIterations || stoppedByTimeBudget) {
            return;
        }

        if (kRem <= 0 || perchCursor >= perches.length) {
            return;
        }

        const maxGainFromHere = maxSingleKaleiGain[perches[perchCursor]];
        const upperBound = currentFixedKScore + kRem * maxGainFromHere;
        if (upperBound + scoreTolerance(upperBound, bestScore) < bestScore) {
            return;
        }

        const perch = perches[perchCursor];
        const adjacent = perchEligibleNeighbors[perch];
        const maxAtPerch = Math.min(grid.capacity, kRem);

        for (let count = maxAtPerch; count >= 1; count--) {
            if (cancelled || stoppedByIterations || stoppedByTimeBudget) {
                return;
            }

            kCounts[perch] = count;
            for (let i = 0; i < adjacent.length; i++) {
                supportCounts[adjacent[i]] += count;
            }

            nodesVisited += 1;
            const inner = solveInner(kCounts, supportCounts);
            updateIncumbent(kCounts, inner);

            const shouldStop = checkCooperativeLimits();
            if (!shouldStop && kRem - count > 0 && perchCursor + 1 < perches.length) {
                dfs(perchCursor + 1, kRem - count, inner.score);
            }

            for (let i = 0; i < adjacent.length; i++) {
                supportCounts[adjacent[i]] -= count;
            }
            kCounts[perch] = 0;
        }

        if (!cancelled && !stoppedByIterations && !stoppedByTimeBudget && perchCursor + 1 < perches.length) {
            dfs(perchCursor + 1, kRem, currentFixedKScore);
        }
    };

    dfs(0, grid.kaleidoscopes, rootInner.score);

    // Deterministic seeded local-search polish when K > 6 reaches the wall-clock time budget.
    if (
        !cancelled
        && stoppedByTimeBudget
        && grid.kaleidoscopes > LARGE_KALEIDOSCOPE_THRESHOLD
        && perches.length > 1
    ) {
        const seed = (
            grid.kaleidoscopes * 73856093
            ^ grid.magnifyingGlasses * 19349663
            ^ grid.opticalMonocles * 83492791
            ^ grid.count * 2654435761
            ^ grid.capacity
        ) >>> 0;
        const nextRandom = createMulberry32(seed);

        const currentK = bestKCounts.slice();
        const currentSupport = computeSupportingCounts(grid, currentK);
        let usedK = 0;
        for (let i = 0; i < grid.count; i++) {
            usedK += currentK[i];
        }

        for (let step = 0; step < LOCAL_SEARCH_MAX_STEPS; step++) {
            if (context?.signal?.aborted) {
                cancelled = true;
                break;
            }

            const targetPerch = perches[Math.floor(nextRandom() * perches.length)];
            let sourcePerch = -1;

            if (usedK >= grid.kaleidoscopes) {
                const activeSources: number[] = [];
                for (let slot = 0; slot < grid.count; slot++) {
                    if (currentK[slot] > 0 && slot !== targetPerch) {
                        activeSources.push(slot);
                    }
                }
                if (activeSources.length === 0) {
                    continue;
                }
                sourcePerch = activeSources[Math.floor(nextRandom() * activeSources.length)];
            }

            if (currentK[targetPerch] >= grid.capacity) {
                continue;
            }

            if (sourcePerch !== -1) {
                currentK[sourcePerch] -= 1;
                for (const neighbor of grid.neighbors[sourcePerch]) {
                    currentSupport[neighbor] -= 1;
                }
            } else {
                usedK += 1;
            }

            currentK[targetPerch] += 1;
            for (const neighbor of grid.neighbors[targetPerch]) {
                currentSupport[neighbor] += 1;
            }

            nodesVisited += 1;
            const inner = solveInner(currentK, currentSupport);
            const accepted = updateIncumbent(currentK, inner);

            if (!accepted) {
                currentK[targetPerch] -= 1;
                for (const neighbor of grid.neighbors[targetPerch]) {
                    currentSupport[neighbor] -= 1;
                }
                if (sourcePerch !== -1) {
                    currentK[sourcePerch] += 1;
                    for (const neighbor of grid.neighbors[sourcePerch]) {
                        currentSupport[neighbor] += 1;
                    }
                } else {
                    usedK -= 1;
                }
            }
        }
    }

    return {
        bestKCounts,
        bestGlasses,
        bestMonocles,
        bestScore: Math.max(0, bestScore),
        bestSecondaryScore: Math.max(0, bestSecondaryScore),
        usedBaselineIncumbent,
        iterations: nodesVisited,
        converged: !cancelled && !stoppedByIterations && !stoppedByTimeBudget,
        cancelled,
    };
}

function getBalancedReferenceMaxima(
    input: ResearchLensSolverInput,
    grid: PreparedObservationGrid,
    context?: Pick<SolverContext, 'signal' | 'timeBudgetMs' | 'maxIterations'>,
): BalancedReferenceMaxima | null {
    const cached = balancedReferenceCache.get(input);
    if (cached) {
        return cached;
    }

    const refStartMs = nowMs();
    const totalBudgetMs = context?.timeBudgetMs !== undefined && context.timeBudgetMs > 0
        ? context.timeBudgetMs
        : undefined;
    const perReferenceMaxIterations = context?.maxIterations !== undefined && context.maxIterations > 0
        ? context.maxIterations
        : (grid.kaleidoscopes > LARGE_KALEIDOSCOPE_THRESHOLD ? BALANCED_REFERENCE_MAX_ITERATIONS : undefined);

    const expContext: SolverContext = {
        signal: context?.signal,
        maxIterations: perReferenceMaxIterations,
        timeBudgetMs: totalBudgetMs !== undefined ? Math.max(10, Math.floor(totalBudgetMs / 3)) : undefined,
    };

    const expSearch = runBranchAndBound(input, grid, 'max-exp', undefined, expContext);
    if (expSearch.cancelled) {
        return null;
    }

    const insightRemainingBudget = totalBudgetMs !== undefined
        ? Math.max(10, Math.floor((totalBudgetMs - (nowMs() - refStartMs)) / 2))
        : undefined;
    const insightContext: SolverContext = {
        signal: context?.signal,
        maxIterations: perReferenceMaxIterations,
        timeBudgetMs: insightRemainingBudget,
    };

    const insightSearch = runBranchAndBound(input, grid, 'max-insight', undefined, insightContext);
    if (insightSearch.cancelled) {
        return null;
    }

    const expRaw = evaluateRawProduction(
        grid,
        input.kaleidoscopeBoostPercent,
        expSearch.bestGlasses,
        expSearch.bestMonocles,
        expSearch.bestKCounts,
    );
    const insightRaw = evaluateRawProduction(
        grid,
        input.kaleidoscopeBoostPercent,
        insightSearch.bestGlasses,
        insightSearch.bestMonocles,
        insightSearch.bestKCounts,
    );

    const reference: BalancedReferenceMaxima = {
        maxExpPerHour: expRaw.expPerHour,
        maxInsightAccrualPerHour: insightRaw.insightAccrualPerHour,
    };

    if (expSearch.converged && insightSearch.converged) {
        balancedReferenceCache.set(input, reference);
    }
    return reference;
}

/**
 * Evaluates raw Research EXP, Insight, Insight levels/hr, and Monocle EXP-ROI in O(N).
 */
export function evaluateResearchLensRates(
    input: ResearchLensSolverInput,
    layout: ResearchLensLayout,
): ResearchLensRates {
    const grid = prepareObservationGrid(input);
    const { glasses, monocles, kaleidoscopes } = unpackLayoutCounts(layout, grid.count);
    const raw = evaluateRawProduction(
        grid,
        input.kaleidoscopeBoostPercent,
        glasses,
        monocles,
        kaleidoscopes,
    );

    return {
        expPerHour: raw.expPerHour,
        insightAccrualPerHour: raw.insightAccrualPerHour,
        insightLevelsPerHour: raw.insightLevelsPerHour,
        monocleExpRoiPerHour: raw.monocleExpRoiPerHour,
    };
}

/**
 * Evaluates a Research lens layout with exact multiplication parity against `Observation.update()`.
 */
export function evaluateResearchLensLayout(
    input: ResearchLensSolverInput,
    layout: ResearchLensLayout,
): ResearchLensEvaluation {
    const grid = prepareObservationGrid(input);
    const { glasses, monocles, kaleidoscopes } = unpackLayoutCounts(layout, grid.count);
    const raw = evaluateRawProduction(
        grid,
        input.kaleidoscopeBoostPercent,
        glasses,
        monocles,
        kaleidoscopes,
    );

    const balancedRef = input.objective === 'balanced'
        ? (getBalancedReferenceMaxima(input, grid) ?? undefined)
        : undefined;
    const { score } = scoreObjectiveFromRates(
        input.objective,
        raw.expPerHour,
        raw.insightAccrualPerHour,
        raw.insightLevelsPerHour,
        raw.monocleExpRoiPerHour,
        input.balancedExpWeight ?? 0.5,
        balancedRef,
    );

    return {
        score,
        expPerHour: raw.expPerHour,
        insightAccrualPerHour: raw.insightAccrualPerHour,
        insightLevelsPerHour: raw.insightLevelsPerHour,
        monocleExpRoiPerHour: raw.monocleExpRoiPerHour,
    };
}

/**
 * Evaluates per-observation EXP, Insight, and Kaleidoscope support rates for a layout.
 */
export function evaluateResearchLensObservationRates(
    input: ResearchLensSolverInput,
    layout: ResearchLensLayout,
): Map<number, ResearchLensObservationRate> {
    const grid = prepareObservationGrid(input);
    const { glasses, monocles, kaleidoscopes } = unpackLayoutCounts(layout, grid.count);
    const raw = evaluateRawProduction(
        grid,
        input.kaleidoscopeBoostPercent,
        glasses,
        monocles,
        kaleidoscopes,
    );
    return raw.perObservation;
}

/**
 * Computes player-friendly Insight EXP-ROI and break-even timings for Observations receiving Monocles
 * (or the top eligible Insight targets when no Monocles are placed).
 */
export function evaluateResearchInsightBreakEven(
    input: ResearchLensSolverInput,
    layout: ResearchLensLayout,
): ResearchInsightBreakEvenRow[] {
    const grid = prepareObservationGrid(input);
    const { glasses, monocles, kaleidoscopes } = unpackLayoutCounts(layout, grid.count);
    const raw = evaluateRawProduction(
        grid,
        input.kaleidoscopeBoostPercent,
        glasses,
        monocles,
        kaleidoscopes,
    );

    let totalGlassesPlaced = 0;
    for (let i = 0; i < grid.count; i++) {
        totalGlassesPlaced += glasses[i];
    }
    const zeroExpOpportunityCost = totalGlassesPlaced >= grid.magnifyingGlasses;

    const rows: ResearchInsightBreakEvenRow[] = [];
    for (const index of grid.eligibleIndices) {
        const obs = grid.byIndex[index]!;
        const rate = raw.perObservation.get(index);
        if (!rate || rate.opticalMonocles <= 0) {
            continue;
        }
        const { globalGain, localGain, totalGain } = computeNextInsightLevelExpGain(
            grid,
            obs,
            raw.expPerHour,
            rate.expPerHour,
        );
        const hoursToNextLevel = rate.insightAccrualPerHour > 0 && obs.remainingInsightExp > 0
            ? obs.remainingInsightExp / rate.insightAccrualPerHour
            : Infinity;
        const expRoiPerHourSpent = Number.isFinite(hoursToNextLevel) && hoursToNextLevel > 0
            ? totalGain / hoursToNextLevel
            : 0;

        // What 1 Magnifying Glass on this slot would produce per hour while leveling.
        const glassRateOnSlot = obs.baseExpPerGlassPerHour
            * obs.localInsightFactor
            * rate.kaleidoscopeMultiplier
            * grid.sharedExpMultiplier;
        const recoupHoursIfSwappingGlass = (
            !zeroExpOpportunityCost
            && Number.isFinite(hoursToNextLevel)
            && totalGain > 0
                ? (glassRateOnSlot * rate.opticalMonocles * hoursToNextLevel) / totalGain
                : 0
        );

        rows.push({
            observationIndex: index,
            insightLevel: obs.insightLevel ?? 0,
            monoclesAssigned: rate.opticalMonocles,
            glassesAssigned: rate.magnifyingGlasses,
            insightPerHour: rate.insightAccrualPerHour,
            remainingInsightExp: obs.remainingInsightExp,
            hoursToNextLevel,
            globalExpGainPerHour: globalGain,
            localExpGainPerHour: localGain,
            totalExpGainPerHour: totalGain,
            expRoiPerHourSpent,
            recoupHoursIfSwappingGlass,
            zeroExpOpportunityCost,
        });
    }

    rows.sort((a, b) => {
        const diff = b.expRoiPerHourSpent - a.expRoiPerHourSpent;
        if (Math.abs(diff) > 1e-12) {
            return diff;
        }
        return a.hoursToNextLevel - b.hoursToNextLevel;
    });

    return rows;
}

/**
 * Extracts the player's current owned lens placement into a plain structured-cloneable layout.
 */
export function extractCurrentLensLayout(research: ResearchGrid): ResearchLensLayout {
    const countsByObservation = new Map<number, { g: number; m: number; k: number }>();

    for (const lens of research.lenses) {
        const target = lens.targetObservationIndex;
        if (target === undefined || !Number.isInteger(target) || target < 0) {
            continue;
        }

        let entry = countsByObservation.get(target);
        if (!entry) {
            entry = { g: 0, m: 0, k: 0 };
            countsByObservation.set(target, entry);
        }

        const kind: ResearchLensKind = lens.kind;
        if (kind === 'magnifyingGlass') {
            entry.g += 1;
        } else if (kind === 'opticalMonocle') {
            entry.m += 1;
        } else if (kind === 'kaleidoscope') {
            entry.k += 1;
        }
    }

    const assignments: ObservationLensAssignment[] = Array.from(countsByObservation.entries())
        .sort(([left], [right]) => left - right)
        .map(([observationIndex, counts]) => ({
            observationIndex,
            magnifyingGlasses: counts.g,
            opticalMonocles: counts.m,
            kaleidoscopes: counts.k,
        }));

    return { assignments };
}

/**
 * Builds a plain structured-cloneable solver input from the Research domain.
 * Defaults Kaleidoscope legality to study-eligible Observations.
 */
export function buildResearchLensSolverInput(
    research: ResearchGrid,
    objective: ResearchLensObjective,
    options?: { readonly balancedExpWeight?: number },
): ResearchLensSolverInput {
    const observations: ResearchLensObservationInput[] = research.observations.map((observation) => ({
        index: observation.index,
        eligibleForStudy: observation.study.eligible,
        kaleidoscopeLegal: observation.study.eligible,
        baseExpPerGlassPerHour: observation.baseExpPerGlassPerHour,
        localInsightFactor: observation.localInsightExpContributor.value,
        remainingInsightExp: Math.max(0, observation.nextInsightRequirement - observation.insightExperience),
        insightLevel: observation.insightLevel,
    }));

    return {
        columns: DEFAULT_OBSERVATION_COLUMNS,
        capacityPerObservation: sanitizeNonNegativeInt(research.lensOwnership.capacityPerObservation),
        magnifyingGlasses: sanitizeNonNegativeInt(research.lensOwnership.magnifyingGlasses),
        opticalMonocles: sanitizeNonNegativeInt(research.lensOwnership.opticalMonocles),
        kaleidoscopes: sanitizeNonNegativeInt(research.lensOwnership.kaleidoscopes),
        kaleidoscopeBoostPercent: research.production.kaleidoscopeBoostPercent,
        sharedExpMultiplier: research.production.expMultiplier,
        sharedInsightMultiplier: research.production.insightMultiplier,
        localInsightExpPerLevelPercent: research.getBonusForId(93, 0),
        totalInsightExpPerLevelPercent: research.getBonusForId(94, 0),
        additiveExpPercent: research.production.additiveExpPercent,
        objective,
        balancedExpWeight: objective === 'balanced' ? clampUnit(options?.balancedExpWeight ?? 0.5) : undefined,
        observations,
        baselineLayout: extractCurrentLensLayout(research),
    };
}

/**
 * Computes per-observation lens deltas between the current and recommended layouts.
 * Returns only Observations whose lens counts change.
 */
export function diffResearchLensLayouts(
    current: ResearchLensLayout,
    recommended: ResearchLensLayout,
): ResearchLensMove[] {
    const currentByIndex = new Map<number, ObservationLensAssignment>();
    const recommendedByIndex = new Map<number, ObservationLensAssignment>();
    const indices = new Set<number>();

    for (const entry of current.assignments) {
        currentByIndex.set(entry.observationIndex, entry);
        indices.add(entry.observationIndex);
    }
    for (const entry of recommended.assignments) {
        recommendedByIndex.set(entry.observationIndex, entry);
        indices.add(entry.observationIndex);
    }

    const moves: ResearchLensMove[] = [];
    const sortedIndices = Array.from(indices).sort((a, b) => a - b);

    for (const observationIndex of sortedIndices) {
        const cur = currentByIndex.get(observationIndex);
        const rec = recommendedByIndex.get(observationIndex);

        const currentGlasses = cur?.magnifyingGlasses ?? 0;
        const recommendedGlasses = rec?.magnifyingGlasses ?? 0;
        const glassDelta = recommendedGlasses - currentGlasses;

        const currentMonocles = cur?.opticalMonocles ?? 0;
        const recommendedMonocles = rec?.opticalMonocles ?? 0;
        const monocleDelta = recommendedMonocles - currentMonocles;

        const currentKaleidoscopes = cur?.kaleidoscopes ?? 0;
        const recommendedKaleidoscopes = rec?.kaleidoscopes ?? 0;
        const kaleidoscopeDelta = recommendedKaleidoscopes - currentKaleidoscopes;

        if (glassDelta !== 0 || monocleDelta !== 0 || kaleidoscopeDelta !== 0) {
            moves.push({
                observationIndex,
                currentGlasses,
                recommendedGlasses,
                glassDelta,
                currentMonocles,
                recommendedMonocles,
                monocleDelta,
                currentKaleidoscopes,
                recommendedKaleidoscopes,
                kaleidoscopeDelta,
            });
        }
    }

    return moves;
}

/**
 * Exact Branch-and-Bound solver for World 7 Research Observation Lens placement.
 */
export class ResearchLensSolver implements CombinatorialSolver<ResearchLensSolverInput, ResearchLensLayout> {
    readonly id = RESEARCH_LENS_SOLVER_ID;
    readonly name = 'Research Lens Placement';

    evaluate(input: ResearchLensSolverInput, solution: ResearchLensLayout): number {
        return evaluateResearchLensLayout(input, solution).score;
    }

    solve(
        input: ResearchLensSolverInput,
        context?: SolverContext,
    ): SolverResult<ResearchLensLayout> {
        const startMs = nowMs();
        const grid = prepareObservationGrid(input);

        if (context?.signal?.aborted) {
            const baselineScore = input.objective === 'balanced'
                ? 0
                : evaluateResearchLensLayout(input, input.baselineLayout).score;
            return {
                solution: input.baselineLayout,
                score: baselineScore,
                baselineScore,
                converged: false,
                iterations: 0,
                elapsedMs: Math.max(0, nowMs() - startMs),
                cancelled: true,
            };
        }

        let balancedRef: BalancedReferenceMaxima | undefined;
        if (input.objective === 'balanced') {
            const computed = getBalancedReferenceMaxima(input, grid, context);
            if (!computed) {
                return {
                    solution: input.baselineLayout,
                    score: 0,
                    baselineScore: 0,
                    converged: false,
                    iterations: 0,
                    elapsedMs: Math.max(0, nowMs() - startMs),
                    cancelled: true,
                };
            }
            balancedRef = computed;
        }

        const remainingTimeBudgetMs = context?.timeBudgetMs !== undefined && context.timeBudgetMs > 0
            ? Math.max(1, context.timeBudgetMs - (nowMs() - startMs))
            : context?.timeBudgetMs;
        const searchContext: SolverContext | undefined = context
            ? { ...context, timeBudgetMs: remainingTimeBudgetMs }
            : undefined;

        const baselineRates = evaluateResearchLensRates(input, input.baselineLayout);
        const baselineScore = scoreObjectiveFromRates(
            input.objective,
            baselineRates.expPerHour,
            baselineRates.insightAccrualPerHour,
            baselineRates.insightLevelsPerHour,
            baselineRates.monocleExpRoiPerHour,
            input.balancedExpWeight ?? 0.5,
            balancedRef,
        ).score;

        const search = runBranchAndBound(input, grid, input.objective, balancedRef, searchContext);

        const solution = search.usedBaselineIncumbent
            ? input.baselineLayout
            : packLayoutCounts(grid.count, search.bestGlasses, search.bestMonocles, search.bestKCounts);
        const finalRates = evaluateResearchLensRates(input, solution);
        const finalScore = scoreObjectiveFromRates(
            input.objective,
            finalRates.expPerHour,
            finalRates.insightAccrualPerHour,
            finalRates.insightLevelsPerHour,
            finalRates.monocleExpRoiPerHour,
            input.balancedExpWeight ?? 0.5,
            balancedRef,
        ).score;

        return {
            solution,
            score: finalScore,
            baselineScore,
            converged: search.converged,
            iterations: search.iterations,
            elapsedMs: Math.max(0, nowMs() - startMs),
            cancelled: search.cancelled,
        };
    }
}

export const researchLensSolver = new ResearchLensSolver();
registerCombinatorialSolver(researchLensSolver);
