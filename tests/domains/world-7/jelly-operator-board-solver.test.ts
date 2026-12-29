import {
    JELLY_OPERATOR_SOLVER_ID,
    JELLY_PROXIMITY_SLOTS,
    diffJellyBoardLayouts,
    evaluateJellyBoard,
    getCellFootprintSlots,
    isJellyBoardLayoutCompatibleWithInput,
    jellyOperatorBoardSolver,
    recommendNextJellyPlots,
    type JellyOperatorSolverInput,
} from '../../../data/domain/world-7/jellyOperatorSolver';
import { buildJellyOperatorSolverInput } from '../../../data/domain/world-7/jellyOperatorSolverInput';
import { getCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

function makeSyntheticJellyInput(overrides: Partial<JellyOperatorSolverInput> = {}): JellyOperatorSolverInput {
    // Unlock a strip near the 4×4 Obstruction including proximity slots 43..46 (row 2, cols 7..10)
    // and non-proximity slots at rows 2..5, cols 2..5.
    const unlockedSlots: number[] = [];
    for (let r = 2; r <= 5; r++) {
        for (let c = 2; c <= 5; c++) {
            unlockedSlots.push(r * 18 + c);
        }
    }
    for (const s of [43, 44, 45, 46]) {
        unlockedSlots.push(s);
    }

    return {
        objective: 'max-dps',
        unlockedSlots,
        cells: [
            {
                index: 0, // Basic Cell (1x1)
                name: 'Basic Cell',
                unlocked: true,
                level: 10,
                tileCount: 1,
                footprintOffsets: [0],
                damageCoefficient: 2,
                attackCooldownCoefficient: 10, // large cooldown so integer frame ceil() stays smooth
            },
            {
                index: 3, // Organelle (1x1, touching aura + passive speed)
                name: 'Organelle',
                unlocked: true,
                level: 10,
                tileCount: 1,
                footprintOffsets: [0],
                damageCoefficient: 0.2,
                attackCooldownCoefficient: 10,
            },
            {
                index: 4, // Immunoid (1x2)
                name: 'Immunoid',
                unlocked: true,
                level: 10,
                tileCount: 2,
                footprintOffsets: [0, 1],
                damageCoefficient: 1,
                attackCooldownCoefficient: 10,
            },
            {
                index: 5, // Virus (1x1)
                name: 'Virus',
                unlocked: true,
                level: 10,
                tileCount: 1,
                footprintOffsets: [0],
                damageCoefficient: 1.5,
                attackCooldownCoefficient: 10,
            },
        ],
        plots: [
            {
                index: 1,
                startSlot: 60, // Proximity border slot!
                width: 1,
                height: 1,
                purchased: false,
            },
            {
                index: 2,
                startSlot: 18, // Far non-proximity edge slot
                width: 1,
                height: 1,
                purchased: false,
            },
        ],
        plotPurchasesLeft: 2,
        maxViruses: 2,
        cellsOfThreeUnlocked: true,
        proximityStimulusPercent: 100, // +100% speed (2x) AND +100% damage (2x) -> ~4x DPS on border slots!
        cellMutilationPercent: 0,
        immunoWeakeningUnlocked: true,
        criticalConditionUnlocked: false,
        steroidMultiplier: 1,
        organelleSpeedMultiplier: 1.5,
        baseCellDamageMultiplier: 1,
        baseCellSpeedMultiplier: 1,
        timeLimitSeconds: 60,
        currentTargetHp: 1000,
        bloodcellGainPerDamage: 1,
        xpPerHit: 1,
        baselineLayout: { placements: [] },
        ...overrides,
    };
}

describe('W7 Jelly Operator Board Layout & Obstruction Clear Solver', () => {
    let gameData: Map<string, unknown>;

    beforeAll(() => {
        gameData = loadGameDataFromSave('latest') as Map<string, unknown>;
    });

    it('registers jellyOperatorBoardSolver in the combinatorial registry', () => {
        expect(getCombinatorialSolver(JELLY_OPERATOR_SOLVER_ID)).toBe(jellyOperatorBoardSolver);
    });

    it('builds valid baseline input on latest.json and solves without errors', () => {
        const input = buildJellyOperatorSolverInput(gameData, 'max-dps');
        expect(input).not.toBeNull();
        if (!input) return;

        expect(isJellyBoardLayoutCompatibleWithInput(input, input.baselineLayout)).toBe(true);
        const solved = jellyOperatorBoardSolver.solve(input, { timeBudgetMs: 2_000 });
        expect(solved.cancelled).toBe(false);
        expect(isJellyBoardLayoutCompatibleWithInput(input, solved.solution)).toBe(true);
        expect(solved.score).toBeGreaterThanOrEqual(solved.baselineScore - 1e-9);
    });

    it('accurately models Proximity Stimulus quadratic boost, Organelle aura, Virus unique tiles, Cells of Three, and boundary checks', () => {
        const input = makeSyntheticJellyInput();

        // 1. Proximity Stimulus: slot 43 is in JELLY_PROXIMITY_SLOTS -> +100% speed * +100% damage (~4x DPS).
        expect(JELLY_PROXIMITY_SLOTS).toContain(43);
        const nonProxEval = evaluateJellyBoard(input, {
            placements: [{ coreSlot: 38, cellIndex: 0 }],
        });
        const proxEval = evaluateJellyBoard(input, {
            placements: [{ coreSlot: 43, cellIndex: 0 }],
        });
        // Damage per hit doubles strictly; speed roughly doubles (subject to integer frame ceil).
        expect(proxEval.placedCells[0].damagePerHit).toBeCloseTo(nonProxEval.placedCells[0].damagePerHit * 2, 9);
        expect(proxEval.averageDps).toBeGreaterThan(nonProxEval.averageDps * 3.5);

        // 2. Organelle (cellIndex 3) orthogonal touch boosts Basic Cell speed vs far-away Organelle (isolating aura from passive).
        const orgFar = evaluateJellyBoard(input, {
            placements: [
                { coreSlot: 43, cellIndex: 0 }, // Basic at (2,7)
                { coreSlot: 38, cellIndex: 3 }, // Organelle at (2,2) -> NOT touching
            ],
        });
        const orgTouching = evaluateJellyBoard(input, {
            placements: [
                { coreSlot: 43, cellIndex: 0 }, // Basic at (2,7)
                { coreSlot: 44, cellIndex: 3 }, // Organelle at (2,8) -> orthogonally touching
            ],
        });
        const basicFar = orgFar.placedCells.find((c) => c.cellIndex === 0)!;
        const basicTouch = orgTouching.placedCells.find((c) => c.cellIndex === 0)!;
        expect(basicFar.organelleBoosted).toBe(false);
        expect(basicTouch.organelleBoosted).toBe(true);
        expect(basicTouch.hitsPerSecond).toBeGreaterThan(basicFar.hitsPerSecond * 1.4);

        // 3. Virus (cellIndex 5) touching a 2-tile Immunoid (cellIndex 4, slots 44 & 45) counts 2 unique infected tiles -> 1.2x Virus mult!
        const virusAndImmunoid = evaluateJellyBoard(input, {
            placements: [
                { coreSlot: 43, cellIndex: 5 }, // Virus at (2,7)
                { coreSlot: 44, cellIndex: 4 }, // Immunoid at (2,8),(2,9) -> 2 unique tiles
            ],
        });
        expect(virusAndImmunoid.infectedTileCount).toBe(2);
        expect(virusAndImmunoid.virusDamageMultiplier).toBeCloseTo(1.2, 9);

        // 4. Cells of Three: 3 Basic Cells count as 4 effective copies vs Cells of Three disabled.
        const threeNoCo3 = evaluateJellyBoard(
            makeSyntheticJellyInput({ proximityStimulusPercent: 0, cellsOfThreeUnlocked: false }),
            {
                placements: [
                    { coreSlot: 38, cellIndex: 0 },
                    { coreSlot: 39, cellIndex: 0 },
                    { coreSlot: 40, cellIndex: 0 },
                ],
            },
        );
        const threeWithCo3 = evaluateJellyBoard(
            makeSyntheticJellyInput({ proximityStimulusPercent: 0, cellsOfThreeUnlocked: true }),
            {
                placements: [
                    { coreSlot: 38, cellIndex: 0 },
                    { coreSlot: 39, cellIndex: 0 },
                    { coreSlot: 40, cellIndex: 0 },
                ],
            },
        );
        // passiveDamageMultiplier changes from 1 + 0.1*3 = 1.3 to 1 + 0.1*4 = 1.4
        expect(threeNoCo3.passiveDamageMultiplier).toBeCloseTo(1.3, 9);
        expect(threeWithCo3.passiveDamageMultiplier).toBeCloseTo(1.4, 9);
        expect(threeWithCo3.averageDps).toBeGreaterThan(threeNoCo3.averageDps);

        // 5. Boundary wrapping check: 2-wide cell at col 17 must NOT wrap to next row!
        const allUnlocked = new Uint8Array(180).fill(1);
        expect(getCellFootprintSlots(17, [0, 1], allUnlocked)).toBeNull();
    });

    it('recommends proximity plot unlocks over non-proximity plots and preserves partial-application idempotency', () => {
        const input = makeSyntheticJellyInput({
            cells: [
                {
                    index: 0,
                    name: 'Basic Cell',
                    unlocked: true,
                    level: 10,
                    tileCount: 1,
                    footprintOffsets: [0],
                    damageCoefficient: 2,
                    attackCooldownCoefficient: 10,
                },
            ],
        });

        const initial = jellyOperatorBoardSolver.solve(input, { timeBudgetMs: 1_500 });
        expect(initial.cancelled).toBe(false);
        expect(isJellyBoardLayoutCompatibleWithInput(input, initial.solution)).toBe(true);
        expect(initial.score).toBeGreaterThan(0);

        // All 4 proximity slots (43..46) should be occupied!
        const occupied = new Set(initial.solution.placements.map((p) => p.coreSlot));
        for (const s of [43, 44, 45, 46]) {
            expect(occupied.has(s)).toBe(true);
        }

        // Next plot recommendation should rank plot 1 (proximity slot 60) ahead of plot 2 (slot 18)!
        const initialEval = evaluateJellyBoard(input, initial.solution);
        const plotRecs = recommendNextJellyPlots(input, initialEval.averageDps, 2);
        expect(plotRecs).toHaveLength(2);
        expect(plotRecs[0].plotIndex).toBe(1);
        expect(plotRecs[0].proximitySlotsAdded).toBe(1);
        expect(plotRecs[0].dpsGain).toBeGreaterThan(plotRecs[1].dpsGain);

        // Partial-application idempotency: apply half the placements -> re-solve -> zero reshuffling; full -> 0 moves.
        const initialMoves = diffJellyBoardLayouts(input.baselineLayout, initial.solution);
        expect(initialMoves.length).toBeGreaterThanOrEqual(2);

        const halfPlacements = initial.solution.placements.slice(0, Math.floor(initial.solution.placements.length / 2));
        const halfInput: JellyOperatorSolverInput = {
            ...input,
            baselineLayout: { placements: halfPlacements },
        };
        const halfSolved = jellyOperatorBoardSolver.solve(halfInput, { timeBudgetMs: 1_500 });
        expect(halfSolved.score).toBeGreaterThanOrEqual(initial.score * (1 - 1e-9));
        const halfSolvedBySlot = new Map(halfSolved.solution.placements.map((p) => [p.coreSlot, p.cellIndex]));
        for (const applied of halfPlacements) {
            expect(halfSolvedBySlot.get(applied.coreSlot)).toBe(applied.cellIndex);
        }

        const fullInput: JellyOperatorSolverInput = {
            ...input,
            baselineLayout: initial.solution,
        };
        const fullSolved = jellyOperatorBoardSolver.solve(fullInput, { timeBudgetMs: 1_500 });
        expect(diffJellyBoardLayouts(fullInput.baselineLayout, fullSolved.solution)).toHaveLength(0);
    });
});
