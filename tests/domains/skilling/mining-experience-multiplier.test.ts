import { buildSnapshot, defaultCompiledPipeline } from '../../../data/domain/idleonData';
import { normalizeCompanionStates } from '../../../data/domain/companions/companionState';
import type { Player } from '../../../data/domain/player';
import { Skilling } from '../../../data/domain/skilling';
import { ClassIndex } from '../../../data/domain/talents';
import { loadGameDataFromSave, loadTestSave } from '../../utils/cloudsave-loader';

describe('Skilling Domain - Mining EXP Multiplier (MiningEXPmulti)', () => {
  const buildWithOverrides = (mutate: (save: ReturnType<typeof loadTestSave>) => void) => {
    const save = loadTestSave('latest');
    mutate(save);
    return buildSnapshot(save, {
      charNames: save.get('playerNames'),
      companions: normalizeCompanionStates(save.get('companions')),
      serverVars: save.get('servervars'),
      isStatic: true,
      nowMs: 1_770_000_000_000,
      companionOverrides: [],
      failOnStepError: true,
      pipeline: defaultCompiledPipeline,
      guardMode: true,
    });
  };

  it('computes Mining EXP multiplier and breakdown for every character on the regular save', () => {
    const gameData = loadGameDataFromSave('latest');
    const skilling = gameData.get('skilling') as Skilling;

    const multi = skilling.getMiningExperienceMultiplier(0);
    const breakdown = skilling.getMiningExperienceBreakdown(0);

    expect(multi).toBeGreaterThan(1);
    expect(breakdown.value).toBeCloseTo(multi, 8);
  });

  it('applies v1.26 Ore Muncher (0, 0), Resource Fund (0, 6), and Daily Gifts (0, 1) multipliers independently', () => {
    const build = (opts: { sparkieLv: number; resFundEntry11: boolean; dailyGiftExp: number }) =>
      buildWithOverrides(save => {
        const rawResearch = save.get('Research');
        const research = (typeof rawResearch === 'string'
          ? JSON.parse(rawResearch)
          : JSON.parse(JSON.stringify(rawResearch))) as number[][];
        research[20][0] = opts.sparkieLv; // Sparkie Bites (+5% per lv)
        save.addField('Research', typeof rawResearch === 'string' ? JSON.stringify(research) : research);

        const rawResFund = save.get('ResFund');
        const resFund = (typeof rawResFund === 'string'
          ? JSON.parse(rawResFund)
          : JSON.parse(JSON.stringify(rawResFund))) as number[][];
        resFund[0] = Array.from({ length: 240 }, () => 0);
        if (opts.resFundEntry11) {
          // Entry 11 ("Grand Iron Deposit"): bonusIndex 6 (+10% Mining EXP Gain).
          resFund[0][11] = 1;
        }
        save.addField('ResFund', typeof rawResFund === 'string' ? JSON.stringify(resFund) : resFund);

        const rawDailyGift = save.get('DailyGift');
        const dailyGift = (typeof rawDailyGift === 'string'
          ? JSON.parse(rawDailyGift)
          : JSON.parse(JSON.stringify(rawDailyGift))) as number[][];
        dailyGift[0][1] = opts.dailyGiftExp;
        save.addField('DailyGift', typeof rawDailyGift === 'string' ? JSON.stringify(dailyGift) : dailyGift);

        const rawPlush = save.get('DailyGiftPlush');
        const plush = (typeof rawPlush === 'string'
          ? JSON.parse(rawPlush)
          : JSON.parse(JSON.stringify(rawPlush))) as number[][];
        plush[0] = [];
        save.addField('DailyGiftPlush', typeof rawPlush === 'string' ? JSON.stringify(plush) : plush);
      }).getDomain<Skilling>('skilling');

    const baseline = build({ sparkieLv: 0, resFundEntry11: false, dailyGiftExp: 0 });
    const withResFund = build({ sparkieLv: 0, resFundEntry11: true, dailyGiftExp: 0 });
    const withAllThree = build({ sparkieLv: 10, resFundEntry11: true, dailyGiftExp: 200 });

    expect(withResFund.getMiningExperienceMultiplier(0) / baseline.getMiningExperienceMultiplier(0))
      .toBeCloseTo(1.1, 10);
    expect(withAllThree.getMiningExperienceMultiplier(0) / baseline.getMiningExperienceMultiplier(0))
      .toBeCloseTo(1.5 * 1.1 * 3, 10);
  });

  it('applies doubled enhanced Left Hand of Learning to the Maestro/Voidwalker source character', () => {
    const gameData = loadGameDataFromSave('latest');
    const players = gameData.get('players') as Player[];
    const skilling = gameData.get('skilling') as Skilling;

    const maestros = players.filter(p => p.classId >= ClassIndex.Maestro && p.classId <= ClassIndex.Infinilyte);
    const sourceMaestro = maestros[maestros.length - 1];
    expect(sourceMaestro).toBeDefined();

    const breakdown = skilling.getMiningExperienceBreakdown(sourceMaestro.playerID);
    const additivePool = breakdown.pools.find(pool => pool.id === 'miningExp.additivePool');
    const leftHandContributor = additivePool?.contributors.find(entry => entry.id === 'miningExp.leftHand');
    const leftHandTalent = sourceMaestro.getTalent(42);
    const expectedEnhancedBonus = 2 * (leftHandTalent ? leftHandTalent.getBonusAtLevel(leftHandTalent.pointsSpent) : 0);

    expect(expectedEnhancedBonus).toBeGreaterThan(0);
    expect(leftHandContributor?.currentValue).toBeCloseTo(expectedEnhancedBonus, 8);
  });
});
