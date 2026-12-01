export interface AlertPreferences {
    mutedRuleIds: string[];
    mutedAlertKeys: string[];
    excludedPlayerIds: number[];
    thresholds: Record<string, number>;
    hideInfoTier: boolean;
}

export const DEFAULT_ALERT_PREFERENCES: AlertPreferences = {
    mutedRuleIds: [],
    mutedAlertKeys: [],
    excludedPlayerIds: [],
    thresholds: {},
    hideInfoTier: false,
};

export function cloneDefaultAlertPreferences(): AlertPreferences {
    return {
        mutedRuleIds: [],
        mutedAlertKeys: [],
        excludedPlayerIds: [],
        thresholds: {},
        hideInfoTier: false,
    };
}
