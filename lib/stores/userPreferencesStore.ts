import { createStore } from 'zustand/vanilla';
import type { StateStorage } from 'zustand/middleware';
import { changelogData } from '../../data/changelog';
import {
    cloneDefaultAlertPreferences,
    type AlertPreferences,
} from '../../data/domain/alerts/preferences';

export const USER_PREFERENCES_STORAGE_PREFIX = 'idleon_efficiency_user_preferences';
export const USER_PREFERENCES_GLOBAL_KEY = `${USER_PREFERENCES_STORAGE_PREFIX}:global`;
export const USER_PREFERENCES_SCHEMA_VERSION = 1;

export function getAccountPreferencesStorageKey(accountScope: string): string {
    return `${USER_PREFERENCES_STORAGE_PREFIX}:account:${accountScope}`;
}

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
    lastProfileUploadIso?: string;
    /** Marks that one-time legacy localStorage import has run for this account scope. */
    legacyMigrated?: boolean;
}

export interface GlobalPreferences {
    highlightStamps: boolean;
    lastSeenChangelogVersion: string | null;
    legacyChangelogMigrated?: boolean;
}

export interface UserPreferencesState {
    hydrated: boolean;
    isPublicProfile: boolean;
    global: GlobalPreferences;
    byAccount: Record<string, AccountPreferences>;
}

export interface UserPreferencesActions {
    hydrate: (accountScope: string | null, options?: { isPublicProfile?: boolean }) => void;
    // Global preferences
    setHighlightStamps: (enabled: boolean) => void;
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
    // Profile upload timestamp
    getLastProfileUploadIso: (accountScope: string | null) => string | undefined;
    setLastProfileUploadIso: (accountScope: string | null, iso: string) => void;
    // Account lifecycle
    clearAccountPreferences: (accountScope: string) => void;
}

export type UserPreferencesStore = UserPreferencesState & UserPreferencesActions;

interface VersionedEnvelope<T> {
    version: number;
    data: T;
}

export function createDefaultAccountPreferences(): AccountPreferences {
    return {
        efficiencyWeights: {},
        alerts: cloneDefaultAlertPreferences(),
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
            return window.localStorage.getItem(name);
        },
        setItem: (name: string, value: string): void => {
            if (typeof window === 'undefined') {
                throw new Error('localStorage unavailable');
            }
            window.localStorage.setItem(name, value);
        },
        removeItem: (name: string): void => {
            if (typeof window === 'undefined') {
                return;
            }
            window.localStorage.removeItem(name);
        },
    };
}

function safeReadString(storage: StateStorage, key: string): string | null {
    try {
        const value = storage.getItem(key);
        return typeof value === 'string' ? value : null;
    } catch {
        return null;
    }
}

function safeWriteEnvelope<T>(storage: StateStorage, key: string, data: T): boolean {
    try {
        const envelope: VersionedEnvelope<T> = {
            version: USER_PREFERENCES_SCHEMA_VERSION,
            data,
        };
        storage.setItem(key, JSON.stringify(envelope));
        return true;
    } catch {
        // Quota or privacy-mode storage errors: report failure so callers keep pending edits in memory.
        return false;
    }
}

function safeReadEnvelope(storage: StateStorage, key: string): { version: number; data: unknown } | undefined {
    const raw = safeReadString(storage, key);
    if (!raw) {
        return undefined;
    }
    try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && 'data' in parsed) {
            return {
                version: typeof parsed.version === 'number' ? parsed.version : 0,
                data: parsed.data,
            };
        }
        return { version: 0, data: parsed };
    } catch {
        return undefined;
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

export function normalizeGlobalPreferences(raw: unknown): GlobalPreferences {
    if (!raw || typeof raw !== 'object') {
        return { highlightStamps: false, lastSeenChangelogVersion: null };
    }
    const candidate = raw as Partial<GlobalPreferences>;
    return {
        highlightStamps: candidate.highlightStamps === true,
        lastSeenChangelogVersion: typeof candidate.lastSeenChangelogVersion === 'string'
            ? candidate.lastSeenChangelogVersion
            : null,
        legacyChangelogMigrated: Boolean(candidate.legacyChangelogMigrated),
    };
}

export function normalizeAccountPreferences(raw: unknown): AccountPreferences {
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
            alerts.excludedPlayerIds = candidate.alerts.excludedPlayerIds.filter(
                (id): id is number => typeof id === 'number' && Number.isFinite(id),
            );
        }
        if (candidate.alerts.thresholds && typeof candidate.alerts.thresholds === 'object') {
            for (const [ruleId, value] of Object.entries(candidate.alerts.thresholds)) {
                // Discard legacy plot-count threshold key superseded by `global.farming.crops-ready:minOgLevel`.
                if (ruleId === 'global.farming.crops-ready') continue;
                if (typeof value === 'number' && Number.isFinite(value)) {
                    alerts.thresholds[ruleId] = value;
                }
            }
        }
        if (typeof candidate.alerts.hideInfoTier === 'boolean') {
            alerts.hideInfoTier = candidate.alerts.hideInfoTier;
        }
    }

    return {
        efficiencyWeights,
        alerts,
        lastProfileUploadIso: typeof candidate.lastProfileUploadIso === 'string'
            ? candidate.lastProfileUploadIso
            : undefined,
        legacyMigrated: Boolean(candidate.legacyMigrated),
    };
}

function loadGlobalPreferences(storage: StateStorage): { prefs: GlobalPreferences; dirty: boolean } {
    const envelope = safeReadEnvelope(storage, USER_PREFERENCES_GLOBAL_KEY);
    const prefs = normalizeGlobalPreferences(envelope?.data);
    if (!prefs.legacyChangelogMigrated) {
        const legacyVersion = safeReadString(storage, LEGACY_CHANGELOG_KEY);
        const migrated: GlobalPreferences = {
            ...prefs,
            lastSeenChangelogVersion: prefs.lastSeenChangelogVersion ?? legacyVersion,
            legacyChangelogMigrated: true,
        };
        return { prefs: migrated, dirty: legacyVersion !== null || Boolean(envelope) };
    }
    return { prefs, dirty: false };
}

function loadAccountPreferences(
    storage: StateStorage,
    accountScope: string,
): { prefs: AccountPreferences; dirty: boolean } {
    const key = getAccountPreferencesStorageKey(accountScope);
    const envelope = safeReadEnvelope(storage, key);
    const existing = normalizeAccountPreferences(envelope?.data);

    if (!existing.legacyMigrated) {
        const mergedWeights: Record<string, Record<string, number>> = {
            ...existing.efficiencyWeights,
        };
        let importedAnyLegacy = false;

        for (const [domainKey, legacyKey] of Object.entries(LEGACY_WEIGHT_KEYS)) {
            if (mergedWeights[domainKey]) continue;
            const raw = safeReadString(storage, legacyKey);
            if (!raw) continue;
            try {
                const parsed = normalizeWeightsRecord(JSON.parse(raw));
                if (parsed) {
                    mergedWeights[domainKey] = parsed;
                    importedAnyLegacy = true;
                }
            } catch {
                // Ignore malformed legacy weights.
            }
        }

        const legacyUpload = safeReadString(storage, `${accountScope}/last_profile_upload`);
        if (legacyUpload && !existing.lastProfileUploadIso) {
            importedAnyLegacy = true;
        }

        const migrated: AccountPreferences = {
            ...existing,
            efficiencyWeights: mergedWeights,
            lastProfileUploadIso: existing.lastProfileUploadIso ?? legacyUpload ?? undefined,
            legacyMigrated: true,
        };
        return { prefs: migrated, dirty: importedAnyLegacy || Boolean(envelope) };
    }

    return { prefs: existing, dirty: false };
}

export const createUserPreferencesStore = (
    storage: StateStorage = createSafeBrowserStorage(),
) => {
    const pendingAccountUpdaters = new Map<string, Array<(current: AccountPreferences) => AccountPreferences>>();

    const commitAccount = (
        set: (fn: (state: UserPreferencesStore) => Partial<UserPreferencesStore>) => void,
        get: () => UserPreferencesStore,
        accountScope: string | null,
        updater: (current: AccountPreferences) => AccountPreferences,
    ) => {
        // Public profiles and signed-out sessions are ephemeral; never write to storage.
        if (!accountScope || get().isPublicProfile) {
            return;
        }
        const key = getAccountPreferencesStorageKey(accountScope);
        const queue = [...(pendingAccountUpdaters.get(accountScope) ?? []), updater];
        let nextAccount: AccountPreferences | undefined;
        set(state => {
            // Re-read the latest stored account record so concurrent tabs on the same account
            // do not overwrite each other's unrelated preferences, and replay any unpersisted
            // local edits on top so failed writes never discard prior in-memory changes.
            const storedEnvelope = safeReadEnvelope(storage, key);
            const base = storedEnvelope
                ? loadAccountPreferences(storage, accountScope).prefs
                : (state.byAccount[accountScope] ?? loadAccountPreferences(storage, accountScope).prefs);
            nextAccount = queue.reduce((acc, apply) => apply(acc), base);
            return {
                byAccount: {
                    ...state.byAccount,
                    [accountScope]: nextAccount,
                },
            };
        });
        if (nextAccount) {
            if (safeWriteEnvelope(storage, key, nextAccount)) {
                pendingAccountUpdaters.delete(accountScope);
            } else {
                pendingAccountUpdaters.set(accountScope, queue);
            }
        }
    };

    const updateGlobal = (changes: Partial<GlobalPreferences>) => {
        const { global, isPublicProfile } = store.getState();
        const saved = isPublicProfile ? undefined : safeReadEnvelope(storage, USER_PREFERENCES_GLOBAL_KEY);
        const current = saved ? normalizeGlobalPreferences(saved.data) : global;
        const nextGlobal = { ...current, ...changes };
        store.setState({ global: nextGlobal });
        if (!isPublicProfile) {
            safeWriteEnvelope(storage, USER_PREFERENCES_GLOBAL_KEY, nextGlobal);
        }
    };

    const store = createStore<UserPreferencesStore>()((set, get) => ({
        hydrated: false,
        isPublicProfile: false,
        global: normalizeGlobalPreferences(null),
        byAccount: {},

        hydrate: (accountScope: string | null, options?: { isPublicProfile?: boolean }) => {
            const isPublicProfile = options?.isPublicProfile ?? false;
            const effectiveScope = isPublicProfile ? null : accountScope;
            const { prefs: globalPrefs, dirty: globalDirty } = loadGlobalPreferences(storage);
            if (globalDirty && !isPublicProfile) {
                safeWriteEnvelope(storage, USER_PREFERENCES_GLOBAL_KEY, globalPrefs);
            }

            if (!effectiveScope) {
                set({ hydrated: true, isPublicProfile, global: globalPrefs });
                return;
            }

            const { prefs: accountPrefs, dirty: accountDirty } = loadAccountPreferences(storage, effectiveScope);
            const pending = pendingAccountUpdaters.get(effectiveScope);
            const resolvedAccountPrefs = pending && pending.length > 0
                ? pending.reduce((acc, apply) => apply(acc), accountPrefs)
                : accountPrefs;

            if (pending && pending.length > 0) {
                if (safeWriteEnvelope(storage, getAccountPreferencesStorageKey(effectiveScope), resolvedAccountPrefs)) {
                    pendingAccountUpdaters.delete(effectiveScope);
                }
            } else if (accountDirty) {
                safeWriteEnvelope(storage, getAccountPreferencesStorageKey(effectiveScope), resolvedAccountPrefs);
            }

            set(state => ({
                hydrated: true,
                isPublicProfile,
                global: globalPrefs,
                byAccount: {
                    ...state.byAccount,
                    [effectiveScope]: resolvedAccountPrefs,
                },
            }));
        },

        setHighlightStamps: (enabled) => updateGlobal({ highlightStamps: enabled }),

        markChangelogsSeen: () => {
            const latestVersion = getLatestChangelogVersion();
            if (!latestVersion) {
                return;
            }
            updateGlobal({ lastSeenChangelogVersion: latestVersion, legacyChangelogMigrated: true });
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
            const normalized = normalizeWeightsRecord(weights);
            if (!normalized) {
                return;
            }
            commitAccount(set, get, accountScope, current => ({
                ...current,
                efficiencyWeights: {
                    ...current.efficiencyWeights,
                    [domainKey]: normalized,
                },
            }));
        },

        getAlertPreferences: (accountScope) => {
            if (!accountScope) {
                return cloneDefaultAlertPreferences();
            }
            return get().byAccount[accountScope]?.alerts ?? cloneDefaultAlertPreferences();
        },

        setAlertRuleMuted: (accountScope, ruleId, muted) => {
            commitAccount(set, get, accountScope, current => {
                const next = new Set(current.alerts.mutedRuleIds);
                if (muted) next.add(ruleId);
                else next.delete(ruleId);
                return {
                    ...current,
                    alerts: { ...current.alerts, mutedRuleIds: Array.from(next) },
                };
            });
        },

        setAlertKeyMuted: (accountScope, dedupeKey, muted) => {
            commitAccount(set, get, accountScope, current => {
                const next = new Set(current.alerts.mutedAlertKeys);
                if (muted) next.add(dedupeKey);
                else next.delete(dedupeKey);
                return {
                    ...current,
                    alerts: { ...current.alerts, mutedAlertKeys: Array.from(next) },
                };
            });
        },

        setAlertPlayerExcluded: (accountScope, playerId, excluded) => {
            commitAccount(set, get, accountScope, current => {
                const next = new Set(current.alerts.excludedPlayerIds);
                if (excluded) next.add(playerId);
                else next.delete(playerId);
                return {
                    ...current,
                    alerts: { ...current.alerts, excludedPlayerIds: Array.from(next) },
                };
            });
        },

        setAlertThreshold: (accountScope, ruleId, value) => {
            commitAccount(set, get, accountScope, current => {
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
            });
        },

        setHideInfoTier: (accountScope, hide) => {
            commitAccount(set, get, accountScope, current => ({
                ...current,
                alerts: { ...current.alerts, hideInfoTier: hide },
            }));
        },

        resetAlertPreferences: (accountScope) => {
            commitAccount(set, get, accountScope, current => ({
                ...current,
                alerts: cloneDefaultAlertPreferences(),
            }));
        },

        getLastProfileUploadIso: (accountScope) => {
            if (!accountScope) {
                return undefined;
            }
            return get().byAccount[accountScope]?.lastProfileUploadIso;
        },

        setLastProfileUploadIso: (accountScope, iso) => {
            commitAccount(set, get, accountScope, current => ({
                ...current,
                lastProfileUploadIso: iso,
            }));
        },

        clearAccountPreferences: (accountScope) => {
            if (!accountScope || get().isPublicProfile) {
                return;
            }
            pendingAccountUpdaters.delete(accountScope);
            set(state => {
                if (!(accountScope in state.byAccount)) {
                    return {};
                }
                const nextByAccount = { ...state.byAccount };
                delete nextByAccount[accountScope];
                return { byAccount: nextByAccount };
            });
            try {
                storage.removeItem(getAccountPreferencesStorageKey(accountScope));
            } catch {
                // Ignore storage errors.
            }
        },
    }));
    return store;
};
