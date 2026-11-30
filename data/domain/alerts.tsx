import { Domain, RawData } from "./base/domain";
import { Item } from "./items";
import { evaluateAlerts } from "./alerts/registry";
import type { AlertInstance, AlertType } from "./alerts/types";

export {
    AlertType,
    DEFAULT_ALERT_PREFERENCES,
    cloneDefaultAlertPreferences,
    type AccountProgressionContext,
    type AlertBreakdownItem,
    type AlertEvaluationResult,
    type AlertGroup,
    type AlertInstance,
    type AlertPreferences,
    type AlertRule,
    type AlertRuleContext,
    type AlertScope,
    type AlertSeverity,
    type AlertThresholdSpec,
    type AlertTier,
    type AlertWorld,
    type ResetCadence,
    type ResetLedgerItem,
    type ResetStatus,
} from "./alerts/types";
export { DEFAULT_ALERT_RULES, describeMutedAlertKey, evaluateAlerts } from "./alerts/registry";
export { deriveAccountProgression } from "./alerts/progression";
export { deriveResetLedger, formatResetCountdown } from "./alerts/resets";

export class Alerts extends Domain {
    allAlerts: AlertInstance[] = [];
    playerAlerts: Record<number, AlertInstance[]> = {};
    generalAlerts: AlertInstance[] = [];
    wastingAlerts: AlertInstance[] = [];
    readyAlerts: AlertInstance[] = [];

    getPlayerAlertsOfType = (playerID: number, alertType: AlertType | string): AlertInstance[] => {
        return this.playerAlerts[playerID]?.filter(alert => alert.type === alertType) ?? [];
    };

    getRawKeys(): RawData[] {
        return [];
    }

    init(_allItems: Item[], _charCount: number) {
        return this;
    }

    parse(_: Map<string, any>): void {
        return;
    }
}

export const updateAlerts = (data: Map<string, any>): Alerts => {
    const alerts = data.get("alerts") as Alerts;
    const evaluated = evaluateAlerts(data);

    // Replace all derived alert collections so stale characters never survive across saves.
    alerts.allAlerts = evaluated.allAlerts;
    alerts.generalAlerts = evaluated.generalAlerts;
    alerts.playerAlerts = evaluated.playerAlerts;
    alerts.wastingAlerts = evaluated.wastingAlerts;
    alerts.readyAlerts = evaluated.readyAlerts;

    return alerts;
};
