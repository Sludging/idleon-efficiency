import type { Player } from '../../../data/domain/player';
import type { Skilling } from '../../../data/domain/skilling';
import type { UpgradeVault } from '../../../data/domain/upgradeVault';
import { getStampBonusForKey, type Stamp } from '../../../data/domain/world-1/stamps';
import { type PlayerStatues, StatueConst } from '../../../data/domain/world-1/statues';
import { type Alchemy, CauldronIndex } from '../../../data/domain/world-2/alchemy/alchemy';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { ParameterTestSpec } from '../../utils/parameter-test-config';
import { getTargetPlayer } from '../../utils/target-player';

const saveName = 'latest';
const extractionResultsName = 'anvil-production-speed-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  anvil_stamp_speed: {
    description: 'Anvil Zoomer stamp production speed bonus',
    extractionKey: 'anvil_stamp_speed',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const stamps = gameData.get('stamps') as Stamp[][];
      return getStampBonusForKey(stamps, 'AnvilPAspd', player);
    },
  },
  anvil_po_prod_spd: {
    description: 'Blacksmith Box Post Office production speed bonus',
    extractionKey: 'anvil_po_prod_spd',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.getPostOfficeBonus('ProdSpd');
    },
  },
  anvil_statue_11: {
    description: 'Anvil Statue production speed bonus',
    extractionKey: 'anvil_statue_11',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const statues = gameData.get('statues') as PlayerStatues[];
      return statues[player.playerID].statues[StatueConst.AnvilIndex].getBonus(player);
    },
  },
  anvil_vault_24: {
    description: 'Upgrade Vault Production Speed bonus',
    extractionKey: 'anvil_vault_24',
    domainExtractor: (gameData) => {
      const upgradeVault = gameData.get('upgradeVault') as UpgradeVault;
      return upgradeVault.getBonusForId(24);
    },
  },
  anvil_bubble_active: {
    description: 'Hammer Hammer active bubble production speed bonus',
    extractionKey: 'anvil_bubble_active',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const alchemy = gameData.get('alchemy') as Alchemy;
      const activeHammer = player.activeBubbles.find(bubble => bubble.name === 'Hammer Hammer');
      return activeHammer ? alchemy.getBonusForPlayer(player, CauldronIndex.Quicc, activeHammer.bubbleIndex) : 0;
    },
  },
  smithing_stamp_exp: {
    description: 'Smithing EXP stamp bonus',
    extractionKey: 'smithing_stamp_exp',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const stamps = gameData.get('stamps') as Stamp[][];
      return getStampBonusForKey(stamps, 'SmithExp', player);
    },
  },
  smithing_po_exp: {
    description: 'Blacksmith Box Post Office Smithing EXP bonus',
    extractionKey: 'smithing_po_exp',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.getPostOfficeBonus('SmithExp');
    },
  },
  all_skill_xp_multi: {
    description: 'Account-wide all skill EXP multiplier',
    extractionKey: 'all_skill_xp_multi',
    domainExtractor: (gameData) => {
      const skilling = gameData.get('skilling') as Skilling;
      return skilling.getAllSkillExperienceMultiplier();
    },
  },
};

describe('Anvil Domain - Production Speed and Smithing EXP - Parameters', () => {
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
