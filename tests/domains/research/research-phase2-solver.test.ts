import { ResearchGrid } from '../../../data/domain/world-7/research';
import {
    buildResearchLensSolverInput,
    evaluateResearchInsightBreakEven,
    evaluateResearchLensLayout,
    evaluateResearchLensRates,
    extractCurrentLensLayout,
    isResearchLensLayoutCompatibleWithInput,
    researchLensSolver,
} from '../../../data/domain/world-7/researchLensSolver';
import {
    RESEARCH_SHAPE_SOLVER_ID,
    applyShapeBonusesToLensInput,
    buildResearchShapeSolverInput,
    diffResearchShapeLayouts,
    evaluateResearchShapeLayout,
    isResearchShapeLayoutCompatibleWithInput,
    researchShapeSolver,
    type ResearchShapeLayout,
    type ResearchShapeSolverInput,
} from '../../../data/domain/world-7/researchShapeSolver';
import { getCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

function expectRelativeClose(actual: number, expected: number, relTol: number = 1e-6): void {
    const scale = Math.max(1, Math.abs(expected));
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(scale * relTol);
}

describe('W7 Research Phase 2 (Monocle EXP-ROI + 20×12 Grid Shapes)', () => {
    let research: ResearchGrid;

    beforeAll(() => {
        const gameData = loadGameDataFromSave('latest');
        research = gameData.get('research') as ResearchGrid;
    });

    it('registers researchShapeSolver in the combinatorial registry', () => {
        expect(getCombinatorialSolver(RESEARCH_SHAPE_SOLVER_ID)).toBe(researchShapeSolver);
    });

    describe('Part 2a — Monocle EXP-ROI & Insight break-even', () => {
        it('computes insight-exp-roi objective and break-even rows cleanly on latest.json', () => {
            const input = buildResearchLensSolverInput(research, 'insight-exp-roi');
            const currentLayout = extractCurrentLensLayout(research);

            expect(isResearchLensLayoutCompatibleWithInput(input, currentLayout)).toBe(true);

            const baselineRates = evaluateResearchLensRates(input, currentLayout);
            expectRelativeClose(baselineRates.expPerHour, research.production.expPerHour, 1e-9);
            expectRelativeClose(baselineRates.insightAccrualPerHour, research.production.insightAccrualPerHour, 1e-9);
            expect(baselineRates.monocleExpRoiPerHour).toBeGreaterThanOrEqual(0);

            const breakEven = evaluateResearchInsightBreakEven(input, currentLayout);
            for (const row of breakEven) {
                expect(row.totalExpGainPerHour).toBeGreaterThanOrEqual(0);
                if (row.insightPerHour > 0) {
                    expect(Number.isFinite(row.hoursToNextLevel)).toBe(true);
                    expect(row.hoursToNextLevel).toBeGreaterThanOrEqual(0);
                }
            }

            const solved = researchLensSolver.solve(input, { timeBudgetMs: 1_500 });
            expect(solved.cancelled).toBe(false);
            expect(isResearchLensLayoutCompatibleWithInput(input, solved.solution)).toBe(true);
            expect(solved.score).toBeGreaterThanOrEqual(evaluateResearchLensLayout(input, currentLayout).score - 1e-9);
        });

        it('prefers faster EXP-recoup Insight targets over slow Insight targets when scoring insight-exp-roi', () => {
            const lensInput = buildResearchLensSolverInput(research, 'insight-exp-roi');
            const synthetic = {
                ...lensInput,
                columns: 8,
                capacityPerObservation: 2,
                magnifyingGlasses: 1,
                opticalMonocles: 1,
                kaleidoscopes: 0,
                kaleidoscopeBoostPercent: 50,
                sharedExpMultiplier: 1,
                sharedInsightMultiplier: 1,
                localInsightExpPerLevelPercent: 30,
                totalInsightExpPerLevelPercent: 10,
                additiveExpPercent: 100,
                observations: [
                    {
                        index: 0,
                        eligibleForStudy: true,
                        kaleidoscopeLegal: true,
                        baseExpPerGlassPerHour: 10,
                        localInsightFactor: 1,
                        remainingInsightExp: 5000,
                        insightLevel: 0,
                    },
                    {
                        index: 1,
                        eligibleForStudy: true,
                        kaleidoscopeLegal: true,
                        baseExpPerGlassPerHour: 1000,
                        localInsightFactor: 1,
                        remainingInsightExp: 5,
                        insightLevel: 0,
                    },
                ],
                baselineLayout: { assignments: [] },
            };

            const solved = researchLensSolver.solve(synthetic);
            const monocleObs = solved.solution.assignments.find((a) => a.opticalMonocles > 0);
            expect(monocleObs?.observationIndex).toBe(1);
        });
    });

    describe('Part 2b — 20×12 Research Grid Shapes placement solver', () => {
        it('matches live Research production with zero drift on baseline shape layout', () => {
            const lensInput = buildResearchLensSolverInput(research, 'max-exp');
            const lensLayout = extractCurrentLensLayout(research);
            const shapeInput = buildResearchShapeSolverInput(research, 'max-exp', lensInput, lensLayout);

            expect(isResearchShapeLayoutCompatibleWithInput(shapeInput, shapeInput.baselineLayout)).toBe(true);

            const baselineEval = evaluateResearchShapeLayout(shapeInput, shapeInput.baselineLayout);
            expectRelativeClose(baselineEval.expPerHour, research.production.expPerHour, 1e-6);
            expectRelativeClose(baselineEval.insightAccrualPerHour, research.production.insightAccrualPerHour, 1e-6);
            expect(diffResearchShapeLayouts(shapeInput, shapeInput.baselineLayout)).toHaveLength(0);
        });

        it('optimizes max-exp, max-insight, and custom-pick and improves or preserves baseline', () => {
            const lensInputExp = buildResearchLensSolverInput(research, 'max-exp');
            const lensLayout = extractCurrentLensLayout(research);

            const expInput = buildResearchShapeSolverInput(research, 'max-exp', lensInputExp, lensLayout);
            const expSolved = researchShapeSolver.solve(expInput, { timeBudgetMs: 2_500 });
            expect(expSolved.cancelled).toBe(false);
            expect(isResearchShapeLayoutCompatibleWithInput(expInput, expSolved.solution)).toBe(true);
            const expBase = evaluateResearchShapeLayout(expInput, expInput.baselineLayout);
            const expRec = evaluateResearchShapeLayout(expInput, expSolved.solution);
            expect(expRec.expPerHour).toBeGreaterThanOrEqual(expBase.expPerHour * (1 - 1e-9));

            // Coupling shapes into lens solver preserves valid lens input & rates.
            const boostedLensInput = applyShapeBonusesToLensInput(lensInputExp, expRec.derivedBonuses);
            const coupledLens = researchLensSolver.solve(boostedLensInput, { timeBudgetMs: 1_500 });
            expect(coupledLens.cancelled).toBe(false);
            expect(coupledLens.score).toBeGreaterThanOrEqual(expRec.expPerHour * (1 - 1e-9));

            const lensInputInsight = buildResearchLensSolverInput(research, 'max-insight');
            const insightInput = buildResearchShapeSolverInput(research, 'max-insight', lensInputInsight, lensLayout);
            const insightSolved = researchShapeSolver.solve(insightInput, { timeBudgetMs: 2_500 });
            expect(insightSolved.cancelled).toBe(false);
            expect(isResearchShapeLayoutCompatibleWithInput(insightInput, insightSolved.solution)).toBe(true);
            const insightBase = evaluateResearchShapeLayout(insightInput, insightInput.baselineLayout);
            const insightRec = evaluateResearchShapeLayout(insightInput, insightSolved.solution);
            expect(insightRec.insightAccrualPerHour).toBeGreaterThanOrEqual(insightBase.insightAccrualPerHour * (1 - 1e-9));

            // Custom Pick: pick 4 unlocked grid squares and verify solver maximizes weighted coverage.
            const selectable = expInput.squares.filter((s) => s.selectable && s.level > 0).slice(0, 4).map((s) => s.index);
            if (selectable.length > 0) {
                const customInput = buildResearchShapeSolverInput(
                    research,
                    'custom-pick',
                    lensInputExp,
                    lensLayout,
                    selectable,
                );
                const customSolved = researchShapeSolver.solve(customInput, { timeBudgetMs: 2_500 });
                expect(customSolved.cancelled).toBe(false);
                expect(isResearchShapeLayoutCompatibleWithInput(customInput, customSolved.solution)).toBe(true);
                expect(customSolved.score).toBeGreaterThanOrEqual(customSolved.baselineScore - 1e-9);
            }
        });

        it('is idempotent under partial and full application of recommended shape moves', () => {
            const lensInput = buildResearchLensSolverInput(research, 'max-exp');
            const lensLayout = extractCurrentLensLayout(research);
            const input = buildResearchShapeSolverInput(research, 'max-exp', lensInput, lensLayout);
            const initial = researchShapeSolver.solve(input, { timeBudgetMs: 2_500 });
            const initialMoves = diffResearchShapeLayouts(input, initial.solution);

            const applySubset = (
                baseInput: ResearchShapeSolverInput,
                target: ResearchShapeLayout,
                applyCount: number,
            ): ResearchShapeSolverInput => {
                const recByShape = new Map(target.placements.map((p) => [p.shapeIndex, p]));
                const moveIds = new Set(diffResearchShapeLayouts(baseInput, target).slice(0, applyCount).map((m) => m.shapeIndex));
                const nextPlacements = target.placements.map((rec) =>
                    moveIds.has(rec.shapeIndex)
                        ? rec
                        : (baseInput.baselineLayout.placements.find((p) => p.shapeIndex === rec.shapeIndex) ?? rec),
                );
                // Resolve disjoint effective ownership just like live `shape.coveredUpgrades` in-game.
                const nextEval = evaluateResearchShapeLayout(baseInput, { placements: nextPlacements });
                const ownedByShape = new Map<number, number[]>();
                for (let sq = 0; sq < nextEval.ownerBySquare.length; sq++) {
                    const owner = nextEval.ownerBySquare[sq];
                    if (owner === null || owner === undefined) continue;
                    const arr = ownedByShape.get(owner) ?? [];
                    arr.push(sq);
                    ownedByShape.set(owner, arr);
                }
                const nextShapes = baseInput.shapes.map((s) => {
                    const p = nextPlacements.find((item) => item.shapeIndex === s.index);
                    if (!p) return s;
                    return {
                        ...s,
                        currentX: p.x,
                        currentY: p.y,
                        currentRotationDegrees: p.rotationDegrees,
                        currentCoveredSquares: ownedByShape.get(s.index) ?? [],
                    };
                });
                return {
                    ...baseInput,
                    shapes: nextShapes,
                    baselineLayout: { placements: nextPlacements },
                };
            };

            // Applying ALL recommended placements in-game (with disjoint ownership) MUST leave 0 moves remaining!
            const fullAppliedInput = applySubset(input, initial.solution, initialMoves.length);
            expect(diffResearchShapeLayouts(fullAppliedInput, initial.solution)).toHaveLength(0);

            if (initialMoves.length >= 2) {
                const halfCount = Math.floor(initialMoves.length / 2);
                const halfInput = applySubset(input, initial.solution, halfCount);
                const halfSolved = researchShapeSolver.solve(halfInput, { timeBudgetMs: 2_500 });
                expect(halfSolved.score).toBeGreaterThanOrEqual(initial.score * (1 - 1e-9));
                const remainingMoves = diffResearchShapeLayouts(halfInput, halfSolved.solution);
                expect(remainingMoves.length).toBeLessThanOrEqual(initialMoves.length - halfCount);
            }

            const fullInput = applySubset(input, initial.solution, initialMoves.length);
            const fullSolved = researchShapeSolver.solve(fullInput, { timeBudgetMs: 2_500 });
            expect(diffResearchShapeLayouts(fullInput, fullSolved.solution)).toHaveLength(0);
        });
    });
});
