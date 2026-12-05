import type { Breeding } from '../../../data/domain/world-4/breeding';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';

describe('Breeding breedability speed', () => {
  let results: ExtractionResults;
  let breeding: Breeding;

  beforeAll(() => {
    results = loadExtractionResults('breeding-breedability-speed-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    breeding = gameData.get('breeding') as Breeding;
  });

  it('matches account Breedability speed multiplier', () => {
    const expectedBreedability = getExtractedValue(results, 'breedability_speed');
    expect(breeding.breedingSpeedMulti).toMatchLiveGameWithDetails(expectedBreedability, {
      tolerance: 0,
      context: 'Breeding breedability speed multiplier',
    });
  });
});
