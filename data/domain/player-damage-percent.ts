import type { Account } from './account';
import type { Player } from './player';
import type { UpgradeVault } from './upgradeVault';
import type { Bribe } from './world-1/bribes';
import { getStampBonusForKey, type Stamp } from './world-1/stamps';
import type { PlayerStatues } from './world-1/statues';
import type { Orion } from './world-1/orion';
import type { Poppy } from './world-2/poppy';
import type { Alchemy } from './world-2/alchemy/alchemy';
import type { Bubba } from './world-3/bubba';
import type { Dungeons } from './dungeons';
import type { Quests } from './quests';
import type { Hole } from './world-5/hole/hole';
import type { Divinity } from './world-5/divinity';
import type { Summoning } from './world-6/summoning';
import type { Farming } from './world-6/farming';
import type { GoldenFood } from './golden-food';
import type { ResourceFund } from './resourceFund';
import type { Spelunking } from './world-7/spelunking';
import { SkillsIndex } from './SkillsIndex';
import { lavaLog } from '../utility';
import { getSecondCurveTalentBonus, getTalentCalculationBonus } from './player-talent-calculations';
import { getVaultKillTotal } from './player-damage-base';
import {
    baseContributor,
    evaluateStatBreakdown,
    multiplierContributor,
    percentContributor,
    type ContributionPool,
    type SoftcapStage,
} from './base/statBreakdown';

const PERCENT_DAMAGE_SOFTCAP_STAGES: readonly SoftcapStage[] = [
    { mode: 'offset', threshold: 100, exponent: 0.86 },
    { mode: 'ratio', threshold: 2_000_000, exponent: 0.5 },
    { mode: 'ratio', threshold: 100_000_000, exponent: 0.3 },
];

export const buildPlayerDamagePercentPools = (
    data: Map<string, any>,
    player: Player,
    damageDealtStatType: number,
): ContributionPool[] => {
    const players = data.get('players') as Player[];
    const account = data.get('account') as Account;
    const upgradeVault = data.get('upgradeVault') as UpgradeVault;
    const bribes = data.get('bribes') as Bribe[];
    const quests = data.get('quests') as Quests;
    const stamps = data.get('stamps') as Stamp[][];
    const farming = data.get('farming') as Farming;
    const statues = data.get('statues') as PlayerStatues[];
    const orion = data.get('orion') as Orion;
    const poppy = data.get('poppy') as Poppy;
    const alchemy = data.get('alchemy') as Alchemy;
    const bubba = data.get('bubba') as Bubba;
    const dungeons = data.get('dungeons') as Dungeons;
    const spelunking = data.get('spelunking') as Spelunking;
    const divinity = data.get('divinity') as Divinity;
    const summoning = data.get('summoning') as Summoning;
    const goldenFood = data.get('goldenFood') as GoldenFood;
    const hole = data.get('hole') as Hole;
    const resourceFund = data.get('resourceFund') as ResourceFund;

    const smithingTalentBonus = player.getTalentBonusAtInputs(284, player.finalTalentInputs)
        * (Math.min(100, player.skills.get(SkillsIndex.Smithing)!.level) / 10);
    const minigameTalentBonus = getSecondCurveTalentBonus(player, 463) * Math.floor(account.minigameHighscores[0] / 25);
    const speedTalentBonus = player.getTalentBonusAtInputs(290, player.finalTalentInputs)
        * Math.floor(Math.min(player.stats.movementSpeed - 1, 10) / 0.15);
    const bribe30 = bribes.find(bribe => bribe.bribeIndex === 30)!;
    const bribe20 = bribes.find(bribe => bribe.bribeIndex === 20)!;

    return [
        {
            id: 'damage.percent.base',
            label: 'Percent Damage Base',
            kind: 'base',
            contributors: [
                baseContributor('damage.percent.baseOne', 'Base', 1),
            ],
        },
        {
            id: 'damage.percent.initialAdditive',
            label: 'Percent Damage Bonuses',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'additive' },
            contributors: [
                percentContributor('damage.percent.primaryStat', 'Primary Attribute', Math.pow(damageDealtStatType, 0.7), { sourceDomain: 'playerStats' }),
                percentContributor('damage.percent.vault27', 'Upgrade Vault — Kill Damage', upgradeVault.getBonusForId(27) * getVaultKillTotal(players, 13), { sourceDomain: 'upgradeVault' }),
                percentContributor('damage.percent.vault15', 'Upgrade Vault — Randomizer', upgradeVault.getBonusForId(15) * account.randomizerMonsterTargetsCompleted, { sourceDomain: 'upgradeVault' }),
                percentContributor('damage.percent.vault10', 'Upgrade Vault — Damage', 0.4 * upgradeVault.getBonusForId(10), { sourceDomain: 'upgradeVault' }),
                percentContributor('damage.percent.bribe30', `Bribes — ${bribe30.name}`, bribe30.getBonus(), { sourceDomain: 'bribes' }),
                percentContributor('damage.percent.bribe20', `Bribes — ${bribe20.name}`, bribe20.getBonus(), { sourceDomain: 'bribes' }),
                percentContributor('damage.percent.stamps', 'Stamps — Damage %', getStampBonusForKey(stamps, 'PctDmg'), { sourceDomain: 'stamps' }),
                percentContributor('damage.percent.landRank14', 'Farming — Land Rank Damage', farming.landrankDatabase.getUpgradeBonusForPlayer(14, player), { sourceDomain: 'farming' }),
                percentContributor('damage.percent.statue22', 'Statues — Damage %', statues[player.playerID].statues.find(statue => statue.index === 22)!.getBonus(player), { sourceDomain: 'statues' }),
                percentContributor('damage.percent.talent113', 'Talents — Warrior Damage', player.getTalentBonusAtInputs(113, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent86', 'Talents — Meat Shank', lavaLog(Math.max(player.health.getMaxHP(), 1)) * player.getTalentBonusAtInputs(86, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent446', 'Talents — Overclocked Energy', lavaLog(Math.max(player.health.getMaxMP(), 1)) * player.getTalentBonusAtInputs(446, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.orion2', 'Orion Owl — Damage %', orion.getGlobalBonus(2), { sourceDomain: 'orion' }),
                percentContributor('damage.percent.poppy4', 'Poppy Kangaroo — Damage %', poppy.getGlobalBonus(4), { sourceDomain: 'poppy' }),
                percentContributor('damage.percent.bubba4', 'Bubba — Damage %', bubba.getGlobalBonus(4), { sourceDomain: 'bubba' }),
                percentContributor('damage.percent.vault80', 'Upgrade Vault — Late Damage', upgradeVault.getBonusForId(80), { sourceDomain: 'upgradeVault' }),
                percentContributor('damage.percent.spelunking64', 'Spelunking — Damage %', spelunking.getUpgradeBonus(64), { sourceDomain: 'spelunking' }),
            ],
        },
        {
            id: 'damage.percent.smithingTalent',
            label: 'Smithing Damage Talent',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'additive' },
            contributors: [
                percentContributor('damage.percent.talent284', 'Talents — Smithing Level Damage', smithingTalentBonus, { sourceDomain: 'talents' }),
            ],
        },
        {
            id: 'damage.percent.summoningWin0',
            label: 'Summoning Damage',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'additive' },
            contributors: [
                percentContributor('damage.percent.summoning0', 'Summoning — Winner Damage', summoning.getSummoningWinnerBonusFromIndex(0), { sourceDomain: 'summoning' }),
            ],
        },
        {
            id: 'damage.percent.talentBubblePool',
            label: 'Talents, Bubbles & Quests',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'additive' },
            contributors: [
                percentContributor('damage.percent.talent463', 'Talents — Minigame Highscore', minigameTalentBonus, { sourceDomain: 'talents' }),
                percentContributor('damage.percent.bubbleW12', 'Alchemy — Warrior Damage Bubble', alchemy.getBubbleBonusForKey('W12', player), { sourceDomain: 'alchemy' }),
                percentContributor('damage.percent.bubbleA12', 'Alchemy — Archer Damage Bubble', alchemy.getBubbleBonusForKey('A12', player), { sourceDomain: 'alchemy' }),
                percentContributor('damage.percent.bubbleM12', 'Alchemy — Mage Damage Bubble', alchemy.getBubbleBonusForKey('M12', player), { sourceDomain: 'alchemy' }),
                percentContributor('damage.percent.talent31', 'Talents — Skillage Damage', getTalentCalculationBonus(data, player, 31), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent110', 'Talents — Apocalypse Zow', getTalentCalculationBonus(data, player, 110), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent125', 'Talents — Precision Power', player.getTalentBonusAtInputs(125, player.finalTalentInputs) * getTalentCalculationBonus(data, player, 125), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent485', 'Talents — Virile Vials', getTalentCalculationBonus(data, player, 485), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent305', 'Talents — Looty Mc Shooty', getTalentCalculationBonus(data, player, 305) / 50, { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent470', 'Talents — Stamp Damage', getTalentCalculationBonus(data, player, 470) / 10, { sourceDomain: 'talents' }),
                percentContributor('damage.percent.hole57', 'Hole — Schematic Damage', hole.getSchematicBonus(57, 0), { sourceDomain: 'hole' }),
                percentContributor('damage.percent.talent290', 'Talents — Speedna', speedTalentBonus, { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent656', 'Star Talent — Equinox Damage', getTalentCalculationBonus(data, player, 656), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent649', 'Star Talent — Island Currency', lavaLog(account.island0Currency) * player.getTalentBonusAtInputs(649, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent638', 'Star Talent — Dungeon Rank', lavaLog(dungeons.xp) * player.getTalentBonusAtInputs(638, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.talent658', 'Star Talent — Completed Quests', Math.min(quests.getTotalQuestsComplete(), player.getTalentBonusAtInputs(658, player.finalTalentInputs)), { sourceDomain: 'talents' }),
                percentContributor('damage.percent.divinity7', 'Divinity — Nobisect Minor Link', divinity.getMinorBonus(player.playerID, 7), { sourceDomain: 'divinity' }),
                percentContributor('damage.percent.resourceFund', 'Resource Fund — Total Damage', resourceFund.getBonusTotal(4, 1), { sourceDomain: 'resourceFund' }),
            ],
        },
        {
            id: 'damage.percent.goldenFood',
            label: 'Golden Food Damage',
            kind: 'multiply',
            displayGroup: { id: 'additive' },
            contributors: [
                multiplierContributor('damage.percent.goldenFoodMulti', 'Golden Food — Damage', goldenFood.getDamageMultiplier(player), { sourceDomain: 'goldenFood' }),
            ],
        },
        {
            id: 'damage.percent.softcap',
            label: 'Percent Damage Softcap',
            kind: 'softcap',
            stages: PERCENT_DAMAGE_SOFTCAP_STAGES,
            transformLabel: 'Percent Damage Diminishing Returns',
            displayGroup: { id: 'additive' },
            contributors: [],
        },
    ];
};

export const getPlayerDamagePercentComponent = (
    data: Map<string, any>,
    player: Player,
    damageDealtStatType: number,
): number => evaluateStatBreakdown(buildPlayerDamagePercentPools(data, player, damageDealtStatType));
