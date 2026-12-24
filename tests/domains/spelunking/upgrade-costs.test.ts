import { Spelunking } from '../../../data/domain/world-7/spelunking';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
    ExtractionResults,
    getExtractedValue,
    loadExtractionResults,
    validateExtractionHealth,
} from '../../utils/live-game-data-loader';

const costCases = [
    {
        index: 0,
        extractionKey: 'shop_upg_cost_0',
        description: 'base-tier (index < 52) unlocked upgrade cost at index 0 (Power)',
    },
    {
        index: 1,
        extractionKey: 'shop_upg_cost_1',
        description: 'base-tier (index < 52) unlocked high-level upgrade cost at index 1',
    },
    {
        index: 51,
        extractionKey: 'shop_upg_cost_51',
        description: 'boundary base-tier (index < 52) unlocked upgrade cost at index 51',
    },
    {
        index: 52,
        extractionKey: 'shop_upg_cost_52',
        description: 'mid-tier (52 <= index < 66) unlocked upgrade cost at index 52',
    },
    {
        index: 62,
        extractionKey: 'shop_upg_cost_62',
        description: 'mid-tier (52 <= index < 66) locked (level -1) unlock cost at index 62',
    },
    {
        index: 65,
        extractionKey: 'shop_upg_cost_65',
        description: 'boundary mid-tier (52 <= index < 66) locked (level -1) unlock cost at index 65',
    },
    {
        index: 66,
        extractionKey: 'shop_upg_cost_66',
        description: 'high-tier (index >= 66) locked (level -1) unlock cost at index 66',
    },
    {
        index: 67,
        extractionKey: 'shop_upg_cost_67',
        description: 'high-tier (index >= 66) locked (level -1) unlock cost at index 67 (Amber Supply Swap)',
    },
];

// Coverage note: the paired regular save exercises base-tier unlocked (< 52), mid-tier unlocked and locked
// (52..65), and high-tier locked (>= 66). Base-tier locked (< 52) and high-tier unlocked (>= 66) are not
// present in this save and remain uncovered until a save exercises those states.
describe('Spelunking shop upgrade costs', () => {
    let extractionResults: ExtractionResults;
    let spelunking: Spelunking;

    beforeAll(() => {
        extractionResults = loadExtractionResults('spelunking-upgrade-costs-data.json');
        validateExtractionHealth(extractionResults);
        spelunking = loadGameDataFromSave('latest').get('spelunking') as Spelunking;
    });

    costCases.forEach(({ index, extractionKey, description }) => {
        it(`matches ${description}`, () => {
            const liveValue = getExtractedValue(extractionResults, extractionKey);
            const upgrade = spelunking.upgrades[index];
            const options = {
                tolerance: 0,
                context: `Spelunking ${description}`,
            };

            expect(upgrade.getCost()).toMatchLiveGameWithDetails(liveValue, options);
            expect(upgrade.nextCost).toMatchLiveGameWithDetails(liveValue, options);
            expect(upgrade.getCost(spelunking.upgrades)).toMatchLiveGameWithDetails(liveValue, options);
        });
    });
});
