import type { Alchemy } from '../../../data/domain/world-2/alchemy/alchemy';
import type { Votes } from '../../../data/domain/world-2/votes';
import type { Cooking } from '../../../data/domain/world-4/cooking';
import type { Lab } from '../../../data/domain/world-4/lab';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { ParameterTestSpec } from '../../utils/parameter-test-config';

const saveName = 'latest';
const extractionResultsName = 'breeding-egg-incubation-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  egg_lab_jewel_11: {
    description: 'Lab jewel egg incubation speed bonus',
    extractionKey: 'egg_lab_jewel_11',
    domainExtractor: (gameData) => {
      const lab = gameData.get('lab') as Lab;
      return lab.jewels[11].getBonus();
    },
  },
  egg_meal_time_egg: {
    description: 'Cooking meal egg incubation speed bonus',
    extractionKey: 'egg_meal_time_egg',
    domainExtractor: (gameData) => {
      const cooking = gameData.get('cooking') as Cooking;
      return cooking.getMealBonusForKey('TimeEgg');
    },
  },
  egg_bubble_egg_inc: {
    description: 'Alchemy Egg Ink bubble bonus',
    extractionKey: 'egg_bubble_egg_inc',
    domainExtractor: (gameData) => {
      const alchemy = gameData.get('alchemy') as Alchemy;
      return alchemy.getBubbleBonusForKey('EggInc');
    },
  },
  egg_voting_16: {
    description: 'Weekly Ballot egg incubation bonus',
    extractionKey: 'egg_voting_16',
    domainExtractor: (gameData) => {
      const votes = gameData.get('votes') as Votes;
      return votes.getCurrentBonus(16);
    },
  },
};

describe('Breeding Domain - Egg Incubation - Parameters', () => {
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
