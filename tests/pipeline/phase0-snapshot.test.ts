import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Account } from '../../data/domain/account';
import { Cloudsave } from '../../data/domain/cloudsave';
import { Companion } from '../../data/domain/companions';
import { Arcade } from '../../data/domain/world-2/arcade';
import {
    AccountSnapshot,
    BuildSnapshotInputs,
    buildEmptySnapshot,
    buildSnapshot,
} from '../../data/domain/idleonData';
import { initAllItems, Item } from '../../data/domain/items';
import { initItemRepo } from '../../data/domain/data/ItemRepo';
import { Player } from '../../data/domain/player';
import { getSharedStaticRepositories } from '../../data/domain/repositories';
import { Tome } from '../../data/domain/world-4/tome';
import { Divinity } from '../../data/domain/world-5/divinity';
import { RoyalArmory } from '../../data/domain/world-6/royalArmory/royalArmory';
import {
    Crop,
    Plot,
    PlotGrowthStage,
    Seed,
    projectPlotGrowthFromSave,
} from '../../data/domain/world-6/farming';
import { normalizeCompanionStates } from '../../data/domain/companions/companionState';
import { loadTestSave } from '../utils/cloudsave-loader';
import { guardAndFreeze } from '../utils/readonly-game-data';
import { PlotDisplay } from '../../components/world-6/farming/plots';

jest.mock('@profile-source', () => ({ fetcher: jest.fn() }), { virtual: true });
jest.mock('@sentry/nextjs', () => ({ captureException: jest.fn() }));
jest.mock('../../lib/gtag', () => ({ sendEvent: jest.fn() }));

import * as Sentry from '@sentry/nextjs';
import {
    AppStatus,
    DataStatus,
    createAppDataStore,
    initAppDataStore,
} from '../../lib/stores/appDataStore';

const makePlotAtBoundary = (saveTimeSeconds: number): { plot: Plot; crop: Crop; fullCycleSeconds: number } => {
    const seed = new Seed(0, {
        name: 'Basic Seed',
        seedId: 0,
        cropIdMin: 0,
        cropIdMax: 5,
        lvlReq: 1,
        nextCropChance: 0.1,
        nextCropDecay: 0.9,
        baseCropTime: 14400,
    });
    const fullCycleSeconds = seed.getFullCycleGrowthTime();
    const crop = new Crop(0, seed);
    crop.discovered = true;

    const plot = new Plot(0);
    plot.seed = seed;
    plot.cropIndex = 0;
    plot.growthRate = 1;
    plot.savedGrowthTime = 0;
    plot.savedOvergrowthTime = 0;
    plot.savedReadyToCollect = false;
    plot.growthTime = 0;
    plot.overgrowthTime = 0;
    plot.readyToCollect = false;
    plot.OGlevel = 0;
    plot.lastRefresh = saveTimeSeconds;
    plot.saveTime = saveTimeSeconds;

    return { plot, crop, fullCycleSeconds };
};

describe('Phase 0 — Snapshot Isolation, Caching, and Purity', () => {
    describe('Cloudsave memoization and cache invalidation', () => {
        it('decodes JSON keys once, keeps distinct caller defaults, and invalidates on addField', () => {
            const cloudsave = Cloudsave.fromJSON({
                OptLacc: '[1, 2, 3]',
                BrokenJson: '{invalid',
            });

            const parseSpy = jest.spyOn(JSON, 'parse');
            const debugSpy = jest.spyOn(console, 'debug').mockImplementation(() => {});
            try {
                const first = cloudsave.getJson<number[]>('OptLacc', []);
                const second = cloudsave.getJson<number[]>('OptLacc', []);
                expect(first).toEqual([1, 2, 3]);
                expect(second).toBe(first);
                expect(parseSpy).toHaveBeenCalledTimes(1);

                const fallbackA = { a: 1 };
                const fallbackB = { b: 2 };
                expect(cloudsave.getJson('MissingKey', fallbackA)).toBe(fallbackA);
                expect(cloudsave.getJson('MissingKey', fallbackB)).toBe(fallbackB);
                expect(cloudsave.getJson('BrokenJson', fallbackA)).toBe(fallbackA);
                expect(cloudsave.getJson('BrokenJson', fallbackB)).toBe(fallbackB);

                const jsonBefore = cloudsave.toJSON();
                expect(cloudsave.toJSON()).toBe(jsonBefore);

                cloudsave.addField('OptLacc', '[9, 8]');
                expect(cloudsave.toJSON()).not.toBe(jsonBefore);
                expect(cloudsave.getJson<number[]>('OptLacc', [])).toEqual([9, 8]);
            } finally {
                debugSpy.mockRestore();
                parseSpy.mockRestore();
            }
        });
    });

    describe('Fresh snapshots, Item.notes, and shared StaticRepositories isolation', () => {
        it('builds an initialized empty snapshot whose getters work before any save loads', () => {
            const empty = buildEmptySnapshot(getSharedStaticRepositories());
            expect(empty.initialized).toBe(true);
            expect(empty.failedSteps).toEqual([]);
            const tome = empty.getDomain<Tome>('tome');
            expect(tome).toBeDefined();
            expect(() => tome.getScoreRankingDisplay()).not.toThrow();
        });

        it('stores specialNotes on Item without mutating the frozen ItemModel passed to it', () => {
            const rawHat = initItemRepo().find(item => item.id === 'EquipmentHats75')!;
            const rawNotesBefore = rawHat.data.notes;
            Object.freeze(rawHat.data);

            const hat = new Item(rawHat.data);
            expect(hat.notes?.note).toContain('launch event of the iOS version');
            expect(rawHat.data.notes).toBe(rawNotesBefore);

            // Repeated initAllItems calls reuse the shared Item repository model instances.
            const firstItems = initAllItems();
            const secondItems = initAllItems();
            expect(firstItems[0]).not.toBe(secondItems[0]);
            expect(firstItems[0].data).toBe(secondItems[0].data);
        });

        it('keeps shared StaticRepositories unfrozen when snapshot data is deep-frozen', () => {
            const save = loadTestSave('latest');
            const snapshot = buildSnapshot(save, {
                charNames: save.get('playerNames'),
                companions: normalizeCompanionStates(save.get('companions')),
                serverVars: save.get('servervars'),
                isStatic: true,
                companionOverrides: [],
                failOnStepError: true,
            }, getSharedStaticRepositories());

            expect(snapshot.failedSteps).toEqual([]);
            expect(snapshot.getDomain<Account>('account').weeklyBoss).toBeDefined();
            guardAndFreeze(snapshot.getData());

            const repos = getSharedStaticRepositories();
            expect(Object.isFrozen(repos)).toBe(false);
            expect(() => repos.get('Achievement')).not.toThrow();
        });
    });

    describe('Same-account live update isolation', () => {
        it('clears removed effects in t2, matches a cold build of t2, and keeps retained t1 intact', () => {
            const baseSave = loadTestSave('latest');
            const rawBase = baseSave.toJSON();
            const charNames = baseSave.get('playerNames') as string[];
            const serverVars = baseSave.get('servervars') as Record<string, any>;

            const makeInputs = (
                companions: { id: number; level: 1 | 2 }[],
                companionOverrides: Partial<Companion>[],
            ): BuildSnapshotInputs => ({
                charNames,
                companions,
                serverVars,
                isStatic: true,
                companionOverrides: companionOverrides as Companion[],
                failOnStepError: true,
                nowMs: 1_770_000_000_000,
            });

            // Build t1 with Rift Slug (id 1) and Doot (id 0) enabled via override.
            const t1 = buildSnapshot(
                Cloudsave.fromJSON({ ...rawBase }),
                makeInputs([], [
                    { id: 0, owned: true, level: 2 },
                    { id: 1, owned: true, level: 2 },
                ]),
            );

            const t1Players = t1.getDomain<Player[]>('players');
            const t1Divinity = t1.getDomain<Divinity>('divinity');
            expect(t1Players[0].finalTalentInputs.companionTalentLevels).toBeGreaterThan(0);
            expect(t1Divinity.gods.every(god => god.unlocked)).toBe(true);

            // Build t2 with those overrides removed (same account, later live update).
            const t2 = buildSnapshot(
                Cloudsave.fromJSON({ ...rawBase }),
                makeInputs([], []),
            );
            const coldT2 = buildSnapshot(
                Cloudsave.fromJSON({ ...rawBase }),
                makeInputs([], []),
            );

            const t2Players = t2.getDomain<Player[]>('players');
            const coldT2Players = coldT2.getDomain<Player[]>('players');
            expect(t2Players[0].finalTalentInputs.companionTalentLevels).toBe(0);
            expect(t2Players[0].finalTalentInputs.companionTalentLevels).toBe(
                coldT2Players[0].finalTalentInputs.companionTalentLevels,
            );

            // Retained t1 snapshot is untouched by building t2.
            expect(t1.getDomain<Player[]>('players')[0].finalTalentInputs.companionTalentLevels).toBeGreaterThan(0);
            expect(t1.getDomain<Divinity>('divinity').gods.every(god => god.unlocked)).toBe(true);
            expect(t1.getDomain<Player[]>('players')).not.toBe(t2Players);
        });

        it('produces identical player.afkFor values across builds that share a pinned nowMs', () => {
            const baseSave = loadTestSave('latest');
            const rawBase = baseSave.toJSON();
            const charNames = baseSave.get('playerNames') as string[];
            const serverVars = baseSave.get('servervars') as Record<string, any>;
            const savePlayerTime = 1_700_000_000;
            const pTimeAway0 = Number(rawBase['PTimeAway_0']);
            const controlledRaw = {
                ...rawBase,
                TimeAway: JSON.stringify({
                    ...baseSave.getJson<Record<string, number>>('TimeAway', {}),
                    GlobalTime: savePlayerTime,
                    Player: savePlayerTime,
                }),
            };
            // Pin 1,000s after the save (> 5 min threshold) so gapFromLastSave is added to afkFor.
            const pinnedNowMs = (savePlayerTime + 1000) * 1000;
            const expectedPlayer0AfkFor = (savePlayerTime - (pTimeAway0 * 1000)) + 1000;

            const buildWithPinnedClock = () => buildSnapshot(
                Cloudsave.fromJSON({ ...controlledRaw }),
                {
                    charNames,
                    companions: normalizeCompanionStates(baseSave.get('companions')),
                    serverVars,
                    isStatic: true,
                    nowMs: pinnedNowMs,
                    companionOverrides: [],
                    failOnStepError: true,
                },
            );

            jest.useFakeTimers();
            try {
                // Fake both Date.now() and new Date() to distinct wall-clock times far from pinnedNowMs.
                jest.setSystemTime(pinnedNowMs + 600_000);
                const first = buildWithPinnedClock();

                jest.setSystemTime(pinnedNowMs + 3_600_000);
                const second = buildWithPinnedClock();

                const firstAfk = first.getDomain<Player[]>('players').map(p => p.afkFor);
                const secondAfk = second.getDomain<Player[]>('players').map(p => p.afkFor);
                expect(firstAfk[0]).toBe(expectedPlayer0AfkFor);
                expect(secondAfk).toEqual(firstAfk);
            } finally {
                jest.useRealTimers();
            }
        });
    });

    describe('Farming constant-time projection and PlotDisplay purity', () => {
        it('matches strict > cycle boundaries, guards negative clock skew, and runs in O(1) over months', () => {
            const saveTimeSeconds = 1_700_000_000;
            const saveTimeMs = saveTimeSeconds * 1000;
            const { plot, fullCycleSeconds } = makePlotAtBoundary(saveTimeSeconds);

            // Exact cycle boundary: strict > means 0 completed cycles and not ready yet.
            const exact = projectPlotGrowthFromSave(plot, saveTimeMs + fullCycleSeconds * 1000);
            expect(exact.readyToCollect).toBe(false);
            expect(exact.growthTime).toBe(fullCycleSeconds);
            expect(exact.completedOgCycles).toBe(0);

            // 1 ms past the boundary crosses strict >.
            const justPast = projectPlotGrowthFromSave(plot, saveTimeMs + fullCycleSeconds * 1000 + 1);
            expect(justPast.readyToCollect).toBe(true);
            expect(justPast.completedOgCycles).toBe(0);
            expect(justPast.overgrowthTime).toBeCloseTo(0.001, 6);

            // Negative clock skew never subtracts progress.
            const skewed = projectPlotGrowthFromSave(plot, saveTimeMs - 60_000);
            expect(skewed.readyToCollect).toBe(false);
            expect(skewed.growthTime).toBe(0);
            expect(skewed.completedOgCycles).toBe(0);

            // Long multi-month interval computes exact cycle count and remainder directly.
            const oneYearAndExtraSeconds = 365 * 24 * 60 * 60 + 123;
            const yearLater = projectPlotGrowthFromSave(plot, saveTimeMs + oneYearAndExtraSeconds * 1000);
            expect(yearLater.readyToCollect).toBe(true);
            // 365 days = 2190 full cycles of 14400s: 1 initial growth cycle + 2189 completed OG cycles, 123s remainder.
            expect(yearLater.completedOgCycles).toBe(2189);
            expect(yearLater.overgrowthTime).toBeCloseTo(123, 6);

            // Exact OG boundary: advancing 1 ms past crosses strictly once and leaves a full cycle remaining.
            const exactOgBoundaryMs = saveTimeMs + 2 * fullCycleSeconds * 1000;
            const atOgBoundary = projectPlotGrowthFromSave(plot, exactOgBoundaryMs);
            expect(atOgBoundary.completedOgCycles).toBe(0);
            expect(atOgBoundary.overgrowthTime).toBe(fullCycleSeconds);

            const afterBoundaryCallback = projectPlotGrowthFromSave(plot, exactOgBoundaryMs + 1);
            expect(afterBoundaryCallback.completedOgCycles).toBe(1);
            expect(afterBoundaryCallback.overgrowthTime).toBeCloseTo(0.001, 6);
            expect((fullCycleSeconds - afterBoundaryCallback.overgrowthTime) / plot.growthRate).toBeCloseTo(fullCycleSeconds - 0.001, 6);

            // Saved plot already at exact full growth with readyToCollect=false flips ready on positive elapsed time.
            const { plot: fullAtSave } = makePlotAtBoundary(saveTimeSeconds);
            fullAtSave.savedGrowthTime = fullCycleSeconds;
            fullAtSave.savedReadyToCollect = false;
            const afterFullSave = projectPlotGrowthFromSave(fullAtSave, saveTimeMs + 5000);
            expect(afterFullSave.readyToCollect).toBe(true);
            expect(afterFullSave.overgrowthTime).toBeCloseTo(5, 6);
        });

        it('renders a grown plot on delayed first render from a frozen exact-boundary build without double-counting', () => {
            const saveTimeSeconds = 1_700_000_000;
            const saveTimeMs = saveTimeSeconds * 1000;
            const { plot, crop, fullCycleSeconds } = makePlotAtBoundary(saveTimeSeconds);

            // Simulate snapshot build right at the exact boundary.
            const buildAtMs = saveTimeMs + fullCycleSeconds * 1000;
            plot.updatePlotGrowthSinceLastRefresh(buildAtMs);
            expect(plot.readyToCollect).toBe(false);
            expect(plot.growthTime).toBe(fullCycleSeconds);

            // Freeze the published plot to enforce zero render-time mutation.
            guardAndFreeze(plot);

            // Delay first render by 10 seconds past the boundary.
            const dateNowSpy = jest.spyOn(Date, 'now').mockReturnValue(buildAtMs + 10_000);
            try {
                const projected = projectPlotGrowthFromSave(plot, Date.now());
                expect(projected.readyToCollect).toBe(true);
                expect(projected.overgrowthTime).toBeCloseTo(10, 6);
                expect(projected.completedOgCycles).toBe(0);
                expect(plot.getGrowthStage(projected.growthTime, projected.readyToCollect)).toBe(PlotGrowthStage.Grown);

                const html = renderToStaticMarkup(
                    React.createElement(PlotDisplay, {
                        farmingPlot: plot,
                        cropDepot: [crop],
                        canOvergrow: true,
                        canLevelLandRank: false,
                        silkRodeChip: false,
                        starSignEvoEquipped: false,
                        starSignOGEquipped: false,
                    }),
                );

                // PlotDisplay shows OG section (grown) and does not show "Fully grown in :"
                expect(html).not.toContain('Fully grown in :');
                expect(html).toContain('OG level :');
                expect(html).toContain('Next OG cycle end in :');
            } finally {
                dateNowSpy.mockRestore();
            }
        });
    });

    describe('appDataStore atomic commit, failure handling, and rebuildSnapshot', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('moves first-load failure to DataStatus.Error and retains prior snapshot on later failure', () => {
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            try {
                // First-load failure
                const failingBuilder = jest.fn(() => {
                    throw new Error('corrupted save');
                });
                const store = createAppDataStore(initAppDataStore(buildEmptySnapshot()), failingBuilder);
                const dummySave = Cloudsave.fromJSON({});

                store.getState().handleLiveData('uid-1', dummySave, ['Hero'], {}, []);
                expect(store.getState().dataStatus).toBe(DataStatus.Error);
                expect(store.getState().errorMessage).toContain('corrupted save');
                expect(Sentry.captureException).toHaveBeenCalled();

                // Load succeeds, then subsequent update fails: prior snapshot is preserved.
                const goodSnapshot: AccountSnapshot = buildEmptySnapshot();
                let shouldFail = false;
                const flakyBuilder = jest.fn(() => {
                    if (shouldFail) {
                        throw new Error('transient parse error');
                    }
                    return goodSnapshot;
                });
                const store2 = createAppDataStore(initAppDataStore(buildEmptySnapshot()), flakyBuilder);
                store2.getState().handleLiveData('uid-1', dummySave, ['Hero'], {}, []);
                expect(store2.getState().dataStatus).toBe(DataStatus.LiveData);
                expect(store2.getState().status).toBe(AppStatus.Ready);
                expect(store2.getState().data).toBe(goodSnapshot);
                expect(store2.getState().errorMessage).toBeUndefined();

                shouldFail = true;
                store2.getState().handleLiveData('uid-1', dummySave, ['Hero'], {}, []);
                expect(store2.getState().dataStatus).toBe(DataStatus.LiveData);
                expect(store2.getState().data).toBe(goodSnapshot);
                expect(store2.getState().errorMessage).toContain('transient parse error');
            } finally {
                consoleErrorSpy.mockRestore();
            }
        });

        it('rebuilds snapshot from retained inputs via rebuildSnapshot when local companion overrides change', () => {
            const baseSave = loadTestSave('latest');
            const charNames = baseSave.get('playerNames') as string[];
            const serverVars = baseSave.get('servervars') as Record<string, any>;

            let storedOverrides: string | null = null;
            (global.localStorage.getItem as jest.Mock).mockImplementation((key: string) => {
                if (key.includes('companions')) {
                    return storedOverrides;
                }
                return null;
            });

            const store = createAppDataStore(initAppDataStore(buildEmptySnapshot()));
            store.getState().handleLiveData('uid-1', baseSave, charNames, serverVars, []);
            const firstSnapshot = store.getState().data;
            expect(firstSnapshot.getDomain<Player[]>('players')[0].finalTalentInputs.companionTalentLevels).toBe(0);

            // Simulate user saving Rift Slug override and calling rebuildSnapshot().
            storedOverrides = JSON.stringify([{ id: 1, owned: true, level: 2 }]);
            store.getState().rebuildSnapshot();

            const rebuiltSnapshot = store.getState().data;
            expect(rebuiltSnapshot).not.toBe(firstSnapshot);
            expect(rebuiltSnapshot.getDomain<Player[]>('players')[0].finalTalentInputs.companionTalentLevels).toBeGreaterThan(0);
            expect(firstSnapshot.getDomain<Player[]>('players')[0].finalTalentInputs.companionTalentLevels).toBe(0);
        });

        it('rejects missing or out-of-range TimeAway.GlobalTime so store moves to DataStatus.Error instead of committing Invalid Date', () => {
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            try {
                const saveMissingTime = Cloudsave.fromJSON({});
                const store = createAppDataStore(initAppDataStore(buildEmptySnapshot()));

                store.getState().handleLiveData('uid-1', saveMissingTime, ['Hero'], {}, []);
                expect(store.getState().dataStatus).toBe(DataStatus.Error);
                expect(store.getState().errorMessage).toContain('TimeAway.GlobalTime');
                expect(() => store.getState().data.getLastUpdated()).not.toThrow();

                // Finite timestamp outside JS Date range (e.g. 1e20), null, and false are also rejected.
                for (const badGlobalTime of [1e20, null, false]) {
                    const badSave = Cloudsave.fromJSON({
                        TimeAway: JSON.stringify({ GlobalTime: badGlobalTime }),
                    });
                    const badStore = createAppDataStore(initAppDataStore(buildEmptySnapshot()));
                    badStore.getState().handleLiveData('uid-1', badSave, ['Hero'], {}, []);
                    expect(badStore.getState().dataStatus).toBe(DataStatus.Error);
                    expect(() => badStore.getState().data.getLastUpdated()).not.toThrow();
                }
            } finally {
                consoleErrorSpy.mockRestore();
            }
        });

        it('records failedSteps and calls onStepError without throwing when failOnStepError is false', () => {
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            const stepSpy = jest.spyOn(Arcade.prototype, 'updateCompanionBonuses').mockImplementationOnce(() => {
                throw new Error('simulated arcade step failure');
            });
            const onStepError = jest.fn();
            try {
                const save = loadTestSave('latest');
                const snapshot = buildSnapshot(save, {
                    charNames: save.get('playerNames'),
                    companions: normalizeCompanionStates(save.get('companions')),
                    serverVars: save.get('servervars'),
                    isStatic: true,
                    companionOverrides: [],
                    failOnStepError: false,
                    onStepError,
                });

                expect(snapshot.initialized).toBe(true);
                expect(snapshot.failedSteps).toEqual(['arcade.bonuses']);
                expect(onStepError).toHaveBeenCalledWith(
                    'arcade.bonuses',
                    expect.any(Error),
                );
                // Downstream consumers still settle using parsed Arcade inputs instead of cascading.
                expect(snapshot.getDomain<Tome>('tome').getHighestScore()).toBeGreaterThan(0);
                expect(snapshot.getDomain<RoyalArmory>('royalArmory').selectedRoyalGuardian).toBeDefined();
            } finally {
                stepSpy.mockRestore();
                consoleErrorSpy.mockRestore();
            }
        });
    });
});
