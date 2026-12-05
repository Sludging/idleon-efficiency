import {
  evaluateStatBreakdown,
  flattenBreakdownContributors,
  groupBreakdownForDisplay,
  SOURCE_SYSTEM_LABELS,
  type StatBreakdown,
} from '../../../data/domain/base/statBreakdown';
import type { Capacity } from '../../../data/domain/capacity';
import type { GoldenFood } from '../../../data/domain/golden-food';
import type { Player } from '../../../data/domain/player';
import { AFK_ACTIVITIES } from '../../../data/domain/player-afk-gains';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import type { Skilling, SkillingSkill } from '../../../data/domain/skilling';
import type { PlayerStatues } from '../../../data/domain/world-1/statues';
import type { Printer } from '../../../data/domain/world-3/construction/printer';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

const skillingSkills: SkillingSkill[] = [
  SkillsIndex.Mining,
  SkillsIndex.Chopping,
  SkillsIndex.Fishing,
  SkillsIndex.Catching,
  SkillsIndex.Worship,
];

const assertBreakdownInvariants = (breakdown: StatBreakdown): void => {
  expect(breakdown.id.trim().length).toBeGreaterThan(0);
  expect(breakdown.name.trim().length).toBeGreaterThan(0);
  expect(Number.isFinite(breakdown.value)).toBe(true);
  expect(breakdown.value).toBe(evaluateStatBreakdown(breakdown.pools));

  const flattened = flattenBreakdownContributors(breakdown);
  const seenIds = new Set<string>();
  for (const contributor of flattened) {
    expect(contributor.id.trim().length).toBeGreaterThan(0);
    expect(seenIds.has(contributor.id)).toBe(false);
    seenIds.add(contributor.id);

    expect(contributor.label.trim().length).toBeGreaterThan(0);
    expect(contributor.label).not.toContain('undefined');
    expect(contributor.label).not.toContain('NaN');
    expect(Number.isFinite(contributor.currentValue)).toBe(true);
    if (contributor.sourceDomain !== undefined) {
      expect(SOURCE_SYSTEM_LABELS[contributor.sourceDomain]).toBeDefined();
    }
  }

  const displayGroups = groupBreakdownForDisplay(breakdown);
  if (breakdown.pools.length > 0) {
    expect(displayGroups.length).toBeGreaterThan(0);
  }
};

describe('Character stat breakdown invariants', () => {
  let players: Player[];
  let skilling: Skilling;
  let printer: Printer;
  let goldenFood: GoldenFood;
  let capacity: Capacity;
  let statues: PlayerStatues[];

  beforeAll(() => {
    const gameData = loadGameDataFromSave('latest');
    players = gameData.get('players') as Player[];
    skilling = gameData.get('skilling') as Skilling;
    printer = gameData.get('printer') as Printer;
    goldenFood = gameData.get('goldenFood') as GoldenFood;
    capacity = gameData.get('capacity') as Capacity;
    statues = gameData.get('statues') as PlayerStatues[];
  });

  it('keeps breakdown totals and contributor metadata valid for every character', () => {
    expect(players.length).toBeGreaterThan(0);

    for (const player of players) {
      const playerStatues = statues[player.playerID]?.statues ?? [];
      const breakdowns: StatBreakdown[] = [
        player.stats.strengthBreakdown,
        player.stats.agilityBreakdown,
        player.stats.wisdomBreakdown,
        player.stats.luckBreakdown,
        player.stats.weaponPowerBreakdown,
        player.stats.defenceBreakdown,
        player.stats.baseAccuracyBreakdown,
        player.stats.accuracyBreakdown,
        player.stats.movementSpeedBreakdown,
        player.stats.dropRateBreakdown,
        player.stats.maxDamageBreakdown,
        player.stats.classExpBreakdown,
        player.stats.baseMultikillBreakdown,
        player.stats.multikillPerTierBreakdown,
        ...AFK_ACTIVITIES.map(activity => player.stats.getAfkGainsBreakdown(activity)),
        player.health.maxHPBreakdown,
        player.health.maxMPBreakdown,
        skilling.getAllEfficienciesBreakdown(player),
        skilling.getAllBaseSkillEfficiencyBreakdown(player),
        ...skillingSkills.map(skill => skilling.getSkillEfficiencyBreakdown(player.playerID, skill)),
        printer.getSampleRateBreakdown(player.playerID),
        goldenFood.getEffectivityBreakdown(player),
        capacity.players[player.playerID].allCapBonusBreakdown,
        ...playerStatues.map(statue => statue.getBonusBreakdown(player)),
      ];

      for (const breakdown of breakdowns) {
        assertBreakdownInvariants(breakdown);
      }
    }
  });

  it('derives character numeric stat getters from their breakdown values', () => {
    for (const player of players) {
      expect(player.stats.strength).toBe(player.stats.strengthBreakdown.value);
      expect(player.stats.agility).toBe(player.stats.agilityBreakdown.value);
      expect(player.stats.wisdom).toBe(player.stats.wisdomBreakdown.value);
      expect(player.stats.luck).toBe(player.stats.luckBreakdown.value);
      expect(player.stats.weaponPower).toBe(player.stats.weaponPowerBreakdown.value);
      expect(player.stats.defence).toBe(player.stats.defenceBreakdown.value);
      expect(player.stats.baseAccuracy).toBe(player.stats.baseAccuracyBreakdown.value);
      expect(player.stats.accuracy).toBe(player.stats.accuracyBreakdown.value);
      expect(player.stats.movementSpeed).toBe(player.stats.movementSpeedBreakdown.value);
      expect(player.stats.dropRateMultiplier).toBe(player.stats.dropRateBreakdown.value);
      expect(player.stats.baseMultikillPercent).toBe(player.stats.baseMultikillBreakdown.value);
      expect(player.stats.multikillPerTierPercent).toBe(player.stats.multikillPerTierBreakdown.value);
      expect(player.health.getMaxHP()).toBe(player.health.maxHPBreakdown.value);
      expect(player.health.getMaxMP()).toBe(player.health.maxMPBreakdown.value);
    }
  });
});
