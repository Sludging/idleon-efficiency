import type { Account } from '../account';
import type { Companion } from '../companions';
import type { Player } from '../player';
import { SkillsIndex } from '../SkillsIndex';
import { StatusType, type PlayerStatues } from '../world-1/statues';
import type { Equinox } from '../world-3/equinox';
import type { Divinity } from '../world-5/divinity';
import type { Gaming } from '../world-5/gaming';
import type { Hole } from '../world-5/hole/hole';
import type { Sailing } from '../world-5/sailing/sailing';
import type { Slab } from '../world-5/slab';
import type { Emperor } from '../world-6/emperor';
import type { Farming } from '../world-6/farming';
import type { Sneaking } from '../world-6/sneaking';
import type { Summoning } from '../world-6/summoning';
import type { Button } from '../world-7/button';
import type { Glimbo } from '../world-7/glimbo';
import type { LegendTalents } from '../world-7/legendTalents';
import type { Meritocraty } from '../world-7/meritocraty';
import type { Minehead } from '../world-7/minehead';
import type { ResearchGrid } from '../world-7/research';
import type { Spelunking } from '../world-7/spelunking';
import type { SushiStation } from '../world-7/sushi';
import type { ZenithMarket } from '../world-7/zenithShop';
import type { AccountProgressionContext } from './types';

function highestSkillLevel(players: readonly Player[], skill: SkillsIndex): number {
    let highest = 0;
    for (const player of players) {
        const level = player.skills?.get(skill)?.level ?? 0;
        if (level > highest) {
            highest = level;
        }
    }
    return highest;
}

/** Derives account progression flags purely from parsed domain state. */
export function deriveAccountProgression(accountData: Map<string, any>): AccountProgressionContext {
    const account = accountData.get('account') as Account | undefined;
    const players = (accountData.get('players') as Player[] | undefined) ?? [];
    const companions = (accountData.get('companions') as Companion[] | undefined) ?? [];
    const equinox = accountData.get('equinox') as Equinox | undefined;
    const divinity = accountData.get('divinity') as Divinity | undefined;
    const sailing = accountData.get('sailing') as Sailing | undefined;
    const gaming = accountData.get('gaming') as Gaming | undefined;
    const hole = accountData.get('hole') as Hole | undefined;
    const slab = accountData.get('slab') as Slab | undefined;
    const statues = accountData.get('statues') as PlayerStatues[] | undefined;
    const farming = accountData.get('farming') as Farming | undefined;
    const sneaking = accountData.get('sneaking') as Sneaking | undefined;
    const summoning = accountData.get('summoning') as Summoning | undefined;
    const emperor = accountData.get('emperor') as Emperor | undefined;
    const spelunking = accountData.get('spelunking') as Spelunking | undefined;
    const research = accountData.get('research') as ResearchGrid | undefined;
    const sushi = accountData.get('sushi') as SushiStation | undefined;
    const minehead = accountData.get('minehead') as Minehead | undefined;
    const legendTalents = accountData.get('legendTalents') as LegendTalents | undefined;
    const zenithMarket = accountData.get('zenithMarket') as ZenithMarket | undefined;
    const button = accountData.get('button') as Button | undefined;
    const meritocraty = accountData.get('meritocraty') as Meritocraty | undefined;
    const glimbo = accountData.get('glimbo') as Glimbo | undefined;

    const dootOwned = companions.some(companion => companion.id === 0 && companion.owned);

    // Research Grid bonus 173 (Divine Design) permanently links Arctis across the account.
    const hasPermanentArctis = typeof research?.getBonusForId === 'function'
        && research.getBonusForId(173, 0) >= 1;

    const hasEquinox = Boolean(
        equinox && equinox.upgrades.reduce((total, upgrade) => total + upgrade.level, 0) > 0,
    );

    const hasDivinity = highestSkillLevel(players, SkillsIndex.Divinity) > 0
        || Boolean(divinity?.playerInfo?.some(info => info?.active));

    const hasSailing = highestSkillLevel(players, SkillsIndex.Sailing) > 0
        || Boolean(sailing?.enderCaptainUnlocked);

    const hasGaming = highestSkillLevel(players, SkillsIndex.Gaming) > 0
        || Boolean(gaming?.imports?.some(entry => entry.purchased));

    const hasHole = Boolean(hole?.villagers?.some(villager => villager.rescued));

    const hasFarming = highestSkillLevel(players, SkillsIndex.Farming) > 0
        || Boolean(farming?.farmPlots?.length);

    const hasSneaking = highestSkillLevel(players, SkillsIndex.Sneaking) > 0
        || Boolean(sneaking?.players?.some(player => player.level > 0));

    const hasSummoning = highestSkillLevel(players, SkillsIndex.Summoning) > 0
        || Boolean(summoning?.summonUpgrades?.some(upgrade => upgrade.level > 0));

    const hasSpelunking = highestSkillLevel(players, SkillsIndex.Spelunking) > 0;

    const hasOverstim = Boolean(spelunking?.overstim?.unlocked);

    const hasResearch = highestSkillLevel(players, SkillsIndex.Research) > 0
        || (research?.progress?.highestLevel ?? 0) > 0;

    const hasSushi = Boolean(
        sushi && (
            sushi.uniqueSushi > 0
            || sushi.shakers?.some(shaker => shaker.unlocked)
        ),
    );

    // Research Grid bonus 129 (Mr Minehead Linguistics) unlocks Minehead.
    const hasMineheadLinguistics = typeof research?.getBonusForId === 'function'
        && research.getBonusForId(129, 0) > 0;
    const hasMinehead = Boolean(
        minehead && (
            hasMineheadLinguistics
            || minehead.opponentsDefeated > 0
        ),
    );

    const hasLegendTalents = (legendTalents?.pointsOwned ?? 0) > 0;

    const hasOnyxStatues = Boolean(account?.onyxStatuesUnlocked);

    const hasZenithStatues = Boolean(account?.zenithStatuesUnlocked);

    const hasZenithMarket = Boolean(
        hasZenithStatues
        || statues?.[0]?.statues?.some(statue => statue.type >= StatusType.Zenith)
        || (zenithMarket?.depositedClusters ?? 0) > 0
        || zenithMarket?.bonuses?.some(bonus => bonus.level > 0)
        || (zenithMarket?.nonDepositedClusters?.length ?? 0) > 0,
    );

    const hasSlab = Boolean(slab?.obtainableItems?.some(item => item.obtained));

    let highestUnlockedWorld = 1;
    if (highestSkillLevel(players, SkillsIndex.Alchemy) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 2);
    if (highestSkillLevel(players, SkillsIndex.Construction) > 0 || highestSkillLevel(players, SkillsIndex.Worship) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 3);
    if (highestSkillLevel(players, SkillsIndex.Cooking) > 0 || highestSkillLevel(players, SkillsIndex.Intellect) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 4);
    if (hasDivinity || hasSailing || hasGaming || hasHole) highestUnlockedWorld = Math.max(highestUnlockedWorld, 5);
    if (hasFarming || hasSummoning || hasSneaking) highestUnlockedWorld = Math.max(highestUnlockedWorld, 6);
    if (hasSpelunking || hasResearch || hasSushi || hasMinehead || meritocraty?.haveReachedW7) {
        highestUnlockedWorld = Math.max(highestUnlockedWorld, 7);
    }

    const hasW7 = Boolean(meritocraty?.haveReachedW7) || highestUnlockedWorld >= 7;

    const hasEmperor = Boolean(
        emperor && (emperor.emperorKills > 0 || highestUnlockedWorld >= 6),
    );

    const hasButton = Boolean(
        button && hasW7 && (
            button.pressCount > 0
            || button.upcomingTaskProgress?.some(progress => progress.currentValue > 0)
        ),
    );

    const hasMeritocracyVote = Boolean(meritocraty?.haveReachedW7 && meritocraty.canVote);

    // Research Grid bonus 149 (Glimbo Linguistics) unlocks speaking and trading with Glimbo.
    const hasGlimboLinguistics = typeof research?.getBonusForId === 'function'
        && research.getBonusForId(149, 0) > 0;
    const hasGlimbo = Boolean(
        glimbo && (hasGlimboLinguistics || glimbo.totalTrades > 0),
    );

    return {
        highestUnlockedWorld,
        dootOwned,
        hasPermanentArctis,
        hasEquinox,
        hasSailing,
        hasDivinity,
        hasGaming,
        hasHole,
        hasSummoning,
        hasFarming,
        hasSneaking,
        hasEmperor,
        hasW7,
        hasSpelunking,
        hasOverstim,
        hasResearch,
        hasSushi,
        hasMinehead,
        hasLegendTalents,
        hasOnyxStatues,
        hasZenithStatues,
        hasZenithMarket,
        hasSlab,
        hasButton,
        hasMeritocracyVote,
        hasGlimbo,
    };
}
