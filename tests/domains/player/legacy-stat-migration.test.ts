import { evaluateStatBreakdown, groupBreakdownForDisplay } from '../../../data/domain/base/statBreakdown';
import { safeJsonParse } from '../../../data/domain/cloudsave';
import type { Player } from '../../../data/domain/player';
import { Cooking, KitchenStatus, updateCooking } from '../../../data/domain/world-4/cooking';
import { loadGameDataFromSave, loadTestSave } from '../../utils/cloudsave-loader';
import { getTargetPlayer } from '../../utils/target-player';

describe('Legacy Stat to StatBreakdown migration invariants', () => {
    it('evaluates player breakdown stats directly from their pools', () => {
        const gameData = loadGameDataFromSave('latest');
        const player = getTargetPlayer(gameData.get('players') as Player[]);

        for (const breakdown of [
            player.doubleClaimChance,
            player.monsterCash,
            player.crystalChance,
            player.buildSpeed,
        ]) {
            expect(breakdown.value).toBe(evaluateStatBreakdown(breakdown.pools));
            expect(Number.isFinite(breakdown.value)).toBe(true);
            expect(breakdown.pools.length).toBeGreaterThan(0);
        }

        expect(player.doubleClaimChance.value).toBeLessThanOrEqual(75);
        expect(player.doubleClaimChance.max).toBe(75);

        // Display groupings reflect logical mathematical roles without arbitrary single-item sections
        expect(groupBreakdownForDisplay(player.crystalChance).map(g => g.label))
            .toEqual(['Base', 'Multipliers', 'Additive Bonuses']);
        expect(groupBreakdownForDisplay(player.buildSpeed).map(g => g.label))
            .toEqual(['Base', 'Multipliers', 'Additive Bonuses']);
        expect(groupBreakdownForDisplay(player.stats.dropRateBreakdown).map(g => g.label))
            .toEqual(['Base', 'Additive Bonuses', 'Flat Bonuses', 'Multipliers']);

        // Drop Rate labels use resolved game names (no raw IDs) and expose potential values for unlockables
        const dropContributors = groupBreakdownForDisplay(player.stats.dropRateBreakdown)
            .flatMap(group => group.contributors);
        for (const contributor of dropContributors) {
            expect(contributor.label).not.toMatch(/Companion \(\d+\)|Achievement #\d+|Hole Schematic #\d+|7drMulto/);
        }
        const pristineCharm = dropContributors.find(c => c.id === 'dropRate.sneaking.pristineCharm3');
        expect(pristineCharm?.potentialValue).toBeGreaterThan(1);
        expect(pristineCharm?.gate).toBeUndefined();
    });

    it('models cooking.totalCookingSpeed honestly as the exact sum of active kitchens and keeps factors clean', () => {
        const gameData = loadGameDataFromSave('latest');
        const cooking = gameData.get('cooking') as Cooking;

        const expectedActiveSum = cooking.kitchens
            .filter(kitchen => kitchen.status !== KitchenStatus.Locked && kitchen.activeMeal !== -1)
            .reduce((sum, kitchen) => sum + kitchen.mealSpeed, 0);

        expect(cooking.totalCookingSpeed.value).toBe(evaluateStatBreakdown(cooking.totalCookingSpeed.pools));
        expect(cooking.totalCookingSpeed.value).toBeCloseTo(expectedActiveSum, 10);

        // Star Sign and Silkrode variants match their selected kitchen-row breakdowns
        for (const [starSign, silkrode, expected] of [
            [true, false, cooking.totalCookingSpeed.value],
            [false, false, cooking.totalCookingSpeedWithoutStarSign],
            [true, true, cooking.totalCookingSpeedWithSilkrode],
        ] as const) {
            const selected = cooking.getTotalCookingSpeedBreakdown(starSign, silkrode);
            expect(selected.value).toBe(evaluateStatBreakdown(selected.pools));
            expect(selected.value).toBeCloseTo(expected, 10);
            expect(cooking.getTotalCookingSpeed(starSign, silkrode)).toBe(selected.value);
        }

        // Shared account speed factors must match formula units (Super Chow = multiply, Triagulon = addPercent)
        const superChow = cooking.cookingSpeedFactors.find(f => f.id === 'cooking.factor.superChow');
        const triagulon = cooking.cookingSpeedFactors.find(f => f.id === 'cooking.factor.triagulonArtifact');
        expect(superChow?.operation).toBe('multiply');
        expect(triagulon?.operation).toBe('addPercent');

        // Gordonius Major factor follows Star Sign and Silkrode toggles
        const baseStarSign = cooking.cookingSpeedFactors.find(f => f.id === 'cooking.factor.starSign')!;
        const starSignOff = cooking.getCookingSpeedFactors(false, false).find(f => f.id === 'cooking.factor.starSign')!;
        const starSignOn = cooking.getCookingSpeedFactors(true, false).find(f => f.id === 'cooking.factor.starSign')!;
        const starSignSilkrode = cooking.getCookingSpeedFactors(true, true).find(f => f.id === 'cooking.factor.starSign')!;
        expect(starSignOff.active).toBe(false);
        expect(starSignOff.currentValue).toBe(0);
        if (baseStarSign.currentValue > 0) {
            expect(starSignOff.potentialValue).toBe(baseStarSign.currentValue);
        }
        expect(starSignOn.currentValue).toBe(baseStarSign.currentValue);
        expect(starSignSilkrode.currentValue).toBe(baseStarSign.currentValue * 2);

        const factorIds = new Set<string>();
        for (const factor of cooking.cookingSpeedFactors) {
            expect(Number.isFinite(factor.currentValue)).toBe(true);
            expect(factorIds.has(factor.id)).toBe(false);
            factorIds.add(factor.id);
        }
        expect(factorIds.size).toBeGreaterThan(15);
    });

    it('completes updateCooking and omits Super Chow factor when no character has the talent', () => {
        const gameData = loadGameDataFromSave('latest');
        const cloudSave = loadTestSave('latest');
        const freshCooking = new Cooking('cooking');
        freshCooking.init([], 0);
        const rawMap = new Map<string, any>([['cooking', freshCooking]]);
        for (const rawKey of freshCooking.getRawKeys()) {
            rawMap.set(rawKey.key, safeJsonParse(cloudSave, rawKey.key, rawKey.default));
        }
        rawMap.set('OptLacc', safeJsonParse(cloudSave, 'OptLacc', []));
        freshCooking.parse(rawMap);

        const playersWithoutSuperChow = (gameData.get('players') as Player[]).map(player =>
            Object.assign(
                Object.create(Object.getPrototypeOf(player)),
                player,
                { talents: player.talents.filter(talent => talent.skillIndex !== 146) },
            ),
        );

        const clonedData = new Map<string, any>(gameData);
        clonedData.set('cooking', freshCooking);
        clonedData.set('players', playersWithoutSuperChow);

        expect(() => updateCooking(clonedData)).not.toThrow();
        expect(freshCooking.cookingSpeedFactors.some(f => f.id === 'cooking.factor.superChow')).toBe(false);
        expect(freshCooking.totalCookingSpeed.value).toBeGreaterThan(0);
        expect(freshCooking.mealsDiscovered).toBeGreaterThan(0);
    });
});
