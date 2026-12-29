import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import type { Player } from '../../../data/domain/player';
import {
    getBoatArtifactFindMultiplier,
    getIslandChestArtifactChance,
    selectBestArtifactFindPlayer,
} from '../../../data/domain/world-5/sailing/artifactChance';
import type { Sailing } from '../../../data/domain/world-5/sailing/sailing';
import {
    SAILING_SOLVER_ID,
    calculateBoatBaseLoot,
    calculateBoatBaseSpeed,
    calculateBoatUpgradeCost,
    diffSailingAssignments,
    evaluateSailingMetrics,
    getNextBoatBreakpointLevel,
    isSailingLayoutCompatibleWithInput,
    sailingAssignmentSolver,
    summarizeBoatUpgradePlan,
    type SailingAssignmentLayout,
    type SailingSolverInput,
} from '../../../data/domain/world-5/sailing/sailingSolver';
import { buildSailingSolverInput } from '../../../data/domain/world-5/sailing/sailingSolverInput';

function permute<T>(items: readonly T[]): T[][] {
    if (items.length <= 1) {
        return [items.slice()];
    }
    const result: T[][] = [];
    for (let i = 0; i < items.length; i++) {
        const rest = items.slice(0, i).concat(items.slice(i + 1));
        for (const sub of permute(rest)) {
            result.push([items[i], ...sub]);
        }
    }
    return result;
}

describe('Sailing combinatorial solver', () => {
    let gameData: Map<string, any>;
    let sailing: Sailing;
    let bestPlayer: Player | undefined;

    beforeAll(() => {
        gameData = loadGameDataFromSave('latest');
        sailing = gameData.get('sailing') as Sailing;
        bestPlayer = selectBestArtifactFindPlayer((gameData.get('players') as Player[]) ?? []);
    });

    it('matches live Sailing domain calculations with zero drift on latest.json', () => {
        const input = buildSailingSolverInput(gameData, bestPlayer, {
            objective: 'artifact-find',
            targetMode: 'keep-current',
            targetIslandIndex: null,
            starSignEquipped: true,
            silkRodeEquipped: false,
        });

        const evaluated = evaluateSailingMetrics(input, input.baselineLayout);
        const discoveryInput = buildSailingSolverInput(gameData, bestPlayer, {
            objective: 'island-discovery',
            targetMode: 'auto',
            targetIslandIndex: null,
            starSignEquipped: true,
            silkRodeEquipped: false,
        });
        const discoveryEvaluated = evaluateSailingMetrics(discoveryInput, discoveryInput.baselineLayout);
        expect(evaluated.perBoat).toHaveLength(sailing.boats.length);

        for (const boat of sailing.boats) {
            const row = evaluated.perBoat.find(entry => entry.boatIndex === boat.index);
            const discoveryRow = discoveryEvaluated.perBoat.find(entry => entry.boatIndex === boat.index);
            if (!row || !discoveryRow) {
                throw new Error(`Missing solver evaluation row for boat ${boat.index}`);
            }

            const liveRawSpeed = boat.getSpeedValue({
                starSignEquipped: true,
                silkRodeEquipped: false,
                includeCaptain: true,
                islandBound: false,
            });
            const liveClampedSpeed = boat.getSpeedValue({
                starSignEquipped: true,
                silkRodeEquipped: false,
                includeCaptain: true,
                islandBound: true,
            });
            const liveLoot = boat.getLootValue({ includeCaptain: true });
            const liveCloudRate = liveRawSpeed * boat.getCloudDiscoverBonus();
            const liveArtiMult = bestPlayer
                ? getBoatArtifactFindMultiplier(gameData, boat.index, bestPlayer)
                : 1;
            const liveExpectedLootPerChest = liveLoot * sailing.getExpectedChestLootMultiplier(
                boat.captain?.getTraitBonus(4) ?? 0,
            );

            const expectRelativeMatch = (actual: number, expected: number) => {
                const denom = Math.max(1, Math.abs(expected));
                expect(Math.abs(actual - expected) / denom).toBeLessThan(1e-12);
            };

            expectRelativeMatch(row.rawSpeed, liveRawSpeed);
            expectRelativeMatch(row.clampedSpeed, liveClampedSpeed);
            expectRelativeMatch(row.boatLootValue, liveLoot);
            expectRelativeMatch(discoveryRow.cloudDiscoverPerHour, liveCloudRate);
            expectRelativeMatch(row.boatArtifactMultiplier, liveArtiMult);
            expectRelativeMatch(row.expectedLootPerChest, liveExpectedLootPerChest);

            if (boat.assignIsland) {
                const probs = sailing.getChestTierProbabilities(boat.captain?.getTraitBonus(4) ?? 0);
                const artiMults = [1, 1.4, 1.4 ** 2, 1.4 ** 3, 1.4 ** 4, 30];
                let expectedArtiPerChest = 0;
                for (let tier = 0; tier <= 5; tier++) {
                    expectedArtiPerChest += probs[tier] * getIslandChestArtifactChance(
                        sailing,
                        boat.assignIsland.index,
                        liveArtiMult * artiMults[tier],
                    );
                }
                expect(row.expectedArtifactChancePerChest).toBeCloseTo(expectedArtiPerChest, 10);
            }
        }
    });

    it('finds non-decreasing valid assignments across all 4 objectives on latest.json', () => {
        const cases: Array<{
            objective: SailingSolverInput['objective'];
            targetMode: SailingSolverInput['targetMode'];
            targetIslandIndex: number | null;
            boatUpgradeTarget?: SailingSolverInput['boatUpgradeTarget'];
        }> = [
            { objective: 'island-discovery', targetMode: 'auto', targetIslandIndex: null },
            { objective: 'artifact-find', targetMode: 'auto', targetIslandIndex: null },
            { objective: 'artifact-find', targetMode: 'keep-current', targetIslandIndex: null },
            { objective: 'boat-upgrades', targetMode: 'auto', targetIslandIndex: null, boatUpgradeTarget: 'value-breakpoints' },
            { objective: 'boat-upgrades', targetMode: 'auto', targetIslandIndex: null, boatUpgradeTarget: 'most-levels' },
            { objective: 'boat-upgrades', targetMode: 'auto', targetIslandIndex: null, boatUpgradeTarget: 'reach-400' },
            { objective: 'target-treasure', targetMode: 'single-island', targetIslandIndex: 14 },
        ];

        for (const testCase of cases) {
            const input = buildSailingSolverInput(gameData, bestPlayer, {
                ...testCase,
                starSignEquipped: true,
                silkRodeEquipped: false,
            });

            const result = sailingAssignmentSolver.solve(input);
            expect(result.cancelled).toBe(false);
            expect(result.converged).toBe(true);
            expect(result.score).toBeGreaterThanOrEqual(result.baselineScore - 1e-12);
            expect(sailingAssignmentSolver.evaluate(input, result.solution)).toBeCloseTo(result.score, 10);

            // Verify 1-to-1 captain assignment uniqueness.
            const usedCaptains = new Set<number>();
            for (const entry of result.solution.assignments) {
                if (entry.captainIndex !== null) {
                    expect(usedCaptains.has(entry.captainIndex)).toBe(false);
                    usedCaptains.add(entry.captainIndex);
                }
            }

            if (testCase.objective === 'boat-upgrades') {
                const summary = summarizeBoatUpgradePlan(input, result.solution);
                expect(summary.affordableLevelsNow).toBeGreaterThanOrEqual(0);
                expect(Array.isArray(summary.farmedUpgrades24h)).toBe(true);
            }
        }
    });

    it('matches brute-force optimum on small synthetic fleets including B < C, B === C, and B > C', () => {
        const makeSyntheticInput = (boatCount: number, captainCount: number): SailingSolverInput => {
            const boats = Array.from({ length: boatCount }, (_, idx) => ({
                index: idx,
                baseSpeedWithoutCaptain: 100 * (idx + 1),
                baseLootWithoutCaptain: 50 * (boatCount - idx + 1),
                daveyJonesResearchBonus: idx === 0 ? 3 : 1,
                lootUpgrades: 100,
                speedUpgrades: 100,
                lootUpgradeTreasureType: 0,
                speedUpgradeTreasureType: 1,
                currentCaptainIndex: idx < captainCount ? idx : null,
                currentIslandIndex: 0,
            }));

            const captains = Array.from({ length: captainCount }, (_, idx) => ({
                index: idx,
                label: String.fromCharCode(65 + idx),
                level: 10,
                tier: 3,
                speedBonus: idx % 2 === 0 ? 150 : 10,
                lootBonus: idx % 2 === 1 ? 200 : 20,
                cloudBonus: 40 * idx,
                artifactBonus: idx === 1 ? 180 : 30 * idx,
                rareChestBonus: idx === 2 ? 120 : 10,
            }));

            const islands = [
                {
                    index: 0,
                    name: 'Near Isle',
                    distance: 200,
                    discovered: true,
                    discoverProgress: -1,
                    unlockQty: 10,
                    eligibleArtifactDenominators: [5000],
                },
                {
                    index: 1,
                    name: 'Far Isle',
                    distance: 1500,
                    discovered: true,
                    discoverProgress: -1,
                    unlockQty: 100,
                    eligibleArtifactDenominators: [2500],
                },
            ];

            return {
                objective: 'artifact-find',
                targetMode: 'auto',
                targetIslandIndex: null,
                boatUpgradeTarget: 'most-levels',
                minTravelTimeMinutes: 120,
                arrowheadTierBonus: 50,
                extraChestStacks: 1,
                sailingLevel: 50,
                sharedArtifactAdditive: 100,
                sharedArtifactMultiplier: 10,
                treasureBalances: Array(31).fill(0),
                boats,
                captains,
                islands,
                baselineLayout: {
                    assignments: boats.map(b => ({
                        boatIndex: b.index,
                        captainIndex: b.currentCaptainIndex,
                        islandIndex: b.currentIslandIndex,
                    })),
                },
            };
        };

        for (const [bCount, cCount] of [[3, 4], [4, 4], [4, 3]]) {
            const input = makeSyntheticInput(bCount, cCount);
            const result = sailingAssignmentSolver.solve(input);

            // Brute-force all valid 1-to-1 captain assignments and island choices.
            const captainPool: (number | null)[] = Array.from({ length: cCount }, (_, i) => i);
            while (captainPool.length < bCount) {
                captainPool.push(null);
            }

            let bestBruteScore = -1;
            const islandChoices = [0, 1];
            const totalIslandCombos = Math.pow(islandChoices.length, bCount);

            for (const perm of permute(captainPool)) {
                const chosenCaptains = perm.slice(0, bCount);
                for (let mask = 0; mask < totalIslandCombos; mask++) {
                    const layout: SailingAssignmentLayout = {
                        assignments: input.boats.map((boat, bIdx) => ({
                            boatIndex: boat.index,
                            captainIndex: chosenCaptains[bIdx],
                            islandIndex: (mask >> bIdx) & 1,
                        })),
                    };
                    const score = sailingAssignmentSolver.evaluate(input, layout);
                    if (score > bestBruteScore) {
                        bestBruteScore = score;
                    }
                }
            }

            expect(result.score).toBeCloseTo(bestBruteScore, 10);
        }
    });

    it('preserves baseline when already optimal and honors pre-aborted AbortSignal', () => {
        const input = buildSailingSolverInput(gameData, bestPlayer, {
            objective: 'target-treasure',
            targetMode: 'single-island',
            targetIslandIndex: 0,
            starSignEquipped: true,
            silkRodeEquipped: false,
        });

        const first = sailingAssignmentSolver.solve(input);
        const alreadyOptimalInput: SailingSolverInput = {
            ...input,
            boats: input.boats.map(boat => {
                const assigned = first.solution.assignments.find(a => a.boatIndex === boat.index)!;
                return {
                    ...boat,
                    currentCaptainIndex: assigned.captainIndex,
                    currentIslandIndex: assigned.islandIndex,
                };
            }),
            baselineLayout: first.solution,
        };

        const second = sailingAssignmentSolver.solve(alreadyOptimalInput);
        expect(diffSailingAssignments(alreadyOptimalInput.baselineLayout, second.solution)).toHaveLength(0);

        const controller = new AbortController();
        controller.abort();
        const aborted = sailingAssignmentSolver.solve(input, { signal: controller.signal });
        expect(aborted.cancelled).toBe(true);
        expect(SAILING_SOLVER_ID).toBe('sailing-assignment');
    });

    it('scopes single-island treasure and hidden-island discovery metrics strictly to the target', () => {
        // Single-island target-treasure on an island nobody currently farms (e.g. Sahara / index 1):
        const saharaInput = buildSailingSolverInput(gameData, bestPlayer, {
            objective: 'target-treasure',
            targetMode: 'single-island',
            targetIslandIndex: 1,
            starSignEquipped: true,
            silkRodeEquipped: false,
        });
        const saharaResult = sailingAssignmentSolver.solve(saharaInput);
        expect(saharaResult.score).toBeGreaterThanOrEqual(saharaResult.baselineScore);
        expect(saharaResult.score).toBeGreaterThan(0);

        // Hidden-island discovery: boats on discovered islands must contribute 0 cloud discovery.
        const hiddenDiscoveryInput: SailingSolverInput = {
            objective: 'island-discovery',
            targetMode: 'single-island',
            targetIslandIndex: 1,
            boatUpgradeTarget: 'most-levels',
            minTravelTimeMinutes: 120,
            arrowheadTierBonus: 0,
            extraChestStacks: 0,
            sailingLevel: 20,
            sharedArtifactAdditive: 0,
            sharedArtifactMultiplier: 1,
            treasureBalances: Array(31).fill(0),
            boats: [
                {
                    index: 0,
                    baseSpeedWithoutCaptain: 100,
                    baseLootWithoutCaptain: 50,
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 10,
                    speedUpgrades: 10,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 1,
                    currentCaptainIndex: 0,
                    currentIslandIndex: 0,
                },
            ],
            captains: [
                {
                    index: 0,
                    label: 'A',
                    level: 5,
                    tier: 1,
                    speedBonus: 20,
                    lootBonus: 0,
                    cloudBonus: 50,
                    artifactBonus: 0,
                    rareChestBonus: 0,
                },
            ],
            islands: [
                {
                    index: 0,
                    name: 'Discovered Isle',
                    distance: 100,
                    discovered: true,
                    discoverProgress: -1,
                    unlockQty: 10,
                    eligibleArtifactDenominators: [],
                },
                {
                    index: 1,
                    name: 'Hidden Isle',
                    distance: 500,
                    discovered: false,
                    discoverProgress: 10,
                    unlockQty: 1000,
                    eligibleArtifactDenominators: [],
                },
            ],
            baselineLayout: {
                assignments: [{ boatIndex: 0, captainIndex: 0, islandIndex: 0 }],
            },
        };

        const baselineDiscovery = evaluateSailingMetrics(hiddenDiscoveryInput, hiddenDiscoveryInput.baselineLayout);
        expect(baselineDiscovery.cloudDiscoverPerHour).toBe(0);
        expect(baselineDiscovery.discreteUnlockHours).toBeNull();

        const solvedDiscovery = sailingAssignmentSolver.solve(hiddenDiscoveryInput);
        expect(solvedDiscovery.solution.assignments[0].islandIndex).toBe(1);
        const solvedEval = evaluateSailingMetrics(hiddenDiscoveryInput, solvedDiscovery.solution);
        // Remaining = 990, trip distance = 500, speed = 120 -> tripHours = 500/120, creditPerTrip = 1.5 * 500 = 750 -> 2 trips.
        const expectedUnlockHours = 2 * (500 / 120);
        expect(solvedEval.discreteUnlockHours).toBeCloseTo(expectedUnlockHours, 10);
        expect(solvedEval.perBoat[0].tripsBeforeUnlock).toBe(2);
        expect(solvedEval.activeDiscoveryBoats).toBe(1);
    });

    it('excludes slow boats that cannot finish a trip before hidden-island unlock and keeps them on their current island', () => {
        const pruneInput: SailingSolverInput = {
            objective: 'island-discovery',
            targetMode: 'single-island',
            targetIslandIndex: 1,
            boatUpgradeTarget: 'value-breakpoints',
            minTravelTimeMinutes: 120,
            arrowheadTierBonus: 0,
            extraChestStacks: 0,
            sailingLevel: 20,
            sharedArtifactAdditive: 0,
            sharedArtifactMultiplier: 1,
            treasureBalances: Array(31).fill(0),
            boats: [
                {
                    // Fast boat: trip = 1000 / 500 = 2h, credit = 1000/trip -> 2 trips = 4h unlocks remaining 1800.
                    index: 0,
                    baseSpeedWithoutCaptain: 500,
                    baseLootWithoutCaptain: 100,
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 20,
                    speedUpgrades: 50,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 1,
                    currentCaptainIndex: 0,
                    currentIslandIndex: 0,
                },
                {
                    // Slow boat: trip = 1000 / 50 = 20h >> 4h -> 0 trips before unlock; must stay on Isle 0.
                    index: 1,
                    baseSpeedWithoutCaptain: 50,
                    baseLootWithoutCaptain: 100,
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 20,
                    speedUpgrades: 5,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 1,
                    currentCaptainIndex: 1,
                    currentIslandIndex: 0,
                },
            ],
            captains: [
                { index: 0, label: 'A', level: 5, tier: 1, speedBonus: 0, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
                { index: 1, label: 'B', level: 5, tier: 1, speedBonus: 0, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
            ],
            islands: [
                { index: 0, name: 'Home Isle', distance: 100, discovered: true, discoverProgress: -1, unlockQty: 10, eligibleArtifactDenominators: [] },
                { index: 1, name: 'Cloudy Quay', distance: 1000, discovered: false, discoverProgress: 200, unlockQty: 2000, eligibleArtifactDenominators: [] },
            ],
            baselineLayout: {
                assignments: [
                    { boatIndex: 0, captainIndex: 0, islandIndex: 0 },
                    { boatIndex: 1, captainIndex: 1, islandIndex: 0 },
                ],
            },
        };

        const solved = sailingAssignmentSolver.solve(pruneInput);
        const solvedEval = evaluateSailingMetrics(pruneInput, solved.solution);
        expect(solved.solution.assignments[0].islandIndex).toBe(1);
        expect(solved.solution.assignments[1].islandIndex).toBe(0);
        expect(solvedEval.activeDiscoveryBoats).toBe(1);
        expect(solvedEval.discreteUnlockHours).toBeCloseTo(4, 10);
        expect(solvedEval.perBoat[0].tripsBeforeUnlock).toBe(2);
        expect(solvedEval.perBoat[1].tripsBeforeUnlock).toBe(0);

        // Even when the slow boat starts ON the hidden island, the solver moves it back to a discovered island.
        const slowStartsOnHidden: SailingSolverInput = {
            ...pruneInput,
            boats: pruneInput.boats.map(b => ({ ...b, currentIslandIndex: 1 })),
            baselineLayout: {
                assignments: [
                    { boatIndex: 0, captainIndex: 0, islandIndex: 1 },
                    { boatIndex: 1, captainIndex: 1, islandIndex: 1 },
                ],
            },
        };
        const movedOff = sailingAssignmentSolver.solve(slowStartsOnHidden);
        expect(movedOff.solution.assignments[0].islandIndex).toBe(1);
        expect(movedOff.solution.assignments[1].islandIndex).toBe(0);
    });

    it('converges cleanly in boat-upgrades without oscillation and prioritizes push-600 across distinct treasures', () => {
        const input: SailingSolverInput = {
            objective: 'boat-upgrades',
            targetMode: 'auto',
            targetIslandIndex: null,
            boatUpgradeTarget: 'push-600',
            minTravelTimeMinutes: 120,
            arrowheadTierBonus: 0,
            extraChestStacks: 0,
            sailingLevel: 50,
            sharedArtifactAdditive: 0,
            sharedArtifactMultiplier: 1,
            treasureBalances: Array(31).fill(0),
            boats: [
                {
                    index: 0,
                    baseSpeedWithoutCaptain: 500,
                    baseLootWithoutCaptain: 1000,
                    daveyJonesResearchBonus: 1,
                    // Total lv 50 (low priority under push-600), needs T1 (island 0 common)
                    lootUpgrades: 25,
                    speedUpgrades: 25,
                    lootUpgradeTreasureType: 1,
                    speedUpgradeTreasureType: 1,
                    currentCaptainIndex: 0,
                    currentIslandIndex: 0,
                },
                {
                    index: 1,
                    baseSpeedWithoutCaptain: 500,
                    baseLootWithoutCaptain: 1000,
                    daveyJonesResearchBonus: 1,
                    // Total lv 620 (2x priority under push-600), needs T3 (island 1 common)
                    lootUpgrades: 310,
                    speedUpgrades: 310,
                    lootUpgradeTreasureType: 3,
                    speedUpgradeTreasureType: 3,
                    currentCaptainIndex: 1,
                    currentIslandIndex: 0,
                },
            ],
            captains: [
                { index: 0, label: 'A', level: 10, tier: 2, speedBonus: 0, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
                { index: 1, label: 'B', level: 10, tier: 2, speedBonus: 0, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
            ],
            islands: [
                { index: 0, name: 'Isle 0', distance: 1000, discovered: true, discoverProgress: -1, unlockQty: 1, eligibleArtifactDenominators: [] },
                { index: 1, name: 'Isle 1', distance: 1000, discovered: true, discoverProgress: -1, unlockQty: 1, eligibleArtifactDenominators: [] },
            ],
            baselineLayout: {
                assignments: [
                    { boatIndex: 0, captainIndex: 0, islandIndex: 0 },
                    { boatIndex: 1, captainIndex: 1, islandIndex: 0 },
                ],
            },
        };

        const mostLevelsResult = sailingAssignmentSolver.solve({
            ...input,
            boatUpgradeTarget: 'most-levels',
        });
        expect(mostLevelsResult.converged).toBe(true);
        // Without oscillation, a 2-boat/2-island solve finishes well under 100 iterations.
        expect(mostLevelsResult.iterations).toBeLessThan(100);

        // Under push-600 with equal upgrade costs, farming the Lv 620 boat's island (Isle 1) must outrank Isle 0.
        const equalCostPush600: SailingSolverInput = {
            ...input,
            boats: [
                { ...input.boats[0], lootUpgrades: 20, speedUpgrades: 20, lootUpgradeTreasureType: 1, speedUpgradeTreasureType: 1 },
                { ...input.boats[1], lootUpgrades: 20, speedUpgrades: 580, lootUpgradeTreasureType: 3, speedUpgradeTreasureType: 5 },
            ],
            islands: [
                { index: 0, name: 'Isle 0', distance: 1000, discovered: true, discoverProgress: -1, unlockQty: 1, eligibleArtifactDenominators: [] },
                { index: 1, name: 'Isle 1', distance: 1000, discovered: true, discoverProgress: -1, unlockQty: 1, eligibleArtifactDenominators: [] },
            ],
        };
        const push600Result = sailingAssignmentSolver.solve(equalCostPush600);
        expect(push600Result.converged).toBe(true);
        expect(push600Result.iterations).toBeLessThan(100);
        expect(push600Result.solution.assignments.some(a => a.islandIndex === 1)).toBe(true);
    });

    it('prioritizes 8-level Loot and 7-level Speed breakpoints by stat value per treasure spent', () => {
        expect(getNextBoatBreakpointLevel('loot', 24)).toBe(32);
        expect(getNextBoatBreakpointLevel('loot', 31)).toBe(32);
        expect(getNextBoatBreakpointLevel('speed', 20)).toBe(21);
        expect(getNextBoatBreakpointLevel('speed', 21)).toBe(28);
        expect(calculateBoatBaseLoot(32)).toBeGreaterThan(calculateBoatBaseLoot(31) * 1.5);
        expect(calculateBoatBaseSpeed(21)).toBeGreaterThan(calculateBoatBaseSpeed(20) * 1.5);

        // Two boats sharing Gold Bars (T0):
        // Boat 0 is at Loot Lv 24 (8 levels away from Lv 32 breakpoint, cheaper single level).
        // Boat 1 is at Loot Lv 31 (1 level away from Lv 32 breakpoint, massive +68% loot jump).
        // Give enough Gold Bars to afford Boat 1's Lv 31->32 breakpoint (or several cheap Lv 24 levels on Boat 0).
        const costBoat1Bp = calculateBoatUpgradeCost(0, 31);
        const sharedPoolInput: SailingSolverInput = {
            objective: 'boat-upgrades',
            targetMode: 'auto',
            targetIslandIndex: null,
            boatUpgradeTarget: 'value-breakpoints',
            minTravelTimeMinutes: 120,
            arrowheadTierBonus: 0,
            extraChestStacks: 0,
            sailingLevel: 50,
            sharedArtifactAdditive: 0,
            sharedArtifactMultiplier: 1,
            treasureBalances: [costBoat1Bp, ...Array(30).fill(0)],
            boats: [
                {
                    index: 0,
                    baseSpeedWithoutCaptain: 10000,
                    baseLootWithoutCaptain: calculateBoatBaseLoot(24),
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 24,
                    speedUpgrades: 50,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 2,
                    currentCaptainIndex: 0,
                    currentIslandIndex: 0,
                },
                {
                    index: 1,
                    baseSpeedWithoutCaptain: 10000,
                    baseLootWithoutCaptain: calculateBoatBaseLoot(31),
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 31,
                    speedUpgrades: 50,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 4,
                    currentCaptainIndex: 1,
                    currentIslandIndex: 0,
                },
            ],
            captains: [
                { index: 0, label: 'A', level: 10, tier: 2, speedBonus: 0, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
                { index: 1, label: 'B', level: 10, tier: 2, speedBonus: 0, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
            ],
            islands: [
                { index: 0, name: 'Isle 0', distance: 1000, discovered: true, discoverProgress: -1, unlockQty: 1, eligibleArtifactDenominators: [] },
            ],
            baselineLayout: {
                assignments: [
                    { boatIndex: 0, captainIndex: 0, islandIndex: 0 },
                    { boatIndex: 1, captainIndex: 1, islandIndex: 0 },
                ],
            },
        };

        // Under raw most-levels, Boat 0 (cheaper Lv 24) gets upgraded instead of Boat 1 (Lv 31).
        const rawPlan = summarizeBoatUpgradePlan(
            { ...sharedPoolInput, boatUpgradeTarget: 'most-levels' },
            sharedPoolInput.baselineLayout,
        );
        expect(rawPlan.affordableUpgrades.some(u => u.boatIndex === 0 && u.upgradeType === 'loot')).toBe(true);

        // Under value-breakpoints, Boat 1's Lv 31 -> 32 breakpoint wins first despite higher single-level cost!
        const bpPlan = summarizeBoatUpgradePlan(sharedPoolInput, sharedPoolInput.baselineLayout);
        expect(bpPlan.affordableUpgrades).toHaveLength(1);
        expect(bpPlan.affordableUpgrades[0].boatIndex).toBe(1);
        expect(bpPlan.affordableUpgrades[0].upgradeType).toBe('loot');
        expect(bpPlan.affordableUpgrades[0].fromLevel).toBe(31);
        expect(bpPlan.affordableUpgrades[0].toLevel).toBe(32);
        expect(bpPlan.affordableUpgrades[0].breakpointsHit).toBe(1);

        // Also verify min-time speed cap deprioritization:
        // Boat 0 Speed (T0, Lv 20 -> 21) vs Boat 0 Loot (T0, Lv 23 -> 24):
        // When Boat 0 ALREADY min-times Isle 0 (speed 10000 >> 1000/2h = 500), Loot breakpoint wins over Speed breakpoint.
        const costSpeed20 = calculateBoatUpgradeCost(0, 20);
        const costLoot23 = calculateBoatUpgradeCost(0, 23);
        const capBudget = Math.max(costSpeed20, costLoot23);
        const speedCappedInput: SailingSolverInput = {
            ...sharedPoolInput,
            treasureBalances: [capBudget, ...Array(30).fill(0)],
            boats: [
                {
                    index: 0,
                    baseSpeedWithoutCaptain: 10000,
                    baseLootWithoutCaptain: calculateBoatBaseLoot(23),
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 23,
                    speedUpgrades: 20,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 0,
                    currentCaptainIndex: 0,
                    currentIslandIndex: 0,
                },
            ],
            captains: [sharedPoolInput.captains[0]],
            baselineLayout: {
                assignments: [{ boatIndex: 0, captainIndex: 0, islandIndex: 0 }],
            },
        };
        const cappedPlan = summarizeBoatUpgradePlan(speedCappedInput, speedCappedInput.baselineLayout);
        expect(cappedPlan.affordableUpgrades[0].upgradeType).toBe('loot');
        expect(cappedPlan.affordableUpgrades[0].toLevel).toBe(24);

        // Zero-income (all docked) fleet must score 0 even with leftover post-wallet treasure balances.
        const latestBpInput = buildSailingSolverInput(gameData, bestPlayer, {
            objective: 'boat-upgrades',
            targetMode: 'auto',
            targetIslandIndex: null,
            boatUpgradeTarget: 'value-breakpoints',
            starSignEquipped: true,
            silkRodeEquipped: false,
        });
        const allDockedLayout: SailingAssignmentLayout = {
            assignments: latestBpInput.boats.map(b => ({
                boatIndex: b.index,
                captainIndex: b.currentCaptainIndex,
                islandIndex: null,
            })),
        };
        expect(evaluateSailingMetrics(latestBpInput, allDockedLayout).score).toBe(0);
    });

    it('stays consistent after partially applying moves and avoids pointless swaps between tied captains', () => {
        const bpInput = buildSailingSolverInput(gameData, bestPlayer, {
            objective: 'boat-upgrades',
            targetMode: 'auto',
            targetIslandIndex: null,
            boatUpgradeTarget: 'value-breakpoints',
            starSignEquipped: true,
            silkRodeEquipped: false,
        });

        const firstRun = sailingAssignmentSolver.solve(bpInput);
        const firstMoves = diffSailingAssignments(bpInput.baselineLayout, firstRun.solution);
        expect(firstMoves.length).toBeGreaterThan(0);

        // Simulate partially applying half of the island moves + valid captain swaps (as a player works through the list).
        const partialAssignments = bpInput.baselineLayout.assignments.map(a => ({ ...a }));
        const halfCount = Math.max(1, Math.floor(firstMoves.length / 2));
        for (let i = 0; i < halfCount; i++) {
            const move = firstMoves[i];
            const boatRow = partialAssignments.find(a => a.boatIndex === move.boatIndex)!;
            boatRow.islandIndex = move.recommendedIslandIndex;
            if (move.captainChanged) {
                const holder = partialAssignments.find(a => a.captainIndex === move.recommendedCaptainIndex);
                const prevCap = boatRow.captainIndex;
                boatRow.captainIndex = move.recommendedCaptainIndex;
                if (holder && holder.boatIndex !== boatRow.boatIndex) {
                    holder.captainIndex = prevCap;
                }
            }
        }
        const partialLayout: SailingAssignmentLayout = { assignments: partialAssignments };
        const partialInput: SailingSolverInput = {
            ...bpInput,
            boats: bpInput.boats.map(boat => {
                const row = partialAssignments.find(a => a.boatIndex === boat.index)!;
                return {
                    ...boat,
                    currentCaptainIndex: row.captainIndex,
                    currentIslandIndex: row.islandIndex,
                };
            }),
            baselineLayout: partialLayout,
        };

        // Pinned layout remains structurally valid across cloud save refreshes (boat/captain moves & loot updates).
        expect(isSailingLayoutCompatibleWithInput(partialInput, firstRun.solution)).toBe(true);
        expect(
            isSailingLayoutCompatibleWithInput(
                { ...partialInput, boats: partialInput.boats.slice(0, -1) },
                firstRun.solution,
            ),
        ).toBe(false);

        // Re-running after partial application must keep the exact same island plan (zero reshuffling!).
        const secondRun = sailingAssignmentSolver.solve(partialInput);
        for (let i = 0; i < firstRun.solution.assignments.length; i++) {
            expect(secondRun.solution.assignments[i].islandIndex).toBe(firstRun.solution.assignments[i].islandIndex);
        }

        // Applying the full plan and re-running must report 0 moves needed.
        const fullAppliedInput: SailingSolverInput = {
            ...bpInput,
            boats: bpInput.boats.map(boat => {
                const row = firstRun.solution.assignments.find(a => a.boatIndex === boat.index)!;
                return {
                    ...boat,
                    currentCaptainIndex: row.captainIndex,
                    currentIslandIndex: row.islandIndex,
                };
            }),
            baselineLayout: firstRun.solution,
        };
        const afterFullRun = sailingAssignmentSolver.solve(fullAppliedInput);
        expect(diffSailingAssignments(fullAppliedInput.baselineLayout, afterFullRun.solution)).toHaveLength(0);

        // Tied/equivalent captains (same bonuses on min-timed boats) must never be needlessly swapped.
        const tiedInput: SailingSolverInput = {
            objective: 'boat-upgrades',
            targetMode: 'auto',
            targetIslandIndex: null,
            boatUpgradeTarget: 'value-breakpoints',
            minTravelTimeMinutes: 120,
            arrowheadTierBonus: 0,
            extraChestStacks: 0,
            sailingLevel: 50,
            sharedArtifactAdditive: 0,
            sharedArtifactMultiplier: 1,
            treasureBalances: Array(31).fill(0),
            boats: [
                {
                    index: 0,
                    baseSpeedWithoutCaptain: 10000,
                    baseLootWithoutCaptain: 500,
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 24,
                    speedUpgrades: 50,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 1,
                    currentCaptainIndex: 0,
                    currentIslandIndex: 0,
                },
                {
                    index: 1,
                    baseSpeedWithoutCaptain: 10000,
                    baseLootWithoutCaptain: 500,
                    daveyJonesResearchBonus: 1,
                    lootUpgrades: 24,
                    speedUpgrades: 50,
                    lootUpgradeTreasureType: 0,
                    speedUpgradeTreasureType: 1,
                    currentCaptainIndex: 1,
                    currentIslandIndex: 0,
                },
            ],
            captains: [
                { index: 0, label: 'A', level: 10, tier: 2, speedBonus: 24, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
                { index: 1, label: 'B', level: 10, tier: 2, speedBonus: 24, lootBonus: 0, cloudBonus: 0, artifactBonus: 0, rareChestBonus: 0 },
            ],
            islands: [
                { index: 0, name: 'Isle 0', distance: 100, discovered: true, discoverProgress: -1, unlockQty: 1, eligibleArtifactDenominators: [5000] },
            ],
            baselineLayout: {
                assignments: [
                    { boatIndex: 0, captainIndex: 0, islandIndex: 0 },
                    { boatIndex: 1, captainIndex: 1, islandIndex: 0 },
                ],
            },
        };
        const tiedBp = sailingAssignmentSolver.solve(tiedInput);
        expect(diffSailingAssignments(tiedInput.baselineLayout, tiedBp.solution)).toHaveLength(0);
        const tiedArti = sailingAssignmentSolver.solve({ ...tiedInput, objective: 'artifact-find' });
        expect(diffSailingAssignments(tiedInput.baselineLayout, tiedArti.solution)).toHaveLength(0);
    });
});
