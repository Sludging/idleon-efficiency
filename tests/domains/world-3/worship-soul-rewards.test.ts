import { Food } from '../../../data/domain/items';
import type { Player } from '../../../data/domain/player';
import { getTalentCalculationBonus } from '../../../data/domain/player-talent-calculations';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import type { Skilling } from '../../../data/domain/skilling';
import type { Worship } from '../../../data/domain/world-3/worship';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { getTargetPlayer } from '../../utils/target-player';

describe('Worship soul rewards', () => {
  let results: ExtractionResults;
  let gameData: Map<string, any>;
  let player: Player;
  let worship: Worship;
  let skilling: Skilling;

  beforeAll(() => {
    results = loadExtractionResults('worship-soul-rewards-core-data.json');
    validateExtractionHealth(results);
    gameData = loadGameDataFromSave('latest');
    player = getTargetPlayer(gameData.get('players') as Player[]);
    worship = gameData.get('worship') as Worship;
    skilling = gameData.get('skilling') as Skilling;
  });

  it('matches active character soul rewards for the active trial totem', () => {
    const trialIndex = getExtractedValue(results, 'worship_current_trial_type');
    const totem = worship.totemInfo[trialIndex];
    const worshipEfficiency = skilling.getSkillEfficiency(player.playerID, SkillsIndex.Worship);
    const foodBonus = Food.getWorshipSoulContribution(player);
    const talent57 = getTalentCalculationBonus(gameData, player, 57);
    const soulRewards = totem.getSoulRewards(worshipEfficiency, foodBonus, talent57, worship.dementiaSetAlwaysActive);

    expect(soulRewards).toMatchLiveGameWithDetails(
      getExtractedValue(results, 'worship_soul_rewards'),
      {
        tolerance: 0,
        context: `${player.playerName} soul rewards on ${totem.name}`,
      },
    );
  });
});
