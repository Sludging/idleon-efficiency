import { notateNumber } from '../../../utility';
import type { Account } from '../../account';
import type { ImageData } from '../../imageData';
import { Item } from '../../items';
import type { Player } from '../../player';
import { Skilling } from '../../skilling';
import { SkillsIndex } from '../../SkillsIndex';
import type { Storage } from '../../storage';
import { ClassIndex, RIGHT_HAND_OF_ACTION_SKILLS, type RightHandOfActionTalent } from '../../talents';
import { StatusType, type PlayerStatues } from '../../world-1/statues';
import type { Alchemy } from '../../world-2/alchemy/alchemy';
import { Arcade } from '../../world-2/arcade';
import type { Construction } from '../../world-3/construction/construction';
import type { Refinery } from '../../world-3/construction/refinery';
import { Equinox, type FoodLust } from '../../world-3/equinox';
import type { Traps } from '../../world-3/traps';
import type { Worship } from '../../world-3/worship';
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
        evaluate: (ctx) => {
            const worship = ctx.accountData.get('worship') as Worship | undefined;
            if (!worship || worship.totalData.maxCharge <= 0 || worship.totalData.overFlowTime > 0) {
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
        id: 'global.refinery.salt-rank-up',
        name: 'Refinery salt ready to rank up',
        description: 'Show Refinery salts that reached their power cap and are ready to rank up.',
        scope: 'global',
        tier: 'ready',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-3/construction',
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
                if (!item.obtained && !UNOBTAINABLE_SLAB_ITEMS.has(item.internalName)) {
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
        name: 'Farming crops ready to collect',
        description: 'Show fully grown Farming plots ready to harvest.',
        scope: 'global',
        tier: 'ready',
        world: 'W6',
        defaultSeverity: 'warning',
        group: 'daily-reset',
        targetRoute: '/world-6/farming',
        isRelevant: (ctx) => ctx.progression.hasFarming,
        threshold: {
            key: 'minReadyCount',
            label: 'Minimum ready plots',
            unit: 'plots',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const farming = ctx.accountData.get('farming') as Farming | undefined;
            if (!farming) return [];

            const readyCount = farming.farmPlots.filter(plot => plot.readyToCollect).length;
            const minReadyCount = ctx.getThreshold('global.farming.crops-ready', 1);
            if (readyCount < minReadyCount) return [];

            const ogCount = farming.farmPlots.filter(plot => plot.readyToCollect && plot.OGlevel > 0).length;
            const breakdown: AlertBreakdownItem[] = [
                { label: 'Ready plots', detail: `${readyCount}` },
                ...(ogCount > 0 ? [{ label: 'With Overgrowth', detail: `${ogCount}` }] : []),
            ];

            return [{
                id: 'global.farming.crops-ready',
                ruleId: 'global.farming.crops-ready',
                type: AlertType.Farming,
                scope: 'global',
                tier: 'ready',
                severity: 'warning',
                group: 'daily-reset',
                world: 'W6',
                title: `${readyCount} farming plots fully grown${ogCount > 0 ? ` (${ogCount} with OG level)` : ''}, go collect.`,
                text: '',
                count: readyCount,
                breakdown,
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Farming)),
                dedupeKey: 'global.farming.crops-ready',
                targetRoute: '/world-6/farming',
            }];
        },
    },
    {
        id: 'global.crafting.luckier-lad',
        name: 'Can craft Luckier Lad',
        description: 'Show when enough Lucky Lad trophies are stored to craft Luckier Lad.',
        scope: 'global',
        tier: 'ready',
        world: 'Account',
        defaultSeverity: 'info',
        group: 'economy',
        targetRoute: '/account/storage',
        threshold: {
            key: 'minLuckyLads',
            label: 'Lucky Lads required',
            unit: 'trophies',
            defaultValue: 75,
            min: 1,
        },
        evaluate: (ctx) => {
            const equinox = ctx.accountData.get('equinox') as Equinox | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            if (!equinox || !storage) return [];

            const recipeUnlocked = equinox.challenges.find(challenge => challenge.index === 16)?.complete ?? false;
            const required = ctx.getThreshold('global.crafting.luckier-lad', 75);
            const owned = storage.amountInStorage('Trophy2');
            if (!recipeUnlocked || owned < required) {
                return [];
            }

            return [{
                id: 'global.crafting.luckier-lad',
                ruleId: 'global.crafting.luckier-lad',
                type: AlertType.CanCraftLuckierLad,
                scope: 'global',
                tier: 'ready',
                severity: 'info',
                group: 'economy',
                world: 'Account',
                title: 'You have enough Lucky Lads across your account to craft a Luckier Lad',
                text: `${owned} / ${required} Lucky Lads in storage.`,
                count: Math.floor(owned / required),
                icon: globalIcon(Item.getImageData('Trophy20')),
                dedupeKey: 'global.crafting.luckier-lad',
                targetRoute: '/account/storage',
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
