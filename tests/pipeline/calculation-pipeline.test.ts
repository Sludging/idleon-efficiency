import {
    compilePipeline,
    defineStep,
    executePipeline,
    type StepContext,
} from '../../data/domain/base/pipeline';
import { Companion } from '../../data/domain/companions';
import { normalizeCompanionStates } from '../../data/domain/companions/companionState';
import { Account } from '../../data/domain/account';
import { Alerts } from '../../data/domain/alerts';
import { deriveResetLedger } from '../../data/domain/alerts/resets';
import {
    AccountSnapshot,
    buildEmptySnapshot,
    buildSnapshot,
    calculationPipelineNodes,
    defaultCompiledPipeline,
    parsedCapabilityIds,
} from '../../data/domain/idleonData';
import { Grimoire } from '../../data/domain/grimoire';
import { MasterClasses } from '../../data/domain/masterClasses';
import { EquipmentSets } from '../../data/domain/misc/equipmentSets';
import { Player } from '../../data/domain/player';
import { getSpeedrunPageView, Speedrun } from '../../data/domain/speedrun';
import { getWeeklyBossPageView, WeeklyBoss } from '../../data/domain/weekly-boss';
import { Alchemy, ImpactedByTheTomeBubble } from '../../data/domain/world-2/alchemy/alchemy';
import { Arcade } from '../../data/domain/world-2/arcade';
import { Tome } from '../../data/domain/world-4/tome';
import { Equinox } from '../../data/domain/world-3/equinox';
import { Divinity } from '../../data/domain/world-5/divinity';
import { RoyalArmory } from '../../data/domain/world-6/royalArmory/royalArmory';
import { loadTestSave } from '../utils/cloudsave-loader';
import { guardAndFreeze } from '../utils/readonly-game-data';

const PINNED_NOW_MS = 1_770_000_000_000;
const SCORE_SCALED_BUBBLE_KEYS = ['W8', 'A9', 'M9', 'W10AllCharz', 'A10AllCharz', 'M10AllCharz'] as const;
const MODIFIER_BUBBLE_KEYS = new Set<string>(['W8', 'A9', 'M9']);

const extractPilotSummary = (snapshot: AccountSnapshot) => {
    const tome = snapshot.getDomain<Tome>('tome');
    const alchemy = snapshot.getDomain<Alchemy>('alchemy');
    const armory = snapshot.getDomain<RoyalArmory>('royalArmory');
    const masterClasses = snapshot.getDomain<MasterClasses>('masterClasses');
    const arcade = snapshot.getDomain<Arcade>('arcade');
    const divinity = snapshot.getDomain<Divinity>('divinity');
    const players = snapshot.getDomain<Player[]>('players');
    const alerts = snapshot.getDomain<Alerts>('alerts');
    const firstPlayer = players[0];

    const tomeBubbles = Object.fromEntries(SCORE_SCALED_BUBBLE_KEYS.map(key => {
        const bubble = alchemy.cauldrons
            .flatMap(cauldron => cauldron.bubbles)
            .find(candidate => candidate.data.bonusKey === key) as ImpactedByTheTomeBubble;
        return [key, {
            theTomeTotalScore: bubble.theTomeTotalScore,
            grimoireTomeBonus: bubble.grimoireTomeBonus,
            trollSetTomeBonus: bubble.trollSetTomeBonus,
            bonusAccount: alchemy.getBubbleBonusForKey(key),
            bonusPlayer0: alchemy.getBubbleBonusForKey(key, firstPlayer),
        }];
    }));

    return {
        failedSteps: [...snapshot.failedSteps],
        playerOrder: players.map(player => player.playerID),
        tome: {
            highestScore: tome.getHighestScore(),
            highestScoreIndex: tome.highestScoreIndex,
            unlocked: tome.unlocked,
            totalAccountLevel: tome.totalAccountLevel,
            totalSkillLevel: tome.totalSkillLevel,
            bonuses: tome.bonuses.map(bonus => ({
                index: bonus.index,
                unlocked: bonus.unlocked,
                tomeScore: bonus.tomeScore,
                boostFromBonuses: bonus.boostFromBonuses,
                bonusAccount: bonus.getBonus(),
                bonusPlayer0: bonus.getBonus(firstPlayer),
            })),
            epilogueBonuses: tome.epilogueBonuses.map(bonus => ({
                index: bonus.index,
                unlocked: bonus.unlocked,
                boostFromBonuses: bonus.boostFromBonuses,
                bonus: bonus.getBonus(tome.getHighestScore()),
            })),
        },
        alchemy: {
            vialBonusMultiplier: alchemy.vialBonusMultiplier,
            tomeBubbles,
        },
        royalArmory: {
            bargainBonus: armory.getOrbletMarketBonus(7),
            selectedOutpostBonusIndex: armory.getSelectedOutpostBonusIndex(),
            compoundingOutpostingBonus: armory.getUpgradeBonus(79),
            allTalentCapBonus: armory.getUpgradeBonus(55),
            totalResourceGrade: armory.totalResourceGrade,
            totalOutpostUpgradeLevels: armory.totalOutpostUpgradeLevels,
            purifiedOutpostCount: armory.purifiedOutpostCount,
            builtOutpostCount: armory.builtOutpostCount,
            totalRoyalStatueLevels: armory.getTotalRoyalStatueLevels(),
            orbletsOwned: armory.getOrbletsOwned(),
            parchmentDropChance: armory.getParchmentDropChance(),
            extraClearKills: armory.getExtraClearKills(),
            selectedRoyalGuardian: armory.selectedRoyalGuardian,
            totalResourceProduction: [...armory.totalResourceProduction.entries()],
            upgradeCostsSample: armory.upgrades.slice(0, 15).map(upgrade => ({
                index: upgrade.index,
                cost: upgrade.getCost(),
                unlocked: upgrade.isUnlocked(),
            })),
        },
        masterClasses: {
            upgradeCostMultiplier: masterClasses.getUpgradeCostMultiplier(),
            firstThreeUpgradeCostMultiplier: masterClasses.getFirstThreeUpgradeCostMultiplier(),
        },
        arcade: {
            companion27Bonus: arcade.bonuses[0].companion27Bonus,
            bonusesSample: [0, 39, 51, 64, 70].map(index => ({
                index,
                bonus: arcade.bonuses[index].getBonus(),
            })),
            secondsPerBall: arcade.secondsPerBall,
            maxClaimTime: arcade.maxClaimTime,
            ballsToClaim: arcade.ballsToClaim,
            maxBalls: arcade.maxBalls,
            goldBallGainMultiplier: arcade.getGoldBallGainMultiplier(),
        },
        divinity: {
            dootOwned: divinity.dootOwned,
            godRank: divinity.godRank,
            gamingGrowthMinorLinkBonus: divinity.gamingGrowthMinorLinkBonus,
            gods: divinity.gods.map(god => ({
                index: god.index,
                unlocked: god.unlocked,
                blessMaxLevel: god.blessMaxLevel,
                linkedPlayerIds: god.linkedPlayers.map(player => player.playerID),
                blessingPlayer0: god.getBlessingBonus(firstPlayer),
            })),
            playerInfo: divinity.playerInfo.map(info => ({
                playerIndex: info.playerIndex,
                dootActive: info.dootActive,
                dootOwned: info.dootOwned,
                active: info.active,
                godIndices: info.gods.map(god => god.index),
                expPerHour: info.expPerHour,
                pointsPerHour: divinity.getDivinityPointsPerHour(info.playerIndex),
            })),
        },
        players: players.map(player => ({
            playerID: player.playerID,
            companionTalentLevels: player.finalTalentInputs.companionTalentLevels,
            finalTalentInputs: player.finalTalentInputs,
            activeBubbles: player.activeBubbles.map(bubble => bubble.data.bonusKey),
        })),
        alertsCount: {
            global: alerts.generalAlerts.length,
            playerTotal: Object.values(alerts.playerAlerts).reduce((sum, list) => sum + list.length, 0),
        },
    };
};

const buildLatestSnapshot = (overrides: {
    pipeline?: ReturnType<typeof compilePipeline>;
    companions?: { id: number; level: 1 | 2 }[];
    companionOverrides?: Partial<Companion>[];
    guardMode?: boolean;
} = {}): AccountSnapshot => {
    const save = loadTestSave('latest');
    return buildSnapshot(save, {
        charNames: save.get('playerNames'),
        companions: overrides.companions ?? normalizeCompanionStates(save.get('companions')),
        serverVars: save.get('servervars'),
        isStatic: true,
        nowMs: PINNED_NOW_MS,
        companionOverrides: (overrides.companionOverrides ?? []) as Companion[],
        failOnStepError: true,
        pipeline: overrides.pipeline ?? defaultCompiledPipeline,
        guardMode: overrides.guardMode ?? true,
    });
};

const createMinimalStepContext = (): StepContext => ({
    optionListAccount: [1, 2, 3],
    serverVars: { ArcGballPCT: 0 },
    timeAway: { GlobalTime: 1000 },
    nowMs: PINNED_NOW_MS,
    charCount: 1,
    playerNames: ['Hero'],
});

describe('Phase 1 — Calculation Graph Engine and Pilot Slices', () => {
    describe('Baseline parity on latest.json across all three pilot slices', () => {
        const snapshot = buildLatestSnapshot();
        const summary = extractPilotSummary(snapshot);

        it('settles Tome <-> Alchemy including all six Tome-scaled bubbles and modifiers without proxy leaks', () => {
            expect(summary.failedSteps).toEqual([]);
            expect(summary.tome.unlocked).toBe(true);
            expect(summary.tome.highestScore).toBe(46112);

            const grimoire = snapshot.getDomain<Grimoire>('grimoire');
            const equipmentSets = snapshot.getDomain<EquipmentSets>('equipmentSets');
            const expectedGrimoire17 = grimoire.getUpgradeBonus(17);
            const expectedTrollSet = equipmentSets.getSetBonus('TROLL_SET', true);

            for (const key of SCORE_SCALED_BUBBLE_KEYS) {
                const bubbleSummary = summary.alchemy.tomeBubbles[key];
                expect(bubbleSummary.theTomeTotalScore).toBe(summary.tome.highestScore);
                if (MODIFIER_BUBBLE_KEYS.has(key)) {
                    expect(bubbleSummary.grimoireTomeBonus).toBe(expectedGrimoire17);
                    expect(bubbleSummary.trollSetTomeBonus).toBe(expectedTrollSet);
                } else {
                    expect(bubbleSummary.grimoireTomeBonus).toBe(0);
                    expect(bubbleSummary.trollSetTomeBonus).toBe(0);
                }
                expect(bubbleSummary.bonusAccount).toBeGreaterThan(0);
            }

            const tome = snapshot.getDomain<Tome>('tome');
            const alchemy = snapshot.getDomain<Alchemy>('alchemy');
            // Stored foreign reference must be unwrapped to the real domain instance after step exit.
            expect(tome.bonuses[3].alchemy).toBe(alchemy);
            expect(tome.bonuses[3].getBonus()).toBe(alchemy.getBubbleBonusForKey('W8'));
            expect(tome.bonuses[4].getBonus()).toBe(alchemy.getBubbleBonusForKey('A9'));
            expect(tome.bonuses[5].getBonus()).toBe(alchemy.getBubbleBonusForKey('M9'));
        });

        it('settles Royal Armory early outputs for Master Classes and final production/upgrade costs', () => {
            expect(summary.royalArmory.builtOutpostCount).toBe(43);
            expect(summary.royalArmory.totalResourceGrade).toBeGreaterThan(0);
            expect(summary.royalArmory.totalRoyalStatueLevels).toBeGreaterThan(0);
            expect(summary.royalArmory.selectedRoyalGuardian).toBeDefined();
            expect(summary.royalArmory.totalResourceProduction.length).toBeGreaterThan(0);
            expect(summary.masterClasses.upgradeCostMultiplier).toBeGreaterThan(0);
            expect(summary.masterClasses.upgradeCostMultiplier).toBeLessThanOrEqual(1);
            expect(summary.masterClasses.firstThreeUpgradeCostMultiplier).toBeGreaterThan(0);
            expect(summary.royalArmory.upgradeCostsSample.every(u => Number.isFinite(u.cost))).toBe(true);
        });

        it('replaces updateCompanionImpact across Arcade, Divinity, and Players (Rift Slug & Sheep)', () => {
            const players = snapshot.getDomain<Player[]>('players');
            const alchemy = snapshot.getDomain<Alchemy>('alchemy');
            const divinity = snapshot.getDomain<Divinity>('divinity');

            // Rift Slug is supplied through TalentLevelInputs and extraLevelsFromSlug is gone.
            expect('extraLevelsFromSlug' in players[0]).toBe(false);
            expect(summary.players[0].companionTalentLevels).toBe(35);

            // Sheep enables all ACTIVE bubbles on every player with unwrapped Bubble references.
            const allActiveBubbles = alchemy.cauldrons
                .flatMap(cauldron => cauldron.bubbles)
                .filter(bubble => bubble.data.bonusKey.includes('ACTIVE'));
            expect(players[0].activeBubbles.length).toBe(allActiveBubbles.length);
            expect(players[0].activeBubbles[0]).toBe(allActiveBubbles[0]);

            // Arcade Reindeer bonus (evolved level 2 = 1.5 in latest.json) and rates settle cleanly.
            expect(summary.arcade.companion27Bonus).toBe(1.5);
            expect(summary.arcade.goldBallGainMultiplier).toBeCloseTo(11.516853270275364, 10);
            expect(summary.arcade.secondsPerBall).toBeGreaterThanOrEqual(1800);
            expect(summary.arcade.maxBalls).toBeGreaterThan(0);

            // Level-1 Reindeer (bonus === 1) doubles Arcade bonuses via arcade.bonuses.
            const level1ReindeerSnapshot = buildLatestSnapshot({
                companions: [{ id: 27, level: 1 }],
                companionOverrides: [],
            });
            const level1Arcade = level1ReindeerSnapshot.getDomain<Arcade>('arcade');
            expect(level1Arcade.bonuses[0].companion27Bonus).toBe(1);
            expect(level1Arcade.bonuses[39].getBonus()).toBeCloseTo(
                snapshot.getDomain<Arcade>('arcade').bonuses[39].getBonus() * 2,
                10,
            );

            // Divinity Doot, links, and Nobisect blessings settle with unwrapped Player references.
            expect(summary.divinity.dootOwned).toBe(true);
            expect(divinity.gods.every(god => god.unlocked)).toBe(true);
            expect(divinity.playerInfo[0].player).toBe(players[0]);
            expect(divinity.gods[0].linkedPlayers[0]).toBe(players[0]);

            // Freezing the completed snapshot must succeed without encountering leaked test Proxies.
            expect(() => guardAndFreeze(snapshot.getData())).not.toThrow();
        });

        it('falls back to equipped activeBubblesString when Sheep companion is not owned', () => {
            const noCompanionsSnapshot = buildLatestSnapshot({ companions: [], companionOverrides: [] });
            const players = noCompanionsSnapshot.getDomain<Player[]>('players');
            const alchemy = noCompanionsSnapshot.getDomain<Alchemy>('alchemy');
            const allActiveCount = alchemy.cauldrons
                .flatMap(cauldron => cauldron.bubbles)
                .filter(bubble => bubble.data.bonusKey.includes('ACTIVE')).length;

            expect(players[0].finalTalentInputs.companionTalentLevels).toBe(0);
            expect(players[0].activeBubbles.length).toBeLessThan(allActiveCount);
            expect(players[0].activeBubbles.length).toBe(
                players[0].activeBubblesString.filter(id => alchemy.getActiveBubble(id) !== undefined).length,
            );
        });
    });

    describe('Deterministic parity across two different valid topological sorts', () => {
        it('produces identical outputs across forward and reverse-tie-broken topological orderings', () => {
            const forwardPipeline = compilePipeline(
                calculationPipelineNodes,
                parsedCapabilityIds,
                { compareReady: (left, right) => left.id.localeCompare(right.id) },
            );
            const reversePipeline = compilePipeline(
                calculationPipelineNodes,
                parsedCapabilityIds,
                { compareReady: (left, right) => right.id.localeCompare(left.id) },
            );

            const forwardOrder = forwardPipeline.orderedNodes.map(node => node.id);
            const reverseOrder = reversePipeline.orderedNodes.map(node => node.id);
            expect(forwardOrder).not.toEqual(reverseOrder);

            const forwardSnapshot = buildLatestSnapshot({ pipeline: forwardPipeline });
            const reverseSnapshot = buildLatestSnapshot({ pipeline: reversePipeline });

            expect(extractPilotSummary(reverseSnapshot)).toEqual(extractPilotSummary(forwardSnapshot));
        });
    });

    describe('Graph compiler and contract guard failures', () => {
        it('throws immediately on missing prerequisites', () => {
            const stepWithMissingDep = defineStep({
                id: 'tome.bonuses',
                owner: 'tome',
                requires: ['tome.score'],
                run: owner => owner,
            });

            expect(() => compilePipeline([stepWithMissingDep], ['tome.parsed'])).toThrow(
                /requires unknown capability "tome\.score"/,
            );
        });

        it('throws immediately on cyclic dependencies and self-cycles', () => {
            const stepA = defineStep({
                id: 'tome.score',
                owner: 'tome',
                requires: ['alchemy.tomeBubbles'],
                run: () => ({ highestScore: 0, highestScoreIndex: 0, unlocked: false }),
            });
            const stepB = defineStep({
                id: 'alchemy.tomeBubbles',
                owner: 'alchemy',
                requires: ['tome.score'],
                run: owner => owner,
            });

            expect(() => compilePipeline([stepA, stepB], [])).toThrow(/Pipeline cycle detected:/);

            const selfCycleStep = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: ['arcade.rates'],
                run: owner => owner,
            });

            expect(() => compilePipeline([selfCycleStep], [])).toThrow(
                /Pipeline cycle detected: arcade\.rates -> arcade\.rates/,
            );
        });

        it('throws immediately on duplicate capability declarations', () => {
            const first = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: [],
                run: owner => owner,
            });
            const duplicate = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: [],
                run: owner => owner,
            });

            expect(() => compilePipeline([first, duplicate], [])).toThrow(
                /Duplicate pipeline capability "arcade\.rates"/,
            );
        });

        it('throws on undeclared dependency reads at runtime', () => {
            const rogueStep = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: ['companions.parsed'],
                run: (owner, deps) => {
                    // Bypass compile-time type check to verify runtime enforcement.
                    (deps.get as (id: string) => unknown)('alchemy.parsed');
                    return owner;
                },
            });

            const compiled = compilePipeline([rogueStep], ['companions.parsed', 'alchemy.parsed']);
            const accountData = new Map<string, any>([
                ['arcade', {}],
                ['companions', []],
                ['alchemy', {}],
            ]);

            expect(() => executePipeline(compiled, accountData, createMinimalStepContext(), {
                failOnStepError: true,
                guardMode: true,
            })).toThrow(/attempted to read undeclared dependency "alchemy\.parsed"/);
        });

        it('throws on foreign-domain mutations (direct, nested, Array, Map, Set) in test mode', () => {
            const runMutationCase = (mutate: (foreign: any) => void) => {
                const mutatingStep = defineStep({
                    id: 'arcade.rates',
                    owner: 'arcade',
                    requires: ['divinity.parsed'],
                    run: (owner, deps) => {
                        mutate(deps.get('divinity.parsed'));
                        return owner;
                    },
                });
                const compiled = compilePipeline([mutatingStep], ['divinity.parsed']);
                const accountData = new Map<string, any>([
                    ['arcade', {}],
                    ['divinity', {
                        godRank: 1,
                        nested: { count: 2 },
                        gods: [{ unlocked: false }],
                        lookup: new Map([['a', 1]]),
                        tags: new Set(['x']),
                    }],
                ]);
                return () => executePipeline(compiled, accountData, createMinimalStepContext(), {
                    failOnStepError: true,
                    guardMode: true,
                });
            };

            expect(runMutationCase(foreign => { foreign.godRank = 99; })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            expect(runMutationCase(foreign => { foreign.nested.count = 99; })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            expect(runMutationCase(foreign => { foreign.gods.push({ unlocked: true }); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            expect(runMutationCase(foreign => { foreign.lookup.set('b', 2); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            expect(runMutationCase(foreign => { foreign.tags.add('y'); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
        });

        it('bypasses contract Proxies completely when guardMode is false (production)', () => {
            const rawCompanions = [{ id: 0, owned: true }];
            let observedRef: unknown;
            const inspectStep = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: ['companions.parsed'],
                run: (owner, deps) => {
                    observedRef = deps.get('companions.parsed');
                    return owner;
                },
            });

            const compiled = compilePipeline([inspectStep], ['companions.parsed']);
            const accountData = new Map<string, any>([
                ['arcade', {}],
                ['companions', rawCompanions],
            ]);

            executePipeline(compiled, accountData, createMinimalStepContext(), {
                failOnStepError: true,
                guardMode: false,
            });
            expect(observedRef).toBe(rawCompanions);
        });
    });
});

describe('Phase 2 — On-Demand Page Views for Speedrun and Weekly Bosses', () => {
    it('skips heavy Speedrun and Weekly Boss views during core build while settling shared core state', () => {
        const buildRunnersSpy = jest.spyOn(Speedrun.prototype, 'buildRunners');
        const buildPreparationSpy = jest.spyOn(WeeklyBoss.prototype, 'buildPreparation');
        const calculateShopRewardsSpy = jest.spyOn(WeeklyBoss.prototype, 'calculateShopRewards');

        try {
            const snapshot = buildLatestSnapshot();

            expect(buildRunnersSpy).not.toHaveBeenCalled();
            expect(buildPreparationSpy).not.toHaveBeenCalled();
            expect(calculateShopRewardsSpy).not.toHaveBeenCalled();

            const speedrun = snapshot.getDomain<Speedrun>('speedrun');
            const equinox = snapshot.getDomain<Equinox>('equinox');
            expect(speedrun.highscore).toBeGreaterThan(0);
            expect(speedrun.accountMultikillPerTierBonus).toBeGreaterThan(0);
            expect(speedrun.equinoxGoal).toBe(75);
            expect(speedrun.equinoxChallengeComplete).toBe(
                equinox.challenges.find(challenge => challenge.index === 32)!.complete,
            );

            const weeklyBoss = snapshot.getDomain<Account>('account').weeklyBoss;
            expect(weeklyBoss.currentWeekNumber).toBeGreaterThan(0);
            expect(weeklyBoss.trophies).toBe(65);
            const resetItem = deriveResetLedger(snapshot.getData()).find(item => item.id === 'reset.weekly.weekly-boss');
            expect(resetItem).toBeDefined();
            expect(resetItem?.targetRoute).toBe('/world-2/weekly-bosses');
        } finally {
            buildRunnersSpy.mockRestore();
            buildPreparationSpy.mockRestore();
            calculateShopRewardsSpy.mockRestore();
        }
    });

    it('computes Speedrun and Weekly Boss views on frozen snapshots and caches per snapshot via WeakMap', () => {
        const snapshot = guardAndFreeze(buildLatestSnapshot());
        const secondSnapshot = guardAndFreeze(buildLatestSnapshot());

        const buildRunnersSpy = jest.spyOn(Speedrun.prototype, 'buildRunners');
        const buildPreparationSpy = jest.spyOn(WeeklyBoss.prototype, 'buildPreparation');
        const calculateShopRewardsSpy = jest.spyOn(WeeklyBoss.prototype, 'calculateShopRewards');

        try {
            const speedrunViewFirst = getSpeedrunPageView(snapshot);
            const speedrunViewSecond = getSpeedrunPageView(snapshot);
            expect(speedrunViewSecond).toBe(speedrunViewFirst);
            expect(buildRunnersSpy).toHaveBeenCalledTimes(1);
            expect(speedrunViewFirst.speedrun).toBe(snapshot.getDomain<Speedrun>('speedrun'));
            expect(speedrunViewFirst.runners).toHaveLength(1);
            expect(speedrunViewFirst.runners[0].portalComparisons).toHaveLength(109);
            expect(speedrunViewFirst.runners[0].portalComparisons[0].normal.killsNeeded).toBeGreaterThan(0);

            const weeklyViewFirst = getWeeklyBossPageView(snapshot);
            const weeklyViewSecond = getWeeklyBossPageView(snapshot);
            expect(weeklyViewSecond).toBe(weeklyViewFirst);
            expect(buildPreparationSpy).toHaveBeenCalledTimes(1);
            expect(calculateShopRewardsSpy).toHaveBeenCalledTimes(1);
            expect(weeklyViewFirst.preparation.groups).toHaveLength(2);
            expect(weeklyViewFirst.preparation.week.turns).toHaveLength(11);
            expect(weeklyViewFirst.shop.characters).toHaveLength(11);

            const otherSpeedrunView = getSpeedrunPageView(secondSnapshot);
            const otherWeeklyView = getWeeklyBossPageView(secondSnapshot);
            expect(otherSpeedrunView).not.toBe(speedrunViewFirst);
            expect(otherWeeklyView).not.toBe(weeklyViewFirst);
            expect(buildRunnersSpy).toHaveBeenCalledTimes(2);
            expect(buildPreparationSpy).toHaveBeenCalledTimes(2);
            expect(calculateShopRewardsSpy).toHaveBeenCalledTimes(2);
        } finally {
            buildRunnersSpy.mockRestore();
            buildPreparationSpy.mockRestore();
            calculateShopRewardsSpy.mockRestore();
        }
    });

    it('supports pre-save empty snapshots for both on-demand page views', () => {
        const empty = guardAndFreeze(buildEmptySnapshot());

        const speedrunView = getSpeedrunPageView(empty);
        expect(speedrunView.runners).toEqual([]);

        const weeklyView = getWeeklyBossPageView(empty);
        expect(weeklyView.preparation.groups).toEqual([]);
        expect(weeklyView.shop.characters).toEqual([]);
    });
});
