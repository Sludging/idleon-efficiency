import { buildSnapshot, defaultCompiledPipeline } from '../../../data/domain/idleonData';
import { normalizeCompanionStates } from '../../../data/domain/companions/companionState';
import { Forge } from '../../../data/domain/world-1/forge';
import { lavaFunc } from '../../../data/utility';
import { loadGameDataFromSave, loadTestSave } from '../../utils/cloudsave-loader';

describe('Forge Domain - Ore Capacity (ForgeStats(1))', () => {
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
    }).getDomain<Forge>('forge');
  };

  it('computes ore capacity matching the save slot capacity and capped at 2e9', () => {
    const gameData = loadGameDataFromSave('latest');
    const forge = gameData.get('forge') as Forge;

    // On latest.json, Forge slot 0 holds a full 276,628,493 Copper Ore stack (~276,628,645 capacity).
    expect(forge.oreCapacity).toBeGreaterThanOrEqual(forge.slots[0].ores.count);
    expect(forge.oreCapacity / forge.slots[0].ores.count).toBeCloseTo(1, 3);
    expect(forge.oreCapacity).toBeLessThanOrEqual(2e9);
    expect(forge.oreCapacityBreakdown.value).toBe(forge.oreCapacity);
  });

  it('includes Resource Fund Tab 0 Bonus 5 in base forge ore capacity before account multipliers', () => {
    // Use low Forge capacity level and low Cosmo upgrade so the result stays below the 2e9 cap.
    const buildAtFundedCount = (fundFirstCapacityEntry: boolean) => buildWithOverrides(save => {
      const forgeLv = [...(save.get('ForgeLV') as number[])];
      forgeLv[1] = 1; // base 20 + lavaFunc('add', 10, 10, 1) = 40
      save.addField('ForgeLV', forgeLv);

      const rawHoles = save.get('Holes');
      const holes = (typeof rawHoles === 'string'
        ? JSON.parse(rawHoles)
        : JSON.parse(JSON.stringify(rawHoles))) as number[][];
      holes[6][1] = 0; // Cosmo Beeg_Beeg_Forge level 0 -> 1x
      save.addField('Holes', JSON.stringify(holes));

      const rawResFund = save.get('ResFund');
      const resFund = (typeof rawResFund === 'string'
        ? JSON.parse(rawResFund)
        : JSON.parse(JSON.stringify(rawResFund))) as number[][];
      // Reset tab 0 funded flags so only entry 30 (bonusIndex 5, bonusValue 30) varies.
      resFund[0] = Array.from({ length: 240 }, () => 0);
      if (fundFirstCapacityEntry) {
        resFund[0][30] = 1;
      }
      save.addField('ResFund', typeof rawResFund === 'string' ? JSON.stringify(resFund) : resFund);
    });

    const baseForge = buildAtFundedCount(false);
    const fundedForge = buildAtFundedCount(true);
    const expectedBaseWithoutFund = 20 + lavaFunc('add', 1, 10, 10);

    // Entry 30 adds +30 base forge capacity before all multipliers.
    expect(fundedForge.oreCapacity / baseForge.oreCapacity).toBeCloseTo(
      (expectedBaseWithoutFund + 30) / expectedBaseWithoutFund,
      10,
    );
  });

  it('applies the Smithing Skill Mastery +25% bonus only when Smithing rank > 1 (total Lv >= 200)', () => {
    const buildAtTotalSmithingLevel = (firstCharSmithingLv: number) => buildWithOverrides(save => {
      const forgeLv = [...(save.get('ForgeLV') as number[])];
      forgeLv[1] = 1;
      save.addField('ForgeLV', forgeLv);

      const rawHoles = save.get('Holes');
      const holes = (typeof rawHoles === 'string'
        ? JSON.parse(rawHoles)
        : JSON.parse(JSON.stringify(rawHoles))) as number[][];
      holes[6][1] = 0;
      save.addField('Holes', typeof rawHoles === 'string' ? JSON.stringify(holes) : holes);

      const rawAchieve = save.get('AchieveReg');
      const achieve = (typeof rawAchieve === 'string'
        ? JSON.parse(rawAchieve)
        : [...rawAchieve]) as number[];
      achieve[281] = 0; // Remove Achievement 281 (+50%) so only Rift Smithing +25% varies in this pool.
      save.addField('AchieveReg', typeof rawAchieve === 'string' ? JSON.stringify(achieve) : achieve);

      const charCount = (save.get('playerNames') as string[]).length;
      for (let i = 0; i < charCount; i++) {
        const rawLv0 = save.get(`Lv0_${i}`);
        const lv0 = (typeof rawLv0 === 'string' ? JSON.parse(rawLv0) : [...rawLv0]) as number[];
        lv0[2] = i === 0 ? firstCharSmithingLv : 0; // SkillsIndex.Smithing = 2
        save.addField(`Lv0_${i}`, typeof rawLv0 === 'string' ? JSON.stringify(lv0) : lv0);
      }
    });

    const rank1 = buildAtTotalSmithingLevel(150); // Rank 1 (< 200): should NOT grant ForgeStats(1) +25%
    const rank2 = buildAtTotalSmithingLevel(200); // Rank 2 (>= 200): grants +25%
    expect(rank2.oreCapacity / rank1.oreCapacity).toBeCloseTo(1.25, 10);
  });
});
