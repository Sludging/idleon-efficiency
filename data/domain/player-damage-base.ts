import { Card } from './cards';
import { EquipmentBonus } from './equipment-effects';
import { Food, type BoostFoodEffectivenessInputs } from './items';
import { getStatCards } from './player-stats';
import type { Player } from './player';
import { ClassIndex } from './talents';
import { getStampBonusForKey, type Stamp } from './world-1/stamps';
import type { PlayerStatues } from './world-1/statues';
import type { Arcade } from './world-2/arcade';
import type { Alchemy } from './world-2/alchemy/alchemy';
import type { Sigils } from './world-2/alchemy/sigils';
import type { Hole } from './world-5/hole/hole';
import type { Meritocraty } from './world-7/meritocraty';
import type { UpgradeVault } from './upgradeVault';
import type { Orion } from './world-1/orion';
import type { GoldenFood } from './golden-food';
import type { ResourceFund } from './resourceFund';
import { lavaLog } from '../utility';
import {
    baseContributor,
    evaluateStatBreakdown,
    flatContributor,
    type ContributionPool,
    type SoftcapStage,
} from './base/statBreakdown';

const BASE_DAMAGE_SOFTCAP_STAGES: readonly SoftcapStage[] = [
    { mode: 'offset', threshold: 4_000, exponent: 0.91 },
    { mode: 'offset', threshold: 15_000, exponent: 0.84 },
];

export const getPrimaryDamageStat = (player: Player): number => {
    switch (player.getBaseClass()) {
        case ClassIndex.Warrior:
            return player.stats.strength;
        case ClassIndex.Archer:
            return player.stats.agility;
        case ClassIndex.Mage:
            return player.stats.wisdom;
        default:
            return player.stats.luck;
    }
};

export const getDamageAttributeContribution = (data: Map<string, any>, player: Player): number => {
    const primaryStat = getPrimaryDamageStat(player);
    const alchemy = data.get('alchemy') as Alchemy;
    return primaryStat * (1 + (
        player.getTalentBonusAtInputs(95, player.finalTalentInputs)
        + player.getTalentBonusAtInputs(455, player.finalTalentInputs)
        + player.getTalentBonusAtInputs(20, player.finalTalentInputs)
        + alchemy.getBubbleBonusForKey('W6', player)
        + alchemy.getBubbleBonusForKey('A6', player)
        + alchemy.getBubbleBonusForKey('M6', player)
    ) / 100);
};

export const getVaultKillTotal = (players: Player[], mapId: number): number => {
    let totalKills = 0;
    for (const currentPlayer of players) {
        totalKills += currentPlayer.killInfo.get(mapId) ?? 0;
    }
    return totalKills < 10 ? 0 : Math.floor(lavaLog(totalKills));
};

export const buildPlayerDamageBasePools = (
    data: Map<string, any>,
    player: Player,
    damageDealtStatType = getDamageAttributeContribution(data, player),
): ContributionPool[] => {
    const players = data.get('players') as Player[];
    const upgradeVault = data.get('upgradeVault') as UpgradeVault;
    const orion = data.get('orion') as Orion;
    const hole = data.get('hole') as Hole;
    const arcade = data.get('arcade') as Arcade;
    const alchemy = data.get('alchemy') as Alchemy;
    const stamps = data.get('stamps') as Stamp[][];
    const statues = data.get('statues') as PlayerStatues[];
    const sigils = data.get('sigils') as Sigils;
    const meritocraty = data.get('meritocraty') as Meritocraty;
    const goldenFood = data.get('goldenFood') as GoldenFood;
    const resourceFund = data.get('resourceFund') as ResourceFund;

    const weaponPower = player.stats.weaponPower;
    const weaponPowerBase = Math.pow((weaponPower * (1 + (
        player.getTalentBonusAtInputs(97, player.finalTalentInputs)
        + player.getTalentBonusAtInputs(277, player.finalTalentInputs)
        + player.getTalentBonusAtInputs(457, player.finalTalentInputs)
        + hole.majiks.IdleonUpgrades[4].getBonus()
    ) / 100) + player.getTalentBonusAtInputs(5, player.finalTalentInputs)) / 3, 2);
    const earlyCapBonus = Math.min(150, 2 * weaponPower + damageDealtStatType);
    const vault20Kills = upgradeVault.getBonusForId(20) * getVaultKillTotal(players, 24);
    const bubbleHp = alchemy.getBubbleBonusForKey('bdmgHP', player) * lavaLog(Math.max(player.health.getMaxHP() - 250, 1));
    const bubbleSpd = alchemy.getBubbleBonusForKey('bdmgSPD', player) * (Math.log2(Math.max(player.stats.movementSpeed - 0.1, 0)) / 0.25);
    const bubbleMp = alchemy.getBubbleBonusForKey('bdmgMP', player) * lavaLog(Math.max(player.health.getMaxMP() - 150, 1));
    const sigil4 = sigils.sigils[4].getBonus() * (1 + meritocraty.getCurrentBonus(21) / 100);
    const foodInputs: BoostFoodEffectivenessInputs = {
        boostFoodStamp: getStampBonusForKey(stamps, 'BFood'),
        foodStatue: statues[player.playerID].statues.find(statue => statue.index === 3)!.getBonus(player),
    };
    const foodBaseDamage = Food.getBaseDamageContribution(player, foodInputs, player.finalTalentInputs);

    return [
        {
            id: 'damage.base.core',
            label: 'Base Damage',
            kind: 'base',
            displayGroup: { id: 'base' },
            contributors: [
                baseContributor('damage.base.weaponPower', 'Weapon Power', weaponPowerBase, { sourceDomain: 'playerStats' }),
                flatContributor('damage.base.primaryStat', 'Primary Attribute', damageDealtStatType, { sourceDomain: 'playerStats' }),
                flatContributor('damage.base.goldenFood', 'Golden Food — Base Damage', goldenFood.getBaseDamage(player), { sourceDomain: 'goldenFood' }),
                flatContributor('damage.base.earlyWeaponStatCap', 'Early Weapon & Stat Bonus', earlyCapBonus, { sourceDomain: 'playerStats', cap: 150 }),
                flatContributor('damage.base.arcade0', 'Arcade — Base Damage', arcade.bonuses[0].getBonus(), { sourceDomain: 'arcade' }),
                flatContributor('damage.base.orion1', 'Orion Owl — Base Damage', orion.getGlobalBonus(1), { sourceDomain: 'orion' }),
                flatContributor('damage.base.vault0', 'Upgrade Vault — Base Damage', upgradeVault.getBonusForId(0), { sourceDomain: 'upgradeVault' }),
                flatContributor('damage.base.vault20', 'Upgrade Vault — Kill Base Damage', vault20Kills, { sourceDomain: 'upgradeVault' }),
            ],
        },
        {
            id: 'damage.base.secondary',
            label: 'Base Damage',
            kind: 'addFlat',
            displayGroup: { id: 'base' },
            contributors: [
                flatContributor('damage.base.stamps', 'Stamps — Base Damage', getStampBonusForKey(stamps, 'BaseDmg'), { sourceDomain: 'stamps' }),
                flatContributor('damage.base.equipment', 'Equipment — Base Damage', player.gear.getBonus(EquipmentBonus.BaseDamage), { sourceDomain: 'equipment' }),
                flatContributor('damage.base.statue0', 'Statues — Power Statue', statues[player.playerID].statues[0].getBonus(player), { sourceDomain: 'statues' }),
                flatContributor('damage.base.postOffice', 'Post Office — Base Damage', player.getPostOfficeBonus('basedmg'), { sourceDomain: 'postOffice' }),
                flatContributor('damage.base.bubbleHp', 'Alchemy — Big Meaty Claws', bubbleHp, { sourceDomain: 'alchemy' }),
                flatContributor('damage.base.bubbleSpd', 'Alchemy — Speed Base Damage', bubbleSpd, { sourceDomain: 'alchemy' }),
                flatContributor('damage.base.bubbleMp', 'Alchemy — MP Base Damage', bubbleMp, { sourceDomain: 'alchemy' }),
                flatContributor('damage.base.cards', 'Cards — Base Damage', Card.GetTotalBonusForId(getStatCards(player), 4), { sourceDomain: 'cards' }),
                flatContributor('damage.base.sigil4', 'Alchemy Sigil — Base Damage', sigil4, { sourceDomain: 'sigils' }),
                flatContributor('damage.base.fallEventCard', 'Cards — Fall Event', player.cardInfo!.cards.find(card => card.id === 'fallEvent2')!.getLevels(), { sourceDomain: 'cards' }),
                flatContributor('damage.base.resourceFund', 'Resource Fund — Base Damage', resourceFund.getBonusTotal(4, 0), { sourceDomain: 'resourceFund' }),
            ],
        },
        {
            id: 'damage.base.softcap',
            label: 'Base Damage Softcap',
            kind: 'softcap',
            stages: BASE_DAMAGE_SOFTCAP_STAGES,
            transformLabel: 'Base Damage Diminishing Returns',
            displayGroup: { id: 'base' },
            contributors: [],
        },
        {
            id: 'damage.base.postSoftcapFood',
            label: 'Post-Softcap Food Damage',
            kind: 'addFlat',
            displayGroup: { id: 'base' },
            contributors: [
                flatContributor('damage.base.food', 'Food — Base Damage', foodBaseDamage, { sourceDomain: 'food' }),
            ],
        },
    ];
};

export const getPlayerDamageBaseComponent = (
    data: Map<string, any>,
    player: Player,
    damageDealtStatType = getDamageAttributeContribution(data, player),
): number => evaluateStatBreakdown(buildPlayerDamageBasePools(data, player, damageDealtStatType));
