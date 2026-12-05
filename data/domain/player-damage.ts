import { createStatBreakdown, type StatBreakdown } from './base/statBreakdown';
import type { Player } from './player';
import { buildPlayerDamageBasePools, getDamageAttributeContribution } from './player-damage-base';
import { buildPlayerDamagePercentPools } from './player-damage-percent';
import { buildPlayerDamageMultiplierPools } from './player-damage-multiplier';

export const buildMaximumDamageBreakdown = (
    data: Map<string, any>,
    player: Player,
    mapId: number = player.currentMapId,
): StatBreakdown => {
    const damageAttribute = getDamageAttributeContribution(data, player);
    return createStatBreakdown({
        id: 'player.maxDamage',
        name: 'Maximum Damage',
        format: 'number',
        pools: [
            {
                id: 'damage.stage.base',
                label: 'Base Damage',
                kind: 'base',
                subPools: buildPlayerDamageBasePools(data, player, damageAttribute),
                contributors: [],
            },
            {
                id: 'damage.stage.percent',
                label: 'Percent Damage',
                kind: 'multiply',
                subPools: buildPlayerDamagePercentPools(data, player, damageAttribute),
                contributors: [],
            },
            {
                id: 'damage.stage.multiplier',
                label: 'Damage Multipliers',
                kind: 'multiply',
                subPools: buildPlayerDamageMultiplierPools(data, player, mapId),
                contributors: [],
            },
        ],
    });
};

export const getMaximumDamage = (
    data: Map<string, any>,
    player: Player,
    mapId: number = player.currentMapId,
): number => buildMaximumDamageBreakdown(data, player, mapId).value;
