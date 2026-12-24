import { SushiStation } from '../../../data/domain/world-7/sushi';
import { SushiUpgrade } from '../../../data/domain/world-7/sushiUpgrade';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

describe('Sushi Station - efficiency optimizer', () => {
    let station: SushiStation;

    beforeAll(() => {
        station = loadGameDataFromSave('latest').get('sushi') as SushiStation;
        if (!station) throw new Error('SushiStation domain not found in save data');
    });

    it('matches live station metrics bit-for-bit on simulated evaluators', () => {
        expect(station.calculateBucksPerHourWithUpgrades(station.upgrades)).toBe(station.getBucksPerHour());
        expect(station.calculateFuelPerHourWithUpgrades(station.upgrades)).toBe(station.getFuelPerHour());
        expect(station.calculateFuelCapacityWithUpgrades(station.upgrades)).toBe(station.getFuelCapacity());

        const expectedKnowledgeExp = station.getKnowledgeExperienceBase()
            * (1 + station.getUpgradeBonus(38) / 100)
            * station.getKnowledgeExperienceCollectionMultiplier();
        expect(station.calculateKnowledgeExpPerCookWithUpgrades(station.upgrades)).toBe(expectedKnowledgeExp);
        expect(station.getKnowledgeExpPerCook()).toBe(expectedKnowledgeExp);
    });

    it('preserves getCost parity between numeric level and upgrade-array signatures', () => {
        for (const upgrade of station.upgrades) {
            expect(upgrade.getCost(station.upgrades)).toBe(upgrade.getCost(upgrade.level));
            expect(upgrade.getCost()).toBe(upgrade.getCost(upgrade.level));
        }
    });

    it('computes deterministic paths across all 5 goals without mutating station state', () => {
        const snapshotLevels = station.upgrades.map(u => u.level);
        const snapshotUnlocked = station.upgrades.map(u => u.unlocked);
        const snapshotWholesale = station.upgrades.map(u => u.costModifiers.wholesaleQuantity);
        const snapshotBucks = station.bucks;

        const firstRun = station.computeEfficiencyResults(50);
        const secondRun = station.computeEfficiencyResults(50);

        const expectedGoals = [
            'Bucks / Hour',
            'Fuel / Hour',
            'Fuel Capacity',
            'Knowledge EXP / Cook',
            'Cheapest Levels',
        ];
        expect(Array.from(firstRun.keys())).toEqual(expectedGoals);
        expect(Array.from(secondRun.keys())).toEqual(expectedGoals);

        for (const goal of expectedGoals) {
            const pathA = firstRun.get(goal)!;
            const pathB = secondRun.get(goal)!;

            expect(pathA.goal).toBe(goal);
            expect(pathA.totalValue).toBe(pathB.totalValue);
            expect(pathA.resourceCosts).toEqual(pathB.resourceCosts);
            expect(pathA.pathUpgrades.map(step => [
                step.upgrade.getId(),
                step.upgrade.getLevel(),
                step.resourceCost,
                step.valueIncrease,
            ])).toEqual(pathB.pathUpgrades.map(step => [
                step.upgrade.getId(),
                step.upgrade.getLevel(),
                step.resourceCost,
                step.valueIncrease,
            ]));

            for (const step of pathA.pathUpgrades) {
                expect(step.valueIncrease).toBeGreaterThan(0);
                expect(step.resourceCost).toBeGreaterThanOrEqual(0);
                // Index 45 has maxLevel === 0 and must never be recommended.
                expect(step.upgrade.getId()).not.toBe(45);
            }
        }

        // Verify zero mutation of live station state.
        expect(station.upgrades.map(u => u.level)).toEqual(snapshotLevels);
        expect(station.upgrades.map(u => u.unlocked)).toEqual(snapshotUnlocked);
        expect(station.upgrades.map(u => u.costModifiers.wholesaleQuantity)).toEqual(snapshotWholesale);
        expect(station.bucks).toBe(snapshotBucks);
    });

    it('skips index 45 (maxLevel === 0) and models uncapped maxLevel > 998', () => {
        const riftUpgrade = station.upgrades.find(u => u.index === 45)!;
        expect(riftUpgrade.data.maxLevel).toBe(0);
        expect(riftUpgrade.getMaxLevel()).toBe(0);

        const uncappedUpgrade = station.upgrades.find(u => u.index === 1)!;
        expect(uncappedUpgrade.data.maxLevel).toBeGreaterThan(998);
        expect(uncappedUpgrade.getMaxLevel()).toBe(Number.MAX_SAFE_INTEGER);

        // Even if index 45 were marked unlocked on a clone, getLevel() >= getMaxLevel() keeps it skipped.
        const copy = riftUpgrade.copyUpgrade();
        copy.unlocked = true;
        expect(copy.getLevel() >= copy.getMaxLevel()).toBe(true);
    });

    it('recalculates Wholesale Pricing [36] discounts and sequential displayOrder unlocks on copies', () => {
        const simulated = station.upgrades.map(u => u.copyUpgrade()) as SushiUpgrade[];
        const targetUpgrade = simulated.find(u => u.index === 1)!;
        const wholesaleUpgrade = simulated.find(u => u.index === 36)!;

        const originalTargetCost = targetUpgrade.getCost();
        const originalWholesaleBonus = wholesaleUpgrade.getBonus();

        // Increase Wholesale Pricing by 10 levels on the simulated array.
        wholesaleUpgrade.setLevel(wholesaleUpgrade.getLevel() + 10);
        station.recalculateUpgrades(simulated);

        const updatedWholesaleBonus = wholesaleUpgrade.getBonus();
        expect(updatedWholesaleBonus).toBeGreaterThan(originalWholesaleBonus);
        expect(targetUpgrade.costModifiers.wholesaleQuantity).toBe(updatedWholesaleBonus);

        const discountedCostFromSelf = targetUpgrade.getCost();
        const discountedCostFromArray = targetUpgrade.getCost(simulated);
        expect(discountedCostFromArray).toBe(discountedCostFromSelf);
        expect(discountedCostFromSelf).toBeLessThan(originalTargetCost);

        // Verify exact discount ratio: (1 + oldWholesale / 100) / (1 + newWholesale / 100).
        const expectedRatio = (1 + originalWholesaleBonus / 100) / (1 + updatedWholesaleBonus / 100);
        expect(discountedCostFromSelf / originalTargetCost).toBeCloseTo(expectedRatio, 12);

        // Verify live station was not mutated by simulated recalculation.
        expect(station.upgrades.find(u => u.index === 1)!.costModifiers.wholesaleQuantity).toBe(originalWholesaleBonus);

        // Verify sequential displayOrder unlocking in recalculateUpgrades.
        const order0 = simulated.find(u => u.data.displayOrder === 0)!;
        const order1 = simulated.find(u => u.data.displayOrder === 1)!;
        const order2 = simulated.find(u => u.data.displayOrder === 2)!;
        order0.setLevel(1);
        order1.setLevel(0);
        order2.setLevel(0);
        station.recalculateUpgrades(simulated);
        expect(order0.isUnlocked()).toBe(true);
        expect(order1.isUnlocked()).toBe(true);
        expect(order2.isUnlocked()).toBe(false);

        order1.setLevel(1);
        station.recalculateUpgrades(simulated);
        expect(order2.isUnlocked()).toBe(true);
    });

    it('handles empty board, zero bucks, and menagerieDoubled upgrades cleanly', () => {
        const emptyStation = new SushiStation('sushi').init([], 1) as SushiStation;
        emptyStation.upgrades[0].unlocked = true;
        emptyStation.upgrades[8].unlocked = true;

        const results = emptyStation.computeEfficiencyResults(10);
        expect(results.get('Bucks / Hour')!.pathUpgrades).toEqual([]);
        expect(results.get('Fuel / Hour')!.pathUpgrades.length).toBeGreaterThan(0);
        expect(emptyStation.canAffordUpgrade(emptyStation.upgrades[0])).toBe(false);

        // Verify menagerieDoubled is preserved by copyUpgrade and applied in Wholesale Pricing discounts.
        const simulated = station.upgrades.map(u => u.copyUpgrade()) as SushiUpgrade[];
        const wholesale = simulated.find(u => u.index === 36)!;
        wholesale.setLevel(Math.max(1, wholesale.level));
        wholesale.menagerieDoubled = false;
        station.recalculateUpgrades(simulated);
        const normalCost = simulated[1].getCost(simulated);

        wholesale.menagerieDoubled = true;
        const clonedWholesale = wholesale.copyUpgrade();
        expect(clonedWholesale.menagerieDoubled).toBe(true);
        station.recalculateUpgrades(simulated);
        const doubledCost = simulated[1].getCost(simulated);
        expect(doubledCost).toBeLessThan(normalCost);
    });
});
