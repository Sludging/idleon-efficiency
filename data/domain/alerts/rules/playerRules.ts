import type { ImageData } from '../../imageData';
import { Item } from '../../items';
import { Activity, type Player } from '../../player';
import { Skilling } from '../../skilling';
import { SkillsIndex } from '../../SkillsIndex';
import type { AnvilWrapper } from '../../world-1/anvil';
import type { ObolsData } from '../../world-2/obols';
import type { Prayer } from '../../world-3/prayers';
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
        scope: 'player',
        defaultSeverity: 'warning',
        group: 'character-setup',
        targetRoute: '/players',
        evaluate: (ctx) => {
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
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
                    if (![1, 2, 3, 7].some(id => (player.cardInfo?.getBonusForId(id) ?? 0) > 0)) {
                        warningSuffix = "isn't optimal skilling";
                    }
                }

                if (warningSuffix) {
                    alerts.push({
                        id: `player.card-set.suboptimal:${player.playerID}`,
                        ruleId: 'player.card-set.suboptimal',
                        type: AlertType.CardSet,
                        scope: 'player',
                        severity: 'warning',
                        group: 'character-setup',
                        title: 'Bad card set',
                        text: `${player.cardInfo?.getCardSetText()} ${warningSuffix}`,
                        icon: {
                            location: player.cardInfo?.getCardSetIcon() ?? 'CardSet26',
                            width: 36,
                            height: 36,
                        },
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
        id: 'player.divinity.arctis-in-lab',
        name: 'Arctis linked while in Lab',
        scope: 'player',
        defaultSeverity: 'warning',
        group: 'character-setup',
        targetRoute: '/world-5/divinity',
        isRelevant: (ctx) => ctx.progression.hasDivinity && !ctx.progression.dootOwned,
        evaluate: (ctx) => {
            const divinity = ctx.accountData.get('divinity') as Divinity | undefined;
            if (!divinity) return [];

            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                if (player.getActivityType() !== Activity.Lab) continue;
                const playerDivinity = divinity.playerInfo[player.playerID];
                if (playerDivinity?.gods.some(god => god.data.name === 'Arctis')) {
                    alerts.push({
                        id: `player.divinity.arctis-in-lab:${player.playerID}`,
                        ruleId: 'player.divinity.arctis-in-lab',
                        type: AlertType.DivinityGodBad,
                        scope: 'player',
                        severity: 'warning',
                        group: 'character-setup',
                        title: 'Change linked God',
                        text: "Arctis god is useless while you're in lab",
                        icon: sizedIcon(Skilling.getSkillImageData(SkillsIndex.Divinity)),
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.divinity.arctis-in-lab:${player.playerID}`,
                        targetRoute: '/world-5/divinity',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'player.activity.idle',
        name: 'Character doing nothing',
        scope: 'player',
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
                        severity: 'critical',
                        group: 'character-setup',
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
        scope: 'player',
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
                        severity: 'info',
                        group: 'character-setup',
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
        scope: 'player',
        defaultSeverity: 'warning',
        group: 'character-setup',
        targetRoute: '/players',
        evaluate: (ctx) => {
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                if (player.cardInfo?.equippedCards.some(card => card.passive)) {
                    alerts.push({
                        id: `player.cards.passive-equipped:${player.playerID}`,
                        ruleId: 'player.cards.passive-equipped',
                        type: AlertType.PassiveCardEquipped,
                        scope: 'player',
                        severity: 'warning',
                        group: 'character-setup',
                        title: "Some passive cards are equipped (you always get their bonus so you shouldn't equip them)",
                        text: '',
                        icon: { location: 'ClassIconsQmark', width: 36, height: 36 },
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
        scope: 'player',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-1/anvil',
        threshold: {
            key: 'minutesRemaining',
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
                    if (product.timeTillCap <= thresholdSeconds) {
                        alerts.push({
                            id: `player.anvil.capacity:${player.playerID}:${product.data.item}`,
                            ruleId: 'player.anvil.capacity',
                            type: AlertType.Anvil,
                            scope: 'player',
                            severity: 'warning',
                            group: 'capacity',
                            title: 'Anvil issues',
                            text: `${product.displayName} production is at capacity, go collect!`,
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
        scope: 'player',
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
                        severity: 'warning',
                        group: 'capacity',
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
        scope: 'player',
        defaultSeverity: 'info',
        group: 'character-setup',
        targetRoute: '/account/obols',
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
                        severity: 'info',
                        group: 'character-setup',
                        title: 'Empty Obol Slots',
                        text: `${emptySlots} empty slots`,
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
        id: 'player.worship.charge-full',
        name: 'Worship charge full',
        scope: 'player',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-3/worship',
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
                    alerts.push({
                        id: `player.worship.charge-full:${player.playerID}`,
                        ruleId: 'player.worship.charge-full',
                        type: AlertType.Worship,
                        scope: 'player',
                        severity: 'warning',
                        group: 'capacity',
                        title: 'Worship is Full',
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
        scope: 'player',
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
                            severity: 'info',
                            group: 'daily-reset',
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
        scope: 'player',
        defaultSeverity: 'critical',
        group: 'character-setup',
        targetRoute: '/world-3/prayers',
        threshold: {
            key: 'maxAfkHours',
            label: 'Maximum AFK hours',
            unit: 'hours',
            defaultValue: 10,
            min: 1,
        },
        evaluate: (ctx) => {
            const prayers = ctx.accountData.get('prayers') as Prayer[] | undefined;
            const unendingEnergy = prayers?.[2];
            if (!unendingEnergy) return [];

            const maxAfkHours = ctx.getThreshold('player.prayer.unending-energy-overcap', 10);
            const maxAfkSeconds = maxAfkHours * 60 * 60;
            const alerts: AlertInstance[] = [];
            for (const player of getPlayers(ctx)) {
                if (player.activePrayers.includes(2) && player.afkFor > maxAfkSeconds) {
                    alerts.push({
                        id: `player.prayer.unending-energy-overcap:${player.playerID}`,
                        ruleId: 'player.prayer.unending-energy-overcap',
                        type: AlertType.Prayer,
                        scope: 'player',
                        severity: 'critical',
                        group: 'character-setup',
                        title: `AFK for too long (>${maxAfkHours} hours) with Unending Energy Prayer`,
                        text: '',
                        icon: sizedIcon(unendingEnergy.getImageData()),
                        playerId: player.playerID,
                        player,
                        dedupeKey: `player.prayer.unending-energy-overcap:${player.playerID}`,
                        targetRoute: '/world-3/prayers',
                    });
                }
            }
            return alerts;
        },
    },
];
