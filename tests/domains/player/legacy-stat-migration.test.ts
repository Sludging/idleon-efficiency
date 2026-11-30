import { evaluateStatBreakdown } from '../../../data/domain/base/statBreakdown';
import type { Player } from '../../../data/domain/player';
import { Cooking, KitchenStatus } from '../../../data/domain/world-4/cooking';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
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
    });

    it('models cooking.totalCookingSpeed honestly as the exact sum of active kitchens and keeps factors clean', () => {
        const gameData = loadGameDataFromSave('latest');
        const cooking = gameData.get('cooking') as Cooking;

        const expectedActiveSum = cooking.kitchens
            .filter(kitchen => kitchen.status !== KitchenStatus.Locked && kitchen.activeMeal !== -1)
            .reduce((sum, kitchen) => sum + kitchen.mealSpeed, 0);

        expect(cooking.totalCookingSpeed.value).toBe(evaluateStatBreakdown(cooking.totalCookingSpeed.pools));
        expect(cooking.totalCookingSpeed.value).toBeCloseTo(expectedActiveSum, 10);
        expect(cooking.getTotalCookingSpeed(true, false)).toBe(cooking.totalCookingSpeed.value);
        expect(cooking.getTotalCookingSpeed(false, false)).toBe(cooking.totalCookingSpeedWithoutStarSign);
        expect(cooking.getTotalCookingSpeed(true, true)).toBe(cooking.totalCookingSpeedWithSilkrode);

        // Shared account speed factors must have unique IDs and finite numeric values (no string/duplicate drift).
        const factorIds = new Set<string>();
        for (const factor of cooking.cookingSpeedFactors) {
            expect(Number.isFinite(factor.currentValue)).toBe(true);
            expect(factorIds.has(factor.id)).toBe(false);
            factorIds.add(factor.id);
        }
        expect(factorIds.size).toBeGreaterThan(15);
    });
});
