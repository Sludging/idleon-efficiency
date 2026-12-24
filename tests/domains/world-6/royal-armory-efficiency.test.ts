import {
    RoyalArmory,
    RoyalArmoryEfficiencyAdapter,
} from '../../../data/domain/world-6/royalArmory/royalArmory';
import { RoyalArmoryUpgrade } from '../../../data/domain/world-6/royalArmory/upgrades';
import { OUTPOST_RANKS } from '../../../data/domain/world-6/royalArmory/outposts';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

describe('Royal Armory - efficiency optimizer', () => {
    let armory: RoyalArmory;

    beforeAll(() => {
        armory = loadGameDataFromSave('latest').get('royalArmory') as RoyalArmory;
        if (!armory) throw new Error('RoyalArmory domain not found in save data');
    });

    it('matches live production, Rank EXP, and Castle Damage bit-for-bit on simulated evaluators', () => {
        const adapter = new RoyalArmoryEfficiencyAdapter(armory);
        const liveResources = adapter.getResources();

        expect(armory.calculateTotalOutpostProductionWithUpgrades(armory.upgrades, liveResources))
            .toBe(armory.getTotalOutpostProduction());
        expect(armory.calculateTotalOutpostProductionWithUpgrades(adapter.upgrades, liveResources))
            .toBe(armory.getTotalOutpostProduction());

        expect(armory.calculateTotalRankExpPerHourWithUpgrades(armory.upgrades))
            .toBe(armory.getTotalOutpostRankExpPerHour());
        expect(armory.calculateTotalRankExpPerHourWithUpgrades(adapter.upgrades))
            .toBe(armory.getTotalOutpostRankExpPerHour());

        expect(armory.calculateRoyalCastleMaxDamageWithUpgrades(armory.upgrades))
            .toBe(armory.getRoyalCastleMaximumDamage());
        expect(armory.calculateRoyalCastleMaxDamageWithUpgrades(adapter.upgrades))
            .toBe(armory.getRoyalCastleMaximumDamage());
    });

    it('exposes strictly the 69 displayed upgrades on the adapter while preserving the 83-entry catalog and hidden level offset', () => {
        const adapter = new RoyalArmoryEfficiencyAdapter(armory);
        expect(armory.upgrades.length).toBe(83);
        expect(adapter.upgrades.length).toBe(69);

        for (const upgrade of adapter.upgrades) {
            expect(upgrade.displayIndex).toBeDefined();
            expect(upgrade.getPurchaseResourceType()).toBeDefined();
            expect(upgrade.getCost(adapter.upgrades)).toBe(upgrade.getCost(upgrade.level));
            expect(upgrade.getCost()).toBe(upgrade.getCost(upgrade.level));
        }

        // Verify copyUpgrade preserves discounts and recalculateUpgrades preserves hidden upgrade levels.
        const simulated = adapter.upgrades.map(u => u.copyUpgrade()) as RoyalArmoryUpgrade[];
        const sampleUpgrade = adapter.upgrades.find(u => u.level > 0) ?? adapter.upgrades[0];
        const cloned = sampleUpgrade.copyUpgrade();
        expect(cloned.getCost()).toBe(sampleUpgrade.getCost());
        expect(cloned.getCost(cloned.level + 5)).toBe(sampleUpgrade.getCost(sampleUpgrade.level + 5));
        expect(cloned.getCostType()).toBe(sampleUpgrade.getCostType());
        expect(cloned.isUnlocked()).toBe(sampleUpgrade.isUnlocked());

        // Recalculate with unchanged levels should match live unlock flags exactly.
        adapter.recalculateUpgrades(simulated);
        for (let i = 0; i < adapter.upgrades.length; i++) {
            expect(simulated[i].isUnlocked()).toBe(adapter.upgrades[i].isUnlocked());
        }
    });

    it('models Tip-Top sources [53] spend opportunity cost when stockpile resources drop', () => {
        const adapter = new RoyalArmoryEfficiencyAdapter(armory);
        const simulatedUpgrades = adapter.upgrades.map(u => u.copyUpgrade()) as RoyalArmoryUpgrade[];
        const tipTop = simulatedUpgrades.find(u => u.index === 53)!;
        tipTop.setLevel(Math.max(5, tipTop.level));

        const highStockpile = adapter.getResources();
        highStockpile[0] = 1e12;
        const lowStockpile = { ...highStockpile, 0: 1 };

        const prodWithHighStockpile = armory.calculateTotalOutpostProductionWithUpgrades(simulatedUpgrades, highStockpile);
        const prodWithLowStockpile = armory.calculateTotalOutpostProductionWithUpgrades(simulatedUpgrades, lowStockpile);

        if (armory.getTotalOutpostProduction() > 0) {
            expect(prodWithHighStockpile).toBeGreaterThan(prodWithLowStockpile);
        }
    });

    it('excludes unaffordable unmined resources while allowing affordable stockpile steps up to remaining stockpile', () => {
        // Use a fresh RoyalArmory instance so the cached frozen save snapshot is never mutated.
        const testArmory = new RoyalArmory('royalArmory').init([], 1) as RoyalArmory;
        const castleUpgrade35 = testArmory.getUpgradeByIndex(35)!;
        const castleUpgrade36 = testArmory.getUpgradeByIndex(36)!;

        // Give enough total upgrade levels so both Castle Damage upgrades (req 50 and 950) stay unlocked on recalculateUpgrades.
        testArmory.getUpgradeByIndex(70)!.setLevel(950);
        castleUpgrade35.setLevel(1);
        castleUpgrade36.setLevel(0);
        testArmory.updateUpgradeUnlocks();
        expect(castleUpgrade35.isUnlocked()).toBe(true);
        expect(castleUpgrade36.isUnlocked()).toBe(true);

        const material35 = castleUpgrade35.getPurchaseResourceType()!;
        const material36 = castleUpgrade36.getPurchaseResourceType()!;

        // Ensure neither material has active Outpost production.
        testArmory.totalResourceProduction.clear();

        // Make upgrade 35 affordable for exactly 2 levels from stockpile, and upgrade 36 unaffordable.
        const twoLevelCost35 = castleUpgrade35.getCost(1) + castleUpgrade35.getCost(2);
        const threeLevelCost35 = twoLevelCost35 + castleUpgrade35.getCost(3);
        const exactTwoLevelStockpile = twoLevelCost35 + (threeLevelCost35 - twoLevelCost35) * 0.25;

        testArmory.getResource(material35)!.quantity = exactTwoLevelStockpile;
        if (material36 !== material35) {
            testArmory.getResource(material36)!.quantity = 0;
        }

        const results = testArmory.computeEfficiencyResults(20);
        const castlePath = results.get('Royal Castle Max Damage')!;

        const steps35 = castlePath.pathUpgrades.filter(step => step.upgrade.getId() === 35);
        const steps36 = castlePath.pathUpgrades.filter(step => step.upgrade.getId() === 36);

        expect(steps35.length).toBe(2);
        if (material36 !== material35) {
            expect(steps36.length).toBe(0);
        }

        // Now zero out stockpile for material 35 as well — neither upgrade should be recommended.
        testArmory.getResource(material35)!.quantity = 0;
        expect(testArmory.getSkippedUnminedUpgradeCount()).toBeGreaterThan(0);

        const unminedResults = testArmory.computeEfficiencyResults(20);
        expect(unminedResults.get('Royal Castle Max Damage')!.pathUpgrades).toEqual([]);
    });

    it('computes deterministic paths across all 4 goals without mutating live armory or map state', () => {
        const snapshotLevels = armory.upgrades.map(u => u.level);
        const snapshotUnlocked = armory.upgrades.map(u => u.isUnlocked());
        const snapshotResources = Array.from(armory.resources.entries()).map(([k, v]) => [k, v.quantity]);
        const snapshotProduction = Array.from(armory.totalResourceProduction.entries());
        const snapshotRankExp = Array.from(armory.mapStates.entries()).map(([mapId, map]) => [
            mapId,
            OUTPOST_RANKS.map(rank => map.getRankProgress(rank).experiencePerHour),
        ]);

        const firstRun = armory.computeEfficiencyResults(40);
        const secondRun = armory.computeEfficiencyResults(40);

        const expectedGoals = [
            'Unlock Path',
            'Outpost Resource Rate',
            'Outpost Rank EXP / Hour',
            'Royal Castle Max Damage',
        ];
        expect(Array.from(firstRun.keys())).toEqual(expectedGoals);
        expect(Array.from(secondRun.keys())).toEqual(expectedGoals);

        const nextLocked = armory.getNextLockedUpgrade();
        const unlockPath = firstRun.get('Unlock Path')!;
        if (nextLocked?.data.requiredUpgrades !== undefined) {
            const maxNeeded = Math.max(0, nextLocked.data.requiredUpgrades - armory.getTotalUpgradeLevels());
            expect(unlockPath.pathUpgrades.length).toBeLessThanOrEqual(maxNeeded);
        }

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

            // Never recommend an unmined resource beyond initial stockpile.
            const spentByMaterial = new Map<number, number>();
            for (const step of pathA.pathUpgrades) {
                expect(step.valueIncrease).toBeGreaterThan(0);
                expect(step.resourceCost).toBeGreaterThanOrEqual(0);
                const material = step.upgrade.getCostType();
                spentByMaterial.set(material, (spentByMaterial.get(material) ?? 0) + step.resourceCost);
            }
            for (const [material, spent] of spentByMaterial.entries()) {
                if ((armory.totalResourceProduction.get(material) ?? 0) <= 0) {
                    const stockpile = armory.getResource(material)?.quantity ?? 0;
                    expect(spent).toBeLessThanOrEqual(stockpile + 1e-6);
                }
            }
        }

        // Verify zero mutation of live armory state.
        expect(armory.upgrades.map(u => u.level)).toEqual(snapshotLevels);
        expect(armory.upgrades.map(u => u.isUnlocked())).toEqual(snapshotUnlocked);
        expect(Array.from(armory.resources.entries()).map(([k, v]) => [k, v.quantity])).toEqual(snapshotResources);
        expect(Array.from(armory.totalResourceProduction.entries())).toEqual(snapshotProduction);
        expect(Array.from(armory.mapStates.entries()).map(([mapId, map]) => [
            mapId,
            OUTPOST_RANKS.map(rank => map.getRankProgress(rank).experiencePerHour),
        ])).toEqual(snapshotRankExp);
    });

    it('returns an empty Outpost Resource Rate path when no Royal Guardian is selected', () => {
        const emptyArmory = new RoyalArmory('royalArmory').init([], 1) as RoyalArmory;
        expect(emptyArmory.selectedRoyalGuardian).toBeUndefined();
        const results = emptyArmory.computeEfficiencyResults(10);
        expect(results.get('Outpost Resource Rate')!.pathUpgrades).toEqual([]);
        expect(results.get('Outpost Resource Rate')!.totalValue).toBe(0);
    });
});
