import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { changelogData } from '../../data/changelog';
import {
    cloneDefaultAlertPreferences,
    type AlertPreferences,
} from '../../data/domain/alerts/preferences';

export const USER_PREFERENCES_STORAGE_KEY = 'idleon_efficiency_user_preferences';
export const USER_PREFERENCES_SCHEMA_VERSION = 1;

const LEGACY_CHANGELOG_KEY = 'idleon_efficiency_changelog_seen';
const LEGACY_WEIGHT_KEYS: Readonly<Record<string, string>> = {
    compass: 'idleon_efficiency_compass_resource_weights',
    grimoire: 'idleon_efficiency_grimoire_resource_weights',
    tesseract: 'idleon_efficiency_tesseract_resource_weights',
};

export interface AccountPreferences {
    /** Domain key ('compass' | 'grimoire' | 'tesseract' | ...) -> resourceKey -> weight */
    efficiencyWeights: Record<string, Record<string, number>>;
    alerts: AlertPreferences;
    /** Page/table key -> sticky filter key/value map */
    stickyFilters: Record<string, Record<string, unknown>>;
    lastProfileUploadIso?: string;
    /** Marks that one-time legacy localStorage import has run for this account scope. */
    legacyMigrated?: boolean;
}

export interface GlobalPreferences {
    lastSeenChangelogVersion: string | null;
    legacyChangelogMigrated?: boolean;
}

export interface UserPreferencesState {
    hydrated: boolean;
    global: GlobalPreferences;
    byAccount: Record<string, AccountPreferences>;
}

export interface UserPreferencesActions {
    setHydrated: (hydrated: boolean) => void;
    migrateLegacyForAccount: (accountScope: string | null) => void;
    // Global (changelog)
    markChangelogsSeen: () => void;
    hasUnseenChangelogs: () => boolean;
    // Efficiency weights
    getEfficiencyWeights: (
        accountScope: string | null,
        domainKey: string,
        defaults: Record<string, number>,
    ) => Record<string, number>;
    setEfficiencyWeights: (
        accountScope: string | null,
        domainKey: string,
        weights: Record<string, number>,
    ) => void;
    // Alert preferences
    getAlertPreferences: (accountScope: string | null) => AlertPreferences;
    setAlertRuleMuted: (accountScope: string | null, ruleId: string, muted: boolean) => void;
    setAlertKeyMuted: (accountScope: string | null, dedupeKey: string, muted: boolean) => void;
    setAlertPlayerExcluded: (accountScope: string | null, playerId: number, excluded: boolean) => void;
    setAlertThreshold: (accountScope: string | null, ruleId: string, value: number | undefined) => void;
    setHideInfoTier: (accountScope: string | null, hide: boolean) => void;
    resetAlertPreferences: (accountScope: string | null) => void;
    // Sticky filters
    getStickyFilters: <T extends Record<string, unknown>>(
        accountScope: string | null,
        pageKey: string,
        defaults: T,
    ) => T;
    setStickyFilters: (
        accountScope: string | null,
        pageKey: string,
        patch: Record<string, unknown>,
    ) => void;
    // Profile upload timestamp
    getLastProfileUploadIso: (accountScope: string | null) => string | undefined;
    setLastProfileUploadIso: (accountScope: string | null, iso: string) => void;
    // Account lifecycle
    clearAccountPreferences: (accountScope: string) => void;
}

export type UserPreferencesStore = UserPreferencesState & UserPreferencesActions;

type PersistedUserPreferences = Pick<UserPreferencesState, 'global' | 'byAccount'>;

export function createDefaultAccountPreferences(): AccountPreferences {
    return {
        efficiencyWeights: {},
        alerts: cloneDefaultAlertPreferences(),
        stickyFilters: {},
    };
}

export function resolveNumericWeights(
    saved: Record<string, number> | undefined,
    defaults: Record<number, number>,
): Record<number, number> {
    const resolved: Record<number, number> = { ...defaults };
    if (!saved) {
        return resolved;
    }
    for (const [key, value] of Object.entries(saved)) {
        const numericKey = Number(key);
        if (!Number.isNaN(numericKey) && typeof value === 'number' && Number.isFinite(value) && value >= 0) {
            resolved[numericKey] = value;
        }
    }
    return resolved;
}

export function toStringKeyWeights(weights: Record<number, number>): Record<string, number> {
    const converted: Record<string, number> = {};
    for (const [key, value] of Object.entries(weights)) {
        converted[String(key)] = value;
    }
    return converted;
}

export function getLatestChangelogVersion(): string {
    return changelogData.length > 0 ? changelogData[0].version : '';
}

function createSafeBrowserStorage(): StateStorage {
    return {
        getItem: (name: string): string | null => {
            if (typeof window === 'undefined') {
                return null;
            }
            try {
                return window.localStorage.getItem(name);
            } catch {
                return null;
            }
        },
        setItem: (name: string, value: string): void => {
            if (typeof window === 'undefined') {
                return;
            }
            try {
                window.localStorage.setItem(name, value);
            } catch {
                // Ignore quota or privacy-mode storage errors; keep in-memory state working.
            }
        },
        removeItem: (name: string): void => {
            if (typeof window === 'undefined') {
                return;
            }
            try {
                window.localStorage.removeItem(name);
            } catch {
                // Ignore storage errors.
            }
        },
    };
}

function safeReadLegacyKey(storage: StateStorage, key: string): string | null {
    try {
        const value = storage.getItem(key);
        return typeof value === 'string' ? value : null;
    } catch {
        return null;
    }
}

function normalizeWeightsRecord(raw: unknown): Record<string, number> | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return undefined;
    }
    const normalized: Record<string, number> = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
            normalized[key] = value;
        }
    }
    return Object.keys(normalized).length > 0 ? normalized : undefined;
}

function normalizeAccountPreferences(raw: unknown): AccountPreferences {
    const base = createDefaultAccountPreferences();
    if (!raw || typeof raw !== 'object') {
        return base;
    }
    const candidate = raw as Partial<AccountPreferences>;

    const efficiencyWeights: Record<string, Record<string, number>> = {};
    if (candidate.efficiencyWeights && typeof candidate.efficiencyWeights === 'object') {
        for (const [domainKey, weights] of Object.entries(candidate.efficiencyWeights)) {
            const normalized = normalizeWeightsRecord(weights);
            if (normalized) {
                efficiencyWeights[domainKey] = normalized;
            }
        }
    }

    const alerts = cloneDefaultAlertPreferences();
    if (candidate.alerts && typeof candidate.alerts === 'object') {
        if (Array.isArray(candidate.alerts.mutedRuleIds)) {
            alerts.mutedRuleIds = candidate.alerts.mutedRuleIds.filter((id): id is string => typeof id === 'string');
        }
        if (Array.isArray(candidate.alerts.mutedAlertKeys)) {
            alerts.mutedAlertKeys = candidate.alerts.mutedAlertKeys.filter((id): id is string => typeof id === 'string');
        }
        if (Array.isArray(candidate.alerts.excludedPlayerIds)) {
            alerts.excludedPlayerIds = candidate.alerts.excludedPlayerIds.filter((id): id is number => typeof id === 'number' && Number.isFinite(id));
        }
        if (candidate.alerts.thresholds && typeof candidate.alerts.thresholds === 'object') {
            for (const [ruleId, value] of Object.entries(candidate.alerts.thresholds)) {
                if (typeof value === 'number' && Number.isFinite(value)) {
                    alerts.thresholds[ruleId] = value;
                }
            }
        }
        if (typeof candidate.alerts.hideInfoTier === 'boolean') {
            alerts.hideInfoTier = candidate.alerts.hideInfoTier;
        }
    }

    const stickyFilters: Record<string, Record<string, unknown>> = {};
    if (candidate.stickyFilters && typeof candidate.stickyFilters === 'object') {
        for (const [pageKey, filterMap] of Object.entries(candidate.stickyFilters)) {
            if (filterMap && typeof filterMap === 'object' && !Array.isArray(filterMap)) {
                stickyFilters[pageKey] = { ...filterMap };
            }
        }
    }

    return {
        efficiencyWeights,
        alerts,
        stickyFilters,
        lastProfileUploadIso: typeof candidate.lastProfileUploadIso === 'string'
            ? candidate.lastProfileUploadIso
            : undefined,
        legacyMigrated: Boolean(candidate.legacyMigrated),
    };
}

export function migratePersistedUserPreferences(
    persistedState: unknown,
    _version: number,
): PersistedUserPreferences {
    const empty: PersistedUserPreferences = {
        global: { lastSeenChangelogVersion: null },
        byAccount: {},
    };
    if (!persistedState || typeof persistedState !== 'object') {
        return empty;
    }

    const candidate = persistedState as Partial<PersistedUserPreferences>;
    const global: GlobalPreferences = {
        lastSeenChangelogVersion: typeof candidate.global?.lastSeenChangelogVersion === 'string'
            ? candidate.global.lastSeenChangelogVersion
            : null,
        legacyChangelogMigrated: Boolean(candidate.global?.legacyChangelogMigrated),
    };

    const byAccount: Record<string, AccountPreferences> = {};
    if (candidate.byAccount && typeof candidate.byAccount === 'object') {
        for (const [scope, prefs] of Object.entries(candidate.byAccount)) {
            if (scope.length > 0) {
                byAccount[scope] = normalizeAccountPreferences(prefs);
            }
        }
    }

    return { global, byAccount };
}

function updateAccount(
    state: UserPreferencesState,
    accountScope: string | null,
    updater: (current: AccountPreferences) => AccountPreferences,
): Partial<UserPreferencesState> {
    // Public profiles and unauthenticated scopes are ephemeral; never persist writes.
    if (!accountScope) {
        return {};
    }
    const existing = state.byAccount[accountScope] ?? createDefaultAccountPreferences();
    return {
        byAccount: {
            ...state.byAccount,
            [accountScope]: updater(existing),
        },
    };
}

export const createUserPreferencesStore = (
    storage: StateStorage = createSafeBrowserStorage(),
) => {
    return createStore<UserPreferencesStore>()(
        persist(
            (set, get) => ({
                hydrated: false,
                global: {
                    lastSeenChangelogVersion: null,
                },
                byAccount: {},

                setHydrated: (hydrated: boolean) => set({ hydrated }),

                migrateLegacyForAccount: (accountScope: string | null) => {
                    const state = get();
                    let nextGlobal = state.global;
                    let globalChanged = false;

                    if (!state.global.legacyChangelogMigrated) {
                        const legacyVersion = safeReadLegacyKey(storage, LEGACY_CHANGELOG_KEY);
                        nextGlobal = {
                            lastSeenChangelogVersion: state.global.lastSeenChangelogVersion ?? legacyVersion,
                            legacyChangelogMigrated: true,
                        };
                        globalChanged = true;
                    }

                    let nextByAccount = state.byAccount;
                    let accountChanged = false;

                    if (accountScope) {
                        const existing = state.byAccount[accountScope] ?? createDefaultAccountPreferences();
                        if (!existing.legacyMigrated) {
                            const mergedWeights: Record<string, Record<string, number>> = {
                                ...existing.efficiencyWeights,
                            };

                            for (const [domainKey, legacyKey] of Object.entries(LEGACY_WEIGHT_KEYS)) {
                                if (mergedWeights[domainKey]) {
                                    continue;
                                }
                                const raw = safeReadLegacyKey(storage, legacyKey);
                                if (!raw) {
                                    continue;
                                }
                                try {
                                    const parsed = normalizeWeightsRecord(JSON.parse(raw));
                                    if (parsed) {
                                        mergedWeights[domainKey] = parsed;
                                    }
                                } catch {
                                    // Ignore malformed legacy weights.
                                }
                            }

                            const legacyUploadIso = existing.lastProfileUploadIso
                                ?? safeReadLegacyKey(storage, `${accountScope}/last_profile_upload`)
                                ?? undefined;

                            nextByAccount = {
                                ...state.byAccount,
                                [accountScope]: {
                                    ...existing,
                                    efficiencyWeights: mergedWeights,
                                    lastProfileUploadIso: legacyUploadIso,
                                    legacyMigrated: true,
                                },
                            };
                            accountChanged = true;
                        }
                    }

                    if (globalChanged || accountChanged) {
                        set({
                            ...(globalChanged ? { global: nextGlobal } : {}),
                            ...(accountChanged ? { byAccount: nextByAccount } : {}),
                        });
                    }
                },

                markChangelogsSeen: () => {
                    const latestVersion = getLatestChangelogVersion();
                    if (!latestVersion) {
                        return;
                    }
                    set(state => ({
                        global: {
                            ...state.global,
                            lastSeenChangelogVersion: latestVersion,
                            legacyChangelogMigrated: true,
                        },
                    }));
                },

                hasUnseenChangelogs: () => {
                    const { hydrated, global } = get();
                    if (!hydrated) {
                        return false;
                    }
                    const latestVersion = getLatestChangelogVersion();
                    if (!latestVersion) {
                        return false;
                    }
                    return global.lastSeenChangelogVersion !== latestVersion;
                },

                getEfficiencyWeights: (accountScope, domainKey, defaults) => {
                    if (!accountScope) {
                        return { ...defaults };
                    }
                    const saved = get().byAccount[accountScope]?.efficiencyWeights[domainKey];
                    if (!saved) {
                        return { ...defaults };
                    }
                    return { ...defaults, ...saved };
                },

                setEfficiencyWeights: (accountScope, domainKey, weights) => {
                    if (!accountScope) {
                        return;
                    }
                    const normalized = normalizeWeightsRecord(weights);
                    if (!normalized) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => ({
                        ...current,
                        efficiencyWeights: {
                            ...current.efficiencyWeights,
                            [domainKey]: normalized,
                        },
                    })));
                },

                getAlertPreferences: (accountScope) => {
                    if (!accountScope) {
                        return cloneDefaultAlertPreferences();
                    }
                    return get().byAccount[accountScope]?.alerts ?? cloneDefaultAlertPreferences();
                },

                setAlertRuleMuted: (accountScope, ruleId, muted) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => {
                        const next = new Set(current.alerts.mutedRuleIds);
                        if (muted) next.add(ruleId);
                        else next.delete(ruleId);
                        return {
                            ...current,
                            alerts: { ...current.alerts, mutedRuleIds: Array.from(next) },
                        };
                    }));
                },

                setAlertKeyMuted: (accountScope, dedupeKey, muted) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => {
                        const next = new Set(current.alerts.mutedAlertKeys);
                        if (muted) next.add(dedupeKey);
                        else next.delete(dedupeKey);
                        return {
                            ...current,
                            alerts: { ...current.alerts, mutedAlertKeys: Array.from(next) },
                        };
                    }));
                },

                setAlertPlayerExcluded: (accountScope, playerId, excluded) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => {
                        const next = new Set(current.alerts.excludedPlayerIds);
                        if (excluded) next.add(playerId);
                        else next.delete(playerId);
                        return {
                            ...current,
                            alerts: { ...current.alerts, excludedPlayerIds: Array.from(next) },
                        };
                    }));
                },

                setAlertThreshold: (accountScope, ruleId, value) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => {
                        const thresholds = { ...current.alerts.thresholds };
                        if (value === undefined || !Number.isFinite(value)) {
                            delete thresholds[ruleId];
                        } else {
                            thresholds[ruleId] = value;
                        }
                        return {
                            ...current,
                            alerts: { ...current.alerts, thresholds },
                        };
                    }));
                },

                setHideInfoTier: (accountScope, hide) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => ({
                        ...current,
                        alerts: { ...current.alerts, hideInfoTier: hide },
                    })));
                },

                resetAlertPreferences: (accountScope) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => ({
                        ...current,
                        alerts: cloneDefaultAlertPreferences(),
                    })));
                },

                getStickyFilters: (accountScope, pageKey, defaults) => {
                    if (!accountScope) {
                        return { ...defaults };
                    }
                    const saved = get().byAccount[accountScope]?.stickyFilters[pageKey];
                    if (!saved) {
                        return { ...defaults };
                    }
                    return { ...defaults, ...saved };
                },

                setStickyFilters: (accountScope, pageKey, patch) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => ({
                        ...current,
                        stickyFilters: {
                            ...current.stickyFilters,
                            [pageKey]: {
                                ...(current.stickyFilters[pageKey] ?? {}),
                                ...patch,
                            },
                        },
                    })));
                },

                getLastProfileUploadIso: (accountScope) => {
                    if (!accountScope) {
                        return undefined;
                    }
                    return get().byAccount[accountScope]?.lastProfileUploadIso;
                },

                setLastProfileUploadIso: (accountScope, iso) => {
                    if (!accountScope) {
                        return;
                    }
                    set(state => updateAccount(state, accountScope, current => ({
                        ...current,
                        lastProfileUploadIso: iso,
                    })));
                },

                clearAccountPreferences: (accountScope) => {
                    if (!(accountScope in get().byAccount)) {
                        return;
                    }
                    set(state => {
                        const nextByAccount = { ...state.byAccount };
                        delete nextByAccount[accountScope];
                        return { byAccount: nextByAccount };
                    });
                },
            }),
            {
                name: USER_PREFERENCES_STORAGE_KEY,
                version: USER_PREFERENCES_SCHEMA_VERSION,
                storage: createJSONStorage(() => storage),
                skipHydration: true,
                partialize: (state): PersistedUserPreferences => ({
                    global: state.global,
                    byAccount: state.byAccount,
                }),
                migrate: (persistedState, version) => migratePersistedUserPreferences(persistedState, version),
                onRehydrateStorage: () => (state) => {
                    state?.setHydrated(true);
                },
            },
        ),
    );
};
