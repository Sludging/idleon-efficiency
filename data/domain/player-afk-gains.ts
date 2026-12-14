import type { Account } from './account';
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from './base/statBreakdown';
import { Card } from './cards';
import { getCompanionActiveBonus, type Companion } from './companions';
import type { Compass } from './compass';
import type { DailyGifts } from './dailyGifts';
import { PassiveType, type Dungeons } from './dungeons';
import { EquipmentBonus } from './equipment-effects';
import type { EventShop } from './eventShop';
import type { Family } from './family';
import type { GoldenFood } from './golden-food';
import type { Guild } from './guild';
import type { EquipmentSets } from './misc/equipmentSets';
import type { Player } from './player';
import { getStatCards } from './player-stats';
import { getTalentCalculationBonus } from './player-talent-calculations';
import type { ResourceFund } from './resourceFund';
import { getStarSignAfkBonus } from './starsigns';
import { ClassIndex, Talent } from './talents';
import type { TaskBoard } from './tasks';
import type { Tesseract } from './tesseract';
import type { UpgradeVault } from './upgradeVault';
import type { Bribe } from './world-1/bribes';
import type { Alchemy } from './world-2/alchemy/alchemy';
import type { Sigils } from './world-2/alchemy/sigils';
import type { Arcade } from './world-2/arcade';
import type { Poppy } from './world-2/poppy';
import type { Votes } from './world-2/votes';
import type { Shrine } from './world-3/construction/shrines';
import type { Prayer } from './world-3/prayers';
import type { Traps } from './world-3/traps';
import type { Divinity } from './world-5/divinity';
import type { Hole } from './world-5/hole/hole';
import type { Summoning } from './world-6/summoning';
import type { Meritocraty } from './world-7/meritocraty';

export type AfkActivity =
    | 'Fighting'
    | 'Mining'
    | 'Chopping'
    | 'Fishing'
    | 'Catching'
    | 'Cooking'
    | 'Laboratory';

export const AFK_ACTIVITIES: readonly AfkActivity[] = [
    'Fighting',
    'Mining',
    'Chopping',
    'Fishing',
    'Catching',
    'Cooking',
    'Laboratory',
];

export type PlayerAfkGainsBreakdowns = Record<AfkActivity, StatBreakdown>;

const MINING_HARDMODE_MAPS = new Set<number>([3, 25, 33, 34, 35, 44, 45]);

const ACTIVITY_LABELS: Readonly<Record<AfkActivity, string>> = {
    Fighting: 'Fighting AFK Gains',
    Mining: 'Mining AFK Gains',
    Chopping: 'Chopping AFK Gains',
    Fishing: 'Fishing AFK Gains',
    Catching: 'Catching AFK Gains',
    Cooking: 'Cooking AFK Gains',
    Laboratory: 'Laboratory AFK Gains',
};

export const createEmptyAfkGainsBreakdown = (activity: AfkActivity): StatBreakdown => createStatBreakdown({
    id: `player.afkGains.${activity.toLowerCase()}`,
    name: ACTIVITY_LABELS[activity],
    format: 'percent',
    suffix: '%',
    pools: [],
});

export const createEmptyPlayerAfkGainsBreakdowns = (): PlayerAfkGainsBreakdowns => ({
    Fighting: createEmptyAfkGainsBreakdown('Fighting'),
    Mining: createEmptyAfkGainsBreakdown('Mining'),
    Chopping: createEmptyAfkGainsBreakdown('Chopping'),
    Fishing: createEmptyAfkGainsBreakdown('Fishing'),
    Catching: createEmptyAfkGainsBreakdown('Catching'),
    Cooking: createEmptyAfkGainsBreakdown('Cooking'),
    Laboratory: createEmptyAfkGainsBreakdown('Laboratory'),
});

export const getEnhancedIdleBrawlingBonus = (player: Player, players: readonly Player[]): number => {
    const enhancementEclipseBonus = Talent.getAccountTalentBonus(players, 49, player.finalTalentInputs);
    if (enhancementEclipseBonus < 100) {
        return 0;
    }
    return player.getTalentBonusAtInputs(79, player.finalTalentInputs);
};

const buildCoveFightingAfkBreakdown = (
    hole: Hole,
    idPrefix: string,
    hasSacredMethodsBundle: boolean,
): StatBreakdown => {
    const coveUpgrade8 = hole.cove.upgrades[8];
    const coveUpgrade13 = hole.cove.upgrades[13];

    return createStatBreakdown({
        id: idPrefix,
        name: ACTIVITY_LABELS.Fighting,
        format: 'percent',
        suffix: '%',
        pools: [
            {
                id: `${idPrefix}.base`,
                label: 'Base',
                kind: 'base',
                contributors: [
                    baseContributor(`${idPrefix}.coveBase`, 'Cove Base Fighting AFK', 10, { sourceDomain: 'hole' }),
                ],
            },
            {
                id: `${idPrefix}.coveAdditive`,
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'raw',
                contributors: [
                    percentContributor(
                        `${idPrefix}.coveUpgrade8`,
                        coveUpgrade8.name,
                        coveUpgrade8.getBonus(),
                        { sourceDomain: 'hole' },
                    ),
                    percentContributor(
                        `${idPrefix}.coveUpgrade13`,
                        coveUpgrade13.name,
                        coveUpgrade13.getBonus(),
                        { sourceDomain: 'hole' },
                    ),
                ],
            },
            {
                id: `${idPrefix}.multipliers`,
                label: 'Multipliers',
                kind: 'multiply',
                contributors: [
                    multiplierContributor(
                        `${idPrefix}.bundleBunU`,
                        'Sacred Methods Bundle',
                        hasSacredMethodsBundle ? 1.3 : 1,
                        { sourceDomain: 'gemShop' },
                    ),
                ],
            },
            {
                id: `${idPrefix}.clamp`,
                label: 'Minimum AFK Gain',
                kind: 'clamp',
                min: 1,
                contributors: [],
            },
        ],
    });
};

const buildSharedAllAfkContributors = (
    data: Map<string, any>,
    player: Player,
    idPrefix: string,
    hasSacredMethodsBundle: boolean,
): BreakdownContributor[] => {
    const arcade = data.get('arcade') as Arcade;
    const companions = data.get('companions') as Companion[];
    const compass = data.get('compass') as Compass;
    const divinity = data.get('divinity') as Divinity;
    const dungeons = data.get('dungeons') as Dungeons;
    const equipmentSets = data.get('equipmentSets') as EquipmentSets;
    const eventShop = data.get('eventShop') as EventShop;
    const goldenFood = data.get('goldenFood') as GoldenFood;
    const poppy = data.get('poppy') as Poppy;
    const shrines = data.get('shrines') as Shrine[];
    const summoning = data.get('summoning') as Summoning;
    const taskBoard = data.get('taskboard') as TaskBoard;
    const upgradeVault = data.get('upgradeVault') as UpgradeVault;
    const votes = data.get('votes') as Votes;

    const mapId = player.currentMapId;
    const talentInputs = player.finalTalentInputs;
    const w2Merit2Bonus = taskBoard.merits[10].level > player.playerID ? 2 : 0;
    const arcade6Bonus = arcade.bonuses[6].getBonus();
    const compass57Bonus = compass.getUpgradeBonus(57);
    const voidSetBonus = equipmentSets.getSetBonus('VOID_SET');
    const flurbo7Bonus = dungeons.passives.get(PassiveType.Flurbo)![7].getBonus();
    const divinityMajor0Bonus = 30 * divinity.getMajorBonus(player.playerID, 0);
    const divinityMinor5Bonus = divinity.getAccountMinorBonus(5);
    const companion6 = companions.find(companion => companion.id === 6)!;
    const companion25 = companions.find(companion => companion.id === 25)!;
    const companion6Bonus = getCompanionActiveBonus(companions, 6);
    const companion25Bonus = getCompanionActiveBonus(companions, 25);
    const shrine8 = shrines[8];
    const shrine8Bonus = shrine8.getBonus(mapId);
    const talentCalc650Bonus = getTalentCalculationBonus(data, player, 650);
    const summoningWin11Bonus = summoning.summonBonuses.find(bonus => bonus.index === 11)!.getBonus();
    const goldenFoodAllAfk = goldenFood.getAllAfkPercent(player);
    const emperorCard = player.cardInfo!.cards.find(card => card.id === 'w6d3')!;
    const emperorCardBonus = 1.5 * emperorCard.getLevels();
    const poppy5Bonus = poppy.getGlobalBonus(5);
    const votes6Bonus = votes.getCurrentBonus(6);
    const eventShop5Bonus = eventShop.isBonusOwned(5) ? 20 : 0;
    const vault23Bonus = upgradeVault.getBonusForId(23);
    const bundleBunUBonus = hasSacredMethodsBundle ? 30 : 0;
    const talent621Bonus = player.getTalentBonusAtInputs(621, talentInputs);

    return [
        percentContributor(`${idPrefix}.w2Merit2`, 'World 2 Merit: Character AFK Gains', w2Merit2Bonus, {
            sourceDomain: 'taskBoard',
            cap: 2,
        }),
        percentContributor(`${idPrefix}.arcade6`, 'AFK Gains', arcade6Bonus, { sourceDomain: 'arcade' }),
        percentContributor(`${idPrefix}.compass57`, 'Compass AFK Gains', compass57Bonus, { sourceDomain: 'compass' }),
        percentContributor(`${idPrefix}.voidSet`, 'Void Imperium Set', voidSetBonus, { sourceDomain: 'equipmentSets' }),
        percentContributor(`${idPrefix}.flurbo7`, 'Flurbo AFK Gains', flurbo7Bonus, { sourceDomain: 'dungeons' }),
        percentContributor(`${idPrefix}.divinityMajor0`, 'Snehebatu Major Link', divinityMajor0Bonus, {
            sourceDomain: 'divinity',
            cap: 30,
        }),
        percentContributor(`${idPrefix}.divinityMinor5`, 'Goharut Minor Link (Account)', divinityMinor5Bonus, {
            sourceDomain: 'divinity',
        }),
        percentContributor(`${idPrefix}.companion6`, `Companion — ${companion6.name}`, companion6Bonus, {
            sourceDomain: 'companions',
        }),
        percentContributor(`${idPrefix}.companion25`, `Companion — ${companion25.name}`, companion25Bonus, {
            sourceDomain: 'companions',
        }),
        percentContributor(`${idPrefix}.shrine8`, shrine8.name, shrine8Bonus, {
            sourceDomain: 'shrines',
        }),
        percentContributor(`${idPrefix}.talent650`, 'Rando Event Looty', talentCalc650Bonus, {
            sourceDomain: 'talents',
        }),
        percentContributor(`${idPrefix}.summoningWin11`, 'Summoning Winner Bonus', summoningWin11Bonus, {
            sourceDomain: 'summoning',
        }),
        percentContributor(`${idPrefix}.goldenFood`, 'Golden Food (All AFK)', goldenFoodAllAfk, {
            sourceDomain: 'goldenFood',
        }),
        percentContributor(`${idPrefix}.cardW6d3`, `${emperorCard.displayName} Card`, emperorCardBonus, {
            sourceDomain: 'cards',
        }),
        percentContributor(`${idPrefix}.poppy5`, 'Poppy AFK Gains', poppy5Bonus, { sourceDomain: 'poppy' }),
        percentContributor(`${idPrefix}.votes6`, 'Weekly Ballot AFK Gains', votes6Bonus, { sourceDomain: 'votes' }),
        percentContributor(`${idPrefix}.eventShop5`, 'Event Shop AFK Gains', eventShop5Bonus, {
            sourceDomain: 'eventShop',
            cap: 20,
        }),
        percentContributor(`${idPrefix}.vault23`, 'Upgrade Vault AFK Gains', vault23Bonus, {
            sourceDomain: 'upgradeVault',
        }),
        percentContributor(`${idPrefix}.bundleBunU`, 'Sacred Methods Bundle', bundleBunUBonus, {
            sourceDomain: 'gemShop',
            cap: 30,
        }),
        percentContributor(`${idPrefix}.talent621`, 'Tick Tock', talent621Bonus, { sourceDomain: 'talents' }),
    ];
};

const buildFightingAfkContributors = (
    data: Map<string, any>,
    player: Player,
    idPrefix: string,
    prayer4: Prayer,
    prayer12: Prayer,
    sharedAllContributors: readonly BreakdownContributor[],
): BreakdownContributor[] => {
    const bribes = data.get('bribes') as Bribe[];
    const family = data.get('family') as Family;
    const guild = data.get('guild') as Guild;

    const statCards = getStatCards(player);
    const talentInputs = player.finalTalentInputs;
    const vmanFamilyBonus = family.getClassBonus(ClassIndex.Voidwalker)?.getBonus(player) ?? 0;
    const postOfficeFight = player.getPostOfficeBonus('fightAFK');
    const talent88 = player.getTalentBonusAtInputs(88, talentInputs);
    const bribe3 = bribes.find(bribe => bribe.bribeIndex === 3)!.getBonus();
    const talent268 = player.getTalentBonusAtInputs(268, talentInputs);
    const cardSet10 = player.cardInfo!.getBonusForId(10);
    const talent448 = player.getTalentBonusAtInputs(448, talentInputs);
    const card43 = Card.GetTotalBonusForId(statCards, 43);
    const talent79 = player.getTalentBonusAtInputs(79, talentInputs);
    const equipmentFight = player.gear.getBonus(EquipmentBonus.FightAfkGain);
    const equipmentAll = player.gear.getBonus(EquipmentBonus.AllAfkGain);
    const starSignFight = getStarSignAfkBonus(player, 'fight');
    const guild4 = guild.guildBonuses[4].getBonus();
    const chipFight = player.getChipBonus('fafk');
    const fightAfkCard = player.cardInfo!.cards.find(card => card.id === 'w6d1')!;

    return [
        percentContributor(`${idPrefix}.vmanFamily`, 'Voidwalker Family Bonus', vmanFamilyBonus, {
            sourceDomain: 'family',
        }),
        percentContributor(`${idPrefix}.postOffice`, 'Civil War Memory Box', postOfficeFight, {
            sourceDomain: 'postOffice',
        }),
        percentContributor(`${idPrefix}.talent88`, 'Idle Brawling (Warrior)', talent88, { sourceDomain: 'talents' }),
        percentContributor(`${idPrefix}.bribe3`, 'Bribe: AFK Fighting', bribe3, { sourceDomain: 'bribes' }),
        percentContributor(`${idPrefix}.talent268`, 'Idle Shooting', talent268, { sourceDomain: 'talents' }),
        percentContributor(`${idPrefix}.cardSet10`, 'Card Set Bonus', cardSet10, { sourceDomain: 'cards' }),
        percentContributor(`${idPrefix}.talent448`, 'Idle Casting', talent448, { sourceDomain: 'talents' }),
        percentContributor(`${idPrefix}.card43`, 'Fight AFK Gain Cards', card43, { sourceDomain: 'cards' }),
        percentContributor(`${idPrefix}.talent79`, 'Idle Brawling (Beginner)', talent79, { sourceDomain: 'talents' }),
        percentContributor(`${idPrefix}.equipmentFight`, 'Equipment & Obols (Fight AFK)', equipmentFight, {
            sourceDomain: 'equipment',
        }),
        percentContributor(`${idPrefix}.equipmentAll`, 'Equipment & Obols (All AFK)', equipmentAll, {
            sourceDomain: 'equipment',
        }),
        percentContributor(`${idPrefix}.starSigns`, 'Fight AFK Star Signs', starSignFight, {
            sourceDomain: 'starSigns',
        }),
        percentContributor(`${idPrefix}.guild4`, 'Guild Fight AFK Bonus', guild4, { sourceDomain: 'guild' }),
        percentContributor(`${idPrefix}.prayer4`, prayer4.data.name, prayer4.getBonusForPlayer(player), {
            sourceDomain: 'prayers',
        }),
        percentContributor(`${idPrefix}.prayer12Curse`, `${prayer12.data.name} Curse`, -prayer12.getCurseForPlayer(player), {
            sourceDomain: 'prayers',
        }),
        percentContributor(`${idPrefix}.chipFight`, 'Fighting AFK Chip', chipFight, { sourceDomain: 'lab' }),
        percentContributor(`${idPrefix}.cardW6d1`, `${fightAfkCard.displayName} Card`, fightAfkCard.getLevels(), {
            sourceDomain: 'cards',
        }),
        ...sharedAllContributors,
    ];
};

const buildSkillingAfkContributors = (
    data: Map<string, any>,
    player: Player,
    activity: Exclude<AfkActivity, 'Fighting'>,
    idPrefix: string,
    prayer4: Prayer,
    prayer12: Prayer,
    sharedAllContributors: readonly BreakdownContributor[],
): BreakdownContributor[] => {
    const alchemy = data.get('alchemy') as Alchemy;
    const bribes = data.get('bribes') as Bribe[];
    const family = data.get('family') as Family;
    const guild = data.get('guild') as Guild;
    const meritocraty = data.get('meritocraty') as Meritocraty;
    const players = data.get('players') as Player[];
    const sigils = data.get('sigils') as Sigils;
    const traps = data.get('traps') as Traps;

    const statCards = getStatCards(player);
    const talentInputs = player.finalTalentInputs;

    // Shared skilling AFK gains bonuses plus the inherent skilling base bonus.
    const beastMasterFamily = family.getClassBonus(ClassIndex.Beast_Master)?.getBonus(player) ?? 0;
    const card46 = Card.GetTotalBonusForId(statCards, 46);
    const guild7 = guild.guildBonuses[7].getBonus();
    const cardSet7 = player.cardInfo!.getBonusForId(7);
    const talentEnh79 = getEnhancedIdleBrawlingBonus(player, players);
    const sigil16 = sigils.sigils[16];
    const sigil16Bonus = sigil16.getBonus() * (1 + meritocraty.getCurrentBonus(21) / 100);
    const chipSkill = player.getChipBonus('safk');
    const equipmentSkill = player.gear.getBonus(EquipmentBonus.SkillAfkGain);
    const equipmentAll = player.gear.getBonus(EquipmentBonus.AllAfkGain);
    const trapMg8 = traps.getMinigameBonus(8);
    const starSignSkill = getStarSignAfkBonus(player, 'skill');
    const bribe24 = bribes.find(bribe => bribe.bribeIndex === 24)!.getBonus();

    const contributors: BreakdownContributor[] = [
        percentContributor(`${idPrefix}.skillingInherent`, 'Skilling Base Bonus', 2, {
            sourceDomain: 'playerStats',
        }),
        percentContributor(`${idPrefix}.beastMasterFamily`, 'Beast Master Family Bonus', beastMasterFamily, {
            sourceDomain: 'family',
        }),
        percentContributor(`${idPrefix}.card46`, 'Skill AFK Gain Cards', card46, { sourceDomain: 'cards' }),
        percentContributor(`${idPrefix}.guild7`, 'Guild Skill AFK Bonus', guild7, { sourceDomain: 'guild' }),
        percentContributor(`${idPrefix}.cardSet7`, 'Card Set Bonus', cardSet7, { sourceDomain: 'cards' }),
        percentContributor(`${idPrefix}.talentEnh79`, 'Enhanced Idle Brawling', talentEnh79, {
            sourceDomain: 'talents',
        }),
        percentContributor(`${idPrefix}.sigil16`, sigil16.data.name, sigil16Bonus, {
            sourceDomain: 'sigils',
        }),
        percentContributor(`${idPrefix}.chipSkill`, 'Skill AFK Chip', chipSkill, { sourceDomain: 'lab' }),
        percentContributor(`${idPrefix}.equipmentSkill`, 'Equipment & Obols (Skill AFK)', equipmentSkill, {
            sourceDomain: 'equipment',
        }),
        percentContributor(`${idPrefix}.equipmentAll`, 'Equipment & Obols (All AFK)', equipmentAll, {
            sourceDomain: 'equipment',
        }),
        percentContributor(`${idPrefix}.prayer4`, prayer4.data.name, prayer4.getBonusForPlayer(player), {
            sourceDomain: 'prayers',
        }),
        percentContributor(`${idPrefix}.prayer12Curse`, `${prayer12.data.name} Curse`, -prayer12.getCurseForPlayer(player), {
            sourceDomain: 'prayers',
        }),
        percentContributor(`${idPrefix}.trapMg8`, 'Trapping Minigame Milestone', trapMg8, {
            sourceDomain: 'traps',
        }),
        percentContributor(`${idPrefix}.starSigns`, 'Skill AFK Star Signs', starSignSkill, {
            sourceDomain: 'starSigns',
        }),
        percentContributor(`${idPrefix}.bribe24`, 'Bribe: AFK Skilling', bribe24, { sourceDomain: 'bribes' }),
        ...sharedAllContributors,
    ];

    switch (activity) {
        case 'Mining': {
            const resourceFund = data.get('resourceFund') as ResourceFund;
            const dailyGifts = data.get('dailyGifts') as DailyGifts;
            contributors.push(
                percentContributor(`${idPrefix}.talent89`, 'Idle Skilling', player.getTalentBonusAtInputs(89, talentInputs), {
                    sourceDomain: 'talents',
                }),
                percentContributor(`${idPrefix}.postOffice`, 'Dwarven Supplies', player.getPostOfficeBonus('MinAFK'), {
                    sourceDomain: 'postOffice',
                }),
                percentContributor(`${idPrefix}.card33`, 'Mining AFK Cards', Card.GetTotalBonusForId(statCards, 33), {
                    sourceDomain: 'cards',
                }),
                percentContributor(`${idPrefix}.bubble`, 'Mining & Fishing AFK Bubble', alchemy.getBubbleBonusForKey('MinFshAFK', player), {
                    sourceDomain: 'alchemy',
                }),
                percentContributor(`${idPrefix}.resourceFund`, 'Resource Fund — Mining AFK', resourceFund.getBonusTotal(0, 7), {
                    sourceDomain: 'resourceFund',
                }),
                percentContributor(`${idPrefix}.equipmentMining`, 'Equipment & Obols (Mining AFK)', player.gear.getBonus(EquipmentBonus.MiningAfkGain), {
                    sourceDomain: 'equipment',
                }),
                percentContributor(`${idPrefix}.dailyGifts`, 'Daily Gifts — Mining AFK', dailyGifts.getBonusTotal(0, 3), {
                    sourceDomain: 'dailyGifts',
                }),
            );
            break;
        }

        case 'Chopping':
            contributors.push(
                percentContributor(`${idPrefix}.talent449`, 'Idle Skilling (Mage)', player.getTalentBonusAtInputs(449, talentInputs), {
                    sourceDomain: 'talents',
                }),
                percentContributor(`${idPrefix}.postOffice`, 'Taped Up Timber', player.getPostOfficeBonus('ChopAFK'), {
                    sourceDomain: 'postOffice',
                }),
                percentContributor(`${idPrefix}.card36`, 'Chopping AFK Cards', Card.GetTotalBonusForId(statCards, 36), {
                    sourceDomain: 'cards',
                }),
                percentContributor(`${idPrefix}.bubble`, 'Chopping AFK Bubble', alchemy.getBubbleBonusForKey('ChoppinAFK', player), {
                    sourceDomain: 'alchemy',
                }),
            );
            break;

        case 'Fishing':
            contributors.push(
                percentContributor(`${idPrefix}.talent89`, 'Idle Skilling', player.getTalentBonusAtInputs(89, talentInputs), {
                    sourceDomain: 'talents',
                }),
                percentContributor(`${idPrefix}.talent118`, 'Worming Undercover', player.getTalentBonusAtInputs(118, talentInputs), {
                    sourceDomain: 'talents',
                }),
                percentContributor(`${idPrefix}.postOffice`, 'Sealed Fishheads', player.getPostOfficeBonus('FishAFK'), {
                    sourceDomain: 'postOffice',
                }),
                percentContributor(`${idPrefix}.card39`, 'Fishing AFK Cards', Card.GetTotalBonusForId(statCards, 39), {
                    sourceDomain: 'cards',
                }),
                percentContributor(`${idPrefix}.bubble`, 'Mining & Fishing AFK Bubble', alchemy.getBubbleBonusForKey('MinFshAFK', player), {
                    sourceDomain: 'alchemy',
                }),
                percentContributor(`${idPrefix}.equipmentFish`, 'Equipment & Obols (Fishing AFK)', player.gear.getBonus(EquipmentBonus.FishAfkGain), {
                    sourceDomain: 'equipment',
                }),
            );
            break;

        case 'Catching':
            contributors.push(
                percentContributor(`${idPrefix}.talent298`, 'Idle Skilling (Archer)', player.getTalentBonusAtInputs(298, talentInputs), {
                    sourceDomain: 'talents',
                }),
                percentContributor(`${idPrefix}.postOffice`, 'Bug Hunting Supplies', player.getPostOfficeBonus('CatchAFK'), {
                    sourceDomain: 'postOffice',
                }),
                percentContributor(`${idPrefix}.card41`, 'Catching AFK Cards', Card.GetTotalBonusForId(statCards, 41), {
                    sourceDomain: 'cards',
                }),
                percentContributor(`${idPrefix}.bubble`, 'Catching AFK Bubble', alchemy.getBubbleBonusForKey('CatchinAFK', player), {
                    sourceDomain: 'alchemy',
                }),
                percentContributor(`${idPrefix}.equipmentCatch`, 'Equipment & Obols (Catching AFK)', player.gear.getBonus(EquipmentBonus.CatchAfkGain), {
                    sourceDomain: 'equipment',
                }),
            );
            break;

        case 'Cooking':
            contributors.push(
                percentContributor(`${idPrefix}.talent89`, 'Idle Skilling', player.getTalentBonusAtInputs(89, talentInputs), {
                    sourceDomain: 'talents',
                }),
                percentContributor(`${idPrefix}.talent147`, 'Overflowing Ladle', player.getTalentBonusAtInputs(147, talentInputs), {
                    sourceDomain: 'talents',
                }),
            );
            break;

        case 'Laboratory':
            break;
    }

    return contributors;
};

export const buildAfkGainsBreakdown = (
    data: Map<string, any>,
    player: Player,
    activity: AfkActivity,
): StatBreakdown => {
    const account = data.get('account') as Account;
    const hole = data.get('hole') as Hole;
    const players = data.get('players') as Player[];
    const prayers = data.get('prayers') as Prayer[];
    const tesseract = data.get('tesseract') as Tesseract;

    const idPrefix = `player.afkGains.${activity.toLowerCase()}`;
    const mapId = player.currentMapId;
    const hasSacredMethodsBundle = account.bundles.getOwnership('bun_u') === 'owned';

    // Map 216 (Hole Cove) overrides Fighting AFK Gains completely when assigned to the Cove.
    if (activity === 'Fighting' && mapId === 216 && hole.playerLocationData[player.playerID] === 17) {
        return buildCoveFightingAfkBreakdown(hole, idPrefix, hasSacredMethodsBundle);
    }

    const prayer4 = prayers.find(prayer => prayer.index === 4)!;
    const prayer12 = prayers.find(prayer => prayer.index === 12)!;
    const sharedAllContributors = buildSharedAllAfkContributors(data, player, idPrefix, hasSacredMethodsBundle);
    const additiveContributors = activity === 'Fighting'
        ? buildFightingAfkContributors(data, player, idPrefix, prayer4, prayer12, sharedAllContributors)
        : buildSkillingAfkContributors(data, player, activity, idPrefix, prayer4, prayer12, sharedAllContributors);

    const arcaneMapMulti = 1 + tesseract.getArcaneMapMultiBonus(player, players, 2) / 100;
    const gearAfkMulti = 1 + player.gear.getBonus(EquipmentBonus.AfkGainsMulti) / 100;
    const multipliers: BreakdownContributor[] = [
        multiplierContributor(`${idPrefix}.arcaneMapMulti`, 'Arcane Map Multiplier', arcaneMapMulti, {
            sourceDomain: 'tesseract',
        }),
        multiplierContributor(`${idPrefix}.equipmentMulti`, 'Equipment AFK Gains Multiplier', gearAfkMulti, {
            sourceDomain: 'equipment',
        }),
    ];

    if (activity === 'Fighting' && mapId === 306) {
        multipliers.push(
            multiplierContributor(`${idPrefix}.map306Penalty`, 'Map Penalty', 0.2, {
                sourceDomain: 'playerStats',
            }),
        );
    }

    const pools: ContributionPool[] = [
        {
            id: `${idPrefix}.base`,
            label: 'Base',
            kind: 'base',
            contributors: [
                baseContributor(
                    `${idPrefix}.baseRate`,
                    activity === 'Fighting' ? 'Base Fighting AFK Rate' : 'Base Skilling AFK Rate',
                    activity === 'Fighting' ? 40 : 50,
                    { sourceDomain: 'playerStats' },
                ),
            ],
        },
        {
            id: `${idPrefix}.additive`,
            label: 'Additive Bonuses',
            kind: 'addPercent',
            percentMode: 'raw',
            contributors: additiveContributors,
        },
        {
            id: `${idPrefix}.multipliers`,
            label: 'Multipliers',
            kind: 'multiply',
            contributors: multipliers,
        },
        ...(activity === 'Mining' && MINING_HARDMODE_MAPS.has(mapId)
            ? [{
                id: `${idPrefix}.hardmode`,
                label: 'Mining Expansion Hardmode Scaling',
                kind: 'softcap' as const,
                stages: [{ mode: 'offset' as const, threshold: 100, scale: 100, exponent: 0.2 }],
                transformLabel: 'Mining Expansion AFK Hardmode',
                contributors: [],
            }]
            : []),
        {
            id: `${idPrefix}.clamp`,
            label: 'Minimum AFK Gain',
            kind: 'clamp',
            min: 1,
            contributors: [],
        },
    ];

    return createStatBreakdown({
        id: idPrefix,
        name: ACTIVITY_LABELS[activity],
        format: 'percent',
        suffix: '%',
        pools,
    });
};

export const buildAllAfkGainsBreakdowns = (
    data: Map<string, any>,
    player: Player,
): PlayerAfkGainsBreakdowns => ({
    Fighting: buildAfkGainsBreakdown(data, player, 'Fighting'),
    Mining: buildAfkGainsBreakdown(data, player, 'Mining'),
    Chopping: buildAfkGainsBreakdown(data, player, 'Chopping'),
    Fishing: buildAfkGainsBreakdown(data, player, 'Fishing'),
    Catching: buildAfkGainsBreakdown(data, player, 'Catching'),
    Cooking: buildAfkGainsBreakdown(data, player, 'Cooking'),
    Laboratory: buildAfkGainsBreakdown(data, player, 'Laboratory'),
});
