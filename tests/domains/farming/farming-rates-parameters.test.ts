import type { Grimoire } from '../../../data/domain/grimoire';
import type { UpgradeVault } from '../../../data/domain/upgradeVault';
import type { Hole } from '../../../data/domain/world-5/hole/hole';
import { type Farming, LandRankBonusType } from '../../../data/domain/world-6/farming';
import type { Button } from '../../../data/domain/world-7/button';
import type { SushiStation } from '../../../data/domain/world-7/sushi';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { ParameterTestSpec } from '../../utils/parameter-test-config';

const saveName = 'latest';
const extractionResultsName = 'farming-rates-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  farming_growth_rate_gmo_10: {
    description: 'Night Market Speed GMO growth rate bonus',
    extractionKey: 'farming_growth_rate_gmo_10',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getMarketUpgradeBonusValue(10);
    },
  },
  farming_growth_rate_market_2: {
    description: 'Day Market crop growth rate bonus',
    extractionKey: 'farming_growth_rate_market_2',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getMarketUpgradeBonusValue(2);
    },
  },
  farming_growth_rate_exotic_30: {
    description: 'Exotic Market crop growth rate bonus',
    extractionKey: 'farming_growth_rate_exotic_30',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getExoticMarketBonusValue(30);
    },
  },
  farming_evo_lamp_2_0: {
    description: 'Hole Lamp crop evolution bonus',
    extractionKey: 'farming_evo_lamp_2_0',
    domainExtractor: (gameData) => {
      const hole = gameData.get('hole') as Hole;
      return hole.lamp.getBonus(false, 2, 0);
    },
  },
  farming_evo_sushi_35: {
    description: 'Sushi Station crop evolution bonus',
    extractionKey: 'farming_evo_sushi_35',
    domainExtractor: (gameData) => {
      const sushi = gameData.get('sushi') as SushiStation;
      return sushi.getBonusFromIndex(35);
    },
  },
  farming_evo_vault_78: {
    description: 'Upgrade Vault crop evolution bonus',
    extractionKey: 'farming_evo_vault_78',
    domainExtractor: (gameData) => {
      const upgradeVault = gameData.get('upgradeVault') as UpgradeVault;
      return upgradeVault.getBonusForId(78);
    },
  },
  farming_evo_monument_wisdom_4: {
    description: 'Hole Wisdom Monument crop evolution bonus',
    extractionKey: 'farming_evo_monument_wisdom_4',
    domainExtractor: (gameData) => {
      const hole = gameData.get('hole') as Hole;
      return hole.getMonumentBonus('Wisdom', 4);
    },
  },
  farming_evo_grimoire_14: {
    description: 'Grimoire crop evolution bonus',
    extractionKey: 'farming_evo_grimoire_14',
    domainExtractor: (gameData) => {
      const grimoire = gameData.get('grimoire') as Grimoire;
      return grimoire.getUpgradeBonus(14);
    },
  },
  farming_evo_button_5: {
    description: 'Minehead Button crop evolution bonus',
    extractionKey: 'farming_evo_button_5',
    domainExtractor: (gameData) => {
      const button = gameData.get('button') as Button;
      return button.getBonusForIndex(5);
    },
  },
  farming_evo_sticker_4: {
    description: 'Farming Sticker crop evolution bonus',
    extractionKey: 'farming_evo_sticker_4',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getStickerBonus(4);
    },
  },
  farming_og_market_11: {
    description: 'Night Market overgrowth chance bonus',
    extractionKey: 'farming_og_market_11',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getMarketUpgradeBonusValue(11);
    },
  },
  farming_og_landrank_total_3: {
    description: 'Land Rank Database total overgrowth chance bonus',
    extractionKey: 'farming_og_landrank_total_3',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.landrankDatabase.getTotalUpgradeBonusForBonus(LandRankBonusType.OGChance);
    },
  },
  farming_crop_value_gmo_14: {
    description: 'Night Market Value GMO crop quantity bonus',
    extractionKey: 'farming_crop_value_gmo_14',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getMarketUpgradeBonusValue(14);
    },
  },
  farming_crop_value_market_5: {
    description: 'Day Market double crop chance bonus',
    extractionKey: 'farming_crop_value_market_5',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getMarketUpgradeBonusValue(5);
    },
  },
  farming_crop_value_landrank_total_1: {
    description: 'Land Rank Database total crop quantity bonus',
    extractionKey: 'farming_crop_value_landrank_total_1',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.landrankDatabase.getTotalUpgradeBonusForBonus(LandRankBonusType.AmountHarvested);
    },
  },
};

describe('Farming Domain - Rates - Parameters', () => {
  let extractionResults: ExtractionResults;
  let gameData: Map<string, any>;

  beforeAll(() => {
    extractionResults = loadExtractionResults(extractionResultsName);
    validateExtractionHealth(extractionResults);
    gameData = loadGameDataFromSave(saveName);
  });

  Object.entries(parameterSpecs).forEach(([_, spec]) => {
    it(`validates ${spec.description}`, () => {
      const liveValue = getExtractedValue(extractionResults, spec.extractionKey);
      const domainValue = spec.domainExtractor(gameData);
      expect(domainValue).toMatchLiveGame(liveValue, 0);
    });
  });
});
