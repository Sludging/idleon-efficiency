import type { Player } from '../../../data/domain/player';
import type { Printer } from '../../../data/domain/world-3/construction/printer';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

describe('3D Printer sample rate', () => {
  let results: ExtractionResults;
  let printer: Printer;
  let player: Player;

  beforeAll(() => {
    results = loadExtractionResults('printer-sample-rate-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    printer = gameData.get('printer') as Printer;
    player = getTargetPlayer(gameData.get('players') as Player[]);
  });

  it('matches active character capped 3D Printer sample rate fraction', () => {
    const expectedRate = getExtractedValue(results, 'printer_sample_rate');
    expect(printer.getSampleRate(player.playerID)).toMatchLiveGameWithDetails(expectedRate, {
      tolerance: 0,
      context: `${player.playerName} 3D Printer sample rate`,
    });
  });
});
