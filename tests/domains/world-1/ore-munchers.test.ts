import { Companion, getCompanionActiveBonus } from '../../../data/domain/companions';
import { normalizeCompanionStates } from '../../../data/domain/companions/companionState';
import type { Compass } from '../../../data/domain/compass';
import type { Grimoire } from '../../../data/domain/grimoire';
import { buildSnapshot, defaultCompiledPipeline } from '../../../data/domain/idleonData';
import type { Tesseract } from '../../../data/domain/tesseract';
import { Arcade } from '../../../data/domain/world-2/arcade';
import { OreMunchers } from '../../../data/domain/world-1/oreMunchers';
import { loadGameDataFromSave, loadTestSave } from '../../utils/cloudsave-loader';
import {
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
  type ExtractionResults,
} from '../../utils/live-game-data-loader';

const saveName = 'latest';
const extractionResultsName = 'ore-munchers-data.json';

describe('Ore Munchers Domain - Calculations', () => {
  let extractionResults: ExtractionResults;
  let gameData: Map<string, any>;
  let oreMunchers: OreMunchers;

  beforeAll(() => {
    extractionResults = loadExtractionResults(extractionResultsName);
    validateExtractionHealth(extractionResults);
    gameData = loadGameDataFromSave(saveName);
    oreMunchers = gameData.get('oreMunchers') as OreMunchers;
  });

  it('validates Companion 179 Ore Muncher EXP parameter', () => {
    const companions = gameData.get('companions') as Companion[];
    const liveValue = getExtractedValue(extractionResults, 'companion_179');
    expect(getCompanionActiveBonus(companions, 179)).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'Companion 179 Ore Muncher EXP bonus',
    });
  });

  it('validates Arcade 76 Ore Muncher EXP parameter', () => {
    const arcade = gameData.get('arcade') as Arcade;
    const liveValue = getExtractedValue(extractionResults, 'arcade_76');
    expect(arcade.bonuses[76].getBonus()).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'Arcade bonus 76 Ore Muncher EXP bonus',
    });
  });

  it('matches live EXP per AFK hour', () => {
    const liveValue = getExtractedValue(extractionResults, 'exp_per_hour');
    expect(oreMunchers.expPerHour).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'Ore Munchers EXP per AFK hour',
    });
  });

  it('matches live cost reduction per rank', () => {
    const liveValue = getExtractedValue(extractionResults, 'cost_redux_per_rank');
    expect(oreMunchers.getCostReductionPerRank()).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'Ore Munchers cost reduction per rank',
    });
  });

  it.each([
    { muncherIndex: 0, key: 'total_cost_redux_0' },
    { muncherIndex: 1, key: 'total_cost_redux_1' },
  ])('matches live total cost reduction for muncher $muncherIndex', ({ muncherIndex, key }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(oreMunchers.getTotalCostReduction(muncherIndex)).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Ore Muncher ${muncherIndex} total feed cost reduction`,
    });
  });

  it.each([
    { muncherIndex: 0, key: 'exp_req_0' },
    { muncherIndex: 3, key: 'exp_req_3' },
  ])('matches live EXP required for muncher $muncherIndex', ({ muncherIndex, key }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(oreMunchers.munchers[muncherIndex].getExpRequired()).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Ore Muncher ${muncherIndex} EXP required for next rank`,
    });
  });

  it.each([
    { muncherIndex: 0, upgradeIndex: 0, key: 'cost_qty_0_0' },
    { muncherIndex: 1, upgradeIndex: 0, key: 'cost_qty_1_0' },
  ])('matches live feed cost for muncher $muncherIndex upgrade $upgradeIndex', ({ muncherIndex, upgradeIndex, key }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(oreMunchers.getUpgradeCost(muncherIndex, upgradeIndex)).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Ore Muncher ${muncherIndex} upgrade ${upgradeIndex} feed cost`,
    });
  });

  it.each([
    { muncherIndex: 0, upgradeIndex: 0, key: 'upg_bonus_0_0' },
    { muncherIndex: 0, upgradeIndex: 1, key: 'upg_bonus_0_1' },
    { muncherIndex: 1, upgradeIndex: 0, key: 'upg_bonus_1_0' },
    { muncherIndex: 1, upgradeIndex: 1, key: 'upg_bonus_1_1' },
    { muncherIndex: 2, upgradeIndex: 0, key: 'upg_bonus_2_0' },
    { muncherIndex: 2, upgradeIndex: 1, key: 'upg_bonus_2_1' },
  ])('matches live upgrade bonus for muncher $muncherIndex upgrade $upgradeIndex', ({ muncherIndex, upgradeIndex, key }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(oreMunchers.getUpgradeBonus(muncherIndex, upgradeIndex)).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Ore Muncher ${muncherIndex} upgrade ${upgradeIndex} bonus`,
    });
  });

  it('applies Celestium Breakfast Buffet (1, 4) to live and simulated Masterclass drop rates', () => {
    const build = (celestiumLevel: number) => {
      const save = loadTestSave(saveName);
      const rawResearch = save.get('Research');
      const research = (typeof rawResearch === 'string'
        ? JSON.parse(rawResearch)
        : JSON.parse(JSON.stringify(rawResearch))) as unknown[][];
      // Flat index 5 * 1 + 4 = 9 corresponds to Ore Muncher 1, Upgrade 4 (+20% per level).
      research[20][9] = celestiumLevel;
      save.addField('Research', JSON.stringify(research));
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

    // Compare explicit levels 0 and 3 (+60% -> 1.6x) so future save refreshes cannot shift the baseline.
    const baseline = build(0);
    const boosted = build(3);

    const baseGrimoire = baseline.getDomain<Grimoire>('grimoire');
    const boostedGrimoire = boosted.getDomain<Grimoire>('grimoire');
    expect(boostedGrimoire.calculateBoneDropRate() / baseGrimoire.calculateBoneDropRate()).toBeCloseTo(1.6, 10);
    expect(
      boostedGrimoire.calculateBoneDropWithUpgrades(boostedGrimoire.upgrades, boostedGrimoire.resources)
      / baseGrimoire.calculateBoneDropWithUpgrades(baseGrimoire.upgrades, baseGrimoire.resources),
    ).toBeCloseTo(1.6, 10);

    const baseCompass = baseline.getDomain<Compass>('compass');
    const boostedCompass = boosted.getDomain<Compass>('compass');
    expect(boostedCompass.calculateDustMultiplier() / baseCompass.calculateDustMultiplier()).toBeCloseTo(1.6, 10);
    expect(
      boostedCompass.calculateDustWithUpgrades(boostedCompass.upgrades, boostedCompass.availableDust)
      / baseCompass.calculateDustWithUpgrades(baseCompass.upgrades, baseCompass.availableDust),
    ).toBeCloseTo(1.6, 10);

    const baseTesseract = baseline.getDomain<Tesseract>('tesseract');
    const boostedTesseract = boosted.getDomain<Tesseract>('tesseract');
    expect(boostedTesseract.calculateTachyonDropRate() / baseTesseract.calculateTachyonDropRate()).toBeCloseTo(1.6, 10);
    expect(
      boostedTesseract.calculateTachyonDropWithUpgrades(boostedTesseract.upgrades, boostedTesseract.resources)
      / baseTesseract.calculateTachyonDropWithUpgrades(baseTesseract.upgrades, baseTesseract.resources),
    ).toBeCloseTo(1.6, 10);
  });
});
