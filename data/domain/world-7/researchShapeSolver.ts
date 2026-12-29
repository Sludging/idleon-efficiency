import type {
    CombinatorialSolver,
    SolverContext,
    SolverResult,
} from '../../../lib/efficiencyEngine/combinatorialSolver';
import { registerCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';
import type { ResearchGrid } from './research';
import {
    evaluateResearchLensRates,
    type ResearchLensLayout,
    type ResearchLensSolverInput,
} from './researchLensSolver';

export const RESEARCH_SHAPE_SOLVER_ID = 'research-shape';

export const RESEARCH_GRID_COLS = 20;
export const RESEARCH_GRID_ROWS = 12;
export const RESEARCH_GRID_SQUARES = RESEARCH_GRID_COLS * RESEARCH_GRID_ROWS;

// Exact game pixel geometry from idleon1.25.txt (`ActorEvents` Research Grid shape hit-test).
export const RESEARCH_GRID_ORIGIN_X = 15;
export const RESEARCH_GRID_ORIGIN_Y = 24;
export const RESEARCH_GRID_CELL_SIZE = 30;
export const RESEARCH_GRID_CANVAS_WIDTH = 626;
export const RESEARCH_GRID_CANVAS_HEIGHT = 390;
const DRAG_MIN_X = 10;
const DRAG_MAX_RIGHT_X = 616;
const DRAG_MIN_Y = 20;
const DRAG_MAX_BOTTOM_Y = 375;
const DEG_TO_RAD = Math.PI / 180;
const SCORE_EPSILON = 1e-12;

// Grid square indices that directly feed Research EXP, Insight, and Kaleidoscope bonuses.
const ADDITIVE_EXP_DIRECT_NODES = [31, 50, 51, 90, 110] as const;
const ADDITIVE_EXP_OBSERVATION_COUNT_NODE = 112;
const ADDITIVE_EXP_INSIGHT_TOTAL_NODE = 94;
const TRUE_MULTI_EXP_NODE = 70;
const LOCAL_INSIGHT_EXP_NODE = 93;
const INSIGHT_GAIN_NODES = [91, 92] as const;
const KALEIDOSCOPE_BOOST_NODES = [52, 72] as const;

export const RESEARCH_EXP_RELEVANT_NODES: readonly number[] = [
    31, 50, 51, 52, 70, 72, 90, 93, 94, 110, 112,
];
export const RESEARCH_INSIGHT_RELEVANT_NODES: readonly number[] = [
    52, 72, 91, 92,
];

export type ResearchShapeObjective = 'max-exp' | 'max-insight' | 'custom-pick';

export interface ResearchShapeVertex {
    readonly x: number;
    readonly y: number;
}

export interface ResearchShapeInput {
    readonly index: number;
    readonly name: string;
    readonly width: number;
    readonly height: number;
    readonly bonusPercent: number;
    readonly vertices: readonly ResearchShapeVertex[];
    readonly currentX: number;
    readonly currentY: number;
    readonly currentRotationDegrees: number;
    readonly currentCoveredSquares: readonly number[];
}

export interface ResearchShapeSquareInput {
    readonly index: number;
    readonly name: string;
    readonly level: number;
    readonly baseBonusWithoutShape: number;
    readonly selectable: boolean;
    readonly currentOwnerShapeIndex: number | null;
}

export interface ResearchShapeProductionContext {
    /** Sum of all non-grid additive Research EXP% sources. */
    readonly nonGridAdditiveExpPercent: number;
    /** Product of all non-Node-70 Research EXP multipliers (excluding additive pool and Node 70). */
    readonly nonNode70ExpMultiplierProduct: number;
    /** Total revealed Observations found (for Node 112 mode 2). */
    readonly totalOccurrencesFound: number;
    /** Total Insight levels across revealed Observations (for Node 94 mode 2). */
    readonly totalObservationLevels: number;
    /** Product of all non-Grid-91/92 Insight accrual multipliers (e.g. Emporium 46, Jelly 7). */
    readonly nonGridInsightMultiplierProduct: number;
    /** Non-Grid-52/72 additive Kaleidoscope boost% (base 30 + Emporium 46 + Jelly 25). */
    readonly nonGridKaleidoscopeBoostPercent: number;
    /** Current lens input (used to evaluate exact EXP/hr and Insight/hr with shape-boosted grid bonuses). */
    readonly lensInput: ResearchLensSolverInput;
    /** Reference lens layout evaluated for Research EXP/hr and Insight/hr. */
    readonly lensLayout: ResearchLensLayout;
}

export interface ResearchShapePlacementSolution {
    readonly shapeIndex: number;
    readonly x: number;
    readonly y: number;
    readonly rotationDegrees: number;
    readonly coveredSquares: readonly number[];
}

export interface ResearchShapeLayout {
    /** Ordered highest-priority shape first (in-game, place in this order so earlier shapes keep contested squares). */
    readonly placements: readonly ResearchShapePlacementSolution[];
}

export interface ResearchShapeSolverInput {
    readonly objective: ResearchShapeObjective;
    readonly rotationUnlocked: boolean;
    readonly rotationStepDegrees: number;
    readonly shapes: readonly ResearchShapeInput[];
    readonly squares: readonly ResearchShapeSquareInput[];
    readonly selectedSquareIndices: readonly number[];
    readonly productionContext: ResearchShapeProductionContext;
    readonly baselineLayout: ResearchShapeLayout;
}

export interface ResearchShapeDerivedBonuses {
    readonly additiveExpPercent: number;
    readonly sharedExpMultiplier: number;
    readonly sharedInsightMultiplier: number;
    readonly kaleidoscopeBoostPercent: number;
    readonly localInsightExpPerLevelPercent: number;
    readonly totalInsightExpPerLevelPercent: number;
}

export interface ResearchShapeEvaluation {
    readonly score: number;
    readonly expPerHour: number;
    readonly insightAccrualPerHour: number;
    readonly coveredSelectedCount: number;
    readonly totalSelectedCount: number;
    readonly averageSelectedMultiplier: number;
    readonly ownerBySquare: readonly (number | null)[];
    readonly derivedBonuses: ResearchShapeDerivedBonuses;
}

export interface ResearchShapeMove {
    readonly shapeIndex: number;
    readonly currentX: number;
    readonly currentY: number;
    readonly currentRotationDegrees: number;
    readonly currentCoveredSquares: readonly number[];
    readonly recommendedX: number;
    readonly recommendedY: number;
    readonly recommendedRotationDegrees: number;
    readonly recommendedCoveredSquares: readonly number[];
    readonly coverageChanged: boolean;
    readonly positionChanged: boolean;
}

function nowMs(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
}

function normalizeRotation(degrees: number): number {
    const mod = degrees - 360 * Math.floor(degrees / 360);
    return Math.abs(mod - 360) < 1e-9 ? 0 : mod;
}

/**
 * Exact transformed polygon vertices matching `_customBlock_ResearchStuff("Grid_ShapeVertices" + s, v, axis)`.
 */
export function computeRotatedShapeVertices(
    shape: Pick<ResearchShapeInput, 'vertices' | 'width' | 'height'>,
    x: number,
    y: number,
    rotationDegrees: number,
): ResearchShapeVertex[] {
    const xc = shape.width / 2;
    const yc = shape.height / 2;
    const rad = rotationDegrees * DEG_TO_RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return shape.vertices.map((vertex) => {
        const dx = vertex.x - xc;
        const dy = vertex.y - yc;
        return {
            x: Math.round(xc + x + dx * cos - dy * sin),
            y: Math.round(yc + y + dx * sin + dy * cos),
        };
    });
}

/** Standard ray-casting point-in-polygon matching `_customBlock_IsPointInPolygon`. */
export function isPointInPolygon(px: number, py: number, polygon: readonly ResearchShapeVertex[]): boolean {
    const n = polygon.length;
    if (n < 3) {
        return false;
    }
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = polygon[i].x;
        const yi = polygon[i].y;
        const xj = polygon[j].x;
        const yj = polygon[j].y;

        const intersects = (yi > py) !== (yj > py)
            && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
        if (intersects) {
            inside = !inside;
        }
    }
    return inside;
}

/**
 * Computes all Grid squares covered by placing `shape` at `(x, y, rotationDegrees)`.
 * Matches the game's exact 4-point inset sample test (`+3/+24` inside each 30×30 cell from `(15, 24)`).
 */
export function computeShapeCoveredSquares(
    shape: Pick<ResearchShapeInput, 'vertices' | 'width' | 'height'>,
    x: number,
    y: number,
    rotationDegrees: number,
    selectableMask?: Uint8Array,
): number[] {
    const polygon = computeRotatedShapeVertices(shape, x, y, rotationDegrees);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of polygon) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
    }

    const minCol = Math.max(0, Math.floor((minX - RESEARCH_GRID_ORIGIN_X - 24) / RESEARCH_GRID_CELL_SIZE));
    const maxCol = Math.min(RESEARCH_GRID_COLS - 1, Math.ceil((maxX - RESEARCH_GRID_ORIGIN_X - 3) / RESEARCH_GRID_CELL_SIZE));
    const minRow = Math.max(0, Math.floor((minY - RESEARCH_GRID_ORIGIN_Y - 24) / RESEARCH_GRID_CELL_SIZE));
    const maxRow = Math.min(RESEARCH_GRID_ROWS - 1, Math.ceil((maxY - RESEARCH_GRID_ORIGIN_Y - 3) / RESEARCH_GRID_CELL_SIZE));

    const covered: number[] = [];
    for (let row = minRow; row <= maxRow; row++) {
        const y0 = RESEARCH_GRID_ORIGIN_Y + RESEARCH_GRID_CELL_SIZE * row + 3;
        const y1 = y0 + 21;
        for (let col = minCol; col <= maxCol; col++) {
            const sq = row * RESEARCH_GRID_COLS + col;
            if (selectableMask && selectableMask[sq] === 0) {
                continue;
            }
            const x0 = RESEARCH_GRID_ORIGIN_X + RESEARCH_GRID_CELL_SIZE * col + 3;
            const x1 = x0 + 21;
            if (
                isPointInPolygon(x0, y0, polygon)
                || isPointInPolygon(x1, y0, polygon)
                || isPointInPolygon(x0, y1, polygon)
                || isPointInPolygon(x1, y1, polygon)
            ) {
                covered.push(sq);
            }
        }
    }
    return covered;
}

function clampShapePosition(shape: Pick<ResearchShapeInput, 'width' | 'height'>, x: number, y: number): { x: number; y: number } {
    const maxX = Math.max(DRAG_MIN_X, DRAG_MAX_RIGHT_X - shape.width);
    const maxY = Math.max(DRAG_MIN_Y, DRAG_MAX_BOTTOM_Y - shape.height);
    return {
        x: Math.round(Math.min(maxX, Math.max(DRAG_MIN_X, x))),
        y: Math.round(Math.min(maxY, Math.max(DRAG_MIN_Y, y))),
    };
}

function resolveOwnersFromLayout(
    input: ResearchShapeSolverInput,
    layout: ResearchShapeLayout,
): (number | null)[] {
    const owners: (number | null)[] = new Array(RESEARCH_GRID_SQUARES).fill(null);
    const shapeByIndex = new Map<number, ResearchShapeInput>();
    for (const s of input.shapes) {
        shapeByIndex.set(s.index, s);
    }

    // Earlier placements in `layout.placements` hold contested squares (matching in-game first-owner retention).
    for (const placement of layout.placements) {
        if (!shapeByIndex.has(placement.shapeIndex)) {
            continue;
        }
        for (const sq of placement.coveredSquares) {
            if (sq >= 0 && sq < RESEARCH_GRID_SQUARES && owners[sq] === null) {
                owners[sq] = placement.shapeIndex;
            }
        }
    }
    return owners;
}

/** Recomputes exact Research Grid bonuses under a candidate square-owner assignment. */
export function computeDerivedBonusesForOwners(
    input: ResearchShapeSolverInput,
    ownerBySquare: readonly (number | null)[],
): ResearchShapeDerivedBonuses {
    const shapeBonusByIndex = new Map<number, number>();
    for (const shape of input.shapes) {
        shapeBonusByIndex.set(shape.index, shape.bonusPercent);
    }

    const squareMap = new Map<number, ResearchShapeSquareInput>();
    for (const square of input.squares) {
        squareMap.set(square.index, square);
    }

    const getSquareBonus = (sqIndex: number): number => {
        const sq = squareMap.get(sqIndex);
        if (!sq || sq.level <= 0) {
            return 0;
        }
        const owner = ownerBySquare[sqIndex];
        const shapePct = owner !== null && owner !== undefined ? (shapeBonusByIndex.get(owner) ?? 0) : 0;
        return sq.baseBonusWithoutShape * (1 + shapePct / 100);
    };

    const ctx = input.productionContext;
    let additiveExpPercent = ctx.nonGridAdditiveExpPercent;
    for (const nodeIdx of ADDITIVE_EXP_DIRECT_NODES) {
        additiveExpPercent += getSquareBonus(nodeIdx);
    }
    additiveExpPercent += getSquareBonus(ADDITIVE_EXP_OBSERVATION_COUNT_NODE) * ctx.totalOccurrencesFound;
    const totalInsightExpPerLevelPercent = getSquareBonus(ADDITIVE_EXP_INSIGHT_TOTAL_NODE);
    additiveExpPercent += totalInsightExpPerLevelPercent * ctx.totalObservationLevels;

    const node70Multiplier = 1 + getSquareBonus(TRUE_MULTI_EXP_NODE) / 100;
    const sharedExpMultiplier = (1 + additiveExpPercent / 100) * node70Multiplier * ctx.nonNode70ExpMultiplierProduct;

    let gridInsightAdditive = 0;
    for (const nodeIdx of INSIGHT_GAIN_NODES) {
        gridInsightAdditive += getSquareBonus(nodeIdx);
    }
    const sharedInsightMultiplier = (1 + gridInsightAdditive / 100) * ctx.nonGridInsightMultiplierProduct;

    let kaleidoscopeBoostPercent = ctx.nonGridKaleidoscopeBoostPercent;
    for (const nodeIdx of KALEIDOSCOPE_BOOST_NODES) {
        kaleidoscopeBoostPercent += getSquareBonus(nodeIdx);
    }

    const localInsightExpPerLevelPercent = getSquareBonus(LOCAL_INSIGHT_EXP_NODE);

    return {
        additiveExpPercent,
        sharedExpMultiplier,
        sharedInsightMultiplier,
        kaleidoscopeBoostPercent,
        localInsightExpPerLevelPercent,
        totalInsightExpPerLevelPercent,
    };
}

/** Produces a new ResearchLensSolverInput reflecting the Grid bonuses from a Shape layout. */
export function applyShapeBonusesToLensInput(
    lensInput: ResearchLensSolverInput,
    derived: ResearchShapeDerivedBonuses,
): ResearchLensSolverInput {
    const observations = lensInput.observations.map((obs) => {
        const insightLv = obs.insightLevel ?? 0;
        return {
            ...obs,
            localInsightFactor: 1 + (derived.localInsightExpPerLevelPercent * insightLv) / 100,
        };
    });
    return {
        ...lensInput,
        sharedExpMultiplier: derived.sharedExpMultiplier,
        sharedInsightMultiplier: derived.sharedInsightMultiplier,
        kaleidoscopeBoostPercent: derived.kaleidoscopeBoostPercent,
        localInsightExpPerLevelPercent: derived.localInsightExpPerLevelPercent,
        totalInsightExpPerLevelPercent: derived.totalInsightExpPerLevelPercent,
        additiveExpPercent: derived.additiveExpPercent,
        observations,
    };
}

/** Evaluates a 20×12 Research Shape layout for the active objective with zero formula drift. */
export function evaluateResearchShapeLayout(
    input: ResearchShapeSolverInput,
    layout: ResearchShapeLayout,
): ResearchShapeEvaluation {
    const ownerBySquare = resolveOwnersFromLayout(input, layout);
    const derivedBonuses = computeDerivedBonusesForOwners(input, ownerBySquare);
    const boostedLensInput = applyShapeBonusesToLensInput(input.productionContext.lensInput, derivedBonuses);
    const lensRates = evaluateResearchLensRates(boostedLensInput, input.productionContext.lensLayout);

    const shapeBonusByIndex = new Map<number, number>();
    for (const shape of input.shapes) {
        shapeBonusByIndex.set(shape.index, shape.bonusPercent);
    }

    let coveredSelectedCount = 0;
    let totalMult = 0;
    let customScore = 0;
    for (const sqIndex of input.selectedSquareIndices) {
        const owner = ownerBySquare[sqIndex];
        const bonusPct = owner !== null && owner !== undefined ? (shapeBonusByIndex.get(owner) ?? 0) : 0;
        const mult = 1 + bonusPct / 100;
        totalMult += mult;
        if (bonusPct > 0) {
            coveredSelectedCount += 1;
            // Reward both higher multiplier and breadth of coverage across chosen squares.
            customScore += bonusPct + 1;
        }
    }

    const totalSelectedCount = input.selectedSquareIndices.length;
    const averageSelectedMultiplier = totalSelectedCount > 0 ? totalMult / totalSelectedCount : 1;

    let score = 0;
    if (input.objective === 'max-exp') {
        score = lensRates.expPerHour > 0 ? lensRates.expPerHour : derivedBonuses.sharedExpMultiplier;
    } else if (input.objective === 'max-insight') {
        score = lensRates.insightAccrualPerHour > 0
            ? lensRates.insightAccrualPerHour
            : derivedBonuses.sharedInsightMultiplier * (1 + derivedBonuses.kaleidoscopeBoostPercent / 100);
    } else {
        score = customScore;
    }

    return {
        score,
        expPerHour: lensRates.expPerHour,
        insightAccrualPerHour: lensRates.insightAccrualPerHour,
        coveredSelectedCount,
        totalSelectedCount,
        averageSelectedMultiplier,
        ownerBySquare,
        derivedBonuses,
    };
}

export function isResearchShapeLayoutCompatibleWithInput(
    input: ResearchShapeSolverInput,
    layout: ResearchShapeLayout,
): boolean {
    if (!layout || !Array.isArray(layout.placements)) {
        return false;
    }
    const ownedIds = new Set(input.shapes.map((s) => s.index));
    const seen = new Set<number>();
    for (const placement of layout.placements) {
        if (!ownedIds.has(placement.shapeIndex) || seen.has(placement.shapeIndex)) {
            return false;
        }
        if (!input.rotationUnlocked && normalizeRotation(placement.rotationDegrees) !== 0) {
            // Allow if it matches the saved rotation already on the account.
            const shape = input.shapes.find((s) => s.index === placement.shapeIndex);
            if (!shape || normalizeRotation(shape.currentRotationDegrees) !== normalizeRotation(placement.rotationDegrees)) {
                return false;
            }
        }
        seen.add(placement.shapeIndex);
    }
    return seen.size === ownedIds.size;
}

export function diffResearchShapeLayouts(
    input: ResearchShapeSolverInput,
    recommended: ResearchShapeLayout,
): ResearchShapeMove[] {
    const recByShape = new Map<number, ResearchShapePlacementSolution>();
    for (const p of recommended.placements) {
        recByShape.set(p.shapeIndex, p);
    }

    // Resolve effective disjoint ownership so overlapping shapes compare owned squares (matching live `shape.coveredUpgrades`).
    const ownerBySquare = resolveOwnersFromLayout(input, recommended);
    const ownedByShape = new Map<number, number[]>();
    for (let sq = 0; sq < ownerBySquare.length; sq++) {
        const owner = ownerBySquare[sq];
        if (owner === null || owner === undefined) continue;
        let list = ownedByShape.get(owner);
        if (!list) {
            list = [];
            ownedByShape.set(owner, list);
        }
        list.push(sq);
    }

    const moves: ResearchShapeMove[] = [];
    for (const shape of input.shapes) {
        const rec = recByShape.get(shape.index);
        if (!rec) {
            continue;
        }
        const effectiveRecSquares = ownedByShape.get(shape.index) ?? [];
        const curSet = new Set(shape.currentCoveredSquares);
        const recSet = new Set(effectiveRecSquares);
        let coverageChanged = curSet.size !== recSet.size;
        if (!coverageChanged) {
            for (const sq of recSet) {
                if (!curSet.has(sq)) {
                    coverageChanged = true;
                    break;
                }
            }
        }
        const curRot = normalizeRotation(shape.currentRotationDegrees);
        const recRot = normalizeRotation(rec.rotationDegrees);
        const positionChanged = (
            Math.abs(shape.currentX - rec.x) > 12
            || Math.abs(shape.currentY - rec.y) > 12
            || curRot !== recRot
        );

        // Only report a move when both the shape's owned squares and its placement actually need to change
        // (shapes already dragged to their recommended position stay ticked off even while other shapes still overlap them).
        if (coverageChanged && positionChanged) {
            moves.push({
                shapeIndex: shape.index,
                currentX: shape.currentX,
                currentY: shape.currentY,
                currentRotationDegrees: curRot,
                currentCoveredSquares: shape.currentCoveredSquares,
                recommendedX: rec.x,
                recommendedY: rec.y,
                recommendedRotationDegrees: recRot,
                recommendedCoveredSquares: effectiveRecSquares,
                coverageChanged,
                positionChanged,
            });
        }
    }

    return moves;
}

interface CandidateShapePlacement {
    readonly shapeIndex: number;
    readonly x: number;
    readonly y: number;
    readonly rotationDegrees: number;
    readonly coveredSquares: readonly number[];
    readonly targetSquares: readonly number[];
    readonly targetMaskKey: string;
    readonly matchesCurrentCoverage: boolean;
    readonly distanceToCurrent: number;
}

function getTargetSquares(input: ResearchShapeSolverInput): number[] {
    const leveledByIndex = new Map<number, ResearchShapeSquareInput>();
    for (const sq of input.squares) {
        leveledByIndex.set(sq.index, sq);
    }

    if (input.objective === 'max-exp') {
        return RESEARCH_EXP_RELEVANT_NODES.filter((idx) => (leveledByIndex.get(idx)?.level ?? 0) > 0);
    }
    if (input.objective === 'max-insight') {
        return RESEARCH_INSIGHT_RELEVANT_NODES.filter((idx) => (leveledByIndex.get(idx)?.level ?? 0) > 0);
    }
    return Array.from(new Set(input.selectedSquareIndices)).filter((idx) => {
        const sq = leveledByIndex.get(idx);
        return sq !== undefined && sq.selectable;
    }).sort((a, b) => a - b);
}

function buildRotationCandidates(
    shape: ResearchShapeInput,
    rotationUnlocked: boolean,
    stepDegrees: number,
): number[] {
    if (!rotationUnlocked || stepDegrees <= 0) {
        return [normalizeRotation(shape.currentRotationDegrees)];
    }
    // Shapes 1 (Blue Circle) and 2 (Green Microsquare) have high rotational symmetry; still sample cleanly.
    const coarseStep = Math.max(stepDegrees, 15);
    const angles = new Set<number>();
    for (let deg = 0; deg < 360; deg += coarseStep) {
        angles.add(deg);
    }
    angles.add(normalizeRotation(shape.currentRotationDegrees));
    return Array.from(angles).sort((a, b) => a - b);
}

function generateCandidatesForShape(
    shape: ResearchShapeInput,
    targetSquares: readonly number[],
    targetSet: ReadonlySet<number>,
    selectableMask: Uint8Array,
    rotationUnlocked: boolean,
    stepDegrees: number,
): CandidateShapePlacement[] {
    const byMask = new Map<string, CandidateShapePlacement>();
    const currentTargetSquares = shape.currentCoveredSquares.filter((sq) => targetSet.has(sq)).sort((a, b) => a - b);
    const currentTargetMaskKey = currentTargetSquares.join(',');

    const registerPlacement = (rawX: number, rawY: number, rotDeg: number): void => {
        const { x, y } = clampShapePosition(shape, rawX, rawY);
        const rot = normalizeRotation(rotDeg);
        const covered = computeShapeCoveredSquares(shape, x, y, rot, selectableMask);
        const coveredTargets = covered.filter((sq) => targetSet.has(sq));
        if (coveredTargets.length === 0) {
            return;
        }
        const maskKey = coveredTargets.join(',');
        const matchesCurrentCoverage = (
            Math.abs(x - shape.currentX) <= 1
            && Math.abs(y - shape.currentY) <= 1
            && rot === normalizeRotation(shape.currentRotationDegrees)
        ) || maskKey === currentTargetMaskKey;
        const dist = Math.hypot(x - shape.currentX, y - shape.currentY) + (rot === normalizeRotation(shape.currentRotationDegrees) ? 0 : 10);

        const existing = byMask.get(maskKey);
        // Canonical tie-break independent of half-applied current positions so candidate sets stay identical across refreshes.
        const isCanonicallyBetter = !existing
            || covered.length < existing.coveredSquares.length
            || (covered.length === existing.coveredSquares.length && rot < existing.rotationDegrees)
            || (covered.length === existing.coveredSquares.length && rot === existing.rotationDegrees && x < existing.x)
            || (covered.length === existing.coveredSquares.length && rot === existing.rotationDegrees && x === existing.x && y < existing.y);
        if (isCanonicallyBetter) {
            byMask.set(maskKey, {
                shapeIndex: shape.index,
                x,
                y,
                rotationDegrees: rot,
                coveredSquares: covered,
                targetSquares: coveredTargets,
                targetMaskKey: maskKey,
                matchesCurrentCoverage,
                distanceToCurrent: dist,
            });
        }
    };

    // Keep the shape's current placement as a stay-put fallback (without clobbering canonical candidates).
    const curCovered = computeShapeCoveredSquares(shape, shape.currentX, shape.currentY, shape.currentRotationDegrees, selectableMask);
    const curTargets = curCovered.filter((sq) => targetSet.has(sq));
    const currentFallback: CandidateShapePlacement = {
        shapeIndex: shape.index,
        x: shape.currentX,
        y: shape.currentY,
        rotationDegrees: normalizeRotation(shape.currentRotationDegrees),
        coveredSquares: curCovered,
        targetSquares: curTargets,
        targetMaskKey: curTargets.join(','),
        matchesCurrentCoverage: true,
        distanceToCurrent: 0,
    };

    if (targetSquares.length === 0) {
        return [currentFallback];
    }

    const rotations = buildRotationCandidates(shape, rotationUnlocked, stepDegrees);
    const halfW = shape.width / 2;
    const halfH = shape.height / 2;
    const maxSpan = Math.max(shape.width, shape.height);
    const offsetSteps = maxSpan <= 45 ? [-10, 0, 10] : [-30, -15, 0, 15, 30];

    // Sample placements anchored around every target square + midpoints of close target pairs.
    const anchorPoints: { cx: number; cy: number }[] = [];
    for (const sq of targetSquares) {
        const col = sq % RESEARCH_GRID_COLS;
        const row = Math.floor(sq / RESEARCH_GRID_COLS);
        const cx = RESEARCH_GRID_ORIGIN_X + col * RESEARCH_GRID_CELL_SIZE + 15;
        const cy = RESEARCH_GRID_ORIGIN_Y + row * RESEARCH_GRID_CELL_SIZE + 15;
        anchorPoints.push({ cx, cy });
    }
    for (let i = 0; i < targetSquares.length; i++) {
        const sqA = targetSquares[i];
        const colA = sqA % RESEARCH_GRID_COLS;
        const rowA = Math.floor(sqA / RESEARCH_GRID_COLS);
        for (let j = i + 1; j < targetSquares.length; j++) {
            const sqB = targetSquares[j];
            const colB = sqB % RESEARCH_GRID_COLS;
            const rowB = Math.floor(sqB / RESEARCH_GRID_COLS);
            const distPx = Math.hypot((colB - colA) * RESEARCH_GRID_CELL_SIZE, (rowB - rowA) * RESEARCH_GRID_CELL_SIZE);
            if (distPx <= maxSpan + 24) {
                anchorPoints.push({
                    cx: RESEARCH_GRID_ORIGIN_X + ((colA + colB) / 2) * RESEARCH_GRID_CELL_SIZE + 15,
                    cy: RESEARCH_GRID_ORIGIN_Y + ((rowA + rowB) / 2) * RESEARCH_GRID_CELL_SIZE + 15,
                });
            }
        }
    }

    // Deduplicate coarse anchors onto a 6px grid so search stays fast even with 25+ custom picks.
    const seenAnchors = new Set<string>();
    const uniqueAnchors: { cx: number; cy: number }[] = [];
    for (const pt of anchorPoints) {
        const key = `${Math.round(pt.cx / 6)},${Math.round(pt.cy / 6)}`;
        if (!seenAnchors.has(key)) {
            seenAnchors.add(key);
            uniqueAnchors.push(pt);
        }
    }

    for (const rot of rotations) {
        for (const anchor of uniqueAnchors) {
            registerPlacement(anchor.cx - halfW, anchor.cy - halfH, rot);
            for (const ox of offsetSteps) {
                for (const oy of offsetSteps) {
                    if (ox === 0 && oy === 0) continue;
                    registerPlacement(anchor.cx - halfW + ox, anchor.cy - halfH + oy, rot);
                }
            }
        }
    }

    // Fine 5-degree rotation refinement around top multi-square subsets when rotation is unlocked.
    if (rotationUnlocked && stepDegrees > 0 && stepDegrees < 15) {
        const topExisting = Array.from(byMask.values())
            .sort((a, b) => b.targetSquares.length - a.targetSquares.length)
            .slice(0, 8);
        for (const cand of topExisting) {
            for (let delta = -10; delta <= 10; delta += stepDegrees) {
                if (delta === 0) continue;
                registerPlacement(cand.x, cand.y, cand.rotationDegrees + delta);
            }
        }
    }

    // Sort 100% canonically (independent of current positions) before pruning so candidate sets are invariant under partial application.
    const allCandidates = Array.from(byMask.values());
    allCandidates.sort((a, b) => {
        if (b.targetSquares.length !== a.targetSquares.length) {
            return b.targetSquares.length - a.targetSquares.length;
        }
        return a.targetMaskKey.localeCompare(b.targetMaskKey);
    });

    const pruned: CandidateShapePlacement[] = [];
    for (const cand of allCandidates) {
        pruned.push(cand);
        if (pruned.length >= 64) {
            break;
        }
    }

    if (!pruned.some((c) => c.x === currentFallback.x && c.y === currentFallback.y && c.rotationDegrees === currentFallback.rotationDegrees)) {
        pruned.push(currentFallback);
    }

    return pruned;
}

/**
 * Extracts the player's current Research Shape placements into a plain structured-cloneable layout.
 */
export function extractCurrentShapeLayout(research: ResearchGrid): ResearchShapeLayout {
    const ownedCount = research.shapeOwnership.count;
    const ownedShapes = research.shapes.slice(0, ownedCount);
    // Order strongest bonus first so priority matches solver output.
    const sorted = [...ownedShapes].sort((a, b) => {
        const diff = b.data.bonusPercent - a.data.bonusPercent;
        return diff !== 0 ? diff : a.index - b.index;
    });

    const placements: ResearchShapePlacementSolution[] = sorted.map((shape) => ({
        shapeIndex: shape.index,
        x: shape.placement?.x ?? DRAG_MIN_X,
        y: shape.placement?.y ?? DRAG_MIN_Y,
        rotationDegrees: normalizeRotation(shape.placement?.rotationDegrees ?? 0),
        coveredSquares: shape.coveredUpgrades.map((u) => u.index).sort((a, b) => a - b),
    }));

    return { placements };
}

/**
 * Builds a plain structured-cloneable input for the 20×12 Research Shape placement solver.
 */
export function buildResearchShapeSolverInput(
    research: ResearchGrid,
    objective: ResearchShapeObjective,
    lensInput: ResearchLensSolverInput,
    lensLayout: ResearchLensLayout,
    selectedSquareIndices: readonly number[] = [],
): ResearchShapeSolverInput {
    const ownedCount = research.shapeOwnership.count;
    const ownedShapes = research.shapes.slice(0, ownedCount);

    const shapes: ResearchShapeInput[] = ownedShapes.map((shape) => ({
        index: shape.index,
        name: shape.data.name,
        width: shape.data.width,
        height: shape.data.height,
        bonusPercent: shape.data.bonusPercent,
        vertices: shape.data.vertices.map((v) => ({ x: v.x, y: v.y })),
        currentX: shape.placement?.x ?? DRAG_MIN_X,
        currentY: shape.placement?.y ?? DRAG_MIN_Y,
        currentRotationDegrees: normalizeRotation(shape.placement?.rotationDegrees ?? 0),
        currentCoveredSquares: shape.coveredUpgrades.map((u) => u.index).sort((a, b) => a - b),
    }));

    const squares: ResearchShapeSquareInput[] = research.bonuses.map((bonus) => {
        const allMulti = Math.max(1, bonus.allBonusMultiplier);
        return {
            index: bonus.index,
            name: bonus.data.name,
            level: bonus.level,
            baseBonusWithoutShape: bonus.data.bonusPerLevel * bonus.level * allMulti,
            selectable: bonus.data.name !== 'Name' && (bonus.level > 0 || bonus.reachable),
            currentOwnerShapeIndex: bonus.activeOwner ?? null,
        };
    });

    // Decompose current Research production into grid-dependent vs fixed external factors
    // so re-evaluating any candidate shape layout has ZERO formula drift vs `ResearchGrid`.
    const currentGridAdditiveExp = (
        ADDITIVE_EXP_DIRECT_NODES.reduce((sum, idx) => sum + research.getBonusForId(idx, 0), 0)
        + research.getBonusForId(ADDITIVE_EXP_OBSERVATION_COUNT_NODE, 2)
        + research.getBonusForId(ADDITIVE_EXP_INSIGHT_TOTAL_NODE, 2)
    );
    const nonGridAdditiveExpPercent = Math.max(0, research.production.additiveExpPercent - currentGridAdditiveExp);

    const currentNode70Factor = 1 + research.getBonusForId(TRUE_MULTI_EXP_NODE, 0) / 100;
    const currentAdditiveFactor = 1 + research.production.additiveExpPercent / 100;
    const nonNode70ExpMultiplierProduct = (
        currentAdditiveFactor > 0 && currentNode70Factor > 0
            ? research.production.expMultiplier / (currentAdditiveFactor * currentNode70Factor)
            : 1
    );

    const currentGridInsightAdditive = INSIGHT_GAIN_NODES.reduce(
        (sum, idx) => sum + research.getBonusForId(idx, 0),
        0,
    );
    const currentGridInsightFactor = 1 + currentGridInsightAdditive / 100;
    const nonGridInsightMultiplierProduct = currentGridInsightFactor > 0
        ? research.production.insightMultiplier / currentGridInsightFactor
        : 1;

    const currentGridKaleiAdditive = KALEIDOSCOPE_BOOST_NODES.reduce(
        (sum, idx) => sum + research.getBonusForId(idx, 0),
        0,
    );
    const nonGridKaleidoscopeBoostPercent = Math.max(0, research.production.kaleidoscopeBoostPercent - currentGridKaleiAdditive);

    const baselineLayout = extractCurrentShapeLayout(research);

    return {
        objective,
        rotationUnlocked: research.shapeOwnership.rotationUnlocked,
        rotationStepDegrees: research.shapeOwnership.rotationStepDegrees,
        shapes,
        squares,
        selectedSquareIndices: Array.from(new Set(selectedSquareIndices)).sort((a, b) => a - b),
        productionContext: {
            nonGridAdditiveExpPercent,
            nonNode70ExpMultiplierProduct,
            totalOccurrencesFound: research.progress.discoveries,
            totalObservationLevels: research.progress.totalObservationLevels,
            nonGridInsightMultiplierProduct,
            nonGridKaleidoscopeBoostPercent,
            lensInput,
            lensLayout,
        },
        baselineLayout,
    };
}

/**
 * Combinatorial solver for World 7 Research 20×12 Grid Shape placements.
 * Places owned Shapes in descending bonus order using exact game polygon hit-testing,
 * non-overlapping target-square ownership, and deterministic stay-put tie-breaking.
 */
export class ResearchShapeSolver implements CombinatorialSolver<ResearchShapeSolverInput, ResearchShapeLayout> {
    readonly id = RESEARCH_SHAPE_SOLVER_ID;
    readonly name = 'Research Grid Shape Placement';

    evaluate(input: ResearchShapeSolverInput, solution: ResearchShapeLayout): number {
        return evaluateResearchShapeLayout(input, solution).score;
    }

    solve(
        input: ResearchShapeSolverInput,
        context?: SolverContext,
    ): SolverResult<ResearchShapeLayout> {
        const startMs = nowMs();
        const baselineEval = evaluateResearchShapeLayout(input, input.baselineLayout);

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

        const targetSquares = getTargetSquares(input);
        if (input.shapes.length === 0 || targetSquares.length === 0) {
            return {
                solution: input.baselineLayout,
                score: baselineEval.score,
                baselineScore: baselineEval.score,
                converged: true,
                iterations: 1,
                elapsedMs: Math.max(0, nowMs() - startMs),
                cancelled: false,
            };
        }

        const selectableMask = new Uint8Array(RESEARCH_GRID_SQUARES);
        for (const sq of input.squares) {
            if (sq.selectable && sq.index >= 0 && sq.index < RESEARCH_GRID_SQUARES) {
                selectableMask[sq.index] = 1;
            }
        }

        // Order owned shapes strictly strongest bonus first (canonical, independent of current layout).
        const orderedShapes = [...input.shapes].sort((a, b) => {
            const diff = b.bonusPercent - a.bonusPercent;
            return diff !== 0 ? diff : a.index - b.index;
        });

        const targetSet = new Set(targetSquares);
        const candidatesByOrder = orderedShapes.map((shape) =>
            generateCandidatesForShape(
                shape,
                targetSquares,
                targetSet,
                selectableMask,
                input.rotationUnlocked,
                input.rotationStepDegrees,
            ),
        );

        const timeBudgetMs = context?.timeBudgetMs ?? 5_000;
        const maxIterations = context?.maxIterations;

        // Beam + coordinate-ascent search over shapes in descending bonus priority.
        // State tracks chosen candidate per shape and claimed target squares (no double-counting).
        interface BeamState {
            readonly chosen: readonly CandidateShapePlacement[];
            readonly claimedTargets: ReadonlySet<number>;
            readonly approxScore: number;
            readonly stayPutCount: number;
        }

        const scoreLayout = (placements: readonly CandidateShapePlacement[]): { score: number; stayPut: number } => {
            const layout: ResearchShapeLayout = {
                placements: placements.map((p) => ({
                    shapeIndex: p.shapeIndex,
                    x: p.x,
                    y: p.y,
                    rotationDegrees: p.rotationDegrees,
                    coveredSquares: p.coveredSquares,
                })),
            };
            const evalResult = evaluateResearchShapeLayout(input, layout);
            let stayPut = 0;
            for (const p of placements) {
                if (p.matchesCurrentCoverage) {
                    stayPut += 1;
                }
            }
            return { score: evalResult.score, stayPut };
        };

        let beam: BeamState[] = [{ chosen: [], claimedTargets: new Set(), approxScore: 0, stayPutCount: 0 }];
        const BEAM_WIDTH = 24;
        let iterations = 0;
        let cancelled = false;
        let stoppedEarly = false;

        for (let depth = 0; depth < orderedShapes.length; depth++) {
            if (context?.signal?.aborted) {
                cancelled = true;
                break;
            }
            if (nowMs() - startMs >= timeBudgetMs || (maxIterations !== undefined && iterations >= maxIterations)) {
                stoppedEarly = true;
                break;
            }

            const candidates = candidatesByOrder[depth];
            const nextStates: BeamState[] = [];

            for (const state of beam) {
                // Evaluate top candidates that add at least one unclaimed target square (plus stay-put fallback).
                let addedAnyNew = false;
                for (const cand of candidates) {
                    let newlyCovered = 0;
                    for (const sq of cand.targetSquares) {
                        if (!state.claimedTargets.has(sq)) {
                            newlyCovered += 1;
                        }
                    }
                    // Skip candidates that overlap a claimed target square when we can claim fresh targets,
                    // keeping non-overlapping target ownership crisp.
                    if (newlyCovered === 0 && !cand.matchesCurrentCoverage) {
                        continue;
                    }
                    if (newlyCovered > 0) {
                        addedAnyNew = true;
                    }

                    const nextChosen = [...state.chosen, cand];
                    const nextClaimed = new Set(state.claimedTargets);
                    for (const sq of cand.targetSquares) {
                        nextClaimed.add(sq);
                    }
                    iterations += 1;
                    const { score, stayPut } = scoreLayout(nextChosen);
                    nextStates.push({
                        chosen: nextChosen,
                        claimedTargets: nextClaimed,
                        approxScore: score,
                        stayPutCount: stayPut,
                    });
                }

                if (!addedAnyNew && candidates.length > 0) {
                    const fallback = candidates.find((c) => c.matchesCurrentCoverage) ?? candidates[0];
                    const nextChosen = [...state.chosen, fallback];
                    iterations += 1;
                    const { score, stayPut } = scoreLayout(nextChosen);
                    nextStates.push({
                        chosen: nextChosen,
                        claimedTargets: new Set(state.claimedTargets),
                        approxScore: score,
                        stayPutCount: stayPut,
                    });
                }
            }

            nextStates.sort((a, b) => {
                const tol = Math.max(Math.abs(a.approxScore), Math.abs(b.approxScore)) * SCORE_EPSILON;
                if (b.approxScore > a.approxScore + tol) return 1;
                if (a.approxScore > b.approxScore + tol) return -1;
                if (b.stayPutCount !== a.stayPutCount) return b.stayPutCount - a.stayPutCount;
                return b.claimedTargets.size - a.claimedTargets.size;
            });

            // Deduplicate beam by claimed target set + score so diverse combinations survive.
            const deduped: BeamState[] = [];
            const seenKeys = new Set<string>();
            for (const st of nextStates) {
                const key = `${Array.from(st.claimedTargets).sort((a, b) => a - b).join(',')}|${st.approxScore.toPrecision(12)}`;
                if (!seenKeys.has(key)) {
                    seenKeys.add(key);
                    deduped.push(st);
                    if (deduped.length >= BEAM_WIDTH) {
                        break;
                    }
                }
            }
            beam = deduped;

            context?.onProgress?.({
                evaluated: iterations,
                bestScore: beam[0]?.approxScore ?? baselineEval.score,
                elapsedMs: nowMs() - startMs,
                phase: 'shape-packing',
            });
        }

        // Coordinate-ascent polish on the top beam candidates to check single-shape replacements.
        let bestChosen: CandidateShapePlacement[] | null = beam[0]?.chosen.length === orderedShapes.length
            ? [...beam[0].chosen]
            : null;
        let bestScore = baselineEval.score;
        let bestStayPut = orderedShapes.length;

        if (bestChosen) {
            const topScored = scoreLayout(bestChosen);
            const tol = Math.max(Math.abs(topScored.score), Math.abs(bestScore)) * SCORE_EPSILON;
            if (topScored.score > bestScore + tol) {
                bestScore = topScored.score;
                bestStayPut = topScored.stayPut;
            } else {
                bestChosen = null;
            }
        }

        if (bestChosen && !cancelled && !stoppedEarly) {
            let improved = true;
            let passes = 0;
            while (improved && passes < 4 && !cancelled) {
                improved = false;
                passes += 1;
                for (let idx = 0; idx < orderedShapes.length; idx++) {
                    if (context?.signal?.aborted) {
                        cancelled = true;
                        break;
                    }
                    if (nowMs() - startMs >= timeBudgetMs) {
                        stoppedEarly = true;
                        break;
                    }
                    const currentCand = bestChosen[idx];
                    for (const cand of candidatesByOrder[idx]) {
                        if (cand === currentCand) {
                            continue;
                        }
                        bestChosen[idx] = cand;
                        iterations += 1;
                        const evaluated = scoreLayout(bestChosen);
                        const tol = Math.max(Math.abs(evaluated.score), Math.abs(bestScore)) * SCORE_EPSILON;
                        const isBetter = evaluated.score > bestScore + tol
                            || (Math.abs(evaluated.score - bestScore) <= tol && evaluated.stayPut > bestStayPut);
                        if (isBetter) {
                            bestScore = evaluated.score;
                            bestStayPut = evaluated.stayPut;
                            improved = true;
                            break;
                        }
                        bestChosen[idx] = currentCand;
                    }
                }
            }
        }

        const finalLayout: ResearchShapeLayout = bestChosen
            ? {
                placements: bestChosen.map((p) => ({
                    shapeIndex: p.shapeIndex,
                    x: p.x,
                    y: p.y,
                    rotationDegrees: p.rotationDegrees,
                    coveredSquares: p.coveredSquares,
                })),
            }
            : input.baselineLayout;

        const finalEval = evaluateResearchShapeLayout(input, finalLayout);

        return {
            solution: finalLayout,
            score: finalEval.score,
            baselineScore: baselineEval.score,
            converged: !cancelled && !stoppedEarly,
            iterations,
            elapsedMs: Math.max(0, nowMs() - startMs),
            cancelled,
        };
    }
}

export const researchShapeSolver = new ResearchShapeSolver();
registerCombinatorialSolver(researchShapeSolver);
