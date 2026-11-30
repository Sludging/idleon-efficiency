import type { Companion } from '../companions';
import type { Player } from '../player';
import { SkillsIndex } from '../SkillsIndex';
import type { Equinox } from '../world-3/equinox';
import type { Divinity } from '../world-5/divinity';
import type { Sailing } from '../world-5/sailing/sailing';
import type { Farming } from '../world-6/farming';
import type { Summoning } from '../world-6/summoning';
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
    const players = (accountData.get('players') as Player[] | undefined) ?? [];
    const companions = (accountData.get('companions') as Companion[] | undefined) ?? [];
    const equinox = accountData.get('equinox') as Equinox | undefined;
    const divinity = accountData.get('divinity') as Divinity | undefined;
    const sailing = accountData.get('sailing') as Sailing | undefined;
    const farming = accountData.get('farming') as Farming | undefined;
    const summoning = accountData.get('summoning') as Summoning | undefined;

    const dootOwned = companions.some(companion => companion.id === 0 && companion.owned);

    const hasEquinox = Boolean(
        equinox && equinox.upgrades.reduce((total, upgrade) => total + upgrade.level, 0) > 0,
    );

    const hasDivinity = highestSkillLevel(players, SkillsIndex.Divinity) > 0
        || Boolean(divinity?.playerInfo?.some(info => info?.active));

    const hasSailing = highestSkillLevel(players, SkillsIndex.Sailing) > 0
        || Boolean(sailing && (sailing.enderCaptainUnlocked || sailing.shopCaptainUnlocked > 0));

    const hasFarming = highestSkillLevel(players, SkillsIndex.Farming) > 0
        || Boolean(farming?.farmPlots?.length);

    const hasSummoning = highestSkillLevel(players, SkillsIndex.Summoning) > 0
        || Boolean(summoning?.summonUpgrades?.some(upgrade => upgrade.unlocked));

    let highestUnlockedWorld = 1;
    if (highestSkillLevel(players, SkillsIndex.Alchemy) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 2);
    if (highestSkillLevel(players, SkillsIndex.Construction) > 0 || highestSkillLevel(players, SkillsIndex.Worship) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 3);
    if (highestSkillLevel(players, SkillsIndex.Cooking) > 0 || highestSkillLevel(players, SkillsIndex.Intellect) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 4);
    if (hasDivinity || hasSailing || highestSkillLevel(players, SkillsIndex.Gaming) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 5);
    if (hasFarming || hasSummoning || highestSkillLevel(players, SkillsIndex.Sneaking) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 6);
    if (highestSkillLevel(players, SkillsIndex.Spelunking) > 0 || highestSkillLevel(players, SkillsIndex.Research) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 7);

    return {
        highestUnlockedWorld,
        dootOwned,
        hasEquinox,
        hasSailing,
        hasDivinity,
        hasSummoning,
        hasFarming,
    };
}
