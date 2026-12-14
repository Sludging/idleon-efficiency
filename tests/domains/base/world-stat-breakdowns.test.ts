import {
  flattenBreakdownContributors,
  groupBreakdownForDisplay,
  SOURCE_SYSTEM_LABELS,
  type StatBreakdown,
} from '../../../data/domain/base/statBreakdown';
import type { Player } from '../../../data/domain/player';
import type { AnvilWrapper } from '../../../data/domain/world-1/anvil';
import type { Orion } from '../../../data/domain/world-1/orion';
import type { Alchemy } from '../../../data/domain/world-2/alchemy/alchemy';
import type { Arcade } from '../../../data/domain/world-2/arcade';
import type { Poppy } from '../../../data/domain/world-2/poppy';
import type { Votes } from '../../../data/domain/world-2/votes';
import type { Bubba } from '../../../data/domain/world-3/bubba';
import type { Printer } from '../../../data/domain/world-3/construction/printer';
import type { Refinery } from '../../../data/domain/world-3/construction/refinery';
import type { Equinox } from '../../../data/domain/world-3/equinox';
import type { Worship } from '../../../data/domain/world-3/worship';
import type { Breeding } from '../../../data/domain/world-4/breeding';
import type { Cooking } from '../../../data/domain/world-4/cooking';
import type { Lab } from '../../../data/domain/world-4/lab';
import type { Divinity } from '../../../data/domain/world-5/divinity';
import type { Gaming } from '../../../data/domain/world-5/gaming';
import type { KingRatImport } from '../../../data/domain/world-5/gaming/imports';
import type { Hole } from '../../../data/domain/world-5/hole/hole';
import { Villager } from '../../../data/domain/world-5/hole/villager';
import { Well } from '../../../data/domain/world-5/hole/well';
import {
  buildAccountArtifactFindBreakdown,
  buildBoatArtifactFindBreakdown,
  buildBoatArtifactFindSummaryBreakdown,
  selectBestArtifactFindPlayer,
} from '../../../data/domain/world-5/sailing/artifactChance';
import type { Sailing } from '../../../data/domain/world-5/sailing/sailing';
import type { Farming } from '../../../data/domain/world-6/farming';
import type { Sneaking } from '../../../data/domain/world-6/sneaking';
import type { Summoning } from '../../../data/domain/world-6/summoning';
import type { CoralReef } from '../../../data/domain/world-7/coralReef';
import type { Gallery } from '../../../data/domain/world-7/gallery';
import type { JellyOperator } from '../../../data/domain/world-7/jellyOperator';
import type { Minehead } from '../../../data/domain/world-7/minehead';
import type { ResearchGrid } from '../../../data/domain/world-7/research';
import type { Spelunking } from '../../../data/domain/world-7/spelunking';
import type { SushiStation } from '../../../data/domain/world-7/sushi';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';

const assertBreakdownMetadata = (breakdown: StatBreakdown): void => {
  expect(breakdown.id.trim().length).toBeGreaterThan(0);
  expect(breakdown.name.trim().length).toBeGreaterThan(0);
  expect(Number.isFinite(breakdown.value)).toBe(true);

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

describe('World 1 to World 7 stat breakdowns', () => {
  let gameData: Map<string, any>;
  let players: Player[];

  beforeAll(() => {
    gameData = loadGameDataFromSave('latest');
    players = gameData.get('players') as Player[];
  });

  it('keeps contributor labels, IDs, and source domains valid across World 1 to World 3 domains', () => {
    const anvil = gameData.get('anvil') as AnvilWrapper;
    const orion = gameData.get('orion') as Orion;
    const alchemy = gameData.get('alchemy') as Alchemy;
    const arcade = gameData.get('arcade') as Arcade;
    const votes = gameData.get('votes') as Votes;
    const poppy = gameData.get('poppy') as Poppy;
    const printer = gameData.get('printer') as Printer;
    const refinery = gameData.get('refinery') as Refinery;
    const worship = gameData.get('worship') as Worship;
    const equinox = gameData.get('equinox') as Equinox;
    const bubba = gameData.get('bubba') as Bubba;

    const breakdowns: StatBreakdown[] = [
      ...Object.values(anvil.playerAnvils).flatMap(playerAnvil => [
        playerAnvil.anvilSpeedBreakdown,
        playerAnvil.smithingExpBreakdown,
      ]),
      orion.getFeatherRateBreakdown(),
      alchemy.vialBonusMultiplierBreakdown,
      alchemy.prismaticMultiplierBreakdown,
      ...alchemy.liquids.map(liquid => liquid.capacityBreakdown),
      arcade.getGoldBallGainBreakdown(),
      votes.getBonusMultiplierBreakdown(),
      poppy.getFishPerCatchBreakdown(),
      printer.printingTotalBoostBreakdown,
      refinery.speedBreakdown,
      refinery.polymerizationSpeedBreakdown,
      ...worship.playerData.flatMap(entry => [
        entry.chargeRateBreakdown,
        entry.maxChargeBreakdown,
      ]),
      ...worship.totemInfo.map(totem => totem.getSoulRewardsBreakdown()),
      equinox.bar.rateBreakdown,
      bubba.getMeatSliceRateBreakdown(),
    ];

    expect(breakdowns.length).toBeGreaterThan(0);
    for (const breakdown of breakdowns) {
      assertBreakdownMetadata(breakdown);
    }
  });

  it('keeps contributor labels, IDs, and source domains valid across World 4 to World 7 domains', () => {
    const lab = gameData.get('lab') as Lab;
    const breeding = gameData.get('breeding') as Breeding;
    const cooking = gameData.get('cooking') as Cooking;
    const hole = gameData.get('hole') as Hole;
    const gaming = gameData.get('gaming') as Gaming;
    const kingRat = gaming.getImport(8) as KingRatImport;
    const sailing = gameData.get('sailing') as Sailing;
    const divinity = gameData.get('divinity') as Divinity;
    const farming = gameData.get('farming') as Farming;
    const sneaking = gameData.get('sneaking') as Sneaking;
    const summoning = gameData.get('summoning') as Summoning;
    const spelunking = gameData.get('spelunking') as Spelunking;
    const coralReef = gameData.get('coralReef') as CoralReef;
    const gallery = gameData.get('gallery') as Gallery;
    const sushi = gameData.get('sushi') as SushiStation;
    const minehead = gameData.get('minehead') as Minehead;
    const jellyOperator = gameData.get('jellyOperator') as JellyOperator;
    const research = gameData.get('research') as ResearchGrid;

    const villagerRateBreakdowns = hole.villagers
      .flatMap(villager => villager.characterRates)
      .filter(rate => rate.breakdown.pools.length > 0)
      .map(rate => rate.breakdown);
    const studyRateBreakdowns = hole.studies
      .map(study => study.rateBreakdown)
      .filter((breakdown): breakdown is StatBreakdown => breakdown !== null);
    const wellSedimentBreakdowns = hole.well.sediments
      .map(sediment => sediment.bucketRateBreakdown)
      .filter((breakdown): breakdown is StatBreakdown => breakdown !== null);

    const breakdowns: StatBreakdown[] = [
      ...players.map(player => lab.getPlayerLineWidthBreakdown(player.playerID)),
      breeding.breedabilitySpeedBreakdown,
      breeding.eggIncubationSpeedBreakdown,
      breeding.shinySpeedBreakdown,
      breeding.shinySpeedWithSilkrodeBreakdown,
      breeding.shinySpeedWithoutStarSignBreakdown,
      breeding.petDamageBreakdown,
      cooking.mastery.experienceStatBreakdown,
      ...villagerRateBreakdowns,
      hole.studyRateBreakdown,
      ...studyRateBreakdowns,
      hole.lamp.wishesPerDayBreakdown,
      ...wellSedimentBreakdowns,
      hole.gambit.gambitPointsMultiBreakdown,
      gaming.garden.growthSpeedMultiplierBreakdown,
      gaming.garden.nonPlantBitsMultiplierBreakdown,
      gaming.palette.bonusLuckBreakdown,
      kingRat.tokensPerHourBreakdown,
      ...sailing.boats.map(boat => boat.getSpeedBreakdown({ starSignEquipped: true, silkRodeEquipped: false, includeCaptain: false })),
      ...(players.length > 0
        ? sailing.boats.map(boat => buildBoatArtifactFindBreakdown(gameData, boat.index, players[0]))
        : []),
      sailing.captainExpMultiplierBreakdown,
      ...divinity.playerInfo.flatMap(info => [
        info.expPerHourBreakdown,
        info.pointsPerHourBreakdown,
      ]),
      farming.growthRateBreakdown,
      farming.getAccountCropEvolutionBreakdown(true, false),
      farming.getAccountOGChanceBreakdown(true, false),
      farming.getAccountCropQuantityBreakdown(),
      farming.getLandRankExpBreakdown(),
      farming.magicBeansFromDepotBreakdown,
      farming.stickerOddsMultiplierBreakdown,
      ...sneaking.players.flatMap(ninja => [
        ninja.stealthBreakdown,
        ninja.jadeGainBreakdown,
        ninja.sneakingExpBreakdown,
      ]),
      summoning.allEssenceMultiplierBreakdown,
      ...summoning.summonEssences
        .filter(essence => essence.unlocked && essence.displayEssence)
        .map(essence => essence.generationBreakdown),
      spelunking.persistentPowerBreakdown,
      spelunking.savedAmberGainBreakdown,
      spelunking.hourlyRechargeBreakdown,
      coralReef.dailyCoralGainBreakdown,
      ...(players.length > 0 ? [gallery.getBonusMultiplierBreakdown(players[0])] : []),
      sushi.getFuelPerHourBreakdown(),
      sushi.getFuelCapacityBreakdown(),
      sushi.getBucksPerHourBreakdown(),
      minehead.baseDamageBreakdown,
      minehead.currencyGainBreakdown,
      jellyOperator.bloodcellGainBreakdown,
      jellyOperator.xpPerHitBreakdown,
      research.allBonusMultiplierBreakdown,
      research.production.expMultiplierBreakdown,
      research.production.expPerHourBreakdown,
      research.production.insightMultiplierBreakdown,
      research.production.kaleidoscopeBoostBreakdown,
      research.offlineGains.breakdown,
      research.lensOwnership.totalBreakdown,
      research.lensOwnership.capacityBreakdown,
      research.shapeOwnership.countBreakdown,
      research.discoveryAllowance.dailyAllocationBreakdown,
      research.discoveryAllowance.minimumRollBreakdown,
      research.discoveryAllowance.maximumRollBreakdown,
      research.points.earnedBreakdown,
    ];

    expect(breakdowns.length).toBeGreaterThan(0);
    for (const breakdown of breakdowns) {
      assertBreakdownMetadata(breakdown);
    }
  });

  it('matches independent native live-game results for migrated breakdowns', () => {
    const orion = gameData.get('orion') as Orion;
    const poppy = gameData.get('poppy') as Poppy;
    const bubba = gameData.get('bubba') as Bubba;
    const equinox = gameData.get('equinox') as Equinox;
    const breeding = gameData.get('breeding') as Breeding;
    const hole = gameData.get('hole') as Hole;
    const sushi = gameData.get('sushi') as SushiStation;

    const orionResults = loadExtractionResults('orion-feather-rate-data.json');
    validateExtractionHealth(orionResults);
    expect(orion.getFeatherRateBreakdown().value).toMatchLiveGame(
      getExtractedValue(orionResults, 'feather_rate'),
      0,
    );

    const poppyResults = loadExtractionResults('poppy-fish-per-catch-data.json');
    validateExtractionHealth(poppyResults);
    expect(poppy.getFishPerCatchBreakdown().value).toMatchLiveGame(
      getExtractedValue(poppyResults, 'fish_per_catch'),
      0,
    );

    const bubbaResults = loadExtractionResults('bubba-meat-slice-rate-data.json');
    validateExtractionHealth(bubbaResults);
    expect(bubba.getMeatSliceRateBreakdown().value).toMatchLiveGame(
      getExtractedValue(bubbaResults, 'meat_slice_rate'),
      0,
    );

    const equinoxResults = loadExtractionResults('equinox-rate-data.json');
    validateExtractionHealth(equinoxResults);
    expect(equinox.bar.rateBreakdown.value).toMatchLiveGame(
      getExtractedValue(equinoxResults, 'equinox_bar_rate'),
      0,
    );

    const petDamageResults = loadExtractionResults('breeding-pet-damage-data.json');
    validateExtractionHealth(petDamageResults);
    expect(breeding.petDamageBreakdown.value).toMatchLiveGame(
      getExtractedValue(petDamageResults, 'pet_damage_multiplier'),
      0,
    );

    const holePart4Results = loadExtractionResults('hole-part4-public-outputs-data.json');
    validateExtractionHealth(holePart4Results);
    expect(hole.lamp.wishesPerDayBreakdown.value).toMatchLiveGame(
      getExtractedValue(holePart4Results, 'lamp_wishes_per_day'),
      0,
    );
    if (hole.well.buckets[0]?.rateBreakdown) {
      expect(hole.well.buckets[0].rateBreakdown.value).toMatchLiveGame(
        getExtractedValue(holePart4Results, 'well_bucket_0_rate'),
        0,
      );
    }

    const sushiResults = loadExtractionResults('sushi-station-calculations-data.json');
    validateExtractionHealth(sushiResults);
    expect(sushi.getBucksPerHourBreakdown().value).toMatchLiveGame(
      getExtractedValue(sushiResults, 'sushi_bucks_per_hour'),
      0,
    );
    expect(sushi.getFuelPerHourBreakdown().value).toMatchLiveGame(
      getExtractedValue(sushiResults, 'sushi_fuel_per_hour'),
      0,
    );
    expect(sushi.getFuelCapacityBreakdown().value).toMatchLiveGame(
      getExtractedValue(sushiResults, 'sushi_fuel_capacity'),
      0,
    );
  });

  it('tracks selected loadouts, per-plot formulas, and multi-bucket sums cleanly', () => {
    const farming = gameData.get('farming') as Farming;
    const sailing = gameData.get('sailing') as Sailing;
    const hole = gameData.get('hole') as Hole;

    // Farming Seed 6 cycle duration scales with plot growthRate so UI countdowns match domain stages.
    const seed6 = farming.seeds.find(seed => seed.index === 6);
    if (seed6) {
      expect(seed6.getFullCycleGrowthTime(12.5)).toBe(25200 * 12.5);
    }

    // Farming summary breakdowns respond to Star Sign and Silkrode toggles.
    if (farming.farmingLevel >= 2 && farming.starSignEvoUnlocked) {
      const noSignEvo = farming.getAccountCropEvolutionBreakdown(false, false);
      const withSignEvo = farming.getAccountCropEvolutionBreakdown(true, false);
      const withSilkrodeEvo = farming.getAccountCropEvolutionBreakdown(true, true);
      expect(withSignEvo.value).toBeGreaterThan(noSignEvo.value);
      expect(withSilkrodeEvo.value).toBeGreaterThan(withSignEvo.value);
    }

    // Sailing Boat Speed breakdowns respond to Star Sign and Silkrode toggles.
    if (sailing.boats.length > 0 && sailing.starSignUnlocked) {
      const boat = sailing.boats[0];
      const noSignSpeed = boat.getSpeedBreakdown({ starSignEquipped: false, silkRodeEquipped: false, includeCaptain: false });
      const withSignSpeed = boat.getSpeedBreakdown({ starSignEquipped: true, silkRodeEquipped: false, includeCaptain: false });
      const withSilkrodeSpeed = boat.getSpeedBreakdown({ starSignEquipped: true, silkRodeEquipped: true, includeCaptain: false });
      expect(withSignSpeed.value).toBeGreaterThan(noSignSpeed.value);
      expect(withSilkrodeSpeed.value).toBeGreaterThan(withSignSpeed.value);
    }

    // Plot base crop roll and harvest min/max breakdowns match both displayed bounds.
    if (farming.farmPlots.length > 0) {
      const plot = farming.farmPlots[0];
      expect(plot.getBaseCropRollBreakdown('min').value).toBe(plot.possibleBaseQtyToCollectMin);
      expect(plot.getBaseCropRollBreakdown('max').value).toBe(plot.possibleBaseQtyToCollectMax);
      expect(plot.getHarvestQuantityBreakdown('min').value).toBe(plot.getMinQuantityToCollect());
      expect(plot.getHarvestQuantityBreakdown('max').value).toBe(plot.getMaxQuantityToCollect());
    }

    // Well sediment breakdown aggregates unlocked assigned buckets separately from live-game parity.
    for (const sediment of hole.well.sediments) {
      const assignedBuckets = hole.well.buckets.filter(
        bucket => bucket.unlocked && bucket.sedimentIndex === sediment.index,
      );
      if (assignedBuckets.length === 0) {
        expect(sediment.bucketRateBreakdown).toBeNull();
        continue;
      }
      expect(sediment.bucketRateBreakdown).not.toBeNull();
      const expectedSum = assignedBuckets.reduce((sum, bucket) => sum + (bucket.rate ?? 0), 0);
      expect(sediment.bucketRateBreakdown!.value).toMatchLiveGame(expectedSum, 0);

      const contributorIds = flattenBreakdownContributors(sediment.bucketRateBreakdown!).map(c => c.id);
      const hasGold = assignedBuckets.some(bucket => bucket.goldBucket);
      const hasStandard = assignedBuckets.some(bucket => !bucket.goldBucket);
      expect(contributorIds.some(id => id.includes('.goldBuckets'))).toBe(hasGold);
      expect(contributorIds.some(id => id.includes('.standardBuckets'))).toBe(hasStandard);
    }

    // Well sediment breakdown is unavailable when any unlocked bucket lacks an assignment.
    const unassignedWell = new Well();
    unassignedWell.buckets[0].unlocked = true;
    unassignedWell.buckets[0].sedimentIndex = null;
    unassignedWell.prepare(hole, 0, 0, 0);
    for (const sediment of unassignedWell.sediments) {
      expect(sediment.bucketRate).toBeNull();
      expect(sediment.bucketRateBreakdown).toBeNull();
    }
  });

  it('keeps shared and entity-specific summary breakdowns mathematically equal across Divinity, Hole Villagers, Sailing, and Breeding', () => {
    const divinity = gameData.get('divinity') as Divinity;
    const hole = gameData.get('hole') as Hole;
    const breeding = gameData.get('breeding') as Breeding;
    const players = gameData.get('players') as Player[];

    expect(flattenBreakdownContributors(divinity.sharedExpMultiplierBreakdown).length).toBeGreaterThan(10);
    expect(flattenBreakdownContributors(divinity.sharedPointsMultiplierBreakdown).length).toBeGreaterThan(10);
    for (const info of divinity.playerInfo) {
      expect(info.expPerHourSummaryBreakdown.value).toMatchLiveGame(info.expPerHourBreakdown.value);
      expect(info.pointsPerHourSummaryBreakdown.value).toMatchLiveGame(info.pointsPerHourBreakdown.value);
      expect(flattenBreakdownContributors(info.pointsPerHourSummaryBreakdown).length).toBeLessThan(6);
    }

    for (const villager of hole.villagers) {
      for (const rate of villager.characterRates) {
        expect(rate.villagerSummaryBreakdown.value).toMatchLiveGame(rate.breakdown.value);
        expect(flattenBreakdownContributors(rate.villagerSummaryBreakdown).length).toBeLessThan(12);
        expect(flattenBreakdownContributors(rate.sharedBreakdown).length).toBeGreaterThan(15);
      }
    }

    const bestArtifactPlayer = selectBestArtifactFindPlayer(players)!;
    const accountArtifactFind = buildAccountArtifactFindBreakdown(gameData, bestArtifactPlayer);
    const boat0Summary = buildBoatArtifactFindSummaryBreakdown(gameData, 0, bestArtifactPlayer);
    const boat0Full = buildBoatArtifactFindBreakdown(gameData, 0, bestArtifactPlayer);
    expect(flattenBreakdownContributors(accountArtifactFind).length).toBeGreaterThan(20);
    expect(flattenBreakdownContributors(boat0Summary).length).toBeLessThan(6);
    expect(boat0Summary.value).toMatchLiveGame(boat0Full.value);

    for (const [starSign, silkrode] of [[true, false], [true, true], [false, false]] as const) {
      expect(breeding.getShinySpeedBreakdown(starSign, silkrode).value)
        .toBe(breeding.getShinySpeed(starSign, silkrode));
      expect(breeding.getBreedingSpeedBreakdown(starSign, silkrode).value)
        .toBe(breeding.getBreedingSpeed(starSign, silkrode));
    }
  });

  it('keeps shared account breakdowns invariant when entity-specific inputs change', () => {
    const cloneInstance = <T extends object>(source: T, overrides: Partial<T> = {}): T =>
      Object.assign(Object.create(Object.getPrototypeOf(source)), source, overrides);

    const sailing = gameData.get('sailing') as Sailing;
    const divinity = gameData.get('divinity') as Divinity;
    const bestArtifactPlayer = selectBestArtifactFindPlayer(players)!;

    // Sailing: toggling boat 0's Research upgrade multiplier changes boat 0's totals
    // without changing the shared account Artifact Find breakdown.
    const accountBreakdownBefore = buildAccountArtifactFindBreakdown(gameData, bestArtifactPlayer);
    const accountBefore = accountBreakdownBefore.value;
    const boat0SummaryBefore = buildBoatArtifactFindSummaryBreakdown(gameData, 0, bestArtifactPlayer);
    const boat0Before = boat0SummaryBefore.value;
    expect(flattenBreakdownContributors(accountBreakdownBefore).some(c => /research105/i.test(c.id))).toBe(false);
    expect(flattenBreakdownContributors(boat0SummaryBefore).some(c => c.id === 'sailing.arti.boat.research105')).toBe(true);
    expect(flattenBreakdownContributors(buildBoatArtifactFindBreakdown(gameData, 0, bestArtifactPlayer)).some(c => c.id === 'sailing.arti.boatResearch105')).toBe(true);
    const nextResearchBonus = sailing.boats[0].daveyJonesResearchBonus === 3 ? 1 : 3;
    const clonedBoat0 = cloneInstance(sailing.boats[0], {
      daveyJonesResearchBonus: nextResearchBonus,
      daveyJonesBonus: sailing.daveyJonesAccountBonus * nextResearchBonus,
    });
    const clonedSailing = cloneInstance(sailing, {
      boats: [clonedBoat0, ...sailing.boats.slice(1)],
    });
    const sailingData = new Map(gameData);
    sailingData.set('sailing', clonedSailing);
    const accountAfter = buildAccountArtifactFindBreakdown(sailingData, bestArtifactPlayer).value;
    const boat0SummaryAfter = buildBoatArtifactFindSummaryBreakdown(sailingData, 0, bestArtifactPlayer).value;
    const boat0FullAfter = buildBoatArtifactFindBreakdown(sailingData, 0, bestArtifactPlayer).value;
    expect(accountAfter).toBe(accountBefore);
    expect(boat0SummaryAfter).not.toBe(boat0Before);
    expect(boat0SummaryAfter).toMatchLiveGame(boat0FullAfter);

    // Divinity: changing player 0's talent modifier inputs (Shared Beliefs) and Post Office bonus
    // changes player 0's totals without changing the shared Divinity Points or EXP breakdowns.
    expect(flattenBreakdownContributors(divinity.sharedPointsMultiplierBreakdown).some(c => c.id.includes('talent505'))).toBe(false);
    expect(flattenBreakdownContributors(divinity.sharedExpMultiplierBreakdown).some(c => c.id.includes('talent506'))).toBe(false);
    expect(flattenBreakdownContributors(divinity.playerInfo[0].pointsPerHourSummaryBreakdown).some(c => c.id === 'divinity.pts.summary.talent505')).toBe(true);
    expect(flattenBreakdownContributors(divinity.playerInfo[0].expPerHourSummaryBreakdown).some(c => c.id === 'divinity.exp.summary.talent506')).toBe(true);
    const sharedPtsBefore = divinity.sharedPointsMultiplierBreakdown.value;
    const sharedExpBefore = divinity.sharedExpMultiplierBreakdown.value;
    const p0PtsBefore = divinity.playerInfo[0].pointsPerHourSummaryBreakdown.value;
    const p0ExpBefore = divinity.playerInfo[0].expPerHourSummaryBreakdown.value;
    const clonedDivinity = cloneInstance(divinity, {
      playerInfo: divinity.playerInfo.map(info => cloneInstance(info)),
      pointsPerHourByPlayerIndex: [...divinity.pointsPerHourByPlayerIndex],
    });
    const clonedPlayer0 = cloneInstance(players[0], {
      finalTalentInputs: {
        ...players[0].finalTalentInputs,
        equipmentTalentLevels: players[0].finalTalentInputs.equipmentTalentLevels + 50,
      },
      getPostOfficeBonus: (key: string) =>
        key === '22c' ? players[0].getPostOfficeBonus(key) + 100 : players[0].getPostOfficeBonus(key),
    });
    clonedDivinity.updateRates({
      players: [clonedPlayer0, ...players.slice(1)],
      coralKid: gameData.get('coralKid'),
      coralReef: gameData.get('coralReef'),
      gems: gameData.get('gems'),
      companions: gameData.get('companions'),
      hole: gameData.get('hole'),
      sneaking: gameData.get('sneaking'),
      sailing: gameData.get('sailing'),
      alchemy: gameData.get('alchemy'),
      legendTalents: gameData.get('legendTalents'),
      sushi: gameData.get('sushi'),
      skilling: gameData.get('skilling'),
      achievements: gameData.get('achievements'),
      bribes: gameData.get('bribes'),
      guild: gameData.get('guild'),
      taskboard: gameData.get('taskboard'),
      arcade: gameData.get('arcade'),
      cooking: gameData.get('cooking'),
      statues: gameData.get('statues'),
      sigils: gameData.get('sigils'),
      rift: gameData.get('rift'),
      equipmentSets: gameData.get('equipmentSets'),
      votes: gameData.get('votes'),
      upgradeVault: gameData.get('upgradeVault'),
      stamps: gameData.get('stamps'),
    });
    expect(clonedDivinity.sharedPointsMultiplierBreakdown.value).toBe(sharedPtsBefore);
    expect(clonedDivinity.sharedExpMultiplierBreakdown.value).toBe(sharedExpBefore);
    expect(clonedDivinity.playerInfo[0].pointsPerHourSummaryBreakdown.value).not.toBe(p0PtsBefore);
    expect(clonedDivinity.playerInfo[0].expPerHourSummaryBreakdown.value).not.toBe(p0ExpBefore);
    expect(clonedDivinity.playerInfo[0].pointsPerHourSummaryBreakdown.value)
      .toMatchLiveGame(clonedDivinity.playerInfo[0].pointsPerHourBreakdown.value);
    expect(clonedDivinity.playerInfo[0].expPerHourSummaryBreakdown.value)
      .toMatchLiveGame(clonedDivinity.playerInfo[0].expPerHourBreakdown.value);

    // Hole Villagers: varying character statue bonuses changes only the character's summary & full rate,
    // keeps the shared breakdown invariant, and preserves the account-multiplier floor at 1x.
    const villager = new Villager(0, 'Polonai', 'Explorer of the Hole');
    villager.opals = 50;
    villager.level = 15;
    villager.purchasedExpUpgrade = 1;
    const baseSharedInputs = {
      opalExp: 100,
      earlyExplorerExpUpgrade: 0,
      cosmoFountainPercent: 0,
      enthusiasmPerTen: 10,
      compassPercent: 0,
      legendPercent: 0,
      pristinePercent: 0,
      companionBonus: 0,
      jarPercent: 0,
      eventShopOwned: false,
      lorePercent: 0,
      bundleBonus: 0,
      exoticPercent: 0,
      arcadePercent: 0,
      grimoirePercent: 0,
      arcanePercent: 0,
      equalSpreadPercent: 0,
      bravery: 0,
      justice: 0,
      wisdom: 0,
      slabItemsMeasurement: 0,
      contentedCreator: 0,
      enhancedMajik: 0,
      gloomieSchematic: 0,
      gloomieCardPercent: 0,
      bell: 0,
      tomeMeasurement: 0,
      summoningPercent: 0,
      vaultPercent: 0,
    };
    villager.prepareCharacterRates(
      [
        { playerId: 0, playerName: 'Alpha', statueBonus: 200 },
        { playerId: 1, playerName: 'Beta', statueBonus: -50 },
      ],
      baseSharedInputs,
    );
    const [alphaRate, betaRate] = villager.characterRates;
    expect(flattenBreakdownContributors(alphaRate.sharedBreakdown).some(c => c.id === 'villager.statue')).toBe(false);
    expect(flattenBreakdownContributors(alphaRate.villagerSummaryBreakdown).some(c => c.id === 'villager.statue')).toBe(true);
    expect(alphaRate.sharedBreakdown.value).toBe(betaRate.sharedBreakdown.value);
    expect(alphaRate.villagerSummaryBreakdown.value).toBeCloseTo(alphaRate.breakdown.value, 10);
    expect(betaRate.villagerSummaryBreakdown.value).toBeCloseTo(betaRate.breakdown.value, 10);
    expect(alphaRate.villagerSummaryBreakdown.value).toBeGreaterThan(betaRate.villagerSummaryBreakdown.value);
    // Floor at 1x prevents negative statueBonus (-50%) from dropping accountMultiplier below 1
    // and exposes the floor adjustment on the Multipliers display group.
    expect(betaRate.villagerSummaryBreakdown.value).toBeCloseTo(villager.calculateExpRate(betaRate.inputs), 10);
    expect(betaRate.villagerSummaryBreakdown.value).toBeGreaterThan(0);
    const betaMultiGroup = groupBreakdownForDisplay(betaRate.villagerSummaryBreakdown).find(g => g.id === 'multipliers')!;
    expect(betaMultiGroup.softcapApplied).toBe(true);
    expect(betaMultiGroup.preSoftcapValue).toBeCloseTo(0.5, 10);
    expect(betaMultiGroup.postSoftcapValue).toBe(1);
    expect(betaMultiGroup.transformLabel).toBe('Account Multiplier Floor');
  });
});
