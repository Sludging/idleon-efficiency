import type { Player } from '../../../data/domain/player';
import { Skilling } from '../../../data/domain/skilling';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import type { Sneaking } from '../../../data/domain/world-6/sneaking';
import {
    buildSneakingCostContext,
    calculateExactSneakingUpgradeCost,
    computeSneakingEfficiencyResults,
} from '../../../data/domain/world-6/sneakingEfficiency';
import {
    SNEAKING_SETUP_SOLVER_ID,
    diffSneakingSetups,
    evaluateSneakingSetup,
    isSneakingSetupCompatibleWithInput,
    sneakingSetupSolver,
    type SneakingSetupLayout,
    type SneakingSetupObjective,
    type SneakingSetupSolverInput,
} from '../../../data/domain/world-6/sneakingSetupSolver';
import { buildSneakingSetupSolverInput } from '../../../data/domain/world-6/sneakingSetupSolverInput';
import { getCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

function expectRelativeClose(actual: number, expected: number, relTol: number = 1e-6): void {
    const scale = Math.max(1, Math.abs(expected));
    expect(Math.abs(actual - expected)).toBeLessThanOrEqual(scale * relTol);
}

describe('W6 Sneaking Optimizers (Setup Solver + Jade Upgrades Efficiency)', () => {
    let gameData: Map<string, unknown>;
    let sneaking: Sneaking;

    beforeAll(() => {
        gameData = loadGameDataFromSave('latest') as Map<string, unknown>;
        sneaking = gameData.get('sneaking') as Sneaking;
    });

    it('registers sneakingSetupSolver in the combinatorial registry', () => {
        expect(getCombinatorialSolver(SNEAKING_SETUP_SOLVER_ID)).toBe(sneakingSetupSolver);
    });

    describe('Part 4a — Ninja Twins Setup Solver', () => {
        it('matches live SneakingPlayer Stealth, Detection, Jade, and EXP with zero drift on latest.json', () => {
            const input = buildSneakingSetupSolverInput(gameData, 'max-jade');
            expect(input).not.toBeNull();
            if (!input) return;

            expect(isSneakingSetupCompatibleWithInput(input, input.baselineLayout)).toBe(true);
            const evaluated = evaluateSneakingSetup(input, input.baselineLayout);

            for (const twinEval of evaluated.perTwin) {
                const live = sneaking.players[twinEval.twinIndex];
                expect(live).toBeDefined();
                expectRelativeClose(twinEval.stealth, live.stealth, 1e-6);
                expectRelativeClose(twinEval.detectionChance, live.detectionChance, 1e-6);
                expectRelativeClose(twinEval.jadePerAction, live.jadePerAction, 1e-6);
                expectRelativeClose(twinEval.xpPerAction, live.xpPerAction, 1e-6);
            }

            // Gold passive charms must NEVER be included in the assignable charm pool.
            const goldPassiveIds = new Set([9, 10, 11, 12, 18, 20, 21, 22, 23, 24]);
            expect(
                input.itemPool.some((item) => item.category === 'charm' && goldPassiveIds.has(item.itemId)),
            ).toBe(false);
        });

        it('accurately models floor-wide Smoke Bomb / Lotus Flower auras and 1-Scroll-of-Power global cap', () => {
            const synthetic: SneakingSetupSolverInput = {
                objective: 'max-jade',
                floorMode: 'single-floor',
                targetFloorIndex: 1,
                goldScrollBonus: 0,
                goldQMarkBonus: 0,
                wayOfHasteBonus: 0,
                thickSkinBonus: 0,
                funeralFlowerBonus: 0,
                lootingAmbitionBonus: 0,
                alchemyItemFindActiveMultiplier: 1,
                floors: [
                    {
                        index: 1,
                        unlocked: true,
                        remainingDoorHp: 0,
                        maxDoorHp: 0,
                        detectionThreshold: 1000,
                        flowerStacks: 0,
                        baseJadePerAction: 100,
                        baseXpPerAction: 50,
                        hasTiedTwins: false,
                    },
                ],
                twins: [
                    {
                        index: 0,
                        name: 'Twin A',
                        sneakingLevel: 50,
                        tied: false,
                        currentFloor: 1,
                        currentWeaponId: null,
                        currentCharm1Id: null,
                        currentCharm2Id: null,
                        charm1SymbolLevel: 0,
                        charm2SymbolLevel: 0,
                        baseStealthWithoutCharmsOrFloor: 400,
                        baseJadeMultiWithoutCharms: 1,
                        baseXpMultiWithoutCharms: 1,
                        doorDamageMultiplier: 1,
                        untieMultiplier: 1,
                    },
                    {
                        index: 1,
                        name: 'Twin B',
                        sneakingLevel: 50,
                        tied: false,
                        currentFloor: 1,
                        currentWeaponId: null,
                        currentCharm1Id: null,
                        currentCharm2Id: null,
                        charm1SymbolLevel: 0,
                        charm2SymbolLevel: 0,
                        baseStealthWithoutCharmsOrFloor: 400,
                        baseJadeMultiWithoutCharms: 1,
                        baseXpMultiWithoutCharms: 1,
                        doorDamageMultiplier: 1,
                        untieMultiplier: 1,
                    },
                ],
                itemPool: [
                    {
                        instanceId: 'smoke-1',
                        category: 'charm',
                        internalId: 'NjTr8',
                        name: 'Smoke Bomb',
                        itemId: 8,
                        level: 10,
                        x1: 20,
                        x3: 0,
                        baseStat: 200,
                        currentTwinIndex: null,
                        currentSlot: 'inventory',
                    },
                    {
                        instanceId: 'scroll-1',
                        category: 'charm',
                        internalId: 'NjTr7',
                        name: 'Scroll of Power',
                        itemId: 7,
                        level: 10,
                        x1: 10,
                        x3: 0,
                        baseStat: 100,
                        currentTwinIndex: null,
                        currentSlot: 'inventory',
                    },
                    {
                        instanceId: 'scroll-2',
                        category: 'charm',
                        internalId: 'NjTr7',
                        name: 'Scroll of Power',
                        itemId: 7,
                        level: 10,
                        x1: 10,
                        x3: 0,
                        baseStat: 100,
                        currentTwinIndex: null,
                        currentSlot: 'inventory',
                    },
                ],
                baselineLayout: {
                    assignments: [
                        { twinIndex: 0, floor: 1, weaponId: null, charm1Id: null, charm2Id: null },
                        { twinIndex: 1, floor: 1, weaponId: null, charm1Id: null, charm2Id: null },
                    ],
                },
            };

            // Equipping 2 Scrolls of Power globally must be rejected as incompatible.
            const invalidTwoScrolls: SneakingSetupLayout = {
                assignments: [
                    { twinIndex: 0, floor: 1, weaponId: null, charm1Id: 'scroll-1', charm2Id: null },
                    { twinIndex: 1, floor: 1, weaponId: null, charm1Id: 'scroll-2', charm2Id: null },
                ],
            };
            expect(isSneakingSetupCompatibleWithInput(synthetic, invalidTwoScrolls)).toBe(false);

            // Smoke Bomb on Twin A buffs Twin B on the same floor: Twin B gets 3x floor aura * 2x Scroll = 2400 stealth,
            // dropping detection chance from 1 - 1.1*400/1400 (~68.6%) down to 1 - 1.1*2400/3400 (~22.35%).
            const withSmoke: SneakingSetupLayout = {
                assignments: [
                    { twinIndex: 0, floor: 1, weaponId: null, charm1Id: 'smoke-1', charm2Id: null },
                    { twinIndex: 1, floor: 1, weaponId: null, charm1Id: 'scroll-1', charm2Id: null },
                ],
            };
            const evalSmoke = evaluateSneakingSetup(synthetic, withSmoke);
            expectRelativeClose(evalSmoke.perTwin[0].stealth, 400, 1e-9);
            expectRelativeClose(evalSmoke.perTwin[1].stealth, 2400, 1e-9);
            expectRelativeClose(evalSmoke.perTwin[1].detectionChance, 1 - (1.1 * 2400) / (2400 + 1000), 1e-9);

            const solved = sneakingSetupSolver.solve(synthetic, { timeBudgetMs: 1_500 });
            expect(solved.cancelled).toBe(false);
            expect(isSneakingSetupCompatibleWithInput(synthetic, solved.solution)).toBe(true);
            expect(solved.score).toBeGreaterThan(solved.baselineScore);
        });

        it('optimizes all objectives and is idempotent under partial and full move application', () => {
            const objectives: readonly SneakingSetupObjective[] = ['max-jade', 'max-exp', 'door-break', 'item-find'];
            for (const objective of objectives) {
                const input = buildSneakingSetupSolverInput(gameData, objective);
                expect(input).not.toBeNull();
                if (!input) continue;

                const solved = sneakingSetupSolver.solve(input, { timeBudgetMs: 2_500 });
                expect(solved.cancelled).toBe(false);
                expect(isSneakingSetupCompatibleWithInput(input, solved.solution)).toBe(true);
                expect(solved.score).toBeGreaterThanOrEqual(solved.baselineScore * (1 - 1e-9));
            }

            const input = buildSneakingSetupSolverInput(gameData, 'max-jade')!;
            const initial = sneakingSetupSolver.solve(input, { timeBudgetMs: 2_500 });
            const initialMoves = diffSneakingSetups(input, input.baselineLayout, initial.solution);

            const applySubset = (
                baseInput: SneakingSetupSolverInput,
                target: SneakingSetupLayout,
                count: number,
            ): SneakingSetupSolverInput => {
                const recByTwin = new Map(target.assignments.map((a) => [a.twinIndex, a]));
                const moveTwins = new Set(
                    diffSneakingSetups(baseInput, baseInput.baselineLayout, target)
                        .slice(0, count)
                        .map((m) => m.twinIndex),
                );
                const nextAssignments = baseInput.baselineLayout.assignments.map((a) =>
                    moveTwins.has(a.twinIndex) ? (recByTwin.get(a.twinIndex) ?? a) : a,
                );
                const claimedByMoved = new Set<string>();
                for (const a of nextAssignments) {
                    if (!moveTwins.has(a.twinIndex)) continue;
                    if (a.weaponId) claimedByMoved.add(a.weaponId);
                    if (a.charm1Id) claimedByMoved.add(a.charm1Id);
                    if (a.charm2Id) claimedByMoved.add(a.charm2Id);
                }
                const sanitized = nextAssignments.map((a) => {
                    if (moveTwins.has(a.twinIndex)) return a;
                    return {
                        ...a,
                        weaponId: a.weaponId && claimedByMoved.has(a.weaponId) ? null : a.weaponId,
                        charm1Id: a.charm1Id && claimedByMoved.has(a.charm1Id) ? null : a.charm1Id,
                        charm2Id: a.charm2Id && claimedByMoved.has(a.charm2Id) ? null : a.charm2Id,
                    };
                });
                const byTwin = new Map(sanitized.map((a) => [a.twinIndex, a]));
                return {
                    ...baseInput,
                    twins: baseInput.twins.map((t) => {
                        const a = byTwin.get(t.index)!;
                        return {
                            ...t,
                            currentFloor: a.floor,
                            currentWeaponId: a.weaponId,
                            currentCharm1Id: a.charm1Id,
                            currentCharm2Id: a.charm2Id,
                        };
                    }),
                    baselineLayout: { assignments: sanitized },
                };
            };

            if (initialMoves.length >= 2) {
                const half = Math.floor(initialMoves.length / 2);
                const halfInput = applySubset(input, initial.solution, half);
                const halfSolved = sneakingSetupSolver.solve(halfInput, { timeBudgetMs: 2_500 });
                expect(halfSolved.score).toBeGreaterThanOrEqual(initial.score * (1 - 1e-6));
            }

            const fullInput = applySubset(input, initial.solution, initialMoves.length);
            const fullSolved = sneakingSetupSolver.solve(fullInput, { timeBudgetMs: 2_500 });
            expect(diffSneakingSetups(fullInput, fullInput.baselineLayout, fullSolved.solution)).toHaveLength(0);
        });
    });

    describe('Part 4b — Sneaking Jade Upgrades EfficiencyEngine', () => {
        it('computes exact 1.25 upgrade costs and produces valid multi-goal upgrade sequences with initialValue and live Jade/hr', () => {
            const costContext = buildSneakingCostContext(gameData);
            const getBonus = (idx: number): number =>
                sneaking.sneakingUpgrades.find((u) => u.index === idx)?.getBonus() ?? 0;

            for (const upg of sneaking.sneakingUpgrades) {
                const exactCost = calculateExactSneakingUpgradeCost(
                    upg.index,
                    upg.level,
                    upg.data.costBase,
                    upg.data.costExponent,
                    getBonus,
                    costContext,
                );
                expect(Number.isFinite(exactCost)).toBe(true);
                expect(exactCost).toBeGreaterThan(0);
            }

            const fullBundle = computeSneakingEfficiencyResults(gameData, 25);
            const affordableBundle = computeSneakingEfficiencyResults(gameData, 25, { onlyAffordable: true });
            expect(fullBundle).not.toBeNull();
            expect(affordableBundle).not.toBeNull();
            if (!fullBundle || !affordableBundle) return;

            expect(fullBundle.currentMetrics.totalJadePerHour).toBeGreaterThan(0);
            expect(fullBundle.results.size).toBe(5);
            expect(affordableBundle.results.size).toBe(5);

            for (const [name, full] of fullBundle.results.entries()) {
                const affordable = affordableBundle.results.get(name);
                expect(affordable).toBeDefined();
                expect(full.initialValue).toBeGreaterThanOrEqual(0);
                expect(affordable!.resourceCosts[0] ?? 0).toBeLessThanOrEqual(sneaking.jade * (1 + 1e-9));
            }
            // Door Damage / hr always produces a positive projected rate and ranks upgrades cleanly.
            expect(fullBundle.currentMetrics.projectedDoorDamagePerHour).toBeGreaterThan(0);
            expect(fullBundle.results.get('Door Damage / hr')!.pathUpgrades.length).toBeGreaterThan(0);

            // Sneaking skill XP curve matches live saved ExpReq0_0[17] with zero drift.
            const players = (gameData.get('players') as Player[] | undefined) ?? [];
            for (const p of players) {
                const skill = p.skills.get(SkillsIndex.Sneaking);
                if (skill && skill.level > 0 && skill.xpReq > 0) {
                    expectRelativeClose(Skilling.getXPReq(SkillsIndex.Sneaking, skill.level), skill.xpReq, 1e-9);
                }
            }
        });
    });
});
