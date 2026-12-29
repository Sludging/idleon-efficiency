import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import type { Farming } from '../../../data/domain/world-6/farming';
import {
    LAND_RANK_PRESETS,
    LAND_RANK_SEED_UPGRADE_IDS,
    LandRankEfficiencyDomain,
    computeLandRankDistribution,
    getRecommendedLandRankPreset,
} from '../../../data/domain/world-6/farmingEfficiency';

describe('Farming Land Rank Optimizer', () => {
    let farming: Farming;

    beforeAll(() => {
        const gameData = loadGameDataFromSave('latest');
        farming = gameData.get('farming') as Farming;
    });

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

    it('distributes points across all Trialpears presets without mutating live state', () => {
        const snapshotLevels = farming.landrankDatabase.upgrades.map(u => u.level);

        for (const preset of LAND_RANK_PRESETS) {
            const dist = computeLandRankDistribution(farming, {
                preset: preset.id,
                mode: 'from-reset',
                keepSeedBonuses: true,
                starSignEvoEquipped: farming.starSignEvoInfinity,
                starSignOGEquipped: farming.starSignOGInfinity,
                silkRodeChip: false,
            });

            expect(dist.upgrades).toHaveLength(20);
            expect(dist.categories).toHaveLength(5);

            const sumLevels = dist.upgrades.reduce((sum, u) => sum + u.targetLevel, 0);
            expect(sumLevels).toBe(dist.pointsAllocated);
            expect(dist.pointsAllocated + dist.pointsRemaining).toBe(dist.pointsTotal);
            expect(dist.pointsAllocated).toBeLessThanOrEqual(dist.pointsTotal);

            // Seed bonuses (5th column) are preserved when keepSeedBonuses is true.
            for (const seedId of LAND_RANK_SEED_UPGRADE_IDS) {
                const row = dist.upgrades.find(u => u.upgradeId === seedId)!;
                expect(row.targetLevel).toBe(row.currentLevel);
                expect(row.levelDelta).toBe(0);
            }

            // Locked upgrades always receive 0 points in from-reset mode.
            for (const row of dist.upgrades) {
                if (!row.unlocked && !row.fifthColumnBonus) {
                    expect(row.targetLevel).toBe(0);
                }
            }
        }

        // Default recommendation matches a valid preset id.
        const recommended = getRecommendedLandRankPreset(farming);
        expect(['pre-value-max', 'evo-required']).toContain(recommended);

        // Live domain must remain completely untouched.
        expect(farming.landrankDatabase.upgrades.map(u => u.level)).toEqual(snapshotLevels);
    });

    it('caps Production with minimum points in Evo Required / End Game and frees wasted points', () => {
        const evoRequired = computeLandRankDistribution(farming, {
            preset: 'evo-required',
            mode: 'from-reset',
            keepSeedBonuses: true,
        });

        const prodCat = evoRequired.categories.find(c => c.id === 'production')!;
        expect(prodCat.capped).toBe(evoRequired.productionCapped);

        if (evoRequired.productionCapped && evoRequired.productionPointsTarget < evoRequired.productionPointsCurrent) {
            expect(evoRequired.productionCapSavedPoints).toBe(
                evoRequired.productionPointsCurrent - evoRequired.productionPointsTarget,
            );
        }

        // Verify on an uncapped mid-game clone that Production receives points up to its ratio/cap.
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
        const midGameDist = computeLandRankDistribution(midGameFarming, {
            preset: 'pre-value-max',
            mode: 'from-reset',
            keepSeedBonuses: true,
        });
        const midGameProd = midGameDist.categories.find(c => c.id === 'production')!;
        expect(midGameProd.targetPoints).toBeGreaterThan(0);
        expect(midGameProd.targetValue).toBeGreaterThan(1);

        // Verify exact minimum Production capping even when total points exceed 15,000 (zero overshoot).
        const highPointsFarming = Object.assign(
            Object.create(Object.getPrototypeOf(farming)),
            farming,
            { landRankPointsTotal: 30_000 },
        ) as Farming;
        const highPointsDist = computeLandRankDistribution(highPointsFarming, {
            preset: 'evo-required',
            mode: 'from-reset',
            keepSeedBonuses: true,
        });
        expect(highPointsDist.productionCapped).toBe(true);
        expect(highPointsDist.productionPointsTarget).toBe(evoRequired.productionPointsTarget);
    });

    it('supports unspent-only mode, seed bonus toggling, and custom category weights', () => {
        const unspentDist = computeLandRankDistribution(farming, {
            preset: 'evo-required',
            mode: 'unspent-only',
        });
        let addedTotal = 0;
        for (const row of unspentDist.upgrades) {
            expect(row.targetLevel).toBeGreaterThanOrEqual(row.currentLevel);
            addedTotal += row.levelDelta;
        }
        expect(addedTotal).toBeLessThanOrEqual(unspentDist.pointsUnspentCurrent);

        const resetSeedsDist = computeLandRankDistribution(farming, {
            preset: 'end-game',
            mode: 'from-reset',
            keepSeedBonuses: false,
        });
        for (const seedId of LAND_RANK_SEED_UPGRADE_IDS) {
            const row = resetSeedsDist.upgrades.find(u => u.upgradeId === seedId)!;
            expect(row.targetLevel).toBe(0);
        }

        const customDist = computeLandRankDistribution(farming, {
            ratios: {
                production: 0,
                soilExp: 50,
                overgrowth: 50,
                farmingExp: 0,
                evolution: 0,
            },
            mode: 'from-reset',
            keepSeedBonuses: true,
        });
        expect(customDist.categories.find(c => c.id === 'production')!.targetPoints).toBe(0);
        expect(customDist.categories.find(c => c.id === 'farmingExp')!.targetPoints).toBe(0);
        expect(customDist.categories.find(c => c.id === 'evolution')!.targetPoints).toBe(0);
        const soilPts = customDist.categories.find(c => c.id === 'soilExp')!.targetPoints;
        const ogPts = customDist.categories.find(c => c.id === 'overgrowth')!.targetPoints;
        expect(Math.abs(soilPts - ogPts)).toBeLessThanOrEqual(1);
    });
});
