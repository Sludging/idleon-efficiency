import type { Player } from './player';
import { buildAllAfkGainsBreakdowns } from './player-afk-gains';
import { buildMaximumDamageBreakdown } from './player-damage';
import { buildClassExperienceBreakdown } from './player-experience';
import { buildBaseMultikillBreakdown, buildMultikillPerTierBreakdown } from './player-multikill';

export const updatePlayerCombatBreakdowns = (accountData: Map<string, any>): void => {
    const players = accountData.get('players') as Player[];
    for (const player of players) {
        player.stats.setCombatBreakdowns({
            maxDamage: buildMaximumDamageBreakdown(accountData, player),
            classExp: buildClassExperienceBreakdown(accountData, player),
            baseMultikill: buildBaseMultikillBreakdown(accountData, player),
            multikillPerTier: buildMultikillPerTierBreakdown(accountData, player),
            afkGains: buildAllAfkGainsBreakdowns(accountData, player),
        });
    }
};
