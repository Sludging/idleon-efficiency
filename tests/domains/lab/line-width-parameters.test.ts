import type { Breeding } from '../../../data/domain/world-4/breeding';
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
const extractionResultsName = 'lab-line-width-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  lab_meal_px_line: {
    description: 'Cooking meal flat Lab line width bonus',
    extractionKey: 'lab_meal_px_line',
    domainExtractor: (gameData) => {
      const cooking = gameData.get('cooking') as Cooking;
      return cooking.getMealBonusForKey('PxLine');
    },
  },
  lab_meal_line_pct: {
    description: 'Cooking meal percentage Lab line width bonus',
    extractionKey: 'lab_meal_line_pct',
    domainExtractor: (gameData) => {
      const cooking = gameData.get('cooking') as Cooking;
      return cooking.getMealBonusForKey('LinePct');
    },
  },
  lab_shiny_19: {
    description: 'Breeding Shiny Pet Lab line width bonus',
    extractionKey: 'lab_shiny_19',
    domainExtractor: (gameData) => {
      const breeding = gameData.get('breeding') as Breeding;
      return breeding.shinyBonuses.find(bonus => bonus.data.index === 19)?.getBonus() ?? 0;
    },
  },
  lab_jewel_16: {
    description: 'Lab jewel 16 line width bonus',
    extractionKey: 'lab_jewel_16',
    domainExtractor: (gameData) => {
      const lab = gameData.get('lab') as Lab;
      return lab.jewels[16].getBonus();
    },
  },
};

describe('Lab Domain - Line Width - Parameters', () => {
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
