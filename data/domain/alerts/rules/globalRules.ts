import { notateNumber } from '../../../utility';
import type { Account } from '../../account';
import type { ImageData } from '../../imageData';
import { Item } from '../../items';
import type { Player } from '../../player';
import { Skilling } from '../../skilling';
import { SkillsIndex } from '../../SkillsIndex';
import type { Storage } from '../../storage';
import { ClassIndex, RIGHT_HAND_OF_ACTION_SKILLS, type RightHandOfActionTalent } from '../../talents';
import type { Stamp } from '../../world-1/stamps';
import { StatusType, type PlayerStatues } from '../../world-1/statues';
import type { Alchemy } from '../../world-2/alchemy/alchemy';
import type { Sigils } from '../../world-2/alchemy/sigils';
import { Arcade } from '../../world-2/arcade';
import type { IslandExpeditions } from '../../world-2/islandExpedition';
import type { AtomCollider, HydrogenAtom } from '../../world-3/construction/atomCollider';
import type { Construction } from '../../world-3/construction/construction';
import type { Refinery } from '../../world-3/construction/refinery';
import { Equinox, type FoodLust } from '../../world-3/equinox';
import type { Traps } from '../../world-3/traps';
import type { Worship } from '../../world-3/worship';
import type { Breeding } from '../../world-4/breeding';
import type { Cooking } from '../../world-4/cooking';
import type { Sailing } from '../../world-5/sailing/sailing';
import { customHandCraftedListOfUnobtainableItems, type Slab } from '../../world-5/slab';
import type { Farming } from '../../world-6/farming';
import { SummonEssenceColor, type Summoning } from '../../world-6/summoning';
import {
    AlertType,
    type AlertBreakdownItem,
    type AlertInstance,
    type AlertRule,
} from '../types';

function globalIcon(icon: ImageData, size: number = 36): ImageData {
    return { ...icon, width: size, height: size };
}

const ONYX_STATUE_COST = 20_000;
const CRYSTAL_ISLAND_PEAK_DAYS = 13;
const TRASH_ISLAND_CAP_DAYS = 100;
const HYDROGEN_MAX_DISCOUNT = 90;

const RIGHT_HAND_SKILL_LABELS: Readonly<Partial<Record<SkillsIndex, string>>> = {
    [SkillsIndex.Mining]: 'Mining',
    [SkillsIndex.Smithing]: 'Smithing',
    [SkillsIndex.Chopping]: 'Choppin',
    [SkillsIndex.Fishing]: 'Fishing',
    [SkillsIndex.Alchemy]: 'Alchemy',
    [SkillsIndex.Catching]: 'Catching',
    [SkillsIndex.Trapping]: 'Trapping',
    [SkillsIndex.Construction]: 'Construction',
    [SkillsIndex.Worship]: 'Worship',
};

const UNOBTAINABLE_SLAB_ITEMS = new Set<string>(customHandCraftedListOfUnobtainableItems);

export const SALT_DISPLAY_NAMES: Readonly<Record<string, string>> = {
    Refinery1: 'Redox Salts',
    Refinery2: 'Explosive Salts',
    Refinery3: 'Spontaneity Salts',
    Refinery4: 'Dioxide Synthesis',
    Refinery5: 'Purple Salt',
    Refinery6: 'Nullo Salt',
    Refinery7: 'Crosslink Salt',
    Refinery8: 'Propagated Salt',
    Refinery9: 'Anionic Salt',
};

export const GLOBAL_ALERT_RULES: readonly AlertRule[] = [
    {
        id: 'global.account.boss-keys-capped',
        name: 'Boss keys at pickup cap',
        description: 'Alert when daily boss keys hit the 3-day accumulation limit.',
        scope: 'global',
        tier: 'wasting',
        world: 'Account',
        defaultSeverity: 'critical',
        group: 'capacity',
        threshold: {
            key: 'minDays',
            label: 'Days since pickup',
            unit: 'days',
            defaultValue: 3,
            min: 1,
            max: 3,
        },
        evaluate: (ctx) => {
            const account = ctx.accountData.get('account') as Account | undefined;
            if (!account?.keys?.length) return [];

            const minDays = ctx.getThreshold('global.account.boss-keys-capped', 3);
            const cappedKeys = account.keys.filter(
                key => key.amountPerDay > 0 && key.daysSincePickup >= minDays && key.keysAvailableForPickup() > 0,
            );
            if (cappedKeys.length === 0) return [];

            const totalKeys = cappedKeys.reduce((sum, key) => sum + key.keysAvailableForPickup(), 0);
            const hardCappedCount = cappedKeys.filter(key => key.daysSincePickup >= 3).length;
            const thresholdOnlyCount = cappedKeys.length - hardCappedCount;
            const breakdown: AlertBreakdownItem[] = cappedKeys.map(key => ({
                label: key.item.displayName,
                detail: `${key.keysAvailableForPickup()} ready (${key.daysSincePickup}d)`,
                icon: globalIcon(key.item.getImageData(), 24),
            }));

            let title: string;
            if (hardCappedCount > 0 && thresholdOnlyCount === 0) {
                title = `${hardCappedCount} boss key${hardCappedCount === 1 ? '' : 's'} at pickup cap`;
            } else if (hardCappedCount > 0) {
                title = `${hardCappedCount} boss key${hardCappedCount === 1 ? '' : 's'} at cap, ${thresholdOnlyCount} at ${minDays}d+`;
            } else {
                title = `${cappedKeys.length} boss key${cappedKeys.length === 1 ? '' : 's'} ready (${minDays}d+ uncollected)`;
            }

            return [{
                id: 'global.account.boss-keys-capped',
                ruleId: 'global.account.boss-keys-capped',
                type: AlertType.BossKeysCapped,
                scope: 'global',
                tier: 'wasting',
                severity: hardCappedCount > 0 ? 'critical' : 'warning',
                group: 'capacity',
                world: 'Account',
                title,
                text: hardCappedCount > 0
                    ? `${totalKeys} keys waiting to claim (${hardCappedCount} at 3-day cap before daily generation is wasted).`
                    : `${totalKeys} keys accumulated across your configured ${minDays}-day threshold.`,
                count: cappedKeys.length,
                breakdown,
                icon: globalIcon(cappedKeys[0].item.getImageData()),
                dedupeKey: 'global.account.boss-keys-capped',
            }];
        },
    },
    {
        id: 'global.worship.charge-overflow',
        name: 'Worship charge overflowing',
        description: 'Alert when total Worship charge has reached overflow.',
        scope: 'global',
        tier: 'wasting',
        world: 'W3',
        defaultSeverity: 'critical',
        group: 'capacity',
        targetRoute: '/world-3/worship',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const worship = ctx.accountData.get('worship') as Worship | undefined;
            if (!worship || worship.totalData.maxCharge <= 0) return [];
            if (typeof worship.totalData.chargeRate === 'number' && worship.totalData.chargeRate <= 0) {
                return [];
            }
            if (!Number.isFinite(worship.totalData.overFlowTime) || worship.totalData.overFlowTime > 0) {
                return [];
            }
            return [{
                id: 'global.worship.charge-overflow',
                ruleId: 'global.worship.charge-overflow',
                type: AlertType.Worship,
                scope: 'global',
                tier: 'wasting',
                severity: 'critical',
                group: 'capacity',
                world: 'W3',
                title: 'Overflowing charge. Go to World 3 -> Worship for more details.',
                text: '',
                icon: Skilling.getSkillImageData(SkillsIndex.Worship),
                dedupeKey: 'global.worship.charge-overflow',
                targetRoute: '/world-3/worship',
            }];
        },
    },
    {
        id: 'global.refinery.salt-starvation',
        name: 'Refinery salt draining lower tier',
        description: 'Alert when an active Refinery salt drains a lower-tier salt faster than it is produced.',
        scope: 'global',
        tier: 'wasting',
        world: 'W3',
        defaultSeverity: 'critical',
        group: 'capacity',
        targetRoute: '/world-3/construction',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const refinery = ctx.accountData.get('refinery') as Refinery | undefined;
            if (!refinery?.salts) return [];

            const starvingSalts = Object.entries(refinery.salts).filter(
                ([, saltInfo]) => saltInfo.unlocked && typeof saltInfo.balancePerHour === 'number' && saltInfo.balancePerHour < 0,
            );
            if (starvingSalts.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = starvingSalts.map(([saltName, saltInfo]) => ({
                label: SALT_DISPLAY_NAMES[saltName] ?? saltName,
                detail: `${notateNumber(saltInfo.balancePerHour, 'Small')}/hr`,
                icon: globalIcon(Item.getImageData(saltName), 24),
            }));

            return [{
                id: 'global.refinery.salt-starvation',
                ruleId: 'global.refinery.salt-starvation',
                type: AlertType.RefineryStarvation,
                scope: 'global',
                tier: 'wasting',
                severity: 'critical',
                group: 'capacity',
                world: 'W3',
                title: `${starvingSalts.length} Refinery salt${starvingSalts.length === 1 ? '' : 's'} draining faster than produced`,
                text: 'Higher-tier salt consumption exceeds lower-tier output.',
                count: starvingSalts.length,
                breakdown,
                icon: globalIcon(Item.getImageData(starvingSalts[0][0])),
                dedupeKey: 'global.refinery.salt-starvation',
                targetRoute: '/world-3/construction',
            }];
        },
    },
    {
        id: 'global.refinery.missing-materials',
        name: 'Refinery salt out of materials',
        description: 'Alert when an active Refinery salt does not have enough raw materials in storage to run.',
        scope: 'global',
        tier: 'wasting',
        world: 'W3',
        defaultSeverity: 'critical',
        group: 'capacity',
        targetRoute: '/world-3/construction',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const refinery = ctx.accountData.get('refinery') as Refinery | undefined;
            if (!refinery?.salts) return [];

            const stalledSalts = Object.entries(refinery.salts).filter(
                ([, saltInfo]) => saltInfo.unlocked && saltInfo.active && saltInfo.nextCycleFuelInsufficient,
            );
            if (stalledSalts.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = stalledSalts.map(([saltName]) => ({
                label: SALT_DISPLAY_NAMES[saltName] ?? saltName,
                detail: 'Missing input materials',
                icon: globalIcon(Item.getImageData(saltName), 24),
            }));

            return [{
                id: 'global.refinery.missing-materials',
                ruleId: 'global.refinery.missing-materials',
                type: AlertType.RefineryMissingMaterials,
                scope: 'global',
                tier: 'wasting',
                severity: 'critical',
                group: 'capacity',
                world: 'W3',
                title: `${stalledSalts.length} active Refinery salt${stalledSalts.length === 1 ? '' : 's'} out of materials`,
                text: 'Restock missing input materials or pause the stalled salt.',
                count: stalledSalts.length,
                breakdown,
                icon: globalIcon(Item.getImageData(stalledSalts[0][0])),
                dedupeKey: 'global.refinery.missing-materials',
                targetRoute: '/world-3/construction',
            }];
        },
    },
    {
        id: 'global.players.maestro-right-hand',
        name: 'Maestro behind on Right Hand of Action',
        description: 'Warn when another character meets or passes your Maestro/Voidwalker in a skilling skill.',
        scope: 'global',
        tier: 'wasting',
        world: 'Account',
        defaultSeverity: 'warning',
        group: 'character-setup',
        targetRoute: '/players',
        evaluate: (ctx) => {
            const players = (ctx.accountData.get('players') as Player[] | undefined) ?? [];
            if (players.length < 2) return [];

            // Account character order selects the last Maestro or advanced class (matches talents.tsx).
            let source: Player | undefined;
            for (const player of players) {
                if (
                    player.classId === ClassIndex.Maestro
                    || player.classId === ClassIndex.Voidwalker
                    || player.classId === ClassIndex.Infinilyte
                ) {
                    source = player;
                }
            }
            if (!source) return [];

            const talent = (typeof source.getTalent === 'function'
                ? source.getTalent(43)
                : source.talents?.find(entry => entry.skillIndex === 43)) as RightHandOfActionTalent | undefined;
            if (!talent || (talent.pointsSpent ?? 0) <= 0) return [];

            const breakdown: AlertBreakdownItem[] = [];
            for (const skill of RIGHT_HAND_OF_ACTION_SKILLS) {
                const label = RIGHT_HAND_SKILL_LABELS[skill] ?? SkillsIndex[skill];
                const sourceLevel = source.skills?.get(skill)?.level ?? 0;
                let highestOther: { player: Player; level: number } | undefined;
                for (const other of players) {
                    if (other.playerID === source.playerID || ctx.isPlayerExcluded(other.playerID)) continue;
                    const otherLevel = other.skills?.get(skill)?.level ?? 0;
                    if (otherLevel >= sourceLevel && otherLevel > 0) {
                        if (!highestOther || otherLevel > highestOther.level) {
                            highestOther = { player: other, level: otherLevel };
                        }
                    }
                }
                if (highestOther) {
                    breakdown.push({
                        label,
                        detail: `${highestOther.player.playerName} Lv ${highestOther.level} vs ${source.playerName} Lv ${sourceLevel}`,
                        icon: globalIcon(Skilling.getSkillImageData(skill), 24),
                    });
                }
            }

            if (breakdown.length === 0) return [];

            return [{
                id: 'global.players.maestro-right-hand',
                ruleId: 'global.players.maestro-right-hand',
                type: AlertType.MaestroRightHand,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'character-setup',
                world: 'Account',
                title: `${source.playerName} behind on ${breakdown.length} Right Hand skill${breakdown.length === 1 ? '' : 's'}`,
                text: 'Characters at or above Maestro level lose the Right Hand of Action efficiency bonus.',
                count: breakdown.length,
                breakdown,
                icon: globalIcon(source.getClassImageData()),
                dedupeKey: 'global.players.maestro-right-hand',
                targetRoute: '/players',
            }];
        },
    },
    {
        id: 'global.alchemy.liquid-full',
        name: 'Alchemy liquid cauldron full',
        description: 'Warn when an Alchemy liquid cauldron reaches the configured fill percentage.',
        scope: 'global',
        tier: 'wasting',
        world: 'W2',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-2/alchemy',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 2,
        threshold: {
            key: 'percentFull',
            label: 'Liquid fill threshold',
            unit: '%',
            defaultValue: 100,
            min: 50,
            max: 100,
        },
        evaluate: (ctx) => {
            const alchemy = ctx.accountData.get('alchemy') as Alchemy | undefined;
            if (!alchemy?.liquids?.length) return [];

            const percentThreshold = ctx.getThreshold('global.alchemy.liquid-full', 100);
            const fullLiquids = alchemy.liquids.filter(
                liquid => liquid.capacity > 0 && liquid.fillPercent >= percentThreshold,
            );
            if (fullLiquids.length === 0) return [];

            const allAtCap = fullLiquids.every(liquid => liquid.fillPercent >= 100);
            const breakdown: AlertBreakdownItem[] = fullLiquids.map(liquid => ({
                label: liquid.name,
                detail: `${Math.floor(liquid.amount)} / ${Math.floor(liquid.capacity)} (${Math.min(100, Math.floor(liquid.fillPercent))}%)`,
                icon: typeof liquid.getImageData === 'function' ? globalIcon(liquid.getImageData(), 24) : undefined,
            }));

            return [{
                id: 'global.alchemy.liquid-full',
                ruleId: 'global.alchemy.liquid-full',
                type: AlertType.AlchemyLiquidFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W2',
                title: allAtCap
                    ? `${fullLiquids.length} Alchemy liquid cauldron${fullLiquids.length === 1 ? '' : 's'} full`
                    : `${fullLiquids.length} Alchemy liquid cauldron${fullLiquids.length === 1 ? '' : 's'} at >=${percentThreshold}%`,
                text: 'Spend liquid on upgrades or bubbles to avoid wasting regeneration.',
                count: fullLiquids.length,
                breakdown,
                icon: typeof fullLiquids[0].getImageData === 'function'
                    ? globalIcon(fullLiquids[0].getImageData())
                    : globalIcon(Item.getImageData('Liquid1')),
                dedupeKey: 'global.alchemy.liquid-full',
                targetRoute: '/world-2/alchemy',
            }];
        },
    },
    {
        id: 'global.islands.crystal-cliff',
        name: 'Crystal Island at 13-day spawn peak',
        description: 'Warn when Crystal Island reaches 13+ unclaimed days (spawns drop sharply on day 14).',
        scope: 'global',
        tier: 'wasting',
        world: 'W2',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-2/island-expeditions',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 2,
        evaluate: (ctx) => {
            const islands = ctx.accountData.get('islandExpeditions') as IslandExpeditions | undefined;
            if (!islands?.access?.isIslandUnlocked(2)) return [];
            const days = islands.crystal.unclaimedDays;
            if (days < CRYSTAL_ISLAND_PEAK_DAYS) return [];

            const mobs = islands.crystal.mobsWaiting;
            const pastPeak = days >= islands.crystal.dayCap;
            return [{
                id: 'global.islands.crystal-cliff',
                ruleId: 'global.islands.crystal-cliff',
                type: AlertType.IslandsCrystalCliff,
                scope: 'global',
                tier: 'wasting',
                severity: pastPeak ? 'critical' : 'warning',
                group: 'capacity',
                world: 'W2',
                title: pastPeak
                    ? `Crystal Island past 13-day peak (${days}d)`
                    : 'Crystal Island at 13-day spawn peak',
                text: pastPeak
                    ? `${mobs} crystal mobs waiting — day 14+ applies harsh diminishing returns.`
                    : `${mobs} crystal mobs waiting — clear today before day 14 cuts spawn count.`,
                count: days,
                icon: globalIcon(Item.getImageData('Quest70')),
                dedupeKey: 'global.islands.crystal-cliff',
                targetRoute: '/world-2/island-expeditions',
            }];
        },
    },
    {
        id: 'global.islands.trash-cap',
        name: 'Trash Island at 100-day cap',
        description: 'Warn when Trash Island reaches the 100-day accumulation cap.',
        scope: 'global',
        tier: 'wasting',
        world: 'W2',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-2/island-expeditions',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 2,
        evaluate: (ctx) => {
            const islands = ctx.accountData.get('islandExpeditions') as IslandExpeditions | undefined;
            if (!islands?.access?.isIslandUnlocked(0)) return [];
            const days = islands.trash.unclaimedDays;
            if (days < TRASH_ISLAND_CAP_DAYS) return [];

            return [{
                id: 'global.islands.trash-cap',
                ruleId: 'global.islands.trash-cap',
                type: AlertType.IslandsTrashCap,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W2',
                title: `Trash Island at ${days}-day cap`,
                text: 'Collect Trash Island garbage before daily accumulation caps out.',
                count: days,
                icon: globalIcon(Item.getImageData('Trash')),
                dedupeKey: 'global.islands.trash-cap',
                targetRoute: '/world-2/island-expeditions',
            }];
        },
    },
    {
        id: 'global.refinery.salt-rank-up',
        name: 'Refinery salt ready to rank up',
        description: 'Show Refinery salts that reached their power cap and are ready to rank up.',
        scope: 'global',
        tier: 'ready',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-3/construction',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const refinery = ctx.accountData.get('refinery') as Refinery | undefined;
            if (!refinery) return [];

            const alerts: AlertInstance[] = [];
            for (const [saltName, saltInfo] of Object.entries(refinery.salts)) {
                if (saltInfo.unlocked && saltInfo.progress >= saltInfo.getCap()) {
                    alerts.push({
                        id: `global.refinery.salt-rank-up:${saltName}`,
                        ruleId: 'global.refinery.salt-rank-up',
                        type: AlertType.Refinery,
                        scope: 'global',
                        tier: 'ready',
                        severity: 'warning',
                        group: 'capacity',
                        world: 'W3',
                        title: `${saltName} is ready for rank up.`,
                        text: SALT_DISPLAY_NAMES[saltName] ? `${SALT_DISPLAY_NAMES[saltName]} reached rank cap.` : '',
                        icon: Item.getImageData(saltName),
                        dedupeKey: `global.refinery.salt-rank-up:${saltName}`,
                        targetRoute: '/world-3/construction',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'global.traps.ready',
        name: 'Traps ready to collect',
        description: 'Show when placed Traps are ready to collect.',
        scope: 'global',
        tier: 'ready',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'daily-reset',
        targetRoute: '/world-3/trapping',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        threshold: {
            key: 'minReadyCount',
            label: 'Minimum ready traps',
            unit: 'traps',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const traps = ctx.accountData.get('traps') as Traps | undefined;
            if (!traps) return [];

            const players = (ctx.accountData.get('players') as Player[] | undefined) ?? [];
            let readyTraps = 0;
            const breakdown: AlertBreakdownItem[] = [];

            traps.playerTraps.forEach((playerTraps, playerIndex) => {
                const playerId = players[playerIndex]?.playerID ?? playerIndex;
                if (ctx.isPlayerExcluded(playerId)) return;
                const count = playerTraps.reduce((sum, trap) => sum + (trap.placed && trap.isReady() ? 1 : 0), 0);
                if (count > 0) {
                    readyTraps += count;
                    const playerName = players[playerIndex]?.playerName ?? `Character ${playerIndex + 1}`;
                    breakdown.push({
                        label: playerName,
                        detail: `${count} trap${count === 1 ? '' : 's'}`,
                    });
                }
            });

            const minReadyCount = ctx.getThreshold('global.traps.ready', 1);
            if (readyTraps < minReadyCount) return [];

            return [{
                id: 'global.traps.ready',
                ruleId: 'global.traps.ready',
                type: AlertType.Traps,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'daily-reset',
                world: 'W3',
                title: `${readyTraps} Traps ready to be collected`,
                text: '',
                count: readyTraps,
                breakdown: breakdown.length > 0 ? breakdown : undefined,
                icon: globalIcon(Item.getImageData('TrapBoxSet1')),
                dedupeKey: 'global.traps.ready',
                targetRoute: '/world-3/trapping',
            }];
        },
    },
    {
        id: 'global.arcade.balls-capped',
        name: 'Arcade balls capped',
        description: 'Alert when claimable Arcade balls reach the storage cap.',
        scope: 'global',
        tier: 'wasting',
        world: 'W2',
        defaultSeverity: 'critical',
        group: 'capacity',
        targetRoute: '/world-2/arcade',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 2,
        evaluate: (ctx) => {
            const arcade = ctx.accountData.get('arcade') as Arcade | undefined;
            if (!arcade || arcade.maxBalls <= 0 || arcade.maxBalls > arcade.ballsToClaim) {
                return [];
            }
            return [{
                id: 'global.arcade.balls-capped',
                ruleId: 'global.arcade.balls-capped',
                type: AlertType.ArcadeFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'critical',
                group: 'capacity',
                world: 'W2',
                title: 'Your arcade balls are capped, go claim.',
                text: `${arcade.ballsToClaim} / ${arcade.maxBalls} balls ready.`,
                count: arcade.ballsToClaim,
                icon: globalIcon(Arcade.silverBallImageData()),
                dedupeKey: 'global.arcade.balls-capped',
                targetRoute: '/world-2/arcade',
            }];
        },
    },
    {
        id: 'global.construction.buildings-finished',
        name: 'Construction buildings finished',
        description: 'Show finished Construction buildings waiting to be claimed.',
        scope: 'global',
        tier: 'ready',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-3/construction',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const construction = ctx.accountData.get('construction') as Construction | undefined;
            if (!construction) return [];

            const finishedBuildings = construction.buildings
                .flatMap(building => building)
                .filter(building => building.finishedUpgrade);
            if (finishedBuildings.length <= 0) return [];

            const breakdown: AlertBreakdownItem[] = finishedBuildings
                .filter(building => Boolean(building.name))
                .map(building => ({
                    label: building.name,
                    detail: typeof building.level === 'number' ? `Lv ${building.level}` : undefined,
                }));

            return [{
                id: 'global.construction.buildings-finished',
                ruleId: 'global.construction.buildings-finished',
                type: AlertType.Construction,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W3',
                title: `${finishedBuildings.length} buildings finished in construction, go claim.`,
                text: '',
                count: finishedBuildings.length,
                breakdown: breakdown.length > 0 ? breakdown : undefined,
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Construction)),
                dedupeKey: 'global.construction.buildings-finished',
                targetRoute: '/world-3/construction',
            }];
        },
    },
    {
        id: 'global.account.library-books-ready',
        name: 'Library max-level checkout ready',
        description: 'Show when Talent Book Library reaches the configured checkout book count.',
        scope: 'global',
        tier: 'ready',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-3/construction',
        isRelevant: (ctx) => ctx.progression.hasLibrary,
        threshold: {
            key: 'minBooks',
            label: 'Minimum books',
            unit: 'books',
            defaultValue: 20,
            min: 1,
            max: 20,
        },
        evaluate: (ctx) => {
            const account = ctx.accountData.get('account') as Account | undefined;
            const library = account?.library;
            if (!library) return [];

            const minBooks = ctx.getThreshold('global.account.library-books-ready', 20);
            if (library.currentBooks < minBooks) return [];

            return [{
                id: 'global.account.library-books-ready',
                ruleId: 'global.account.library-books-ready',
                type: AlertType.LibraryBooksReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'capacity',
                world: 'W3',
                title: `${library.currentBooks} Library books ready for checkout`,
                text: library.maximumBookLevel > 0
                    ? `Max checkout level ${library.maximumBookLevel}.`
                    : 'Checkout available at the Talent Book Library.',
                count: library.currentBooks,
                icon: typeof library.getImageData === 'function' ? globalIcon(library.getImageData()) : undefined,
                dedupeKey: 'global.account.library-books-ready',
                targetRoute: '/world-3/construction',
            }];
        },
    },
    {
        id: 'global.stamps.gilded-atom-ready',
        name: 'Gilded Stamp + 90% Hydrogen ready',
        description: 'Show when Hydrogen Atom has reached its 90% stamp discount cap and a Gilded Stamp is ready to spend.',
        scope: 'global',
        tier: 'ready',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-1/stamps',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const collider = ctx.accountData.get('collider') as AtomCollider | undefined;
            const stamps = ctx.accountData.get('stamps') as Stamp[][] | undefined;
            const hydrogen = collider?.atoms?.[0] as HydrogenAtom | undefined;
            if (!hydrogen || hydrogen.level <= 0 || hydrogen.getBonus() < HYDROGEN_MAX_DISCOUNT) return [];

            const sampleStamp = stamps?.flat().find(stamp => stamp?.gildedAvailable && stamp.gildedCount > 0);
            if (!sampleStamp) return [];

            const gildedCount = sampleStamp.gildedCount;
            return [{
                id: 'global.stamps.gilded-atom-ready',
                ruleId: 'global.stamps.gilded-atom-ready',
                type: AlertType.StampsGildedAtomReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W3',
                title: 'Gilded Stamp + 90% Hydrogen discount ready',
                text: `${gildedCount} Gilded Stamp${gildedCount === 1 ? '' : 's'} available at maximum Hydrogen discount.`,
                count: gildedCount,
                icon: typeof hydrogen.getImageData === 'function' ? globalIcon(hydrogen.getImageData()) : undefined,
                dedupeKey: 'global.stamps.gilded-atom-ready',
                targetRoute: '/world-1/stamps',
            }];
        },
    },
    {
        id: 'global.alchemy.sigils-ready',
        name: 'Alchemy Sigils ready to level',
        description: 'Show Alchemy Sigils that have enough charge to unlock, boost, or ionize.',
        scope: 'global',
        tier: 'ready',
        world: 'W4',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-2/alchemy',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 4,
        evaluate: (ctx) => {
            const sigils = ctx.accountData.get('sigils') as Sigils | undefined;
            if (!sigils?.sigils?.length) return [];

            const readySigils = sigils.sigils.filter(sigil => {
                const reqLimit = (sigil.boostLevel === 1 && sigil.canBeIonized)
                    ? (sigil.data.x1 ?? 0)
                    : sigil.boostLevel === 0
                        ? sigil.data.boostCost
                        : sigil.boostLevel === -1
                            ? sigil.data.unlockCost
                            : 0;
                return reqLimit > 0 && sigil.progress >= reqLimit;
            });
            if (readySigils.length === 0) return [];

            const tierLabel = (boostLevel: number) => {
                if (boostLevel === -1) return 'Ready to unlock';
                if (boostLevel === 0) return 'Ready to boost';
                return 'Ready to ionize';
            };

            const breakdown: AlertBreakdownItem[] = readySigils.map(sigil => ({
                label: sigil.data.name,
                detail: sigil.activePlayers > 0
                    ? `${tierLabel(sigil.boostLevel)} (${sigil.activePlayers} active)`
                    : tierLabel(sigil.boostLevel),
                icon: typeof sigil.getImageData === 'function' ? globalIcon(sigil.getImageData(), 24) : undefined,
            }));

            return [{
                id: 'global.alchemy.sigils-ready',
                ruleId: 'global.alchemy.sigils-ready',
                type: AlertType.AlchemySigilReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W4',
                title: `${readySigils.length} Alchemy Sigil${readySigils.length === 1 ? '' : 's'} ready to level`,
                text: 'Click completed Sigils in Alchemy to claim their tier upgrade.',
                count: readySigils.length,
                breakdown,
                icon: typeof readySigils[0].getImageData === 'function' ? globalIcon(readySigils[0].getImageData()) : undefined,
                dedupeKey: 'global.alchemy.sigils-ready',
                targetRoute: '/world-2/alchemy',
            }];
        },
    },
    {
        id: 'global.cooking.ribbons-shelf-full',
        name: 'Cooking Ribbon shelf full',
        description: 'Warn when all 28 Cooking Ribbon shelf slots are occupied so new daily ribbons are not lost.',
        scope: 'global',
        tier: 'wasting',
        world: 'W4',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-4/cooking',
        isRelevant: (ctx) => ctx.progression.hasCooking,
        evaluate: (ctx) => {
            const cooking = ctx.accountData.get('cooking') as Cooking | undefined;
            const ribbons = cooking?.ribbons;
            if (!ribbons?.unlocked || !ribbons.shelf?.length) return [];

            const filled = ribbons.shelf.filter(slot => slot.rank !== null).length;
            if (filled < ribbons.shelf.length) return [];

            return [{
                id: 'global.cooking.ribbons-shelf-full',
                ruleId: 'global.cooking.ribbons-shelf-full',
                type: AlertType.CookingRibbonsFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W4',
                title: `Cooking Ribbon shelf full (${filled} / ${ribbons.shelf.length})`,
                text: 'Merge or place ribbons on meals before daily drops overflow.',
                count: filled,
                icon: typeof ribbons.getImageData === 'function'
                    ? globalIcon(ribbons.getImageData(1))
                    : globalIcon(Skilling.getSkillImageData(SkillsIndex.Cooking)),
                dedupeKey: 'global.cooking.ribbons-shelf-full',
                targetRoute: '/world-4/cooking',
            }];
        },
    },
    {
        id: 'global.cooking.mastery-points',
        name: 'Unspent Cooking Mastery points',
        description: 'Show unspent Yellow or Purple Cooking Mastery points.',
        scope: 'global',
        tier: 'ready',
        world: 'W4',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-4/cooking',
        isRelevant: (ctx) => ctx.progression.hasCooking,
        evaluate: (ctx) => {
            const cooking = ctx.accountData.get('cooking') as Cooking | undefined;
            const mastery = cooking?.mastery;
            if (!mastery?.unlocked) return [];

            const yellow = mastery.yellowPoints?.available ?? 0;
            const purple = mastery.purplePoints?.available ?? 0;
            const total = yellow + purple;
            if (total <= 0) return [];

            const breakdown: AlertBreakdownItem[] = [];
            if (yellow > 0) breakdown.push({ label: 'Yellow points', detail: `${yellow} unspent` });
            if (purple > 0) breakdown.push({ label: 'Purple points', detail: `${purple} unspent` });

            return [{
                id: 'global.cooking.mastery-points',
                ruleId: 'global.cooking.mastery-points',
                type: AlertType.CookingMasteryPoints,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W4',
                title: `${total} unspent Cooking Mastery point${total === 1 ? '' : 's'}`,
                text: 'Spend Mastery points on meals and upgrades in World 4 Cooking.',
                count: total,
                breakdown,
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Cooking)),
                dedupeKey: 'global.cooking.mastery-points',
                targetRoute: '/world-4/cooking',
            }];
        },
    },
    {
        id: 'global.breeding.eggs-full',
        name: 'Breeding egg nest full',
        description: 'Warn when the Breeding egg nest reaches capacity and stops generating eggs.',
        scope: 'global',
        tier: 'wasting',
        world: 'W4',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-4/breeding',
        isRelevant: (ctx) => ctx.progression.hasBreeding,
        evaluate: (ctx) => {
            const breeding = ctx.accountData.get('breeding') as Breeding | undefined;
            if (!breeding || breeding.eggCapacity <= 0) return [];

            const occupied = breeding.eggs.filter(egg => egg.rarity > 0).length;
            if (occupied < breeding.eggCapacity) return [];

            return [{
                id: 'global.breeding.eggs-full',
                ruleId: 'global.breeding.eggs-full',
                type: AlertType.BreedingEggsFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W4',
                title: `Breeding nest full (${occupied} / ${breeding.eggCapacity} eggs)`,
                text: 'Hatch or trash eggs to resume egg generation.',
                count: occupied,
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Breeding)),
                dedupeKey: 'global.breeding.eggs-full',
                targetRoute: '/world-4/breeding',
            }];
        },
    },
    {
        id: 'global.equinox.food-lust-capped',
        name: 'Food Lust discount capped',
        description: 'Warn when Food Lust reaches maximum discount stacks.',
        scope: 'global',
        tier: 'wasting',
        world: 'W4',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-4/cooking',
        isRelevant: (ctx) => ctx.progression.hasEquinox,
        evaluate: (ctx) => {
            const equinox = ctx.accountData.get('equinox') as Equinox | undefined;
            const foodLust = equinox?.upgrades[9] as FoodLust | undefined;
            if (!foodLust?.isCapped()) return [];

            return [{
                id: 'global.equinox.food-lust-capped',
                ruleId: 'global.equinox.food-lust-capped',
                type: AlertType.Cooking,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'capacity',
                world: 'W4',
                title: 'Maximum food lust discount reached, go upgrade a meal',
                text: '',
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Cooking)),
                dedupeKey: 'global.equinox.food-lust-capped',
                targetRoute: '/world-4/cooking',
            }];
        },
    },
    {
        id: 'global.equinox.bar-full',
        name: 'Equinox bar full',
        description: 'Warn when the Equinox cloud bar is full and an upgrade is available.',
        scope: 'global',
        tier: 'wasting',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-3/equinox',
        isRelevant: (ctx) => ctx.progression.hasEquinox,
        evaluate: (ctx) => {
            const equinox = ctx.accountData.get('equinox') as Equinox | undefined;
            if (!equinox || equinox.bar.max <= 0 || equinox.bar.current < equinox.bar.max) {
                return [];
            }

            const canUpgradeSomething = equinox.upgrades
                .filter(upgrade => upgrade.unlocked)
                .some(upgrade => upgrade.level < upgrade.maxLevel);
            if (!canUpgradeSomething) return [];

            return [{
                id: 'global.equinox.bar-full',
                ruleId: 'global.equinox.bar-full',
                type: AlertType.EquinoxFull,
                scope: 'global',
                tier: 'wasting',
                severity: 'warning',
                group: 'progression',
                world: 'W3',
                title: 'Equinox bar is full, go upgrade a bonus',
                text: '',
                icon: globalIcon(Equinox.cloudImageData()),
                dedupeKey: 'global.equinox.bar-full',
                targetRoute: '/world-3/equinox',
            }];
        },
    },
    {
        id: 'global.slab.owned-missing',
        name: 'Owned items missing from Slab',
        description: 'Find items already in your Storage, inventories, or gear that have not been dropped for Slab.',
        scope: 'global',
        tier: 'ready',
        world: 'Account',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/account/slab',
        isRelevant: (ctx) => ctx.progression.hasSlab,
        threshold: {
            key: 'minMissingItems',
            label: 'Minimum unregistered items',
            unit: 'items',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const slab = ctx.accountData.get('slab') as Slab | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            const players = (ctx.accountData.get('players') as Player[] | undefined) ?? [];
            if (!slab?.obtainableItems?.length || !storage) return [];

            const missingSlabMap = new Map<string, Item>();
            for (const item of slab.obtainableItems) {
                if (!slab.isItemObtained(item.internalName) && !UNOBTAINABLE_SLAB_ITEMS.has(item.internalName)) {
                    missingSlabMap.set(item.internalName, item);
                }
            }
            if (missingSlabMap.size === 0) return [];

            const foundLocations = new Map<string, { item: Item; location: string }>();
            const recordOwned = (internalName: string | undefined, location: string) => {
                if (!internalName || foundLocations.has(internalName)) return;
                const slabItem = missingSlabMap.get(internalName);
                if (slabItem) {
                    foundLocations.set(internalName, { item: slabItem, location });
                }
            };

            for (const item of storage.chest ?? []) {
                if ((item.count ?? 0) > 0) {
                    recordOwned(item.internalName, 'Chest');
                }
            }

            (storage.playerStorage ?? []).forEach((inventory, playerIndex) => {
                const owner = players[playerIndex]?.playerName ?? `Character ${playerIndex + 1}`;
                for (const item of inventory ?? []) {
                    if ((item.count ?? 0) > 0) {
                        recordOwned(item.internalName, owner);
                    }
                }
            });

            for (const player of players) {
                const gear = player.gear;
                if (!gear) continue;
                for (const equipped of [...(gear.equipment ?? []), ...(gear.tools ?? []), ...(gear.food ?? [])]) {
                    if (equipped?.internalName) {
                        recordOwned(equipped.internalName, `${player.playerName} (equipped)`);
                    }
                }
            }

            const minMissingItems = ctx.getThreshold('global.slab.owned-missing', 1);
            if (foundLocations.size < minMissingItems) return [];

            const foundList = Array.from(foundLocations.values());
            const breakdown: AlertBreakdownItem[] = foundList.slice(0, 8).map(({ item, location }) => ({
                label: item.displayName,
                detail: location,
                icon: typeof item.getImageData === 'function' ? globalIcon(item.getImageData(), 24) : undefined,
            }));
            if (foundList.length > 8) {
                breakdown.push({ label: `+${foundList.length - 8} more items` });
            }

            return [{
                id: 'global.slab.owned-missing',
                ruleId: 'global.slab.owned-missing',
                type: AlertType.SlabMissingOwned,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'Account',
                title: `${foundList.length} owned item${foundList.length === 1 ? '' : 's'} missing from Slab`,
                text: 'Drop and pick up these items to register them in The Slab.',
                count: foundList.length,
                breakdown,
                icon: { location: 'Slab5', width: 36, height: 36 },
                dedupeKey: 'global.slab.owned-missing',
                targetRoute: '/account/slab',
            }];
        },
    },
    {
        id: 'global.statues.onyx-ready',
        name: 'Statues ready for Onyx',
        description: 'Show Gold statues with at least 20,000 copies in storage ready to drop for Onyx.',
        scope: 'global',
        tier: 'ready',
        world: 'W1',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/players',
        isRelevant: (ctx) => ctx.progression.hasOnyxStatues,
        evaluate: (ctx) => {
            const statues = ctx.accountData.get('statues') as PlayerStatues[] | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            const accountStatues = statues?.[0]?.statues;
            if (!accountStatues?.length || !storage) return [];

            const ready = accountStatues.filter(
                statue => statue.type === StatusType.Gold && storage.amountInStorage(statue.internalName) >= ONYX_STATUE_COST,
            );
            if (ready.length === 0) return [];

            const breakdown: AlertBreakdownItem[] = ready.map(statue => ({
                label: statue.displayName,
                detail: `${notateNumber(storage.amountInStorage(statue.internalName), 'Small')} owned`,
                icon: typeof statue.getImageData === 'function' ? globalIcon(statue.getImageData(), 24) : undefined,
            }));

            return [{
                id: 'global.statues.onyx-ready',
                ruleId: 'global.statues.onyx-ready',
                type: AlertType.OnyxStatueReady,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'progression',
                world: 'W1',
                title: `${ready.length} statue${ready.length === 1 ? '' : 's'} ready for Onyx`,
                text: 'Drop an exact stack of 20,000 Gold statues at the Statue Man to upgrade to Onyx.',
                count: ready.length,
                breakdown,
                icon: typeof ready[0].getImageData === 'function' ? globalIcon(ready[0].getImageData()) : undefined,
                dedupeKey: 'global.statues.onyx-ready',
                targetRoute: '/players',
            }];
        },
    },
    {
        id: 'global.farming.crops-ready',
        name: 'Farming crops ready to harvest',
        description: 'Urgent before Overgrowth is unlocked; once Overgrowth is unlocked, alerts when plots hit your target OG tier.',
        scope: 'global',
        tier: 'ready',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'daily-reset',
        targetRoute: '/world-6/farming',
        isRelevant: (ctx) => ctx.progression.hasFarming,
        threshold: {
            key: 'minOgLevel',
            storageKey: 'global.farming.crops-ready:minOgLevel',
            label: 'Min Overgrowth tier (post-OG)',
            unit: 'OG',
            defaultValue: 1,
            min: 0,
            max: 10,
        },
        evaluate: (ctx) => {
            const farming = ctx.accountData.get('farming') as Farming | undefined;
            if (!farming?.farmPlots?.length) return [];

            const readyPlots = farming.farmPlots.filter(plot => plot.readyToCollect);
            if (readyPlots.length === 0) return [];

            if (!farming.canOvergrow) {
                return [{
                    id: 'global.farming.crops-ready',
                    ruleId: 'global.farming.crops-ready',
                    type: AlertType.Farming,
                    scope: 'global',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'daily-reset',
                    world: 'W6',
                    title: `${readyPlots.length} Farming plot${readyPlots.length === 1 ? '' : 's'} finished growing`,
                    text: 'Overgrowth is not unlocked yet — harvest now so plots stop sitting idle.',
                    count: readyPlots.length,
                    breakdown: [{ label: 'Ready to harvest', detail: `${readyPlots.length} plots` }],
                    icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Farming)),
                    dedupeKey: 'global.farming.crops-ready',
                    targetRoute: '/world-6/farming',
                }];
            }

            const minOgLevel = ctx.getThreshold('global.farming.crops-ready:minOgLevel', 1);
            const qualifyingPlots = readyPlots.filter(plot => (plot.OGlevel ?? 0) >= minOgLevel);
            if (qualifyingPlots.length === 0) return [];

            const maxOg = qualifyingPlots.reduce((best, plot) => Math.max(best, plot.OGlevel ?? 0), 0);
            const breakdown: AlertBreakdownItem[] = [
                { label: minOgLevel > 0 ? `Plots at OG ${minOgLevel}+` : 'Ready plots', detail: `${qualifyingPlots.length}` },
                ...(maxOg > 0 ? [{ label: 'Highest Overgrowth', detail: `OG ${maxOg}` }] : []),
            ];

            return [{
                id: 'global.farming.crops-ready',
                ruleId: 'global.farming.crops-ready',
                type: AlertType.Farming,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'daily-reset',
                world: 'W6',
                title: minOgLevel > 0
                    ? `${qualifyingPlots.length} Farming plot${qualifyingPlots.length === 1 ? '' : 's'} at OG ${minOgLevel}+`
                    : `${qualifyingPlots.length} Farming plot${qualifyingPlots.length === 1 ? '' : 's'} ready to harvest`,
                text: 'Overgrowth is active; harvest when plots reach your target multiplier.',
                count: qualifyingPlots.length,
                breakdown,
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Farming)),
                dedupeKey: 'global.farming.crops-ready',
                targetRoute: '/world-6/farming',
            }];
        },
    },
    {
        id: 'global.summoning.familiar-affordable',
        name: 'Summoning familiar affordable',
        description: 'Show when you have enough White Essence to buy another Summoning familiar.',
        scope: 'global',
        tier: 'ready',
        world: 'W6',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-6/summoning',
        isRelevant: (ctx) => ctx.progression.hasSummoning,
        evaluate: (ctx) => {
            const summoning = ctx.accountData.get('summoning') as Summoning | undefined;
            const familiarUpgrade = summoning?.summonUpgrades.find(bonus => bonus.index === 2);
            if (!summoning || !familiarUpgrade) return [];

            const whiteEssence = summoning.summonEssences.find(
                essence => essence.color === SummonEssenceColor.White,
            )?.quantity ?? 0;
            const canBuy = familiarUpgrade.nextLevelCost() <= whiteEssence;
            const isMaxed = familiarUpgrade.level >= familiarUpgrade.data.maxLvl;

            if (!familiarUpgrade.unlocked || !canBuy || isMaxed) return [];

            return [{
                id: 'global.summoning.familiar-affordable',
                ruleId: 'global.summoning.familiar-affordable',
                type: AlertType.CanBuyFamiliar,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'progression',
                world: 'W6',
                title: 'You have enough white essence to buy a familiar, go get it',
                text: '',
                icon: { location: 'SumUpgIc2', width: 36, height: 36 },
                dedupeKey: 'global.summoning.familiar-affordable',
                targetRoute: '/world-6/summoning',
            }];
        },
    },
    {
        id: 'global.sailing.ender-captain',
        name: 'Ender Captain available',
        description: 'Alert when an Ender Captain is available in the Sailing captain shop.',
        scope: 'global',
        tier: 'ready',
        world: 'W5',
        defaultSeverity: 'critical',
        group: 'economy',
        targetRoute: '/world-5/sailing',
        isRelevant: (ctx) => ctx.progression.hasSailing,
        evaluate: (ctx) => {
            const sailing = ctx.accountData.get('sailing') as Sailing | undefined;
            if (!sailing || !sailing.enderCaptainUnlocked) return [];

            const availableCount = sailing.shopCaptains
                .slice(0, Math.min(sailing.shopCaptains.length, sailing.shopCaptainUnlocked))
                .reduce((sum, captain) => sum + (captain.tier === 6 ? 1 : 0), 0);
            if (availableCount <= 0) return [];

            return [{
                id: 'global.sailing.ender-captain',
                ruleId: 'global.sailing.ender-captain',
                type: AlertType.EnderCaptain,
                scope: 'global',
                tier: 'ready',
                severity: 'critical',
                group: 'economy',
                world: 'W5',
                title: `There${availableCount > 1 ? ` are ${availableCount}` : `'s an`} Ender Captain${availableCount > 1 ? 's' : ''} available for purchase in sailing, go check`,
                text: '',
                count: availableCount,
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Sailing)),
                dedupeKey: 'global.sailing.ender-captain',
                targetRoute: '/world-5/sailing',
            }];
        },
    },
];
