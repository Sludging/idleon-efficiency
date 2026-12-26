import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import type { Farming } from '../../../data/domain/world-6/farming';
import {
    LandRankEfficiencyDomain,
    NightMarketEfficiencyDomain,
    computeLandRankEfficiencyResults,
    computeLandRankFromResetAllocation,
    computeNightMarketEfficiencyResults,
    type LandRankGoalId,
} from '../../../data/domain/world-6/farmingEfficiency';

describe('Farming Efficiency Optimizers (Night Market & Land Ranks)', () => {
    let farming: Farming;

    beforeAll(() => {
        const gameData = loadGameDataFromSave('latest');
        farming = gameData.get('farming') as Farming;
    });

    describe('Night Market optimizer', () => {
        it('matches live Farming baseline metrics with zero drift', () => {
            const domain = new NightMarketEfficiencyDomain(farming, {
                starSignEvoEquipped: farming.starSignEvoInfinity,
                silkRodeChip: false,
            });

            expect(domain.evaluateEvolutionMultiplier(domain.upgrades)).toBeCloseTo(
                farming.getAccountCropEvolutionBreakdown(farming.starSignEvoInfinity, false).value,
                10,
            );
            expect(domain.evaluateGrowthRate(domain.upgrades)).toBeCloseTo(farming.growthRate, 10);
            expect(domain.evaluateCropValue(domain.upgrades)).toBeCloseTo(
                farming.getAccountCropQuantityBreakdown().value,
                10,
            );
            expect(domain.evaluateExpGmoMultiplier(domain.upgrades)).toBeCloseTo(
                Math.max(1, farming.getMarketUpgradeBonusValue(12)),
                10,
            );
        });

        it('populates initialValue, produces non-mutating paths, and enforces onlyAffordable budget', () => {
            const snapshotLevels = farming.marketUpgrades.map(u => u.level);
            const snapshotBeans = farming.magicBeansOwned;

            const fullResults = computeNightMarketEfficiencyResults(farming, 25);
            const affordableResults = computeNightMarketEfficiencyResults(farming, 200, {
                onlyAffordable: true,
            });

            for (const goal of ['Crop Evolution', 'Crop Growth Speed', 'Crop Value', 'Farming EXP (GMO)']) {
                const path = fullResults.get(goal);
                expect(path).toBeDefined();
                expect(path?.initialValue).toBeGreaterThan(0);

                const affordablePath = affordableResults.get(goal);
                expect(affordablePath).toBeDefined();
                const spentBeans = affordablePath?.resourceCosts.magicBeans ?? 0;
                expect(spentBeans).toBeLessThanOrEqual(farming.magicBeansOwned);
            }

            // Live domain must remain completely untouched.
            expect(farming.marketUpgrades.map(u => u.level)).toEqual(snapshotLevels);
            expect(farming.magicBeansOwned).toBe(snapshotBeans);
        });
    });

    describe('Land Rank optimizer', () => {
        it('matches live Farming plot and account baselines with zero drift', () => {
            const domain = new LandRankEfficiencyDomain(farming, {
                starSignEvoEquipped: farming.starSignEvoInfinity,
                starSignOGEquipped: farming.starSignOGInfinity,
                silkRodeChip: false,
            });

            const expectedMeanEvo = domain.activePlotIndices.reduce(
                (sum, idx) => sum + farming.farmPlots[idx].getEvolutionMultiplierBreakdown(farming.starSignEvoInfinity, false).value,
                0,
            ) / domain.activePlotIndices.length;
            const expectedMeanValue = domain.activePlotIndices.reduce(
                (sum, idx) => sum + farming.farmPlots[idx].deterministicQuantityMultiplier,
                0,
            ) / domain.activePlotIndices.length;

            expect(domain.evaluateMeanPlotEvolution(domain.upgrades)).toBeCloseTo(expectedMeanEvo, 6);
            expect(Math.abs(domain.evaluateMeanPlotCropValue(domain.upgrades) - expectedMeanValue)).toBeLessThanOrEqual(0.5);
            expect(domain.evaluateOgMultiplier(domain.upgrades)).toBeCloseTo(
                farming.getAccountOGChanceBreakdown(farming.starSignOGInfinity, false).value,
                10,
            );
            expect(domain.evaluateFarmingSkillExpMultiplier(domain.upgrades)).toBeCloseTo(
                1 + (
                    farming.landrankDatabase.getUpgradeBonusByIndex(5)
                    + farming.landrankDatabase.getUpgradeBonusByIndex(12)
                    + farming.landrankDatabase.getUpgradeBonusByIndex(16)
                ) / 100,
                10,
            );
        });

        it('populates initialValue, strictly improves metrics, and caps onlyAffordable to unspent points', () => {
            const snapshotLevels = farming.landrankDatabase.upgrades.map(u => u.level);
            const unspent = Math.max(0, farming.landRankPointsTotal - farming.landRankPointsSpent);

            const fullResults = computeLandRankEfficiencyResults(farming, 30);
            const affordableResults = computeLandRankEfficiencyResults(farming, 200, {
                onlyAffordable: true,
            });

            for (const goal of [
                'Crop Evolution',
                'Crop Value',
                'Land Rank EXP',
                'Overgrowth Chance',
                'Farming Skill EXP',
            ]) {
                const path = fullResults.get(goal);
                expect(path).toBeDefined();
                expect(path?.initialValue).toBeGreaterThan(0);

                const affordablePath = affordableResults.get(goal);
                expect(affordablePath).toBeDefined();
                const pointsSpent = affordablePath?.resourceCosts.landRankPoints ?? 0;
                expect(pointsSpent).toBeLessThanOrEqual(unspent);
            }

            // Crop Evolution, Land Rank EXP, Overgrowth, and Farming Skill EXP are never capped.
            for (const uncappedGoal of ['Crop Evolution', 'Land Rank EXP', 'Overgrowth Chance', 'Farming Skill EXP']) {
                const path = fullResults.get(uncappedGoal)!;
                expect(path.pathUpgrades.length).toBe(30);
                expect(path.totalValue).toBeGreaterThan(0);
            }

            // Live domain must remain completely untouched.
            expect(farming.landrankDatabase.upgrades.map(u => u.level)).toEqual(snapshotLevels);
        });

        it('still ranks Crop Value upgrades when a single level changes raw value by less than 0.5', () => {
            // Simulate a mid-game account well below the Crop Value cap where 1 level changes raw value by < 0.5.
            const midGameFarming = Object.assign(
                Object.create(Object.getPrototypeOf(farming)),
                farming,
                {
                    quantityFormulaInputs: {
                        landRankBonusTotal: 10,
                        landRankBonusCurrentRank: 2,
                        valueGmoBonus: 1.05,
                        bonusFromVoting29: 0,
                        cap: 10000,
                    },
                },
            ) as Farming;
            // Verify unrounded increment is strictly < 0.5 yet strictly positive.
            const before = midGameFarming.calculateAccountCropQuantityWithOverrides({ valueGmoBonus: 1.05, rounded: false });
            const after = midGameFarming.calculateAccountCropQuantityWithOverrides({ valueGmoBonus: 1.06, rounded: false });
            expect(after - before).toBeGreaterThan(0);
            expect(after - before).toBeLessThan(0.5);
            expect(midGameFarming.calculateAccountCropQuantityWithOverrides({ valueGmoBonus: 1.05, rounded: true }))
                .toBe(midGameFarming.calculateAccountCropQuantityWithOverrides({ valueGmoBonus: 1.06, rounded: true }));

            const results = computeNightMarketEfficiencyResults(midGameFarming, 5);
            const cropValuePath = results.get('Crop Value');
            expect(cropValuePath).toBeDefined();
            expect(cropValuePath!.pathUpgrades.length).toBeGreaterThan(0);
            expect(cropValuePath!.totalValue).toBeGreaterThan(0);
        });

        it('computes exact from-reset Land Rank allocations across all goals without mutating live state', () => {
            const snapshotLevels = farming.landrankDatabase.upgrades.map(u => u.level);
            const goals: readonly LandRankGoalId[] = [
                'Crop Evolution',
                'Crop Value',
                'Land Rank EXP',
                'Overgrowth Chance',
                'Farming Skill EXP',
            ];

            for (const goal of goals) {
                const res = computeLandRankFromResetAllocation(farming, goal, farming.landRankPointsTotal, {
                    starSignEvoEquipped: farming.starSignEvoInfinity,
                    starSignOGEquipped: farming.starSignOGInfinity,
                    silkRodeChip: false,
                });

                const sumAllocated = res.rows.reduce((sum, row) => sum + row.targetLevel, 0);
                expect(sumAllocated).toBe(res.pointsUsed);
                expect(res.pointsUsed + res.pointsRemaining).toBe(farming.landRankPointsTotal);
                expect(res.pointsUsed).toBeLessThanOrEqual(farming.landRankPointsTotal);

                // With all account points available for one goal, reset allocation must be >= current stat.
                expect(res.resetValue).toBeGreaterThanOrEqual(res.currentValue * (1 - 1e-12));

                // Custom smaller budget is respected exactly.
                const smallRes = computeLandRankFromResetAllocation(farming, goal, 25);
                expect(smallRes.pointsUsed).toBeLessThanOrEqual(25);
                expect(smallRes.rows.reduce((sum, r) => sum + r.targetLevel, 0)).toBe(smallRes.pointsUsed);

                // Zero budget yields 0 points used and 0 target levels.
                const zeroRes = computeLandRankFromResetAllocation(farming, goal, 0);
                expect(zeroRes.pointsUsed).toBe(0);
                expect(zeroRes.rows.every(r => r.targetLevel === 0)).toBe(true);
            }

            // Live domain must remain completely untouched.
            expect(farming.landrankDatabase.upgrades.map(u => u.level)).toEqual(snapshotLevels);
        });
    });
});
