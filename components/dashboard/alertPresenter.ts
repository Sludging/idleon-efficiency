import {
    AlertType,
    type AlertInstance,
    type AlertSeverity,
    type AlertTier,
    type AlertWorld,
} from '../../data/domain/alerts';
import { SALT_DISPLAY_NAMES } from '../../data/domain/alerts/rules/globalRules';
import { AFKTypeEnum } from '../../data/domain/enum/aFKTypeEnum';
import type { ImageData } from '../../data/domain/imageData';
import { Player } from '../../data/domain/player';
import { commaNotation, notateNumber } from '../../data/utility';

export interface LedgerSubItem {
    key: string;
    label: string;
    detail?: string;
    icon?: ImageData;
    targetRoute?: string;
    muteKey?: string;
}

export interface LedgerEntry {
    key: string;
    ruleId: string;
    tier: AlertTier;
    severity: AlertSeverity;
    world: AlertWorld;
    headline: string;
    detail?: string;
    metric?: string;
    icon?: ImageData;
    fallbackIconType?: AlertType;
    targetRoute?: string;
    muteKey?: string;
    muteRuleId?: string;
    /** Canonical rule name used when rendering "Hide all <label> alerts" (distinct from a single item headline). */
    muteRuleLabel?: string;
    items: LedgerSubItem[];
}

export interface CharacterIssueItem {
    key: string;
    dedupeKey: string;
    label: string;
    detail?: string;
    severity: AlertSeverity;
    tier: AlertTier;
    targetRoute?: string;
    icon?: ImageData;
    fallbackIconType?: AlertType;
}

export interface CharacterLedgerGroup {
    playerId: number;
    playerName: string;
    player?: Player;
    wastingCount: number;
    readyCount: number;
    items: CharacterIssueItem[];
}

const SEVERITY_RANK: Record<AlertSeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
};

function summarizeList(values: readonly string[], maxShown: number = 3): string | undefined {
    const unique = Array.from(new Set(values.map(v => v.trim()).filter(Boolean)));
    if (unique.length === 0) return undefined;
    if (unique.length <= maxShown) return unique.join(', ');
    return `${unique.slice(0, maxShown).join(', ')} +${unique.length - maxShown}`;
}

function stripPeriod(value: string): string {
    return value.trim().replace(/\.$/, '');
}

function formatSaltRate(rawDetail?: string): string | undefined {
    if (!rawDetail) return undefined;
    const match = rawDetail.match(/^(-?\d+(?:\.\d+)?)\/hr$/);
    if (!match) return rawDetail;
    const rate = Number(match[1]);
    if (!Number.isFinite(rate)) return rawDetail;
    const sign = rate < 0 ? '-' : '';
    return `${sign}${notateNumber(Math.abs(rate), 'Small')}/hr`;
}

function extractAnvilInfo(text: string): { product: string; atCap: boolean; timeRemaining?: string } {
    const capMatch = text.match(/^(.+?)\s+production is at capacity/i);
    if (capMatch) {
        return { product: capMatch[1].trim(), atCap: true };
    }
    const warningMatch = text.match(/^(.+?)\s+production hits capacity in\s+(.+)$/i);
    if (warningMatch) {
        return {
            product: warningMatch[1].trim(),
            atCap: false,
            timeRemaining: stripPeriod(warningMatch[2]),
        };
    }
    return { product: stripPeriod(text), atCap: true };
}

function shortenPlayerAlert(alert: AlertInstance): { label: string; detail?: string } {
    switch (alert.ruleId) {
        case 'player.anvil.capacity': {
            const info = extractAnvilInfo(alert.text);
            if (info.atCap) {
                return { label: 'Anvil full', detail: info.product };
            }
            return {
                label: 'Anvil nearing cap',
                detail: info.timeRemaining ? `${info.product} (${info.timeRemaining})` : info.product,
            };
        }
        case 'player.anvil.unused-hammer':
            return { label: 'Unused anvil hammer' };
        case 'player.cards.passive-equipped':
            return { label: 'Passive cards equipped' };
        case 'player.card-set.suboptimal': {
            const setText = alert.text.replace(/\s+isn't optimal.*$/i, '').trim();
            return { label: 'Suboptimal card set', detail: setText || undefined };
        }
        case 'player.divinity.meditation-style': {
            const styleMatch = alert.text.match(/use\s+([A-Za-z]+)\s+style/i);
            return {
                label: 'Meditation style',
                detail: styleMatch ? `Use ${styleMatch[1]}` : stripPeriod(alert.text),
            };
        }
        case 'player.activity.idle':
            return { label: 'Idle' };
        case 'player.obols.empty-slots':
            return { label: 'Empty obol slots', detail: alert.count ? `${alert.count} empty` : stripPeriod(alert.text) };
        case 'player.traps.missing':
            return { label: 'Missing traps', detail: alert.count ? `${alert.count} empty` : stripPeriod(alert.text) };
        case 'player.worship.charge-full':
            return { label: alert.title === 'Worship is Full' ? 'Worship full' : alert.title };
        case 'player.talent.cooldown-ready':
            return { label: alert.title.replace(/\s+is ready$/i, '').trim() || alert.title, detail: 'Ready' };
        case 'player.prayer.unending-energy-overcap':
            return { label: 'Unending Energy overcap' };
        default:
            return { label: stripPeriod(alert.title), detail: alert.text ? stripPeriod(alert.text) : undefined };
    }
}

function formatGroupedPlayerRule(ruleId: string, alerts: readonly AlertInstance[]): LedgerEntry {
    const first = alerts[0];
    const highestSeverity = alerts.reduce<AlertSeverity>(
        (best, item) => (SEVERITY_RANK[item.severity] < SEVERITY_RANK[best] ? item.severity : best),
        first.severity,
    );
    const charNames = alerts.map(item => item.player?.playerName ?? `Character ${(item.playerId ?? 0) + 1}`);
    const uniqueCharCount = new Set(alerts.map(item => item.playerId ?? item.dedupeKey)).size;

    const items: LedgerSubItem[] = alerts.map(alert => {
        const short = shortenPlayerAlert(alert);
        const charName = alert.player?.playerName ?? `Character ${(alert.playerId ?? 0) + 1}`;
        return {
            key: alert.dedupeKey,
            label: charName,
            detail: ruleId === 'player.talent.cooldown-ready' ? short.label : short.detail,
            icon: alert.player?.getClassImageData(),
            targetRoute: alert.targetRoute,
            muteKey: alert.dedupeKey,
        };
    });

    const single = alerts.length === 1;
    const charCountMetric = `${uniqueCharCount} ${uniqueCharCount === 1 ? 'char' : 'chars'}`;

    let headline = stripPeriod(first.title);
    let detail: string | undefined = summarizeList(charNames);
    let metric: string | undefined = single ? undefined : charCountMetric;

    switch (ruleId) {
        case 'player.anvil.capacity': {
            const infos = alerts.map(item => extractAnvilInfo(item.text));
            const allAtCap = infos.every(info => info.atCap);
            const noneAtCap = infos.every(info => !info.atCap);
            headline = allAtCap
                ? 'Anvil full'
                : noneAtCap
                    ? 'Anvil nearing cap'
                    : 'Anvil full / nearing cap';
            const productLabels = infos.map(info => (
                !info.atCap && info.timeRemaining ? `${info.product} (${info.timeRemaining})` : info.product
            ));
            detail = single
                ? productLabels[0]
                : summarizeList(productLabels, 3);
            metric = single ? charNames[0] : `${uniqueCharCount} chars`;
            break;
        }
        case 'player.anvil.unused-hammer':
            headline = 'Unused anvil hammer';
            if (single) {
                detail = undefined;
                metric = charNames[0];
            }
            break;
        case 'player.cards.passive-equipped':
            headline = 'Passive cards equipped';
            if (single) {
                detail = undefined;
                metric = charNames[0];
            }
            break;
        case 'player.card-set.suboptimal':
            headline = 'Suboptimal card set';
            if (single) {
                const short = shortenPlayerAlert(first);
                detail = short.detail;
                metric = charNames[0];
            }
            break;
        case 'player.divinity.meditation-style':
            headline = 'Meditation style';
            if (single) {
                const short = shortenPlayerAlert(first);
                detail = short.detail;
                metric = charNames[0];
            }
            break;
        case 'player.activity.idle':
            headline = single ? 'Character idle' : 'Idle characters';
            if (single) {
                detail = undefined;
                metric = charNames[0];
            }
            break;
        case 'player.obols.empty-slots': {
            headline = 'Empty obol slots';
            const totalEmpty = alerts.reduce((sum, item) => sum + (item.count ?? 0), 0);
            if (single) {
                detail = charNames[0];
                metric = totalEmpty > 0 ? `${totalEmpty} empty` : undefined;
            } else {
                metric = charCountMetric;
            }
            break;
        }
        case 'player.traps.missing': {
            headline = 'Missing traps';
            const totalMissing = alerts.reduce((sum, item) => sum + (item.count ?? 0), 0);
            if (single) {
                detail = charNames[0];
                metric = totalMissing > 0 ? `${totalMissing} empty` : undefined;
            } else {
                metric = charCountMetric;
            }
            break;
        }
        case 'player.worship.charge-full':
            headline = 'Worship charge';
            if (single) {
                headline = first.title === 'Worship is Full' ? 'Worship full' : first.title;
                detail = undefined;
                metric = charNames[0];
            }
            break;
        case 'player.talent.cooldown-ready': {
            headline = 'Talent cooldowns ready';
            const talentNames = alerts.map(item => item.title.replace(/\s+is ready$/i, '').trim());
            detail = single ? talentNames[0] : summarizeList(talentNames, 3);
            metric = single ? charNames[0] : `${alerts.length} ready`;
            break;
        }
        case 'player.prayer.unending-energy-overcap':
            headline = 'Unending Energy overcap';
            if (single) {
                detail = undefined;
                metric = charNames[0];
            }
            break;
        default:
            break;
    }

    const resolvedIcon = first.icon ?? (
        ruleId === 'player.activity.idle'
            ? Player.getActivityIcon(AFKTypeEnum.Nothing)
            : undefined
    );

    const ruleLabels: Readonly<Record<string, string>> = {
        'player.anvil.capacity': 'Anvil capacity',
        'player.anvil.unused-hammer': 'Unused anvil hammer',
        'player.cards.passive-equipped': 'Passive cards equipped',
        'player.card-set.suboptimal': 'Suboptimal card set',
        'player.divinity.meditation-style': 'Meditation style',
        'player.activity.idle': 'Idle character',
        'player.obols.empty-slots': 'Empty obol slots',
        'player.traps.missing': 'Missing traps',
        'player.worship.charge-full': 'Worship charge',
        'player.talent.cooldown-ready': 'Talent cooldowns',
        'player.prayer.unending-energy-overcap': 'Unending Energy overcap',
    };

    return {
        key: single ? first.dedupeKey : `group:${ruleId}`,
        ruleId,
        tier: first.tier,
        severity: highestSeverity,
        world: first.world ?? 'Account',
        headline,
        detail,
        metric,
        icon: resolvedIcon,
        fallbackIconType: first.type,
        targetRoute: first.targetRoute,
        muteKey: single ? first.dedupeKey : undefined,
        muteRuleId: ruleId,
        muteRuleLabel: ruleLabels[ruleId] ?? headline,
        items: single ? [] : items,
    };
}

function formatGroupedRefineryRankUp(alerts: readonly AlertInstance[]): LedgerEntry {
    const first = alerts[0];
    const salts = alerts.map(alert => {
        const saltCode = alert.dedupeKey.split(':')[1] ?? '';
        const displayName = SALT_DISPLAY_NAMES[saltCode] ?? alert.title.replace(/\s+is ready for rank up\.?$/i, '');
        return { alert, displayName };
    });

    const single = alerts.length === 1;
    return {
        key: single ? first.dedupeKey : 'group:global.refinery.salt-rank-up',
        ruleId: 'global.refinery.salt-rank-up',
        tier: first.tier,
        severity: first.severity,
        world: first.world ?? 'Account',
        headline: single ? `${salts[0].displayName} rank-up` : 'Refinery rank-ups',
        detail: single ? undefined : summarizeList(salts.map(s => s.displayName), 4),
        metric: single ? 'Ready' : `${alerts.length} salts`,
        icon: first.icon,
        fallbackIconType: first.type,
        targetRoute: first.targetRoute,
        muteKey: single ? first.dedupeKey : undefined,
        muteRuleId: 'global.refinery.salt-rank-up',
        muteRuleLabel: 'Refinery rank-ups',
        items: single
            ? []
            : salts.map(({ alert, displayName }) => ({
                key: alert.dedupeKey,
                label: displayName,
                detail: 'Rank cap reached',
                icon: alert.icon,
                targetRoute: alert.targetRoute,
                muteKey: alert.dedupeKey,
            })),
    };
}

function formatGlobalAlert(alert: AlertInstance): LedgerEntry {
    const breakdownItems: LedgerSubItem[] = (alert.breakdown ?? []).map((item, index) => ({
        key: `${alert.dedupeKey}:bd:${index}`,
        label: item.label,
        detail: alert.ruleId === 'global.refinery.salt-starvation' ? formatSaltRate(item.detail) : item.detail,
        icon: item.icon,
    }));

    let headline = stripPeriod(alert.title);
    let detail: string | undefined;
    let metric: string | undefined;
    let items: LedgerSubItem[] = breakdownItems;

    switch (alert.ruleId) {
        case 'global.account.boss-keys-capped': {
            const totalKeysMatch = alert.text.match(/^(\d[\d,.]*[KMBT]?)\s+keys/i);
            headline = alert.severity === 'critical' ? 'Boss keys at pickup cap' : 'Boss keys ready';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = totalKeysMatch ? `${totalKeysMatch[1]} keys` : `${alert.count ?? breakdownItems.length} types`;
            break;
        }
        case 'global.worship.charge-overflow':
            headline = 'Worship charge overflowing';
            metric = 'Overflow';
            break;
        case 'global.refinery.salt-starvation':
            headline = 'Refinery salt draining';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = breakdownItems.length === 1
                ? breakdownItems[0].detail
                : `${alert.count ?? breakdownItems.length} salts`;
            if (breakdownItems.length <= 1) items = [];
            break;
        case 'global.refinery.missing-materials':
            headline = 'Refinery out of materials';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} stalled`;
            if (breakdownItems.length <= 1) items = [];
            break;
        case 'global.islands.crystal-cliff':
            headline = alert.severity === 'critical' ? 'Crystal Island past peak' : 'Crystal Island at 13d peak';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${alert.count}d` : 'Claim';
            items = [];
            break;
        case 'global.islands.trash-cap':
            headline = 'Trash Island capped';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${alert.count}d` : 'Capped';
            items = [];
            break;
        case 'global.stamps.gilded-atom-ready':
            headline = 'Gilded Stamp + 90% Atom';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${commaNotation(alert.count)} gilded` : 'Ready';
            items = [];
            break;
        case 'global.alchemy.sigils-ready':
            headline = 'Alchemy Sigils ready';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.cooking.ribbons-shelf-full':
            headline = 'Cooking Ribbon shelf full';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${alert.count}/28` : 'Full';
            items = [];
            break;
        case 'global.cooking.mastery-points':
            headline = 'Cooking Mastery points';
            detail = summarizeList(breakdownItems.map(item => `${item.label} (${item.detail ?? ''})`.trim()), 2);
            metric = `${commaNotation(alert.count ?? 0)} unspent`;
            items = [];
            break;
        case 'global.breeding.eggs-full':
            headline = 'Breeding egg nest full';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = 'Full';
            items = [];
            break;
        case 'global.players.maestro-right-hand':
            headline = 'Maestro Right Hand';
            detail = summarizeList(
                breakdownItems.map(item => {
                    const who = item.detail?.split(' vs ')[0]?.trim();
                    return who ? `${item.label} (${who})` : item.label;
                }),
                3,
            );
            metric = `${alert.count ?? breakdownItems.length} ${(alert.count ?? breakdownItems.length) === 1 ? 'skill' : 'skills'}`;
            break;
        case 'global.alchemy.liquid-full':
            headline = alert.title.includes('>=') ? 'Alchemy liquids high' : 'Alchemy liquids full';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = alert.title.includes('>=')
                ? `${alert.count ?? breakdownItems.length} ready`
                : `${alert.count ?? breakdownItems.length} full`;
            break;
        case 'global.traps.ready':
            headline = 'Traps ready';
            detail = breakdownItems.length > 0
                ? `${breakdownItems.length} ${breakdownItems.length === 1 ? 'character' : 'characters'}`
                : undefined;
            metric = alert.count !== undefined ? `${commaNotation(alert.count)} traps` : 'Ready';
            break;
        case 'global.arcade.balls-capped': {
            headline = 'Arcade balls capped';
            const ratioMatch = alert.text.match(/(\d+\s*\/\s*\d+)/);
            metric = ratioMatch ? ratioMatch[1] : `${alert.count ?? ''} capped`.trim();
            items = [];
            break;
        }
        case 'global.construction.buildings-finished':
            headline = 'Construction finished';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.account.library-books-ready':
            headline = 'Library books';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${commaNotation(alert.count)} books` : 'Ready';
            items = [];
            break;
        case 'global.equinox.food-lust-capped':
            headline = 'Food Lust capped';
            metric = 'Upgrade meal';
            items = [];
            break;
        case 'global.equinox.bar-full':
            headline = 'Equinox bar full';
            metric = 'Upgrade ready';
            items = [];
            break;
        case 'global.slab.owned-missing':
            headline = 'Owned items missing from Slab';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} items`;
            break;
        case 'global.statues.onyx-ready':
            headline = 'Onyx statue upgrade ready';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.statues.zenith-ready':
            headline = 'Zenith statue upgrade ready';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.farming.crops-ready': {
            if (alert.tier === 'wasting') {
                headline = 'Farming crops grown';
                detail = 'Harvest (Overgrowth not unlocked yet)';
                metric = alert.count !== undefined ? `${alert.count} plots` : 'Ready';
                items = [];
                break;
            }
            headline = alert.title.includes('OG ') ? 'Farming Overgrowth ready' : 'Farming crops grown';
            const ogItem = breakdownItems.find(item => item.label.toLowerCase().includes('overgrowth'));
            detail = ogItem?.detail ? `Up to ${ogItem.detail}` : undefined;
            metric = alert.count !== undefined ? `${alert.count} plots` : 'Ready';
            items = [];
            break;
        }
        case 'global.farming.empty-plots':
            headline = 'Empty Farming plots';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${alert.count} empty` : 'Empty';
            items = [];
            break;
        case 'global.summoning.familiar-affordable':
            headline = 'Summoning familiar';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = 'Affordable';
            items = [];
            break;
        case 'global.sailing.ender-captain':
            headline = 'Ender Captain in shop';
            detail = summarizeList(breakdownItems.map(item => item.label), 2);
            metric = `${alert.count ?? 1} available`;
            break;
        case 'global.hat-rack.pending-deposits':
            headline = 'Hat Rack deposits';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} hats`;
            break;
        case 'global.hole.well-full':
            headline = 'Hole well full';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} full`;
            break;
        case 'global.hole.jars-full':
            headline = 'Hole Jars board full';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${alert.count}/120` : 'Full';
            items = [];
            break;
        case 'global.hole.harp-ready':
            headline = 'Hole Harp charged';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${notateNumber(alert.count, 'Small')}%` : 'Ready';
            items = [];
            break;
        case 'global.hole.studies-ready':
            headline = 'Hole studies ready';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.hole.villagers-ready':
            headline = 'Hole villager level-ups';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.hole.monuments-ready':
            headline = alert.tier === 'wasting' ? 'Hole monuments past cap' : 'Hole monuments ready';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = alert.tier === 'wasting'
                ? `${alert.count ?? breakdownItems.length} capped`
                : `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.hole.bell-ready':
            headline = 'Hole bell ready';
            detail = summarizeList(breakdownItems.map(item => item.label), 4) ?? (alert.text ? stripPeriod(alert.text) : undefined);
            metric = `${alert.count ?? (breakdownItems.length || 1)} ready`;
            break;
        case 'global.hole.majik-points':
            headline = 'Hole Majik points';
            detail = summarizeList(breakdownItems.map(item => `${item.label} ${item.detail ?? ''}`.trim()), 3);
            metric = `${commaNotation(alert.count ?? 0)} unspent`;
            break;
        case 'global.gaming.garden-full':
            headline = 'Gaming garden full';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${alert.count} sprouts` : 'Full';
            items = [];
            break;
        case 'global.gaming.logbook-ready':
            headline = 'Gaming Logbook';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = 'Ready';
            items = [];
            break;
        case 'global.emperor.attempts-capped':
            headline = alert.severity === 'critical' ? 'Emperor attempts capped' : 'Emperor overflow warning';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `${commaNotation(alert.count)} ready` : 'Capped';
            items = [];
            break;
        case 'global.sneaking.beanstalk-ready':
            headline = 'Beanstalk golden food';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.royal-armory.ready':
            headline = 'Outpost node depleted';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ${(alert.count ?? breakdownItems.length) === 1 ? 'outpost' : 'outposts'}`;
            break;
        case 'global.sushi.fuel-full':
            headline = 'Sushi fuel full';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = 'Full';
            items = [];
            break;
        case 'global.gallery.pending-deposits':
            headline = 'Gallery deposits';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} items`;
            break;
        case 'global.sushi.knowledge-ready': {
            headline = 'Sushi Knowledge ready';
            const readyNames = summarizeList(breakdownItems.map(item => item.label), 3);
            detail = readyNames ? `Open Bonus tab · ${readyNames}` : 'Open Sushi Station Bonus tab';
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        }
        case 'global.menagerie.missions-ready':
            headline = 'Menagerie missions';
            detail = summarizeList(breakdownItems.map(item => item.label), 2);
            metric = `${alert.count ?? breakdownItems.length} ready`;
            break;
        case 'global.menagerie.unplaced-resources':
            headline = 'Menagerie resources';
            detail = summarizeList(breakdownItems.map(item => `${item.label} (${item.detail ?? ''})`.trim()), 3);
            metric = `${commaNotation(alert.count ?? 0)} unplaced`;
            break;
        case 'global.clamworks.ready':
            headline = 'Clamworks ready';
            detail = summarizeList(breakdownItems.map(item => `${item.label}: ${item.detail ?? ''}`.trim()), 2);
            metric = 'Ready';
            break;
        case 'global.farming.land-rank-points':
            headline = 'Farming Land Rank points';
            metric = `${commaNotation(alert.count ?? 0)} unspent`;
            items = [];
            break;
        case 'global.summoning.unplaced-doublers':
            headline = 'Summoning doublers';
            metric = `${commaNotation(alert.count ?? 0)} unplaced`;
            items = [];
            break;
        case 'global.spelunking.stamina-full':
            headline = alert.title.includes('>=') ? 'Spelunking stamina high' : 'Spelunking stamina full';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} ${(alert.count ?? breakdownItems.length) === 1 ? 'char' : 'chars'}`;
            break;
        case 'global.research.grid-points':
            headline = 'Research Grid points';
            metric = `${commaNotation(alert.count ?? 0)} unspent`;
            items = [];
            break;
        case 'global.research.unplaced-lenses':
            headline = 'Research Lenses';
            metric = `${commaNotation(alert.count ?? 0)} unplaced`;
            items = [];
            break;
        case 'global.legend-talents.unspent-points':
            headline = 'Legend Talent points';
            metric = `${commaNotation(alert.count ?? 0)} unspent`;
            items = [];
            break;
        case 'global.zenith.undeposited-clusters':
            headline = 'Zenith Clusters';
            detail = summarizeList(breakdownItems.map(item => `${item.label} ${item.detail ?? ''}`.trim()), 3);
            metric = alert.count !== undefined ? `${notateNumber(alert.count, 'Small')} ready` : 'Deposit';
            break;
        case 'global.sushi.unplaced-doublers':
            headline = 'Sushi doublers';
            metric = `${alert.count ?? 0} unplaced`;
            items = [];
            break;
        case 'global.minehead.unplaced-doublers':
            headline = 'Minehead doublers';
            metric = `${alert.count ?? 0} unplaced`;
            items = [];
            break;
        case 'global.button.task-ready':
            headline = 'The Button ready';
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? `Press #${alert.count}` : 'Ready';
            items = [];
            break;
        case 'global.glimbo.trades-affordable':
            headline = 'Glimbo trades';
            detail = summarizeList(breakdownItems.map(item => item.label), 3);
            metric = `${alert.count ?? breakdownItems.length} affordable`;
            break;
        default:
            detail = alert.text ? stripPeriod(alert.text) : undefined;
            metric = alert.count !== undefined ? commaNotation(alert.count) : undefined;
            break;
    }

    return {
        key: alert.dedupeKey,
        ruleId: alert.ruleId,
        tier: alert.tier,
        severity: alert.severity,
        world: alert.world ?? 'Account',
        headline,
        detail,
        metric,
        icon: alert.icon,
        fallbackIconType: alert.type,
        targetRoute: alert.targetRoute,
        muteKey: alert.dedupeKey,
        muteRuleId: alert.dedupeKey !== alert.ruleId ? alert.ruleId : undefined,
        muteRuleLabel: alert.ruleId === 'global.hole.monuments-ready' ? 'Hole monuments' : undefined,
        items,
    };
}

/**
 * Groups multi-instance alerts (such as per-character Anvil/Card alerts and multi-salt
 * Refinery rank-ups) into concise, non-redundant ledger entries with expandable breakdowns.
 */
export function buildLedgerEntries(alerts: readonly AlertInstance[]): LedgerEntry[] {
    const entries: LedgerEntry[] = [];
    const groupedBuckets = new Map<string, AlertInstance[]>();
    const bucketOrder: string[] = [];

    for (const alert of alerts) {
        const shouldGroup = alert.scope === 'player' || alert.ruleId === 'global.refinery.salt-rank-up';
        if (shouldGroup) {
            const bucketKey = `${alert.tier}:${alert.ruleId}`;
            const existing = groupedBuckets.get(bucketKey);
            if (existing) {
                existing.push(alert);
            } else {
                groupedBuckets.set(bucketKey, [alert]);
                bucketOrder.push(bucketKey);
            }
        } else {
            const directKey = `single:${alert.dedupeKey}`;
            groupedBuckets.set(directKey, [alert]);
            bucketOrder.push(directKey);
        }
    }

    for (const bucketKey of bucketOrder) {
        const bucket = groupedBuckets.get(bucketKey);
        if (!bucket || bucket.length === 0) continue;

        if (bucketKey.startsWith('single:')) {
            entries.push(formatGlobalAlert(bucket[0]));
        } else if (bucket[0].ruleId === 'global.refinery.salt-rank-up') {
            entries.push(formatGroupedRefineryRankUp(bucket));
        } else {
            entries.push(formatGroupedPlayerRule(bucket[0].ruleId, bucket));
        }
    }

    return entries;
}

/**
 * Groups player-scoped alerts by character for the "By Character" tab.
 */
export function buildCharacterLedger(alerts: readonly AlertInstance[]): CharacterLedgerGroup[] {
    const map = new Map<number, CharacterLedgerGroup>();

    for (const alert of alerts) {
        if (alert.scope !== 'player' || alert.playerId === undefined) continue;
        let group = map.get(alert.playerId);
        if (!group) {
            group = {
                playerId: alert.playerId,
                playerName: alert.player?.playerName ?? `Character ${alert.playerId + 1}`,
                player: alert.player,
                wastingCount: 0,
                readyCount: 0,
                items: [],
            };
            map.set(alert.playerId, group);
        }
        const short = shortenPlayerAlert(alert);
        if (alert.tier === 'wasting') group.wastingCount += 1;
        else group.readyCount += 1;

        group.items.push({
            key: alert.dedupeKey,
            dedupeKey: alert.dedupeKey,
            label: short.label,
            detail: short.detail,
            severity: alert.severity,
            tier: alert.tier,
            targetRoute: alert.targetRoute,
            icon: alert.icon ?? (
                alert.ruleId === 'player.activity.idle'
                    ? Player.getActivityIcon(AFKTypeEnum.Nothing)
                    : undefined
            ),
            fallbackIconType: alert.type,
        });
    }

    return Array.from(map.values()).sort((left, right) => left.playerId - right.playerId);
}
