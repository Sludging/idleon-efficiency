import { notateNumber } from '../../../utility';
import { EnemyInfo } from '../../enemies';
import type { ImageData } from '../../imageData';
import { Item } from '../../items';
import type { Player } from '../../player';
import { Skilling } from '../../skilling';
import { SkillsIndex } from '../../SkillsIndex';
import type { Storage } from '../../storage';
import { StatusType, type PlayerStatues } from '../../world-1/statues';
import type { Gaming } from '../../world-5/gaming';
import type { BogLogImport } from '../../world-5/gaming/imports';
import type { Hole } from '../../world-5/hole/hole';
import type { Emperor } from '../../world-6/emperor';
import type { Farming } from '../../world-6/farming';
import { SneakingActivity, type Sneaking } from '../../world-6/sneaking';
import { Summoning } from '../../world-6/summoning';
import type { Button } from '../../world-7/button';
import type { Glimbo } from '../../world-7/glimbo';
import type { LegendTalents } from '../../world-7/legendTalents';
import type { Minehead } from '../../world-7/minehead';
import type { ResearchGrid } from '../../world-7/research';
import type { Spelunking } from '../../world-7/spelunking';
import type { SushiStation } from '../../world-7/sushi';
import type { ZenithMarket } from '../../world-7/zenithShop';
import {
    AlertType,
    type AlertBreakdownItem,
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

export const MODERN_WORLD_ALERT_RULES: readonly AlertRule[] = [
    // --- World 5: The Hole & Gaming ---
    {
        id: 'global.hole.well-full',
        name: 'Hole Well sediment full',
        description: 'Warn when an actively mined Hole Well sediment reaches full capacity.',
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
            const fullSediments = well.sediments.filter(
                sediment => assignedIndexes.has(sediment.index)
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
        description: 'Show Hole Monuments (Bravery, Justice, Wisdom) with a full attempt ready.',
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

            const readyMonuments = Object.values(monuments).filter(monument => monument.ready);
            if (readyMonuments.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = readyMonuments.map(monument => {
                const pastLinearCap = monument.rewardLinearLimitSeconds > 0
                    && monument.storedAttemptSeconds >= monument.rewardLinearLimitSeconds;
                return {
                    label: monument.name,
                    detail: pastLinearCap ? 'Past linear multi cap' : 'Attempt ready',
                };
            });

            return [{
                id: 'global.hole.monuments-ready',
                ruleId: 'global.hole.monuments-ready',
                type: AlertType.HoleMonumentsReady,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'daily-reset',
                world: 'W5',
                title: `${readyMonuments.length} Hole Monument${readyMonuments.length === 1 ? '' : 's'} ready`,
                text: 'Run ready Monument stories in the Hole.',
                count: readyMonuments.length,
                breakdown,
                icon: typeof readyMonuments[0].getImageData === 'function'
                    ? sizedIcon(readyMonuments[0].getImageData())
                    : sizedIcon(Item.getImageData('Opal')),
                dedupeKey: 'global.hole.monuments-ready',
                targetRoute: '/world-5/hole',
            }];
        },
    },
    {
        id: 'global.hole.bell-ready',
        name: 'Hole Bell action ready',
        description: 'Show Hole Bell actions (Ring, Ping, Clean, Renew) ready to trigger.',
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
            if (!bell || typeof bell.getMethodTiming !== 'function') return [];

            const readyMethods: AlertBreakdownItem[] = [];
            const modeCount = bell.modeNames?.length ?? 4;
            for (let index = 0; index < modeCount; index++) {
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

    // --- World 6: Sneaking, Emperor, Farming, Summoning ---
    {
        id: 'global.sneaking.ninja-knocked-out',
        name: 'Sneaking ninja knocked out',
        description: 'Warn when one or more ninjas are currently knocked out in Sneaking.',
        scope: 'global',
        tier: 'wasting',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'character-setup',
        targetRoute: '/world-6/sneaking',
        isRelevant: (ctx) => ctx.progression.hasSneaking,
        evaluate: (ctx) => {
            const sneaking = ctx.accountData.get('sneaking') as Sneaking | undefined;
            if (!sneaking?.players?.length) return [];

            const players = (ctx.accountData.get('players') as Player[] | undefined) ?? [];
            const knockedOut = sneaking.players
                .map((ninja, index) => ({ ninja, index, playerId: players[index]?.playerID ?? index }))
                .filter(({ ninja, playerId }) => !ctx.isPlayerExcluded(playerId) && ninja.activity === SneakingActivity.KnockedOut);
            if (knockedOut.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = knockedOut.map(({ ninja, index }) => ({
                label: players[index]?.playerName ?? `Character ${index + 1}`,
                detail: `Floor ${ninja.floor + 1}`,
            }));

            return [{
                id: 'global.sneaking.ninja-knocked-out',
                ruleId: 'global.sneaking.ninja-knocked-out',
                type: AlertType.Sneaking,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'character-setup',
                world: 'W6',
                title: `${knockedOut.length} Sneaking ninja${knockedOut.length === 1 ? '' : 's'} knocked out`,
                text: 'Check Sneaking stealth rate or move knocked-out ninjas to a safer floor.',
                count: knockedOut.length,
                breakdown,
                icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Sneaking)),
                dedupeKey: 'global.sneaking.ninja-knocked-out',
                targetRoute: '/world-6/sneaking',
            }];
        },
    },
    {
        id: 'global.emperor.attempts-capped',
        name: 'Emperor attempts at max stack',
        description: 'Warn when daily Emperor showdown attempts reach maximum capacity.',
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
            if (max <= 0 || left < max) return [];

            const emperorEnemy = EnemyInfo.find(enemy => enemy.id === 'Boss6A');
            return [{
                id: 'global.emperor.attempts-capped',
                ruleId: 'global.emperor.attempts-capped',
                type: AlertType.EmperorAttemptsCapped,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W6',
                title: `Emperor attempts capped (${left} / ${max})`,
                text: 'Fight the Emperor before daily attempts overflow.',
                count: left,
                icon: emperorEnemy ? sizedIcon(emperorEnemy.getImageData()) : undefined,
                dedupeKey: 'global.emperor.attempts-capped',
                targetRoute: '/world-6/emperor',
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

    // --- World 7: Spelunking, Research, Legend Talents, Zenith, Sushi, Minehead, Button, Glimbo ---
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
];
