import type { Player } from '../../../data/domain/player';
import type { Anvil, AnvilWrapper } from '../../../data/domain/world-1/anvil';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

describe('Anvil production speed and Smithing EXP', () => {
  let results: ExtractionResults;
  let player: Player;
  let playerAnvil: Anvil;

  beforeAll(() => {
    results = loadExtractionResults('anvil-production-speed-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    player = getTargetPlayer(gameData.get('players') as Player[]);
    const anvil = gameData.get('anvil') as AnvilWrapper;
    playerAnvil = anvil.playerAnvils[player.playerID];
  });

  it('matches active character Anvil production speed per second', () => {
    const expectedSpeedPerSecond = getExtractedValue(results, 'anvil_production_speed');
    expect(playerAnvil.getProductionSpeedPerSecond()).toMatchLiveGameWithDetails(expectedSpeedPerSecond, {
      tolerance: 0,
      context: `${player.playerName} Anvil production speed per second`,
    });
  });

  it('matches active character Anvil production EXP multiplier', () => {
    const expectedProdExpBonus = getExtractedValue(results, 'anvil_prod_exp_bonus');
    expect(playerAnvil.getProdExpBonus()).toMatchLiveGameWithDetails(expectedProdExpBonus, {
      tolerance: 0,
      context: `${player.playerName} Anvil production EXP multiplier`,
    });
  });

  it('matches active character Smithing EXP multiplier', () => {
    const expectedSmithingExpMulti = getExtractedValue(results, 'smithing_exp_multi');
    expect(playerAnvil.smithingExpBreakdown.value).toMatchLiveGameWithDetails(expectedSmithingExpMulti, {
      tolerance: 0,
      context: `${player.playerName} Smithing EXP multiplier`,
    });
  });
});
