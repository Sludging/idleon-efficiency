import { Cooking } from '../../../data/domain/world-4/cooking';
import { RoyalArmory } from '../../../data/domain/world-6/royalArmory/royalArmory';
import { JellyOperator } from '../../../data/domain/world-7/jellyOperator';
import { Spelunking, Upgrade } from '../../../data/domain/world-7/spelunking';
import { SushiStation } from '../../../data/domain/world-7/sushi';
import { Player } from '../../../data/domain/player';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import { loadGameDataFromSave, loadTestSave } from '../../utils/cloudsave-loader';

/**
 * Mirrors native `_customBlock_Spelunk("ShopUpgCost", index, 0)` from
 * `docs/game-snippets/spelunking/Spelunk.1.24.js` in exact operation order.
 */
function nativeShopUpgCost(
    upgrade: Upgrade,
    level: number,
    talentDiscount: number,
    mealDiscount: number,
    retention: number,
): number {
    let spelunkyDN = talentDiscount
        * mealDiscount
        * (10 + level)
        * retention
        * upgrade.data.costBase
        * Math.pow(9.5, upgrade.data.column)
        * Math.pow(6.3, upgrade.data.x2);
    if (52 <= upgrade.index) {
        spelunkyDN = 1e7 * spelunkyDN;
    }
    if (66 <= upgrade.index) {
        spelunkyDN = 1e9 * spelunkyDN;
    }
    return level === -1
        ? spelunkyDN
        : 0.25 * spelunkyDN * Math.pow(upgrade.data.costIncrement, level)
            + (Math.pow(level, 2) + 5 * level);
}

describe('Spelunking shop upgrade cost verification', () => {
    let spelunking: Spelunking;
    let talentDiscount: number;
    let mealDiscount: number;
    let retention: number;

    beforeAll(() => {
        const gameData = loadGameDataFromSave('latest');
        const rawSave = loadTestSave('latest');
        spelunking = gameData.get('spelunking') as Spelunking;
        const players = gameData.get('players') as Player[];
        const royalArmory = gameData.get('royalArmory') as RoyalArmory;
        const cooking = gameData.get('cooking') as Cooking;
        const sushi = gameData.get('sushi') as SushiStation;
        const jellyOperator = gameData.get('jellyOperator') as JellyOperator;
        const playerNames = rawSave.get('playerNames') as string[];

        let maxTalent235 = 0;
        for (const player of players) {
            maxTalent235 = Math.max(maxTalent235, player.getTalentBonusAtInputs(235, player.finalTalentInputs));
        }
        talentDiscount = 1 / (1 + Math.max(0, maxTalent235 * royalArmory.getTotalRoyalStatueLevels()) / 100);

        const firstPlayer = players.find(player => player.playerName === playerNames[0])!;
        const firstPlayerSpelunkingLv = firstPlayer.skills.get(SkillsIndex.Spelunking)!.level;
        const mealLevelScale = Math.max(1, Math.min(2, 1 + Math.floor(firstPlayerSpelunkingLv / 50)));
        mealDiscount = 1 / (1 + cooking.getMealBonusForKey('SplkUpg') * mealLevelScale / 100);

        retention = Math.max(
            0.1,
            1 - (Math.max(sushi.getBonusFromIndex(6), sushi.getBonusFromIndex(27))
                + jellyOperator.getObstructionBonus(22)) / 100,
        );
    });

    it('matches native ShopUpgCost bit-for-bit across every unlocked and locked upgrade on latest save', () => {
        const unlockedUpgrades = spelunking.upgrades.filter(u => u.unlocked);
        const lockedUpgrades = spelunking.upgrades.filter(u => !u.unlocked);
        expect(unlockedUpgrades.length).toBeGreaterThan(0);
        expect(lockedUpgrades.length).toBeGreaterThan(0);

        for (const upgrade of spelunking.upgrades) {
            const expected = nativeShopUpgCost(
                upgrade,
                upgrade.level,
                talentDiscount,
                mealDiscount,
                retention,
            );

            expect(upgrade.getCost()).toMatchLiveGameWithDetails(expected, {
                tolerance: 0,
                context: `Upgrade ${upgrade.index} (${upgrade.data.name}) at level ${upgrade.level}`,
            });
            expect(upgrade.nextCost).toBe(expected);
            expect(upgrade.getCost(upgrade.level)).toBe(expected);
            expect(upgrade.getCost(spelunking.upgrades)).toBe(expected);

            // Also check the next level cost for every unlocked upgrade.
            if (upgrade.unlocked) {
                const expectedNext = nativeShopUpgCost(
                    upgrade,
                    upgrade.level + 1,
                    talentDiscount,
                    mealDiscount,
                    retention,
                );
                expect(upgrade.getCost(upgrade.level + 1)).toBe(expectedNext);
            }
        }
    });

    it('applies exact tier thresholds (<52, 52..65, >=66) and discount inputs', () => {
        const sampleIndices = [0, 51, 52, 65, 66, 67];
        const customInputs = {
            talentDiscount: 1 / (1 + 420 / 100),
            mealDiscount: 1 / (1 + 85 * 2 / 100),
            retention: 0.35,
        };

        for (const index of sampleIndices) {
            const copy = spelunking.upgrades[index].copyUpgrade();
            copy.prepareCostQuotes(customInputs);

            for (const level of [-1, 0, 1, 12]) {
                const expected = nativeShopUpgCost(
                    copy,
                    level,
                    customInputs.talentDiscount,
                    customInputs.mealDiscount,
                    customInputs.retention,
                );
                expect(copy.getCost(level)).toBe(expected);
            }
        }

        // Verify tier step ratios directly by comparing against base-tier calculation.
        const upgrade51 = spelunking.upgrades[51].copyUpgrade();
        const upgrade52 = spelunking.upgrades[52].copyUpgrade();
        const upgrade66 = spelunking.upgrades[66].copyUpgrade();
        const unitInputs = { talentDiscount: 1, mealDiscount: 1, retention: 1 };
        upgrade51.prepareCostQuotes(unitInputs);
        upgrade52.prepareCostQuotes(unitInputs);
        upgrade66.prepareCostQuotes(unitInputs);

        expect(upgrade51.getCost(-1)).toBe(
            9 * upgrade51.data.costBase * Math.pow(9.5, upgrade51.data.column) * Math.pow(6.3, upgrade51.data.x2),
        );
        expect(upgrade52.getCost(-1)).toBe(
            1e7 * (9 * upgrade52.data.costBase * Math.pow(9.5, upgrade52.data.column) * Math.pow(6.3, upgrade52.data.x2)),
        );
        expect(upgrade66.getCost(-1)).toBe(
            1e9 * (1e7 * (9 * upgrade66.data.costBase * Math.pow(9.5, upgrade66.data.column) * Math.pow(6.3, upgrade66.data.x2))),
        );
    });

    it('matches getCostForNextNLevels() and getCostToMax() against direct level summation', () => {
        for (const upgrade of spelunking.upgrades) {
            // Verify getCostForNextNLevels(10) and cached costNext10.
            const remaining = upgrade.remainingCap;
            const count10 = remaining === undefined ? 10 : Math.min(10, remaining);
            let expectedNext10 = 0;
            for (let offset = 0; offset < count10; offset++) {
                expectedNext10 += nativeShopUpgCost(
                    upgrade,
                    upgrade.level + offset,
                    talentDiscount,
                    mealDiscount,
                    retention,
                );
            }
            expect(upgrade.getCostForNextNLevels(10)).toBe(expectedNext10);
            expect(upgrade.costNext10).toBe(expectedNext10);

            // Verify getCostToMax() and cached costToMax.
            const costToMax = upgrade.getCostToMax();
            expect(upgrade.costToMax).toBe(costToMax);
            if (remaining === undefined) {
                expect(costToMax).toBeUndefined();
                continue;
            }
            if (remaining === 0) {
                expect(costToMax).toBe(0);
                continue;
            }

            let expectedToMax = 0;
            for (let offset = 0; offset < remaining; offset++) {
                expectedToMax += nativeShopUpgCost(
                    upgrade,
                    upgrade.level + offset,
                    talentDiscount,
                    mealDiscount,
                    retention,
                );
            }
            if (expectedToMax === 0) {
                expect(costToMax).toBe(0);
            } else {
                const relativeDiff = Math.abs(costToMax! - expectedToMax) / expectedToMax;
                expect(relativeDiff).toBeLessThan(1e-12);
            }
        }
    });
});
