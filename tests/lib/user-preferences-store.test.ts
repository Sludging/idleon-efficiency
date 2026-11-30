import type { StateStorage } from 'zustand/middleware';
import type { Compass } from '../../data/domain/compass';
import type { Grimoire } from '../../data/domain/grimoire';
import type { Tesseract } from '../../data/domain/tesseract';
import {
    createUserPreferencesStore,
    getAccountPreferencesStorageKey,
    getLatestChangelogVersion,
    normalizeAccountPreferences,
    normalizeGlobalPreferences,
    resolveNumericWeights,
    USER_PREFERENCES_GLOBAL_KEY,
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

        store.getState().hydrate(null);
        if (getLatestChangelogVersion()) {
            expect(store.getState().hasUnseenChangelogs()).toBe(true);
            store.getState().markChangelogsSeen();
            expect(store.getState().hasUnseenChangelogs()).toBe(false);
        }
    });

    it('isolates account records under separate storage keys so stale tabs never overwrite another account', () => {
        const mem = createMemoryStorage();
        const tabA = createUserPreferencesStore(mem.storage);
        const tabB = createUserPreferencesStore(mem.storage);

        tabA.getState().hydrate('uid-a');
        tabB.getState().hydrate('uid-b');

        tabA.getState().setEfficiencyWeights('uid-a', 'compass', { '0': 2.5, '1': 0 });
        tabA.getState().setAlertRuleMuted('uid-a', 'player.obols.empty-slots', true);
        tabA.getState().setAlertPlayerExcluded('uid-a', 3, true);
        tabA.getState().setAlertThreshold('uid-a', 'player.anvil.capacity', 60);
        tabA.getState().setLastProfileUploadIso('uid-a', '2026-11-30T00:00:00.000Z');

        // Stale Tab B writes to uid-b and global changelog — must not clobber uid-a's record
        tabB.getState().setEfficiencyWeights('uid-b', 'compass', { '0': 9 });
        tabB.getState().markChangelogsSeen();

        // Fresh Tab C reads back both accounts intact
        const tabC = createUserPreferencesStore(mem.storage);
        tabC.getState().hydrate('uid-a');
        tabC.getState().hydrate('uid-b');

        expect(tabC.getState().getEfficiencyWeights('uid-a', 'compass', { '0': 1, '1': 1, '2': 1 }))
            .toEqual({ '0': 2.5, '1': 0, '2': 1 });
        expect(resolveNumericWeights(
            tabC.getState().byAccount['uid-a'].efficiencyWeights.compass,
            { 0: 1, 1: 1, 2: 1 },
        )).toEqual({ 0: 2.5, 1: 0, 2: 1 });
        expect(tabC.getState().getAlertPreferences('uid-a')).toEqual({
            mutedRuleIds: ['player.obols.empty-slots'],
            mutedAlertKeys: [],
            excludedPlayerIds: [3],
            thresholds: { 'player.anvil.capacity': 60 },
            hideInfoTier: false,
        });
        expect(tabC.getState().getLastProfileUploadIso('uid-a')).toBe('2026-11-30T00:00:00.000Z');

        expect(tabC.getState().getEfficiencyWeights('uid-b', 'compass', { '0': 1 })).toEqual({ '0': 9 });
        expect(tabC.getState().getAlertPreferences('uid-b').mutedRuleIds).toEqual([]);
        expect(tabC.getState().getLastProfileUploadIso('uid-b')).toBeUndefined();
    });

    it('treats public-profile / null account scope as ephemeral with zero storage writes', () => {
        const mem = createMemoryStorage();
        const store = createUserPreferencesStore(mem.storage);

        store.getState().hydrate(null);
        const writesAfterHydrate = mem.setCalls;

        store.getState().setEfficiencyWeights(null, 'grimoire', { '0': 10 });
        store.getState().setAlertRuleMuted(null, 'global.traps.ready', true);
        store.getState().setLastProfileUploadIso(null, '2026-11-30T00:00:00.000Z');

        expect(mem.setCalls).toBe(0);
        expect(writesAfterHydrate).toBe(0);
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
        store.getState().hydrate('uid-legacy');

        expect(store.getState().global.lastSeenChangelogVersion).toBe('1.2.3');
        expect(store.getState().byAccount['uid-legacy'].efficiencyWeights.compass).toEqual({ '0': 5, '1': 2 });
        expect(store.getState().byAccount['uid-legacy'].efficiencyWeights.grimoire).toBeUndefined();
        expect(store.getState().byAccount['uid-legacy'].lastProfileUploadIso).toBe('2026-10-01T12:00:00.000Z');

        // Updating weights and re-hydrating preserves the newer saved record
        store.getState().setEfficiencyWeights('uid-legacy', 'compass', { '0': 99 });
        store.getState().hydrate('uid-legacy');
        expect(store.getState().byAccount['uid-legacy'].efficiencyWeights.compass).toEqual({ '0': 99 });
    });

    it('recovers gracefully from corrupt persisted JSON and normalizes malformed shapes', () => {
        const mem = createMemoryStorage({
            [USER_PREFERENCES_GLOBAL_KEY]: '{broken-json',
            [getAccountPreferencesStorageKey('uid-1')]: '{also-broken',
        });
        const store = createUserPreferencesStore(mem.storage);
        store.getState().hydrate('uid-1');
        expect(store.getState().global.lastSeenChangelogVersion).toBeNull();
        expect(store.getState().byAccount['uid-1'].efficiencyWeights).toEqual({});

        expect(normalizeGlobalPreferences({ lastSeenChangelogVersion: 42 }).lastSeenChangelogVersion).toBeNull();
        const normalized = normalizeAccountPreferences({
            efficiencyWeights: { compass: { '0': 2, bad: -5, nan: Number.NaN } },
            alerts: { mutedRuleIds: ['ok', 123], excludedPlayerIds: [1, 'nope'], thresholds: { a: 5, b: 'x' } },
        });
        expect(normalized.efficiencyWeights.compass).toEqual({ '0': 2 });
        expect(normalized.alerts.mutedRuleIds).toEqual(['ok']);
        expect(normalized.alerts.excludedPlayerIds).toEqual([1]);
        expect(normalized.alerts.thresholds).toEqual({ a: 5 });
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
