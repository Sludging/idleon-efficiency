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

    const mutablePlayers = players.map(player => Object.assign(
      Object.create(Object.getPrototypeOf(player)),
      player,
      { labInfo: { ...player.labInfo } },
    ) as Player);

    const thresholdData = new Map<string, any>(gameData);
    thresholdData.set('lab', thresholdLab);
    thresholdData.set('players', mutablePlayers);

    // Move every tube character far from the prism, then test the first tube character
    // just outside vs just inside its settled line width from the prism at (43, 229).
    const firstTubeId = lab.playersInTubes[0]?.playerID;
    expect(firstTubeId).toBeDefined();
    for (const candidate of lab.playersInTubes) {
      thresholdLab.playerCords[candidate.playerID] = { x: 10_000, y: 229 };
    }

    // Distance along x from (43, 229) is 0.9604339 * dx.
    const settledWidth = lab.getPlayerLineWidthBreakdown(firstTubeId!).value;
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
      mutablePlayers[firstTubeId!].labInfo.lineWidth,
    );
    expect(thresholdLab.bonuses[0].active).toBe(true);
  });
});
