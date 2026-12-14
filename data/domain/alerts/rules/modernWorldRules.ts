import { notateNumber } from '../../../utility';
import type { DailyGifts } from '../../dailyGifts';
import { EnemyInfo } from '../../enemies';
import type { ImageData } from '../../imageData';
import { Item } from '../../items';
import { MapInfo } from '../../maps';
import { Menagerie } from '../../menagerie';
import type { Player } from '../../player';
import type { ResourceFund } from '../../resourceFund';
import { Skilling } from '../../skilling';
import { SkillsIndex } from '../../SkillsIndex';
import type { Storage } from '../../storage';
import type { OreMunchers } from '../../world-1/oreMunchers';
import { StatusType, type PlayerStatues } from '../../world-1/statues';
import type { Deathnote } from '../../world-3/construction/deathnote';
import type { Gaming } from '../../world-5/gaming';
import type { BogLogImport } from '../../world-5/gaming/imports';
import type { Hole } from '../../world-5/hole/hole';
import { VillagerIndex } from '../../world-5/hole/villager';
import type { Emperor } from '../../world-6/emperor';
import type { Farming } from '../../world-6/farming';
import type { RoyalArmory } from '../../world-6/royalArmory/royalArmory';
import type { Sneaking } from '../../world-6/sneaking';
import { Summoning } from '../../world-6/summoning';
import type { Button } from '../../world-7/button';
import type { Clamworks } from '../../world-7/clamworks';
import type { Gallery } from '../../world-7/gallery';
import type { Glimbo } from '../../world-7/glimbo';
import type { HatRack } from '../../world-7/hatRack';
import type { JellyOperator } from '../../world-7/jellyOperator';
import type { LegendTalents } from '../../world-7/legendTalents';
import type { Minehead } from '../../world-7/minehead';
import type { ResearchGrid } from '../../world-7/research';
import type { Spelunking } from '../../world-7/spelunking';
import type { SushiStation } from '../../world-7/sushi';
import type { ZenithMarket } from '../../world-7/zenithShop';
import {
    AlertType,
    type AlertBreakdownItem,
    type AlertInstance,
    type AlertRule,
} from '../types';

function sizedIcon(icon: ImageData, size: number = 36): ImageData {
    const maxDim = Math.max(icon.width, icon.height, 1);
    const ratio = size / maxDim;
    return {
        location: icon.location,
        width: Math.max(1, Math.round(icon.width * ratio)),
        height: Math.max(1, Math.round(icon.height * ratio)),
    };
}

const ZENITH_STATUE_COST = 1_000_000;
const BEANSTALK_BASE_COST = 10_000;
const BEANSTALK_SUPERSIZED_COST = 100_000;
const BELL_NON_DESTRUCTIVE_MODES = [0, 1, 2] as const;

export const MODERN_WORLD_ALERT_RULES: readonly AlertRule[] = [
    // --- World 3: Hat Rack ---
    {
        id: 'global.hat-rack.pending-deposits',
        name: 'Premium hats ready for Hat Rack',
        description: 'Show owned Premium Helmets in storage or inventories that have not been deposited in the Hat Rack yet.',
        scope: 'global',
        tier: 'ready',
        world: 'W3',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-3/hat-rack',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const hatRack = ctx.accountData.get('hatRack') as HatRack | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            const players = (ctx.accountData.get('players') as Player[] | undefined) ?? [];
            if (!hatRack?.hats?.length || !storage) return [];
            if (players.length > 0 && typeof hatRack.isUnlocked === 'function' && !players.some(player => hatRack.isUnlocked(player))) {
                return [];
            }

            const unstoredHats = new Map(
                hatRack.hats
                    .filter(hat => !hat.stored)
                    .map(hat => [hat.internalName, hat]),
            );
            if (unstoredHats.size === 0) return [];

            const found = new Map<string, { name: string; location: string; icon?: ImageData }>();
            const record = (internalName: string | undefined, location: string) => {
                if (!internalName || found.has(internalName)) return;
                const hat = unstoredHats.get(internalName);
                if (!hat) return;
                found.set(internalName, {
                    name: hat.name,
                    location,
                    icon: typeof hat.item?.getImageData === 'function' ? sizedIcon(hat.item.getImageData(), 24) : undefined,
                });
            };

            for (const item of storage.chest ?? []) {
                if ((item.count ?? 0) > 0) record(item.internalName, 'Chest');
            }
            (storage.playerStorage ?? []).forEach((inventory, playerIndex) => {
                const owner = players[playerIndex]?.playerName ?? `Character ${playerIndex + 1}`;
                for (const item of inventory ?? []) {
                    if ((item.count ?? 0) > 0) record(item.internalName, owner);
                }
            });
            for (const player of players) {
                for (const equipped of player.gear?.equipment ?? []) {
                    if (equipped?.internalName) record(equipped.internalName, `${player.playerName} (equipped)`);
                }
            }

            if (found.size === 0) return [];

            const entries = Array.from(found.values());
            const breakdown: AlertBreakdownItem[] = entries.slice(0, 8).map(entry => ({
                label: entry.name,
                detail: entry.location,
                icon: entry.icon,
            }));
            if (entries.length > 8) {
                breakdown.push({ label: `+${entries.length - 8} more hats` });
            }

            const firstHat = unstoredHats.get(Array.from(found.keys())[0]);
            return [{
                id: 'global.hat-rack.pending-deposits',
                ruleId: 'global.hat-rack.pending-deposits',
                type: AlertType.HatRackPendingDeposits,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W3',
                title: `${entries.length} hat${entries.length === 1 ? '' : 's'} ready for Hat Rack`,
                text: 'Deposit owned premium hats in World 3 Hat Rack for account-wide bonuses.',
                count: entries.length,
                breakdown,
                icon: typeof firstHat?.item?.getImageData === 'function' ? sizedIcon(firstHat.item.getImageData()) : undefined,
                dedupeKey: 'global.hat-rack.pending-deposits',
                targetRoute: '/world-3/hat-rack',
            }];
        },
    },

    // --- World 5: The Hole & Gaming ---
    {
        id: 'global.hole.well-full',
        name: 'Hole Well sediment full',
        description: 'Warn when an actively mined Hole Well sediment reaches full capacity (suppressed while Expand When Full is active).',
        scope: 'global',
        tier: 'wasting',
        world: 'W5',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            const well = hole?.well;
            if (!well?.sediments?.length || !well.buckets?.length) return [];

            const assignedIndexes = new Set(
                well.buckets
                    .filter(bucket => bucket.unlocked && bucket.sedimentIndex !== null)
                    .map(bucket => bucket.sedimentIndex as number),
            );
            // Game auto-expands full sediments when Expand When Full is enabled until 14 expansions (unlimited with schematic 13).
            const canAutoExpand = (expansions: number | undefined) => (
                Boolean(well.expandWhenFull)
                && (Boolean(well.expansionUpgradeOwned) || (expansions ?? 0) < 14)
            );
            const fullSediments = well.sediments.filter(
                sediment => assignedIndexes.has(sediment.index)
                    && !canAutoExpand(sediment.expansions)
                    && sediment.currentMax > 0
                    && sediment.current >= sediment.currentMax,
            );
            if (fullSediments.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = fullSediments.map(sediment => ({
                label: sediment.data?.name ?? `Sediment ${sediment.index + 1}`,
                detail: `${notateNumber(sediment.current, 'Small')} / ${notateNumber(sediment.currentMax, 'Small')}`,
            }));

            return [{
                id: 'global.hole.well-full',
                ruleId: 'global.hole.well-full',
                type: AlertType.HoleWellFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W5',
                title: `${fullSediments.length} Well sediment${fullSediments.length === 1 ? '' : 's'} full`,
                text: 'Expand sediment capacity or reassign buckets in the Hole.',
                count: fullSediments.length,
                breakdown,
                icon: sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.well-full',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.hole.jars-full',
        name: 'Hole Jars shelf full',
        description: 'Warn when the Cavern 11 Jars board hits its 120-jar capacity.',
        scope: 'global',
        tier: 'wasting',
        world: 'W5',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            const jar = hole?.jar;
            if (!jar?.unlocked || jar.boardCapacity <= 0 || jar.boardCount < jar.boardCapacity) return [];

            return [{
                id: 'global.hole.jars-full',
                ruleId: 'global.hole.jars-full',
                type: AlertType.HoleJarsFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W5',
                title: `Hole Jars board full (${jar.boardCount} / ${jar.boardCapacity})`,
                text: 'Break jars in Cavern 11 so new jars are not wasted.',
                count: jar.boardCount,
                icon: sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.jars-full',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.hole.harp-ready',
        name: 'Hole Harp at full power',
        description: 'Warn when the Cavern 6 Harp reaches 100%+ power and is ready to strum.',
        scope: 'global',
        tier: 'wasting',
        world: 'W5',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            const harp = hole?.harp;
            if (!harp?.unlocked || !Number.isFinite(harp.power) || harp.power < 100) return [];

            const powerPercent = Math.floor(harp.power);
            return [{
                id: 'global.hole.harp-ready',
                ruleId: 'global.hole.harp-ready',
                type: AlertType.HoleHarpReady,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W5',
                title: `Hole Harp charged (${powerPercent}% power)`,
                text: 'Strum the Harp in Cavern 6 to collect notes and reset charge.',
                count: powerPercent,
                icon: sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.harp-ready',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.hole.studies-ready',
        name: 'Hole Studies ready to level',
        description: 'Show unlocked Hole Studies that reached their progress requirement.',
        scope: 'global',
        tier: 'ready',
        world: 'W5',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            if (!hole?.studies?.length) return [];
            const bolaia = hole.villagers?.[VillagerIndex.Bolaia];
            if (!bolaia?.rescued) return [];

            const readyStudies = hole.studies.filter(study => study.claimReady);
            if (readyStudies.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = readyStudies.map(study => ({
                label: study.data?.name ?? `Study ${study.index + 1}`,
                detail: `Lv ${study.level} -> ${study.level + 1}`,
            }));

            return [{
                id: 'global.hole.studies-ready',
                ruleId: 'global.hole.studies-ready',
                type: AlertType.HoleStudiesReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W5',
                title: `${readyStudies.length} Hole ${readyStudies.length === 1 ? 'Study' : 'Studies'} ready to level`,
                text: 'Claim completed Cavern Studies at Bolaia.',
                count: readyStudies.length,
                breakdown,
                icon: sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.studies-ready',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.hole.villagers-ready',
        name: 'Hole Villagers ready to level',
        description: 'Show rescued Hole Villagers with full EXP ready to level up.',
        scope: 'global',
        tier: 'ready',
        world: 'W5',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            if (!hole?.villagers?.length) return [];

            const readyVillagers = hole.villagers.filter(villager => villager.claimReady);
            if (readyVillagers.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = readyVillagers.map(villager => ({
                label: villager.name,
                detail: `Lv ${villager.level} -> ${villager.level + 1}`,
            }));

            return [{
                id: 'global.hole.villagers-ready',
                ruleId: 'global.hole.villagers-ready',
                type: AlertType.HoleVillagersReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W5',
                title: `${readyVillagers.length} Hole Villager${readyVillagers.length === 1 ? '' : 's'} ready to level`,
                text: 'Talk to Villagers in the Hole to claim their level-up.',
                count: readyVillagers.length,
                breakdown,
                icon: sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.villagers-ready',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.hole.monuments-ready',
        name: 'Hole Monuments ready',
        description: 'Show unlocked Hole Monuments (Bravery, Justice, Wisdom) with an attempt ready; elevated to Wasting past linear multi cap.',
        scope: 'global',
        tier: 'ready',
        world: 'W5',
        defaultSeverity: 'info',
        group: 'daily-reset',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            const monuments = hole?.monuments?.monuments;
            if (!monuments) return [];

            const readyMonuments = Object.values(monuments).filter(monument => monument.cavernUnlocked && monument.ready);
            if (readyMonuments.length === 0) return [];

            const pastCapMonuments = readyMonuments.filter(
                monument => monument.rewardLinearLimitSeconds > 0
                    && monument.storedAttemptSeconds >= monument.rewardLinearLimitSeconds,
            );
            const normalMonuments = readyMonuments.filter(
                monument => !(monument.rewardLinearLimitSeconds > 0
                    && monument.storedAttemptSeconds >= monument.rewardLinearLimitSeconds),
            );

            const alerts: AlertInstance[] = [];

            if (pastCapMonuments.length > 0) {
                alerts.push({
                    id: 'global.hole.monuments-ready:wasting',
                    ruleId: 'global.hole.monuments-ready',
                    type: AlertType.HoleMonumentsReady,
                    scope: 'global',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'daily-reset',
                    world: 'W5',
                    title: `${pastCapMonuments.length} Hole Monument${pastCapMonuments.length === 1 ? '' : 's'} past linear multi cap`,
                    text: 'Run capped Monument stories before diminishing returns reduce reward scaling.',
                    count: pastCapMonuments.length,
                    breakdown: pastCapMonuments.map(monument => ({
                        label: monument.name,
                        detail: 'Past linear multi cap',
                    })),
                    icon: typeof pastCapMonuments[0].getImageData === 'function'
                        ? sizedIcon(pastCapMonuments[0].getImageData())
                        : sizedIcon(Item.getImageData('Opal')),
                    dedupeKey: 'global.hole.monuments-ready:wasting',
                    targetRoute: '/world-5/hole',
                });
            }

            if (normalMonuments.length > 0) {
                alerts.push({
                    id: 'global.hole.monuments-ready',
                    ruleId: 'global.hole.monuments-ready',
                    type: AlertType.HoleMonumentsReady,
                    scope: 'global',
                    tier: 'ready',
                    severity: 'info',
                    group: 'daily-reset',
                    world: 'W5',
                    title: `${normalMonuments.length} Hole Monument${normalMonuments.length === 1 ? '' : 's'} ready`,
                    text: 'Run ready Monument stories in the Hole.',
                    count: normalMonuments.length,
                    breakdown: normalMonuments.map(monument => ({
                        label: monument.name,
                        detail: 'Attempt ready',
                    })),
                    icon: typeof normalMonuments[0].getImageData === 'function'
                        ? sizedIcon(normalMonuments[0].getImageData())
                        : sizedIcon(Item.getImageData('Opal')),
                    dedupeKey: 'global.hole.monuments-ready',
                    targetRoute: '/world-5/hole',
                });
            }

            return alerts;
        },
    },
    {
        id: 'global.hole.bell-ready',
        name: 'Hole Bell action ready',
        description: 'Show non-destructive Hole Bell actions (Ring, Ping, Clean) ready to trigger.',
        scope: 'global',
        tier: 'ready',
        world: 'W5',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            const bell = hole?.bell;
            if (!bell?.unlocked || typeof bell.getMethodTiming !== 'function') return [];

            const readyMethods: AlertBreakdownItem[] = [];
            for (const index of BELL_NON_DESTRUCTIVE_MODES) {
                const timing = bell.getMethodTiming(index);
                if (timing?.status === 'ready') {
                    readyMethods.push({
                        label: bell.modeNames?.[index] ?? `Method ${index + 1}`,
                        detail: 'Ready',
                    });
                }
            }
            if (readyMethods.length === 0) return [];

            return [{
                id: 'global.hole.bell-ready',
                ruleId: 'global.hole.bell-ready',
                type: AlertType.HoleBellReady,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W5',
                title: `${readyMethods.length} Hole Bell action${readyMethods.length === 1 ? '' : 's'} ready`,
                text: 'Trigger ready Bell methods in Cavern 5.',
                count: readyMethods.length,
                breakdown: readyMethods,
                icon: sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.bell-ready',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.hole.majik-points',
        name: 'Unspent Hole Majik points',
        description: 'Show unspent Conjurer Majik points when an upgrade can be purchased.',
        scope: 'global',
        tier: 'ready',
        world: 'W5',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-5/hole',
        isRelevant: (ctx) => ctx.progression.hasHole,
        evaluate: (ctx) => {
            const hole = ctx.accountData.get('hole') as Hole | undefined;
            const majiks = hole?.majiks;
            if (!majiks || majiks.remainingPoints <= 0) return [];
            if (!majiks.upgrades?.some(upgrade => upgrade.canPurchase)) return [];

            return [{
                id: 'global.hole.majik-points',
                ruleId: 'global.hole.majik-points',
                type: AlertType.HoleMajikPoints,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W5',
                title: `${majiks.remainingPoints} unspent Hole Majik point${majiks.remainingPoints === 1 ? '' : 's'}`,
                text: 'Spend Majik points with Cosmo in the Hole.',
                count: majiks.remainingPoints,
                icon: sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.majik-points',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.gaming.garden-full',
        name: 'Gaming garden sprouts full',
        description: 'Warn when all unlocked Gaming garden sprout slots are occupied and new sprouts cannot spawn.',
        scope: 'global',
        tier: 'wasting',
        world: 'W5',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-5/gaming',
        isRelevant: (ctx) => ctx.progression.hasGaming,
        evaluate: (ctx) => {
            const gaming = ctx.accountData.get('gaming') as Gaming | undefined;
            const garden = gaming?.garden;
            if (!garden || garden.capacity <= 0 || !garden.slots?.length) return [];

            const occupied = garden.slots.filter(
                slot => slot.active && slot.index < garden.capacity && slot.plant !== null,
            ).length;
            if (occupied < garden.capacity) return [];

            return [{
                id: 'global.gaming.garden-full',
                ruleId: 'global.gaming.garden-full',
                type: AlertType.GamingGardenFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W5',
                title: `Gaming garden full (${occupied} / ${garden.capacity} sprouts)`,
                text: 'Harvest plants to free space for new sprouts.',
                count: occupied,
                icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Gaming)),
                dedupeKey: 'global.gaming.garden-full',
                targetRoute: '/world-5/gaming',
            }];
        },
    },
    {
        id: 'global.gaming.logbook-ready',
        name: 'Gaming Logbook ready',
        description: 'Show when the Gaming Logbook minigame cooldown is finished.',
        scope: 'global',
        tier: 'ready',
        world: 'W5',
        defaultSeverity: 'info',
        group: 'daily-reset',
        targetRoute: '/world-5/gaming',
        isRelevant: (ctx) => ctx.progression.hasGaming,
        evaluate: (ctx) => {
            const gaming = ctx.accountData.get('gaming') as Gaming | undefined;
            if (!gaming || typeof gaming.getImport !== 'function') return [];

            const bogLog = gaming.getImport(5) as BogLogImport | undefined;
            if (!bogLog?.purchased || bogLog.nextGameSeconds > 0) return [];

            return [{
                id: 'global.gaming.logbook-ready',
                ruleId: 'global.gaming.logbook-ready',
                type: AlertType.GamingLogbookReady,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'daily-reset',
                world: 'W5',
                title: 'Gaming Logbook minigame ready',
                text: 'Play the Logbook minigame for a Gaming bits multiplier.',
                icon: typeof bogLog.getImageData === 'function'
                    ? sizedIcon(bogLog.getImageData())
                    : sizedIcon(Skilling.getSkillImageData(SkillsIndex.Gaming)),
                dedupeKey: 'global.gaming.logbook-ready',
                targetRoute: '/world-5/gaming',
            }];
        },
    },

    // --- World 6: Emperor, Farming, Sneaking, Summoning, Royal Armory ---
    {
        id: 'global.emperor.attempts-capped',
        name: 'Emperor attempts near or at cap',
        description: 'Warn when Emperor showdown attempts are capped or will overflow on the next daily reset.',
        scope: 'global',
        tier: 'wasting',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-6/emperor',
        isRelevant: (ctx) => ctx.progression.hasEmperor,
        evaluate: (ctx) => {
            const emperor = ctx.accountData.get('emperor') as Emperor | undefined;
            if (!emperor || typeof emperor.getAttemptsLeft !== 'function') return [];

            const left = emperor.getAttemptsLeft();
            const max = emperor.getDisplayedMaxAttempts();
            const dailyTries = emperor.dailyEmperorTries > 0
                ? emperor.dailyEmperorTries
                : (typeof emperor.calculateDailyTries === 'function' ? emperor.calculateDailyTries() : 0);
            if (max <= 0) return [];

            const isCappedNow = left >= max;
            // Daily reset only adds attempts when `left + dailyTries < max` (idleon1.25.txt L323063).
            const willOverflowNextReset = dailyTries > 0 && left + dailyTries >= max;
            if (!isCappedNow && !willOverflowNextReset) return [];

            const spendNeeded = Math.max(1, left + dailyTries - max + 1);
            const emperorEnemy = EnemyInfo.find(enemy => enemy.id === 'Boss6A');
            return [{
                id: 'global.emperor.attempts-capped',
                ruleId: 'global.emperor.attempts-capped',
                type: AlertType.EmperorAttemptsCapped,
                scope: 'global',
                tier: 'wasting',
                severity: isCappedNow ? 'critical' : 'warning',
                group: 'capacity',
                world: 'W6',
                title: isCappedNow
                    ? `Emperor attempts capped (${left} / ${max})`
                    : `Emperor attempts will overflow next reset (${left} / ${max})`,
                text: isCappedNow
                    ? 'Fight the Emperor before daily attempts overflow.'
                    : `+${dailyTries}/day incoming — spend at least ${spendNeeded} before daily reset.`,
                count: left,
                icon: emperorEnemy ? sizedIcon(emperorEnemy.getImageData()) : undefined,
                dedupeKey: 'global.emperor.attempts-capped',
                targetRoute: '/world-6/emperor',
            }];
        },
    },
    {
        id: 'global.farming.empty-plots',
        name: 'Empty Farming plots',
        description: 'Warn when unlocked Farming plots have no seed planted.',
        scope: 'global',
        tier: 'wasting',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-6/farming',
        isRelevant: (ctx) => ctx.progression.hasFarming,
        evaluate: (ctx) => {
            const farming = ctx.accountData.get('farming') as Farming | undefined;
            if (!farming?.farmPlots?.length) return [];

            const emptyCount = farming.farmPlots.filter(plot => !plot.seed || plot.seed.index === -1).length;
            if (emptyCount <= 0) return [];

            return [{
                id: 'global.farming.empty-plots',
                ruleId: 'global.farming.empty-plots',
                type: AlertType.FarmingEmptyPlots,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W6',
                title: `${emptyCount} empty Farming plot${emptyCount === 1 ? '' : 's'}`,
                text: 'Plant seeds in empty plots so growth time is not wasted.',
                count: emptyCount,
                icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Farming)),
                dedupeKey: 'global.farming.empty-plots',
                targetRoute: '/world-6/farming',
            }];
        },
    },
    {
        id: 'global.farming.land-rank-points',
        name: 'Unspent Land Rank points',
        description: 'Show unspent Farming Land Rank points.',
        scope: 'global',
        tier: 'ready',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-6/farming',
        isRelevant: (ctx) => ctx.progression.hasFarming,
        evaluate: (ctx) => {
            const farming = ctx.accountData.get('farming') as Farming | undefined;
            if (!farming?.canLevelLandRank) return [];

            const unspent = Math.max(0, (farming.landRankPointsTotal ?? 0) - (farming.landRankPointsSpent ?? 0));
            if (unspent <= 0) return [];

            return [{
                id: 'global.farming.land-rank-points',
                ruleId: 'global.farming.land-rank-points',
                type: AlertType.FarmingLandRankPoints,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W6',
                title: `${unspent} unspent Land Rank point${unspent === 1 ? '' : 's'}`,
                text: 'Allocate Land Rank upgrades in World 6 Farming.',
                count: unspent,
                icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Farming)),
                dedupeKey: 'global.farming.land-rank-points',
                targetRoute: '/world-6/farming',
            }];
        },
    },
    {
        id: 'global.sneaking.beanstalk-ready',
        name: 'Beanstalk golden food ready',
        description: 'Show golden foods in Storage that meet the 10k or 100k stack requirement for the W6 Beanstalk.',
        scope: 'global',
        tier: 'ready',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-6/sneaking',
        isRelevant: (ctx) => ctx.progression.hasSneaking,
        evaluate: (ctx) => {
            const sneaking = ctx.accountData.get('sneaking') as Sneaking | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            const beanstalk = sneaking?.beanstalking;
            if (!beanstalk?.unlocked || !beanstalk.bonuses?.length || !storage) return [];

            const readyBonuses = beanstalk.bonuses
                .map(bonus => {
                    const owned = storage.amountInStorage(bonus.item.internalName);
                    if (bonus.level === 0 && owned >= BEANSTALK_BASE_COST) {
                        return { bonus, owned, target: BEANSTALK_BASE_COST, tierLabel: '10k deposit' };
                    }
                    if (bonus.level === 1 && beanstalk.supersizedUnlocked && owned >= BEANSTALK_SUPERSIZED_COST) {
                        return { bonus, owned, target: BEANSTALK_SUPERSIZED_COST, tierLabel: '100k supersize' };
                    }
                    return null;
                })
                .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

            if (readyBonuses.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = readyBonuses.map(({ bonus, owned, tierLabel }) => ({
                label: bonus.item.displayName,
                detail: `${notateNumber(owned, 'Small')} owned (${tierLabel})`,
                icon: typeof bonus.item.getImageData === 'function' ? sizedIcon(bonus.item.getImageData(), 24) : undefined,
            }));

            return [{
                id: 'global.sneaking.beanstalk-ready',
                ruleId: 'global.sneaking.beanstalk-ready',
                type: AlertType.SneakingBeanstalkReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W6',
                title: `${readyBonuses.length} golden food${readyBonuses.length === 1 ? '' : 's'} ready for Beanstalk`,
                text: 'Drop qualifying golden food stacks at the World 6 Beanstalk.',
                count: readyBonuses.length,
                breakdown,
                icon: typeof readyBonuses[0].bonus.item.getImageData === 'function'
                    ? sizedIcon(readyBonuses[0].bonus.item.getImageData())
                    : sizedIcon(Skilling.getSkillImageData(SkillsIndex.Sneaking)),
                dedupeKey: 'global.sneaking.beanstalk-ready',
                targetRoute: '/world-6/sneaking',
            }];
        },
    },
    {
        id: 'global.summoning.unplaced-doublers',
        name: 'Unplaced Summoning doublers',
        description: 'Show unplaced Summoning doublers available to assign.',
        scope: 'global',
        tier: 'ready',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-6/summoning',
        isRelevant: (ctx) => ctx.progression.hasSummoning,
        evaluate: (ctx) => {
            const summoning = ctx.accountData.get('summoning') as Summoning | undefined;
            const available = summoning?.summoningDoublersAvailable ?? 0;
            if (available <= 0) return [];

            return [{
                id: 'global.summoning.unplaced-doublers',
                ruleId: 'global.summoning.unplaced-doublers',
                type: AlertType.SummoningDoublers,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W6',
                title: `${available} unplaced Summoning doubler${available === 1 ? '' : 's'}`,
                text: 'Assign doublers to boost Summoning upgrades.',
                count: available,
                icon: sizedIcon(Summoning.getDoublerImageData()),
                dedupeKey: 'global.summoning.unplaced-doublers',
                targetRoute: '/world-6/summoning',
            }];
        },
    },
    {
        id: 'global.royal-armory.ready',
        name: 'Royal Armory outpost link depleted',
        description: 'Warn when a built Royal Armory outpost is linked to a depleted resource node.',
        scope: 'global',
        tier: 'wasting',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/master-classes/royal-armory',
        isRelevant: (ctx) => ctx.progression.hasRoyalArmory,
        evaluate: (ctx) => {
            const armory = ctx.accountData.get('royalArmory') as RoyalArmory | undefined;
            if (!armory?.mapStates?.size) return [];

            const exhaustedOutposts = Array.from(armory.mapStates.values()).filter(
                mapState => typeof mapState.isOutpost === 'function'
                    && mapState.isOutpost()
                    && mapState.linkDetails.some(detail => detail.exhausted && detail.alternatives.length > 0),
            );
            if (exhaustedOutposts.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = exhaustedOutposts.slice(0, 8).map(outpost => {
                const mapName = MapInfo[outpost.mapId]?.data?.map?.name ?? `Map ${outpost.mapId}`;
                const exhaustedCount = outpost.isOutpost()
                    ? outpost.linkDetails.filter(detail => detail.exhausted && detail.alternatives.length > 0).length
                    : 1;
                return {
                    label: mapName,
                    detail: exhaustedCount > 1 ? `${exhaustedCount} depleted links` : 'Depleted node link',
                };
            });
            if (exhaustedOutposts.length > 8) {
                breakdown.push({ label: `+${exhaustedOutposts.length - 8} more outposts` });
            }

            return [{
                id: 'global.royal-armory.ready',
                ruleId: 'global.royal-armory.ready',
                type: AlertType.RoyalArmoryReady,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W6',
                title: `${exhaustedOutposts.length} Royal Armory outpost${exhaustedOutposts.length === 1 ? '' : 's'} linked to depleted node`,
                text: 'Reassign outpost links to active resource nodes.',
                count: exhaustedOutposts.length,
                breakdown,
                dedupeKey: 'global.royal-armory.ready',
                targetRoute: '/master-classes/royal-armory',
            }];
        },
    },

    // --- World 7: Spelunking, Research, Legend Talents, Gallery, Zenith, Sushi, Minehead, Menagerie, Clamworks, Button, Glimbo ---
    {
        id: 'global.spelunking.stamina-full',
        name: 'Spelunking stamina full',
        description: 'Warn when character Spelunking stamina hits cap (automatically suppressed once Overstim is unlocked).',
        scope: 'global',
        tier: 'wasting',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-7/spelunking',
        isRelevant: (ctx) => ctx.progression.hasSpelunking && !ctx.progression.hasOverstim,
        threshold: {
            key: 'percentFull',
            label: 'Stamina threshold',
            unit: '%',
            defaultValue: 100,
            min: 50,
            max: 100,
        },
        evaluate: (ctx) => {
            const spelunking = ctx.accountData.get('spelunking') as Spelunking | undefined;
            if (!spelunking?.stamina?.length) return [];

            const players = (ctx.accountData.get('players') as Player[] | undefined) ?? [];
            const percentThreshold = ctx.getThreshold('global.spelunking.stamina-full', 100);
            const fullEntries = spelunking.stamina
                .map((entry, index) => ({ entry, index, playerId: players[index]?.playerID ?? index }))
                .filter(({ entry, playerId }) => (
                    !ctx.isPlayerExcluded(playerId)
                    && entry.maximum > 0
                    && (entry.current / entry.maximum) * 100 >= percentThreshold
                ));
            if (fullEntries.length === 0) return [];

            const allAtCap = fullEntries.every(({ entry }) => entry.current >= entry.maximum);
            const breakdown: AlertBreakdownItem[] = fullEntries.map(({ entry, index }) => ({
                label: players[index]?.playerName ?? `Character ${index + 1}`,
                detail: `${Math.floor(entry.current)} / ${Math.floor(entry.maximum)}`,
            }));

            return [{
                id: 'global.spelunking.stamina-full',
                ruleId: 'global.spelunking.stamina-full',
                type: AlertType.SpelunkingStaminaFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W7',
                title: allAtCap
                    ? `${fullEntries.length} character${fullEntries.length === 1 ? '' : 's'} at full Spelunking stamina`
                    : `${fullEntries.length} character${fullEntries.length === 1 ? '' : 's'} at >=${percentThreshold}% Spelunking stamina`,
                text: 'Run a Spelunking delve to avoid wasting stamina recharge.',
                count: fullEntries.length,
                breakdown,
                icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Spelunking)),
                dedupeKey: 'global.spelunking.stamina-full',
                targetRoute: '/world-7/spelunking',
            }];
        },
    },
    {
        id: 'global.sushi.fuel-full',
        name: 'Sushi Station fuel full',
        description: 'Warn when Sushi Station fuel hits capacity before Overtuned Fuel is unlocked.',
        scope: 'global',
        tier: 'wasting',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-7/sushi',
        isRelevant: (ctx) => ctx.progression.hasSushi,
        evaluate: (ctx) => {
            const sushi = ctx.accountData.get('sushi') as SushiStation | undefined;
            if (!sushi || typeof sushi.getFuelCapacity !== 'function') return [];

            const overtunedActive = (sushi.upgrades?.find(upgrade => upgrade.index === 28)?.level ?? 0) > 0
                || (Number.isFinite(sushi.fuelOverflow) && sushi.fuelOverflow > 0);
            if (overtunedActive) return [];

            const capacity = sushi.getFuelCapacity();
            if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(sushi.fuel) || sushi.fuel < capacity) return [];

            return [{
                id: 'global.sushi.fuel-full',
                ruleId: 'global.sushi.fuel-full',
                type: AlertType.SushiFuelFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W7',
                title: `Sushi fuel full (${notateNumber(sushi.fuel, 'Small')} / ${notateNumber(capacity, 'Small')})`,
                text: 'Cook sushi to spend fuel before generation caps out.',
                icon: sizedIcon({ location: 'Sushi0', width: 47, height: 47 }),
                dedupeKey: 'global.sushi.fuel-full',
                targetRoute: '/world-7/sushi',
            }];
        },
    },
    {
        id: 'global.research.grid-points',
        name: 'Unspent Research Grid points',
        description: 'Show unspent Research Grid points when reachable upgrades remain unmaxed.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-7/research',
        isRelevant: (ctx) => ctx.progression.hasResearch,
        evaluate: (ctx) => {
            const research = ctx.accountData.get('research') as ResearchGrid | undefined;
            const available = research?.points?.available ?? 0;
            if (!research || available <= 0) return [];
            if (!research.upgrades?.some(upgrade => upgrade.reachable && !upgrade.atCap)) return [];

            return [{
                id: 'global.research.grid-points',
                ruleId: 'global.research.grid-points',
                type: AlertType.ResearchGridPoints,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W7',
                title: `${available} unspent Research Grid point${available === 1 ? '' : 's'}`,
                text: 'Spend points on reachable Research Grid squares.',
                count: available,
                icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Research)),
                dedupeKey: 'global.research.grid-points',
                targetRoute: '/world-7/research',
            }];
        },
    },
    {
        id: 'global.research.unplaced-lenses',
        name: 'Unplaced Research Lenses',
        description: 'Show owned Research Lenses that are not currently placed on observations.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-7/research',
        isRelevant: (ctx) => ctx.progression.hasResearch,
        evaluate: (ctx) => {
            const research = ctx.accountData.get('research') as ResearchGrid | undefined;
            const unplaced = research?.lensOwnership?.unplacedLensCount ?? 0;
            if (unplaced <= 0) return [];

            return [{
                id: 'global.research.unplaced-lenses',
                ruleId: 'global.research.unplaced-lenses',
                type: AlertType.ResearchLenses,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W7',
                title: `${unplaced} unplaced Research Lens${unplaced === 1 ? '' : 'es'}`,
                text: 'Place lenses on discovered observations for Research EXP and Insight.',
                count: unplaced,
                icon: { location: 'ResMagni0', width: 36, height: 36 },
                dedupeKey: 'global.research.unplaced-lenses',
                targetRoute: '/world-7/research',
            }];
        },
    },
    {
        id: 'global.legend-talents.unspent-points',
        name: 'Unspent Legend Talent points',
        description: 'Show unspent Legend Talent points when available talents can still be leveled.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-7/legendTalents',
        isRelevant: (ctx) => ctx.progression.hasLegendTalents,
        evaluate: (ctx) => {
            const legendTalents = ctx.accountData.get('legendTalents') as LegendTalents | undefined;
            const available = legendTalents?.pointsAvaible ?? 0;
            if (!legendTalents || available <= 0) return [];
            const hasUpgradeable = legendTalents.talents?.some(
                talent => talent.isAvailable() && talent.level < talent.getMaxLevel(),
            );
            if (!hasUpgradeable) return [];

            return [{
                id: 'global.legend-talents.unspent-points',
                ruleId: 'global.legend-talents.unspent-points',
                type: AlertType.LegendTalentPoints,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W7',
                title: `${available} unspent Legend Talent point${available === 1 ? '' : 's'}`,
                text: 'Spend Legend Talent points in World 7.',
                count: available,
                icon: { location: 'ClassIcons1', width: 36, height: 36 },
                dedupeKey: 'global.legend-talents.unspent-points',
                targetRoute: '/world-7/legendTalents',
            }];
        },
    },
    {
        id: 'global.gallery.pending-deposits',
        name: 'Gallery deposits waiting',
        description: 'Show owned trophies and nametags ready to deposit in the World 7 Gallery.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-7/gallery',
        isRelevant: (ctx) => ctx.progression.hasW7,
        evaluate: (ctx) => {
            const gallery = ctx.accountData.get('gallery') as Gallery | undefined;
            const players = (ctx.accountData.get('players') as Player[] | undefined) ?? [];
            if (!gallery) return [];
            if (players.length > 0 && typeof gallery.isUnlocked === 'function' && !players.some(player => gallery.isUnlocked(player))) {
                return [];
            }

            const pendingTrophies = (gallery.trophies ?? []).filter(trophy => trophy.hasPendingDeposit);
            const pendingNametags = (gallery.nametags ?? []).filter(nametag => nametag.hasPendingDeposit);
            const total = pendingTrophies.length + pendingNametags.length;
            if (total <= 0) return [];

            const breakdown: AlertBreakdownItem[] = [
                ...pendingTrophies.slice(0, 5).map(trophy => ({
                    label: trophy.name,
                    detail: 'Trophy',
                })),
                ...pendingNametags.slice(0, 5).map(nametag => ({
                    label: nametag.name,
                    detail: 'Nametag',
                })),
            ];
            if (total > breakdown.length) {
                breakdown.push({ label: `+${total - breakdown.length} more items` });
            }

            return [{
                id: 'global.gallery.pending-deposits',
                ruleId: 'global.gallery.pending-deposits',
                type: AlertType.GalleryPendingDeposits,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W7',
                title: `${total} Gallery deposit${total === 1 ? '' : 's'} waiting`,
                text: 'Deposit pending trophies and nametags in the World 7 Gallery.',
                count: total,
                breakdown,
                dedupeKey: 'global.gallery.pending-deposits',
                targetRoute: '/world-7/gallery',
            }];
        },
    },
    {
        id: 'global.statues.zenith-ready',
        name: 'Statues ready for Zenith',
        description: 'Show Onyx statues with at least 1,000,000 copies in storage after applying Zenith Tools.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'progression',
        isRelevant: (ctx) => ctx.progression.hasZenithStatues,
        evaluate: (ctx) => {
            const statues = ctx.accountData.get('statues') as PlayerStatues[] | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            const accountStatues = statues?.[0]?.statues;
            if (!accountStatues?.length || !storage) return [];

            const ready = accountStatues.filter(
                statue => statue.type === StatusType.Onyx && storage.amountInStorage(statue.internalName) >= ZENITH_STATUE_COST,
            );
            if (ready.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = ready.map(statue => ({
                label: statue.displayName,
                detail: `${notateNumber(storage.amountInStorage(statue.internalName), 'Small')} owned`,
                icon: typeof statue.getImageData === 'function' ? sizedIcon(statue.getImageData(), 24) : undefined,
            }));

            return [{
                id: 'global.statues.zenith-ready',
                ruleId: 'global.statues.zenith-ready',
                type: AlertType.ZenithStatueReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W7',
                title: `${ready.length} statue${ready.length === 1 ? '' : 's'} ready for Zenith`,
                text: 'Drop an exact stack of 1,000,000 Onyx statues at the Statue Man to upgrade to Zenith.',
                count: ready.length,
                breakdown,
                icon: typeof ready[0].getImageData === 'function' ? sizedIcon(ready[0].getImageData()) : undefined,
                dedupeKey: 'global.statues.zenith-ready',
            }];
        },
    },
    {
        id: 'global.zenith.undeposited-clusters',
        name: 'Undeposited Zenith Clusters',
        description: 'Show Zenith Clusters sitting in Chest or character inventories.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'info',
        group: 'economy',
        targetRoute: '/world-7/zenith-market',
        isRelevant: (ctx) => ctx.progression.hasZenithMarket,
        evaluate: (ctx) => {
            const zenithMarket = ctx.accountData.get('zenithMarket') as ZenithMarket | undefined;
            const clusters = zenithMarket?.nonDepositedClusters ?? [];
            if (clusters.length === 0) return [];

            const total = clusters.reduce((sum, entry) => sum + entry.quantity, 0);
            if (total <= 0) return [];

            const breakdown: AlertBreakdownItem[] = clusters.map(entry => ({
                label: entry.source,
                detail: notateNumber(entry.quantity, 'Small'),
            }));

            return [{
                id: 'global.zenith.undeposited-clusters',
                ruleId: 'global.zenith.undeposited-clusters',
                type: AlertType.ZenithClustersUndeposited,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'economy',
                world: 'W7',
                title: `${notateNumber(total, 'Small')} Zenith Cluster${total === 1 ? '' : 's'} waiting to deposit`,
                text: 'Deposit Zenith Clusters to unlock Zenith Market bonuses.',
                count: total,
                breakdown,
                icon: sizedIcon(Item.getImageData('Quest110')),
                dedupeKey: 'global.zenith.undeposited-clusters',
                targetRoute: '/world-7/zenith-market',
            }];
        },
    },
    {
        id: 'global.sushi.knowledge-ready',
        name: 'Sushi Knowledge ready to level',
        description: 'Show unlocked Sushi types that have enough Knowledge EXP to level up.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-7/sushi',
        isRelevant: (ctx) => ctx.progression.hasSushi,
        evaluate: (ctx) => {
            const sushi = ctx.accountData.get('sushi') as SushiStation | undefined;
            if (!sushi?.sushi?.length) return [];

            const readyItems = sushi.sushi.filter(
                entry => entry.unlocked
                    && typeof entry.getKnowledgeExperience === 'function'
                    && typeof entry.getKnowledgeExperienceRequired === 'function'
                    && entry.getKnowledgeExperience() >= entry.getKnowledgeExperienceRequired(),
            );
            if (readyItems.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = readyItems.slice(0, 8).map(entry => ({
                label: entry.data?.name ?? `Sushi #${entry.index + 1}`,
                detail: `Knowledge Lv ${entry.getKnowledgeLevel()} -> ${entry.getKnowledgeLevel() + 1}`,
                icon: typeof entry.getImageData === 'function' ? sizedIcon(entry.getImageData(), 24) : undefined,
            }));
            if (readyItems.length > 8) {
                breakdown.push({ label: `+${readyItems.length - 8} more sushi` });
            }

            return [{
                id: 'global.sushi.knowledge-ready',
                ruleId: 'global.sushi.knowledge-ready',
                type: AlertType.SushiKnowledgeReady,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W7',
                title: `${readyItems.length} Sushi Knowledge level-up${readyItems.length === 1 ? '' : 's'} ready`,
                text: 'Open the Sushi Station Bonus tab to apply pending Knowledge level-ups.',
                count: readyItems.length,
                breakdown,
                icon: typeof readyItems[0].getImageData === 'function'
                    ? sizedIcon(readyItems[0].getImageData())
                    : sizedIcon({ location: 'Sushi0', width: 47, height: 47 }),
                dedupeKey: 'global.sushi.knowledge-ready',
                targetRoute: '/world-7/sushi',
            }];
        },
    },
    {
        id: 'global.sushi.unplaced-doublers',
        name: 'Unplaced Sushi doublers',
        description: 'Show unplaced Sushi Station doublers available to assign.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-7/sushi',
        isRelevant: (ctx) => ctx.progression.hasSushi,
        evaluate: (ctx) => {
            const sushi = ctx.accountData.get('sushi') as SushiStation | undefined;
            const remaining = sushi?.sushiDoublersRemaining ?? 0;
            if (remaining <= 0) return [];

            return [{
                id: 'global.sushi.unplaced-doublers',
                ruleId: 'global.sushi.unplaced-doublers',
                type: AlertType.SushiDoublers,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W7',
                title: `${remaining} unplaced Sushi doubler${remaining === 1 ? '' : 's'}`,
                text: 'Assign remaining doublers in Sushi Station.',
                count: remaining,
                icon: sizedIcon({ location: 'Sushi0', width: 47, height: 47 }),
                dedupeKey: 'global.sushi.unplaced-doublers',
                targetRoute: '/world-7/sushi',
            }];
        },
    },
    {
        id: 'global.minehead.unplaced-doublers',
        name: 'Unplaced Minehead doublers',
        description: 'Show unplaced Minehead doublers available to assign.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-7/minehead',
        isRelevant: (ctx) => ctx.progression.hasMinehead,
        evaluate: (ctx) => {
            const minehead = ctx.accountData.get('minehead') as Minehead | undefined;
            const remaining = minehead?.mineheadDoublersRemaining ?? 0;
            if (remaining <= 0) return [];

            return [{
                id: 'global.minehead.unplaced-doublers',
                ruleId: 'global.minehead.unplaced-doublers',
                type: AlertType.MineheadDoublers,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W7',
                title: `${remaining} unplaced Minehead doubler${remaining === 1 ? '' : 's'}`,
                text: 'Assign remaining doublers in Minehead.',
                count: remaining,
                icon: sizedIcon({ location: 'MineH0', width: 40, height: 40 }),
                dedupeKey: 'global.minehead.unplaced-doublers',
                targetRoute: '/world-7/minehead',
            }];
        },
    },
    {
        id: 'global.menagerie.missions-ready',
        name: 'Menagerie missions ready to claim',
        description: 'Show completed Menagerie missions waiting to be claimed.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-7/menagerie',
        isRelevant: (ctx) => ctx.progression.hasMenagerie,
        evaluate: (ctx) => {
            const menagerie = ctx.accountData.get('menagerie') as Menagerie | undefined;
            if (!menagerie?.missions?.length) return [];

            const readyMissions = menagerie.missions.filter(mission => mission.ready);
            if (readyMissions.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = readyMissions.map(mission => {
                const formattedRequirement = notateNumber(mission.currentRequirement, 'Small');
                const label = mission.data?.description
                    ? mission.data.description.replace(/\{/g, formattedRequirement)
                    : `Mission #${mission.index + 1}`;
                return {
                    label,
                    detail: `${notateNumber(mission.progress, 'Small')} / ${formattedRequirement}`,
                    icon: typeof mission.getImageData === 'function' ? sizedIcon(mission.getImageData(), 24) : undefined,
                };
            });

            return [{
                id: 'global.menagerie.missions-ready',
                ruleId: 'global.menagerie.missions-ready',
                type: AlertType.MenagerieMissionsReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W7',
                title: `${readyMissions.length} Menagerie mission${readyMissions.length === 1 ? '' : 's'} ready to claim`,
                text: 'Claim completed missions in the World 7 Menagerie.',
                count: readyMissions.length,
                breakdown,
                icon: typeof readyMissions[0].getImageData === 'function' ? sizedIcon(readyMissions[0].getImageData()) : undefined,
                dedupeKey: 'global.menagerie.missions-ready',
                targetRoute: '/world-7/menagerie',
            }];
        },
    },
    {
        id: 'global.menagerie.unplaced-resources',
        name: 'Unplaced Menagerie resources',
        description: 'Show unspent Menagerie items (Black Stars, Organic Labels, Jelly Operator doublers, and Omnijade).',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-7/menagerie',
        isRelevant: (ctx) => ctx.progression.hasMenagerie,
        evaluate: (ctx) => {
            const menagerie = ctx.accountData.get('menagerie') as Menagerie | undefined;
            if (!menagerie || typeof menagerie.getResourceBalances !== 'function') return [];

            const balances = menagerie.getResourceBalances();
            const jellyOperator = ctx.accountData.get('jellyOperator') as JellyOperator | undefined;
            const sneaking = ctx.accountData.get('sneaking') as Sneaking | undefined;

            const blackStars = Math.max(0, balances.blackStarsAvailable ?? 0);
            const organicLabels = Math.max(0, balances.organicLabelsAvailable ?? 0);
            const jellyDoublers = Math.max(0, jellyOperator?.jellyOperatorDoublersRemaining ?? 0);
            const omnijade = Math.max(0, sneaking?.omnijade?.getAvailableCount?.() ?? 0);

            const breakdown: AlertBreakdownItem[] = [];
            if (blackStars > 0) {
                breakdown.push({
                    label: 'Black Stars',
                    detail: `${blackStars} unplaced`,
                    icon: sizedIcon(Menagerie.getUsableResourceImageData('blackStarsOwned'), 24),
                });
            }
            if (organicLabels > 0) {
                breakdown.push({
                    label: 'Organic Labels',
                    detail: `${organicLabels} unplaced`,
                    icon: sizedIcon(Menagerie.getUsableResourceImageData('organicLabels'), 24),
                });
            }
            if (jellyDoublers > 0) {
                breakdown.push({
                    label: 'Jelly Operator doublers',
                    detail: `${jellyDoublers} unplaced`,
                    icon: sizedIcon(Menagerie.getUsableResourceImageData('jellyOperatorDoublers'), 24),
                });
            }
            if (omnijade > 0) {
                breakdown.push({
                    label: 'Omnijade',
                    detail: `${omnijade} unplaced`,
                    icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Sneaking), 24),
                });
            }

            const total = blackStars + organicLabels + jellyDoublers + omnijade;
            if (total <= 0) return [];

            return [{
                id: 'global.menagerie.unplaced-resources',
                ruleId: 'global.menagerie.unplaced-resources',
                type: AlertType.MenagerieUnplacedResources,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W7',
                title: `${total} unplaced Menagerie resource${total === 1 ? '' : 's'}`,
                text: 'Assign Menagerie rewards to boost account systems.',
                count: total,
                breakdown,
                icon: sizedIcon(menagerie.getShellImageData()),
                dedupeKey: 'global.menagerie.unplaced-resources',
                targetRoute: '/world-7/menagerie',
            }];
        },
    },
    {
        id: 'global.clamworks.ready',
        name: 'Clamworks promotion or Scurge points ready',
        description: 'Show when you have unspent Scurge points or enough pearls to attempt the next Clamworks promotion.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-7/clam-work',
        isRelevant: (ctx) => ctx.progression.hasClamworks,
        evaluate: (ctx) => {
            const clamworks = ctx.accountData.get('clamworks') as Clamworks | undefined;
            if (!clamworks) return [];

            const scurgePoints = Math.max(0, clamworks.scurgePointsRemaining ?? 0);
            const hasPendingPromo = typeof clamworks.getFirstPendingCompensationReward === 'function'
                && clamworks.getFirstPendingCompensationReward() !== undefined;
            const promoCost = typeof clamworks.getPromoTryCost === 'function' ? clamworks.getPromoTryCost() : Infinity;
            const canTryPromo = hasPendingPromo && clamworks.pearlsOwned >= promoCost;

            if (scurgePoints <= 0 && !canTryPromo) return [];

            const breakdown: AlertBreakdownItem[] = [];
            if (scurgePoints > 0) breakdown.push({ label: 'Scurge points', detail: `${scurgePoints} unspent` });
            if (canTryPromo) {
                breakdown.push({
                    label: 'Worker promotion',
                    detail: `${notateNumber(clamworks.pearlsOwned, 'Small')} / ${notateNumber(promoCost, 'Small')} pearls`,
                });
            }

            const title = scurgePoints > 0 && canTryPromo
                ? `Clamworks: ${scurgePoints} Scurge pts & promotion ready`
                : scurgePoints > 0
                    ? `${scurgePoints} unspent Clamworks Scurge point${scurgePoints === 1 ? '' : 's'}`
                    : 'Clamworks promotion affordable';

            return [{
                id: 'global.clamworks.ready',
                ruleId: 'global.clamworks.ready',
                type: AlertType.ClamworksReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W7',
                title,
                text: 'Visit Clamworks in World 7 to spend Scurge points or attempt a promotion.',
                count: scurgePoints + (canTryPromo ? 1 : 0),
                breakdown,
                dedupeKey: 'global.clamworks.ready',
                targetRoute: '/world-7/clam-work',
            }];
        },
    },
    {
        id: 'global.button.task-ready',
        name: 'The Button task ready',
        description: 'Show when the current task for The Button meets its requirement.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-7/the-button',
        isRelevant: (ctx) => ctx.progression.hasButton,
        evaluate: (ctx) => {
            const button = ctx.accountData.get('button') as Button | undefined;
            if (!button || typeof button.getUpcomingTasks !== 'function') return [];

            const nextTask = button.getUpcomingTasks()[0];
            if (!nextTask?.progress?.isReady) return [];

            const nextBonus = button.bonuses?.[button.getNextBonusIndex()];
            return [{
                id: 'global.button.task-ready',
                ruleId: 'global.button.task-ready',
                type: AlertType.ButtonTaskReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W7',
                title: `The Button press #${nextTask.pressNumber} is ready`,
                text: nextTask.description,
                icon: typeof nextBonus?.getImageData === 'function' ? sizedIcon(nextBonus.getImageData()) : undefined,
                dedupeKey: 'global.button.task-ready',
                targetRoute: '/world-7/the-button',
            }];
        },
    },
    {
        id: 'global.glimbo.trades-affordable',
        name: 'Glimbo trades affordable',
        description: 'Show Glimbo trades you can afford while keeping Greenstacks intact.',
        scope: 'global',
        tier: 'ready',
        world: 'W7',
        defaultSeverity: 'info',
        group: 'economy',
        targetRoute: '/world-7/glimbo',
        isRelevant: (ctx) => ctx.progression.hasGlimbo,
        threshold: {
            key: 'minAffordableTrades',
            label: 'Minimum affordable trades',
            unit: 'trades',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const glimbo = ctx.accountData.get('glimbo') as Glimbo | undefined;
            if (!glimbo?.trades?.length || typeof glimbo.getResourceBudget !== 'function') return [];

            const affordable = glimbo.trades.filter(
                trade => trade.canAfford(glimbo.getResourceBudget(trade.index, true)),
            );
            const minTrades = ctx.getThreshold('global.glimbo.trades-affordable', 1);
            if (affordable.length < minTrades) return [];

            const breakdown: AlertBreakdownItem[] = affordable.slice(0, 6).map(trade => ({
                label: trade.upgradeName || trade.material?.displayName || `Trade ${trade.index + 1}`,
                detail: `${trade.getAffordableTradeCount(glimbo.getResourceBudget(trade.index, true))}x`,
                icon: trade.upgradeImageData?.location ? sizedIcon(trade.upgradeImageData, 24) : undefined,
            }));
            if (affordable.length > 6) {
                breakdown.push({ label: `+${affordable.length - 6} more trades` });
            }

            const firstIcon = affordable[0].upgradeImageData?.location
                ? sizedIcon(affordable[0].upgradeImageData)
                : (typeof affordable[0].material?.getImageData === 'function'
                    ? sizedIcon(affordable[0].material.getImageData())
                    : undefined);

            return [{
                id: 'global.glimbo.trades-affordable',
                ruleId: 'global.glimbo.trades-affordable',
                type: AlertType.GlimboTradesAffordable,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'economy',
                world: 'W7',
                title: `${affordable.length} Glimbo trade${affordable.length === 1 ? '' : 's'} affordable`,
                text: 'Calculated while preserving 10M Greenstack reserves.',
                count: affordable.length,
                breakdown,
                icon: firstIcon,
                dedupeKey: 'global.glimbo.trades-affordable',
                targetRoute: '/world-7/glimbo',
            }];
        },
    },
    {
        id: 'global.ore-munchers.affordable',
        name: 'Ore Muncher upgrades affordable',
        description: 'Show unlocked Ore Muncher upgrades you can afford while keeping Greenstacks intact.',
        scope: 'global',
        tier: 'ready',
        world: 'W1',
        defaultSeverity: 'info',
        group: 'economy',
        targetRoute: '/world-1/ore-munchers',
        isRelevant: (ctx) => {
            const oreMunchers = ctx.accountData.get('oreMunchers') as OreMunchers | undefined;
            return Boolean(oreMunchers?.munchers?.some(muncher => muncher.rank > 0 || muncher.exp > 0 || muncher.upgrades.some(u => u.level > 0)));
        },
        threshold: {
            key: 'minAffordableUpgrades',
            label: 'Minimum affordable upgrades',
            unit: 'upgrades',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const oreMunchers = ctx.accountData.get('oreMunchers') as OreMunchers | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            if (!oreMunchers?.munchers?.length || !storage) return [];

            const affordable: Array<{ muncherName: string; upgradeName: string; cost: number; icon?: ImageData }> = [];
            for (const muncher of oreMunchers.munchers) {
                for (const upgrade of muncher.getActiveUpgrades()) {
                    if (!upgrade.isUnlocked(muncher.rank)) continue;
                    const cost = oreMunchers.getUpgradeCost(muncher.index, upgrade.data.upgradeIndex);
                    const budget = storage.getSpendableAmount(upgrade.data.costItem, true);
                    if (cost > 0 && budget >= cost) {
                        affordable.push({
                            muncherName: muncher.name,
                            upgradeName: upgrade.data.name,
                            cost,
                            icon: upgrade.material?.getImageData(),
                        });
                    }
                }
            }

            const minUpgrades = ctx.getThreshold('global.ore-munchers.affordable', 1);
            if (affordable.length < minUpgrades) return [];

            const breakdown: AlertBreakdownItem[] = affordable.slice(0, 6).map(item => ({
                label: `${item.muncherName} — ${item.upgradeName}`,
                detail: notateNumber(item.cost),
                icon: item.icon ? sizedIcon(item.icon, 24) : undefined,
            }));
            if (affordable.length > 6) {
                breakdown.push({ label: `+${affordable.length - 6} more upgrades` });
            }

            return [{
                id: 'global.ore-munchers.affordable',
                ruleId: 'global.ore-munchers.affordable',
                type: AlertType.OreMunchersAffordable,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'economy',
                world: 'W1',
                title: `${affordable.length} Ore Muncher upgrade${affordable.length === 1 ? '' : 's'} affordable`,
                text: 'Calculated while preserving 10M Greenstack reserves.',
                count: affordable.length,
                breakdown,
                icon: affordable[0].icon ? sizedIcon(affordable[0].icon) : undefined,
                dedupeKey: 'global.ore-munchers.affordable',
                targetRoute: '/world-1/ore-munchers',
            }];
        },
    },
    {
        id: 'global.resource-fund.affordable',
        name: 'Resource Fund entries affordable',
        description: 'Show unfunded Resource Fund entries you can afford while keeping Greenstacks intact.',
        scope: 'global',
        tier: 'ready',
        world: 'W1',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-1/resource-fund',
        isRelevant: (ctx) => Boolean(ctx.accountData.get('resourceFund')),
        threshold: {
            key: 'minAffordableEntries',
            label: 'Minimum affordable entries',
            unit: 'entries',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const resourceFund = ctx.accountData.get('resourceFund') as ResourceFund | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            if (!resourceFund || !storage) return [];

            const affordable: Array<{ tabName: string; entryName: string; cost: number; icon?: ImageData }> = [];
            for (const tab of resourceFund.getUnlockedTabs()) {
                for (const entry of tab.entries) {
                    if (entry.funded) continue;
                    const budget = storage.getSpendableAmount(entry.data.item, true);
                    if (budget >= entry.data.costQuantity) {
                        affordable.push({
                            tabName: tab.name,
                            entryName: entry.data.name,
                            cost: entry.data.costQuantity,
                            icon: entry.material?.getImageData(),
                        });
                    }
                }
            }

            const minEntries = ctx.getThreshold('global.resource-fund.affordable', 1);
            if (affordable.length < minEntries) return [];

            const breakdown: AlertBreakdownItem[] = affordable.slice(0, 6).map(item => ({
                label: `${item.tabName} — ${item.entryName}`,
                detail: notateNumber(item.cost),
                icon: item.icon ? sizedIcon(item.icon, 24) : undefined,
            }));
            if (affordable.length > 6) {
                breakdown.push({ label: `+${affordable.length - 6} more entries` });
            }

            return [{
                id: 'global.resource-fund.affordable',
                ruleId: 'global.resource-fund.affordable',
                type: AlertType.ResourceFundAffordable,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W1',
                title: `${affordable.length} Resource Fund ${affordable.length === 1 ? 'entry' : 'entries'} affordable`,
                text: 'Calculated while preserving 10M Greenstack reserves.',
                count: affordable.length,
                breakdown,
                icon: affordable[0].icon ? sizedIcon(affordable[0].icon) : undefined,
                dedupeKey: 'global.resource-fund.affordable',
                targetRoute: '/world-1/resource-fund',
            }];
        },
    },
    {
        id: 'global.daily-gifts.unopened',
        name: 'Unopened Daily Gifts',
        description: 'Show unopened Daily Gift boxes or unclaimed gift equipment waiting in your queue.',
        scope: 'global',
        tier: 'ready',
        world: 'Account',
        defaultSeverity: 'info',
        group: 'daily-reset',
        targetRoute: '/account/daily-gifts',
        isRelevant: (ctx) => ctx.progression.highestClassLevel >= 15,
        evaluate: (ctx) => {
            const dailyGifts = ctx.accountData.get('dailyGifts') as DailyGifts | undefined;
            if (!dailyGifts) return [];

            const boxCount = dailyGifts.unopenedGifts.length;
            const equipCount = dailyGifts.unclaimedEquipmentIds.length;
            const totalPending = boxCount + equipCount;
            if (totalPending <= 0) return [];

            const parts: string[] = [];
            if (boxCount > 0) parts.push(`${boxCount} unopened gift box${boxCount === 1 ? '' : 'es'}`);
            if (equipCount > 0) parts.push(`${equipCount} unclaimed equipment item${equipCount === 1 ? '' : 's'}`);

            return [{
                id: 'global.daily-gifts.unopened',
                ruleId: 'global.daily-gifts.unopened',
                type: AlertType.DailyGiftsUnopened,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'daily-reset',
                world: 'Account',
                title: `${totalPending} Daily Gift item${totalPending === 1 ? '' : 's'} ready to open`,
                text: parts.join(' and ') + '.',
                count: totalPending,
                icon: sizedIcon({ location: 'DG_GiftSmall0', width: 41, height: 32 }),
                dedupeKey: 'global.daily-gifts.unopened',
                targetRoute: '/account/daily-gifts',
            }];
        },
    },
    {
        id: 'global.deathnote.celestial-skull-ready',
        name: 'Celestial Skull ready to claim',
        description: 'All 5 tasks are complete for the current Celestial Skull target monster.',
        scope: 'global',
        tier: 'ready',
        world: 'W4',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-4/rift?tab=celestial-skulls',
        isRelevant: (ctx) => {
            const deathnote = ctx.accountData.get('deathnote') as Deathnote | undefined;
            return Boolean(deathnote?.celestialSkulls?.unlocked);
        },
        evaluate: (ctx) => {
            const deathnote = ctx.accountData.get('deathnote') as Deathnote | undefined;
            const celestial = deathnote?.celestialSkulls;
            if (!celestial || !celestial.isReadyToClaim() || !celestial.targetMobInfo) return [];

            return [{
                id: 'global.deathnote.celestial-skull-ready',
                ruleId: 'global.deathnote.celestial-skull-ready',
                type: AlertType.CelestialSkullReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W4',
                title: `Celestial Skull ready: ${celestial.targetMobInfo.name}`,
                text: 'All 5 Celestial Skull tasks are complete. Claim it in the Rift.',
                icon: celestial.targetMobInfo.imageData ? sizedIcon(celestial.targetMobInfo.imageData) : undefined,
                dedupeKey: `global.deathnote.celestial-skull-ready:${celestial.targetMobInfo.mobId}`,
                targetRoute: '/world-4/rift?tab=celestial-skulls',
            }];
        },
    },
];
