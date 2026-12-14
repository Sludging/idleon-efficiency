import { ResourceFund } from '../../../data/domain/resourceFund';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
  type ExtractionResults,
} from '../../utils/live-game-data-loader';

const saveName = 'latest';
const extractionResultsName = 'resource-fund-data.json';

describe('Resource Fund Domain - Calculations', () => {
  let extractionResults: ExtractionResults;
  let resourceFund: ResourceFund;

  beforeAll(() => {
    extractionResults = loadExtractionResults(extractionResultsName);
    validateExtractionHealth(extractionResults);
    const gameData = loadGameDataFromSave(saveName);
    resourceFund = gameData.get('resourceFund') as ResourceFund;
  });

  it.each([
    { tabIndex: 0, bonusIndex: 0, key: 'mining_base_eff', label: 'Mining Base Efficiency' },
    { tabIndex: 0, bonusIndex: 1, key: 'mining_pct_eff', label: 'Mining % Efficiency' },
    { tabIndex: 0, bonusIndex: 2, key: 'mining_multi_eff', label: 'Mining Efficiency Multi' },
    { tabIndex: 0, bonusIndex: 3, key: 'mining_ore_cap', label: 'Mining Ore Capacity' },
    { tabIndex: 0, bonusIndex: 4, key: 'mining_forge_speed', label: 'Mining Forge Speed' },
    { tabIndex: 0, bonusIndex: 5, key: 'mining_forge_cap', label: 'Mining Forge Capacity' },
    { tabIndex: 0, bonusIndex: 6, key: 'mining_exp', label: 'Mining EXP' },
    { tabIndex: 0, bonusIndex: 7, key: 'mining_afk', label: 'Mining AFK Gain' },
    { tabIndex: 4, bonusIndex: 0, key: 'class_base_dmg', label: 'Class Base Damage' },
    { tabIndex: 4, bonusIndex: 1, key: 'class_pct_dmg', label: 'Class % Damage' },
  ])('matches live $label total (tab $tabIndex, bonus $bonusIndex)', ({ tabIndex, bonusIndex, key, label }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(resourceFund.getBonusTotal(tabIndex, bonusIndex)).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Resource Fund ${label} (tab ${tabIndex}, bonus ${bonusIndex})`,
    });
  });
});
