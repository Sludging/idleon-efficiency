import type { Account } from '../account';
import type { Companion } from '../companions';
import type { Menagerie } from '../menagerie';
import type { Player } from '../player';
import { SkillsIndex } from '../SkillsIndex';
import { StatusType, type PlayerStatues } from '../world-1/statues';
import type { Construction } from '../world-3/construction/construction';
import type { Equinox } from '../world-3/equinox';
import type { Breeding } from '../world-4/breeding';
import type { Cooking } from '../world-4/cooking';
import type { Divinity } from '../world-5/divinity';
import type { Gaming } from '../world-5/gaming';
import type { Hole } from '../world-5/hole/hole';
import type { Sailing } from '../world-5/sailing/sailing';
import type { Slab } from '../world-5/slab';
import type { Emperor } from '../world-6/emperor';
import type { Farming } from '../world-6/farming';
import type { RoyalArmory } from '../world-6/royalArmory/royalArmory';
import type { Sneaking } from '../world-6/sneaking';
import type { Summoning } from '../world-6/summoning';
import type { Button } from '../world-7/button';
import type { Clamworks } from '../world-7/clamworks';
import type { Glimbo } from '../world-7/glimbo';
import type { JellyOperator } from '../world-7/jellyOperator';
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

function highestPlayerCombatLevel(players: readonly Player[]): number {
    let highest = 0;
    for (const player of players) {
        const combatLevel = Number(player.level ?? 0);
        if (Number.isFinite(combatLevel) && combatLevel > highest) {
            highest = combatLevel;
        }
    }
    return highest;
}

interface PortalClearanceSummary {
    readonly hasKlaData: boolean;
    countCleared(mapId: number, portalIndex?: number): number;
    anyCleared(mapId: number, portalIndex?: number): boolean;
}

function parseKlaMatrix(raw: unknown): number[][] | null {
    if (Array.isArray(raw)) {
        return raw as number[][];
    }
    if (typeof raw === 'string' && raw.length > 0) {
        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? (parsed as number[][]) : null;
        } catch {
            return null;
        }
    }
    return null;
}

function isClearedPortalValue(value: unknown): boolean {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
        return false;
    }
    const killsLeft = Number(value);
    return Number.isFinite(killsLeft) && killsLeft <= 0;
}

function readPortalClearance(accountData: Map<string, any>, players: readonly Player[]): PortalClearanceSummary {
    const rawData = accountData.get('rawData') as Record<string, unknown> | undefined;
    const matrices: unknown[][][] = [];
    let hasKlaKey = false;

    if (rawData && typeof rawData === 'object') {
        const declaredCharCount = Math.max(players.length, Math.trunc(Number(accountData.get('charCount') ?? 0)));
        for (const key of Object.keys(rawData)) {
            if (/^KLA_\d+$/.test(key)) {
                hasKlaKey = true;
                break;
            }
        }
        for (let i = 0; i < declaredCharCount; i++) {
            const key = `KLA_${i}`;
            if (key in rawData) {
                hasKlaKey = true;
                const parsed = parseKlaMatrix(rawData[key]);
                if (parsed) matrices.push(parsed);
            }
        }
    }

    const hasKlaData = hasKlaKey || matrices.length > 0;

    const countCleared = (mapId: number, portalIndex: number = 0): number => {
        let count = 0;
        for (const matrix of matrices) {
            const row = matrix[mapId];
            if (!Array.isArray(row) || row.length <= portalIndex) continue;
            if (isClearedPortalValue(row[portalIndex])) {
                count += 1;
            }
        }
        return count;
    };

    return {
        hasKlaData,
        countCleared,
        anyCleared: (mapId: number, portalIndex: number = 0) => countCleared(mapId, portalIndex) > 0,
    };
}

/**
 * Derives account progression flags purely from parsed domain state and canonical
 * game portal/option unlock signals (`KLA_` + `OptLacc`), never from `Lv0[20] > 0`
 * (which the game login migration initializes to 1 on all accounts).
 */
export function deriveAccountProgression(accountData: Map<string, any>): AccountProgressionContext {
    const account = accountData.get('account') as Account | undefined;
    const optLacc = (accountData.get('OptLacc') as number[] | undefined) ?? [];
    const players = (accountData.get('players') as Player[] | undefined) ?? [];
    const companions = (accountData.get('companions') as Companion[] | undefined) ?? [];
    const construction = accountData.get('construction') as Construction | undefined;
    const equinox = accountData.get('equinox') as Equinox | undefined;
    const cooking = accountData.get('cooking') as Cooking | undefined;
    const breeding = accountData.get('breeding') as Breeding | undefined;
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
    const royalArmory = accountData.get('royalArmory') as RoyalArmory | undefined;
    const spelunking = accountData.get('spelunking') as Spelunking | undefined;
    const research = accountData.get('research') as ResearchGrid | undefined;
    const sushi = accountData.get('sushi') as SushiStation | undefined;
    const minehead = accountData.get('minehead') as Minehead | undefined;
    const legendTalents = accountData.get('legendTalents') as LegendTalents | undefined;
    const zenithMarket = accountData.get('zenithMarket') as ZenithMarket | undefined;
    const button = accountData.get('button') as Button | undefined;
    const meritocraty = accountData.get('meritocraty') as Meritocraty | undefined;
    const glimbo = accountData.get('glimbo') as Glimbo | undefined;
    const menagerie = accountData.get('menagerie') as Menagerie | undefined;
    const jellyOperator = accountData.get('jellyOperator') as JellyOperator | undefined;
    const clamworks = accountData.get('clamworks') as Clamworks | undefined;

    const portals = readPortalClearance(accountData, players);
    const highestClassLevel = highestPlayerCombatLevel(players);

    // Canonical world unlock checks (idleon1.25.txt L125896-125901, L419239, L436408, L505826, L519608).
    // When `KLA_` is present (all real saves), rely on canonical portal/option gates so
    // login-migrated Lv0 values (such as Research Lv0[20] = 1) can never falsely unlock W7.
    let highestUnlockedWorld = 1;
    if (portals.hasKlaData) {
        if (portals.anyCleared(0, 0)) highestUnlockedWorld = Math.max(highestUnlockedWorld, 2);
        if (portals.anyCleared(50, 0)) highestUnlockedWorld = Math.max(highestUnlockedWorld, 3);
        if (portals.anyCleared(100, 0)) highestUnlockedWorld = Math.max(highestUnlockedWorld, 4);
        if (portals.anyCleared(150, 0) || Number(optLacc[119] ?? 0) === 1) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 5);
        }
        if (portals.anyCleared(200, 0) || Number(optLacc[194] ?? 0) === 1) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 6);
        }
        if (portals.anyCleared(250, 0) || Number(optLacc[408] ?? 0) === 1) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 7);
        }
    } else {
        // Synthetic unit tests without rawData/KLA_: infer from explicit non-migrated signals.
        if (highestSkillLevel(players, SkillsIndex.Alchemy) > 0) highestUnlockedWorld = Math.max(highestUnlockedWorld, 2);
        if (
            highestSkillLevel(players, SkillsIndex.Construction) > 0
            || highestSkillLevel(players, SkillsIndex.Worship) > 0
            || (construction?.buildings?.[1]?.level ?? 0) > 0
        ) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 3);
        }
        if (
            highestSkillLevel(players, SkillsIndex.Cooking) > 0
            || highestSkillLevel(players, SkillsIndex.Intellect) > 0
            || (breeding?.eggCapacity ?? 0) > 0 && Boolean(breeding?.eggs?.some(e => e.rarity > 0))
            || Boolean(cooking?.ribbons?.unlocked)
        ) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 4);
        }
        if (
            highestSkillLevel(players, SkillsIndex.Divinity) > 0
            || highestSkillLevel(players, SkillsIndex.Sailing) > 0
            || highestSkillLevel(players, SkillsIndex.Gaming) > 0
            || Boolean(sailing?.enderCaptainUnlocked)
            || Boolean(hole?.villagers?.some(v => v.rescued))
            || Number(optLacc[119] ?? 0) === 1
        ) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 5);
        }
        if (
            highestSkillLevel(players, SkillsIndex.Farming) > 0
            || highestSkillLevel(players, SkillsIndex.Sneaking) > 0
            || highestSkillLevel(players, SkillsIndex.Summoning) > 0
            || Boolean(farming?.farmPlots?.length)
            || Boolean(sneaking?.players?.some(p => p.level > 0))
            || Boolean(summoning?.summonUpgrades?.some(u => u.level > 0))
            || (emperor?.emperorKills ?? 0) > 0
            || Number(optLacc[194] ?? 0) === 1
        ) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 6);
        }
        if (
            Boolean(meritocraty?.haveReachedW7)
            || Number(optLacc[408] ?? 0) === 1
            || highestSkillLevel(players, SkillsIndex.Spelunking) > 0
            || (sushi?.uniqueSushi ?? 0) > 0
            || Boolean(sushi?.shakers?.some(s => s.unlocked))
            || (minehead?.opponentsDefeated ?? 0) > 0
            || (glimbo?.totalTrades ?? 0) > 0
            || (button?.pressCount ?? 0) > 0
            || Boolean(account?.zenithStatuesUnlocked)
            || (zenithMarket?.depositedClusters ?? 0) > 0
            || Boolean(menagerie?.unlocks?.some(u => u.owned))
            || (jellyOperator?.successfulOperations ?? 0) > 0
            || (clamworks?.promoLevel ?? 0) > 0
        ) {
            highestUnlockedWorld = Math.max(highestUnlockedWorld, 7);
        }
    }

    const hasW7 = highestUnlockedWorld >= 7
        || (!portals.hasKlaData && Boolean(meritocraty?.haveReachedW7))
        || Number(optLacc[408] ?? 0) === 1;

    const dootOwned = companions.some(companion => companion.id === 0 && companion.owned);

    // Research Grid bonus 173 (Divine Design) permanently links Arctis across the account.
    const hasPermanentArctis = hasW7
        && typeof research?.getBonusForId === 'function'
        && research.getBonusForId(173, 0) >= 1;

    const hasLibrary = highestUnlockedWorld >= 3
        && (construction?.buildings?.[1]?.level ?? 0) >= 1;

    const hasEquinox = Boolean(
        equinox && equinox.upgrades.reduce((total, upgrade) => total + upgrade.level, 0) > 0,
    );

    const hasCooking = highestUnlockedWorld >= 4 && Boolean(cooking);
    const hasBreeding = highestUnlockedWorld >= 4 && Boolean(breeding);

    const hasDivinity = highestUnlockedWorld >= 5 && (
        highestSkillLevel(players, SkillsIndex.Divinity) > 0
        || Boolean(divinity?.playerInfo?.some(info => info?.active))
    );

    const hasSailing = highestUnlockedWorld >= 5 && (
        highestSkillLevel(players, SkillsIndex.Sailing) > 0
        || Boolean(sailing?.enderCaptainUnlocked)
    );

    const hasGaming = highestUnlockedWorld >= 5 && (
        highestSkillLevel(players, SkillsIndex.Gaming) > 0
        || Boolean(gaming?.imports?.some(entry => entry.purchased))
    );

    const hasHole = highestUnlockedWorld >= 5
        && Boolean(hole?.villagers?.some(villager => villager.rescued));

    const hasSlab = highestUnlockedWorld >= 5
        && Boolean(slab?.obtainableItems?.some(item => slab.isItemObtained(item.internalName)));

    const hasFarming = highestUnlockedWorld >= 6 && (
        highestSkillLevel(players, SkillsIndex.Farming) > 0
        || Boolean(farming?.farmPlots?.length)
    );

    const hasSneaking = highestUnlockedWorld >= 6 && (
        highestSkillLevel(players, SkillsIndex.Sneaking) > 0
        || Boolean(sneaking?.players?.some(player => player.level > 0))
    );

    const hasSummoning = highestUnlockedWorld >= 6 && (
        highestSkillLevel(players, SkillsIndex.Summoning) > 0
        || Boolean(summoning?.summonUpgrades?.some(upgrade => upgrade.level > 0))
    );

    // Emperor's Castle Doorstep (Map 264) is behind Map 263 (Chieftain Stairway) portal 0.
    const hasEmperor = Boolean(
        emperor && (
            emperor.emperorKills > 0
            || (portals.hasKlaData && portals.anyCleared(263, 0))
        ),
    );

    const hasRoyalArmory = highestUnlockedWorld >= 6
        && Boolean(royalArmory && royalArmory.builtOutpostCount > 0);

    const hasSpelunking = hasW7 && highestSkillLevel(players, SkillsIndex.Spelunking) > 0;

    const hasOverstim = hasSpelunking && Boolean(spelunking?.overstim?.unlocked);

    // Research Desk opens on W7 entry; never infer from Lv0[20] > 0 without hasW7.
    const hasResearch = hasW7 && Boolean(research);

    const hasSushi = hasW7 && Boolean(
        sushi && (
            sushi.uniqueSushi > 0
            || sushi.shakers?.some(shaker => shaker.unlocked)
        ),
    );

    // Research Grid bonus 129 (Mr Minehead Linguistics) + Map 316 (behind Map 315 portal 0).
    const hasMineheadLinguistics = hasW7
        && typeof research?.getBonusForId === 'function'
        && research.getBonusForId(129, 0) > 0;
    const hasMinehead = hasW7 && Boolean(
        minehead && (
            minehead.opponentsDefeated > 0
            || (hasMineheadLinguistics && (!portals.hasKlaData || portals.anyCleared(315, 0)))
        ),
    );

    const hasLegendTalents = hasW7 && (legendTalents?.pointsOwned ?? 0) > 0;

    const hasOnyxStatues = Boolean(account?.onyxStatuesUnlocked);

    const hasZenithStatues = hasW7 && Boolean(account?.zenithStatuesUnlocked);

    const hasZenithMarket = hasW7 && Boolean(
        hasZenithStatues
        || statues?.[0]?.statues?.some(statue => statue.type >= StatusType.Zenith)
        || (zenithMarket?.depositedClusters ?? 0) > 0
        || zenithMarket?.bonuses?.some(bonus => bonus.level > 0)
        || (zenithMarket?.nonDepositedClusters?.length ?? 0) > 0,
    );

    // The Button is on Map 321 (Trench Precipice), behind MapMulticharReq[320] = 5 characters.
    const hasButton = hasW7 && Boolean(
        button && (
            button.pressCount > 0
            || (portals.hasKlaData && portals.countCleared(320, 0) >= 5)
        ),
    );

    const hasMeritocracyVote = hasW7 && Boolean(meritocraty?.haveReachedW7 && meritocraty.canVote);

    // Research Grid bonus 149 (Glimbo Linguistics) + Map 317 (behind Map 316 portal 0).
    const hasGlimboLinguistics = hasW7
        && typeof research?.getBonusForId === 'function'
        && research.getBonusForId(149, 0) > 0;
    const hasGlimbo = hasW7 && Boolean(
        glimbo && (
            glimbo.totalTrades > 0
            || (hasGlimboLinguistics && (!portals.hasKlaData || portals.anyCleared(316, 0)))
        ),
    );

    const hasMenagerie = hasW7 && Boolean(
        menagerie && (
            menagerie.unlocks?.some(unlock => unlock.owned)
            || menagerie.missions?.some(mission => mission.claimCount > 0)
            || menagerie.rank > 0
            || menagerie.lumiBalance > 0
            || menagerie.shellBalance > 0
        ),
    );

    const hasJellyOperator = hasW7 && Boolean(
        jellyOperator && (
            jellyOperator.successfulOperations > 0
            || jellyOperator.bloodcells > 0
            || jellyOperator.bestDPS > 0
            || jellyOperator.upgrades?.some(upgrade => upgrade.level > 0)
        ),
    );

    const hasClamworks = hasW7 && Boolean(
        clamworks && (
            clamworks.promoLevel > 0
            || clamworks.pearlsOwned > 0
            || clamworks.scurgePointsRemaining > 0
            || clamworks.workBonuses?.some(bonus => bonus.level > 0)
        ),
    );

    return {
        highestUnlockedWorld,
        highestClassLevel,
        dootOwned,
        hasPermanentArctis,
        hasLibrary,
        hasEquinox,
        hasCooking,
        hasBreeding,
        hasSailing,
        hasDivinity,
        hasGaming,
        hasHole,
        hasSummoning,
        hasFarming,
        hasSneaking,
        hasEmperor,
        hasRoyalArmory,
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
        hasMenagerie,
        hasJellyOperator,
        hasClamworks,
    };
}
