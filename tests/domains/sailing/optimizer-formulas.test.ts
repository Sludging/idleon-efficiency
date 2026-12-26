import { loadExtractionResults, validateExtractionHealth } from '../../utils/live-game-data-loader';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import { getIslandArtifactTierDenominator } from '../../../data/domain/world-5/sailing/artifactChance';
import { ArtifactStatus } from '../../../data/domain/world-5/sailing/artifacts';
import type { Sailing } from '../../../data/domain/world-5/sailing/sailing';

type BoatCloudBonus = { index: number; bonus: number };
type IslandTierChance = { island: number; value: number };
type TierUnlockFlags = {
    eldritch: boolean;
    sovereign: boolean;
    omnipotent: boolean;
    transcendent: boolean;
    verisimilitude: boolean;
};

const extractionResults = loadExtractionResults('sailing-optimizer-formulas-data.json');
validateExtractionHealth(extractionResults);

const cloudBonuses = extractionResults.extractions.cloud_discover_bonuses.result as BoatCloudBonus[];
const arrowheadTierBonus = extractionResults.extractions.arrowhead_tier_bonus.result as number;
const tierUnlocks = extractionResults.extractions.artifact_tier_unlocks.result as TierUnlockFlags;

const tierSuites: Array<{
    name: string;
    tier: ArtifactStatus;
    cases: IslandTierChance[];
}> = [
    { name: 'Ancient', tier: ArtifactStatus.Ancient, cases: extractionResults.extractions.ancient_chances.result as IslandTierChance[] },
    { name: 'Eldritch', tier: ArtifactStatus.Eldritch, cases: extractionResults.extractions.eldritch_chances.result as IslandTierChance[] },
    { name: 'Sovereign', tier: ArtifactStatus.Sovereign, cases: extractionResults.extractions.sovereign_chances.result as IslandTierChance[] },
    { name: 'Omnipotent', tier: ArtifactStatus.Omnipotent, cases: extractionResults.extractions.omnipotent_chances.result as IslandTierChance[] },
    { name: 'Transcendent', tier: ArtifactStatus.Transcendent, cases: extractionResults.extractions.transcendent_chances.result as IslandTierChance[] },
    { name: 'Verisimilitude', tier: ArtifactStatus.Verisimilitude, cases: extractionResults.extractions.verisimilitude_chances.result as IslandTierChance[] },
];

describe('Sailing optimizer formulas (v1.27 offline extraction)', () => {
    let sailing: Sailing;

    beforeAll(() => {
        const gameData = loadGameDataFromSave('latest');
        sailing = gameData.get('sailing') as Sailing;
    });

    it.each(cloudBonuses)('matches CloudDiscoverBonus for boat $index', ({ index, bonus }) => {
        const boat = sailing.boats.find(candidate => candidate.index === index);
        if (!boat) {
            throw new Error(`Owned Sailing boat ${index} not found`);
        }

        expect(boat.getCloudDiscoverBonus()).toMatchLiveGameWithDetails(bonus, {
            tolerance: 0,
            context: `CloudDiscoverBonus for Sailing boat ${index}`,
        });
    });

    it('matches Arrowhead tier bonus and artifact tier unlock flags', () => {
        expect(sailing.arrowheadTierBonus).toMatchLiveGameWithDetails(arrowheadTierBonus, {
            tolerance: 0,
            context: 'Arrowhead ArtifactBonus(9, 1)',
        });
        expect(sailing.eldritchUnlocked).toBe(tierUnlocks.eldritch);
        expect(sailing.sovereignUnlocked).toBe(tierUnlocks.sovereign);
        expect(sailing.omnipotentUnlocked).toBe(tierUnlocks.omnipotent);
        expect(sailing.transcendentUnlocked).toBe(tierUnlocks.transcendent);
        expect(sailing.verisimilitudeUnlocked).toBe(tierUnlocks.verisimilitude);
    });

    describe.each(tierSuites)('$name tier denominators', ({ tier, cases }) => {
        it.each(cases)('matches denominator on island $island', ({ island, value }) => {
            expect(getIslandArtifactTierDenominator(sailing, island, tier)).toMatchLiveGameWithDetails(value, {
                tolerance: 0,
                context: `Sailing tier ${ArtifactStatus[tier]} denominator for island ${island}`,
            });
        });
    });
});
