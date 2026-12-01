import { initTalentTreeRepo } from '../data/TalentTreeRepo';
import type { Item } from '../items';
import type { Player } from '../player';
import type { AnvilWrapper } from '../world-1/anvil';
import { deriveAccountProgression } from './progression';
import { GLOBAL_ALERT_RULES, SALT_DISPLAY_NAMES } from './rules/globalRules';
import { MODERN_WORLD_ALERT_RULES } from './rules/modernWorldRules';
import { PLAYER_ALERT_RULES } from './rules/playerRules';
import type {
    AlertEvaluationResult,
    AlertGroup,
    AlertInstance,
    AlertPreferences,
    AlertRule,
    AlertRuleContext,
    AlertSeverity,
} from './types';

export const DEFAULT_ALERT_RULES: readonly AlertRule[] = [
    ...PLAYER_ALERT_RULES,
    ...GLOBAL_ALERT_RULES,
    ...MODERN_WORLD_ALERT_RULES,
];

let cachedTalentNamesByIndex: Map<number, string> | undefined;

function getTalentNameByIndex(skillIndex: number, players: readonly Player[]): string | undefined {
    for (const player of players) {
        const match = player.talents?.find(talent => talent.skillIndex === skillIndex);
        if (match?.name) return match.name;
    }
    if (!cachedTalentNamesByIndex) {
        cachedTalentNamesByIndex = new Map<number, string>();
        for (const tree of initTalentTreeRepo()) {
            for (const talent of Object.values(tree.data.talents)) {
                if (talent && typeof talent.skillIndex === 'number' && talent.name) {
                    cachedTalentNamesByIndex.set(talent.skillIndex, talent.name);
                }
            }
        }
    }
    return cachedTalentNamesByIndex.get(skillIndex);
}

function getItemDisplayName(internalName: string, accountData: Map<string, any>, playerId?: number): string | undefined {
    if (playerId !== undefined) {
        const anvil = accountData.get('anvil') as AnvilWrapper | undefined;
        const production = anvil?.playerAnvils?.[playerId]?.production;
        const product = production?.find(entry => entry.data?.item === internalName);
        if (product?.displayName) return product.displayName;
    }
    const items = accountData.get('itemsData') as Item[] | undefined;
    const item = items?.find(entry => entry.internalName === internalName);
    if (item?.displayName) return item.displayName;
    return SALT_DISPLAY_NAMES[internalName];
}

export function describeMutedAlertKey(
    dedupeKey: string,
    accountData: Map<string, any>,
    playersOverride?: readonly Player[],
    rules: readonly AlertRule[] = DEFAULT_ALERT_RULES,
): { primary: string; secondary?: string } {
    const parts = dedupeKey.split(':');
    const rule = rules.find(candidate => candidate.id === parts[0]);
    if (!rule) {
        return { primary: dedupeKey };
    }

    const players = playersOverride ?? ((accountData.get('players') as Player[] | undefined) ?? []);

    if (rule.scope === 'player' && parts.length >= 2) {
        const playerId = Number(parts[1]);
        const player = Number.isInteger(playerId)
            ? players.find(candidate => candidate.playerID === playerId)
            : undefined;
        const playerName = Number.isInteger(playerId)
            ? (player?.playerName ?? `Character ${playerId + 1}`)
            : parts[1];
        const rawSuffix = parts.slice(2).join(':');
        let resolvedSuffix: string | undefined = rawSuffix || undefined;

        if (rawSuffix) {
            if (rule.id === 'player.anvil.capacity') {
                resolvedSuffix = getItemDisplayName(rawSuffix, accountData, Number.isInteger(playerId) ? playerId : undefined) ?? rawSuffix;
            } else if (rule.id === 'player.talent.cooldown-ready') {
                const skillIndex = Number(rawSuffix);
                if (Number.isInteger(skillIndex)) {
                    resolvedSuffix = getTalentNameByIndex(skillIndex, player ? [player, ...players] : players) ?? `Talent #${skillIndex}`;
                }
            }
        }

        return {
            primary: `${rule.name} — ${playerName}`,
            secondary: resolvedSuffix,
        };
    }

    const rawSuffix = parts.slice(1).join(':');
    let resolvedSuffix: string | undefined = rawSuffix || undefined;
    if (rawSuffix && rule.id === 'global.refinery.salt-rank-up') {
        resolvedSuffix = SALT_DISPLAY_NAMES[rawSuffix] ?? getItemDisplayName(rawSuffix, accountData) ?? rawSuffix;
    } else if (rawSuffix === 'wasting' && rule.id === 'global.hole.monuments-ready') {
        resolvedSuffix = 'Past linear multi cap';
    }

    return {
        primary: rule.name,
        secondary: resolvedSuffix,
    };
}

const SEVERITY_ORDER: Record<AlertSeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
};

const GROUP_ORDER: Record<AlertGroup, number> = {
    capacity: 0,
    'daily-reset': 1,
    'character-setup': 2,
    progression: 3,
    economy: 4,
};

/**
 * Evaluates registered alert rules against parsed account data.
 * Pure and preference-aware: omit `preferences` in domain pipelines and pass
 * per-account `AlertPreferences` in UI selectors for live mutes/thresholds/exclusions.
 */
export function evaluateAlerts(
    accountData: Map<string, any>,
    preferences?: AlertPreferences,
    rules: readonly AlertRule[] = DEFAULT_ALERT_RULES,
): AlertEvaluationResult {
    const progression = deriveAccountProgression(accountData);
    const mutedRuleIds = new Set(preferences?.mutedRuleIds ?? []);
    const mutedAlertKeys = new Set(preferences?.mutedAlertKeys ?? []);
    const excludedPlayerIds = new Set(preferences?.excludedPlayerIds ?? []);
    const hideInfoTier = preferences?.hideInfoTier ?? false;

    const ctx: AlertRuleContext = {
        accountData,
        progression,
        preferences,
        getThreshold: (ruleId, fallback) => {
            const override = preferences?.thresholds?.[ruleId];
            return typeof override === 'number' && Number.isFinite(override) ? override : fallback;
        },
        isPlayerExcluded: (playerId) => excludedPlayerIds.has(playerId),
    };

    const ruleOrder = new Map<string, number>();
    rules.forEach((rule, index) => ruleOrder.set(rule.id, index));

    const emitted: AlertInstance[] = [];
    for (const rule of rules) {
        if (mutedRuleIds.has(rule.id)) continue;
        if (rule.isRelevant && !rule.isRelevant(ctx)) continue;

        const ruleAlerts = rule.evaluate(ctx);
        for (const alert of ruleAlerts) {
            if (mutedAlertKeys.has(alert.dedupeKey)) continue;
            if (hideInfoTier && alert.severity === 'info') continue;
            if (alert.scope === 'player' && alert.playerId !== undefined && excludedPlayerIds.has(alert.playerId)) {
                continue;
            }
            emitted.push(alert);
        }
    }

    emitted.sort((left, right) => {
        const severityDiff = SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity];
        if (severityDiff !== 0) return severityDiff;

        const groupDiff = GROUP_ORDER[left.group] - GROUP_ORDER[right.group];
        if (groupDiff !== 0) return groupDiff;

        return (ruleOrder.get(left.ruleId) ?? 0) - (ruleOrder.get(right.ruleId) ?? 0);
    });

    const generalAlerts: AlertInstance[] = [];
    const playerAlerts: Record<number, AlertInstance[]> = {};
    const wastingAlerts: AlertInstance[] = [];
    const readyAlerts: AlertInstance[] = [];

    for (const alert of emitted) {
        if (alert.tier === 'wasting') {
            wastingAlerts.push(alert);
        } else {
            readyAlerts.push(alert);
        }

        if (alert.scope === 'global') {
            generalAlerts.push(alert);
        } else if (alert.playerId !== undefined) {
            if (!playerAlerts[alert.playerId]) {
                playerAlerts[alert.playerId] = [];
            }
            playerAlerts[alert.playerId].push(alert);
        }
    }

    return {
        allAlerts: emitted,
        generalAlerts,
        playerAlerts,
        wastingAlerts,
        readyAlerts,
    };
}
