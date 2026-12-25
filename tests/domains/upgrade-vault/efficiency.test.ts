import { Account } from '../../../data/domain/account';
import { Player } from '../../../data/domain/player';
import { getVaultKillTotal } from '../../../data/domain/player-damage-base';
import { UpgradeVault, VaultUpgBonus } from '../../../data/domain/upgradeVault';
import { lavaLog } from '../../../data/utility';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

describe('Upgrade Vault - efficiency optimizer', () => {
    let upgradeVault: UpgradeVault;
    let account: Account;
    let players: Player[];

    beforeAll(() => {
        const gameData = loadGameDataFromSave('latest');
        upgradeVault = gameData.get('upgradeVault') as UpgradeVault;
        account = gameData.get('account') as Account;
        players = gameData.get('players') as Player[];
        if (!upgradeVault || !account || !players) {
            throw new Error('Required domains not found in save data');
        }
    });

    it('wires account and player scaling inputs via the declared pipeline and matches verified formulas', () => {
        const expectedBranchPow10 = getVaultKillTotal(players, 13);
        const expectedCarrotPow10 = getVaultKillTotal(players, 24);
        const expectedDamageVaultLog = lavaLog(account.damageVaultProgress);
        const expectedFishLog = lavaLog(account.lifetimeFishCaught);

        expect(upgradeVault.totalCoins).toBe(account.totalMoney);
        expect(upgradeVault.knockouts).toBe(account.randomizerMonsterTargetsCompleted);
        expect(upgradeVault.branchKillPow10).toBe(expectedBranchPow10);
        expect(upgradeVault.carrotKillPow10).toBe(expectedCarrotPow10);
        expect(upgradeVault.damageVaultProgressLog).toBe(expectedDamageVaultLog);
        expect(upgradeVault.lifetimeFishCaughtLog).toBe(expectedFishLog);

        const expectedDamageMultiplier =
            (1 + (
                upgradeVault.getBonusForId(15) * account.randomizerMonsterTargetsCompleted
                + upgradeVault.getBonusForId(27) * expectedBranchPow10
                + 0.4 * upgradeVault.getBonusForId(10)
                + upgradeVault.getBonusForId(80)
            ) / 100)
            * (1 + upgradeVault.getBonusForId(41) * expectedDamageVaultLog / 100);
        expect(upgradeVault.calculateDamageMultiplierWithUpgrades()).toBe(expectedDamageMultiplier);

        const expectedBaseDamage =
            upgradeVault.getBonusForId(0) + upgradeVault.getBonusForId(20) * expectedCarrotPow10;
        expect(upgradeVault.calculateBaseDamageWithUpgrades()).toBe(expectedBaseDamage);

        // Verified Class EXP formula from player-experience.ts uses upgrades 3 and 35 (not unverified 39).
        const expectedClassExp =
            upgradeVault.getBonusForId(3) + upgradeVault.getBonusForId(35) * expectedFishLog;
        expect(upgradeVault.calculateClassExpPercentWithUpgrades()).toBe(expectedClassExp);
    });

    it('models Vault Mastery I/II/III multiplicatively across color bands rather than summing them flatly', () => {
        const isolated = new UpgradeVault('upgradeVault').init([], 1) as UpgradeVault;
        isolated.knockouts = 10;
        isolated.branchKillPow10 = 5;
        isolated.carrotKillPow10 = 6;
        isolated.damageVaultProgressLog = 7;
        isolated.lifetimeFishCaughtLog = 8;
        isolated.totalCoins = 1e30;

        for (const upgrade of isolated.bonuses) {
            upgrade.unlocked = true;
            upgrade.level = 0;
        }
        isolated.recalculateUpgrades(isolated.bonuses);

        // With all target rows at level 0, leveling Mastery I/II/III must yield ZERO metric gain (never flat sum).
        const zeroTargetBeforeDmg = isolated.calculateDamageMultiplierWithUpgrades();
        const zeroTargetBeforeBase = isolated.calculateBaseDamageWithUpgrades();
        const zeroTargetBeforeExp = isolated.calculateClassExpPercentWithUpgrades();

        isolated.bonuses[32].setLevel(10);
        isolated.bonuses[61].setLevel(10);
        isolated.bonuses[89].setLevel(10);
        isolated.recalculateUpgrades(isolated.bonuses);

        expect(isolated.calculateDamageMultiplierWithUpgrades()).toBe(zeroTargetBeforeDmg);
        expect(isolated.calculateBaseDamageWithUpgrades()).toBe(zeroTargetBeforeBase);
        expect(isolated.calculateClassExpPercentWithUpgrades()).toBe(zeroTargetBeforeExp);

        // Now level one non-direct row in each Mastery band and confirm exact multiplicative scaling.
        isolated.bonuses[32].setLevel(0);
        isolated.bonuses[61].setLevel(0);
        isolated.bonuses[89].setLevel(0);
        isolated.bonuses[0].setLevel(10);   // Blue band (0..31) — Base Damage
        isolated.bonuses[3].setLevel(10);   // Blue band (0..31) — Class EXP
        isolated.bonuses[15].setLevel(5);   // Blue band (0..31) — Damage Multiplier
        isolated.bonuses[35].setLevel(10);  // Green band (33..60) — Class EXP
        isolated.bonuses[41].setLevel(10);  // Green band (33..60) — Damage Multiplier
        isolated.bonuses[80].setLevel(10);  // Red band (62..88) — Damage Multiplier
        isolated.recalculateUpgrades(isolated.bonuses);

        const baseBeforeM1 = isolated.calculateBaseDamageWithUpgrades();
        const dmgBeforeM1 = isolated.calculateDamageMultiplierWithUpgrades();
        const expBeforeM1 = isolated.calculateClassExpPercentWithUpgrades();

        // Mastery I [32] scales Blue band (0..31) only.
        isolated.bonuses[32].setLevel(10);
        isolated.recalculateUpgrades(isolated.bonuses);
        const mastery1Factor = 1 + isolated.bonuses[32].getBonus(isolated.bonuses) / 100;
        expect(isolated.calculateBaseDamageWithUpgrades()).toBeCloseTo(baseBeforeM1 * mastery1Factor, 10);
        expect(isolated.calculateDamageMultiplierWithUpgrades()).toBeGreaterThan(dmgBeforeM1);
        expect(isolated.calculateClassExpPercentWithUpgrades()).toBeGreaterThan(expBeforeM1);

        // Mastery II [61] scales Green band (33..60: rows 35, 41) only, leaving Blue Base Damage untouched.
        const baseBeforeM2 = isolated.calculateBaseDamageWithUpgrades();
        const dmgBeforeM2 = isolated.calculateDamageMultiplierWithUpgrades();
        const expBeforeM2 = isolated.calculateClassExpPercentWithUpgrades();

        isolated.bonuses[61].setLevel(10);
        isolated.recalculateUpgrades(isolated.bonuses);
        expect(isolated.calculateBaseDamageWithUpgrades()).toBe(baseBeforeM2);
        expect(isolated.calculateDamageMultiplierWithUpgrades()).toBeGreaterThan(dmgBeforeM2);
        expect(isolated.calculateClassExpPercentWithUpgrades()).toBeGreaterThan(expBeforeM2);

        // Mastery III [89] scales Red band (62..88: row 80) only, leaving Base Damage & Class EXP untouched.
        const baseBeforeM3 = isolated.calculateBaseDamageWithUpgrades();
        const dmgBeforeM3 = isolated.calculateDamageMultiplierWithUpgrades();
        const expBeforeM3 = isolated.calculateClassExpPercentWithUpgrades();

        isolated.bonuses[89].setLevel(10);
        isolated.recalculateUpgrades(isolated.bonuses);
        expect(isolated.calculateBaseDamageWithUpgrades()).toBe(baseBeforeM3);
        expect(isolated.calculateClassExpPercentWithUpgrades()).toBe(expBeforeM3);
        expect(isolated.calculateDamageMultiplierWithUpgrades()).toBeGreaterThan(dmgBeforeM3);
    });

    it('recalculates Major Discount [13] for Blue-band costs on simulated copies without mutating live state', () => {
        const simulated = upgradeVault.bonuses.map(u => u.copyUpgrade()) as VaultUpgBonus[];
        const majorDiscount = simulated[13];
        const blueUpgrade = simulated[0];
        const greenUpgrade = simulated[35];

        // Put rows below max level so getCost returns a non-zero purchase quote.
        majorDiscount.setLevel(10);
        blueUpgrade.setLevel(10);
        greenUpgrade.setLevel(5);
        upgradeVault.recalculateUpgrades(simulated);

        const blueCostBefore = blueUpgrade.cost;
        const greenCostBefore = greenUpgrade.cost;

        majorDiscount.setLevel(30);
        upgradeVault.recalculateUpgrades(simulated);

        expect(blueUpgrade.cost).toBeLessThan(blueCostBefore);
        expect(blueUpgrade.getCost(simulated)).toBe(blueUpgrade.cost);
        // Major Discount applies only to the first color band (id < 33).
        expect(greenUpgrade.cost).toBe(greenCostBefore);

        // Live upgradeVault state remains untouched.
        expect(upgradeVault.bonuses[13].level).not.toBe(30);
    });

    it('computes deterministic paths across all 4 goals without mutating live or frozen UpgradeVault state', () => {
        const snapshotLevels = upgradeVault.bonuses.map(u => u.level);
        const snapshotUnlocked = upgradeVault.bonuses.map(u => u.unlocked);
        const snapshotBonuses = upgradeVault.bonuses.map(u => u.bonus);
        const snapshotCosts = upgradeVault.bonuses.map(u => u.cost);
        const snapshotTotalLevel = upgradeVault.totalVaultLevel;
        const snapshotCoins = upgradeVault.totalCoins;

        const firstRun = upgradeVault.computeEfficiencyResults(50);
        const secondRun = upgradeVault.computeEfficiencyResults(50);

        const expectedGoals = [
            'Unlock Path',
            'Vault Damage Multiplier',
            'Vault Base Damage',
            'Vault Class EXP Bonus %',
        ];
        expect(Array.from(firstRun.keys())).toEqual(expectedGoals);
        expect(Array.from(secondRun.keys())).toEqual(expectedGoals);

        const nextLocked = upgradeVault.getNextLockedUpgrade();
        const unlockPath = firstRun.get('Unlock Path')!;
        if (nextLocked) {
            const levelsNeeded = Math.max(0, nextLocked.data.unlock_req - upgradeVault.totalVaultLevel);
            expect(unlockPath.pathUpgrades.length).toBeLessThanOrEqual(levelsNeeded);
        } else {
            expect(unlockPath.pathUpgrades.length).toBe(0);
        }

        // Verify Active Learning [39] is never recommended in Vault Class EXP Bonus %.
        for (const step of firstRun.get('Vault Class EXP Bonus %')!.pathUpgrades) {
            expect(step.upgrade.getId()).not.toBe(39);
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

            for (const step of pathA.pathUpgrades) {
                expect(step.valueIncrease).toBeGreaterThan(0);
                expect(step.resourceCost).toBeGreaterThanOrEqual(0);
            }
        }

        // Verify zero mutation of live UpgradeVault state.
        expect(upgradeVault.bonuses.map(u => u.level)).toEqual(snapshotLevels);
        expect(upgradeVault.bonuses.map(u => u.unlocked)).toEqual(snapshotUnlocked);
        expect(upgradeVault.bonuses.map(u => u.bonus)).toEqual(snapshotBonuses);
        expect(upgradeVault.bonuses.map(u => u.cost)).toEqual(snapshotCosts);
        expect(upgradeVault.totalVaultLevel).toBe(snapshotTotalLevel);
        expect(upgradeVault.totalCoins).toBe(snapshotCoins);

        // Verify copyUpgrade works safely even when upgrade.data is frozen.
        const sample = upgradeVault.bonuses[0].copyUpgrade();
        Object.freeze(sample.data);
        Object.freeze(sample);
        expect(() => sample.copyUpgrade()).not.toThrow();
    });
});
