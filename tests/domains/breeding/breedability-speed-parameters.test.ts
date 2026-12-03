import type { Arcade } from '../../../data/domain/world-2/arcade';
import type { Breeding } from '../../../data/domain/world-4/breeding';
import type { Cooking } from '../../../data/domain/world-4/cooking';
import type { Hole } from '../../../data/domain/world-5/hole/hole';
import { CropScientistBonusText, type Farming } from '../../../data/domain/world-6/farming';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { ParameterTestSpec } from '../../utils/parameter-test-config';

const saveName = 'latest';
const extractionResultsName = 'breeding-breedability-speed-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  breedability_upgrade_3: {
    description: 'Breeding upgrade 3 bonus',
    extractionKey: 'breedability_upgrade_3',
    domainExtractor: (gameData) => {
      const breeding = gameData.get('breeding') as Breeding;
      return breeding.upgrade[3].getBonus();
    },
  },
  breedability_meal_breed: {
    description: 'Cooking Eggplant meal breedability speed bonus',
    extractionKey: 'breedability_meal_breed',
    domainExtractor: (gameData) => {
      const cooking = gameData.get('cooking') as Cooking;
      return cooking.getMealBonusForKey('Breed');
    },
  },
  breedability_crop_scientist_5: {
    description: 'Farming Crop Scientist breeding speed bonus',
    extractionKey: 'breedability_crop_scientist_5',
    domainExtractor: (gameData) => {
      const farming = gameData.get('farming') as Farming;
      return farming.cropScientist.getBonus(CropScientistBonusText.ShinyPetLvlUpRate);
    },
  },
  breedability_hole_lamp_0_1: {
    description: 'Hole Lamp breeding speed wish bonus',
    extractionKey: 'breedability_hole_lamp_0_1',
    domainExtractor: (gameData) => {
      const hole = gameData.get('hole') as Hole;
      return hole.lamp.getBonus(false, 0, 1);
    },
  },
  breedability_arcade_49: {
    description: 'Arcade Shop breedability rate bonus',
    extractionKey: 'breedability_arcade_49',
    domainExtractor: (gameData) => {
      const arcade = gameData.get('arcade') as Arcade;
      return arcade.bonuses[49].getBonus();
    },
  },
};

describe('Breeding Domain - Breedability Speed - Parameters', () => {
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
