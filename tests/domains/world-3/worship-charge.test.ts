import type { Player } from '../../../data/domain/player';
import type { Worship } from '../../../data/domain/world-3/worship';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

describe('Worship charge rate and max charge', () => {
  let results: ExtractionResults;
  let player: Player;
  let worship: Worship;

  beforeAll(() => {
    results = loadExtractionResults('worship-charge-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    player = getTargetPlayer(gameData.get('players') as Player[]);
    worship = gameData.get('worship') as Worship;
  });

  it('matches active character Worship charge rate per hour', () => {
    const playerWorship = worship.playerData.find(entry => entry.playerID === player.playerID)!;
    const expectedChargeRate = getExtractedValue(results, 'worship_charge_rate');
    expect(playerWorship.chargeRate).toMatchLiveGameWithDetails(expectedChargeRate, {
      tolerance: 0,
      context: `${player.playerName} Worship charge rate`,
    });
  });

  it('matches active character Worship max charge', () => {
    const playerWorship = worship.playerData.find(entry => entry.playerID === player.playerID)!;
    const expectedMaxCharge = getExtractedValue(results, 'worship_max_charge');
    expect(playerWorship.maxCharge).toMatchLiveGameWithDetails(expectedMaxCharge, {
      tolerance: 0,
      context: `${player.playerName} Worship max charge`,
    });
  });
});
