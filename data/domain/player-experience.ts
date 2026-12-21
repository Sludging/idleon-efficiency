import { lavaLog } from '../utility';
import type { Account } from './account';
import { Card } from './cards';
import { getCompanionActiveBonus, isCompanionLevelTwo, type Companion } from './companions';
import { EquipmentBonus } from './equipment-effects';
import { Food } from './items';
import { MapInfo } from './maps';
import { getStampBonusForKey, type Stamp } from './world-1/stamps';
import type { PlayerStatues } from './world-1/statues';
import type { Arcade } from './world-2/arcade';
import type { Alchemy } from './world-2/alchemy/alchemy';
import type { Sigils } from './world-2/alchemy/sigils';
import type { Votes } from './world-2/votes';
import { Dungeons, PassiveType } from './dungeons';
import type { Player } from './player';
import { getStatCards } from './player-stats';
import { Talent } from './talents';
import type { Compass } from './compass';
import type { Grimoire } from './grimoire';
import type { UpgradeVault } from './upgradeVault';
import type { Orion } from './world-1/orion';
import type { TaskBoard } from './tasks';
import type { Bubba } from './world-3/bubba';
import type { Achievement } from './achievements';
import type { Divinity } from './world-5/divinity';
import type { Hole } from './world-5/hole/hole';
import type { Sailing } from './world-5/sailing/sailing';
import type { Gaming } from './world-5/gaming';
import type { Farming } from './world-6/farming';
import type { Summoning } from './world-6/summoning';
import type { Cooking } from './world-4/cooking';
import type { Breeding } from './world-4/breeding';
import type { Worship } from './world-3/worship';
import { TotalizerBonus } from './world-3/worship';
import type { Shrine } from './world-3/construction/shrines';
import type { SaltLick } from './world-3/construction/saltLick';
import type { Prayer } from './world-3/prayers';
import type { ResearchGrid } from './world-7/research';
import type { Spelunking } from './world-7/spelunking';
import type { JellyOperator } from './world-7/jellyOperator';
import type { ZenithMarket } from './world-7/zenithShop';
import type { BigFish } from './world-7/bigFish';
import type { DancingCoral } from './world-7/dancingCoral';
import type { CoralKid } from './world-7/coralKid';
import type { SushiStation } from './world-7/sushi';
import type { Friends } from './friends';
import type { GoldenFood } from './golden-food';
import type { EquipmentSets } from './misc/equipmentSets';
import type { Button } from './world-7/button';
import type { Meritocraty } from './world-7/meritocraty';
import type { RoyalArmory } from './world-6/royalArmory/royalArmory';
import type { Tesseract } from './tesseract';
import type { Menagerie } from './menagerie';
import type { Deathnote } from './world-3/construction/deathnote';
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    percentContributor,
    sumContributors,
    type BreakdownContributor,
    type ContributionPool,
    type PoolDisplayGroup,
    type StatBreakdown,
} from './base/statBreakdown';

const ADDITIVE_GROUP: PoolDisplayGroup = { id: 'additive', label: 'Additive Class EXP' };
const MULTIPLIERS_GROUP: PoolDisplayGroup = { id: 'multipliers', label: 'Multipliers' };

/** Returns the active class EXP bubble contribution for the selected player. */
export const getActiveClassExperienceBubble = (alchemy: Alchemy, player: Player, companions: Companion[]): number => {
    const bubble = alchemy.cauldrons.flatMap(cauldron => cauldron.bubbles)
        .find(candidate => candidate.data.bonusKey === 'expACTIVE')!;
    const equipped = player.activeBubblesString.some(id => alchemy.getActiveBubble(id) === bubble);
    if (bubble.level <= 0 || (!equipped && getCompanionActiveBonus(companions, 4) !== 1)) {
        return 0;
    }
    return alchemy.getBonusForPlayer(player, bubble.cauldronIndex, bubble.bubbleIndex);
};

const companionLabel = (companions: Companion[], id: number): string =>
    companions.find(companion => companion.id === id)!.name;

/** Builds the verified Class EXP multiplier breakdown. */
export const buildClassExperienceBreakdown = (data: Map<string, any>, player: Player): StatBreakdown => {
    const players = data.get('players') as Player[];
    const account = data.get('account') as Account;
    const hole = data.get('hole') as Hole;
    const upgradeVault = data.get('upgradeVault') as UpgradeVault;
    const grimoire = data.get('grimoire') as Grimoire;
    const summoning = data.get('summoning') as Summoning;
    const orion = data.get('orion') as Orion;
    const votes = data.get('votes') as Votes;
    const compass = data.get('compass') as Compass;
    const divinity = data.get('divinity') as Divinity;
    const tesseract = data.get('tesseract') as Tesseract;
    const sailing = data.get('sailing') as Sailing;
    const gaming = data.get('gaming') as Gaming;
    const farming = data.get('farming') as Farming;
    const research = data.get('research') as ResearchGrid;
    const spelunking = data.get('spelunking') as Spelunking;
    const jellyOperator = data.get('jellyOperator') as JellyOperator;
    const zenithMarket = data.get('zenithMarket') as ZenithMarket;
    const bigFish = data.get('bigFish') as BigFish;
    const dancingCoral = data.get('dancingCoral') as DancingCoral;
    const coralKid = data.get('coralKid') as CoralKid;
    const sushi = data.get('sushi') as SushiStation;
    const arcade = data.get('arcade') as Arcade;
    const companions = data.get('companions') as Companion[];
    const taskBoard = data.get('taskboard') as TaskBoard;
    const statues = data.get('statues') as PlayerStatues[];
    const dungeons = data.get('dungeons') as Dungeons;
    const sigils = data.get('sigils') as Sigils;
    const alchemy = data.get('alchemy') as Alchemy;
    const cooking = data.get('cooking') as Cooking;
    const breeding = data.get('breeding') as Breeding;
    const worship = data.get('worship') as Worship;
    const shrines = data.get('shrines') as Shrine[];
    const saltLick = data.get('saltLick') as SaltLick;
    const prayers = data.get('prayers') as Prayer[];
    const friends = data.get('friends') as Friends;
    const goldenFood = data.get('goldenFood') as GoldenFood;
    const equipmentSets = data.get('equipmentSets') as EquipmentSets;
    const button = data.get('button') as Button;
    const meritocraty = data.get('meritocraty') as Meritocraty;
    const achievements = data.get('achievements') as Achievement[];
    const royalArmory = data.get('royalArmory') as RoyalArmory;
    const menagerie = data.get('menagerie') as Menagerie;
    const deathnote = data.get('deathnote') as Deathnote;
    const bubba = data.get('bubba') as Bubba;

    const luck = player.stats.luck;
    const expGainLuck = luck < 1000
        ? (Math.pow(luck + 1, 0.37) - 1) / 30
        : ((luck - 1000) / (luck + 2500)) * 0.8 + 0.3963;
    const luckExpContribution = expGainLuck * (1 + player.getTalentBonusAtInputs(35, player.finalTalentInputs) / 100) / 1.8;

    const isLowestLevelPlayer = players.every(candidate => candidate === player || player.level < candidate.level);
    const weeklyBossExp = account.weeklyBoss.getClassExperienceBonusPoints();
    const lowLevelBonus = player.level < 10 ? 150 : player.level < 30 ? 100 : player.level < 50 ? 50 : 0;

    const expGainLuck2Components: BreakdownContributor[] = [
        percentContributor(
            'merit-lowest-level-exp',
            'World 1 Merit & Vault (Lowest Level)',
            taskBoard.merits[2].level > 0 && isLowestLevelPlayer
                ? 3 * taskBoard.merits[2].level + upgradeVault.getBonusForId(12)
                : 0,
            { sourceDomain: 'taskBoard' },
        ),
        percentContributor('card-set-low-level', 'Card Set — Easy Resources (Below Level 50)', player.level < 50 ? player.cardInfo!.getBonusForId(0) : 0, { sourceDomain: 'cards' }),
        percentContributor('meal-clexp', 'Meal — Low-Level Class EXP (Below Level 120)', player.level < 120 ? cooking.getMealBonusForKey('Clexp') : 0, { sourceDomain: 'cooking' }),
        percentContributor('weekly-boss-exp', 'Weekly Boss Trophy EXP', weeklyBossExp !== undefined ? Math.min(150, weeklyBossExp) : 0, { sourceDomain: 'weeklyBoss', cap: 150 }),
        percentContributor('new-player-level-exp', 'Low-Level Catch-Up Bonus', lowLevelBonus, { sourceDomain: 'account' }),
        percentContributor('divinity-minor-exp', 'Divinity — Minor Link Class EXP', divinity.getMinorBonus(player.playerID, 4), { sourceDomain: 'divinity' }),
        percentContributor('card-set-class-exp', 'Card Set — Class EXP', player.cardInfo!.getBonusForId(5), { sourceDomain: 'cards' }),
    ];
    const expGainLuck2Contributor = compositeContributor(
        'exp-gain-luck-2',
        'Conditional & Minor Class EXP',
        'addPercent',
        expGainLuck2Components,
        sumContributors,
        { transparent: true },
    );

    const expGainLuck4Components: BreakdownContributor[] = [
        percentContributor('compass-upgrade-51', 'Compass — Class EXP', compass.getUpgradeBonus(51), { sourceDomain: 'compass' }),
        percentContributor('hole-schematic-47', 'Hole Schematic — Class EXP', hole.getSchematicBonus(47), { sourceDomain: 'hole' }),
        percentContributor('summoning-winner-23', 'Summoning — Class EXP', summoning.getSummoningWinnerBonusFromIndex(23), { sourceDomain: 'summoning' }),
        percentContributor('grimoire-upgrade-24', 'Grimoire — Class EXP', grimoire.getUpgradeBonus(24), { sourceDomain: 'grimoire' }),
        percentContributor('vault-upgrade-3', 'Upgrade Vault — Class EXP', upgradeVault.getBonusForId(3), { sourceDomain: 'upgradeVault' }),
        percentContributor('vault-upgrade-35', 'Upgrade Vault — Fish-Scaled Class EXP', upgradeVault.getBonusForId(35) * lavaLog(account.lifetimeFishCaught), { sourceDomain: 'upgradeVault' }),
        percentContributor('hole-schematic-83', 'Hole Schematic — Extra Class EXP', hole.getSchematicBonus(83, 40), { sourceDomain: 'hole' }),
    ];
    const expGainLuck4Contributor = compositeContributor(
        'exp-gain-luck-4',
        'Account Upgrade Class EXP',
        'addPercent',
        expGainLuck4Components,
        sumContributors,
        { transparent: true },
    );

    const shimmerMultiplier = Math.max(1, Math.min(10, 1 + sailing.artifacts[31].getBonus()));
    const springEventCard = player.cardInfo!.cards.find(card => card.id === 'springEvent1')!;
    const xmasEventCard = player.cardInfo!.cards.find(card => card.id === 'xmasEvent5')!;
    const expGainLuck6Components: BreakdownContributor[] = [
        percentContributor('card-spring-event', `Card — ${springEventCard.displayName}`, 2 * Number(springEventCard.getLevels()), { sourceDomain: 'cards' }),
        percentContributor('card-xmas-event', `Card — ${xmasEventCard.displayName}`, 2 * Number(xmasEventCard.getLevels()), { sourceDomain: 'cards' }),
        percentContributor('companion-3', `Companion — ${companionLabel(companions, 3)}`, getCompanionActiveBonus(companions, 3), { sourceDomain: 'companions' }),
        percentContributor('companion-50', `Companion — ${companionLabel(companions, 50)}`, getCompanionActiveBonus(companions, 50), { sourceDomain: 'companions' }),
        percentContributor('shimmer-class-exp', 'Shimmer Island — Class EXP', account.classExperienceShimmerCount * shimmerMultiplier, { sourceDomain: 'shimmer' }),
        percentContributor('golden-food-class-exp', 'Golden Food — Class EXP', goldenFood.getClassExperiencePercent(player), { sourceDomain: 'goldenFood' }),
        percentContributor('orion-class-exp', 'Orion Owl — Class EXP', orion.getGlobalBonus(0), { sourceDomain: 'orion' }),
        percentContributor('ballot-class-exp', 'Weekly Ballot — Class EXP', votes.getCurrentBonus(15), { sourceDomain: 'votes' }),
        percentContributor('monument-justice-exp', 'Hole — Justice Monument Class EXP', hole.getMonumentBonus('Justice', 6), { sourceDomain: 'hole' }),
        expGainLuck4Contributor,
        percentContributor('equipment-set-iron', 'Equipment Set — Iron Set', equipmentSets.getSetBonus('IRON_SET', true), { sourceDomain: 'equipmentSets' }),
        percentContributor('exotic-market-50', 'Farming Exotic Market — Class EXP', farming.getExoticMarketBonusValue(50), { sourceDomain: 'farming' }),
        percentContributor('account-class-exp-points', 'Account Bonus Points — Class EXP', account.classExperienceBonusPoints, { sourceDomain: 'account' }),
        percentContributor('friends-class-exp', 'Friends — Class EXP', friends.getFriendBonus(1), { sourceDomain: 'friends' }),
        percentContributor('companion-47', `Companion — ${companionLabel(companions, 47)}`, getCompanionActiveBonus(companions, 47), { sourceDomain: 'companions' }),
        percentContributor('companion-111', `Companion — ${companionLabel(companions, 111)}`, getCompanionActiveBonus(companions, 111), { sourceDomain: 'companions' }),
        percentContributor('button-class-exp', 'The Button — Class EXP', button.getBonusForIndex(8), { sourceDomain: 'button' }),
        percentContributor('companion-128-add', `Companion — ${companionLabel(companions, 128)} (Additive)`, getCompanionActiveBonus(companions, 128), { sourceDomain: 'companions' }),
    ];
    const expGainLuck6Contributor = compositeContributor(
        'exp-gain-luck-6',
        'Global Additive Class EXP',
        'addPercent',
        expGainLuck6Components,
        sumContributors,
        { transparent: true },
    );

    const workbenchExtraExperience = 1 + Talent.getAccountTalentBonus(players, 328, player.finalTalentInputs)
        * lavaLog(account.plunderousMobKills) / 100;
    const hasCompassMedallion = compass.medallionsCollected.includes(MapInfo[player.currentMapId].data.enemy);
    const gatedTalent = hasCompassMedallion
        ? Math.max(1, Talent.getAccountTalentBonus(players, 429, player.finalTalentInputs))
        : 1;

    const companionMultiPool: ContributionPool[] = [
        {
            id: 'companion-multi-base',
            label: 'Base',
            kind: 'base',
            contributors: [baseContributor('companion-multi-base-1', 'Base', 1)],
        },
        {
            id: 'companion-multi-factors',
            label: 'Multipliers',
            kind: 'multiply',
            displayGroup: MULTIPLIERS_GROUP,
            contributors: [
                multiplierContributor('companion-37', `Companion — ${companionLabel(companions, 37)}`, 1 + 9 * getCompanionActiveBonus(companions, 37), { sourceDomain: 'companions' }),
                multiplierContributor('companion-33', `Companion — ${companionLabel(companions, 33)}`, 1 + getCompanionActiveBonus(companions, 33), { sourceDomain: 'companions' }),
                multiplierContributor('companion-160', `Companion — ${companionLabel(companions, 160)}`, 1 + 4 * getCompanionActiveBonus(companions, 160), { sourceDomain: 'companions' }),
                multiplierContributor('companion-32', `Companion — ${companionLabel(companions, 32)}`, 1 + getCompanionActiveBonus(companions, 32), { sourceDomain: 'companions' }),
                multiplierContributor('breeding-crucible-15', 'Breeding Crucible — Class EXP', 1 + 0.2 * breeding.getCrucibleBonus(15), { sourceDomain: 'breeding' }),
                multiplierContributor('menagerie-23', 'Menagerie — Class EXP', 1 + menagerie.getBonusValue(23) / 100, { sourceDomain: 'menagerie' }),
                multiplierContributor('celestial-skulls-0', 'Death Note — Celestial Skulls Class EXP', deathnote.celestialSkulls.getBonus(0), { sourceDomain: 'deathnote' }),
                multiplierContributor('companion-168', `Companion — ${companionLabel(companions, 168)}`, 1 + 0.4 * getCompanionActiveBonus(companions, 168), { sourceDomain: 'companions' }),
                multiplierContributor('companion-34', `Companion — ${companionLabel(companions, 34)}`, 1 + getCompanionActiveBonus(companions, 34), { sourceDomain: 'companions' }),
                multiplierContributor('companion-145', `Companion — ${companionLabel(companions, 145)}`, 1 + getCompanionActiveBonus(companions, 145), { sourceDomain: 'companions' }),
                multiplierContributor('jelly-obstruction-30', `Jelly Operator — ${jellyOperator.obstructions[30].data.name}`, 1 + jellyOperator.getObstructionBonus(30) / 100, { sourceDomain: 'jellyOperator' }),
                multiplierContributor('jelly-obstruction-62', `Jelly Operator — ${jellyOperator.obstructions[62].data.name}`, 1 + jellyOperator.getObstructionBonus(62) / 100, { sourceDomain: 'jellyOperator' }),
                multiplierContributor('companion-128-multi', `Companion — ${companionLabel(companions, 128)} (Multiplier)`, 1 + Math.min(0.5, getCompanionActiveBonus(companions, 128)) + 0.25 * Number(isCompanionLevelTwo(companions, 128)), { sourceDomain: 'companions' }),
                multiplierContributor('research-grid-exp', 'Research Grid — Class EXP Multiplier', 1 + (research.getBonusForId(130) + research.getBonusForId(131) + research.getBonusForId(132) + research.getBonusForId(152)) / 100, { sourceDomain: 'research' }),
                multiplierContributor('farming-sticker-0', 'Farming Sticker — Class EXP', 1 + farming.getStickerBonus(0) / 100, { sourceDomain: 'farming' }),
                multiplierContributor('gaming-superbit-63', 'Gaming Superbit — Class EXP', 1 + 0.1 * Number(gaming.isSuperbitPurchased(63)), { sourceDomain: 'gaming' }),
                multiplierContributor('zenith-market-9', 'Zenith Market — Class EXP', 1 + zenithMarket.getBonusForId(9) / 100, { sourceDomain: 'zenithMarket' }),
                multiplierContributor('companion-50-multi', `Companion — ${companionLabel(companions, 50)} (Multiplier)`, Math.max(1, Math.min(1.01, 1 + getCompanionActiveBonus(companions, 50) / 2500)), { sourceDomain: 'companions', cap: 1.01 }),
            ],
        },
        {
            id: 'companion-multi-floor',
            label: 'Floor',
            kind: 'clamp',
            min: 1,
            contributors: [],
        },
    ];

    const firstFactorSubPools: ContributionPool[] = [
        {
            id: 'first-factor-base',
            label: 'Companion & Account Multipliers',
            kind: 'base',
            subPools: companionMultiPool,
            contributors: [],
        },
        {
            id: 'first-factor-multipliers',
            label: 'Multipliers',
            kind: 'multiply',
            displayGroup: MULTIPLIERS_GROUP,
            contributors: [
                multiplierContributor('equipment-bonus-class-exp', 'Equipment — Bonus Class EXP', 1 + player.gear.getBonus(EquipmentBonus.BonusClassExp) / 100, { sourceDomain: 'equipment' }),
                multiplierContributor('card-bonus-class-exp', 'Cards — Bonus Class EXP', 1 + Card.GetTotalBonusForId(getStatCards(player), 100) / 100, { sourceDomain: 'cards' }),
                multiplierContributor('arcade-60', 'Arcade — Class EXP Multi', 1 + arcade.bonuses[60].getBonus() / 100, { sourceDomain: 'arcade' }),
                multiplierContributor('vial-7classexp', 'Alchemy Vial — Class EXP Multi', 1 + alchemy.getVialBonusForKey('7classexp') / 100, { sourceDomain: 'alchemy' }),
                multiplierContributor(
                    'talent-434-titans',
                    'Talent — Titan Kills Class EXP',
                    Math.pow(Math.max(1, Talent.getAccountTalentBonus(players, 434, player.finalTalentInputs)), compass.titansKilled.filter(killed => killed === 1).length),
                    { sourceDomain: 'talents' },
                ),
            ],
        },
    ];

    const secondFactorSubPools: ContributionPool[] = [
        {
            id: 'second-factor-base',
            label: 'Base',
            kind: 'base',
            contributors: [baseContributor('second-factor-base-1', 'Base', 1)],
        },
        {
            id: 'second-factor-multipliers',
            label: 'Multipliers',
            kind: 'multiply',
            displayGroup: MULTIPLIERS_GROUP,
            contributors: [
                multiplierContributor('tesseract-arcane-map', 'Tesseract — Arcane Map Class EXP', 1 + tesseract.getArcaneMapMultiBonus(player, players) / 100, { sourceDomain: 'tesseract' }),
                multiplierContributor('big-fish-4', 'Big Fish — Class EXP', 1 + bigFish.getBonusFromIndex(4) / 100, { sourceDomain: 'bigFish' }),
                multiplierContributor('dancing-coral-3', 'Dancing Coral — Class EXP', 1 + dancingCoral.getBonusFromIndex(3) / 100, { sourceDomain: 'dancingCoral' }),
                multiplierContributor('coral-kid-2', 'Coral Kid — God Rank Class EXP', Math.pow(1 + coralKid.getBonusFromIndex(2) / 100, Math.max(0, divinity.godRank)), { sourceDomain: 'coralKid' }),
                multiplierContributor('card-set-12', 'Card Set — Bonus Class EXP', 1 + player.cardInfo!.getBonusForId(12) / 100, { sourceDomain: 'cards' }),
                multiplierContributor('bubba-global-6', 'Bubba — Class EXP Multi', 1 + bubba.getGlobalBonus(6) / 100, { sourceDomain: 'bubba' }),
                multiplierContributor('sushi-15', 'Sushi Station — Class EXP', 1 + sushi.getBonusFromIndex(15) / 100, { sourceDomain: 'sushi' }),
                multiplierContributor('stamp-class-exp', 'Stamps — Class EXP', 1 + getStampBonusForKey(data.get('stamps') as Stamp[][], 'classxp') / 100, { sourceDomain: 'stamps' }),
                multiplierContributor('dream-challenge-70', 'Equinox Dream Cloud — Class EXP', 1 + 5 * Number(account.weeklyBoss.isDreamChallengeCompleted(70)) / 100, { sourceDomain: 'equinox' }),
                multiplierContributor('hole-fountain-16', 'Hole — Wishing Well Class EXP', 1 + hole.getFountainBonus(0, 16) / 100, { sourceDomain: 'hole' }),
                multiplierContributor('royal-armory-statue-3', 'Royal Armory — Class EXP', 1 + royalArmory.statues.find(statue => statue.index === 3)!.getBonus() / 100, { sourceDomain: 'royalArmory' }),
            ],
        },
    ];

    const discoveryCount = spelunking.getTotalDiscoveries();
    const hasSpelunkingSuperbit = gaming.isSuperbitPurchased(24);
    const discoveryMulti = hasSpelunkingSuperbit ? Math.pow(1.03, discoveryCount) : 1;
    const meritocratyMulti = hasSpelunkingSuperbit ? 1 + meritocraty.getCurrentBonus(27) / 100 : 1;
    const accountMultiplierSubPools: ContributionPool[] = [
        {
            id: 'account-multi-base',
            label: 'Base',
            kind: 'base',
            contributors: [baseContributor('account-multi-base-1', 'Base', 1)],
        },
        {
            id: 'account-multi-factors',
            label: 'Multipliers',
            kind: 'multiply',
            displayGroup: MULTIPLIERS_GROUP,
            contributors: [
                multiplierContributor(
                    'spelunking-discoveries-exp',
                    'Spelunking — Discoveries Class EXP',
                    discoveryMulti,
                    {
                        sourceDomain: 'spelunking',
                        gate: hasSpelunkingSuperbit ? undefined : 'Requires Gaming Superbit',
                        note: `${discoveryCount} discoveries`,
                    },
                ),
                multiplierContributor(
                    'meritocraty-27',
                    'Meritocracy — Class EXP',
                    meritocratyMulti,
                    {
                        sourceDomain: 'meritocraty',
                        gate: hasSpelunkingSuperbit ? undefined : 'Requires Gaming Superbit',
                    },
                ),
            ],
        },
        {
            id: 'account-multi-floor',
            label: 'Floor',
            kind: 'clamp',
            min: 1,
            contributors: [],
        },
    ];

    const expGainLuck5SubPools: ContributionPool[] = [
        {
            id: 'exp5-gated-talent',
            label: 'Base',
            kind: 'base',
            contributors: [baseContributor('exp5-base-1', 'Base', 1)],
        },
        {
            id: 'exp5-compass-talent',
            label: 'Multipliers',
            kind: 'multiply',
            displayGroup: MULTIPLIERS_GROUP,
            contributors: [
                multiplierContributor('compass-medallion-talent', 'Talent — Compass Medallion Class EXP', gatedTalent, { sourceDomain: 'talents' }),
            ],
        },
        {
            id: 'exp5-first-factor',
            label: 'Multipliers',
            kind: 'multiply',
            subPools: firstFactorSubPools,
            contributors: [],
        },
        {
            id: 'exp5-second-factor',
            label: 'Multipliers',
            kind: 'multiply',
            subPools: secondFactorSubPools,
            contributors: [],
        },
        {
            id: 'exp5-account-multi',
            label: 'Multipliers',
            kind: 'multiply',
            subPools: accountMultiplierSubPools,
            contributors: [],
        },
    ];

    const prayer0 = prayers.find(prayer => prayer.index === 0)!;
    const prayer2 = prayers.find(prayer => prayer.index === 2)!;
    const prayer9 = prayers.find(prayer => prayer.index === 9)!;
    const statueExp = statues[player.playerID].statues[10];

    const additiveContributors: BreakdownContributor[] = [
        percentContributor('equipment-monster-xp', 'Equipment — Monster EXP', player.gear.getBonus(EquipmentBonus.XpFromMonsters), { sourceDomain: 'equipment' }),
        percentContributor('post-office-monster-xp', 'Post Office — Monster EXP', player.getPostOfficeBonus('monsterExp'), { sourceDomain: 'postOffice' }),
        percentContributor('food-class-exp', 'Food — Class EXP', Food.getClassExperienceContribution(player), { sourceDomain: 'food' }),
        percentContributor('star-signs-class-exp', 'Star Signs — Class EXP', player.starSigns.reduce((sum, sign) => sum + sign.getClassExperienceBonus(player.level), 0), { sourceDomain: 'starSigns' }),
        percentContributor('vial-monster-exp', 'Alchemy Vial — Monster EXP', alchemy.getVialBonusForKey('MonsterEXP'), { sourceDomain: 'alchemy' }),
        percentContributor('bubble-active-exp', 'Alchemy Bubble — Grind Time / Active EXP', getActiveClassExperienceBubble(alchemy, player, companions), { sourceDomain: 'alchemy' }),
        percentContributor('cards-monster-exp', 'Cards — Monster EXP', Card.GetTotalBonusForId(getStatCards(player), 44), { sourceDomain: 'cards' }),
        expGainLuck2Contributor,
        percentContributor('statue-class-exp', `Statue — ${statueExp.displayName}`, statueExp.getBonus(player), { sourceDomain: 'statues' }),
        percentContributor('talent-632-exp', 'Star Talent — Class EXP', player.getTalentBonusAtInputs(632, player.finalTalentInputs), { sourceDomain: 'talents' }),
        percentContributor('shrine-class-exp', `Shrine — ${shrines[5].name}`, shrines[5].getBonus(player.currentMapId), { sourceDomain: 'shrines' }),
        percentContributor('salt-lick-class-exp', 'Salt Lick — Class EXP', saltLick.getBonus(3), { sourceDomain: 'saltLick' }),
        percentContributor('prayer-0-exp', `Prayer — ${prayer0.data.name}`, prayer0.getBonusForPlayer(player), { sourceDomain: 'prayers' }),
        percentContributor('prayer-2-exp', `Prayer — ${prayer2.data.name}`, prayer2.getBonusForPlayer(player), { sourceDomain: 'prayers' }),
        percentContributor('prayer-9-curse', `Prayer Curse — ${prayer9.data.name}`, player.activePrayers.includes(9) ? -prayer9.getCurse() : 0, { sourceDomain: 'prayers' }),
        percentContributor('flurbo-class-exp', 'Dungeon Flurbo — Class EXP', dungeons.passives.get(PassiveType.Flurbo)![2].getBonus(), { sourceDomain: 'dungeons' }),
        percentContributor('achievement-57', `Achievement — ${achievements[57].data.name}`, Number(achievements[57].completed), { sourceDomain: 'achievements' }),
        percentContributor('achievement-357', `Achievement — ${achievements[357].data.name}`, 20 * Number(achievements[357].completed), { sourceDomain: 'achievements' }),
        percentContributor('achievement-61', `Achievement — ${achievements[61].data.name}`, 3 * Number(achievements[61].completed), { sourceDomain: 'achievements' }),
        percentContributor('achievement-124', `Achievement — ${achievements[124].data.name}`, 2 * Number(achievements[124].completed), { sourceDomain: 'achievements' }),
        percentContributor('achievement-188', `Achievement — ${achievements[188].data.name}`, 5 * Number(achievements[188].completed), { sourceDomain: 'achievements' }),
        percentContributor('arcade-12-exp', 'Arcade — Class EXP', arcade.bonuses[12].getBonus(), { sourceDomain: 'arcade' }),
        percentContributor('sigil-8-exp', `Alchemy Sigil — ${sigils.sigils[8].data.name}`, sigils.sigils[8].getBonus() * (1 + meritocraty.getCurrentBonus(21) / 100), { sourceDomain: 'alchemy' }),
        percentContributor('achievement-286', `Achievement — ${achievements[286].data.name}`, 25 * Number(achievements[286].completed), { sourceDomain: 'achievements' }),
        percentContributor('shiny-pet-class-exp', 'Breeding Shiny Pet — Class EXP', breeding.shinyBonuses.find(bonus => bonus.data.index === 1)!.getBonus(), { sourceDomain: 'breeding' }),
        percentContributor('worship-totalizer-exp', 'Worship Totalizer — Class EXP', worship.totalizer.getBonus(TotalizerBonus.ExpMulti), { sourceDomain: 'worship' }),
        percentContributor('talent-55-exp', 'Talent — Account Class EXP', Talent.getAccountTalentBonus(players, 55, player.finalTalentInputs), { sourceDomain: 'talents' }),
        expGainLuck6Contributor,
    ];

    const additiveFactorSubPools: ContributionPool[] = [
        {
            id: 'base-class-exp',
            label: 'Base',
            kind: 'base',
            contributors: [baseContributor('base-class-exp-1', 'Base Class EXP', 1)],
        },
        {
            id: 'luck-class-exp',
            label: 'LUK Bonus',
            kind: 'addFlat',
            displayGroup: { id: 'flat' },
            contributors: [
                flatContributor('luck-class-exp-bonus', 'LUK Bonus', luckExpContribution, { sourceDomain: 'playerStats' }),
            ],
        },
        {
            id: 'additive-class-exp',
            label: 'Additive Class EXP',
            kind: 'addPercent',
            percentMode: 'direct',
            displayGroup: ADDITIVE_GROUP,
            contributors: additiveContributors,
        },
    ];

    return createStatBreakdown({
        id: `player.${player.playerID}.classExp`,
        name: 'Class EXP Multiplier',
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: 'workbench-extra-exp-base',
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor('class-exp-base-1', 'Base', 1)],
            },
            {
                id: 'workbench-extra-exp',
                label: 'Multipliers',
                kind: 'multiply',
                displayGroup: MULTIPLIERS_GROUP,
                contributors: [
                    multiplierContributor('talent-328-plunderous', 'Talent — Plunderous Mob Class EXP', workbenchExtraExperience, { sourceDomain: 'talents' }),
                ],
            },
            {
                id: 'special-exp-multi',
                label: 'Special EXP Multipliers',
                kind: 'addPercent',
                percentMode: 'factor',
                displayGroup: MULTIPLIERS_GROUP,
                contributors: [
                    percentContributor('equinox-bundle-exp', 'Equinox Bundle', Number(account.hasEquinoxBundle) * 20, { sourceDomain: 'bundles' }),
                    percentContributor(
                        'gaming-superbit-19',
                        'Gaming Superbit — Lowest Level Class EXP',
                        taskBoard.merits[2].level > 0 && gaming.isSuperbitPurchased(19) && isLowestLevelPlayer ? 50 : 0,
                        { sourceDomain: 'gaming' },
                    ),
                ],
            },
            {
                id: 'exp-multi-factors',
                label: 'Multipliers',
                kind: 'multiply',
                subPools: expGainLuck5SubPools,
                contributors: [],
            },
            {
                id: 'equipment-class-exp-multi',
                label: 'Equipment Multipliers',
                kind: 'addPercent',
                percentMode: 'factor',
                displayGroup: MULTIPLIERS_GROUP,
                contributors: [
                    percentContributor('equipment-class-exp-multi', 'Equipment — Class EXP Multi', player.gear.getBonus(EquipmentBonus.ClassExpMulti), { sourceDomain: 'equipment' }),
                ],
            },
            {
                id: 'additive-class-exp-factor',
                label: 'Additive Class EXP',
                kind: 'multiply',
                subPools: additiveFactorSubPools,
                contributors: [],
            },
        ],
    });
};

/** Calculates the Class EXP multiplier for the selected persistent player. */
export const getClassExperienceMultiplier = (data: Map<string, any>, player: Player): number =>
    buildClassExperienceBreakdown(data, player).value;

