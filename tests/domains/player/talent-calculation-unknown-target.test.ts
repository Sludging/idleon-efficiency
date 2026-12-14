import type { EnemyData } from '../../../data/domain/enemies';
import type { Player } from '../../../data/domain/player';
import { getTalentCalculationBonus } from '../../../data/domain/player-talent-calculations';
import type { Refinery } from '../../../data/domain/world-3/construction/refinery';

describe('Precision Power refinery-rank calculation (selector 125)', () => {
  const createDataWithRefineryRanks = (rankPerSalt: number): Map<string, unknown> => {
    const salts = Object.fromEntries(
      Array.from({ length: 6 }, (_, index) => [`Refinery${index + 1}`, { rank: rankPerSalt }]),
    );
    return new Map<string, unknown>([
      ['refinery', { salts } as unknown as Refinery],
    ]);
  };

  it('returns 0 when the character has no resolved current target', () => {
    const data = createDataWithRefineryRanks(5);
    const player = {
      currentMonster: undefined,
      stats: { accuracy: 1_000_000 },
    } as unknown as Player;

    expect(getTalentCalculationBonus(data, player, 125)).toBe(0);
  });

  it('returns 0 when the character AFK target is an unrecognized target ID without enemy details', () => {
    const data = createDataWithRefineryRanks(5);
    const player = {
      currentMonster: 'Ore2' as unknown as EnemyData,
      stats: { accuracy: 1_000_000 },
    } as unknown as Player;

    expect(getTalentCalculationBonus(data, player, 125)).toBe(0);
  });

  it('returns total Refinery salt ranks when accuracy meets 2.25x target Defence', () => {
    const data = createDataWithRefineryRanks(5);
    const player = {
      currentMonster: { details: { Defence: 100 } } as unknown as EnemyData,
      stats: { accuracy: 225 },
    } as unknown as Player;

    expect(getTalentCalculationBonus(data, player, 125)).toBe(30);
  });
});
