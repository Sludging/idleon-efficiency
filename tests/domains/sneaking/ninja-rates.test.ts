import type { Sneaking } from '../../../data/domain/world-6/sneaking';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';

type NativeNinjaRate = {
  playerIndex: number;
  name: string;
  stealth: number;
  jadeGain: number;
  sneakingExp: number;
};

describe('Sneaking ninja rates', () => {
  let results: ExtractionResults;
  let sneaking: Sneaking;
  let liveRates: NativeNinjaRate[];

  beforeAll(() => {
    results = loadExtractionResults('sneaking-ninja-rates-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    sneaking = gameData.get('sneaking') as Sneaking;
    liveRates = results.extractions.sneaking_ninja_rates.result as NativeNinjaRate[];
  });

  it('matches Stealth for every ninja', () => {
    expect(liveRates.length).toBe(sneaking.players.length);

    for (const expected of liveRates) {
      const ninja = sneaking.players[expected.playerIndex];
      expect(ninja.stealth).toMatchLiveGameWithDetails(expected.stealth, {
        tolerance: 0,
        context: `${expected.name} Ninja Stealth`,
      });
    }
  });

  it('matches Jade per action for every ninja', () => {
    for (const expected of liveRates) {
      const ninja = sneaking.players[expected.playerIndex];
      expect(ninja.jadeGainBreakdown.value).toMatchLiveGameWithDetails(expected.jadeGain, {
        tolerance: 0,
        context: `${expected.name} Jade per action`,
      });
    }
  });

  it('matches Sneaking EXP per action for every ninja', () => {
    for (const expected of liveRates) {
      const ninja = sneaking.players[expected.playerIndex];
      expect(ninja.sneakingExpBreakdown.value).toMatchLiveGameWithDetails(expected.sneakingExp, {
        tolerance: 0,
        context: `${expected.name} Sneaking EXP per action`,
      });
    }
  });
});
