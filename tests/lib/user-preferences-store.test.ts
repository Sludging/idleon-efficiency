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
    it('remembers Highlight Stamps across reloads and keeps public profile edits temporary', () => {
        const mem = createMemoryStorage();
        const store = createUserPreferencesStore(mem.storage);
        store.getState().hydrate('first');
        expect(store.getState().global.highlightStamps).toBe(false);
        store.getState().setHighlightStamps(true);

        const reloaded = createUserPreferencesStore(mem.storage);
        reloaded.getState().hydrate('second');
        expect(reloaded.getState().global.highlightStamps).toBe(true);

        reloaded.getState().hydrate(null, { isPublicProfile: true });
        const writes = mem.setCalls;
        reloaded.getState().setHighlightStamps(false);
        expect(reloaded.getState().global.highlightStamps).toBe(false);
        expect(mem.setCalls).toBe(writes);

        reloaded.getState().hydrate('second');
        expect(reloaded.getState().global.highlightStamps).toBe(true);
        reloaded.getState().setHighlightStamps(false);
        store.getState().hydrate('first');
        expect(store.getState().global.highlightStamps).toBe(false);
    });

    it('preserves Highlight Stamps when another tab marks the changelog as seen', () => {
        const mem = createMemoryStorage();
        const first = createUserPreferencesStore(mem.storage);
        const second = createUserPreferencesStore(mem.storage);
        first.getState().hydrate(null);
        second.getState().hydrate(null);
        first.getState().setHighlightStamps(true);
        second.getState().markChangelogsSeen();
        first.getState().hydrate(null);
        expect(first.getState().global.highlightStamps).toBe(true);
        expect(first.getState().hasUnseenChangelogs()).toBe(false);
    });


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

    it('preserves unrelated preferences across concurrent tabs on the same account and falls back to memory when storage fails', () => {
        const mem = createMemoryStorage();
        const tabA = createUserPreferencesStore(mem.storage);
        const tabB = createUserPreferencesStore(mem.storage);

        tabA.getState().hydrate('uid-same');
        tabB.getState().hydrate('uid-same');

        tabA.getState().setEfficiencyWeights('uid-same', 'compass', { '0': 4.5, '1': 0 });
        // Tab B has stale memory from hydration; muting an alert must not erase Tab A's weights
        tabB.getState().setAlertRuleMuted('uid-same', 'player.obols.empty-slots', true);

        const tabC = createUserPreferencesStore(mem.storage);
        tabC.getState().hydrate('uid-same');
        expect(tabC.getState().getEfficiencyWeights('uid-same', 'compass', { '0': 1, '1': 1 }))
            .toEqual({ '0': 4.5, '1': 0 });
        expect(tabC.getState().getAlertPreferences('uid-same').mutedRuleIds)
            .toEqual(['player.obols.empty-slots']);

        // When storage throws on both read and write, updates accumulate in memory
        const brokenStorage: StateStorage = {
            getItem: () => { throw new Error('storage blocked'); },
            setItem: () => { throw new Error('storage blocked'); },
            removeItem: () => { throw new Error('storage blocked'); },
        };
        const memoryOnly = createUserPreferencesStore(brokenStorage);
        memoryOnly.getState().hydrate('uid-mem');
        memoryOnly.getState().setEfficiencyWeights('uid-mem', 'compass', { '0': 7 });
        memoryOnly.getState().setAlertRuleMuted('uid-mem', 'global.traps.ready', true);
        expect(memoryOnly.getState().getEfficiencyWeights('uid-mem', 'compass', { '0': 1 })).toEqual({ '0': 7 });
        expect(memoryOnly.getState().getAlertPreferences('uid-mem').mutedRuleIds).toEqual(['global.traps.ready']);

        // When storage reads succeed (with an older persisted record) but writes fail (e.g. quota),
        // subsequent edits must preserve earlier unpersisted in-memory edits instead of reverting them.
        let allowWrites = true;
        const flakyBacking = createMemoryStorage();
        const flakyStorage: StateStorage = {
            getItem: (name) => flakyBacking.storage.getItem(name),
            setItem: (name, value) => {
                if (!allowWrites) {
                    throw new Error('QuotaExceededError');
                }
                flakyBacking.storage.setItem(name, value);
            },
            removeItem: (name) => flakyBacking.storage.removeItem(name),
        };
        const flakyStore = createUserPreferencesStore(flakyStorage);
        flakyStore.getState().hydrate('uid-flaky');
        flakyStore.getState().setEfficiencyWeights('uid-flaky', 'compass', { '0': 2 });

        // Simulate quota failure: weight changes 2 -> 7 in memory, then alert mute runs while reads still return 2
        allowWrites = false;
        flakyStore.getState().setEfficiencyWeights('uid-flaky', 'compass', { '0': 7 });
        flakyStore.getState().setAlertRuleMuted('uid-flaky', 'player.obols.empty-slots', true);
        expect(flakyStore.getState().getEfficiencyWeights('uid-flaky', 'compass', { '0': 1 })).toEqual({ '0': 7 });
        expect(flakyStore.getState().getAlertPreferences('uid-flaky').mutedRuleIds).toEqual(['player.obols.empty-slots']);

        // Re-hydrating (e.g. sign out then sign back into the same store) must replay pending edits
        flakyStore.getState().hydrate(null);
        flakyStore.getState().hydrate('uid-flaky');
        expect(flakyStore.getState().getEfficiencyWeights('uid-flaky', 'compass', { '0': 1 })).toEqual({ '0': 7 });
        expect(flakyStore.getState().getAlertPreferences('uid-flaky').mutedRuleIds).toEqual(['player.obols.empty-slots']);

        // Once writes recover, re-hydration or the next edit flushes all pending edits cleanly to storage
        allowWrites = true;
        flakyStore.getState().hydrate('uid-flaky');
        const reloaded = createUserPreferencesStore(flakyBacking.storage);
        reloaded.getState().hydrate('uid-flaky');
        expect(reloaded.getState().getEfficiencyWeights('uid-flaky', 'compass', { '0': 1 })).toEqual({ '0': 7 });
        expect(reloaded.getState().getAlertPreferences('uid-flaky').mutedRuleIds).toEqual(['player.obols.empty-slots']);
    });

    it('keeps public-profile sessions completely write-free including changelog seen, while signed-out main site persists changelog', () => {
        const publicMem = createMemoryStorage({
            idleon_efficiency_changelog_seen: '0.0.1',
        });
        const publicStore = createUserPreferencesStore(publicMem.storage);

        publicStore.getState().hydrate(null, { isPublicProfile: true });
        publicStore.getState().setEfficiencyWeights(null, 'grimoire', { '0': 10 });
        publicStore.getState().setAlertRuleMuted(null, 'global.traps.ready', true);
        publicStore.getState().setLastProfileUploadIso(null, '2026-11-30T00:00:00.000Z');
        publicStore.getState().markChangelogsSeen();

        expect(publicMem.setCalls).toBe(0);
        expect(publicStore.getState().byAccount).toEqual({});
        expect(publicStore.getState().getEfficiencyWeights(null, 'grimoire', { '0': 1 })).toEqual({ '0': 1 });
        if (getLatestChangelogVersion()) {
            expect(publicStore.getState().hasUnseenChangelogs()).toBe(false);
        }

        // Signed-out main site: account writes remain no-ops, but changelog seen persists to global key
        const signedOutMem = createMemoryStorage();
        const signedOutStore = createUserPreferencesStore(signedOutMem.storage);
        signedOutStore.getState().hydrate(null, { isPublicProfile: false });
        signedOutStore.getState().setEfficiencyWeights(null, 'grimoire', { '0': 10 });
        expect(signedOutMem.setCalls).toBe(0);

        signedOutStore.getState().markChangelogsSeen();
        if (getLatestChangelogVersion()) {
            expect(signedOutMem.setCalls).toBe(1);
            expect(signedOutMem.data.has(USER_PREFERENCES_GLOBAL_KEY)).toBe(true);
            const reloaded = createUserPreferencesStore(signedOutMem.storage);
            reloaded.getState().hydrate(null, { isPublicProfile: false });
            expect(reloaded.getState().hasUnseenChangelogs()).toBe(false);
        }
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
