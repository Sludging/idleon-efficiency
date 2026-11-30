import { deriveAccountProgression } from './progression';
import { GLOBAL_ALERT_RULES } from './rules/globalRules';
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
];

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

    for (const alert of emitted) {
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
    };
}
