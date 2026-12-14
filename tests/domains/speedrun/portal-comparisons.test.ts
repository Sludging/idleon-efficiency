import { getSpeedrunPortalEstimate } from '../../../data/domain/speedrun-comparison';
import { prepareSpeedrunKillCredit } from '../../../data/domain/speedrun-kill-credit';
import type { SpeedrunCombatEstimate } from '../../../data/domain/speedrun';
import type { Player } from '../../../data/domain/player';
import type { Deathnote } from '../../../data/domain/world-3/construction/deathnote';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

describe('Speedrun portal kill counts', () => {
    const estimate: SpeedrunCombatEstimate = {
        reachable: true,
        maximumDamage: 100,
        multikillTiers: 0,
        multikillPercent: 0,
        killPerKill: 1,
        portalProgressPerKill: 100,
        killsNeeded: undefined,
    };

    it('needs one monster when its portal credit exactly meets the requirement', () => {
        const result = getSpeedrunPortalEstimate(estimate, 100);

        expect(result.reachable).toBe(true);
        expect(result.killsNeeded).toBe(1);
    });

    it('needs another monster when the requirement exceeds one monster of portal credit', () => {
        const result = getSpeedrunPortalEstimate(estimate, 101);

        expect(result.reachable).toBe(true);
        expect(result.killsNeeded).toBe(2);
    });

    it('rounds the monster count up when portal credit per kill is fractional', () => {
        const result = getSpeedrunPortalEstimate({ ...estimate, portalProgressPerKill: 2.5 }, 6);

        expect(result.reachable).toBe(true);
        expect(result.killsNeeded).toBe(3);
    });

    it('keeps an unreachable source without a monster count', () => {
        const result = getSpeedrunPortalEstimate({ ...estimate, reachable: false }, 100);

        expect(result.reachable).toBe(false);
        expect(result.killsNeeded).toBeUndefined();
    });

    it('keeps zero portal credit unreachable without a monster count', () => {
        const result = getSpeedrunPortalEstimate({ ...estimate, portalProgressPerKill: 0 }, 100);

        expect(result.reachable).toBe(false);
        expect(result.killsNeeded).toBeUndefined();
    });

    it('keeps negative portal credit unreachable without a monster count', () => {
        const result = getSpeedrunPortalEstimate({ ...estimate, portalProgressPerKill: -100 }, 100);

        expect(result.reachable).toBe(false);
        expect(result.killsNeeded).toBeUndefined();
    });

    it('keeps infinite portal credit unreachable without a monster count', () => {
        const result = getSpeedrunPortalEstimate({ ...estimate, portalProgressPerKill: Infinity }, 100);

        expect(result.reachable).toBe(false);
        expect(result.killsNeeded).toBeUndefined();
    });

    it('keeps NaN portal credit unreachable without a monster count', () => {
        const result = getSpeedrunPortalEstimate({ ...estimate, portalProgressPerKill: NaN }, 100);

        expect(result.reachable).toBe(false);
        expect(result.killsNeeded).toBeUndefined();
    });

    it('keeps an infinite requirement unreachable without a monster count', () => {
        const result = getSpeedrunPortalEstimate(estimate, Infinity);

        expect(result.reachable).toBe(false);
        expect(result.killsNeeded).toBeUndefined();
    });

    it('keeps a zero requirement unreachable without a monster count', () => {
        const result = getSpeedrunPortalEstimate(estimate, 0);

        expect(result.reachable).toBe(false);
        expect(result.killsNeeded).toBeUndefined();
    });

    it('caps saturated multikill tiers at 49 plus claimed Celestial Skulls', () => {
        const gameData = loadGameDataFromSave('latest');
        const players = gameData.get('players') as Player[];
        const deathnote = gameData.get('deathnote') as Deathnote;
        const credit = prepareSpeedrunKillCredit(gameData, players[0], 0);
        const saturated = credit.getForTarget(1, 1, 0, 1e300, 0);

        expect(saturated.multikillTiers).toBe(49 + deathnote.celestialSkulls.claimedSkulls);
    });
});
