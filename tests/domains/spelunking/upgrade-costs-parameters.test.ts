import type { Player } from '../../../data/domain/player';
import type { Cooking } from '../../../data/domain/world-4/cooking';
import type { RoyalArmory } from '../../../data/domain/world-6/royalArmory/royalArmory';
import type { JellyOperator } from '../../../data/domain/world-7/jellyOperator';
import type { SushiStation } from '../../../data/domain/world-7/sushi';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
    ExtractionResults,
    getExtractedValue,
    loadExtractionResults,
    validateExtractionHealth,
} from '../../utils/live-game-data-loader';

describe('Spelunking shop upgrade cost parameters', () => {
    let extractionResults: ExtractionResults;
    let gameData: Map<string, unknown>;

    beforeAll(() => {
        extractionResults = loadExtractionResults('spelunking-upgrade-costs-data.json');
        validateExtractionHealth(extractionResults);
        gameData = loadGameDataFromSave('latest');
    });

    it('matches the account-best talent 235 bonus used in the shop cost discount', () => {
        const players = gameData.get('players') as Player[];
        const bestTalent235 = Math.max(
            0,
            ...players.map((player) => player.getTalentBonusAtInputs(235, player.finalTalentInputs)),
        );
        expect(bestTalent235).toMatchLiveGame(getExtractedValue(extractionResults, 'talent_235_bonus'), 0);
    });

    it('matches the Royal Armory total statue levels scaling talent 235', () => {
        const royalArmory = gameData.get('royalArmory') as RoyalArmory;
        expect(royalArmory.getTotalRoyalStatueLevels()).toMatchLiveGame(
            getExtractedValue(extractionResults, 'royal_statue_total_levels'),
            0,
        );
    });

    it('matches the Cooking SplkUpg meal bonus used in the shop cost discount', () => {
        const cooking = gameData.get('cooking') as Cooking;
        expect(cooking.getMealBonusForKey('SplkUpg')).toMatchLiveGame(
            getExtractedValue(extractionResults, 'meal_splkupg_bonus'),
            0,
        );
    });

    it('matches Sushi Station RoG bonuses 6 and 27 used in shop cost retention', () => {
        const sushi = gameData.get('sushi') as SushiStation;
        expect(sushi.getBonusFromIndex(6)).toMatchLiveGame(
            getExtractedValue(extractionResults, 'sushi_rog_bonus_6'),
            0,
        );
        expect(sushi.getBonusFromIndex(27)).toMatchLiveGame(
            getExtractedValue(extractionResults, 'sushi_rog_bonus_27'),
            0,
        );
    });

    it('matches Jelly Operator obstruction bonus 22 used in shop cost retention', () => {
        const jellyOperator = gameData.get('jellyOperator') as JellyOperator;
        expect(jellyOperator.getObstructionBonus(22)).toMatchLiveGame(
            getExtractedValue(extractionResults, 'jelly_obstruction_bonus_22'),
            0,
        );
    });
});
