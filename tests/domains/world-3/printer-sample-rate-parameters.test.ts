import type { Family } from '../../../data/domain/family';
import { EquipmentBonus } from '../../../data/domain/equipment-effects';
import type { Player } from '../../../data/domain/player';
import { ClassIndex } from '../../../data/domain/talents';
import { getStampBonusForKey, type Stamp } from '../../../data/domain/world-1/stamps';
import type { Alchemy } from '../../../data/domain/world-2/alchemy/alchemy';
import type { Arcade } from '../../../data/domain/world-2/arcade';
import type { SaltLick } from '../../../data/domain/world-3/construction/saltLick';
import type { Prayer } from '../../../data/domain/world-3/prayers';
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
const extractionResultsName = 'printer-sample-rate-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  sample_talent_635: {
    description: 'Printer Sampling Star Talent contribution',
    extractionKey: 'sample_talent_635',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.getTalentBonusAtInputs(635, player.finalTalentInputs);
    },
  },
  sample_salt_lick_0: {
    description: 'Salt Lick 3D Printer Sample Size bonus',
    extractionKey: 'sample_salt_lick_0',
    domainExtractor: (gameData) => {
      const saltLick = gameData.get('saltLick') as SaltLick;
      return saltLick.getBonus(0);
    },
  },
  sample_etc_bonus_60: {
    description: 'Equipment, Obols, Gallery, Hat Rack, and Cape Vine sample size bonus',
    extractionKey: 'sample_etc_bonus_60',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.gear.getBonus(EquipmentBonus.SampleSize);
    },
  },
  sample_bubble: {
    description: 'Alchemy Sample It bubble bonus',
    extractionKey: 'sample_bubble',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const alchemy = gameData.get('alchemy') as Alchemy;
      return alchemy.getBubbleBonusForKey('SampleSize', player);
    },
  },
  sample_talent_133: {
    description: 'Amplest Sampling talent contribution',
    extractionKey: 'sample_talent_133',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.getTalentBonusAtInputs(133, player.finalTalentInputs);
    },
  },
  sample_vial: {
    description: 'Alchemy Snow Slurry vial bonus',
    extractionKey: 'sample_vial',
    domainExtractor: (gameData) => {
      const alchemy = gameData.get('alchemy') as Alchemy;
      return alchemy.getVialBonusForKey('SampleSize');
    },
  },
  sample_prayer_9: {
    description: 'The Royal Sampler prayer bonus',
    extractionKey: 'sample_prayer_9',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const prayers = gameData.get('prayers') as Prayer[];
      const prayer9 = prayers.find(prayer => prayer.index === 9)!;
      return prayer9.getBonusForPlayer(player);
    },
  },
  sample_stamps: {
    description: 'Sample Rate stamps total bonus',
    extractionKey: 'sample_stamps',
    domainExtractor: (gameData) => {
      const stamps = gameData.get('stamps') as Stamp[][];
      return getStampBonusForKey(stamps, 'SampleRate');
    },
  },
  sample_family_maestro: {
    description: 'Maestro Family Bonus for the active character',
    extractionKey: 'sample_family_maestro',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const family = gameData.get('family') as Family;
      return family.getClassBonus(ClassIndex.Maestro)?.getBonus(player) ?? 0;
    },
  },
  sample_arcade_5: {
    description: 'Arcade Shop Sample Size bonus',
    extractionKey: 'sample_arcade_5',
    domainExtractor: (gameData) => {
      const arcade = gameData.get('arcade') as Arcade;
      return arcade.bonuses[5].getBonus();
    },
  },
  sample_post_office_13a: {
    description: 'Post Office Utilitarian Capsule sample size bonus',
    extractionKey: 'sample_post_office_13a',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.getPostOfficeBonus('13a');
    },
  },
};

describe('Printer Domain - Sample Rate - Parameters', () => {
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
