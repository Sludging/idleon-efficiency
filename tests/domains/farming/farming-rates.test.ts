import type { Player } from '../../../data/domain/player';
import type { Farming } from '../../../data/domain/world-6/farming';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

describe('Farming rates', () => {
  let results: ExtractionResults;
  let farming: Farming;
  let player: Player;

  beforeAll(() => {
    results = loadExtractionResults('farming-rates-data.json');
    validateExtractionHealth(results);
    const gameData = loadGameDataFromSave('latest');
    farming = gameData.get('farming') as Farming;
    player = getTargetPlayer(gameData.get('players') as Player[]);
  });

  it('matches account crop growth rate', () => {
    expect(farming.growthRate).toMatchLiveGameWithDetails(
      getExtractedValue(results, 'farming_growth_rate'),
      { tolerance: 0, context: 'Farming crop growth rate' },
    );
  });

  it('matches global crop evolution chance factor', () => {
    const plot = farming.farmPlots[0];
    const starSignEvoAligned = player.starSigns.some(sign => sign.aligned && sign.name === 'Cropiovo Minor');
    const starSignEvoActive = farming.starSignEvoInfinity || starSignEvoAligned;
    const silkrodeActive = starSignEvoAligned && player.getChipBonus('star') > 0;

    expect(plot.getEvolutionMultiplierBreakdown(starSignEvoActive, silkrodeActive).value).toMatchLiveGameWithDetails(
      getExtractedValue(results, 'farming_evo_chance_global_99'),
      { tolerance: 0, context: 'Farming global crop evolution chance' },
    );
  });

  it('matches plot 0 crop evolution chance for the active character star sign state', () => {
    const plot = farming.farmPlots[0];
    const starSignEvoAligned = player.starSigns.some(sign => sign.aligned && sign.name === 'Cropiovo Minor');
    const starSignEvoActive = farming.starSignEvoInfinity || starSignEvoAligned;
    const silkrodeActive = starSignEvoAligned && player.getChipBonus('star') > 0;

    expect(plot.getEvolutionChance(starSignEvoActive, silkrodeActive)).toMatchLiveGameWithDetails(
      getExtractedValue(results, 'farming_evo_chance_plot_0'),
      { tolerance: 0, context: 'Farming plot 0 crop evolution chance' },
    );
  });

  it('matches plot 0 overgrowth chance for the active character star sign state', () => {
    const plot = farming.farmPlots[0];
    const starSignOGAligned = player.starSigns.some(sign => sign.aligned && sign.name === 'O.G. Signalais');
    const starSignOGActive = farming.starSignOGInfinity || starSignOGAligned;
    const silkrodeActive = starSignOGAligned && player.getChipBonus('star') > 0;

    expect(plot.getPlotNextOGChance(starSignOGActive, silkrodeActive)).toMatchLiveGameWithDetails(
      getExtractedValue(results, 'farming_og_chance_plot_0'),
      { tolerance: 0, context: 'Farming plot 0 overgrowth chance' },
    );
  });

  it('matches plot 0 deterministic crop quantity multiplier', () => {
    const plot = farming.farmPlots[0];
    expect(plot.deterministicQuantityMultiplier).toMatchLiveGameWithDetails(
      getExtractedValue(results, 'farming_crop_value_det_plot_0'),
      { tolerance: 0, context: 'Farming plot 0 deterministic crop quantity multiplier' },
    );
  });
});
