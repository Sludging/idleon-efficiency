import { DailyGifts } from '../../../data/domain/dailyGifts';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
  type ExtractionResults,
} from '../../utils/live-game-data-loader';

const saveName = 'latest';
const extractionResultsName = 'daily-gifts-data.json';

describe('Daily Gifts Domain - Calculations', () => {
  let extractionResults: ExtractionResults;
  let dailyGifts: DailyGifts;

  beforeAll(() => {
    extractionResults = loadExtractionResults(extractionResultsName);
    validateExtractionHealth(extractionResults);
    const gameData = loadGameDataFromSave(saveName);
    dailyGifts = gameData.get('dailyGifts') as DailyGifts;
  });

  it.each([
    { setIndex: 0, bonusIndex: 0, key: 'mining_eff_total', label: 'Mining Efficiency' },
    { setIndex: 0, bonusIndex: 1, key: 'mining_exp_total', label: 'Mining EXP' },
    { setIndex: 0, bonusIndex: 2, key: 'ore_cap_total', label: 'Ore Carry Capacity' },
    { setIndex: 0, bonusIndex: 3, key: 'mining_afk_total', label: 'Mining AFK Gain' },
  ])('matches live Mining set $label bonus total', ({ setIndex, bonusIndex, key, label }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(dailyGifts.getBonusTotal(setIndex, bonusIndex)).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Daily Gifts set ${setIndex} ${label} bonus total`,
    });
  });

  it.each([
    { plushieIndex: 0, level: 0, key: 'plushie_0_lv0' },
    { plushieIndex: 1, level: 1, key: 'plushie_1_lv1' },
  ])('matches live plushie ownership for plushie $plushieIndex level $level', ({ plushieIndex, level, key }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(Number(dailyGifts.isPlushieOwned(plushieIndex, level))).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Daily Gifts plushie ${plushieIndex} level ${level} ownership`,
    });
  });

  it('parses calendar claims, week rollover, double-gift countdown, and excludes the decoy code', () => {
    expect(dailyGifts.claimedDaysTotal).toBeGreaterThanOrEqual(0);
    expect(dailyGifts.getDaysUntilDoubleGift()).toBeGreaterThanOrEqual(1);
    expect(dailyGifts.getDaysUntilDoubleGift()).toBeLessThanOrEqual(3);
    expect(dailyGifts.getRedeemableCodes().every(code => code.data.code !== 'QPZRYUIOG')).toBe(true);

    // Same-week snapshot vs next-week rollover (7 days later resets stale claims to unclaimed).
    const atSaveTime = dailyGifts.getCalendarState(dailyGifts.savedGlobalTime);
    expect(atSaveTime.weekClaims).toHaveLength(7);
    const nextWeek = dailyGifts.getCalendarState(dailyGifts.savedGlobalTime + 7 * 86400);
    expect(nextWeek.isCurrentWeek).toBe(false);
    expect(nextWeek.claimedToday).toBe(false);
    expect(nextWeek.weekClaims.every(claimed => !claimed)).toBe(true);
  });

  it('maps in-game plushie rarity labels and builds bonus breakdowns matching set totals', () => {
    expect(dailyGifts.plushies.map(p => [p.data.name, p.rarityLabel])).toEqual([
      ['Mushie', 'Common'],
      ['Shroom', 'Rare'],
      ['Coco', 'Rare'],
      ['Mashed', 'Unique'],
      ['Moonmoon', 'Legendary'],
    ]);

    const miningSet = dailyGifts.sets[0];
    for (const bonusMeta of miningSet.data.bonuses) {
      const breakdown = miningSet.getBonusBreakdown(bonusMeta.index);
      const expected = bonusMeta.formatType === 'multi'
        ? 1 + miningSet.getBonusTotal(bonusMeta.index) / 100
        : miningSet.getBonusTotal(bonusMeta.index);
      expect(breakdown.value).toBeCloseTo(expected, 6);
      if (bonusMeta.formatType === 'pct') {
        expect(breakdown.pools[0].kind).toBe('addPercent');
        expect(breakdown.pools[0].percentMode).toBe('raw');
        expect(breakdown.pools[0].contributors.every(c => c.operation === 'addPercent')).toBe(true);
      }
    }
  });
});
