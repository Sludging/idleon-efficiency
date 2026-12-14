import { Deathnote } from '../../../data/domain/world-3/construction/deathnote';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  getExtractedValue,
  loadExtractionResults,
  validateExtractionHealth,
  type ExtractionResults,
} from '../../utils/live-game-data-loader';

const saveName = 'latest';
const extractionResultsName = 'celestial-skulls-data.json';

describe('Deathnote Domain - Celestial Skulls', () => {
  let extractionResults: ExtractionResults;
  let deathnote: Deathnote;

  beforeAll(() => {
    extractionResults = loadExtractionResults(extractionResultsName);
    validateExtractionHealth(extractionResults);
    const gameData = loadGameDataFromSave(saveName);
    deathnote = gameData.get('deathnote') as Deathnote;
  });

  it('unlocks Celestial Skulls at Rift level 65 or higher', () => {
    expect(deathnote.celestialSkulls.unlocked).toBe(true);
  });

  it.each([
    { bonusIndex: 0 as const, key: 'class_exp_multi', label: 'Class EXP multiplier' },
    { bonusIndex: 1 as const, key: 'drop_rate_multi', label: 'Drop Rate multiplier' },
    { bonusIndex: 2 as const, key: 'research_exp_multi', label: 'Research EXP multiplier' },
  ])('matches live Celestial Skulls $label', ({ bonusIndex, key, label }) => {
    const liveValue = getExtractedValue(extractionResults, key);
    expect(deathnote.celestialSkulls.getBonus(bonusIndex)).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: `Celestial Skulls ${label}`,
    });
  });

  it('matches live kills required for next Celestial Skull', () => {
    const liveValue = getExtractedValue(extractionResults, 'kills_req');
    expect(deathnote.celestialSkulls.getKillsRequired()).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'Celestial Skulls kills required',
    });
  });

  it('matches live Crystal Skulls required for next Celestial Skull', () => {
    const liveValue = getExtractedValue(extractionResults, 'crystal_skulls_req');
    expect(deathnote.celestialSkulls.getCrystalSkullsRequired()).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'Celestial Skulls Crystal Skulls required',
    });
  });

  it('matches live Crystal Skull drop denominator', () => {
    const liveValue = getExtractedValue(extractionResults, 'crystal_skull_drop_denom');
    expect(deathnote.celestialSkulls.getCrystalSkullDropDenominator()).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'Celestial Skulls Crystal Skull drop denominator',
    });
  });

  it('matches live MaxOverkillTierz with Celestial Skulls bonus', () => {
    const liveValue = getExtractedValue(extractionResults, 'max_overkill_tierz');
    expect(49 + deathnote.celestialSkulls.getMaxOverkillTierBonus()).toMatchLiveGameWithDetails(liveValue, {
      tolerance: 0,
      context: 'MaxOverkillTierz including Celestial Skulls bonus',
    });
  });

  it('tracks all 5 completion tasks for the current target mob and marks Red Mushroom Knockout complete', () => {
    const celestial = deathnote.celestialSkulls;
    expect(celestial.targetMobInfo).toBeDefined();
    expect(celestial.targetMobInfo?.mobId).toBe('mushR');
    expect(celestial.tasks).toHaveLength(5);
    expect(celestial.tasks.map(task => task.id)).toEqual([
      'kills',
      'knockout',
      'medallion',
      'arcane',
      'crystalSkulls',
    ]);
    // Red Mushroom is absent from RandoList[104] (index -1), so knockouts > -1 marks it complete.
    expect(celestial.tasks.find(task => task.id === 'knockout')?.completed).toBe(true);
    expect(celestial.getTotalMobCount()).toBeGreaterThanOrEqual(100);
    expect(celestial.getUpcomingMobs(3)).toHaveLength(3);

    const prepRows = celestial.getUpcomingPrepRows();
    expect(prepRows.length).toBe(celestial.getTotalMobCount() - celestial.claimedSkulls - 1);
    expect(prepRows[0].flatIndex).toBe(celestial.claimedSkulls + 1);
    expect(prepRows[0].requiredKills).toBeCloseTo(celestial.getKillsRequired(prepRows[0].flatIndex), 6);
    expect(prepRows[0].killsDone).toBe(prepRows[0].currentKills > prepRows[0].requiredKills);
  });
});
