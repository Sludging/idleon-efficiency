import { Spelunking, Upgrade } from '../../../data/domain/world-7/spelunking';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

describe('Spelunking shop - efficiency optimizer', () => {
    let spelunking: Spelunking;

    beforeAll(() => {
        spelunking = loadGameDataFromSave('latest').get('spelunking') as Spelunking;
        if (!spelunking) {
            throw new Error('Spelunking domain not found in save data');
        }
    });

    it('matches live Spelunking metrics bit-for-bit on all simulated evaluators', () => {
        expect(spelunking.calculatePersistentPowerWithUpgrades(spelunking.upgrades))
            .toBe(spelunking.persistentPower);
        expect(spelunking.calculateSavedAmberGainWithUpgrades(spelunking.upgrades))
            .toBe(spelunking.savedAmberGainMultiplier);
        expect(spelunking.calculateHourlyRechargeWithUpgrades(spelunking.upgrades))
            .toBe(spelunking.hourlyRecharge);

        for (const stamina of spelunking.stamina) {
            expect(spelunking.calculatePlayerMaxStaminaWithUpgrades(stamina.playerID, spelunking.upgrades))
                .toBe(stamina.maximum);
        }
        const liveBestMaxStamina = Math.max(...spelunking.stamina.map(stamina => stamina.maximum));
        expect(spelunking.calculateMaxStaminaWithUpgrades(spelunking.upgrades))
            .toBe(liveBestMaxStamina);

        expect(spelunking.calculateGrandDiscoveryChancesWithUpgrades(spelunking.upgrades))
            .toEqual(spelunking.grandDiscovery.chances);
        const liveBestGrandChance = Math.max(0, ...spelunking.grandDiscovery.chances);
        expect(spelunking.calculateGrandDiscoveryChanceWithUpgrades(spelunking.upgrades))
            .toBe(liveBestGrandChance);
    });

    it('models Overstim [6], Amber-Track [60], and Maxima-Track [61] dynamically on simulated copies', () => {
        const simulated = spelunking.upgrades.map(upgrade => upgrade.copyUpgrade()) as Upgrade[];

        // Overstim [6] scales Saved Amber Gain when Overstim level >= 1.
        expect(spelunking.overstim.level).toBeGreaterThan(0);
        const amberBeforeOverstim = spelunking.calculateSavedAmberGainWithUpgrades(simulated);
        simulated[6].setLevel(simulated[6].getLevel() + 1);
        spelunking.recalculateUpgrades(simulated);
        expect(spelunking.calculateSavedAmberGainWithUpgrades(simulated)).toBeGreaterThan(amberBeforeOverstim);

        // Amber-Track [60] scales Saved Amber Gain by trackometerLevel.
        expect(spelunking.trackometerLevel).toBeGreaterThan(0);
        const amberBeforeTrack = spelunking.calculateSavedAmberGainWithUpgrades(simulated);
        simulated[60].setLevel(simulated[60].getLevel() + 1);
        spelunking.recalculateUpgrades(simulated);
        expect(spelunking.calculateSavedAmberGainWithUpgrades(simulated)).toBeGreaterThan(amberBeforeTrack);

        // Maxima-Track [61] scales Max Stamina by trackometerLevel.
        const maxStaminaBefore = spelunking.calculateMaxStaminaWithUpgrades(simulated);
        simulated[61].setLevel(simulated[61].getLevel() + 1);
        spelunking.recalculateUpgrades(simulated);
        expect(spelunking.calculateMaxStaminaWithUpgrades(simulated))
            .toBe(maxStaminaBefore + spelunking.trackometerLevel);
    });

    it('permanently excludes Amber Supply Swap [67] from Saved Amber Gain recommendations', () => {
        const results = spelunking.computeEfficiencyResults(50);
        const amberPath = results.get('Saved Amber Gain')!;
        expect(amberPath.pathUpgrades.length).toBeGreaterThan(0);
        for (const step of amberPath.pathUpgrades) {
            expect(step.upgrade.getId()).not.toBe(67);
        }

        // Even when Upgrade 67 is unlocked at level 0 on an isolated clone, it must never be recommended
        // and unlocking/buying it must preserve the exact relative ranking of other Amber upgrades.
        const clone = Object.assign(Object.create(Object.getPrototypeOf(spelunking)), spelunking) as Spelunking;
        clone.upgrades = spelunking.upgrades.map(upgrade => upgrade.copyUpgrade()) as Upgrade[];
        clone.upgrades[67].setLevel(0);
        clone.recalculateUpgrades(clone.upgrades);
        const pathWithoutSwap = clone.computeEfficiencyResults(25).get('Saved Amber Gain')!;
        expect(pathWithoutSwap.pathUpgrades.some(step => step.upgrade.getId() === 67)).toBe(false);

        const amberBeforeSwap = clone.calculateSavedAmberGainWithUpgrades(clone.upgrades);
        clone.upgrades[67].setLevel(1);
        clone.recalculateUpgrades(clone.upgrades);
        expect(clone.calculateSavedAmberGainWithUpgrades(clone.upgrades)).toBe(amberBeforeSwap * 15);
        const pathWithSwap = clone.computeEfficiencyResults(25).get('Saved Amber Gain')!;
        expect(pathWithSwap.pathUpgrades.map(step => [step.upgrade.getId(), step.upgrade.getLevel()]))
            .toEqual(pathWithoutSwap.pathUpgrades.map(step => [step.upgrade.getId(), step.upgrade.getLevel()]));
    });

    it('never recommends locked (-1) upgrades across all 5 goals', () => {
        const lockedIds = new Set(spelunking.upgrades.filter(u => u.level === -1).map(u => u.index));
        expect(lockedIds.size).toBeGreaterThan(0);
        for (const upgrade of spelunking.upgrades) {
            expect(upgrade.isUnlocked()).toBe(upgrade.level !== -1);
        }

        const results = spelunking.computeEfficiencyResults(50);
        for (const path of results.values()) {
            for (const step of path.pathUpgrades) {
                expect(lockedIds.has(step.upgrade.getId())).toBe(false);
                expect(step.upgrade.isUnlocked()).toBe(true);
            }
        }
    });

    it('computes deterministic paths across all 5 goals without mutating live or frozen state', () => {
        const snapshotLevels = spelunking.upgrades.map(u => u.level);
        const snapshotSourceBonuses = spelunking.upgrades.map(u => u.sourceBonus);
        const snapshotNextCosts = spelunking.upgrades.map(u => u.nextCost);
        const snapshotOwnedAmber = spelunking.ownedAmber;

        // Freeze every upgrade and its data plus the upgrades array to guarantee zero mutation.
        const frozenClone = Object.assign(Object.create(Object.getPrototypeOf(spelunking)), spelunking) as Spelunking;
        frozenClone.upgrades = spelunking.upgrades.map(upgrade => {
            const copy = upgrade.copyUpgrade();
            Object.freeze(copy.data);
            return Object.freeze(copy);
        });
        Object.freeze(frozenClone.upgrades);
        Object.freeze(frozenClone);

        const firstRun = frozenClone.computeEfficiencyResults(40);
        const secondRun = frozenClone.computeEfficiencyResults(40);

        const expectedGoals = [
            'Persistent POW',
            'Saved Amber Gain',
            'Max Stamina',
            'Stamina Recharge / Hour',
            'Grand Discovery Chance',
        ];
        expect(Array.from(firstRun.keys())).toEqual(expectedGoals);
        expect(Array.from(secondRun.keys())).toEqual(expectedGoals);

        for (const goal of expectedGoals) {
            const pathA = firstRun.get(goal)!;
            const pathB = secondRun.get(goal)!;

            expect(pathA.goal).toBe(goal);
            expect(pathA.pathUpgrades.length).toBeGreaterThan(0);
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
                expect(step.upgrade.getCostType()).toBe('amber');
            }
        }

        // Verify live spelunking state was never mutated.
        expect(spelunking.upgrades.map(u => u.level)).toEqual(snapshotLevels);
        expect(spelunking.upgrades.map(u => u.sourceBonus)).toEqual(snapshotSourceBonuses);
        expect(spelunking.upgrades.map(u => u.nextCost)).toEqual(snapshotNextCosts);
        expect(spelunking.ownedAmber).toBe(snapshotOwnedAmber);
    });
});
