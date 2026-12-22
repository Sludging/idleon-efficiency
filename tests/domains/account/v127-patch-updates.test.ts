import { buildArcadeBonusTableRows } from '../../../components/world-2/arcade/arcadeBonusTableData';
import { buildSnapshot, defaultCompiledPipeline } from '../../../data/domain/idleonData';
import { normalizeCompanionStates } from '../../../data/domain/companions/companionState';
import { EventShop } from '../../../data/domain/eventShop';
import { Player } from '../../../data/domain/player';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import { Skilling } from '../../../data/domain/skilling';
import { OreMunchers } from '../../../data/domain/world-1/oreMunchers';
import { Arcade } from '../../../data/domain/world-2/arcade';
import { IslandExpeditions } from '../../../data/domain/world-2/islandExpedition';
import { CapeVine } from '../../../data/domain/world-4/capeVine';
import { Gaming } from '../../../data/domain/world-5/gaming';
import { KingRatImport } from '../../../data/domain/world-5/gaming/imports';
import { Sailing } from '../../../data/domain/world-5/sailing/sailing';
import { RoyalArmory } from '../../../data/domain/world-6/royalArmory/royalArmory';
import { CoralKid } from '../../../data/domain/world-7/coralKid';
import { Gallery } from '../../../data/domain/world-7/gallery';
import { LegendTalents } from '../../../data/domain/world-7/legendTalents';
import { ResearchGrid } from '../../../data/domain/world-7/research';
import { number2letter, number2letterArray } from '../../../data/utility';
import { loadTestSave } from '../../utils/cloudsave-loader';
import { getTargetPlayer } from '../../utils/target-player';

const cloneField = <T>(raw: unknown): T =>
  (typeof raw === 'string' ? JSON.parse(raw) : JSON.parse(JSON.stringify(raw))) as T;

const setField = (save: ReturnType<typeof loadTestSave>, key: string, value: unknown): void => {
  const original = save.get(key);
  save.addField(key, typeof original === 'string' ? JSON.stringify(value) : value);
};

const runSnapshot = (mutate?: (save: ReturnType<typeof loadTestSave>) => void) => {
  const save = loadTestSave('latest');
  if (mutate) mutate(save);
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

describe('Game Patch v1.27 — Regression Coverage', () => {
  it('exposes the full 157-character Number2Letter table from WikiBot for Event Shop indices 68-72', () => {
    expect(number2letterArray).toHaveLength(157);
    expect(number2letter(0)).toBe('_');
    expect(number2letter(52)).toBe('Z');
    expect(number2letter(53)).toBe('肥');
    expect(number2letter(68)).toBe('筍');
    expect(number2letter(69)).toBe('白');
    expect(number2letter(70)).toBe('発');
    expect(number2letter(71)).toBe('癒');
    expect(number2letter(72)).toBe('痛');
    expect(number2letter(156)).toBe('蔵');
  });

  it('wires Event Shop 68-72, Research Grid K2 (210), Verisimilitude caps, xmasEvent5 card, and Statewide Propaganda', () => {
    const baseline = runSnapshot(save => {
      // Ensure baseline has none of Event Shop 68-72, K2=0, xmasEvent5=0, and lower artifact tiers.
      const opt = cloneField<(number | string)[]>(save.get('OptLacc'));
      opt[311] = String(opt[311] ?? '').replace(/[筍白発癒痛]/g, '');
      setField(save, 'OptLacc', opt);

      const research = cloneField<number[][]>(save.get('Research'));
      research[0][210] = 0;
      setField(save, 'Research', research);

      const sailing = cloneField<number[][]>(save.get('Sailing'));
      sailing[3][19] = 6;
      sailing[3][31] = 6;
      sailing[3][34] = 6;
      setField(save, 'Sailing', sailing);

      const cards = cloneField<Record<string, number>>(save.get('Cards0'));
      delete cards.xmasEvent5;
      setField(save, 'Cards0', cards);

      // Ensure nametag index 1 has 5 copies so Nametag Opus (Event Shop 72) is observable.
      const spelunk = cloneField<number[][]>(save.get('Spelunk'));
      if (Array.isArray(spelunk[17]) && spelunk[17].length > 1) {
        spelunk[17][1] = 5;
      }
      setField(save, 'Spelunk', spelunk);
    });

    const upgraded = runSnapshot(save => {
      const opt = cloneField<(number | string)[]>(save.get('OptLacc'));
      opt[311] = `${String(opt[311] ?? '').replace(/[筍白発癒痛]/g, '')}筍白発癒痛`;
      setField(save, 'OptLacc', opt);

      const research = cloneField<number[][]>(save.get('Research'));
      research[0][210] = 4;
      setField(save, 'Research', research);

      const sailing = cloneField<number[][]>(save.get('Sailing'));
      sailing[3][19] = 7;
      sailing[3][31] = 7;
      sailing[3][34] = 7;
      setField(save, 'Sailing', sailing);

      const cards = cloneField<Record<string, number>>(save.get('Cards0'));
      cards.xmasEvent5 = 60; // 4+ stars -> non-zero passive Class EXP
      setField(save, 'Cards0', cards);

      const spelunk = cloneField<number[][]>(save.get('Spelunk'));
      if (Array.isArray(spelunk[17]) && spelunk[17].length > 1) {
        spelunk[17][1] = 5;
      }
      setField(save, 'Spelunk', spelunk);
    });

    // Event Shop 68-72 ownership
    const upgEventShop = upgraded.getDomain<EventShop>('eventShop');
    for (const index of [68, 69, 70, 71, 72]) {
      expect(upgEventShop.isBonusOwned(index)).toBe(true);
    }

    // Ore Munchers: Research Grid K2 (210) multiplies expPerHour, Event Shop 70 divides cost reduction by 3
    const baseOM = baseline.getDomain<OreMunchers>('oreMunchers');
    const upgOM = upgraded.getDomain<OreMunchers>('oreMunchers');
    const upgResearch = upgraded.getDomain<ResearchGrid>('research');
    const k2Bonus = upgResearch.getBonusForId(210);
    expect(k2Bonus).toBeGreaterThanOrEqual(100);
    expect(upgOM.expPerHour / baseOM.expPerHour).toBeCloseTo(1 + k2Bonus / 100, 10);
    expect(upgOM.getTotalCostReduction(0)).toBeCloseTo(
      Math.max(0.001, baseOM.getTotalCostReduction(0) / 3),
      10,
    );
    expect(baseOM.getCostReductionSources(0).eventShopLilSackOwned).toBe(false);
    expect(baseOM.getCostReductionSources(0).eventShopDivisor).toBe(1);
    expect(upgOM.getCostReductionSources(0).eventShopLilSackOwned).toBe(true);
    expect(upgOM.getCostReductionSources(0).eventShopDivisor).toBe(3);

    // Mining Efficiency: Event Shop 68 adds a 2x multiplier in mining.levelMulti
    const basePlayer = getTargetPlayer(baseline.getDomain<Player[]>('players'));
    const upgPlayer = getTargetPlayer(upgraded.getDomain<Player[]>('players'));
    const baseMiningBreakdown = baseline.getDomain<Skilling>('skilling').getSkillEfficiencyBreakdown(basePlayer.playerID, SkillsIndex.Mining);
    const upgMiningBreakdown = upgraded.getDomain<Skilling>('skilling').getSkillEfficiencyBreakdown(upgPlayer.playerID, SkillsIndex.Mining);
    const walkContributors = (pools: typeof upgMiningBreakdown.pools): typeof upgMiningBreakdown.pools[number]['contributors'][number][] =>
      pools.flatMap(p => [...p.contributors, ...walkContributors(p.subPools ?? [])]);
    const findMiningShop68 = (breakdown: typeof upgMiningBreakdown) =>
      walkContributors(breakdown.pools).find(c => c.id === 'mining.eventShop68');
    expect(findMiningShop68(baseMiningBreakdown)?.currentValue).toBe(1);
    expect(findMiningShop68(upgMiningBreakdown)?.currentValue).toBe(2);
    expect(upgMiningBreakdown.value).toBeGreaterThan(baseMiningBreakdown.value * 2);

    // Cape Vine: Event Shop 69 adds +1 Golden Vine slot
    const baseCapeVine = baseline.getDomain<CapeVine>('capeVine');
    const upgCapeVine = upgraded.getDomain<CapeVine>('capeVine');
    expect(upgCapeVine.getGoldenSlotCount()).toBe(baseCapeVine.getGoldenSlotCount() + 1);
    expect(upgCapeVine.eventShopGoldenSlot).toBe(true);

    // Gallery: Event Shop 72 lifts 5-copy nametag stack multiplier from 2.5 to 3.0
    const baseGallery = baseline.getDomain<Gallery>('gallery');
    const upgGallery = upgraded.getDomain<Gallery>('gallery');
    const baseNametag1 = baseGallery.nametags.find(n => n.index === 1)!;
    const upgNametag1 = upgGallery.nametags.find(n => n.index === 1)!;
    expect(baseGallery.nametagOpusOwned).toBe(false);
    expect(upgGallery.nametagOpusOwned).toBe(true);
    expect(baseNametag1.stackMultiplier).toBe(2.5);
    expect(upgNametag1.stackMultiplier).toBe(3);

    // Sailing Verisimilitude caps (level 7): Obsidian (7 pts), Shim Lantern (8x), Dreamcatcher (+1 chest -> 7)
    const baseLegend = baseline.getDomain<LegendTalents>('legendTalents');
    const upgLegend = upgraded.getDomain<LegendTalents>('legendTalents');
    expect(upgLegend.pointsOwned).toBe(baseLegend.pointsOwned + 1);

    const baseIsland = baseline.getDomain<IslandExpeditions>('islandExpeditions');
    const upgIsland = upgraded.getDomain<IslandExpeditions>('islandExpeditions');
    expect(upgIsland.shimmer.bonuses[0].bonusMultiplier).toBe(8);
    expect(baseIsland.shimmer.bonuses[0].bonusMultiplier).toBe(7);

    const baseSailing = baseline.getDomain<Sailing>('sailing');
    const upgSailing = upgraded.getDomain<Sailing>('sailing');
    expect(upgSailing.maxChests).toBe(baseSailing.maxChests + 1);

    // Player Experience: Gud EXP Stamp is multiplicative and xmasEvent5 adds passive Class EXP
    const walkNestedContributors = (
      contributors: readonly (typeof upgPlayer.stats.classExpBreakdown.pools[number]['contributors'][number])[],
    ): (typeof upgPlayer.stats.classExpBreakdown.pools[number]['contributors'][number])[] =>
      contributors.flatMap(c => [c, ...walkNestedContributors(c.components ?? [])]);
    const walkExpContributors = (pools: typeof upgPlayer.stats.classExpBreakdown.pools): typeof upgPlayer.stats.classExpBreakdown.pools[number]['contributors'][number][] =>
      pools.flatMap(p => [
        ...walkNestedContributors(p.contributors),
        ...walkExpContributors(p.subPools ?? []),
      ]);
    const expContributors = walkExpContributors(upgPlayer.stats.classExpBreakdown.pools);
    const stampContributor = expContributors.find(c => c.id === 'stamp-class-exp');
    expect(stampContributor?.operation).toBe('multiply');

    const xmasContributor = expContributors.find(c => c.id === 'card-xmas-event');
    expect(xmasContributor?.currentValue).toBeGreaterThan(0);

    // Gaming King Rat Token breakdown uses Palette 36 (Magenta), not 34
    const kingRat = upgraded.getDomain<Gaming>('gaming').getImport(8) as KingRatImport;
    const paletteContributor = kingRat.tokensPerHourBreakdown.pools
      .flatMap(p => p.contributors)
      .find(c => c.id === 'kingTokens.palette36');
    expect(paletteContributor).toBeDefined();

    // Coral Kid 4th upgrade display omits the old erroneous 1 + prefix
    const coralKid = upgraded.getDomain<CoralKid>('coralKid');
    const upgrade3 = coralKid.coralKidBonuses[3];
    const divLv = 100;
    expect(upgrade3.getMinorLinkSkillMultiplier(divLv)).toBeCloseTo(
      ((1 + upgrade3.getBonus() / 100) * divLv) / (60 + divLv),
      10,
    );

    // Royal Armory Statewide Propaganda reads Royal Armory upgrade 77 (not Spelunking 77)
    const armory = upgraded.getDomain<RoyalArmory>('royalArmory');
    expect(armory.rankExperienceBonuses.selectedRankExperienceBonus).toBe(armory.getUpgradeBonus(77));
  });

  it('scales Omega Ball Arcade bonuses with Companion 178 (Guppy) at Lv0 (6x), Lv1 (7x), and Lv2 (8x)', () => {
    const getOmegaBonus = (guppyLevel: 0 | 1 | 2) => {
      const snap = runSnapshot(save => {
        const comps = (cloneField<{ id: number; level: number }[]>(save.get('companions'))).filter(
          c => c.id !== 178 && c.id !== 27,
        );
        if (guppyLevel > 0) {
          comps.push({ id: 178, level: guppyLevel });
        }
        save.addField('companions', comps);
      });
      const arcade = snap.getDomain<Arcade>('arcade');
      return arcade.bonuses[39].getBonus(false, 102);
    };

    const lv0 = getOmegaBonus(0);
    const lv1 = getOmegaBonus(1);
    const lv2 = getOmegaBonus(2);
    expect(lv1 / lv0).toBeCloseTo(7 / 6, 10);
    expect(lv2 / lv0).toBeCloseTo(8 / 6, 10);
  });

  it('parses Omega Balls from OptLacc[625] and builds Arcade table rows for gold, cosmic (101), and omega (102) steps', () => {
    const snap = runSnapshot(save => {
      const opt = cloneField<(number | string)[]>(save.get('OptLacc'));
      opt[625] = 17;
      setField(save, 'OptLacc', opt);

      const arcadeUpg = cloneField<number[]>(save.get('ArcadeUpg'));
      arcadeUpg[0] = 50;
      arcadeUpg[1] = 100;
      arcadeUpg[2] = 101;
      arcadeUpg[3] = 102;
      setField(save, 'ArcadeUpg', arcadeUpg);
    });

    const arcade = snap.getDomain<Arcade>('arcade');
    expect(arcade.omegaBalls).toBe(17);

    const rows = buildArcadeBonusTableRows(arcade.bonuses.slice(0, 4), 0, []);
    expect(rows[0]).toMatchObject({
      isMaxLevel: false,
      nextStepCurrency: 'gold',
      levelText: '50 / 100',
      maxBonus: arcade.bonuses[0].getBonus(true, 100).toString(),
    });
    expect(rows[1]).toMatchObject({
      isMaxLevel: false,
      nextStepCurrency: 'cosmic',
      levelText: '100 / 101',
      cost: 5,
      costToMax: 5,
      maxBonus: arcade.bonuses[1].getBonus(true, 101).toString(),
    });
    expect(rows[2]).toMatchObject({
      isMaxLevel: false,
      nextStepCurrency: 'omega',
      levelText: '101 / 102',
      cost: 2,
      costToMax: 2,
      maxBonus: arcade.bonuses[2].getBonus(true, 102).toString(),
    });
    expect(rows[3]).toMatchObject({
      isMaxLevel: true,
      nextStepCurrency: 'omega',
      levelText: '102 / 102',
      maxBonus: arcade.bonuses[3].getBonus(true, 102).toString(),
    });
  });
});
