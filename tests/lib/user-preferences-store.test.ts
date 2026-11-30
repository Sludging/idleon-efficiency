import type { StateStorage } from 'zustand/middleware';
import type { Compass } from '../../data/domain/compass';
import type { Grimoire } from '../../data/domain/grimoire';
import type { Tesseract } from '../../data/domain/tesseract';
import {
    createUserPreferencesStore,
    getLatestChangelogVersion,
    migratePersistedUserPreferences,
    resolveNumericWeights,
    USER_PREFERENCES_STORAGE_KEY,
} from '../../lib/stores/userPreferencesStore';
import { loadGameDataFromSave } from '../utils/cloudsave-loader';

function createMemoryStorage(initial: Record<string, string> = {}): {
    storage: StateStorage;
    data: Map<string, string>;
    setCalls: number;
} {
    const data = new Map<string, string>(Object.entries(initial));
    const tracker = {
        data,
        setCalls: 0,
        storage: {
            getItem: (name: string) => data.get(name) ?? null,
            setItem: (name: string, value: string) => {
                tracker.setCalls += 1;
                data.set(name, value);
            },
            removeItem: (name: string) => {
                data.delete(name);
            },
        },
    };
    return tracker;
}

describe('userPreferencesStore', () => {
    it('is SSR-safe before hydration and reports no unseen changelogs until hydrated', () => {
        const mem = createMemoryStorage();
        const store = createUserPreferencesStore(mem.storage);

        expect(store.getState().hydrated).toBe(false);
        expect(store.getState().hasUnseenChangelogs()).toBe(false);

        store.getState().setHydrated(true);
        if (getLatestChangelogVersion()) {
            expect(store.getState().hasUnseenChangelogs()).toBe(true);
            store.getState().markChangelogsSeen();
            expect(store.getState().hasUnseenChangelogs()).toBe(false);
        }
    });

    it('isolates efficiency weights, alert preferences, sticky filters, and upload timestamps per account', () => {
        const mem = createMemoryStorage();
        const store = createUserPreferencesStore(mem.storage);

        store.getState().setEfficiencyWeights('uid-a', 'compass', { '0': 2.5, '1': 0 });
        store.getState().setAlertRuleMuted('uid-a', 'player.obols.empty-slots', true);
        store.getState().setAlertPlayerExcluded('uid-a', 3, true);
        store.getState().setAlertThreshold('uid-a', 'player.anvil.capacity', 60);
        store.getState().setStickyFilters('uid-a', 'stamps', { hideMaxed: true });
        store.getState().setLastProfileUploadIso('uid-a', '2026-11-30T00:00:00.000Z');

        // Account A sees its saved values
        expect(store.getState().getEfficiencyWeights('uid-a', 'compass', { '0': 1, '1': 1, '2': 1 }))
            .toEqual({ '0': 2.5, '1': 0, '2': 1 });
        expect(resolveNumericWeights(
            store.getState().byAccount['uid-a'].efficiencyWeights.compass,
            { 0: 1, 1: 1, 2: 1 },
        )).toEqual({ 0: 2.5, 1: 0, 2: 1 });
        expect(store.getState().getAlertPreferences('uid-a')).toEqual({
            mutedRuleIds: ['player.obols.empty-slots'],
            mutedAlertKeys: [],
            excludedPlayerIds: [3],
            thresholds: { 'player.anvil.capacity': 60 },
            hideInfoTier: false,
        });
        expect(store.getState().getStickyFilters('uid-a', 'stamps', { hideMaxed: false, tab: 'all' }))
            .toEqual({ hideMaxed: true, tab: 'all' });
        expect(store.getState().getLastProfileUploadIso('uid-a')).toBe('2026-11-30T00:00:00.000Z');

        // Account B stays completely isolated on defaults
        expect(store.getState().getEfficiencyWeights('uid-b', 'compass', { '0': 1, '1': 1 }))
            .toEqual({ '0': 1, '1': 1 });
        expect(store.getState().getAlertPreferences('uid-b').mutedRuleIds).toEqual([]);
        expect(store.getState().getStickyFilters('uid-b', 'stamps', { hideMaxed: false }))
            .toEqual({ hideMaxed: false });
        expect(store.getState().getLastProfileUploadIso('uid-b')).toBeUndefined();
    });

    it('treats public-profile / null account scope as ephemeral with zero storage writes', () => {
        const mem = createMemoryStorage();
        const store = createUserPreferencesStore(mem.storage);
        const writesBefore = mem.setCalls;

        store.getState().setEfficiencyWeights(null, 'grimoire', { '0': 10 });
        store.getState().setAlertRuleMuted(null, 'global.traps.ready', true);
        store.getState().setStickyFilters(null, 'stamps', { hideMaxed: true });
        store.getState().setLastProfileUploadIso(null, '2026-11-30T00:00:00.000Z');

        expect(mem.setCalls).toBe(writesBefore);
        expect(store.getState().byAccount).toEqual({});
        expect(store.getState().getEfficiencyWeights(null, 'grimoire', { '0': 1 })).toEqual({ '0': 1 });
    });

    it('imports legacy localStorage keys once per account without overwriting newer values', () => {
        const mem = createMemoryStorage({
            idleon_efficiency_changelog_seen: '1.2.3',
            idleon_efficiency_compass_resource_weights: JSON.stringify({ 0: 5, 1: 2 }),
            idleon_efficiency_grimoire_resource_weights: 'not-valid-json',
            'uid-legacy/last_profile_upload': '2026-10-01T12:00:00.000Z',
        });

        const store = createUserPreferencesStore(mem.storage);
        store.getState().migrateLegacyForAccount('uid-legacy');

        expect(store.getState().global.lastSeenChangelogVersion).toBe('1.2.3');
        expect(store.getState().byAccount['uid-legacy'].efficiencyWeights.compass).toEqual({ '0': 5, '1': 2 });
        expect(store.getState().byAccount['uid-legacy'].efficiencyWeights.grimoire).toBeUndefined();
        expect(store.getState().byAccount['uid-legacy'].lastProfileUploadIso).toBe('2026-10-01T12:00:00.000Z');

        // Updating weights and re-running migration does not clobber newer values
        store.getState().setEfficiencyWeights('uid-legacy', 'compass', { '0': 99 });
        store.getState().migrateLegacyForAccount('uid-legacy');
        expect(store.getState().byAccount['uid-legacy'].efficiencyWeights.compass).toEqual({ '0': 99 });
    });

    it('recovers gracefully from corrupt persisted JSON and normalizes malformed shapes', async () => {
        const mem = createMemoryStorage({
            [USER_PREFERENCES_STORAGE_KEY]: '{broken-json',
        });
        const store = createUserPreferencesStore(mem.storage);
        await expect(Promise.resolve(store.persist.rehydrate())).resolves.toBeUndefined();
        expect(store.getState().byAccount).toEqual({});

        const migrated = migratePersistedUserPreferences({
            global: { lastSeenChangelogVersion: 42 },
            byAccount: {
                'uid-1': {
                    efficiencyWeights: { compass: { '0': 2, bad: -5, nan: Number.NaN } },
                    alerts: { mutedRuleIds: ['ok', 123], excludedPlayerIds: [1, 'nope'], thresholds: { a: 5, b: 'x' } },
                },
            },
        }, 0);
        expect(migrated.global.lastSeenChangelogVersion).toBeNull();
        expect(migrated.byAccount['uid-1'].efficiencyWeights.compass).toEqual({ '0': 2 });
        expect(migrated.byAccount['uid-1'].alerts.mutedRuleIds).toEqual(['ok']);
        expect(migrated.byAccount['uid-1'].alerts.excludedPlayerIds).toEqual([1]);
        expect(migrated.byAccount['uid-1'].alerts.thresholds).toEqual({ a: 5 });
    });

    it('keeps Compass, Grimoire, and Tesseract pure with zero localStorage access', () => {
        const gameData = loadGameDataFromSave('latest');
        const compass = gameData.get('compass') as Compass;
        const grimoire = gameData.get('grimoire') as Grimoire;
        const tesseract = gameData.get('tesseract') as Tesseract;

        const getItemMock = global.localStorage.getItem as jest.Mock;
        const setItemMock = global.localStorage.setItem as jest.Mock;
        getItemMock.mockClear();
        setItemMock.mockClear();

        const compassResults = compass.computeEfficiencyResults(compass.getDefaultResourceWeights());
        const grimoireResults = grimoire.computeEfficiencyResults(grimoire.getDefaultResourceWeights());
        const tesseractResults = tesseract.computeEfficiencyResults(tesseract.getDefaultResourceWeights());

        expect(compassResults.size).toBeGreaterThan(0);
        expect(grimoireResults.size).toBeGreaterThan(0);
        expect(tesseractResults.size).toBeGreaterThan(0);
        expect(getItemMock).not.toHaveBeenCalled();
        expect(setItemMock).not.toHaveBeenCalled();
    });
});
