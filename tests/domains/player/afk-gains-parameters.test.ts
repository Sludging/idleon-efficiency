import type { GoldenFood } from '../../../data/domain/golden-food';
import type { Player } from '../../../data/domain/player';
import { getEnhancedIdleBrawlingBonus } from '../../../data/domain/player-afk-gains';
import { getTalentCalculationBonus } from '../../../data/domain/player-talent-calculations';
import { getStarSignAfkBonus } from '../../../data/domain/starsigns';
import type { Tesseract } from '../../../data/domain/tesseract';
import type { Traps } from '../../../data/domain/world-3/traps';
import type { Divinity } from '../../../data/domain/world-5/divinity';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';
import { ParameterTestSpec } from '../../utils/parameter-test-config';
import { getTargetPlayer } from '../../utils/target-player';

const saveName = 'latest';
const extractionResultsName = 'player-afk-gains-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  // Coverage note: evaluates to 0 on latest.json and the retained public datasets because
  // the active map has no status-2 Arcane kills; status-1 shares getArcaneMapMultiBonus.
  afk_arcane_map_multi: {
    description: 'Tesseract Arcane Map AFK Gains bonus',
    extractionKey: 'afk_arcane_map_multi',
    domainExtractor: (gameData) => {
      const players = gameData.get('players') as Player[];
      const player = getTargetPlayer(players);
      const tesseract = gameData.get('tesseract') as Tesseract;
      return tesseract.getArcaneMapMultiBonus(player, players, 2);
    },
  },
  afk_talent_calc_650: {
    description: 'Rando Event Looty Star Talent AFK contribution',
    extractionKey: 'afk_talent_calc_650',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return getTalentCalculationBonus(gameData, player, 650);
    },
  },
  afk_talent_enh_79: {
    description: "Enhanced Sleepin' On The Job skill AFK contribution",
    extractionKey: 'afk_talent_enh_79',
    domainExtractor: (gameData) => {
      const players = gameData.get('players') as Player[];
      const player = getTargetPlayer(players);
      return getEnhancedIdleBrawlingBonus(player, players);
    },
  },
  // Coverage note: evaluates to 0 on latest.json and the retained public datasets because
  // each save's Trapping minigame high score is below the 225 threshold.
  afk_trap_mg_bonus_8: {
    description: 'Trapping minigame skill AFK bonus',
    extractionKey: 'afk_trap_mg_bonus_8',
    domainExtractor: (gameData) => {
      const traps = gameData.get('traps') as Traps;
      return traps.getMinigameBonus(8);
    },
  },
  afk_divinity_major_0: {
    description: 'Snehebatu Divinity major AFK bonus flag',
    extractionKey: 'afk_divinity_major_0',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const divinity = gameData.get('divinity') as Divinity;
      return divinity.getMajorBonus(player.playerID, 0);
    },
  },
  afk_divinity_minor_5: {
    description: 'Account-wide Goharut Divinity minor AFK bonus',
    extractionKey: 'afk_divinity_minor_5',
    domainExtractor: (gameData) => {
      const divinity = gameData.get('divinity') as Divinity;
      return divinity.getAccountMinorBonus(5);
    },
  },
  afk_golden_food: {
    description: 'Golden Food all-AFK Gains percentage',
    extractionKey: 'afk_golden_food',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const goldenFood = gameData.get('goldenFood') as GoldenFood;
      return goldenFood.getAllAfkPercent(player);
    },
  },
  afk_star_sign_fight: {
    description: 'Equipped Star Signs Fighting AFK Gains total',
    extractionKey: 'afk_star_sign_fight',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return getStarSignAfkBonus(player, 'fight');
    },
  },
  afk_star_sign_skill: {
    description: 'Equipped Star Signs Skilling AFK Gains total',
    extractionKey: 'afk_star_sign_skill',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return getStarSignAfkBonus(player, 'skill');
    },
  },
};

describe('Player Domain - AFK Gains - Parameters', () => {
  let extractionResults: ExtractionResults;
  let gameData: Map<string, any>;

  beforeAll(() => {
    extractionResults = loadExtractionResults(extractionResultsName);
    validateExtractionHealth(extractionResults);
    gameData = loadGameDataFromSave(saveName);
  });

  Object.entries(parameterSpecs).forEach(([_, spec]) => {
    it(`validates ${spec.description}`, () => {
      const liveValue = getExtractedValue(extractionResults, spec.extractionKey);
      const domainValue = spec.domainExtractor(gameData);
      expect(domainValue).toMatchLiveGame(liveValue, 0);
    });
  });
});
