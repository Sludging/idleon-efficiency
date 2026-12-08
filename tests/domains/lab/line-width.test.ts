import type { Player } from '../../../data/domain/player';
import { Lab, updateLabLineWidths } from '../../../data/domain/world-4/lab';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';
import {
  ExtractionResults,
  loadExtractionResults,
  validateExtractionHealth,
} from '../../utils/live-game-data-loader';

type NativeLabLineWidth = {
  playerIndex: number;
  name: string;
  lineWidth: number;
};

describe('Lab line width', () => {
  let results: ExtractionResults;
  let gameData: Map<string, any>;
  let players: Player[];
  let lab: Lab;
  let liveLineWidths: NativeLabLineWidth[];

  beforeAll(() => {
    results = loadExtractionResults('lab-line-width-data.json');
    validateExtractionHealth(results);
    gameData = loadGameDataFromSave('latest');
    players = gameData.get('players') as Player[];
    lab = gameData.get('lab') as Lab;
    liveLineWidths = results.extractions.lab_player_line_widths.result as NativeLabLineWidth[];
  });

  it('matches Lab connection line width for every character', () => {
    expect(liveLineWidths.length).toBe(players.length);

    for (const expected of liveLineWidths) {
      const breakdown = lab.getPlayerLineWidthBreakdown(expected.playerIndex);
      expect(breakdown.value).toMatchLiveGameWithDetails(expected.lineWidth, {
        tolerance: 0,
        context: `${expected.name} Lab line width`,
      });
      expect(players[expected.playerIndex].labInfo.lineWidth).toBe(breakdown.value);
    }
  });

  it('resolves prism connection thresholds using the same settled line-width formula as display', () => {
    // Build a mutable Lab and shallow player clones so the frozen shared save stays untouched.
    const thresholdLab = new Lab('lab');
    thresholdLab.init([], players.length);
    thresholdLab.bonuses.forEach((bonus, index) => {
      bonus.unlocked = lab.bonuses[index].unlocked;
      bonus.x = lab.bonuses[index].x;
      bonus.y = lab.bonuses[index].y;
    });
    thresholdLab.jewels.forEach((jewel, index) => {
      jewel.available = lab.jewels[index].available;
    });
    thresholdLab.playerCords = Object.fromEntries(
      Object.entries(lab.playerCords).map(([id, coord]) => [id, coord ? { ...coord } : coord]),
    );
    thresholdLab.playerChips = { ...lab.playerChips };

    const mutablePlayers = players.map(player => Object.assign(
      Object.create(Object.getPrototypeOf(player)),
      player,
      { labInfo: { ...player.labInfo } },
    ) as Player);

    const thresholdData = new Map<string, any>(gameData);
    thresholdData.set('lab', thresholdLab);
    thresholdData.set('players', mutablePlayers);

    // Move every tube character far from the prism, then test the first tube character
    // just outside vs just inside its settled line width (with jewels disconnected) from (43, 229).
    const firstTubeId = lab.playersInTubes[0]?.playerID;
    expect(firstTubeId).toBeDefined();
    for (const candidate of lab.playersInTubes) {
      thresholdLab.playerCords[candidate.playerID] = { x: 10_000, y: 229 };
    }

    // Distance along x from (43, 229) is 0.9604339 * dx.
    updateLabLineWidths(thresholdData);
    const settledWidth = thresholdLab.getPlayerLineWidthBreakdown(firstTubeId!).value;
    const dxJustOutside = Math.ceil((settledWidth + 2) / 0.9604339);
    const dxJustInside = Math.floor((settledWidth - 2) / 0.9604339);

    thresholdLab.playerCords[firstTubeId!] = { x: 43 + dxJustOutside, y: 229 };
    updateLabLineWidths(thresholdData);
    expect(thresholdLab.bonuses.some(bonus => bonus.active)).toBe(false);

    thresholdLab.playerCords[firstTubeId!] = { x: 43 + dxJustInside, y: 229 };
    thresholdLab.bonuses[0].x = thresholdLab.playerCords[firstTubeId!].x;
    thresholdLab.bonuses[0].y = 229;
    updateLabLineWidths(thresholdData);
    expect(thresholdLab.getPlayerLineWidthBreakdown(firstTubeId!).value).toBe(
      thresholdLab.getPlayerLineWidth(firstTubeId!),
    );
    expect(thresholdLab.getPlayerLineWidth(firstTubeId!)).toBe(settledWidth);
    expect(thresholdLab.bonuses[0].active).toBe(true);
  });

  it('rechecks connection range after Pure Opal Navette boosts Pyrite Rhombol without Black Diamond Rhinestone', () => {
    const rangeLab = new Lab('lab');
    rangeLab.init([], players.length);
    rangeLab.bonuses.forEach((bonus, index) => {
      bonus.unlocked = lab.bonuses[index].unlocked;
      bonus.x = lab.bonuses[index].x;
      bonus.y = lab.bonuses[index].y;
    });
    rangeLab.jewels.forEach((jewel, index) => {
      jewel.available = index === 16 ? false : lab.jewels[index].available;
    });
    rangeLab.playerCords = Object.fromEntries(
      Object.entries(lab.playerCords).map(([id, coord]) => [id, coord ? { ...coord } : coord]),
    );
    rangeLab.playerChips = { ...lab.playerChips };

    const firstTubeId = lab.playersInTubes[0]?.playerID;
    expect(firstTubeId).toBeDefined();
    for (const candidate of lab.playersInTubes) {
      rangeLab.playerCords[candidate.playerID] = { x: 10_000, y: 229 };
    }
    const anchorCoord = { x: 200, y: 229 };
    rangeLab.playerCords[firstTubeId!] = anchorCoord;

    // Co-locate Spelunker Obol (8), Pure Opal Navette (19), and Pyrite Rhombol (9) with the anchor player.
    rangeLab.bonuses[8].x = anchorCoord.x;
    rangeLab.bonuses[8].y = anchorCoord.y;
    rangeLab.jewels[19].data.x = anchorCoord.x;
    rangeLab.jewels[19].data.y = anchorCoord.y;
    rangeLab.jewels[9].data.x = anchorCoord.x;
    rangeLab.jewels[9].data.y = anchorCoord.y;
    // Keep Connection Range bonus (13) out of reach so only Pyrite Rhombol's boosted range matters.
    rangeLab.bonuses[13].x = 50_000;
    rangeLab.bonuses[13].y = 229;

    const rangeData = new Map<string, any>(gameData);
    rangeData.set('lab', rangeLab);

    // Measure Slab Sovereignty (15) range at 1.5x vs 1.6x Pyrite Rhombol multiplier,
    // and place Slab Sovereignty strictly inside the 1.6x-only band.
    rangeLab.bonuses[15].x = 50_000;
    rangeLab.bonuses[15].y = 229;
    updateLabLineWidths(rangeData);
    expect(rangeLab.jewels[16].active).toBe(false);
    expect(rangeLab.bonuses[8].active).toBe(true);
    expect(rangeLab.jewels[19].active).toBe(true);
    expect(rangeLab.jewels[9].active).toBe(true);

    // Pyrite Rhombol base bonus is 30: 1.5x gives 45px, 1.6x gives 48px (+3px from Pure Opal Navette).
    const baseRange15 = rangeLab.bonuses[15].getRange(0, 0);
    // Re-read extraPxFromBonuses indirectly by probing with bonus 15 just inside 1.6x range:
    // find the exact effective range using rangeLab's own bonuses/jewels.
    const extraPx =
      rangeLab.getDistance(anchorCoord.x, anchorCoord.y, anchorCoord.x + 1, anchorCoord.y);
    const taskBoard = gameData.get('taskboard');
    const equinox = gameData.get('equinox');
    const summoning = gameData.get('summoning');
    const merit = taskBoard.merits.find((m: any) => m.descLine1.includes('connection range in the Lab'));
    const extraPxFromBonuses =
      (merit ? merit.bonusPerLevel * merit.level : 0)
      + equinox.upgrades[6].getBonus()
      + (summoning.summonBonuses.find((b: any) => b.index == 4)?.getBonus() ?? 0);
    const rangeAt15x = rangeLab.bonuses[15].getRange(rangeLab.jewels[9].getBonus(1.5), extraPxFromBonuses);
    const rangeAt16x = rangeLab.bonuses[15].getRange(rangeLab.jewels[9].getBonus(1.6), extraPxFromBonuses);
    expect(rangeAt16x).toBeGreaterThan(rangeAt15x);
    expect(baseRange15).toBeGreaterThan(0);

    const targetDist = (rangeAt15x + rangeAt16x) / 2;
    rangeLab.bonuses[15].x = anchorCoord.x + targetDist / extraPx;
    rangeLab.bonuses[15].y = anchorCoord.y;

    updateLabLineWidths(rangeData);
    expect(rangeLab.jewels[16].active).toBe(false);
    expect(rangeLab.bonuses[15].active).toBe(true);
  });
});
