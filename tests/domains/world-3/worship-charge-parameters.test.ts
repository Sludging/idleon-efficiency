import { Card } from '../../../data/domain/cards';
import type { Player } from '../../../data/domain/player';
import { getStatCards } from '../../../data/domain/player-stats';
import { TalentConst } from '../../../data/domain/talents';
import { getStampBonusForKey, type Stamp } from '../../../data/domain/world-1/stamps';
import type { Alchemy } from '../../../data/domain/world-2/alchemy/alchemy';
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
const extractionResultsName = 'worship-charge-data.json';

const parameterSpecs: Record<string, ParameterTestSpec> = {
  worship_stamp_charge: {
    description: 'Worship charge rate stamp bonus',
    extractionKey: 'worship_stamp_charge',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const stamps = gameData.get('stamps') as Stamp[][];
      return getStampBonusForKey(stamps, 'WorshipCharge', player);
    },
  },
  worship_stamp_max: {
    description: 'Worship max charge stamp bonus',
    extractionKey: 'worship_stamp_max',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const stamps = gameData.get('stamps') as Stamp[][];
      return getStampBonusForKey(stamps, 'WorshipMax', player);
    },
  },
  worship_po_max_charge_18b: {
    description: 'Post Office Worship max charge bonus',
    extractionKey: 'worship_po_max_charge_18b',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.getPostOfficeBonus('18b');
    },
  },
  worship_bubble_pope: {
    description: 'Call Me Pope active bubble bonus',
    extractionKey: 'worship_bubble_pope',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const alchemy = gameData.get('alchemy') as Alchemy;
      const popeFromActive = player.activeBubbles.find(bubble => bubble.data.bonusKey === 'worshipACTIVE');
      return popeFromActive ? alchemy.getBubbleBonusForKey('worshipACTIVE', player) : 0;
    },
  },
  worship_bubble_max_charge: {
    description: 'Gospel Leader bubble max charge bonus',
    extractionKey: 'worship_bubble_max_charge',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      const alchemy = gameData.get('alchemy') as Alchemy;
      return alchemy.getBubbleBonusForKey('maxCharge', player);
    },
  },
  worship_card_54_charge_rate: {
    description: 'Equipped cards Worship charge rate bonus',
    extractionKey: 'worship_card_54_charge_rate',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return Card.GetTotalBonusForId(getStatCards(player), 54);
    },
  },
  worship_card_52_max_charge: {
    description: 'Equipped cards Worship max charge bonus',
    extractionKey: 'worship_card_52_max_charge',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return Card.GetTotalBonusForId(getStatCards(player), 52);
    },
  },
  worship_buff_475_2: {
    description: 'Active Charge Siphon buff max charge bonus',
    extractionKey: 'worship_buff_475_2',
    domainExtractor: (gameData) => {
      const player = getTargetPlayer(gameData.get('players') as Player[]);
      return player.activeBuffs.some(buff => buff.skillIndex === TalentConst.ChargeSiphonIndex)
        ? player.getTalentBonusAtInputs(TalentConst.ChargeSiphonIndex, player.finalTalentInputs, true)
        : 0;
    },
  },
};

describe('Worship Domain - Charge Rate and Max Charge - Parameters', () => {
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
