import { ResearchGrid } from '../../../data/domain/world-7/research';
import {
    RESEARCH_LENS_SOLVER_ID,
    buildResearchLensSolverInput,
    diffResearchLensLayouts,
    evaluateResearchLensLayout,
    evaluateResearchLensObservationRates,
    extractCurrentLensLayout,
    researchLensSolver,
    type ObservationLensAssignment,
    type ResearchLensLayout,
    type ResearchLensObjective,
    type ResearchLensObservationInput,
    type ResearchLensSolverInput,
} from '../../../data/domain/world-7/researchLensSolver';
import { getCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

const ALL_OBJECTIVES: readonly ResearchLensObjective[] = [
    'max-exp',
    'max-insight',
    'fastest-insight-levels',
    'balanced',
];

function expectRelativeClose(actual: number, expected: number, relTol: number = 1e-9): void {
    const scale = Math.max(1, Math.abs(expected));
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(scale * relTol);
}

function assertValidLayout(input: ResearchLensSolverInput, layout: ResearchLensLayout): void {
    const obsByIndex = new Map(input.observations.map((obs) => [obs.index, obs]));
    const seen = new Set<number>();

    let totalG = 0;
    let totalM = 0;
    let totalK = 0;

    for (const assignment of layout.assignments) {
        expect(seen.has(assignment.observationIndex)).toBe(false);
        seen.add(assignment.observationIndex);

        const obs = obsByIndex.get(assignment.observationIndex);
        expect(obs).toBeDefined();

        expect(Number.isInteger(assignment.magnifyingGlasses)).toBe(true);
        expect(Number.isInteger(assignment.opticalMonocles)).toBe(true);
        expect(Number.isInteger(assignment.kaleidoscopes)).toBe(true);
        expect(assignment.magnifyingGlasses).toBeGreaterThanOrEqual(0);
        expect(assignment.opticalMonocles).toBeGreaterThanOrEqual(0);
        expect(assignment.kaleidoscopes).toBeGreaterThanOrEqual(0);

        const slotTotal = assignment.magnifyingGlasses + assignment.opticalMonocles + assignment.kaleidoscopes;
        expect(slotTotal).toBeLessThanOrEqual(input.capacityPerObservation);

        if (assignment.magnifyingGlasses > 0 || assignment.opticalMonocles > 0) {
            expect(obs!.eligibleForStudy).toBe(true);
        }
        if (assignment.kaleidoscopes > 0) {
            expect(obs!.kaleidoscopeLegal).toBe(true);
        }

        totalG += assignment.magnifyingGlasses;
        totalM += assignment.opticalMonocles;
        totalK += assignment.kaleidoscopes;
    }

    expect(totalG).toBeLessThanOrEqual(input.magnifyingGlasses);
    expect(totalM).toBeLessThanOrEqual(input.opticalMonocles);
    expect(totalK).toBeLessThanOrEqual(input.kaleidoscopes);
}

/**
 * Exhaustive brute-force oracle over all legal `(g, m, k)` assignments for small synthetic grids.
 */
function bruteForceOptimalScore(input: ResearchLensSolverInput): {
    bestScore: number;
    bestLayout: ResearchLensLayout;
} {
    const observations = input.observations;
    const n = observations.length;
    const cap = input.capacityPerObservation;

    let bestScore = -1;
    let bestLayout: ResearchLensLayout = { assignments: [] };

    const gCounts = new Array<number>(n).fill(0);
    const mCounts = new Array<number>(n).fill(0);
    const kCounts = new Array<number>(n).fill(0);

    const buildLayout = (): ResearchLensLayout => {
        const assignments: ObservationLensAssignment[] = [];
        for (let i = 0; i < n; i++) {
            if (gCounts[i] > 0 || mCounts[i] > 0 || kCounts[i] > 0) {
                assignments.push({
                    observationIndex: observations[i].index,
                    magnifyingGlasses: gCounts[i],
                    opticalMonocles: mCounts[i],
                    kaleidoscopes: kCounts[i],
                });
            }
        }
        return { assignments };
    };

    const dfs = (slotIdx: number, gRem: number, mRem: number, kRem: number): void => {
        if (slotIdx === n) {
            const layout = buildLayout();
            const score = evaluateResearchLensLayout(input, layout).score;
            if (score > bestScore) {
                bestScore = score;
                bestLayout = layout;
            }
            return;
        }

        const obs = observations[slotIdx];
        const maxK = obs.kaleidoscopeLegal ? Math.min(cap, kRem) : 0;

        for (let k = 0; k <= maxK; k++) {
            kCounts[slotIdx] = k;
            const remAfterK = cap - k;
            const maxG = obs.eligibleForStudy ? Math.min(remAfterK, gRem) : 0;

            for (let g = 0; g <= maxG; g++) {
                gCounts[slotIdx] = g;
                const remAfterG = remAfterK - g;
                const maxM = obs.eligibleForStudy ? Math.min(remAfterG, mRem) : 0;

                for (let m = 0; m <= maxM; m++) {
                    mCounts[slotIdx] = m;
                    dfs(slotIdx + 1, gRem - g, mRem - m, kRem - k);
                }
            }
        }

        gCounts[slotIdx] = 0;
        mCounts[slotIdx] = 0;
        kCounts[slotIdx] = 0;
    };

    dfs(0, input.magnifyingGlasses, input.opticalMonocles, input.kaleidoscopes);
    return { bestScore, bestLayout };
}

function makeSyntheticGrid(
    overrides: Partial<ResearchLensSolverInput> & { observations: readonly ResearchLensObservationInput[] },
): ResearchLensSolverInput {
    return {
        columns: 3,
        capacityPerObservation: 2,
        magnifyingGlasses: 3,
        opticalMonocles: 2,
        kaleidoscopes: 2,
        kaleidoscopeBoostPercent: 60,
        sharedExpMultiplier: 12.5,
        sharedInsightMultiplier: 2.4,
        objective: 'max-exp',
        baselineLayout: { assignments: [] },
        ...overrides,
    };
}

describe('Research Observation Lens Placement Solver', () => {
    let research: ResearchGrid;

    beforeAll(() => {
        research = loadGameDataFromSave('latest').get('research') as ResearchGrid;
    });

    it('registers itself in the shared combinatorial solver registry on module load', () => {
        expect(getCombinatorialSolver(RESEARCH_LENS_SOLVER_ID)).toBe(researchLensSolver);
    });

    describe('zero-drift parity on real latest save', () => {
        it('matches ResearchGrid production EXP/hr and Insight/hr within 1e-9 relative tolerance', () => {
            const input = buildResearchLensSolverInput(research, 'max-exp');
            const currentLayout = extractCurrentLensLayout(research);
            const evaluation = evaluateResearchLensLayout(input, currentLayout);

            expectRelativeClose(evaluation.expPerHour, research.production.expPerHour, 1e-9);
            expectRelativeClose(evaluation.insightAccrualPerHour, research.production.insightAccrualPerHour, 1e-9);

            const perObservation = evaluateResearchLensObservationRates(input, currentLayout);
            for (const observation of research.observations) {
                const evaluated = perObservation.get(observation.index);
                expect(evaluated).toBeDefined();
                expectRelativeClose(evaluated!.kaleidoscopeMultiplier, observation.kaleidoscopeMultiplier, 1e-12);
                expectRelativeClose(evaluated!.expPerHour, observation.expPerHour, 1e-9);
                expectRelativeClose(evaluated!.insightAccrualPerHour, observation.insightAccrualPerHour, 1e-9);
            }
        });
    });

    describe('exact optimality against exhaustive brute force across all 4 objectives', () => {
        // 2x3 grid where slot 1 (top-middle) is orthogonally adjacent to 0, 2, and 4,
        // creating real Kaleidoscope stacking and lens-shifting trade-offs.
        const syntheticObservations: readonly ResearchLensObservationInput[] = [
            { index: 0, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 18, localInsightFactor: 1.2, remainingInsightExp: 200 },
            { index: 1, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 10, localInsightFactor: 1.0, remainingInsightExp: 120 },
            { index: 2, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 22, localInsightFactor: 1.35, remainingInsightExp: 350 },
            { index: 3, eligibleForStudy: false, kaleidoscopeLegal: false, baseExpPerGlassPerHour: 50, localInsightFactor: 2.0, remainingInsightExp: 10 },
            { index: 4, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 25, localInsightFactor: 1.1, remainingInsightExp: 45 },
            { index: 5, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 14, localInsightFactor: 1.5, remainingInsightExp: 90 },
        ];

        for (const objective of ALL_OBJECTIVES) {
            it(`matches brute-force global optimum for ${objective}`, () => {
                const input = makeSyntheticGrid({
                    observations: syntheticObservations,
                    objective,
                    magnifyingGlasses: 4,
                    opticalMonocles: 2,
                    kaleidoscopes: 2,
                    capacityPerObservation: 2,
                });

                const expected = bruteForceOptimalScore(input);
                const result = researchLensSolver.solve(input);

                expect(result.converged).toBe(true);
                expect(result.cancelled).toBe(false);
                assertValidLayout(input, result.solution);
                expectRelativeClose(result.score, expected.bestScore, 1e-11);
                expectRelativeClose(
                    evaluateResearchLensLayout(input, result.solution).score,
                    result.score,
                    1e-12,
                );
            });
        }

        it('matches brute force on a capacity-saturated balanced grid where Monocles must evict Glasses', () => {
            // Total eligible capacity = 4 slots * 1 capacity = 4, while G = 4 and M = 2.
            // Every eligible slot fills with Glasses first, so placing Monocles requires evicting Glasses.
            const saturatedObservations: readonly ResearchLensObservationInput[] = [
                { index: 0, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 100, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 1, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 10, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 2, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 12, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 3, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 90, localInsightFactor: 1.0, remainingInsightExp: 100 },
            ];

            const input = makeSyntheticGrid({
                columns: 2,
                capacityPerObservation: 1,
                magnifyingGlasses: 4,
                opticalMonocles: 2,
                kaleidoscopes: 1,
                kaleidoscopeBoostPercent: 100,
                objective: 'balanced',
                balancedExpWeight: 0.5,
                observations: saturatedObservations,
            });

            const expected = bruteForceOptimalScore(input);
            const result = researchLensSolver.solve(input);

            expect(result.converged).toBe(true);
            assertValidLayout(input, result.solution);
            expectRelativeClose(result.score, expected.bestScore, 1e-11);
        });

        it('never false-prunes when placing Kaleidoscopes shifts Glasses onto newly boosted neighbors', () => {
            // Slot 0 has high standalone EXP (isolated from slot 3/4/5),
            // while slot 4 (center of bottom row) sits adjacent to slots 1, 3, and 5 whose combined
            // boosted EXP overtakes slot 0 once Kaleidoscopes stack on slot 4.
            const shiftObservations: readonly ResearchLensObservationInput[] = [
                { index: 0, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 35, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 1, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 24, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 2, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 5, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 3, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 26, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 4, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 4, localInsightFactor: 1.0, remainingInsightExp: 100 },
                { index: 5, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 25, localInsightFactor: 1.0, remainingInsightExp: 100 },
            ];

            const input = makeSyntheticGrid({
                columns: 3,
                capacityPerObservation: 2,
                magnifyingGlasses: 4,
                opticalMonocles: 0,
                kaleidoscopes: 2,
                kaleidoscopeBoostPercent: 80,
                objective: 'max-exp',
                observations: shiftObservations,
            });

            const expected = bruteForceOptimalScore(input);
            const result = researchLensSolver.solve(input);

            expect(result.converged).toBe(true);
            assertValidLayout(input, result.solution);
            expectRelativeClose(result.score, expected.bestScore, 1e-11);

            // Confirm Kaleidoscopes actually stack on the high-fanout perch (slot 4) and boost its neighbors.
            const perch4 = result.solution.assignments.find((entry) => entry.observationIndex === 4);
            expect(perch4?.kaleidoscopes).toBe(2);
        });
    });

    describe('ready-to-level and capped Insight edge case', () => {
        it('guards division by zero and prevents remainingInsightExp <= 0 from hijacking Monocles', () => {
            const observations: readonly ResearchLensObservationInput[] = [
                { index: 0, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 50, localInsightFactor: 2.0, remainingInsightExp: 0 },
                { index: 1, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 40, localInsightFactor: 1.5, remainingInsightExp: -10 },
                { index: 2, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 15, localInsightFactor: 1.0, remainingInsightExp: 60 },
                { index: 3, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 12, localInsightFactor: 1.0, remainingInsightExp: 180 },
            ];

            const input = makeSyntheticGrid({
                columns: 2,
                capacityPerObservation: 2,
                magnifyingGlasses: 2,
                opticalMonocles: 2,
                kaleidoscopes: 1,
                objective: 'fastest-insight-levels',
                observations,
            });

            // Direct evaluation with Monocles on ready/capped slots must be finite and contribute 0 levels/hr.
            const hijackEval = evaluateResearchLensLayout(input, {
                assignments: [
                    { observationIndex: 0, magnifyingGlasses: 0, opticalMonocles: 1, kaleidoscopes: 0 },
                    { observationIndex: 1, magnifyingGlasses: 0, opticalMonocles: 1, kaleidoscopes: 0 },
                ],
            });
            expect(Number.isFinite(hijackEval.insightLevelsPerHour)).toBe(true);
            expect(hijackEval.insightLevelsPerHour).toBe(0);

            const result = researchLensSolver.solve(input);
            expect(result.converged).toBe(true);
            assertValidLayout(input, result.solution);

            const slot0 = result.solution.assignments.find((entry) => entry.observationIndex === 0);
            const slot1 = result.solution.assignments.find((entry) => entry.observationIndex === 1);
            const slot2 = result.solution.assignments.find((entry) => entry.observationIndex === 2);

            expect(slot0?.opticalMonocles ?? 0).toBe(0);
            expect(slot1?.opticalMonocles ?? 0).toBe(0);
            expect(slot2?.opticalMonocles).toBe(2);
            expect(result.score).toBeGreaterThan(0);
        });
    });

    describe('real-save invariants, diffing, determinism, and lifecycle', () => {
        for (const objective of ALL_OBJECTIVES) {
            it(`satisfies constraints and improves or matches baseline on latest save for ${objective}`, () => {
                const input = buildResearchLensSolverInput(research, objective);
                const result = researchLensSolver.solve(input);

                expect(result.converged).toBe(true);
                expect(result.cancelled).toBe(false);
                assertValidLayout(input, result.solution);
                expect(result.score).toBeGreaterThanOrEqual(result.baselineScore - 1e-9);
                expectRelativeClose(
                    evaluateResearchLensLayout(input, result.solution).score,
                    result.score,
                    1e-12,
                );
            });
        }

        it('is deterministic across repeated runs and produces exact move diffs', () => {
            const input = buildResearchLensSolverInput(research, 'balanced');
            const first = researchLensSolver.solve(input);
            const second = researchLensSolver.solve(input);

            expect(second.solution).toEqual(first.solution);
            expect(second.score).toBe(first.score);

            const moves = diffResearchLensLayouts(input.baselineLayout, first.solution);
            for (const move of moves) {
                expect(
                    move.glassDelta !== 0 || move.monocleDelta !== 0 || move.kaleidoscopeDelta !== 0,
                ).toBe(true);
            }

            // Reconstruct recommended layout by applying moves to baseline layout.
            const byIndex = new Map<number, { g: number; m: number; k: number }>();
            for (const entry of input.baselineLayout.assignments) {
                byIndex.set(entry.observationIndex, {
                    g: entry.magnifyingGlasses,
                    m: entry.opticalMonocles,
                    k: entry.kaleidoscopes,
                });
            }
            for (const move of moves) {
                const existing = byIndex.get(move.observationIndex) ?? { g: 0, m: 0, k: 0 };
                existing.g += move.glassDelta;
                existing.m += move.monocleDelta;
                existing.k += move.kaleidoscopeDelta;
                byIndex.set(move.observationIndex, existing);
            }

            const reconstructed: ObservationLensAssignment[] = Array.from(byIndex.entries())
                .filter(([, counts]) => counts.g > 0 || counts.m > 0 || counts.k > 0)
                .sort(([left], [right]) => left - right)
                .map(([observationIndex, counts]) => ({
                    observationIndex,
                    magnifyingGlasses: counts.g,
                    opticalMonocles: counts.m,
                    kaleidoscopes: counts.k,
                }));

            expect(reconstructed).toEqual(first.solution.assignments);
        });

        it('honors AbortController cancellation cleanly both before start and mid-search', () => {
            const input = buildResearchLensSolverInput(research, 'max-exp');

            const preAborted = new AbortController();
            preAborted.abort();
            const preResult = researchLensSolver.solve(input, { signal: preAborted.signal });
            expect(preResult.cancelled).toBe(true);
            expect(preResult.converged).toBe(false);
            expect(preResult.iterations).toBe(0);

            // Pre-aborted 'balanced' run must return immediately without computing balanced reference searches.
            const balancedInput = buildResearchLensSolverInput(research, 'balanced');
            const preBalanced = researchLensSolver.solve(balancedInput, { signal: preAborted.signal });
            expect(preBalanced.cancelled).toBe(true);
            expect(preBalanced.iterations).toBe(0);

            // Late-game fastest-insight-levels with remainingInsightExp = 1e16 (score < 1e-12) still optimizes cleanly.
            const lateGameInput = makeSyntheticGrid({
                columns: 4,
                capacityPerObservation: 2,
                magnifyingGlasses: 0,
                opticalMonocles: 2,
                kaleidoscopes: 1,
                observations: [
                    { index: 0, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 10, localInsightFactor: 1, remainingInsightExp: 1e18 },
                    { index: 1, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 10, localInsightFactor: 1, remainingInsightExp: 1e16 },
                    { index: 2, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 10, localInsightFactor: 1, remainingInsightExp: 1e18 },
                    { index: 3, eligibleForStudy: true, kaleidoscopeLegal: true, baseExpPerGlassPerHour: 10, localInsightFactor: 1, remainingInsightExp: 1e18 },
                ],
                objective: 'fastest-insight-levels',
            });
            const lateGameResult = researchLensSolver.solve(lateGameInput);
            expect(lateGameResult.converged).toBe(true);
            expect(lateGameResult.score).toBeGreaterThan(0);
            expect(lateGameResult.score).toBeLessThan(1e-12);
            const obs1Assignment = lateGameResult.solution.assignments.find((entry) => entry.observationIndex === 1);
            expect(obs1Assignment?.opticalMonocles).toBe(2);

            // Late-game 43-observation 'balanced' search honors timeBudgetMs cleanly instead of stalling.
            const fullGridObs: ResearchLensObservationInput[] = Array.from({ length: 43 }, (_, idx) => ({
                index: idx,
                eligibleForStudy: true,
                kaleidoscopeLegal: true,
                baseExpPerGlassPerHour: (4 + (idx / 2 + Math.floor(idx / 4))) * (1 + Math.pow(idx, 1 + idx / 15 * 0.4) / 10),
                localInsightFactor: 1 + (idx % 5) * 0.1,
                remainingInsightExp: 100 + idx * 50,
            }));
            const fullBalancedInput = makeSyntheticGrid({
                columns: 8,
                capacityPerObservation: 4,
                magnifyingGlasses: 20,
                opticalMonocles: 4,
                kaleidoscopes: 5,
                observations: fullGridObs,
                objective: 'balanced',
            });
            const startedAt = Date.now();
            const budgetedResult = researchLensSolver.solve(fullBalancedInput, { timeBudgetMs: 500 });
            const wallMs = Date.now() - startedAt;
            expect(wallMs).toBeLessThan(1500);
            expect(budgetedResult.cancelled).toBe(false);
            expect(budgetedResult.score).toBeGreaterThan(0);
            assertValidLayout(fullBalancedInput, budgetedResult.solution);

            // Build a uniform-value grid so many symmetric perches tie and B&B crosses multiple 256-node checkpoints.
            const wideObservations: ResearchLensObservationInput[] = Array.from({ length: 24 }, (_, idx) => ({
                index: idx,
                eligibleForStudy: true,
                kaleidoscopeLegal: true,
                baseExpPerGlassPerHour: 10,
                localInsightFactor: 1,
                remainingInsightExp: 100,
            }));
            const wideInput = makeSyntheticGrid({
                columns: 8,
                capacityPerObservation: 4,
                magnifyingGlasses: 24,
                opticalMonocles: 0,
                kaleidoscopes: 5,
                observations: wideObservations,
                objective: 'max-exp',
            });

            const midAbort = new AbortController();
            let progressCalls = 0;
            const midResult = researchLensSolver.solve(wideInput, {
                signal: midAbort.signal,
                onProgress: () => {
                    progressCalls += 1;
                    midAbort.abort();
                },
            });

            expect(progressCalls).toBeGreaterThanOrEqual(1);
            expect(midResult.cancelled).toBe(true);
            expect(midResult.converged).toBe(false);
            assertValidLayout(wideInput, midResult.solution);
        });

        it('polishes deterministically and returns converged=false when K > 6 hits timeBudgetMs', () => {
            const largeObservations: ResearchLensObservationInput[] = Array.from({ length: 24 }, (_, idx) => ({
                index: idx,
                eligibleForStudy: true,
                kaleidoscopeLegal: true,
                baseExpPerGlassPerHour: 10 + idx * 1.5,
                localInsightFactor: 1 + (idx % 4) * 0.08,
                remainingInsightExp: 100 + idx * 15,
            }));

            const largeInput = makeSyntheticGrid({
                columns: 8,
                capacityPerObservation: 4,
                magnifyingGlasses: 20,
                opticalMonocles: 4,
                kaleidoscopes: 8,
                observations: largeObservations,
                objective: 'max-exp',
            });

            const first = researchLensSolver.solve(largeInput, { timeBudgetMs: 0 });
            const second = researchLensSolver.solve(largeInput, { timeBudgetMs: 0 });

            expect(first.cancelled).toBe(false);
            expect(first.converged).toBe(false);
            assertValidLayout(largeInput, first.solution);
            expect(first.score).toBeGreaterThanOrEqual(first.baselineScore);
            expect(second.solution).toEqual(first.solution);
            expect(second.score).toBe(first.score);
        });
    });
});
