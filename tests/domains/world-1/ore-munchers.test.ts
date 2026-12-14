import { Companion, getCompanionActiveBonus } from '../../../data/domain/companions';
import { Arcade } from '../../../data/domain/world-2/arcade';
import { OreMunchers } from '../../../data/domain/world-1/oreMunchers';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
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
});
