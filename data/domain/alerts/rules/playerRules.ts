import type { Card } from '../../cards';
import type { ImageData } from '../../imageData';
import { Item } from '../../items';
import { Activity, type Player } from '../../player';
import { Skilling } from '../../skilling';
import { SkillsIndex } from '../../SkillsIndex';
import type { AnvilWrapper } from '../../world-1/anvil';
import type { Alchemy } from '../../world-2/alchemy/alchemy';
import type { ObolsData } from '../../world-2/obols';
import type { Prayer } from '../../world-3/prayers';
import { Trap, type Traps } from '../../world-3/traps';
import type { Worship } from '../../world-3/worship';
import type { Divinity } from '../../world-5/divinity';
import {
    AlertType,
    type AlertInstance,
    type AlertRule,
    type AlertRuleContext,
} from '../types';

function getPlayers(ctx: AlertRuleContext): Player[] {
    return (ctx.accountData.get('players') as Player[] | undefined) ?? [];
}

function sizedIcon(icon: ImageData, size: number = 36): ImageData {
    return { ...icon, width: size, height: size };
}

const COOLDOWN_TALENT_INDEXES = [32, 130, 370, 490]; // Charge Syphon (475) intentionally excluded.

export const PLAYER_ALERT_RULES: readonly AlertRule[] = [
    {
        id: 'player.card-set.suboptimal',
        name: 'Suboptimal card set',
        description: 'Warn when an equipped card set does not match the character activity.',
        scope: 'player',
        tier: 'wasting',
        world: 'Account',
        defaultSeverity: 'warning',
        group: 'character-setup',
        targetRoute: '/players',
        evaluate: (ctx) => {
            const cards = ctx.accountData.get('cards') as Card[] | undefined;
            const players = getPlayers(ctx);
            // Suppress for brand-new accounts that have not unlocked any card set yet.
            const hasAnyCardSetEquipped = players.some(p => (p.cardInfo?.cardSet?.id ?? -1) >= 0);
            const hasAnyCardsCollected = cards ? cards.some(card => card.count > 0) : true;
            if (!hasAnyCardSetEquipped && !hasAnyCardsCollected) {
                return [];
            }

            const alerts: AlertInstance[] = [];
            for (const player of players) {
                const activity = player.getActivityType();
                let warningSuffix: string | undefined;
                if (activity === Activity.Fighting) {
                    if (![0, 1, 4, 5, 6, 9, 10, 11, 12].some(id => (player.cardInfo?.getBonusForId(id) ?? 0) > 0)) {
                        warningSuffix = "isn't optimal fighting";
                    }
                } else if (activity === Activity.Lab) {
                    if (![2, 3, 7].some(id => (player.cardInfo?.getBonusForId(id) ?? 0) > 0)) {
                        warningSuffix = "isn't optimal lab";
                    }
                } else if (activity === Activity.Skilling) {
                    if (![2, 3, 7].some(id => (player.cardInfo?.getBonusForId(id) ?? 0) > 0)) {
                        warningSuffix = "isn't optimal skilling";
                    }
                }

                if (warningSuffix) {
                    const cardSetIcon = player.cardInfo?.getCardSetIcon() ?? '';
                    alerts.push({
                        id: `player.card-set.suboptimal:${player.playerID}`,
                        ruleId: 'player.card-set.suboptimal',
                        type: AlertType.CardSet,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'warning',
                        group: 'character-setup',
                        world: 'Account',
                        title: 'Bad card set',
                        text: `${player.cardInfo?.getCardSetText() ?? 'Card set'} ${warningSuffix}`,
                        icon: cardSetIcon !== '' ? { location: cardSetIcon, width: 36, height: 36 } : undefined,
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.card-set.suboptimal:${player.playerID}`,
                        targetRoute: '/players',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.activity.idle',
        name: 'Character doing nothing',
        description: 'Alert when a character has no active AFK task.',
        scope: 'player',
        tier: 'wasting',
        world: 'Account',
        defaultSeverity: 'critical',
        group: 'character-setup',
        targetRoute: '/players',
        evaluate: (ctx) => {
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                if (player.getActivityType() === Activity.Unknown) {
                    alerts.push({
                        id: `player.activity.idle:${player.playerID}`,
                        ruleId: 'player.activity.idle',
                        type: AlertType.NoActivity,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'critical',
                        group: 'character-setup',
                        world: 'Account',
                        title: 'Doing nothing',
                        text: '',
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.activity.idle:${player.playerID}`,
                        targetRoute: '/players',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.divinity.meditation-style',
        name: 'Divinity meditation style',
        description: 'Suggest a stronger Divinity meditation style for the character level.',
        scope: 'player',
        tier: 'wasting',
        world: 'W5',
        defaultSeverity: 'info',
        group: 'character-setup',
        targetRoute: '/world-5/divinity',
        isRelevant: (ctx) => ctx.progression.hasDivinity,
        evaluate: (ctx) => {
            const divinity = ctx.accountData.get('divinity') as Divinity | undefined;
            if (!divinity) return [];

            const mantraUsers = divinity.playerInfo.filter(
                info => (info?.style?.name ?? '') === 'Mantra' && info.active,
            ).length;
            const alerts: AlertInstance[] = [];

            for (const player of getPlayers(ctx)) {
                const playerDivinityLevel = player.skills.get(SkillsIndex.Divinity)?.level ?? 0;
                const playerDivinity = divinity.playerInfo[player.playerID];
                if (playerDivinityLevel <= 0 || !playerDivinity) continue;

                const styleName = playerDivinity.style?.name ?? '';
                const pushStyleAlert = (text: string, suffix: string) => {
                    alerts.push({
                        id: `player.divinity.meditation-style:${player.playerID}:${suffix}`,
                        ruleId: 'player.divinity.meditation-style',
                        type: AlertType.DivinityStyleBad,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'info',
                        group: 'character-setup',
                        world: 'W5',
                        title: 'Change meditation style',
                        text,
                        icon: { location: 'GemP22', width: 36, height: 36 },
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.divinity.meditation-style:${player.playerID}`,
                        targetRoute: '/world-5/divinity',
                    });
                };

                if (!playerDivinity.active && styleName !== 'TranQi' && playerDivinityLevel >= 40) {
                    pushStyleAlert('You should use TranQi style while not meditating', 'tranqi');
                }

                if (playerDivinity.active) {
                    if (playerDivinityLevel >= 80) {
                        if (styleName !== 'Mindful') {
                            pushStyleAlert('You should use Mindful style', 'mindful');
                        }
                    } else if (playerDivinityLevel >= 60) {
                        if (styleName !== 'Zen' && !(styleName === 'Mantra' && mantraUsers >= 8)) {
                            pushStyleAlert('You should use Zen style', 'zen');
                        }
                    } else if (playerDivinityLevel >= 25) {
                        if (styleName !== 'Vitalic' && !(styleName === 'Mantra' && mantraUsers >= 7)) {
                            pushStyleAlert('You should use Vitalic style', 'vitalic');
                        }
                    } else if (playerDivinityLevel >= 10) {
                        if (styleName === 'Kinesis') {
                            pushStyleAlert('You should use Focus style', 'focus');
                        }
                    } else if (playerDivinityLevel >= 5) {
                        if (styleName === 'Kinesis') {
                            pushStyleAlert('You should use Chakra style', 'chakra');
                        }
                    }
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.cards.passive-equipped',
        name: 'Passive card equipped',
        description: 'Warn when passive cards are occupying active card slots.',
        scope: 'player',
        tier: 'wasting',
        world: 'Account',
        defaultSeverity: 'warning',
        group: 'character-setup',
        targetRoute: '/players',
        evaluate: (ctx) => {
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                const hasPassiveCardEquipped = player.cardInfo?.equippedCards.some(card => card.passive) ?? false;
                if (hasPassiveCardEquipped) {
                    alerts.push({
                        id: `player.cards.passive-equipped:${player.playerID}`,
                        ruleId: 'player.cards.passive-equipped',
                        type: AlertType.PassiveCardEquipped,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'warning',
                        group: 'character-setup',
                        world: 'Account',
                        title: "Some passive cards are equipped (you always get their bonus so you shouldn't equip them)",
                        text: '',
                        icon: { location: 'Card_0', width: 36, height: 36 },
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.cards.passive-equipped:${player.playerID}`,
                        targetRoute: '/players',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.anvil.capacity',
        name: 'Anvil production at capacity',
        description: 'Warn when Anvil production is at capacity or within the configured time window.',
        scope: 'player',
        tier: 'wasting',
        world: 'W1',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-1/anvil',
        threshold: {
            key: 'minutesBeforeCap',
            label: 'Warn within remaining time',
            unit: 'minutes',
            defaultValue: 0,
            min: 0,
        },
        evaluate: (ctx) => {
            const anvil = ctx.accountData.get('anvil') as AnvilWrapper | undefined;
            if (!anvil) return [];

            const thresholdSeconds = ctx.getThreshold('player.anvil.capacity', 0) * 60;
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                const playerAnvil = anvil.playerAnvils[player.playerID];
                if (!playerAnvil) continue;

                for (const product of playerAnvil.production) {
                    const isCapped =
                        (Number.isFinite(product.timeTillCap) && product.timeTillCap <= 0)
                        || (playerAnvil.productCapacity > 0 && product.currentAmount >= playerAnvil.productCapacity);
                    const withinWarningWindow =
                        isCapped
                        || (Number.isFinite(product.timeTillCap) && product.timeTillCap <= thresholdSeconds);
                    if (withinWarningWindow) {
                        const minsLeft = Number.isFinite(product.timeTillCap) && product.timeTillCap > 0
                            ? Math.max(1, Math.ceil(product.timeTillCap / 60))
                            : 0;
                        alerts.push({
                            id: `player.anvil.capacity:${player.playerID}:${product.data.item}`,
                            ruleId: 'player.anvil.capacity',
                            type: AlertType.Anvil,
                            scope: 'player',
                            tier: 'wasting',
                            severity: 'warning',
                            group: 'capacity',
                            world: 'W1',
                            title: isCapped ? 'Anvil full' : 'Anvil nearing capacity',
                            text: isCapped
                                ? `${product.displayName} production is at capacity, go collect!`
                                : `${product.displayName} production hits capacity in ${minsLeft}m`,
                            icon: Item.getImageData(product.data.item),
                            playerId: player.playerID,
                            player,
                            dedupeKey: `player.anvil.capacity:${player.playerID}:${product.data.item}`,
                            targetRoute: '/world-1/anvil',
                        });
                    }
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.anvil.unused-hammer',
        name: 'Unused anvil hammer',
        description: 'Warn when a character has an unassigned Anvil hammer.',
        scope: 'player',
        tier: 'wasting',
        world: 'W1',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-1/anvil',
        evaluate: (ctx) => {
            const anvil = ctx.accountData.get('anvil') as AnvilWrapper | undefined;
            if (!anvil) return [];

            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                const playerAnvil = anvil.playerAnvils[player.playerID];
                if (playerAnvil && playerAnvil.currentlySelect.includes(-1)) {
                    alerts.push({
                        id: `player.anvil.unused-hammer:${player.playerID}`,
                        ruleId: 'player.anvil.unused-hammer',
                        type: AlertType.Anvil,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'warning',
                        group: 'capacity',
                        world: 'W1',
                        title: 'Anvil issues',
                        text: 'Unused hammer, losing out on production!',
                        icon: { location: 'UIquickref1', width: 36, height: 36 },
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.anvil.unused-hammer:${player.playerID}`,
                        targetRoute: '/world-1/anvil',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.obols.empty-slots',
        name: 'Empty obol slots',
        description: 'Show characters with unlocked empty personal Obol slots.',
        scope: 'player',
        tier: 'wasting',
        world: 'W2',
        defaultSeverity: 'info',
        group: 'character-setup',
        targetRoute: '/account/obols',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 2,
        threshold: {
            key: 'minEmptySlots',
            label: 'Minimum empty slots',
            unit: 'slots',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const obols = ctx.accountData.get('obols') as ObolsData | undefined;
            if (!obols) return [];

            const minEmptySlots = ctx.getThreshold('player.obols.empty-slots', 1);
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                const playerObols = obols.playerObols[player.playerID];
                if (!playerObols) continue;

                const emptySlots = playerObols.filter(obol => obol.item.internalName === 'Blank').length;
                if (emptySlots >= minEmptySlots) {
                    alerts.push({
                        id: `player.obols.empty-slots:${player.playerID}`,
                        ruleId: 'player.obols.empty-slots',
                        type: AlertType.EmptyObolSlot,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'info',
                        group: 'character-setup',
                        world: 'W2',
                        title: 'Empty Obol Slots',
                        text: `${emptySlots} empty slots`,
                        count: emptySlots,
                        icon: { location: 'ObolLocked1', width: 36, height: 36 },
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.obols.empty-slots:${player.playerID}`,
                        targetRoute: '/account/obols',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.traps.missing',
        name: 'Missing traps',
        description: 'Warn when a character with a Trap Box equipped has unused trap slots.',
        scope: 'player',
        tier: 'wasting',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-3/trapping',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        evaluate: (ctx) => {
            const traps = ctx.accountData.get('traps') as Traps | undefined;
            if (!traps?.playerTraps?.length) return [];

            const alchemy = ctx.accountData.get('alchemy') as Alchemy | undefined;
            const callMeAshLevel = alchemy?.cauldrons?.[1]?.bubbles?.[11]?.level ?? 0;
            const hasExtraTrapBubble = callMeAshLevel > 0;

            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                const trapBox = player.gear?.tools?.find(
                    tool => tool && tool.internalName !== 'Blank'
                        && (tool.type === 'Trap Box Set' || tool.internalName?.startsWith('TrapBoxSet')),
                );
                if (!trapBox) continue;

                const maxTraps = Trap.getMaxTraps(trapBox, hasExtraTrapBubble);
                const placedCount = (traps.playerTraps[player.playerID] ?? []).filter(t => t?.placed).length;
                const missing = maxTraps - placedCount;
                if (missing > 0) {
                    alerts.push({
                        id: `player.traps.missing:${player.playerID}`,
                        ruleId: 'player.traps.missing',
                        type: AlertType.TrapsMissing,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'warning',
                        group: 'capacity',
                        world: 'W3',
                        title: 'Missing traps',
                        text: `${placedCount} / ${maxTraps} traps placed`,
                        count: missing,
                        icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Trapping)),
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.traps.missing:${player.playerID}`,
                        targetRoute: '/world-3/trapping',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.worship.charge-full',
        name: 'Worship charge full',
        description: 'Warn when a character reaches the configured Worship charge percentage.',
        scope: 'player',
        tier: 'wasting',
        world: 'W3',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-3/worship',
        isRelevant: (ctx) => ctx.progression.highestUnlockedWorld >= 3,
        threshold: {
            key: 'percentFull',
            label: 'Charge threshold',
            unit: '%',
            defaultValue: 100,
            min: 1,
            max: 100,
        },
        evaluate: (ctx) => {
            const worship = ctx.accountData.get('worship') as Worship | undefined;
            if (!worship) return [];

            const percentThreshold = ctx.getThreshold('player.worship.charge-full', 100);
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                const playerWorship = worship.playerData[player.playerID];
                if (!playerWorship || playerWorship.maxCharge <= 0) continue;

                const fillPercent = (playerWorship.currentCharge / playerWorship.maxCharge) * 100;
                if (fillPercent >= percentThreshold) {
                    const isAtCap = fillPercent >= 100;
                    alerts.push({
                        id: `player.worship.charge-full:${player.playerID}`,
                        ruleId: 'player.worship.charge-full',
                        type: AlertType.Worship,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'warning',
                        group: 'capacity',
                        world: 'W3',
                        title: isAtCap ? 'Worship is Full' : `Worship at ${Math.floor(fillPercent)}%`,
                        text: '',
                        icon: Skilling.getSkillImageData(SkillsIndex.Worship),
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.worship.charge-full:${player.playerID}`,
                        targetRoute: '/world-3/worship',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.talent.cooldown-ready',
        name: 'Talent cooldown ready',
        description: 'Show when major daily talent cooldowns (such as Printer Go Brrr or Refinery Throttle) are ready.',
        scope: 'player',
        tier: 'ready',
        world: 'Account',
        defaultSeverity: 'info',
        group: 'daily-reset',
        targetRoute: '/players',
        evaluate: (ctx) => {
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                for (const skillIndex of COOLDOWN_TALENT_INDEXES) {
                    const talent = player.talents.find(entry => entry.skillIndex === skillIndex && entry.level > 0);
                    if (talent && player.getCurrentCooldown(skillIndex) <= 0) {
                        alerts.push({
                            id: `player.talent.cooldown-ready:${player.playerID}:${skillIndex}`,
                            ruleId: 'player.talent.cooldown-ready',
                            type: AlertType.CDReady,
                            scope: 'player',
                            tier: 'ready',
                            severity: 'info',
                            group: 'daily-reset',
                            world: 'Account',
                            title: `${talent.name} is ready`,
                            text: '',
                            icon: sizedIcon(talent.getImageData()),
                            playerId: player.playerID,
                            player,
                            dedupeKey: `player.talent.cooldown-ready:${player.playerID}:${skillIndex}`,
                            targetRoute: '/players',
                        });
                    }
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.prayer.unending-energy-overcap',
        name: 'Unending Energy AFK overcap',
        description: 'Alert when a character with Unending Energy equipped exceeds the AFK hour cap.',
        scope: 'player',
        tier: 'wasting',
        world: 'W3',
        defaultSeverity: 'critical',
        group: 'character-setup',
        targetRoute: '/world-3/worship',
        threshold: {
            key: 'maxAfkHours',
            label: 'Max AFK hours',
            unit: 'hours',
            defaultValue: 10,
            min: 1,
        },
        evaluate: (ctx) => {
            const prayers = ctx.accountData.get('prayers') as Prayer[] | undefined;
            const unendingEnergyPrayer = prayers?.[2];
            if (!unendingEnergyPrayer) return [];

            const maxAfkHours = ctx.getThreshold('player.prayer.unending-energy-overcap', 10);
            const maxAfkSeconds = maxAfkHours * 3600;
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                if (player.activePrayers.includes(2) && player.afkFor > maxAfkSeconds) {
                    alerts.push({
                        id: `player.prayer.unending-energy-overcap:${player.playerID}`,
                        ruleId: 'player.prayer.unending-energy-overcap',
                        type: AlertType.Prayer,
                        scope: 'player',
                        tier: 'wasting',
                        severity: 'critical',
                        group: 'character-setup',
                        world: 'W3',
                        title: `AFK for too long (>${maxAfkHours} hours) with Unending Energy Prayer`,
                        text: '',
                        icon: unendingEnergyPrayer.getImageData(),
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.prayer.unending-energy-overcap:${player.playerID}`,
                        targetRoute: '/world-3/worship',
                    });
                }
            }
            return alerts;
        },
    },
];
