import { evaluateStatBreakdown, flattenTransparentContributors } from '../../../data/domain/base/statBreakdown';
import type { Player } from '../../../data/domain/player';
import { buildDropRateSources, PlayerStats } from '../../../data/domain/player-stats';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import { getExtractedValue, loadExtractionResults, validateExtractionHealth } from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

// The genuine active context has no dungeon, special-map, or Arcane map modifier.
describe('Persistent normal character drop-rate multiplier', () => {
  it('matches the active character native Drop Rate in the aligned persistent context', () => {
    const results = loadExtractionResults('player-drop-rate-data.json');
    validateExtractionHealth(results);
    const dropRateMultiplier = getExtractedValue(results, 'player_drop_rate_multiplier');
    const gameData = loadGameDataFromSave('latest');
    const player = getTargetPlayer(gameData.get('players') as Player[]);
    expect(player.stats.dropRateMultiplier).toMatchLiveGameWithDetails(dropRateMultiplier, {
      tolerance: 0,
      context: `${player.playerName} persistent Drop Rate from native Button task 16 in the aligned saved-map context`,
    });
  });

  it('derives dropRateMultiplier directly from dropRateBreakdown and stays idempotent on rerun', () => {
    const gameData = loadGameDataFromSave('latest');
    const players = gameData.get('players') as Player[];
    const player = getTargetPlayer(players);
    const breakdown = player.stats.dropRateBreakdown;

    expect(breakdown.value).toBe(player.stats.dropRateMultiplier);
    expect(evaluateStatBreakdown(breakdown.pools)).toBe(player.stats.dropRateMultiplier);

    const visibleIds = new Set<string>();
    for (const pool of breakdown.pools) {
      for (const contributor of flattenTransparentContributors(pool.contributors)) {
        expect(contributor.id.length).toBeGreaterThan(0);
        expect(contributor.label.length).toBeGreaterThan(0);
        expect(Number.isFinite(contributor.currentValue)).toBe(true);
        if (contributor.cap !== undefined) {
          expect(contributor.cap).toBeGreaterThanOrEqual(0);
        }
        expect(visibleIds.has(contributor.id)).toBe(false);
        visibleIds.add(contributor.id);
      }
    }

    // Verify repeated calculation on an unfrozen PlayerStats instance is strictly idempotent.
    const freshStats = new PlayerStats();
    freshStats.luck = player.stats.luck;
    const sources = buildDropRateSources(gameData);
    freshStats.updateDropRate(player, players, sources);
    const firstValue = freshStats.dropRateMultiplier;
    const firstCount = freshStats.dropRateBreakdown.pools
      .flatMap(pool => flattenTransparentContributors(pool.contributors)).length;

    freshStats.updateDropRate(player, players, sources);
    expect(freshStats.dropRateMultiplier).toBe(firstValue);
    expect(freshStats.dropRateMultiplier).toBe(player.stats.dropRateMultiplier);
    const rerunCount = freshStats.dropRateBreakdown.pools
      .flatMap(pool => flattenTransparentContributors(pool.contributors)).length;
    expect(rerunCount).toBe(firstCount);
  });
});
