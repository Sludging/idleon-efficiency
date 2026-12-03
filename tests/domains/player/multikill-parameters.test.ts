import type { Player } from '../../../data/domain/player';
import type { Deathnote } from '../../../data/domain/world-3/construction/deathnote';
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
const extractionResultsName = 'player-multikill-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  overkill_qty_current_world: {
    description: 'Death Note world skull points for the active character world',
    extractionKey: 'overkill_qty_current_world',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const deathnote = gameData.get('deathnote') as Deathnote;
      return deathnote.getWorldRank(Math.floor(player.currentMapId / 50));
    },
  },
  overkill_qty_miniboss: {
    description: 'Death Note Miniboss skull points',
    extractionKey: 'overkill_qty_miniboss',
    domainExtractor: (gameData) => {
      const deathnote = gameData.get('deathnote') as Deathnote;
      return deathnote.getMinibossRank();
    },
  },
};

describe('Player Domain - Multikill - Parameters', () => {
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
