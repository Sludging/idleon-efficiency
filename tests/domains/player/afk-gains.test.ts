import type { Player } from '../../../data/domain/player';
import type { AfkActivity } from '../../../data/domain/player-afk-gains';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

const activityCases: ReadonlyArray<[AfkActivity, string]> = [
  ['Fighting', 'afk_fighting'],
  ['Mining', 'afk_mining'],
  ['Chopping', 'afk_chopping'],
  ['Fishing', 'afk_fishing'],
  ['Catching', 'afk_catching'],
  ['Cooking', 'afk_cooking'],
  ['Laboratory', 'afk_laboratory'],
];

describe('Player AFK Gains', () => {
  let results: ExtractionResults;
  let player: Player;

  beforeAll(() => {
    results = loadExtractionResults('player-afk-gains-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    player = getTargetPlayer(gameData.get('players') as Player[]);
  });

  it.each(activityCases)('matches %s AFK Gains rate', (activity, extractionKey) => {
    const expectedFraction = getExtractedValue(results, extractionKey);
    expect(player.stats.getAfkGainsFraction(activity)).toMatchLiveGameWithDetails(expectedFraction, {
      tolerance: 0,
      context: `${player.playerName} ${activity} AFK Gains`,
    });
  });
});
