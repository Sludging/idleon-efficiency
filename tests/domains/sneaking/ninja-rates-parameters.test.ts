import type { Compass } from '../../../data/domain/compass';
import type { Skilling } from '../../../data/domain/skilling';
import type { UpgradeVault } from '../../../data/domain/upgradeVault';
import { getStampBonusForKey, type Stamp } from '../../../data/domain/world-1/stamps';
import type { Alchemy } from '../../../data/domain/world-2/alchemy/alchemy';
import type { Arcade } from '../../../data/domain/world-2/arcade';
import type { KillRoy } from '../../../data/domain/world-2/killroy';
import { TotalizerBonus, type Worship } from '../../../data/domain/world-3/worship';
import type { Cooking } from '../../../data/domain/world-4/cooking';
import type { Hole } from '../../../data/domain/world-5/hole/hole';
import { CropScientistBonusText, type Farming } from '../../../data/domain/world-6/farming';
import type { Sneaking } from '../../../data/domain/world-6/sneaking';
import type { Summoning } from '../../../data/domain/world-6/summoning';
import type { Meritocraty } from '../../../data/domain/world-7/meritocraty';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { ParameterTestSpec } from '../../utils/parameter-test-config';

const saveName = 'latest';
const extractionResultsName = 'sneaking-ninja-rates-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  sneaking_monument_wisdom_2: {
    description: 'Hole Wisdom Monument Jade gain bonus',
    extractionKey: 'sneaking_monument_wisdom_2',
    domainExtractor: (gameData) => {
      const hole = gameData.get('hole') as Hole;
      return hole.getMonumentBonus('Wisdom', 2);
    },
  },
  sneaking_upgrade_8: {
    description: 'Currency Conduit Jade gain upgrade bonus',
    extractionKey: 'sneaking_upgrade_8',
    domainExtractor: (gameData) => {
      const sneaking = gameData.get('sneaking') as Sneaking;
      return sneaking.sneakingUpgrades.find(upgrade => upgrade.index === 8)!.getBonus();
    },
  },
  sneaking_upgrade_28: {
    description: 'Sneaking Jade upgrade 28 bonus',
    extractionKey: 'sneaking_upgrade_28',
    domainExtractor: (gameData) => {
      const sneaking = gameData.get('sneaking') as Sneaking;
      return sneaking.sneakingUpgrades.find(upgrade => upgrade.index === 28)!.getBonus();
    },
  },
  sneaking_upgrade_2: {
    description: 'Sneaking EXP upgrade 2 bonus',
    extractionKey: 'sneaking_upgrade_2',
    domainExtractor: (gameData) => {
      const sneaking = gameData.get('sneaking') as Sneaking;
      return sneaking.sneakingUpgrades.find(upgrade => upgrade.index === 2)!.getBonus();
    },
  },
  sneaking_upgrade_19: {
    description: 'Sneaking EXP upgrade 19 bonus',
    extractionKey: 'sneaking_upgrade_19',
    domainExtractor: (gameData) => {
      const sneaking = gameData.get('sneaking') as Sneaking;
      return sneaking.sneakingUpgrades.find(upgrade => upgrade.index === 19)!.getBonus();
    },
  },
  sneaking_killroy_2: {
    description: 'Killroy Jade gain bonus',
    extractionKey: 'sneaking_killroy_2',
    domainExtractor: (gameData) => {
      const killroy = gameData.get('killroy') as KillRoy;
      return killroy.sneakingJadeGainBonus;
    },
  },
  sneaking_vial_jade: {
    description: 'Alchemy Jade gain vial bonus',
    extractionKey: 'sneaking_vial_jade',
    domainExtractor: (gameData) => {
      const alchemy = gameData.get('alchemy') as Alchemy;
      return alchemy.getVialBonusForKey('6Jade');
    },
  },
  sneaking_vial_exp: {
    description: 'Alchemy Sneaking EXP vial bonus',
    extractionKey: 'sneaking_vial_exp',
    domainExtractor: (gameData) => {
      const alchemy = gameData.get('alchemy') as Alchemy;
      return alchemy.getVialBonusForKey('6SneakEXP');
    },
  },
  sneaking_meal_jade: {
    description: 'Cooking meal Jade gain bonus',
    extractionKey: 'sneaking_meal_jade',
    domainExtractor: (gameData) => {
      const cooking = gameData.get('cooking') as Cooking;
      return cooking.getMealBonusForKey('zJade');
    },
  },
  sneaking_meal_exp: {
    description: 'Cooking meal Sneaking EXP bonus',
    extractionKey: 'sneaking_meal_exp',
    domainExtractor: (gameData) => {
      const cooking = gameData.get('cooking') as Cooking;
      return cooking.getMealBonusForKey('zSneakExp');
    },
  },
  sneaking_stamp_jade: {
    description: 'Jade Coin stamp bonus',
    extractionKey: 'sneaking_stamp_jade',
    domainExtractor: (gameData) => {
      const stamps = gameData.get('stamps') as Stamp[][];
      return getStampBonusForKey(stamps, 'JadeCoin');
    },
  },
  sneaking_stamp_exp: {
    description: 'Sneaking EXP stamp bonus',
    extractionKey: 'sneaking_stamp_exp',
    domainExtractor: (gameData) => {
      const stamps = gameData.get('stamps') as Stamp[][];
      return getStampBonusForKey(stamps, 'SneakExp');
    },
  },
  sneaking_crop_scientist_2: {
    description: 'Farming Crop Scientist Jade gain bonus',
    extractionKey: 'sneaking_crop_scientist_2',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.cropScientist.getBonus(CropScientistBonusText.JadeCoinGain);
    },
  },
  sneaking_summoning_win_1: {
    description: 'Summoning winner Jade gain bonus',
    extractionKey: 'sneaking_summoning_win_1',
    domainExtractor: (gameData) => {
      const summoning = gameData.get('summoning') as Summoning;
      return summoning.summonBonuses.find(bonus => bonus.index === 1)!.getBonus();
    },
  },
  sneaking_summoning_win_6: {
    description: 'Summoning winner Sneaking EXP bonus',
    extractionKey: 'sneaking_summoning_win_6',
    domainExtractor: (gameData) => {
      const summoning = gameData.get('summoning') as Summoning;
      return summoning.summonBonuses.find(bonus => bonus.index === 6)!.getBonus();
    },
  },
  sneaking_msa_7: {
    description: 'Worship Totalizer Jade gain bonus',
    extractionKey: 'sneaking_msa_7',
    domainExtractor: (gameData) => {
      const worship = gameData.get('worship') as Worship;
      return worship.totalizer.getBonus(TotalizerBonus.JadeCoin);
    },
  },
  sneaking_arcade_35: {
    description: 'Arcade Shop Jade gain bonus',
    extractionKey: 'sneaking_arcade_35',
    domainExtractor: (gameData) => {
      const arcade = gameData.get('arcade') as Arcade;
      return arcade.bonuses[35].getBonus();
    },
  },
  sneaking_arcade_52: {
    description: 'Arcade Shop Sneaking EXP bonus',
    extractionKey: 'sneaking_arcade_52',
    domainExtractor: (gameData) => {
      const arcade = gameData.get('arcade') as Arcade;
      return arcade.bonuses[52].getBonus();
    },
  },
  sneaking_vault_81: {
    description: 'Upgrade Vault Jade gain bonus',
    extractionKey: 'sneaking_vault_81',
    domainExtractor: (gameData) => {
      const upgradeVault = gameData.get('upgradeVault') as UpgradeVault;
      return upgradeVault.getBonusForId(81);
    },
  },
  sneaking_vault_82: {
    description: 'Upgrade Vault Sneaking EXP bonus',
    extractionKey: 'sneaking_vault_82',
    domainExtractor: (gameData) => {
      const upgradeVault = gameData.get('upgradeVault') as UpgradeVault;
      return upgradeVault.getBonusForId(82);
    },
  },
  sneaking_compass_41: {
    description: 'Windwalker Compass Jade gain bonus',
    extractionKey: 'sneaking_compass_41',
    domainExtractor: (gameData) => {
      const compass = gameData.get('compass') as Compass;
      return compass.getUpgradeBonus(41);
    },
  },
  sneaking_compass_49: {
    description: 'Windwalker Compass Sneaking EXP bonus',
    extractionKey: 'sneaking_compass_49',
    domainExtractor: (gameData) => {
      const compass = gameData.get('compass') as Compass;
      return compass.getUpgradeBonus(49);
    },
  },
  sneaking_gemstone_1: {
    description: 'Sneaking Gemstone 1 Jade gain bonus',
    extractionKey: 'sneaking_gemstone_1',
    domainExtractor: (gameData) => {
      const sneaking = gameData.get('sneaking') as Sneaking;
      return sneaking.gemstones.find(gemstone => gemstone.gemstoneIndex === 1)!.getBonus();
    },
  },
  sneaking_gemstone_4: {
    description: 'Sneaking Gemstone 4 Sneaking EXP bonus',
    extractionKey: 'sneaking_gemstone_4',
    domainExtractor: (gameData) => {
      const sneaking = gameData.get('sneaking') as Sneaking;
      return sneaking.gemstones.find(gemstone => gemstone.gemstoneIndex === 4)!.getBonus();
    },
  },
  sneaking_meritocracy_6: {
    description: 'Meritocracy Jade gain bonus',
    extractionKey: 'sneaking_meritocracy_6',
    domainExtractor: (gameData) => {
      const meritocraty = gameData.get('meritocraty') as Meritocraty;
      return meritocraty.getCurrentBonus(6);
    },
  },
  sneaking_exotic_58: {
    description: 'Exotic Market Jade gain bonus',
    extractionKey: 'sneaking_exotic_58',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.getExoticMarketBonusValue(58);
    },
  },
  sneaking_all_skill_xp_multi: {
    description: 'Account-wide all skill EXP multiplier',
    extractionKey: 'sneaking_all_skill_xp_multi',
    domainExtractor: (gameData) => {
      const skilling = gameData.get('skilling') as Skilling;
      return skilling.getAllSkillExperienceMultiplier();
    },
  },
};

describe('Sneaking Domain - Ninja Rates - Parameters', () => {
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
