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
    calculationPipelineSteps,
    defaultCompiledPipeline,
    parsedCapabilityIds,
} from '../../data/domain/idleonData';
import { Grimoire } from '../../data/domain/grimoire';
import { MasterClasses } from '../../data/domain/masterClasses';
import { Menagerie, menageriePreparedStep } from '../../data/domain/menagerie';
import { EquipmentSets } from '../../data/domain/misc/equipmentSets';
import { Player } from '../../data/domain/player';
import { getSpeedrunPageView, Speedrun } from '../../data/domain/speedrun';
import { UpgradeVault } from '../../data/domain/upgradeVault';
import { getWeeklyBossPageView, WeeklyBoss } from '../../data/domain/weekly-boss';
import { Alchemy, ImpactedByTheTomeBubble } from '../../data/domain/world-2/alchemy/alchemy';
import { Arcade } from '../../data/domain/world-2/arcade';
import { Tome } from '../../data/domain/world-4/tome';
import { Equinox } from '../../data/domain/world-3/equinox';
import { Divinity } from '../../data/domain/world-5/divinity';
import { Gaming } from '../../data/domain/world-5/gaming';
import { Hole } from '../../data/domain/world-5/hole/hole';
import { Sailing } from '../../data/domain/world-5/sailing/sailing';
import { Slab } from '../../data/domain/world-5/slab';
import { Emperor } from '../../data/domain/world-6/emperor';
import { Farming } from '../../data/domain/world-6/farming';
import { RoyalArmory } from '../../data/domain/world-6/royalArmory/royalArmory';
import { Sneaking, sneakingCoreStep, sneakingProgressionStep } from '../../data/domain/world-6/sneaking';
import { Summoning } from '../../data/domain/world-6/summoning';
import { AtomCollider } from '../../data/domain/world-3/construction/atomCollider';
import { Construction } from '../../data/domain/world-3/construction/construction';
import { Deathnote } from '../../data/domain/world-3/construction/deathnote';
import { Printer } from '../../data/domain/world-3/construction/printer';
import { Refinery } from '../../data/domain/world-3/construction/refinery';
import { Traps } from '../../data/domain/world-3/traps';
import { TotalizerBonus, Worship } from '../../data/domain/world-3/worship';
import { Breeding } from '../../data/domain/world-4/breeding';
import { Cooking } from '../../data/domain/world-4/cooking';
import { Lab } from '../../data/domain/world-4/lab';
import { InfiniteStars, Rift, SneakMastery } from '../../data/domain/world-4/rift';
import { StarSigns } from '../../data/domain/starsigns';
import { Card } from '../../data/domain/cards';
import { EquipmentBonus } from '../../data/domain/equipment-effects';
import { AnvilWrapper } from '../../data/domain/world-1/anvil';
import { Forge } from '../../data/domain/world-1/forge';
import { Stamp, StampAutomaticProgression } from '../../data/domain/world-1/stamps';
import { PlayerStatues } from '../../data/domain/world-1/statues';
import { ObolsData } from '../../data/domain/world-2/obols';
import { Votes } from '../../data/domain/world-2/votes';
import { Compass } from '../../data/domain/compass';
import { ZenithMarket } from '../../data/domain/world-7/zenithShop';
import { BigFish } from '../../data/domain/world-7/bigFish';
import { Button } from '../../data/domain/world-7/button';
import { Clamworks } from '../../data/domain/world-7/clamworks';
import { CoralKid } from '../../data/domain/world-7/coralKid';
import { CoralReef } from '../../data/domain/world-7/coralReef';
import { Glimbo, glimboCoreStep } from '../../data/domain/world-7/glimbo';
import { JellyOperator } from '../../data/domain/world-7/jellyOperator';
import { LegendTalents } from '../../data/domain/world-7/legendTalents';
import { Meritocraty } from '../../data/domain/world-7/meritocraty';
import { Minehead } from '../../data/domain/world-7/minehead';
import { ResearchGrid } from '../../data/domain/world-7/research';
import { Spelunking } from '../../data/domain/world-7/spelunking';
import { SushiStation } from '../../data/domain/world-7/sushi';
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

let cachedDefaultLatestSnapshot: AccountSnapshot | undefined;
const getDefaultLatestSnapshot = (): AccountSnapshot => {
    if (!cachedDefaultLatestSnapshot) {
        cachedDefaultLatestSnapshot = buildLatestSnapshot();
    }
    return cachedDefaultLatestSnapshot;
};

let cachedTopologicalPair: {
    forwardOrder: string[];
    reverseOrder: string[];
    forwardSnapshot: AccountSnapshot;
    reverseSnapshot: AccountSnapshot;
} | undefined;
const getTopologicalPairSnapshots = () => {
    if (!cachedTopologicalPair) {
        const forwardPipeline = compilePipeline(
            calculationPipelineSteps,
            parsedCapabilityIds,
            { compareReady: (left, right) => left.id.localeCompare(right.id) },
        );
        const reversePipeline = compilePipeline(
            calculationPipelineSteps,
            parsedCapabilityIds,
            { compareReady: (left, right) => right.id.localeCompare(left.id) },
        );
        cachedTopologicalPair = {
            forwardOrder: forwardPipeline.orderedSteps.map(step => step.id),
            reverseOrder: reversePipeline.orderedSteps.map(step => step.id),
            forwardSnapshot: buildLatestSnapshot({ pipeline: forwardPipeline }),
            reverseSnapshot: buildLatestSnapshot({ pipeline: reversePipeline }),
        };
    }
    return cachedTopologicalPair;
};

const createMinimalStepContext = (): StepContext => ({
    optionListAccount: [1, 2, 3],
    serverVars: { ArcGballPCT: 0 },
    timeAway: { GlobalTime: 1000 },
    rawData: {},
    nowMs: PINNED_NOW_MS,
    lastUpdatedMs: PINNED_NOW_MS,
    charCount: 1,
    playerNames: ['Hero'],
});

describe('Phase 1 — Calculation Graph Engine and Pilot Slices', () => {
    describe('Baseline parity on latest.json across all three pilot slices', () => {
        let snapshot: AccountSnapshot;
        let summary: ReturnType<typeof extractPilotSummary>;

        beforeAll(() => {
            snapshot = getDefaultLatestSnapshot();
            summary = extractPilotSummary(snapshot);
        });

        it('settles Tome <-> Alchemy including all six Tome-scaled bubbles and modifiers without proxy leaks', () => {
            expect(summary.failedSteps).toEqual([]);
            expect(summary.tome.unlocked).toBe(true);
            expect(summary.tome.highestScore).toBe(46838);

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
            expect(summary.royalArmory.builtOutpostCount).toBe(50);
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
            expect(summary.arcade.goldBallGainMultiplier).toBeCloseTo(13.556853270275365, 10);
            expect(summary.arcade.secondsPerBall).toBeGreaterThanOrEqual(1800);
            expect(summary.arcade.maxBalls).toBeGreaterThan(0);

            // Level-1 Reindeer (bonus === 1) doubles Arcade bonuses via arcade.bonuses (keeping Guppy Lv2 matched).
            const level1ReindeerSnapshot = buildLatestSnapshot({
                companions: [{ id: 27, level: 1 }, { id: 178, level: 2 }],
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
            const { forwardOrder, reverseOrder, forwardSnapshot, reverseSnapshot } = getTopologicalPairSnapshots();
            expect(forwardOrder).not.toEqual(reverseOrder);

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
                run: () => ({ highestScore: 0, highestScoreIndex: 0, unlocked: false, totalAccountLevel: 0, totalSkillLevel: 0 }),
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
                        lookup: new Map([['a', { level: 1 }]]),
                        tags: new Set([{ label: 'x' }]),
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
            expect(runMutationCase(foreign => { foreign.lookup.set('b', { level: 2 }); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            expect(runMutationCase(foreign => {
                for (const entry of foreign.lookup.values()) {
                    entry.level = 99;
                }
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
            expect(runMutationCase(foreign => {
                for (const [, entry] of foreign.lookup.entries()) {
                    entry.level = 99;
                }
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
            expect(runMutationCase(foreign => {
                for (const [, entry] of foreign.lookup) {
                    entry.level = 99;
                }
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
            expect(runMutationCase(foreign => {
                foreign.lookup.forEach((entry: { level: number }) => {
                    entry.level = 99;
                });
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
            expect(runMutationCase(foreign => { foreign.tags.add({ label: 'y' }); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            expect(runMutationCase(foreign => {
                for (const tag of foreign.tags.values()) {
                    tag.label = 'mutated';
                }
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
            expect(runMutationCase(foreign => {
                for (const tag of foreign.tags) {
                    tag.label = 'mutated';
                }
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
            expect(runMutationCase(foreign => {
                for (const [, tag] of foreign.tags.entries()) {
                    tag.label = 'mutated';
                }
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
            expect(runMutationCase(foreign => {
                foreign.tags.forEach((tag: { label: string }) => {
                    tag.label = 'mutated';
                });
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
        });

        it('preserves object-key Map/Set lookups across guarded iterators and unwraps Set copies stored on owner', () => {
            const keyObj = { id: 'k1' };
            const valObj = { level: 7 };
            const tagObj = { label: 't1' };
            const rawArcade: { copiedSet?: Set<{ label: string }>; cyclicSet?: Set<unknown> } = {};
            let lookupResults: { mapHas: boolean; mapGetLevel: number | undefined; setHas: boolean } | undefined;

            const lookupStep = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: ['divinity.parsed'],
                run: (owner, deps) => {
                    const foreign = deps.get('divinity.parsed') as unknown as {
                        lookup: Map<{ id: string }, { level: number }>;
                        tags: Set<{ label: string }>;
                    };
                    const [iteratedKey] = foreign.lookup.keys();
                    const [iteratedTag] = foreign.tags.values();
                    lookupResults = {
                        mapHas: foreign.lookup.has(iteratedKey),
                        mapGetLevel: foreign.lookup.get(iteratedKey)?.level,
                        setHas: foreign.tags.has(iteratedTag),
                    };
                    const mutableOwner = owner as unknown as typeof rawArcade;
                    mutableOwner.copiedSet = new Set(foreign.tags);
                    const cyclic = new Set<unknown>();
                    cyclic.add(cyclic);
                    mutableOwner.cyclicSet = cyclic;
                    return owner;
                },
            });

            const compiled = compilePipeline([lookupStep], ['divinity.parsed']);
            const accountData = new Map<string, any>([
                ['arcade', rawArcade],
                ['divinity', {
                    lookup: new Map([[keyObj, valObj]]),
                    tags: new Set([tagObj]),
                }],
            ]);

            executePipeline(compiled, accountData, createMinimalStepContext(), {
                failOnStepError: true,
                guardMode: true,
            });

            expect(lookupResults).toEqual({ mapHas: true, mapGetLevel: 7, setHas: true });
            expect(rawArcade.copiedSet?.has(tagObj)).toBe(true);
            expect(rawArcade.cyclicSet?.has(rawArcade.cyclicSet)).toBe(true);
            expect(() => guardAndFreeze(accountData)).not.toThrow();
        });

        it('recovers explicitly when a step mutates its owner before throwing under failOnStepError: false', () => {
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            const onStepError = jest.fn();
            const rawCompanions = [{ id: 0, owned: true }];
            const rawDivinity = { dootOwned: false, partialWrite: false, storedRef: undefined as unknown };
            let observedFallbackOutput: unknown;

            const failingStep = defineStep({
                id: 'divinity.doot',
                owner: 'divinity',
                requires: ['companions.parsed'],
                run: (owner, deps) => {
                    const mutableOwner = owner as unknown as typeof rawDivinity;
                    mutableOwner.partialWrite = true;
                    mutableOwner.storedRef = deps.get('companions.parsed');
                    throw new Error('mid-mutation failure');
                },
                fallback: owner => {
                    const mutableOwner = owner as unknown as typeof rawDivinity;
                    mutableOwner.dootOwned = false;
                    return { dootOwned: false };
                },
            });
            const downstreamStep = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: ['divinity.doot'],
                run: (owner, deps) => {
                    observedFallbackOutput = deps.get('divinity.doot');
                    return owner;
                },
            });

            try {
                const compiled = compilePipeline([failingStep, downstreamStep], ['companions.parsed']);
                const accountData = new Map<string, any>([
                    ['divinity', rawDivinity],
                    ['arcade', {}],
                    ['companions', rawCompanions],
                ]);

                const result = executePipeline(compiled, accountData, createMinimalStepContext(), {
                    failOnStepError: false,
                    onStepError,
                    guardMode: true,
                });

                expect(result.failedSteps).toEqual(['divinity.doot']);
                expect(onStepError).toHaveBeenCalledWith('divinity.doot', expect.any(Error));
                // Fallback publishes a safe capability for downstream consumers.
                expect(observedFallbackOutput).toEqual({ dootOwned: false });
                // Even though the step threw mid-mutation, any foreign reference written to owner was unwrapped.
                expect(rawDivinity.partialWrite).toBe(true);
                expect(rawDivinity.storedRef).toBe(rawCompanions);
                expect(() => guardAndFreeze(accountData)).not.toThrow();
            } finally {
                consoleErrorSpy.mockRestore();
            }
        });

        it('keeps alerts.core as the sole terminal pipeline step to prevent silent drift', () => {
            const dependedOn = new Set<string>();
            for (const step of calculationPipelineSteps) {
                for (const req of step.requires) {
                    dependedOn.add(req);
                }
            }

            // Every other step must feed into at least one downstream step (transitively reaching alerts.core).
            const terminalSteps = calculationPipelineSteps
                .filter(step => !dependedOn.has(step.id))
                .map(step => step.id);

            expect(terminalSteps).toEqual(['alerts.core']);
        });

        it('enables the single-owner write guard by default in test mode when guardMode is omitted', () => {
            const mutatingStep = defineStep({
                id: 'arcade.rates',
                owner: 'arcade',
                requires: ['divinity.parsed'],
                run: (owner, deps) => {
                    (deps.get('divinity.parsed') as any).godRank = 99;
                    return owner;
                },
            });

            const compiled = compilePipeline([mutatingStep], ['divinity.parsed']);
            const accountData = new Map<string, any>([
                ['arcade', {}],
                ['divinity', { godRank: 1 }],
            ]);

            expect(() => executePipeline(compiled, accountData, createMinimalStepContext(), {
                failOnStepError: true,
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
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
            expect(weeklyViewFirst.preparation.groups).toHaveLength(3);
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

const extractSlice3ASummary = (snapshot: AccountSnapshot) => {
    const menagerie = snapshot.getDomain<Menagerie>('menagerie');
    const glimbo = snapshot.getDomain<Glimbo>('glimbo');
    const upgradeVault = snapshot.getDomain<UpgradeVault>('upgradeVault');
    const minehead = snapshot.getDomain<Minehead>('minehead');
    const sushi = snapshot.getDomain<SushiStation>('sushi');
    const jellyOperator = snapshot.getDomain<JellyOperator>('jellyOperator');
    const research = snapshot.getDomain<ResearchGrid>('research');
    const button = snapshot.getDomain<Button>('button');
    const meritocraty = snapshot.getDomain<Meritocraty>('meritocraty');
    const legendTalents = snapshot.getDomain<LegendTalents>('legendTalents');
    const clamworks = snapshot.getDomain<Clamworks>('clamworks');
    const coralReef = snapshot.getDomain<CoralReef>('coralReef');
    const coralKid = snapshot.getDomain<CoralKid>('coralKid');
    const bigFish = snapshot.getDomain<BigFish>('bigFish');
    const spelunking = snapshot.getDomain<Spelunking>('spelunking');

    return {
        menagerie: {
            lumiPerHour: menagerie.getProgression().lumiPerHour,
            resourceBalances: menagerie.getResourceBalances(),
            availableMissionCount: menagerie.availableMissionCount,
            missions: menagerie.missions.map(mission => ({
                index: mission.index,
                progress: mission.progress,
                available: mission.available,
                ready: mission.ready,
            })),
        },
        glimbo: {
            totalTrades: glimbo.totalTrades,
            dropRateBonusMultiplier: glimbo.dropRateBonusMultiplier,
            trade0: {
                cost: glimbo.trades[0].cost,
                maximumLevel: glimbo.trades[0].maximumLevel,
                nextMaximumLevel: glimbo.trades[0].nextMaximumLevel,
                budgetNoGS: glimbo.getResourceBudget(0, false),
            },
        },
        upgradeVault: {
            costReductionMultiplier: upgradeVault.getCostReductionMultiplier(),
            bonuses: upgradeVault.bonuses.map(bonus => ({
                id: bonus.id,
                maxLevel: bonus.getMaxLevel(),
                cost: bonus.cost,
                costToMax: bonus.costToMax,
            })),
        },
        minehead: {
            doublersOwned: minehead.mineheadDoublersOwned,
            doublersRemaining: minehead.mineheadDoublersRemaining,
            doubledIds: minehead.upgrades.filter(upgrade => upgrade.menagerieDoubled).map(upgrade => upgrade.index),
            dailyTries: minehead.dailyTries,
            baseDamage: minehead.baseDamage,
            currencyGain: minehead.currencyGain,
            tradeDropRateMultiplier: minehead.getTradeDropRateMultiplier(),
            depthChargesSample: minehead.opponents.slice(0, 10).map(opponent => opponent.depthCharges),
        },
        sushi: {
            doublersOwned: sushi.sushiDoublersOwned,
            doublersRemaining: sushi.sushiDoublersRemaining,
            doubledIds: sushi.upgrades.filter(upgrade => upgrade.menagerieDoubled).map(upgrade => upgrade.index),
            bucksPerHour: sushi.getBucksPerHour(),
            fuelPerHour: sushi.getFuelPerHour(),
            fuelCapacity: sushi.getFuelCapacity(),
            dailyKnowledgeEnabled: sushi.dailyKnowledgeEnabled,
        },
        jellyOperator: {
            doublersOwned: jellyOperator.jellyOperatorDoublersOwned,
            doublersRemaining: jellyOperator.jellyOperatorDoublersRemaining,
            doubledIds: jellyOperator.upgrades.filter(upgrade => upgrade.menagerieDoubled).map(upgrade => upgrade.index),
            dailyAllowance: jellyOperator.dailyAllowance,
            bloodcellGainPerDamage: jellyOperator.bloodcellGainPerDamage,
            xpPerHit: jellyOperator.xpPerHit,
            plotPurchasesLeft: jellyOperator.plotPurchasesLeft,
        },
        research: {
            allBonusMultiplier: research.allBonusMultiplier,
            opticalMonocles: research.sources.inputs.opticalMonocles,
            kaleidoscopes: research.sources.inputs.kaleidoscopes,
            linked: research.sources.linked,
        },
        button: {
            pressCount: button.pressCount,
            bonusMultiplier: button.getBonusMultiplier(),
            upcomingTasks: button.getUpcomingTasks(),
        },
        meritocraty: {
            bonusMultiplier: meritocraty.getBonusMultiplier(),
            currentBonus: meritocraty.getCurrentBonus(meritocraty.currentBonusIndex),
        },
        legendTalents: {
            pointsOwned: legendTalents.pointsOwned,
            pointsAvaible: legendTalents.pointsAvaible,
            superTalentBonusLevels: legendTalents.superTalentBonusLevels,
            maxLevelsSample: legendTalents.talents.slice(0, 15).map(talent => talent.getMaxLevel()),
        },
        clamworks: {
            basePearlValue: clamworks.basePearlValue,
            scurgePointsRemaining: clamworks.scurgePointsRemaining,
            scurgeExpPerKill: clamworks.scurgeExpPerKill,
        },
        coralReef: {
            dailyCoralGains: coralReef.dailyCoralGains,
            upgrade3MaxLevel: coralReef.upgrades[3].getMaxLevel(),
        },
        coralKid: {
            totalDivinityLevel: coralKid.totalDivinityLevel,
            classExpMultiplier: coralKid.classExpMultiplier,
            spiralsOnClaim: coralKid.singularity.spiralsOnClaim,
        },
        bigFish: {
            familyLevel: bigFish.familyLevel,
            unlockedCount: bigFish.bonuses.filter(bonus => bonus.unlocked).length,
        },
        spelunking: {
            persistentPower: spelunking.persistentPower,
            hourlyRecharge: spelunking.hourlyRecharge,
            dailyReadLimit: spelunking.dailyReadLimit,
            deepPocketsMultiplier: spelunking.deepPocketsMultiplier,
            char0Efficiency: spelunking.characters[0].efficiency,
            chapter0PageStacks: spelunking.chapters[0].pageStacks,
        },
    };
};

describe('Phase 3A — World 7 & Modern Account', () => {
    it('matches pre-migration baseline values across all Slice 3A domains and freezes cleanly without leaked proxies', () => {
        const snapshot = getDefaultLatestSnapshot();
        const summary = extractSlice3ASummary(snapshot);

        expect(snapshot.failedSteps).toEqual([]);
        expect(summary.menagerie.lumiPerHour).toBeCloseTo(2098.110544635429, 10);
        expect(summary.menagerie.availableMissionCount).toBe(21);
        expect(summary.menagerie.missions.find(m => m.index === 12)?.progress).toBe(402);
        expect(summary.menagerie.missions.find(m => m.index === 13)?.progress).toBe(1362);

        expect(summary.glimbo.totalTrades).toBe(1362);
        expect(summary.glimbo.dropRateBonusMultiplier).toBeCloseTo(1.2043599999999999, 10);
        expect(summary.glimbo.trade0).toEqual({
            cost: 6045,
            maximumLevel: 672,
            nextMaximumLevel: 674,
            budgetNoGS: 81764,
        });
        expect(summary.upgradeVault.costReductionMultiplier).toBe(8);
        const firstGlimboVaultId = snapshot.getDomain<Glimbo>('glimbo').trades[0].data.vaultUpgradeIndex;
        expect(summary.upgradeVault.bonuses.find(b => b.id === firstGlimboVaultId)?.maxLevel).toBe(670);

        expect(summary.minehead.doubledIds).toEqual([5, 7]);
        expect(summary.minehead.dailyTries).toBe(4);
        expect(summary.minehead.baseDamage).toBeCloseTo(19270.768608, 6);
        expect(summary.minehead.currencyGain).toBeCloseTo(31034.8695848705, 6);
        expect(summary.minehead.tradeDropRateMultiplier).toBeCloseTo(1.2043599999999999, 10);

        expect(summary.sushi.doubledIds).toEqual([21, 36]);
        expect(summary.sushi.dailyKnowledgeEnabled).toBe(true);
        expect(summary.sushi.bucksPerHour).toBeCloseTo(1.9184978493699047e+32, -20);
        expect(summary.sushi.fuelPerHour).toBeCloseTo(53178755849.15835, 4);

        expect(summary.jellyOperator.doubledIds).toEqual([17, 38]);
        expect(summary.jellyOperator.dailyAllowance).toBe(6);
        expect(summary.jellyOperator.bloodcellGainPerDamage).toBeCloseTo(111.67895138249295, 10);
        expect(summary.jellyOperator.xpPerHit).toBe(12.65);

        expect(summary.research.allBonusMultiplier).toBe(1.31);
        expect(summary.research.opticalMonocles).toBe(4);
        expect(summary.research.kaleidoscopes).toBe(4);

        expect(summary.button.pressCount).toBe(144);
        expect(summary.button.bonusMultiplier).toBeCloseTo(2.0938749999999997, 10);

        expect(summary.meritocraty.bonusMultiplier).toBe(5.25);
        expect(summary.meritocraty.currentBonus).toBe(51975);

        expect(summary.legendTalents.pointsOwned).toBe(135);
        expect(summary.legendTalents.superTalentBonusLevels).toBe(117);

        expect(summary.clamworks.basePearlValue).toBeCloseTo(3385.8, 10);
        expect(summary.clamworks.scurgePointsRemaining).toBe(0);

        expect(summary.coralReef.dailyCoralGains).toBeCloseTo(339.66065851088587, 10);
        expect(summary.coralReef.upgrade3MaxLevel).toBe(15);

        expect(summary.coralKid.classExpMultiplier).toBeCloseTo(11.978060616922502, 10);
        expect(summary.coralKid.spiralsOnClaim).toBe(0);

        expect(summary.bigFish.familyLevel).toBe(15516);
        expect(summary.bigFish.unlockedCount).toBe(7);

        expect(summary.spelunking.persistentPower).toBeCloseTo(5.640510678612938e+27, -15);
        expect(summary.spelunking.hourlyRecharge).toBeCloseTo(30.298675812975592, 10);
        expect(summary.spelunking.dailyReadLimit).toBe(8);
        expect(summary.spelunking.char0Efficiency).toBeCloseTo(6165964836.95841, 4);

        expect(() => guardAndFreeze(snapshot.getData())).not.toThrow();
    });

    it('produces identical Slice 3A outputs across forward and reverse topological sorts', () => {
        const { forwardOrder, reverseOrder, forwardSnapshot, reverseSnapshot } = getTopologicalPairSnapshots();
        expect(forwardOrder).not.toEqual(reverseOrder);

        expect(extractSlice3ASummary(reverseSnapshot)).toEqual(extractSlice3ASummary(forwardSnapshot));
    });

    it('keeps Menagerie and Glimbo steps strictly single-owner without mutating foreign domains', () => {
        const menagerieOnlyPipeline = compilePipeline([menageriePreparedStep], parsedCapabilityIds);
        const menagerieOnlySnapshot = buildLatestSnapshot({ pipeline: menagerieOnlyPipeline });

        // Running menagerie.prepared alone must not write doubler flags onto Minehead, Sushi, or Jelly Operator.
        expect(menagerieOnlySnapshot.getDomain<Minehead>('minehead').upgrades.some(u => u.menagerieDoubled)).toBe(false);
        expect(menagerieOnlySnapshot.getDomain<SushiStation>('sushi').upgrades.some(u => u.menagerieDoubled)).toBe(false);
        expect(menagerieOnlySnapshot.getDomain<JellyOperator>('jellyOperator').upgrades.some(u => u.menagerieDoubled)).toBe(false);

        const glimboDeps = calculationPipelineSteps.filter(step =>
            step.id === 'research.core'
            || step.id === 'glimbo.core',
        );
        const storageStub = defineStep({
            id: 'storage.core',
            owner: 'storage',
            requires: [],
            run: owner => owner,
        });
        const glimboOnlyPipeline = compilePipeline([storageStub, ...glimboDeps], parsedCapabilityIds);
        const glimboOnlySnapshot = buildLatestSnapshot({ pipeline: glimboOnlyPipeline });

        // Running glimbo.core alone must not write prices or max levels onto UpgradeVault.
        expect(glimboOnlySnapshot.getDomain<UpgradeVault>('upgradeVault').getCostReductionMultipliers().sushiRoll).toBe(1);
        expect(glimboOnlySnapshot.getDomain<UpgradeVault>('upgradeVault').getCostReductionMultipliers().sushiStation).toBe(1);
    });
});

const extractSlice3BSummary = (snapshot: AccountSnapshot) => {
    const gaming = snapshot.getDomain<Gaming>('gaming');
    const summoning = snapshot.getDomain<Summoning>('summoning');
    const slab = snapshot.getDomain<Slab>('slab');
    const sneaking = snapshot.getDomain<Sneaking>('sneaking');
    const sailing = snapshot.getDomain<Sailing>('sailing');
    const farming = snapshot.getDomain<Farming>('farming');
    const hole = snapshot.getDomain<Hole>('hole');
    const emperor = snapshot.getDomain<Emperor>('emperor');
    const construction = snapshot.getDomain<Construction>('construction');
    const collider = snapshot.getDomain<AtomCollider>('collider');
    const equinox = snapshot.getDomain<Equinox>('equinox');
    const cooking = snapshot.getDomain<Cooking>('cooking');
    const rift = snapshot.getDomain<Rift>('rift');
    const players = snapshot.getDomain<Player[]>('players');
    const sneakMastery = rift.bonuses.find(bonus => bonus.name === 'Sneak Mastery') as SneakMastery;

    return {
        gaming: {
            level: gaming.level,
            paletteTotalLevels: gaming.palette.totalLevels,
            paletteBonusLuck: gaming.palette.bonusLuck,
            paletteBonus7: gaming.getPaletteBonus(7),
            paletteBonus28: gaming.getPaletteBonus(28),
            growthCycleSeconds: gaming.garden.growthCycleSeconds,
            harvestBits: gaming.garden.harvestBits,
            logbookBitsMultiplier: gaming.logbook.bitsMultiplier,
            superbitBoardsAccessible: gaming.superbitBoards.map(board => board.accessible),
        },
        summoning: {
            summoningLevel: summoning.summoningLevel,
            doublersOwned: summoning.summoningDoublersOwned,
            doublerMultiplier: summoning.summoningDoublerMultiplier,
            allEssenceMultiplier: summoning.allEssenceMultiplierBreakdown.value,
            essences: summoning.summonEssences.map(essence => ({
                color: essence.color,
                unlocked: essence.unlocked,
                generationPerHour: essence.generationPerHour,
            })),
            bonusesSample: [0, 5, 10, 24, 26].map(index => summoning.getSummoningWinnerBonusFromIndex(index)),
            upgrade79Bonus: summoning.getUpgradeBonusFromIndex(79),
        },
        slab: {
            rawObtainedCount: slab.rawObtainedCount,
            registeredItemCount: slab.registeredItemCount,
            obtainedItemsCount: slab.obtainableItems.filter(item => slab.isItemObtained(item.internalName)).length,
            slabBonusMultiplier: slab.getSlabBonusMultiplier(),
            bonuses: slab.bonuses.map(bonus => ({ type: bonus.type, bonus: bonus.bonus })),
            trophy23Obtained: slab.isItemObtained('Trophy23'),
        },
        sneaking: {
            completedMasteries: sneaking.completedMasteries,
            unlockedFloors: sneaking.getUnlockedFloors(),
            currencyConduitDiscount: sneaking.sneakingUpgrades.find(upgrade => upgrade.index === 8)!.bubbleDiscount,
            gemstoneBonuses: sneaking.gemstones.map(gemstone => gemstone.getBonus()),
            omnijadeAvailable: sneaking.omnijade.getAvailableCount(),
            charmCollectorBonus: sneaking.sneakingUpgrades.find(upgrade => upgrade.index === 11)!.getBonus(),
            ninjas: sneaking.players.map(ninja => ({
                floor: ninja.floor,
                stealth: ninja.stealth,
                detectionChance: ninja.detectionChance,
                jadePerAction: ninja.jadePerAction,
                xpPerAction: ninja.xpPerAction,
            })),
        },
        sailing: {
            highestSailingLevel: sailing.highestSailingLevel,
            maxChests: sailing.maxChests,
            daveyJonesAccountBonus: sailing.daveyJonesAccountBonus,
            researchExpSlabBonus: sailing.getResearchExpSlabBonus(),
            captainExpMultiplier: sailing.captainExpMultiplierBreakdown.value,
            artifactsSample: [2, 8, 10, 18, 20, 32].map(index => sailing.artifacts[index].getBonus()),
            boat0: {
                lootValue: sailing.boats[0]?.getLootValue(),
                speedBaseMath: sailing.boats[0]?.speedBaseMath,
                minTravelTime: sailing.boats[0]?.minTravelTime,
            },
        },
        farming: {
            farmingLevel: farming.farmingLevel,
            organicLabelsOwned: farming.organicLabelsOwned,
            marketCostMultiplier: farming.marketCostMultiplier,
            growthRate: farming.growthRate,
            cropEvolutionValue: farming.cropEvolutionBreakdown.value,
            ogChanceValue: farming.ogChanceBreakdown.value,
            stickerOddsMultiplier: farming.stickerOddsMultiplierBreakdown.value,
            cropScientistBonuses: farming.cropScientist.bonuses.map(bonus => ({
                unlocked: bonus.unlocked,
                bonusValue: bonus.bonusValue,
            })),
            landRank9Player0: farming.landrankDatabase.getUpgradeBonusForPlayer(9, players[0]),
        },
        hole: {
            cavernsOwned: hole.cavernsOwned,
            gambitBonus0: hole.gambit.getBonus(0),
            measurement12: hole.measurements[12].effectiveBenefit,
            opalLedgerEarned: hole.opalLedger.earned,
            monumentBravery4: hole.getMonumentBonus('Bravery', 4),
            coveAccountEffects: hole.cove.accountEffects,
            jarRupieValue: hole.jar.rupieValue,
        },
        emperor: {
            maxEmperorAttempts: emperor.maxEmperorAttempts,
            dailyEmperorTries: emperor.dailyEmperorTries,
            combinedBonusPercent: emperor.getCombinedBonusPercent(),
            effectiveBonuses: emperor.emperorBonuses.map(bonus => emperor.getEffectiveBonus(bonus.index)),
        },
        foreignPulls: {
            constructionGamingCheckoutBoost: construction.library.gamingCheckoutBoost,
            colliderAtom0MaxLevel: collider.atoms[0].getMaxLevel(),
            colliderAtom0Superbit21: collider.atoms[0].superbit21Discount,
            colliderAtom0Superbit23: collider.atoms[0].superbit23MaxLevelBoost,
            equinoxUpgrade4MaxLevel: equinox.upgrades[4].maxLevel,
            equinoxUpgrade4Superbit35: equinox.upgrades[4].bonusLevelFromSuperBit35,
            equinoxUpgrade4Summoning24: equinox.upgrades[4].bonusLevelFromSummoningWinner24,
            cookingMeal0WinnerBonus: cooking.meals[0].winnerBonus,
            riftHighestSneakMastery: sneakMastery.highestMastery,
        },
    };
};

const collectPipelineSubgraph = (targetIds: readonly string[]) => {
    const producerByCap = new Map<string, (typeof calculationPipelineSteps)[number]>();
    for (const step of calculationPipelineSteps) {
        producerByCap.set(step.id, step);
    }
    const included = new Set<string>();
    const visit = (capId: string) => {
        if (parsedCapabilityIds.includes(capId as (typeof parsedCapabilityIds)[number])) {
            return;
        }
        const producer = producerByCap.get(capId);
        if (!producer || included.has(producer.id)) {
            return;
        }
        included.add(producer.id);
        for (const req of producer.requires) {
            visit(req);
        }
    };
    for (const targetId of targetIds) {
        visit(targetId);
    }
    return calculationPipelineSteps.filter(step => included.has(step.id));
};

describe('Phase 3B — World 5 & World 6', () => {
    it('matches pre-migration baseline values across all Slice 3B domains, keeps Item free of obtained state, and freezes cleanly', () => {
        const snapshot = getDefaultLatestSnapshot();
        const summary = extractSlice3BSummary(snapshot);
        const slab = snapshot.getDomain<Slab>('slab');

        expect(snapshot.failedSteps).toEqual([]);
        expect('obtained' in slab.obtainableItems[0]).toBe(false);

        expect(summary.gaming.level).toBe(446);
        expect(summary.gaming.paletteBonusLuck).toBeCloseTo(223.68038430947206, 10);
        expect(summary.gaming.harvestBits).toBeCloseTo(2.181503154355122e+84, -73);

        expect(summary.summoning.allEssenceMultiplier).toBeCloseTo(4611091188412.299, 2);
        expect(summary.summoning.bonusesSample[3]).toBe(15);
        expect(summary.summoning.bonusesSample[4]).toBeCloseTo(251.784, 10);

        expect(summary.slab.obtainedItemsCount).toBe(1656);
        expect(summary.slab.slabBonusMultiplier).toBeCloseTo(1.56, 10);
        expect(summary.slab.trophy23Obtained).toBe(true);

        expect(summary.sneaking.completedMasteries).toBe(6);
        expect(summary.sneaking.ninjas.length).toBeGreaterThan(0);

        expect(summary.sailing.captainExpMultiplier).toBeCloseTo(12158.222222222223, 6);
        expect(summary.sailing.boat0.speedBaseMath).toBeCloseTo(943065.3386858585, 4);

        expect(summary.farming.cropEvolutionValue).toBeCloseTo(2.2306371542935698e+105, -93);
        expect(summary.farming.stickerOddsMultiplier).toBeCloseTo(24670.73284549389, 6);

        expect(summary.hole.opalLedgerEarned).toBe(402);

        expect(summary.emperor.maxEmperorAttempts).toBe(10);
        expect(summary.emperor.combinedBonusPercent).toBeCloseTo(33.6, 10);

        expect(summary.foreignPulls).toEqual({
            constructionGamingCheckoutBoost: 446,
            colliderAtom0MaxLevel: 50,
            colliderAtom0Superbit21: 10,
            colliderAtom0Superbit23: 10,
            equinoxUpgrade4MaxLevel: 48,
            equinoxUpgrade4Superbit35: 10,
            equinoxUpgrade4Summoning24: 15,
            cookingMeal0WinnerBonus: 251.78400000000002,
            riftHighestSneakMastery: 6,
        });

        expect(() => guardAndFreeze(snapshot.getData())).not.toThrow();
    });

    it('produces identical Slice 3B outputs across forward and reverse topological sorts', () => {
        const { forwardOrder, reverseOrder, forwardSnapshot, reverseSnapshot } = getTopologicalPairSnapshots();
        expect(forwardOrder).not.toEqual(reverseOrder);

        expect(extractSlice3BSummary(reverseSnapshot)).toEqual(extractSlice3BSummary(forwardSnapshot));
    });

    it('keeps Gaming, Summoning, and Sneaking steps strictly single-owner without mutating foreign domains', () => {
        const gamingOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['gaming.core']), parsedCapabilityIds),
        });

        expect(gamingOnlySnapshot.getDomain<Gaming>('gaming').level).toBe(446);
        expect(gamingOnlySnapshot.getDomain<Construction>('construction').library.gamingCheckoutBoost).toBe(0);
        expect(gamingOnlySnapshot.getDomain<AtomCollider>('collider').atoms[0].superbit21Discount).toBe(0);
        expect(gamingOnlySnapshot.getDomain<AtomCollider>('collider').atoms[0].superbit23MaxLevelBoost).toBe(0);
        expect(gamingOnlySnapshot.getDomain<Equinox>('equinox').upgrades[4].bonusLevelFromSuperBit35).toBe(0);

        const summoningOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['summoning.core']), parsedCapabilityIds),
        });

        expect(summoningOnlySnapshot.getDomain<Summoning>('summoning').getSummoningWinnerBonusFromIndex(26)).toBeGreaterThan(0);
        expect(summoningOnlySnapshot.getDomain<Equinox>('equinox').upgrades[4].bonusLevelFromSummoningWinner24).toBe(0);
        expect(summoningOnlySnapshot.getDomain<Cooking>('cooking').meals[0].winnerBonus).toBe(0);

        const alchemyStub = defineStep({
            id: 'alchemy.tomeBubbles',
            owner: 'alchemy',
            requires: [],
            run: owner => owner,
        });
        const sneakingOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline([alchemyStub, sneakingProgressionStep, sneakingCoreStep], parsedCapabilityIds),
        });
        const sneakMastery = sneakingOnlySnapshot
            .getDomain<Rift>('rift')
            .bonuses.find(bonus => bonus.name === 'Sneak Mastery') as SneakMastery;

        expect(sneakingOnlySnapshot.getDomain<Sneaking>('sneaking').completedMasteries).toBe(6);
        expect(sneakMastery.highestMastery).toBe(0);

        // Verify Cooking pulls Summoning winner bonus 26 before Lab resolves line widths.
        const preFirstLabSnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['lab.network']), parsedCapabilityIds),
        });
        expect(preFirstLabSnapshot.getDomain<Cooking>('cooking').meals[0].winnerBonus).toBeCloseTo(251.784, 10);
    });
});

const extractSlice3CSummary = (snapshot: AccountSnapshot) => {
    const lab = snapshot.getDomain<Lab>('lab');
    const breeding = snapshot.getDomain<Breeding>('breeding');
    const cooking = snapshot.getDomain<Cooking>('cooking');
    const construction = snapshot.getDomain<Construction>('construction');
    const worship = snapshot.getDomain<Worship>('worship');
    const refinery = snapshot.getDomain<Refinery>('refinery');
    const printer = snapshot.getDomain<Printer>('printer');
    const deathnote = snapshot.getDomain<Deathnote>('deathnote');
    const equinox = snapshot.getDomain<Equinox>('equinox');
    const traps = snapshot.getDomain<Traps>('traps');
    const players = snapshot.getDomain<Player[]>('players');
    const starSigns = snapshot.getDomain<StarSigns>('starsigns');
    const rift = snapshot.getDomain<Rift>('rift');
    const sailing = snapshot.getDomain<Sailing>('sailing');

    const infiniteStars = rift.bonuses.find(bonus => bonus.name === 'Infinite Stars') as InfiniteStars;
    const player0Talents = players[0].talents;

    return {
        lab: {
            bestBuboPlayerID: lab.bestBuboPlayerID,
            playersInTubesIds: lab.playersInTubes.map(player => player.playerID),
            bonuses: lab.bonuses.map(bonus => ({
                index: bonus.index,
                unlocked: bonus.unlocked,
                active: bonus.active,
                bonus: bonus.getBonus(),
            })),
            jewels: lab.jewels.map(jewel => ({
                index: jewel.index,
                available: jewel.available,
                active: jewel.active,
                bonusMultiplier: jewel.bonusMultiplier,
                bonus: jewel.getBonus(),
            })),
            lineWidths: players.map(player => ({
                playerID: player.playerID,
                labLineWidth: lab.getPlayerLineWidth(player.playerID),
                labSupped: lab.isPlayerSupped(player.playerID),
                playerLineWidth: player.labInfo.lineWidth,
                playerSupped: player.labInfo.supped,
                chips: player.labInfo.chips.map(chip => chip.chip?.index ?? -1),
                cardChip0: player.cardInfo.equippedCards[0]?.chipBoost ?? 0,
                cardChip7: player.cardInfo.equippedCards[7]?.chipBoost ?? 0,
                starSignHasChip: player.starSigns.some(sign => sign.hasChip),
            })),
        },
        starsigns: {
            unlockedHasChip: starSigns.unlockedStarSigns.some(sign => sign.hasChip),
            infinityHasChip: starSigns.infinityStarSigns.some(sign => sign.hasChip),
        },
        breeding: {
            shinyBonuses: breeding.shinyBonuses.map(bonus => ({
                index: bonus.data.index,
                bonus: bonus.getBonus(),
            })),
            eggCapacity: breeding.eggCapacity,
            totalEggTime: breeding.totalEggTime,
            petDamage: breeding.getPetDamageMultiplier(),
            shinySpeedMulti: breeding.shinySpeedMulti,
            breedingSpeedMulti: breeding.breedingSpeedMulti,
            territory0Trek: breeding.territory[0].trekkingSpeedHr,
        },
        cooking: {
            bestBerserkerId: cooking.bestBerserker?.playerID ?? -1,
            totalCookingSpeed: cooking.totalCookingSpeed.value,
            mealsDiscovered: cooking.mealsDiscovered,
            meal0: {
                shinyBonus: cooking.meals[0].shinyBonus,
                winnerBonus: cooking.meals[0].winnerBonus,
                mainframeBonus: cooking.meals[0].mainframeBonus,
                companion162Bonus: cooking.meals[0].companion162Bonus,
                maxLevel: cooking.meals[0].maxLevel,
                bonus: cooking.meals[0].getBonus(),
            },
            linePctBonus: cooking.getMealBonusForKey('LinePct'),
            pxLineBonus: cooking.getMealBonusForKey('PxLine'),
            masteryRate: cooking.getMasteryExperienceRate(),
            ribbonsDailyCount: cooking.ribbons.dailyQuantity.dailyCount,
            ribbonsAvgRank: cooking.ribbons.averageDailyRank,
            noMealLeftBehindTarget: cooking.noMealLeftBehind.targetMealIndex,
        },
        construction: {
            trimmedSlotCount: construction.trimmedSlotCount,
            bestBuildingTimingRate: construction.bestBuildingTiming?.normalBuildSpeed ?? 0,
            bestBuildingTimingTrimmed: construction.bestBuildingTiming?.trimmedBuildSpeed ?? 0,
            libraryMaxBookLevel: construction.library.maximumBookLevel,
            libraryVipMembership: construction.library.vipMembership,
            libraryCheckoutSpeed: construction.library.libCheckoutSpeed,
            player0BookableCount: player0Talents.filter(talent => talent.libraryMaxLevel !== undefined).length,
            player0LibraryMaxSample: player0Talents.find(talent => talent.libraryMaxLevel !== undefined)?.libraryMaxLevel ?? 0,
        },
        worship: {
            totalWaves: worship.totalizer.totalWaves,
            totalizerUnlocked: worship.totalizer.unlocked,
            totalizerCooking: worship.totalizer.getBonus(TotalizerBonus.Cooking),
            totalizerDamage: worship.totalizer.getBonus(TotalizerBonus.Damage),
            bestWizardPlayerID: worship.bestWizardPlayerID,
            totalData: worship.totalData,
            dementiaSetAlwaysActive: worship.dementiaSetAlwaysActive,
            totem0SoulRewards: worship.totemInfo[0].getSoulRewards(10000),
            player0Charge: worship.playerData[0].estimatedCharge,
        },
        refinery: {
            shinyBonusSpeed: refinery.shinyBonusSpeed,
            speedMultiplier: refinery.speedBreakdown.value,
            polySpeedMultiplier: refinery.polymerizationSpeedBreakdown.value,
            cycleTimes: {
                Combustion: refinery.cycleInfo.Combustion.cycleTime,
                Synthesis: refinery.cycleInfo.Synthesis.cycleTime,
                Polymerization: refinery.cycleInfo.Polymerization.cycleTime,
            },
            salts: Object.entries(refinery.salts).map(([name, salt]) => ({
                name,
                outputPerHour: salt.outputPerHour,
                consumedPerHour: salt.consumedPerHour,
                balancePerHour: salt.balancePerHour,
                maxSafeRank: salt.maxSafeRank,
                fuelTimeSeconds: salt.fuelTimeSeconds,
            })),
        },
        printer: {
            slotsUnlocked: printer.slotsUnlocked,
            accountTalent178Bonus: printer.accountTalent178Bonus,
            divineKnightOrbKills: printer.divineKnightOrbKills,
            outputMultiplier: printer.printingTotalBoostBreakdown.value,
            sampleRates: players.map(player => printer.getSampleRate(player.playerID)),
            sample0InLab: printer.samples[0][0].inLab,
            sample0Harriep: printer.samples[0][0].harriep,
            oakActive: printer.GetTotalActive('OakTree'),
        },
        deathnote: {
            hasRiftBonus: deathnote.hasRiftBonus,
            hasMinibosses: deathnote.hasMinibosses,
            totalWorldRank: deathnote.getTotalWorldRank(),
            minibossRank: deathnote.getMinibossRank(),
            totalRank: deathnote.getTotalRank(),
            eclipseSkullsBonus: deathnote.getEclipseSkullsDamageBonus(),
        },
        equinox: {
            barRate: equinox.bar.rate,
            barMax: equinox.bar.max,
            upgrade4MaxLevel: equinox.upgrades[4].maxLevel,
        },
        traps: {
            shinyCritterRewardMultiplier: traps.getShinyCritterRewardMultiplier(),
            regularCritterCount0: traps.regularCritterCounts[0],
            shinyCritterCount0: traps.shinyCritterCounts[0],
            trapRewardsLength: traps.trapRewards.length,
        },
        foreignPulls: {
            riftInfiniteStarsShinyBonus: infiniteStars.shinyBonus,
            sailingShinyMinSpeedBonus: sailing.shinyMinSpeedBonus,
            sailingBoat0MinTravelTime: sailing.boats[0].minTravelTime,
        },
    };
};

describe('Phase 3C — World 3 & World 4', () => {
    it('matches pre-migration baseline values across all Slice 3C domains, foreign pulls, and freezes cleanly', () => {
        const snapshot = getDefaultLatestSnapshot();
        const summary = extractSlice3CSummary(snapshot);

        expect(snapshot.failedSteps).toEqual([]);

        expect(summary.lab.bestBuboPlayerID).toBe(8);
        expect(summary.lab.playersInTubesIds).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(summary.lab.bonuses[0].bonus).toBeCloseTo(122.4, 10);
        expect(summary.lab.jewels[16].bonus).toBeCloseTo(25.6, 10);
        expect(summary.lab.lineWidths[0]).toEqual({
            playerID: 0,
            labLineWidth: 14741,
            labSupped: true,
            playerLineWidth: 14741,
            playerSupped: true,
            chips: [21, 20, 9, 17, 16, 15, 8],
            cardChip0: 2,
            cardChip7: 2,
            starSignHasChip: true,
        });
        expect(summary.starsigns).toEqual({
            unlockedHasChip: true,
            infinityHasChip: true,
        });

        expect(summary.breeding.eggCapacity).toBe(15);
        expect(summary.breeding.totalEggTime).toBeCloseTo(227.41823620466477, 8);
        expect(summary.breeding.petDamage).toBeCloseTo(893.0405456167396, 8);
        expect(summary.breeding.shinySpeedMulti).toBeCloseTo(20980.688229468302, 6);
        expect(summary.breeding.breedingSpeedMulti).toBeCloseTo(61241.31980267731, 6);

        expect(summary.cooking.bestBerserkerId).toBe(0);
        expect(summary.cooking.mealsDiscovered).toBe(74);
        expect(summary.cooking.meal0).toEqual({
            shinyBonus: 17,
            winnerBonus: 251.78400000000002,
            mainframeBonus: 25.6,
            companion162Bonus: 1.6,
            maxLevel: 160,
            bonus: 6503.1119509824,
        });
        expect(summary.cooking.linePctBonus).toBeCloseTo(835.738877344, 8);
        expect(summary.cooking.pxLineBonus).toBe(502);
        expect(summary.cooking.ribbonsDailyCount).toBeCloseTo(11.764613309352516, 8);
        expect(summary.cooking.noMealLeftBehindTarget).toBe(41);

        expect(summary.construction.trimmedSlotCount).toBe(6);
        expect(summary.construction.libraryMaxBookLevel).toBe(389);
        expect(summary.construction.libraryVipMembership).toBeCloseTo(33921.86290249216, 6);
        expect(summary.construction.player0BookableCount).toBe(77);
        expect(summary.construction.player0LibraryMaxSample).toBe(389);

        expect(summary.worship.totalWaves).toBe(1170);
        expect(summary.worship.totalizerCooking).toBe(1521);
        expect(summary.worship.bestWizardPlayerID).toBe(4);
        expect(summary.worship.dementiaSetAlwaysActive).toBe(true);
        expect(summary.worship.totem0SoulRewards).toBe(643192);

        expect(summary.refinery.shinyBonusSpeed).toBe(38);
        expect(summary.refinery.speedMultiplier).toBeCloseTo(164.34827166775634, 8);
        expect(summary.refinery.polySpeedMultiplier).toBeCloseTo(450.21690889955, 8);
        expect(summary.refinery.cycleTimes).toEqual({
            Combustion: 6,
            Synthesis: 22,
            Polymerization: 800,
        });

        expect(summary.printer.slotsUnlocked).toBe(10);
        expect(summary.printer.outputMultiplier).toBeCloseTo(1900.2814864591833, 6);
        expect(summary.printer.sample0InLab).toBe(true);
        expect(summary.printer.sample0Harriep).toBe(true);
        expect(summary.printer.oakActive).toBe(2608345384601542.5);

        expect(summary.deathnote).toEqual({
            hasRiftBonus: true,
            hasMinibosses: true,
            totalWorldRank: 2080,
            minibossRank: 16,
            totalRank: 2096,
            eclipseSkullsBonus: 400,
        });

        expect(summary.equinox.barRate).toBeCloseTo(218333.97005705905, 6);
        expect(summary.equinox.barMax).toBe(975548);
        expect(summary.equinox.upgrade4MaxLevel).toBe(48);

        expect(summary.traps.shinyCritterRewardMultiplier).toBe(1);
        expect(summary.traps.regularCritterCount0).toEqual({
            id: 'Critter1',
            count: 1050000000,
            location: 'Jungle Perimeter',
        });
        expect(summary.traps.trapRewardsLength).toBe(2);

        expect(summary.foreignPulls).toEqual({
            riftInfiniteStarsShinyBonus: 82,
            sailingShinyMinSpeedBonus: 10,
            sailingBoat0MinTravelTime: 30,
        });

        expect(() => guardAndFreeze(snapshot.getData())).not.toThrow();
    });

    it('produces identical Slice 3C outputs across forward and reverse topological sorts', () => {
        const { forwardOrder, reverseOrder, forwardSnapshot, reverseSnapshot } = getTopologicalPairSnapshots();
        expect(forwardOrder).not.toEqual(reverseOrder);

        expect(extractSlice3CSummary(reverseSnapshot)).toEqual(extractSlice3CSummary(forwardSnapshot));
    });

    it('keeps Lab, Breeding, and Construction steps strictly single-owner without mutating foreign domains', () => {
        const labOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['lab.network']), parsedCapabilityIds),
        });
        const labOnlyPlayers = labOnlySnapshot.getDomain<Player[]>('players');
        const labOnlyStarSigns = labOnlySnapshot.getDomain<StarSigns>('starsigns');

        expect(labOnlySnapshot.getDomain<Lab>('lab').getPlayerLineWidth(0)).toBe(14741);
        expect(labOnlySnapshot.getDomain<Lab>('lab').isPlayerSupped(0)).toBe(true);
        expect(labOnlyPlayers[0].labInfo.lineWidth).toBe(0);
        expect(labOnlyPlayers[0].labInfo.supped).toBe(false);
        expect(labOnlyPlayers[0].cardInfo.equippedCards[0].chipBoost).toBe(1);
        expect(labOnlyPlayers[0].starSigns[0].hasChip).toBe(false);
        expect(labOnlyStarSigns.unlockedStarSigns[0].hasChip).toBe(false);

        const breedingOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['breeding.shinies']), parsedCapabilityIds),
        });
        const breedingOnlyInfiniteStars = breedingOnlySnapshot
            .getDomain<Rift>('rift')
            .bonuses.find(bonus => bonus.name === 'Infinite Stars') as InfiniteStars;

        const breedingOnlyBreeding = breedingOnlySnapshot.getDomain<Breeding>('breeding');
        const getShinyBonus = (index: number) =>
            breedingOnlyBreeding.shinyBonuses.find(bonus => bonus.data.index === index)?.getBonus() ?? 0;

        expect(getShinyBonus(3)).toBe(82);
        expect(getShinyBonus(15)).toBe(38);
        expect(getShinyBonus(18)).toBe(10);
        expect(getShinyBonus(20)).toBe(17);
        expect(breedingOnlyInfiniteStars.shinyBonus).toBe(0);
        expect(breedingOnlySnapshot.getDomain<Refinery>('refinery').shinyBonusSpeed).toBe(0);
        expect(breedingOnlySnapshot.getDomain<Sailing>('sailing').shinyMinSpeedBonus).toBe(0);
        expect(breedingOnlySnapshot.getDomain<Cooking>('cooking').meals[0].shinyBonus).toBe(0);

        const libraryOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['construction.libraryBookLevels']), parsedCapabilityIds),
        });
        expect(libraryOnlySnapshot.getDomain<Construction>('construction').library.maximumBookLevel).toBe(389);
        expect(
            libraryOnlySnapshot.getDomain<Player[]>('players')[0].talents.every(talent => talent.libraryMaxLevel === undefined),
        ).toBe(true);
    });

    it('reflects Silkrode Nanochip unequip cleanly in a rebuilt snapshot without mutating the prior snapshot', () => {
        const originalSnapshot = getDefaultLatestSnapshot();
        const saveWithoutSilkrode = loadTestSave('latest');
        const rawLab = saveWithoutSilkrode.getJson<number[][]>('Lab', []).map(row => [...row]);
        for (let playerIndex = 1; playerIndex <= 11 && playerIndex < rawLab.length; playerIndex++) {
            rawLab[playerIndex] = rawLab[playerIndex].map(chipId => (chipId === 15 ? -1 : chipId));
        }
        saveWithoutSilkrode.addField('Lab', JSON.stringify(rawLab) as unknown as object);

        const updatedSnapshot = buildSnapshot(saveWithoutSilkrode, {
            charNames: saveWithoutSilkrode.get('playerNames'),
            companions: normalizeCompanionStates(saveWithoutSilkrode.get('companions')),
            serverVars: saveWithoutSilkrode.get('servervars'),
            isStatic: true,
            nowMs: PINNED_NOW_MS,
            failOnStepError: true,
            pipeline: defaultCompiledPipeline,
            guardMode: true,
        });

        expect(originalSnapshot.getDomain<StarSigns>('starsigns').unlockedStarSigns.some(sign => sign.hasChip)).toBe(true);
        expect(originalSnapshot.getDomain<Player[]>('players')[0].starSigns.some(sign => sign.hasChip)).toBe(true);

        expect(updatedSnapshot.getDomain<StarSigns>('starsigns').unlockedStarSigns.some(sign => sign.hasChip)).toBe(false);
        expect(updatedSnapshot.getDomain<StarSigns>('starsigns').infinityStarSigns.some(sign => sign.hasChip)).toBe(false);
        expect(updatedSnapshot.getDomain<Player[]>('players')[0].starSigns.some(sign => sign.hasChip)).toBe(false);
    });
});

const extractSlice3DSummary = (snapshot: AccountSnapshot) => {
    const stamps = snapshot.getDomain<Stamp[][]>('stamps');
    const stampAutomaticProgression = snapshot.getDomain<StampAutomaticProgression>('stampAutomaticProgression');
    const obols = snapshot.getDomain<ObolsData>('obols');
    const cards = snapshot.getDomain<Card[]>('cards');
    const statues = snapshot.getDomain<PlayerStatues[]>('statues');
    const anvil = snapshot.getDomain<AnvilWrapper>('anvil');
    const forge = snapshot.getDomain<Forge>('forge');
    const starSigns = snapshot.getDomain<StarSigns>('starsigns');
    const players = snapshot.getDomain<Player[]>('players');
    const alerts = snapshot.getDomain<Alerts>('alerts');
    const account = snapshot.getDomain<Account>('account');
    const votes = snapshot.getDomain<Votes>('votes');
    const compass = snapshot.getDomain<Compass>('compass');
    const zenithMarket = snapshot.getDomain<ZenithMarket>('zenithMarket');
    const alchemy = snapshot.getDomain<Alchemy>('alchemy');
    const firstStamp = stamps[0][0];
    const firstPlayer = players[0];
    const firstObolStats = obols.getStats(firstPlayer.playerID);
    const firstAnvil = anvil.playerAnvils[firstPlayer.playerID];

    return {
        stamps: {
            firstBonus: firstStamp.getBonus(),
            labMultiplier: firstStamp.labMultiplier,
            baseStatVaultMultiplier: firstStamp.baseStatVaultMultiplier,
            pristineCharmMultiplier: firstStamp.pristineCharmMultiplier,
            sigilDiscount: firstStamp.sigilDiscount,
            atomDiscount: firstStamp.atomDiscount,
            vialDiscount: firstStamp.vialDiscount,
            gildedAvailable: firstStamp.gildedAvailable,
            gildedCount: firstStamp.gildedCount,
            maxCarryAmount: firstStamp.maxCarryAmount,
            canUpgradeWithMats: firstStamp.canUpgradeWithMats,
            exaltedBonus: compass.getExaltedStampBonus(),
        },
        stampAutomaticProgression: {
            gildedStampGainChancePercent: stampAutomaticProgression.gildedStampGainChancePercent,
            noStampLeftBehindLevelsPerDay: stampAutomaticProgression.noStampLeftBehindLevelsPerDay,
            noStampLeftBehindSources: { ...stampAutomaticProgression.noStampLeftBehindSources },
        },
        obols: {
            player0Str: firstObolStats.getProperty('STR'),
            player0Agi: firstObolStats.getProperty('AGI'),
            player0Wis: firstObolStats.getProperty('WIS'),
            player0Luk: firstObolStats.getProperty('LUK'),
            player0WeaponPower: firstObolStats.getProperty('Weapon_Power'),
            player0DropRarity: firstObolStats.getBonus(EquipmentBonus.DropRarity),
        },
        cards: {
            passiveCount: cards.filter(card => card.passive).length,
            gameThresholdCount: cards[0].gameThresholdCount,
            player0Card0: {
                id: firstPlayer.cardInfo.equippedCards[0].id,
                bonus: firstPlayer.cardInfo.equippedCards[0].getBonus(),
                legendTalentBoost: firstPlayer.cardInfo.equippedCards[0].legendTalentBoost,
            },
        },
        statues: {
            player0Sample: statues[0].statues.slice(0, 3).map(statue => statue.getBonus(firstPlayer)),
        },
        anvil: {
            player0Speed: firstAnvil.anvilSpeed,
            player0XP: firstAnvil.anvilXP,
            player0Capacity: firstAnvil.productCapacity,
            player0Discount: firstAnvil.costDiscount,
            player0SmithingPoints: firstAnvil.pointsFromSmithing,
        },
        forge: {
            slot0Brimestone: forge.slots[0].brimestone,
            slot0GodshardCardBonus: forge.slots[0].godshardCardBonus,
            slot0MenagerieMultiplier: forge.slots[0].menagerieMultiplier,
        },
        starsigns: {
            summoningLevel: starSigns.summoningLevel,
            tesseractBonusToSeraph: starSigns.tesseractBonusToSeraph,
            seraphCosmosBonus: starSigns.getSeraphCosmosBonus(),
            unlockedCount: starSigns.unlockedStarSigns.length,
            infinityCount: starSigns.infinityStarSigns.length,
        },
        account: {
            totalMoney: account.totalMoney,
            votesCurrentBonus: votes.getCurrentBonus(votes.currentBonusIndex),
            nonDepositedClusters: zenithMarket.nonDepositedClusters,
            liquid0Capacity: alchemy.liquids[0].capacity,
        },
        players: players.map(player => ({
            playerID: player.playerID,
            str: player.stats.strength,
            agi: player.stats.agility,
            wis: player.stats.wisdom,
            luk: player.stats.luck,
            maxHP: player.health.maxHPBreakdown.value,
            maxMP: player.health.maxMPBreakdown.value,
            weaponPower: player.stats.weaponPower,
            defence: player.stats.defence,
            accuracy: player.stats.accuracy,
            dropRate: player.stats.dropRateMultiplier,
            maxDamage: player.stats.maxDamage,
            classExp: player.stats.classExpMultiplier,
            gearStr: player.gear.getProperty('STR'),
            gearWeaponPower: player.gear.getProperty('Weapon_Power'),
            talentPoints0: player.talentPoints[0],
        })),
        alerts: {
            total: alerts.allAlerts.length,
            general: alerts.generalAlerts.length,
            wasting: alerts.wastingAlerts.length,
            ready: alerts.readyAlerts.length,
            ids: alerts.allAlerts.map(alert => alert.id),
        },
    };
};

describe('Phase 3D — World 1-2, Characters & Alerts', () => {
    it('matches pre-migration baseline values across Slice 3D domains, character stats, and Alerts with zero legacy blocks', () => {
        expect(defaultCompiledPipeline.orderedSteps[defaultCompiledPipeline.orderedSteps.length - 1].id).toBe('alerts.core');

        const deferForgePipeline = compilePipeline(calculationPipelineSteps, parsedCapabilityIds, {
            compareReady: (left, right) => {
                if (left.id === 'forge.core') return 1;
                if (right.id === 'forge.core') return -1;
                if (left.id === 'alerts.core') return -1;
                if (right.id === 'alerts.core') return 1;
                return left.id.localeCompare(right.id);
            },
        });
        expect(deferForgePipeline.orderedSteps[deferForgePipeline.orderedSteps.length - 1].id).toBe('alerts.core');

        const snapshot = getDefaultLatestSnapshot();
        const summary = extractSlice3DSummary(snapshot);
        const players = snapshot.getDomain<Player[]>('players');
        const alerts = snapshot.getDomain<Alerts>('alerts');

        expect(snapshot.failedSteps).toEqual([]);

        expect(summary.stamps).toEqual({
            firstBonus: 1827.5,
            labMultiplier: 2,
            baseStatVaultMultiplier: 4.3,
            pristineCharmMultiplier: 1.25,
            sigilDiscount: 525,
            atomDiscount: 90,
            vialDiscount: 247.51999999999998,
            gildedAvailable: true,
            gildedCount: 251,
            maxCarryAmount: 15198031044,
            canUpgradeWithMats: true,
            exaltedBonus: 226.53372434017595,
        });
        expect(summary.stampAutomaticProgression).toEqual({
            gildedStampGainChancePercent: 185.02,
            noStampLeftBehindLevelsPerDay: 11,
            noStampLeftBehindSources: { bundle: 5, eventShop: 0, summoning: 6 },
        });
        expect(summary.obols.player0Str).toBeCloseTo(63.10526315789474, 10);
        expect(summary.obols.player0Luk).toBe(175);
        expect(summary.obols.player0WeaponPower).toBeCloseTo(24.96, 10);
        expect(summary.cards).toEqual({
            passiveCount: 147,
            gameThresholdCount: 6,
            player0Card0: { id: 'wolfB', bonus: 52.5, legendTalentBoost: 75 },
        });
        expect(summary.statues.player0Sample[0]).toBeCloseTo(2383723.3995729606, 6);
        expect(summary.anvil.player0Speed).toBeCloseTo(203498596498.0412, 2);
        expect(summary.anvil.player0XP).toBeCloseTo(6736.647609887387, 8);
        expect(summary.anvil.player0Capacity).toBe(503006115);
        expect(summary.anvil.player0SmithingPoints).toBe(164);
        expect(summary.forge).toEqual({
            slot0Brimestone: true,
            slot0GodshardCardBonus: 210,
            slot0MenagerieMultiplier: 1,
        });
        expect(summary.starsigns).toEqual({
            summoningLevel: 224,
            tesseractBonusToSeraph: 6,
            seraphCosmosBonus: 5,
            unlockedCount: 80,
            infinityCount: 80,
        });
        expect(summary.players[0].str).toBe(3740483);
        expect(summary.players[0].maxHP).toBeCloseTo(329475484553.9678, 2);
        expect(summary.players[0].maxMP).toBe(2264165.75);
        expect(summary.players[0].weaponPower).toBeCloseTo(3046.8226192966467, 8);
        expect(summary.players[0].dropRate).toBeCloseTo(8346.971197581222, 8);
        expect(summary.players[0].maxDamage).toBeCloseTo(3.5028524273198905e+29, -18);
        expect(summary.players[0].classExp).toBeCloseTo(18388490670881.3, 0);
        expect(summary.players[0].talentPoints0).toEqual({ tab: 'Basics', spent: 4569, totalOwned: 16949 });

        expect(summary.alerts.total).toBe(67);
        expect(summary.alerts.general).toBe(32);
        expect(summary.alerts.wasting).toBe(40);
        expect(summary.alerts.ready).toBe(27);

        // Stored player references on alerts must unwrap cleanly to real Player instances.
        const playerAlert = alerts.allAlerts.find(alert => alert.player !== undefined);
        expect(playerAlert).toBeDefined();
        expect(playerAlert!.player).toBe(players[playerAlert!.playerId!]);

        expect(() => guardAndFreeze(snapshot.getData())).not.toThrow();
    });

    it('produces identical Slice 3D outputs across forward and reverse topological sorts', () => {
        const { forwardOrder, reverseOrder, forwardSnapshot, reverseSnapshot } = getTopologicalPairSnapshots();
        expect(forwardOrder).not.toEqual(reverseOrder);

        expect(extractSlice3DSummary(reverseSnapshot)).toEqual(extractSlice3DSummary(forwardSnapshot));
    });

    it('keeps Stamps, Cards, Obols, and StarSigns steps strictly single-owner without mutating foreign domains', () => {
        const stampsOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['stamps.settled']), parsedCapabilityIds),
        });
        expect(stampsOnlySnapshot.getDomain<Stamp[][]>('stamps')[0][0].labMultiplier).toBe(2);
        expect(
            stampsOnlySnapshot.getDomain<StampAutomaticProgression>('stampAutomaticProgression').gildedStampGainChancePercent,
        ).toBe(0);
        expect(
            stampsOnlySnapshot.getDomain<StampAutomaticProgression>('stampAutomaticProgression').noStampLeftBehindLevelsPerDay,
        ).toBe(0);

        const cardsOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['cards.core']), parsedCapabilityIds),
        });
        expect(cardsOnlySnapshot.getDomain<Card[]>('cards').filter(card => card.passive).length).toBe(147);
        expect(cardsOnlySnapshot.getDomain<Player[]>('players')[0].cardInfo.equippedCards[0].legendTalentBoost).toBe(0);
        expect(cardsOnlySnapshot.getDomain<Player[]>('players')[0].cardInfo.equippedCards[0].gameThresholdCount).toBe(4);

        const obolsOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['obols.properties']), parsedCapabilityIds),
        });
        expect(obolsOnlySnapshot.getDomain<ObolsData>('obols').getStats(0).getProperty('STR')).toBeCloseTo(63.10526315789474, 10);
        expect(obolsOnlySnapshot.getDomain<Player[]>('players')[0].gear.getProperty('STR')).toBe(0);

        const starSignsOnlySnapshot = buildLatestSnapshot({
            pipeline: compilePipeline(collectPipelineSubgraph(['starsigns.labChip']), parsedCapabilityIds),
        });
        expect(starSignsOnlySnapshot.getDomain<StarSigns>('starsigns').unlockedStarSigns[0].hasChip).toBe(true);
        expect(starSignsOnlySnapshot.getDomain<Player[]>('players')[0].starSigns.every(sign => !sign.hasChip && sign.meritocratyBonus === 0)).toBe(true);
    });
});
