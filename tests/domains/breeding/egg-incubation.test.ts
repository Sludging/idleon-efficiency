import type { Breeding } from '../../../data/domain/world-4/breeding';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';

describe('Breeding egg incubation time', () => {
  let results: ExtractionResults;
  let breeding: Breeding;

  beforeAll(() => {
    results = loadExtractionResults('breeding-egg-incubation-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    breeding = gameData.get('breeding') as Breeding;
  });

  it('matches seconds required to incubate one egg', () => {
    const expectedEggTime = getExtractedValue(results, 'total_time_for_egg');
    expect(breeding.totalEggTime).toMatchLiveGameWithDetails(expectedEggTime, {
      tolerance: 0,
      context: 'Breeding egg incubation time in seconds',
    });
  });
});
