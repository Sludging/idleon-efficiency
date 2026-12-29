import type {
    CombinatorialSolver,
    SolverContext,
    SolverResult,
} from '../../../lib/efficiencyEngine/combinatorialSolver';
import { registerCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';

export const JELLY_OPERATOR_SOLVER_ID = 'jelly-operator-board';

export const JELLY_BOARD_COLS = 18;
export const JELLY_BOARD_ROWS = 10;
export const JELLY_BOARD_SIZE = JELLY_BOARD_COLS * JELLY_BOARD_ROWS;

// Exact 4x4 central Obstruction slots and its 16 orthogonal Proximity Stimulus border slots (idleon1.25.txt).
export const JELLY_OBSTRUCTION_SLOTS: readonly number[] = [
    61, 62, 63, 64,
    79, 80, 81, 82,
    97, 98, 99, 100,
    115, 116, 117, 118,
];
export const JELLY_PROXIMITY_SLOTS: readonly number[] = [
    43, 44, 45, 46,
    60, 65,
    78, 83,
    96, 101,
    114, 119,
    133, 134, 135, 136,
];

const PROXIMITY_SLOT_SET = new Set<number>(JELLY_PROXIMITY_SLOTS);
const BLOCKED_SLOT_SET = new Set<number>(JELLY_OBSTRUCTION_SLOTS);
const SCORE_EPSILON = 1e-12;

export type JellyBoardObjective = 'max-dps' | 'max-cell-xp' | 'survive-critical';

export interface JellyCellSpecInput {
    readonly index: number;
    readonly name: string;
    readonly unlocked: boolean;
    readonly level: number;
    readonly tileCount: number;
    readonly footprintOffsets: readonly number[];
    readonly damageCoefficient: number;
    readonly attackCooldownCoefficient: number;
}

export interface JellyPlotSpecInput {
    readonly index: number;
    readonly startSlot: number;
    readonly width: number;
    readonly height: number;
    readonly purchased: boolean;
}

export interface JellyCellPlacement {
    readonly coreSlot: number;
    readonly cellIndex: number;
}

export interface JellyBoardLayout {
    readonly placements: readonly JellyCellPlacement[];
}

export interface JellyPlotRecommendation {
    readonly plotIndex: number;
    readonly tilesAdded: number;
    readonly proximitySlotsAdded: number;
    readonly projectedDps: number;
    readonly dpsGain: number;
    readonly dpsGainPercent: number;
}

export interface JellyOperatorSolverInput {
    readonly objective: JellyBoardObjective;
    readonly unlockedSlots: readonly number[];
    readonly cells: readonly JellyCellSpecInput[];
    readonly plots: readonly JellyPlotSpecInput[];
    readonly plotPurchasesLeft: number;
    readonly maxViruses: number;
    readonly cellsOfThreeUnlocked: boolean;
    readonly proximityStimulusPercent: number;
    readonly cellMutilationPercent: number;
    readonly immunoWeakeningUnlocked: boolean;
    readonly criticalConditionUnlocked: boolean;
    readonly steroidMultiplier: number;
    readonly organelleSpeedMultiplier: number;
    readonly baseCellDamageMultiplier: number;
    readonly baseCellSpeedMultiplier: number;
    readonly timeLimitSeconds: number;
    readonly currentTargetHp: number;
    readonly bloodcellGainPerDamage: number;
    readonly xpPerHit: number;
    readonly baselineLayout: JellyBoardLayout;
}

export interface JellyPlacedCellEvaluation {
    readonly coreSlot: number;
    readonly cellIndex: number;
    readonly occupiedSlots: readonly number[];
    readonly organelleBoosted: boolean;
    readonly proximityBoosted: boolean;
    readonly virusInfected: boolean;
    readonly hitsPerSecond: number;
    readonly damagePerHit: number;
    readonly dps: number;
}

export interface JellyBoardEvaluation {
    readonly score: number;
    readonly averageDps: number;
    readonly peakDps: number;
    readonly totalOperationDamage: number;
    readonly totalHitsPerOperation: number;
    readonly totalCellXpPerOperation: number;
    readonly estimatedBloodcells: number;
    readonly clearsCurrentTarget: boolean;
    readonly infectedTileCount: number;
    readonly virusDamageMultiplier: number;
    readonly passiveDamageMultiplier: number;
    readonly passiveSpeedMultiplier: number;
    readonly cellCounts: readonly number[];
    readonly placedCells: readonly JellyPlacedCellEvaluation[];
}

export interface JellyBoardMove {
    readonly kind: 'remove' | 'place' | 'replace';
    readonly coreSlot: number;
    readonly currentCellIndex: number | null;
    readonly recommendedCellIndex: number | null;
}

function nowMs(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
}

/** Converts a linear board offset into `(dr, dc)` on the 18-column grid. */
export function offsetToRowColDelta(offset: number): { dr: number; dc: number } {
    const dr = Math.round(offset / JELLY_BOARD_COLS);
    const dc = offset - dr * JELLY_BOARD_COLS;
    return { dr, dc };
}

/** Returns all tile indices occupied by placing `cell` at `coreSlot`, or null if out of bounds / locked / blocked. */
export function getCellFootprintSlots(
    coreSlot: number,
    footprintOffsets: readonly number[],
    unlockedMask: Uint8Array,
): number[] | null {
    if (coreSlot < 0 || coreSlot >= JELLY_BOARD_SIZE) return null;
    const coreRow = Math.floor(coreSlot / JELLY_BOARD_COLS);
    const coreCol = coreSlot % JELLY_BOARD_COLS;
    const tiles: number[] = [];

    for (let i = 0; i < footprintOffsets.length; i++) {
        const { dr, dc } = offsetToRowColDelta(footprintOffsets[i]);
        const r = coreRow + dr;
        const c = coreCol + dc;
        if (r < 0 || r >= JELLY_BOARD_ROWS || c < 0 || c >= JELLY_BOARD_COLS) {
            return null;
        }
        const tile = r * JELLY_BOARD_COLS + c;
        if (unlockedMask[tile] === 0 || BLOCKED_SLOT_SET.has(tile)) {
            return null;
        }
        tiles.push(tile);
    }
    return tiles;
}

function buildUnlockedMask(unlockedSlots: readonly number[]): Uint8Array {
    const mask = new Uint8Array(JELLY_BOARD_SIZE);
    for (const s of unlockedSlots) {
        if (s >= 0 && s < JELLY_BOARD_SIZE && !BLOCKED_SLOT_SET.has(s)) {
            mask[s] = 1;
        }
    }
    return mask;
}

function getOrthogonalNeighbors(tile: number): number[] {
    const r = Math.floor(tile / JELLY_BOARD_COLS);
    const c = tile % JELLY_BOARD_COLS;
    const out: number[] = [];
    if (r > 0) out.push(tile - JELLY_BOARD_COLS);
    if (r < JELLY_BOARD_ROWS - 1) out.push(tile + JELLY_BOARD_COLS);
    if (c > 0) out.push(tile - 1);
    if (c < JELLY_BOARD_COLS - 1) out.push(tile + 1);
    return out;
}

/** Evaluates a Jelly Operator board layout with exact combat rules from idleon1.25.txt. */
export function evaluateJellyBoard(
    input: JellyOperatorSolverInput,
    layout: JellyBoardLayout,
): JellyBoardEvaluation {
    const unlockedMask = buildUnlockedMask(input.unlockedSlots);
    const cellByIndex = new Map<number, JellyCellSpecInput>();
    for (const c of input.cells) cellByIndex.set(c.index, c);

    const occupiedOwner = new Int32Array(JELLY_BOARD_SIZE).fill(-1);
    const validEntries: { coreSlot: number; cell: JellyCellSpecInput; tiles: number[] }[] = [];
    const cellCounts = new Array<number>(8).fill(0);

    for (const placement of layout.placements) {
        const cell = cellByIndex.get(placement.cellIndex);
        if (!cell) continue;
        const tiles = getCellFootprintSlots(placement.coreSlot, cell.footprintOffsets, unlockedMask);
        if (!tiles) continue;
        let overlaps = false;
        for (const t of tiles) {
            if (occupiedOwner[t] !== -1) {
                overlaps = true;
                break;
            }
        }
        if (overlaps) continue;
        const entryIdx = validEntries.length;
        for (const t of tiles) occupiedOwner[t] = entryIdx;
        validEntries.push({ coreSlot: placement.coreSlot, cell, tiles });
        if (cell.index >= 0 && cell.index < 8) {
            cellCounts[cell.index] += 1;
        }
    }

    // Cells of Three (Upg 14): every 3rd copy of any cell except Virus (index 5) gives +1 extra passive count.
    const effCount = cellCounts.map((count, idx) =>
        input.cellsOfThreeUnlocked && idx !== 5 ? count + Math.floor(count / 3) : count,
    );

    const passiveDamageMultiplier = (1 + 2.0 * effCount[7]) * (1 + 0.5 * effCount[2] + 0.1 * effCount[0]);
    const unitSumAtkCd = (1 / (1 + 0.5 * effCount[6])) * (1 / (1 + 0.25 * effCount[3] + 0.15 * effCount[1]));
    const passiveSpeedMultiplier = 1 / unitSumAtkCd;

    // Organelle (3) touching aura & Virus (5) infection set (footprint-to-footprint orthogonal adjacency, deduplicated).
    const organelleBoostedEntries = new Set<number>();
    const infectedEntries = new Set<number>();
    const infectedTileSet = new Set<number>();

    for (let idx = 0; idx < validEntries.length; idx++) {
        const entry = validEntries[idx];
        if (entry.cell.index === 3) {
            for (const tile of entry.tiles) {
                for (const nb of getOrthogonalNeighbors(tile)) {
                    const owner = occupiedOwner[nb];
                    if (owner !== -1 && owner !== idx) {
                        organelleBoostedEntries.add(owner);
                    }
                }
            }
        } else if (entry.cell.index === 5) {
            for (const tile of entry.tiles) {
                for (const nb of getOrthogonalNeighbors(tile)) {
                    const owner = occupiedOwner[nb];
                    if (owner !== -1 && owner !== idx) {
                        infectedEntries.add(owner);
                        for (const targetTile of validEntries[owner].tiles) {
                            infectedTileSet.add(targetTile);
                        }
                    }
                }
            }
        }
    }

    const infectedTileCount = infectedTileSet.size;
    const virusDamageMultiplier = 1 + infectedTileCount / 10;

    // Compute per-cell hit rate & damage (before Immuno Weakening).
    const T = Math.max(1, input.timeLimitSeconds);
    const steroidDuration = input.steroidMultiplier > 1 ? Math.min(5, T) : 0;
    const normalDuration = Math.max(0, T - steroidDuration);

    let baseTotalDpsNormal = 0;
    let baseTotalDpsSteroid = 0;
    let amoebaHitsOverOp = 0;
    let totalHitsPerOperation = 0;
    const placedCells: JellyPlacedCellEvaluation[] = [];

    for (let idx = 0; idx < validEntries.length; idx++) {
        const entry = validEntries[idx];
        const cell = entry.cell;
        const organelleBoosted = organelleBoostedEntries.has(idx);
        const proximityBoosted = PROXIMITY_SLOT_SET.has(entry.coreSlot);
        const virusInfected = infectedEntries.has(idx);

        const orgMult = organelleBoosted ? input.organelleSpeedMultiplier : 1;
        const proxMult = proximityBoosted ? 1 + input.proximityStimulusPercent / 100 : 1;

        const mainAtkCd = (1.5 * cell.attackCooldownCoefficient / Math.max(1e-9, input.baseCellSpeedMultiplier)) * unitSumAtkCd;
        const deltaCdNormal = 0.65 * orgMult * proxMult;
        const framesNormal = Math.max(1, Math.ceil(mainAtkCd / Math.max(1e-9, deltaCdNormal)));
        const hitsPerSecNormal = 60 / framesNormal;

        const deltaCdSteroid = deltaCdNormal * Math.max(1, input.steroidMultiplier);
        const framesSteroid = Math.max(1, Math.ceil(mainAtkCd / Math.max(1e-9, deltaCdSteroid)));
        const hitsPerSecSteroid = 60 / framesSteroid;

        const levelMult = 1 + (cell.level * (1 + input.cellMutilationPercent)) / 100;
        const damagePerHit = 5
            * cell.damageCoefficient
            * input.baseCellDamageMultiplier
            * passiveDamageMultiplier
            * levelMult
            * virusDamageMultiplier
            * proxMult;

        const cellDpsNormal = hitsPerSecNormal * damagePerHit;
        const cellDpsSteroid = hitsPerSecSteroid * damagePerHit;
        baseTotalDpsNormal += cellDpsNormal;
        baseTotalDpsSteroid += cellDpsSteroid;

        const cellHits = hitsPerSecNormal * normalDuration + hitsPerSecSteroid * steroidDuration;
        totalHitsPerOperation += cellHits;
        if (cell.index === 0) {
            amoebaHitsOverOp += cellHits;
        }

        placedCells.push({
            coreSlot: entry.coreSlot,
            cellIndex: cell.index,
            occupiedSlots: entry.tiles,
            organelleBoosted,
            proximityBoosted,
            virusInfected,
            hitsPerSecond: hitsPerSecNormal,
            damagePerHit,
            dps: cellDpsNormal,
        });
    }

    // Upgrade 28 Immuno Weakening: +1% All DMG per Amoeba hit (ramps linearly over the operation).
    const weakenEndBonus = input.immunoWeakeningUnlocked ? amoebaHitsOverOp / 100 : 0;
    const avgWeakenMult = 1 + weakenEndBonus * 0.5;
    const peakWeakenMult = 1 + weakenEndBonus;

    const totalOperationDamage = (baseTotalDpsNormal * normalDuration + baseTotalDpsSteroid * steroidDuration) * avgWeakenMult;
    const averageDps = totalOperationDamage / T;
    const peakDps = baseTotalDpsSteroid * peakWeakenMult;
    const totalCellXpPerOperation = totalHitsPerOperation * input.xpPerHit;
    const estimatedBloodcells = totalOperationDamage * input.bloodcellGainPerDamage;
    const clearsCurrentTarget = input.currentTargetHp > 0 ? totalOperationDamage >= input.currentTargetHp : true;

    let score = totalOperationDamage;
    if (input.objective === 'max-cell-xp') {
        score = totalHitsPerOperation;
    } else if (input.objective === 'survive-critical') {
        // Require at least 1 Immunoid (cell 4) when unlocked & Critical Condition unlocked.
        const immunoidUnlocked = Boolean(cellByIndex.get(4)?.unlocked);
        if (immunoidUnlocked && input.criticalConditionUnlocked && cellCounts[4] === 0) {
            score = totalOperationDamage * 0.1;
        } else {
            // Immunoids extend Critical Condition survival time by absorbing aggro & 3x stun delay.
            score = totalOperationDamage * (1 + 0.15 * Math.min(2, cellCounts[4]));
        }
    }

    return {
        score,
        averageDps,
        peakDps,
        totalOperationDamage,
        totalHitsPerOperation,
        totalCellXpPerOperation,
        estimatedBloodcells,
        clearsCurrentTarget,
        infectedTileCount,
        virusDamageMultiplier,
        passiveDamageMultiplier,
        passiveSpeedMultiplier,
        cellCounts,
        placedCells,
    };
}

export function isJellyBoardLayoutCompatibleWithInput(
    input: JellyOperatorSolverInput,
    layout: JellyBoardLayout,
): boolean {
    if (!layout || !Array.isArray(layout.placements)) return false;
    const unlockedMask = buildUnlockedMask(input.unlockedSlots);
    const occupied = new Uint8Array(JELLY_BOARD_SIZE);
    const cellByIndex = new Map<number, JellyCellSpecInput>();
    for (const c of input.cells) cellByIndex.set(c.index, c);

    let virusCount = 0;
    for (const p of layout.placements) {
        const cell = cellByIndex.get(p.cellIndex);
        if (!cell || !cell.unlocked) return false;
        if (cell.index === 5) {
            virusCount += 1;
            if (virusCount > input.maxViruses) return false;
        }
        const tiles = getCellFootprintSlots(p.coreSlot, cell.footprintOffsets, unlockedMask);
        if (!tiles) return false;
        for (const t of tiles) {
            if (occupied[t] !== 0) return false;
            occupied[t] = 1;
        }
    }
    return true;
}

export function diffJellyBoardLayouts(
    current: JellyBoardLayout,
    recommended: JellyBoardLayout,
): JellyBoardMove[] {
    const curByCore = new Map<number, number>();
    for (const p of current.placements) curByCore.set(p.coreSlot, p.cellIndex);

    const recByCore = new Map<number, number>();
    for (const p of recommended.placements) recByCore.set(p.coreSlot, p.cellIndex);

    const allCores = new Set<number>([...curByCore.keys(), ...recByCore.keys()]);
    const moves: JellyBoardMove[] = [];

    for (const coreSlot of Array.from(allCores).sort((a, b) => a - b)) {
        const cur = curByCore.get(coreSlot) ?? null;
        const rec = recByCore.get(coreSlot) ?? null;
        if (cur === rec) continue;
        moves.push({
            kind: cur === null ? 'place' : rec === null ? 'remove' : 'replace',
            coreSlot,
            currentCellIndex: cur,
            recommendedCellIndex: rec,
        });
    }
    return moves;
}

interface PlacementPattern {
    readonly cellIndex: number;
    readonly coreSlot: number;
    readonly tiles: readonly number[];
    readonly proximityBoosted: boolean;
}

function buildValidPatternsByCell(
    input: JellyOperatorSolverInput,
    unlockedMask: Uint8Array,
): Map<number, PlacementPattern[]> {
    const map = new Map<number, PlacementPattern[]>();
    for (const cell of input.cells) {
        if (!cell.unlocked) continue;
        const list: PlacementPattern[] = [];
        for (let slot = 0; slot < JELLY_BOARD_SIZE; slot++) {
            const tiles = getCellFootprintSlots(slot, cell.footprintOffsets, unlockedMask);
            if (!tiles) continue;
            list.push({
                cellIndex: cell.index,
                coreSlot: slot,
                tiles,
                proximityBoosted: PROXIMITY_SLOT_SET.has(slot),
            });
        }
        // Sort canonically: Proximity Stimulus slots first, then ascending slot index.
        list.sort((a, b) => Number(b.proximityBoosted) - Number(a.proximityBoosted) || a.coreSlot - b.coreSlot);
        map.set(cell.index, list);
    }
    return map;
}

/**
 * Constructive greedy board packer parameterized by a cell-type priority order + target counts.
 */
function packJellyBoardSeed(
    input: JellyOperatorSolverInput,
    unlockedMask: Uint8Array,
    patternsByCell: ReadonlyMap<number, readonly PlacementPattern[]>,
    priorityOrder: readonly number[],
    maxCountOverrides?: Readonly<Record<number, number>>,
): JellyBoardLayout {
    const occupied = new Uint8Array(JELLY_BOARD_SIZE);
    const placements: JellyCellPlacement[] = [];
    const counts = new Array<number>(8).fill(0);

    const canFit = (tiles: readonly number[]): boolean => {
        for (let i = 0; i < tiles.length; i++) {
            if (occupied[tiles[i]] !== 0) return false;
        }
        return true;
    };

    const place = (p: PlacementPattern): void => {
        for (let i = 0; i < p.tiles.length; i++) occupied[p.tiles[i]] = 1;
        placements.push({ coreSlot: p.coreSlot, cellIndex: p.cellIndex });
        counts[p.cellIndex] += 1;
    };

    // Place large / priority cells first according to the seed order, then pack remaining empty tiles greedily.
    for (const cellIndex of priorityOrder) {
        const patterns = patternsByCell.get(cellIndex);
        if (!patterns || patterns.length === 0) continue;
        const limit = cellIndex === 5
            ? Math.min(input.maxViruses, maxCountOverrides?.[cellIndex] ?? input.maxViruses)
            : (maxCountOverrides?.[cellIndex] ?? 999);

        while (counts[cellIndex] < limit) {
            let bestPattern: PlacementPattern | null = null;
            let bestEvalScore = -1;

            // Evaluate placing this cell at the best legal slot.
            for (let i = 0; i < patterns.length; i++) {
                const pat = patterns[i];
                if (!canFit(pat.tiles)) continue;

                // For Virus (5), score directly by how many already-placed footprint tiles it touches!
                if (cellIndex === 5) {
                    const testLayout: JellyBoardLayout = {
                        placements: [...placements, { coreSlot: pat.coreSlot, cellIndex: 5 }],
                    };
                    const ev = evaluateJellyBoard(input, testLayout);
                    if (ev.score > bestEvalScore + Math.max(1, bestEvalScore) * SCORE_EPSILON) {
                        bestEvalScore = ev.score;
                        bestPattern = pat;
                    }
                    continue;
                }

                // For Organelle (3), score by actual evaluation so it touches high-DPS neighbors.
                if (cellIndex === 3 && placements.length > 0) {
                    const testLayout: JellyBoardLayout = {
                        placements: [...placements, { coreSlot: pat.coreSlot, cellIndex: 3 }],
                    };
                    const ev = evaluateJellyBoard(input, testLayout);
                    if (ev.score > bestEvalScore + Math.max(1, bestEvalScore) * SCORE_EPSILON) {
                        bestEvalScore = ev.score;
                        bestPattern = pat;
                    }
                    continue;
                }

                // For other cells, pick first canonical non-overlapping slot (Proximity Stimulus prioritized).
                bestPattern = pat;
                break;
            }

            if (!bestPattern) break;
            place(bestPattern);
        }
    }

    // Fill any leftover empty tiles greedily (testing Plasmid, Ribosome, Amoeba, Virus).
    const fillerTypes = [2, 1, 0, 5].filter((idx) => (patternsByCell.get(idx)?.length ?? 0) > 0);
    let filledMore = true;
    while (filledMore) {
        filledMore = false;
        let bestPat: PlacementPattern | null = null;
        let bestScore = evaluateJellyBoard(input, { placements }).score;

        for (const cellIdx of fillerTypes) {
            if (cellIdx === 5 && counts[5] >= input.maxViruses) continue;
            const patterns = patternsByCell.get(cellIdx)!;
            for (const pat of patterns) {
                if (!canFit(pat.tiles)) continue;
                const ev = evaluateJellyBoard(input, {
                    placements: [...placements, { coreSlot: pat.coreSlot, cellIndex: pat.cellIndex }],
                });
                if (ev.score > bestScore + Math.max(1, bestScore) * SCORE_EPSILON) {
                    bestScore = ev.score;
                    bestPat = pat;
                }
                // For 1x1 Amoeba outside proximity slots, testing first few candidates is sufficient.
                if (cellIdx === 0 && !pat.proximityBoosted) break;
            }
        }
        if (bestPat) {
            place(bestPat);
            filledMore = true;
        }
    }

    placements.sort((a, b) => a.coreSlot - b.coreSlot);
    return { placements };
}

/**
 * Local search polish: tries removing 1 cell and refilling with any better single/multi-cell combo,
 * and tries swapping any 1x1 Amoeba on the board for a Virus (if under virus cap) or vice versa.
 */
function polishJellyBoard(
    input: JellyOperatorSolverInput,
    startLayout: JellyBoardLayout,
    unlockedMask: Uint8Array,
    patternsByCell: ReadonlyMap<number, readonly PlacementPattern[]>,
    deadlineMs: number,
): JellyBoardLayout {
    let bestPlacements = [...startLayout.placements];
    let bestScore = evaluateJellyBoard(input, { placements: bestPlacements }).score;

    const unlockedCellIndices = Array.from(patternsByCell.keys()).sort((a, b) => b - a);

    for (let pass = 0; pass < 3; pass++) {
        if (nowMs() >= deadlineMs) break;
        let improved = false;

        // Try replacing each placed cell with an alternative cell on the freed tiles.
        for (let idx = 0; idx < bestPlacements.length; idx++) {
            if (nowMs() >= deadlineMs) break;
            const removed = bestPlacements[idx];
            const reduced = bestPlacements.filter((_, i) => i !== idx);

            const occ = new Uint8Array(JELLY_BOARD_SIZE);
            let virusCount = 0;
            for (const p of reduced) {
                if (p.cellIndex === 5) virusCount += 1;
                const cell = input.cells.find((c) => c.index === p.cellIndex)!;
                const tiles = getCellFootprintSlots(p.coreSlot, cell.footprintOffsets, unlockedMask);
                if (tiles) for (const t of tiles) occ[t] = 1;
            }

            let bestReplacement: JellyCellPlacement[] | null = null;
            for (const candCell of unlockedCellIndices) {
                if (candCell === removed.cellIndex) continue;
                if (candCell === 5 && virusCount >= input.maxViruses) continue;
                const patterns = patternsByCell.get(candCell) ?? [];
                for (const pat of patterns) {
                    if (pat.coreSlot !== removed.coreSlot && !pat.tiles.includes(removed.coreSlot)) continue;
                    let fits = true;
                    for (const t of pat.tiles) {
                        if (occ[t] !== 0) {
                            fits = false;
                            break;
                        }
                    }
                    if (!fits) continue;
                    const candidate = [...reduced, { coreSlot: pat.coreSlot, cellIndex: candCell }];
                    const ev = evaluateJellyBoard(input, { placements: candidate });
                    if (ev.score > bestScore + Math.max(1, bestScore) * SCORE_EPSILON) {
                        bestScore = ev.score;
                        bestReplacement = candidate;
                    }
                }
            }

            if (bestReplacement) {
                bestPlacements = bestReplacement;
                improved = true;
                break;
            }
        }

        if (!improved) break;
    }

    bestPlacements.sort((a, b) => a.coreSlot - b.coreSlot);
    return { placements: bestPlacements };
}

/**
 * Recommends the best unpurchased Jelly Operator plots to unlock next by simulating each plot's
 * marginal DPS gain on the optimized board.
 */
export function recommendNextJellyPlots(
    input: JellyOperatorSolverInput,
    currentBestDps: number,
    maxRecommendations: number = 5,
): JellyPlotRecommendation[] {
    const unpurchased = input.plots.filter((p) => !p.purchased);
    if (unpurchased.length === 0) return [];

    const existingUnlocked = new Set<number>(input.unlockedSlots);
    const recommendations: JellyPlotRecommendation[] = [];

    // Pre-rank plots by tile count + proximity bonus so we evaluate the highest-potential plots cleanly.
    const scoredPlots = unpurchased.map((plot) => {
        const addedSlots: number[] = [];
        let proxAdded = 0;
        const startRow = Math.floor(plot.startSlot / JELLY_BOARD_COLS);
        const startCol = plot.startSlot % JELLY_BOARD_COLS;
        for (let r = 0; r < plot.height; r++) {
            for (let c = 0; c < plot.width; c++) {
                const slot = (startRow + r) * JELLY_BOARD_COLS + (startCol + c);
                if (slot >= 0 && slot < JELLY_BOARD_SIZE && !BLOCKED_SLOT_SET.has(slot) && !existingUnlocked.has(slot)) {
                    addedSlots.push(slot);
                    if (PROXIMITY_SLOT_SET.has(slot)) proxAdded += 1;
                }
            }
        }
        return { plot, addedSlots, proxAdded };
    });

    const quickSeeds: { order: number[]; limits?: Record<number, number> }[] = [
        { order: [7, 6, 3, 2, 1, 5, 0], limits: { 3: 3, 2: 6, 1: 6 } },
        { order: [7, 6, 3, 1, 2, 5, 0], limits: { 3: 2, 1: 9 } },
        { order: [7, 6, 2, 1, 5, 0] },
        { order: [3, 2, 1, 5, 0], limits: { 3: 3 } },
    ];

    // Evaluate the exact same 4-seed baseline on current unlockedSlots so marginal gains are apples-to-apples
    // before and after Optimize (never conflating board re-packing with plot value).
    const baseInput: JellyOperatorSolverInput = { ...input, objective: 'max-dps' };
    const baseMask = buildUnlockedMask(input.unlockedSlots);
    const basePatterns = buildValidPatternsByCell(baseInput, baseMask);
    let baselinePackDps = 0;
    for (const seed of quickSeeds) {
        const packed = packJellyBoardSeed(baseInput, baseMask, basePatterns, seed.order, seed.limits);
        const ev = evaluateJellyBoard(baseInput, packed);
        if (ev.averageDps > baselinePackDps) {
            baselinePackDps = ev.averageDps;
        }
    }
    const effectiveBaselineDps = baselinePackDps > 0 ? baselinePackDps : currentBestDps;

    // Limit evaluation to top candidate plots (by proximity tiles, then total tiles) to stay instant on the UI.
    scoredPlots.sort((a, b) => {
        if (b.proxAdded !== a.proxAdded) return b.proxAdded - a.proxAdded;
        if (b.addedSlots.length !== a.addedSlots.length) return b.addedSlots.length - a.addedSlots.length;
        return a.plot.index - b.plot.index;
    });
    const shortlist = scoredPlots.slice(0, 12);

    for (const item of shortlist) {
        if (item.addedSlots.length === 0) continue;
        const expandedSlots = [...input.unlockedSlots, ...item.addedSlots];
        const expandedInput: JellyOperatorSolverInput = {
            ...input,
            unlockedSlots: expandedSlots,
            objective: 'max-dps',
        };
        const unlockedMask = buildUnlockedMask(expandedSlots);
        const patternsByCell = buildValidPatternsByCell(expandedInput, unlockedMask);

        let bestDps = effectiveBaselineDps;
        for (const seed of quickSeeds) {
            const packed = packJellyBoardSeed(expandedInput, unlockedMask, patternsByCell, seed.order, seed.limits);
            const ev = evaluateJellyBoard(expandedInput, packed);
            if (ev.averageDps > bestDps) {
                bestDps = ev.averageDps;
            }
        }

        const dpsGain = Math.max(0, bestDps - effectiveBaselineDps);
        const dpsGainPercent = effectiveBaselineDps > 0 ? (dpsGain / effectiveBaselineDps) * 100 : 0;
        recommendations.push({
            plotIndex: item.plot.index,
            tilesAdded: item.addedSlots.length,
            proximitySlotsAdded: item.proxAdded,
            projectedDps: Math.max(currentBestDps, currentBestDps + dpsGain),
            dpsGain,
            dpsGainPercent,
        });
    }

    recommendations.sort((a, b) => {
        const diff = b.dpsGain - a.dpsGain;
        if (Math.abs(diff) > 1e-6) return diff;
        if (b.proximitySlotsAdded !== a.proximitySlotsAdded) return b.proximitySlotsAdded - a.proximitySlotsAdded;
        if (b.tilesAdded !== a.tilesAdded) return b.tilesAdded - a.tilesAdded;
        return a.plotIndex - b.plotIndex;
    });

    return recommendations.slice(0, maxRecommendations);
}

/**
 * Combinatorial board-packing solver for World 7 Jelly Operator.
 */
export class JellyOperatorBoardSolver
    implements CombinatorialSolver<JellyOperatorSolverInput, JellyBoardLayout>
{
    readonly id = JELLY_OPERATOR_SOLVER_ID;
    readonly name = 'Jelly Operator Board Packing';

    evaluate(input: JellyOperatorSolverInput, solution: JellyBoardLayout): number {
        return evaluateJellyBoard(input, solution).score;
    }

    solve(
        input: JellyOperatorSolverInput,
        context?: SolverContext,
    ): SolverResult<JellyBoardLayout> {
        const startMs = nowMs();
        const baselineEval = evaluateJellyBoard(input, input.baselineLayout);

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

        const unlockedMask = buildUnlockedMask(input.unlockedSlots);
        const patternsByCell = buildValidPatternsByCell(input, unlockedMask);
        if (patternsByCell.size === 0 || input.unlockedSlots.length === 0) {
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

        const timeBudgetMs = context?.timeBudgetMs ?? 5_000;
        const deadlineMs = startMs + timeBudgetMs;

        // Canonical multi-seed portfolio covering every strong Jelly Operator archetype
        // (Gigacyst/Mitochondria packing, Organelle aura clusters, Ribosome/Plasmid Cells-of-Three ratios,
        // Virus infection maximization, Amoeba Immuno Weakening, and Immunoid Critical Condition anchor).
        const seeds: { order: number[]; limits?: Record<number, number> }[] = input.objective === 'max-cell-xp'
            ? [
                { order: [6, 3, 1, 0], limits: { 3: 3 } },
                { order: [6, 1, 3, 0], limits: { 3: 2 } },
                { order: [6, 1, 0] },
                { order: [3, 1, 0], limits: { 3: 4 } },
                { order: [1, 0] },
            ]
            : input.objective === 'survive-critical'
                ? [
                    { order: [4, 7, 6, 3, 2, 1, 5, 0], limits: { 4: 1, 3: 3, 2: 6, 1: 6 } },
                    { order: [4, 7, 6, 3, 1, 2, 5, 0], limits: { 4: 1, 3: 2, 1: 9 } },
                    { order: [4, 7, 6, 2, 1, 5, 0], limits: { 4: 1 } },
                    { order: [4, 3, 2, 1, 5, 0], limits: { 4: 1, 3: 3 } },
                    { order: [4, 2, 1, 5, 0], limits: { 4: 2 } },
                ]
                : [
                    { order: [7, 6, 3, 2, 1, 5, 0], limits: { 3: 3, 2: 6, 1: 6 } },
                    { order: [7, 6, 3, 2, 1, 5, 0], limits: { 3: 2, 2: 9, 1: 6 } },
                    { order: [7, 6, 3, 1, 2, 5, 0], limits: { 3: 3, 1: 9, 2: 6 } },
                    { order: [7, 6, 2, 3, 1, 5, 0], limits: { 2: 6, 3: 2 } },
                    { order: [6, 7, 3, 2, 1, 5, 0], limits: { 3: 3, 2: 6 } },
                    { order: [7, 6, 2, 1, 5, 0] },
                    { order: [7, 6, 1, 2, 5, 0] },
                    { order: [3, 2, 1, 5, 0], limits: { 3: 3, 2: 6, 1: 6 } },
                    { order: [3, 2, 1, 5, 0], limits: { 3: 1, 2: 9, 1: 6 } },
                    { order: [2, 1, 5, 0], limits: { 2: 6, 1: 9 } },
                    { order: [2, 1, 0], limits: { 2: 3, 1: 6 } },
                    { order: [1, 2, 5, 0], limits: { 1: 9 } },
                    { order: [1, 0] },
                    { order: [2, 0] },
                    { order: [0] },
                ];

        let bestLayout: JellyBoardLayout = input.baselineLayout;
        let bestScore = baselineEval.score;
        let iterations = 0;
        let cancelled = false;

        for (const seed of seeds) {
            if (context?.signal?.aborted) {
                cancelled = true;
                break;
            }
            if (nowMs() >= deadlineMs) break;

            iterations += 1;
            const packed = packJellyBoardSeed(input, unlockedMask, patternsByCell, seed.order, seed.limits);
            const ev = evaluateJellyBoard(input, packed);
            if (ev.score > bestScore + Math.max(1, bestScore) * SCORE_EPSILON) {
                bestScore = ev.score;
                bestLayout = packed;
            }

            context?.onProgress?.({
                evaluated: iterations,
                bestScore,
                elapsedMs: nowMs() - startMs,
                phase: 'board-packing',
            });
        }

        if (!cancelled && nowMs() < deadlineMs) {
            const polished = polishJellyBoard(input, bestLayout, unlockedMask, patternsByCell, deadlineMs);
            const polishedEval = evaluateJellyBoard(input, polished);
            if (polishedEval.score > bestScore + Math.max(1, bestScore) * SCORE_EPSILON) {
                bestScore = polishedEval.score;
                bestLayout = polished;
            }
        }

        const finalEval = evaluateJellyBoard(input, bestLayout);
        return {
            solution: bestLayout,
            score: finalEval.score,
            baselineScore: baselineEval.score,
            converged: !cancelled,
            iterations,
            elapsedMs: Math.max(0, nowMs() - startMs),
            cancelled,
        };
    }
}

export const jellyOperatorBoardSolver = new JellyOperatorBoardSolver();
registerCombinatorialSolver(jellyOperatorBoardSolver);
