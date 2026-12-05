import type { Player } from '../../../data/domain/player';
import { buildMultikillPerTierBreakdown } from '../../../data/domain/player-multikill';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

describe('Player Multikill', () => {
  let results: ExtractionResults;
  let gameData: Map<string, any>;
  let player: Player;

  beforeAll(() => {
    results = loadExtractionResults('player-multikill-data.json');
    validateExtractionHealth(results);
    gameData = loadGameDataFromSave('latest');
    player = getTargetPlayer(gameData.get('players') as Player[]);
  });

  it('matches Base Multikill percentage on the active map', () => {
    const expectedBase = getExtractedValue(results, 'multikill_base_effective');
    expect(player.stats.baseMultikillPercent).toMatchLiveGameWithDetails(expectedBase, {
      tolerance: 0,
      context: `${player.playerName} Base Multikill percentage`,
    });
  });

  it('matches effective Multikill per Tier percentage on the active map', () => {
    const expectedEffective = getExtractedValue(results, 'multikill_per_tier_effective');
    expect(player.stats.multikillPerTierPercent).toMatchLiveGameWithDetails(expectedEffective, {
      tolerance: 0,
      context: `${player.playerName} effective Multikill per Tier percentage`,
    });
  });

  it('matches undiminished Multikill per Tier percentage on the active map', () => {
    const expectedUndiminished = getExtractedValue(results, 'multikill_per_tier_undiminished');
    const undiminishedBreakdown = buildMultikillPerTierBreakdown(gameData, player, { undiminished: true });
    expect(undiminishedBreakdown.value).toMatchLiveGameWithDetails(expectedUndiminished, {
      tolerance: 0,
      context: `${player.playerName} undiminished Multikill per Tier percentage`,
    });
  });
});
