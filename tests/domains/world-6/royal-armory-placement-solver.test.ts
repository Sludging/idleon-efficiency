import { OutpostKind } from '../../../data/domain/world-6/royalArmory/outposts';
import type { RoyalArmory } from '../../../data/domain/world-6/royalArmory/royalArmory';
import {
    ROYAL_ARMORY_PLACEMENT_SOLVER_ID,
    diffRoyalArmoryPlacements,
    evaluateRoyalArmoryPlacement,
    isRoyalArmoryLayoutCompatibleWithInput,
    royalArmoryPlacementSolver,
    type RoyalArmoryPlacementLayout,
    type RoyalArmoryPlacementObjective,
    type RoyalArmoryPlacementSolverInput,
} from '../../../data/domain/world-6/royalArmory/royalArmoryPlacementSolver';
import { buildRoyalArmoryPlacementSolverInput } from '../../../data/domain/world-6/royalArmory/royalArmoryPlacementSolverInput';
import { getCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

function expectRelativeClose(actual: number, expected: number, relTol: number = 1e-9): void {
    const scale = Math.max(1, Math.abs(expected));
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(scale * relTol);
}

describe('W6 Royal Armory Outpost & Unit Placement Solver', () => {
    let armory: RoyalArmory;

    beforeAll(() => {
        const gameData = loadGameDataFromSave('latest');
        armory = gameData.get('royalArmory') as RoyalArmory;
    });

    it('registers royalArmoryPlacementSolver in the combinatorial registry', () => {
        expect(getCombinatorialSolver(ROYAL_ARMORY_PLACEMENT_SOLVER_ID)).toBe(royalArmoryPlacementSolver);
    });

    it('matches live Royal Armory production and rank EXP with zero drift on latest.json', () => {
        const input = buildRoyalArmoryPlacementSolverInput(armory, 'max-production', null);
        expect(isRoyalArmoryLayoutCompatibleWithInput(input, input.baselineLayout)).toBe(true);

        const evaluated = evaluateRoyalArmoryPlacement(input, input.baselineLayout);
        const liveTotalProduction = armory.getTotalOutpostProduction();
        const liveTotalRankExp = armory.getTotalOutpostRankExpPerHour();

        expectRelativeClose(evaluated.totalProductionPerHour, liveTotalProduction, 1e-9);
        expectRelativeClose(evaluated.totalRankExpPerHour, liveTotalRankExp, 1e-9);

        const noMoves = diffRoyalArmoryPlacements(input, input.baselineLayout, input.baselineLayout);
        expect(noMoves.totalMoves).toBe(0);
    });

    it('optimizes all 4 objectives while enforcing per-world caps and movable unit world locks', () => {
        const objectives: readonly RoyalArmoryPlacementObjective[] = [
            'max-production',
            'max-rank-exp',
            'map-clearing',
            'node-upgrades',
        ];

        for (const objective of objectives) {
            const input = buildRoyalArmoryPlacementSolverInput(armory, objective, null);
            const result = royalArmoryPlacementSolver.solve(input, { timeBudgetMs: 3_000 });
            expect(result.cancelled).toBe(false);
            expect(isRoyalArmoryLayoutCompatibleWithInput(input, result.solution)).toBe(true);
            expect(result.score).toBeGreaterThanOrEqual(result.baselineScore * (1 - 1e-9));

            // Verify per-world SupportCamp / SavageStronghold caps.
            const outpostWorldById = new Map(input.outposts.map((o) => [o.mapId, o.world]));
            const supportByWorld = new Map<number, number>();
            const savageByWorld = new Map<number, number>();
            for (const o of result.solution.outposts) {
                const world = outpostWorldById.get(o.mapId)!;
                if (o.kind === OutpostKind.SupportCamp) {
                    supportByWorld.set(world, (supportByWorld.get(world) ?? 0) + 1);
                } else if (o.kind === OutpostKind.SavageStronghold) {
                    savageByWorld.set(world, (savageByWorld.get(world) ?? 0) + 1);
                }
            }
            for (const count of supportByWorld.values()) {
                expect(count).toBeLessThanOrEqual(input.maxSupportCampsPerWorld);
            }
            for (const count of savageByWorld.values()) {
                expect(count).toBeLessThanOrEqual(input.maxSavageStrongholdsPerWorld);
            }

            // Verify world-lock for movable units.
            for (const unit of result.solution.movableUnits) {
                if (unit.mapId >= 0) {
                    expect(Math.floor(unit.mapId / 50)).toBe(unit.world);
                }
            }

            // Fastest Map Clearing must never churn existing Outpost units/links (only Movable Units move).
            if (objective === 'map-clearing') {
                const diff = diffRoyalArmoryPlacements(input, input.baselineLayout, result.solution);
                expect(diff.outpostMoves).toHaveLength(0);
            }
        }
    });

    it('is idempotent under partial and full application of recommended moves', () => {
        const input = buildRoyalArmoryPlacementSolverInput(armory, 'max-production', null);
        const initial = royalArmoryPlacementSolver.solve(input, { timeBudgetMs: 3_000 });
        const initialDiff = diffRoyalArmoryPlacements(input, input.baselineLayout, initial.solution);

        const applyPartial = (
            baseInput: RoyalArmoryPlacementSolverInput,
            target: RoyalArmoryPlacementLayout,
            outpostMoveCount: number,
            unitMoveCount: number,
        ): RoyalArmoryPlacementSolverInput => {
            const diff = diffRoyalArmoryPlacements(baseInput, baseInput.baselineLayout, target);
            const applyOutpostIds = new Set(diff.outpostMoves.slice(0, outpostMoveCount).map((m) => m.mapId));
            const applyUnitKeys = new Set(diff.movableMoves.slice(0, unitMoveCount).map((m) => m.unitKey));
            const recOutpostById = new Map(target.outposts.map((o) => [o.mapId, o]));
            const recUnitByKey = new Map(target.movableUnits.map((u) => [u.unitKey, u]));

            const nextOutposts = baseInput.baselineLayout.outposts.map((o) =>
                applyOutpostIds.has(o.mapId) ? (recOutpostById.get(o.mapId) ?? o) : o,
            );
            const nextMovables = baseInput.baselineLayout.movableUnits.map((u) =>
                applyUnitKeys.has(u.unitKey) ? (recUnitByKey.get(u.unitKey) ?? u) : u,
            );

            return {
                ...baseInput,
                outposts: baseInput.outposts.map((o) => {
                    const next = nextOutposts.find((n) => n.mapId === o.mapId);
                    if (!next) return o;
                    return {
                        ...o,
                        currentKind: next.kind,
                        currentAssignedWorkers: next.assignedWorkers,
                        currentAssignedTraders: next.assignedTraders,
                        currentAssignedGuards: next.assignedGuards,
                        currentAssignedSurveyors: next.assignedSurveyors,
                        currentLinks: next.links,
                    };
                }),
                movableUnits: baseInput.movableUnits.map((u) => {
                    const next = nextMovables.find((n) => n.unitKey === u.unitKey);
                    return next ? { ...u, currentMapId: next.mapId } : u;
                }),
                baselineLayout: { outposts: nextOutposts, movableUnits: nextMovables },
            };
        };

        if (initialDiff.totalMoves >= 2) {
            const halfOutposts = Math.floor(initialDiff.outpostMoves.length / 2);
            const halfUnits = Math.floor(initialDiff.movableMoves.length / 2);
            const halfInput = applyPartial(input, initial.solution, halfOutposts, halfUnits);
            const halfSolved = royalArmoryPlacementSolver.solve(halfInput, { timeBudgetMs: 3_000 });
            const remaining = diffRoyalArmoryPlacements(halfInput, halfInput.baselineLayout, halfSolved.solution);
            expect(halfSolved.score).toBeGreaterThanOrEqual(initial.score * (1 - 1e-9));
            expect(remaining.totalMoves).toBeLessThanOrEqual(initialDiff.totalMoves - halfOutposts - halfUnits);
        }

        const fullInput = applyPartial(
            input,
            initial.solution,
            initialDiff.outpostMoves.length,
            initialDiff.movableMoves.length,
        );
        const fullSolved = royalArmoryPlacementSolver.solve(fullInput, { timeBudgetMs: 3_000 });
        expect(diffRoyalArmoryPlacements(fullInput, fullInput.baselineLayout, fullSolved.solution).totalMoves).toBe(0);
    });
});
