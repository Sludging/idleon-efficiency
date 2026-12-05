import { Cloudsave } from '../../data/domain/cloudsave';
import {
    compilePipeline,
    defineLegacyBlock,
    defineStep,
    executePipeline,
    type StepContext,
} from '../../data/domain/base/pipeline';
import { Companion } from '../../data/domain/companions';
import { normalizeCompanionStates } from '../../data/domain/companions/companionState';
import {
    AccountSnapshot,
    buildSnapshot,
    calculationPipelineNodes,
    defaultCompiledPipeline,
    parsedCapabilityIds,
} from '../../data/domain/idleonData';
import { Alerts } from '../../data/domain/alerts';
import { Grimoire } from '../../data/domain/grimoire';
import { MasterClasses } from '../../data/domain/masterClasses';
import { EquipmentSets } from '../../data/domain/misc/equipmentSets';
import { Player } from '../../data/domain/player';
import { Alchemy, ImpactedByTheTomeBubble } from '../../data/domain/world-2/alchemy/alchemy';
import { Arcade } from '../../data/domain/world-2/arcade';
import { Tome } from '../../data/domain/world-4/tome';
import * as labModule from '../../data/domain/world-4/lab';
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

        it('throws on foreign-domain mutations (direct, nested, Array, Map, Set, and smuggled) in test mode', () => {
            const runMutationCase = (mutate: (owner: any, foreign: any) => void) => {
                const mutatingStep = defineStep({
                    id: 'arcade.rates',
                    owner: 'arcade',
                    requires: ['divinity.parsed'],
                    run: (owner, deps) => {
                        mutate(owner, deps.get('divinity.parsed'));
                        return owner;
                    },
                });
                const compiled = compilePipeline([mutatingStep], ['divinity.parsed']);
                const accountData = new Map<string, any>([
                    ['arcade', { storedRef: undefined as unknown }],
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

            // Direct property write
            expect(runMutationCase((_owner, foreign) => { foreign.godRank = 99; })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            // Nested property write
            expect(runMutationCase((_owner, foreign) => { foreign.nested.count = 99; })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            // Array mutator
            expect(runMutationCase((_owner, foreign) => { foreign.gods.push({ unlocked: true }); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            // Map mutator
            expect(runMutationCase((_owner, foreign) => { foreign.lookup.set('b', 2); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            // Set mutator
            expect(runMutationCase((_owner, foreign) => { foreign.tags.add('y'); })).toThrow(
                /cannot mutate read-only dependency "divinity\.parsed"/,
            );
            // Smuggled write after assigning foreign ref onto owner
            expect(runMutationCase((owner, foreign) => {
                owner.storedRef = foreign.nested;
                owner.storedRef.count = 42;
            })).toThrow(/cannot mutate read-only dependency "divinity\.parsed"/);
        });

        it('blocks cross-step foreign mutations through references previously stored on owner (S1)', () => {
            const linkStep = defineStep({
                id: 'divinity.links',
                owner: 'divinity',
                requires: ['players.parsed'],
                run: (owner: any, deps) => {
                    owner.playerInfo = [{ player: (deps.get('players.parsed') as readonly any[])[0] }];
                    return { dootOwned: false, godRank: 0, gamingGrowthMinorLinkBonus: 0 };
                },
            });
            const laterMutatingStep = defineStep({
                id: 'divinity.blessings',
                owner: 'divinity',
                requires: ['divinity.links'],
                run: (owner: any) => {
                    owner.playerInfo[0].player.level = 999;
                    return owner;
                },
            });

            const compiled = compilePipeline([linkStep, laterMutatingStep], ['players.parsed']);
            const rawPlayer = { playerID: 0, level: 10 };
            const rawDivinity = { playerInfo: [] as { player: typeof rawPlayer }[], byId: new Map<number, typeof rawPlayer>() };
            const accountData = new Map<string, any>([
                ['divinity', rawDivinity],
                ['players', [rawPlayer]],
            ]);

            expect(() => executePipeline(compiled, accountData, createMinimalStepContext(), {
                failOnStepError: true,
                guardMode: true,
            })).toThrow(/Step "divinity\.blessings" cannot mutate read-only dependency "players"/);
            expect(rawDivinity.playerInfo[0].player).toBe(rawPlayer);
            expect(rawPlayer.level).toBe(10);

            // Map.values() on owner also wraps stored foreign references as read-only.
            const mapLinkStep = defineStep({
                id: 'divinity.links',
                owner: 'divinity',
                requires: ['players.parsed'],
                run: (owner: any, deps) => {
                    owner.byId.set(0, (deps.get('players.parsed') as readonly any[])[0]);
                    return { dootOwned: false, godRank: 0, gamingGrowthMinorLinkBonus: 0 };
                },
            });
            const mapIterMutatorStep = defineStep({
                id: 'divinity.blessings',
                owner: 'divinity',
                requires: ['divinity.links'],
                run: (owner: any) => {
                    for (const player of owner.byId.values()) {
                        player.level = 99;
                    }
                    return owner;
                },
            });
            const mapCompiled = compilePipeline([mapLinkStep, mapIterMutatorStep], ['players.parsed']);
            expect(() => executePipeline(mapCompiled, new Map<string, any>([
                ['divinity', { byId: new Map() }],
                ['players', [rawPlayer]],
            ]), createMinimalStepContext(), {
                failOnStepError: true,
                guardMode: true,
            })).toThrow(/Step "divinity\.blessings" cannot mutate read-only dependency "players"/);
            expect(rawPlayer.level).toBe(10);

            // Guarded Map.get/has and Set.has match foreign keys/items returned by their own iterators,
            // while preserving composite array/object key identity and nested guards (S8).
            const arrayKey = [1, 2];
            const collectionStep1 = defineStep({
                id: 'divinity.links',
                owner: 'divinity',
                requires: ['players.parsed'],
                run: (owner: any, deps) => {
                    const player = (deps.get('players.parsed') as readonly any[])[0];
                    const plainKey = { ref: player };
                    owner.byPlayer.set(player, 42);
                    owner.byPlayer.set(arrayKey, 99);
                    owner.byPlayer.set(plainKey, 7);
                    owner.playerSet.add(player);
                    owner.playerSet.add(arrayKey);
                    expect(owner.byPlayer.has(player)).toBe(true);
                    expect(owner.byPlayer.get(player)).toBe(42);
                    expect(owner.byPlayer.has(arrayKey)).toBe(true);
                    expect(owner.byPlayer.get(arrayKey)).toBe(99);
                    expect(owner.byPlayer.has(plainKey)).toBe(true);
                    expect(owner.playerSet.has(player)).toBe(true);
                    expect(owner.playerSet.has(arrayKey)).toBe(true);
                    // Plain-object key keeps nested foreign guard intact instead of mutating caller's object.
                    expect(() => { plainKey.ref.level = 123; }).toThrow(/cannot mutate read-only dependency "players\.parsed"/);
                    return { dootOwned: false, godRank: 0, gamingGrowthMinorLinkBonus: 0 };
                },
            });
            const collectionStep2 = defineStep({
                id: 'divinity.blessings',
                owner: 'divinity',
                requires: ['divinity.links'],
                run: (owner: any) => {
                    const keys = [...owner.byPlayer.keys()];
                    const iterKey = keys[0];
                    expect(owner.byPlayer.has(iterKey)).toBe(true);
                    expect(owner.byPlayer.get(iterKey)).toBe(42);
                    expect(owner.byPlayer.has(arrayKey)).toBe(true);
                    const [iterItem] = [...owner.playerSet.values()];
                    expect(owner.playerSet.has(iterItem)).toBe(true);
                    expect(owner.playerSet.has(arrayKey)).toBe(true);
                    // Yielded foreign references remain read-only.
                    expect(() => { iterKey.level = 99; }).toThrow(/cannot mutate read-only dependency "players"/);
                    expect(() => { iterItem.level = 99; }).toThrow(/cannot mutate read-only dependency "players"/);
                    // Nested arrow getter on a composite key uses the active step's guard and leaves no lingering write traps (S10).
                    const compositeKey = keys.find(k => k && typeof k === 'object' && 'ref' in k);
                    expect(compositeKey.ref.getLevel()).toBe(10);
                    expect(() => { compositeKey.ref.setLevel(99); }).toThrow(/Step "divinity\.blessings" cannot mutate read-only dependency "players"/);
                    return owner;
                },
            });
            const playerWithArrow = {
                playerID: 0,
                level: 10,
                getLevel: () => playerWithArrow.level,
                setLevel: (v: number) => { playerWithArrow.level = v; },
            };
            executePipeline(
                compilePipeline([collectionStep1, collectionStep2], ['players.parsed']),
                new Map<string, any>([
                    ['divinity', { byPlayer: new Map(), playerSet: new Set() }],
                    ['players', [playerWithArrow]],
                ]),
                createMinimalStepContext(),
                { failOnStepError: true, guardMode: true },
            );
            // No write traps remain on the raw dependency after step 2 finishes.
            playerWithArrow.level = 11;
            expect(playerWithArrow.level).toBe(11);
        });

        it('blocks mutations performed via own arrow methods that capture raw this and cleans up added keys on throw (S2)', () => {
            const arcade = new Arcade('arcade');
            arcade.maxClaimTime = 100;

            const arrowMutatorStep = defineStep({
                id: 'tome.bonuses',
                owner: 'tome',
                requires: ['arcade.parsed'],
                run: (owner, deps) => {
                    deps.get('arcade.parsed').setMaxClaimTime(10);
                    return owner;
                },
            });

            const compiled = compilePipeline([arrowMutatorStep], ['arcade.parsed']);
            const accountData = new Map<string, any>([
                ['tome', {}],
                ['arcade', arcade],
            ]);

            expect(() => executePipeline(compiled, accountData, createMinimalStepContext(), {
                failOnStepError: true,
                guardMode: true,
            })).toThrow(/cannot mutate read-only dependency "arcade\.parsed"/);
            expect(arcade.maxClaimTime).toBe(100);

            // Adding a new property and throwing must still clean up the added key on the foreign object.
            const foreignWithThrowingArrow: any = {
                addAndThrow: () => {
                    foreignWithThrowingArrow.leaked = true;
                    throw new Error('boom');
                },
            };
            const throwStep = defineStep({
                id: 'tome.bonuses',
                owner: 'tome',
                requires: ['arcade.parsed'],
                run: (owner, deps) => {
                    (deps.get('arcade.parsed') as any).addAndThrow();
                    return owner;
                },
            });
            expect(() => executePipeline(
                compilePipeline([throwStep], ['arcade.parsed']),
                new Map<string, any>([['tome', {}], ['arcade', foreignWithThrowingArrow]]),
                createMinimalStepContext(),
                { failOnStepError: true, guardMode: true },
            )).toThrow('boom');
            expect('leaked' in foreignWithThrowingArrow).toBe(false);
        });

        it('omits cloudsave from StepContext and blocks context metadata mutations including via descriptors (S3)', () => {
            const contextMutatingStep = (mutate: (ctx: any) => void) => {
                const step = defineStep({
                    id: 'arcade.rates',
                    owner: 'arcade',
                    requires: [],
                    run: (owner, _deps, ctx) => {
                        mutate(ctx);
                        return owner;
                    },
                });
                const compiled = compilePipeline([step], []);
                const accountData = new Map<string, any>([['arcade', {}]]);
                return () => executePipeline(compiled, accountData, createMinimalStepContext(), {
                    cloudsave: Cloudsave.fromJSON({}),
                    failOnStepError: true,
                    guardMode: true,
                });
            };

            let hasCloudsave = true;
            contextMutatingStep(ctx => { hasCloudsave = 'cloudsave' in ctx; })();
            expect(hasCloudsave).toBe(false);

            expect(contextMutatingStep(ctx => { ctx.serverVars.ArcGballPCT = 999; })).toThrow(
                /cannot mutate read-only dependency "context"/,
            );
            expect(contextMutatingStep(ctx => { ctx.optionListAccount.push(999); })).toThrow(
                /cannot mutate read-only dependency "context"/,
            );
            expect(contextMutatingStep(ctx => { ctx.timeAway.GlobalTime = 0; })).toThrow(
                /cannot mutate read-only dependency "context"/,
            );
            expect(contextMutatingStep(ctx => {
                const desc = Object.getOwnPropertyDescriptor(ctx, 'timeAway');
                desc!.value.GlobalTime = 0;
            })).toThrow(/cannot mutate read-only dependency "context"/);
        });

        it('records failures and calls onStepError even if a tolerant-mode fallback throws (S4)', () => {
            const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
            const statueSpy = jest.spyOn(RoyalArmory.prototype, 'getTotalRoyalStatueLevels').mockImplementation(() => {
                throw new Error('simulated statue read failure');
            });
            const onStepError = jest.fn();
            try {
                for (const guardMode of [true, false]) {
                    onStepError.mockClear();
                    const save = loadTestSave('latest');
                    const snap = buildSnapshot(save, {
                        charNames: save.get('playerNames'),
                        companions: normalizeCompanionStates(save.get('companions')),
                        serverVars: save.get('servervars'),
                        isStatic: true,
                        nowMs: PINNED_NOW_MS,
                        companionOverrides: [],
                        failOnStepError: false,
                        onStepError,
                        guardMode,
                    });
                    expect(snap.initialized).toBe(true);
                    expect(snap.failedSteps).toContain('royalArmory.early');
                    expect(onStepError).toHaveBeenCalledWith('royalArmory.early', expect.any(Error));
                }

                // When a step's fallback throws, direct AND transitive dependents (including legacy blocks) are skipped (S4 & S9).
                for (const guardMode of [true, false]) {
                    const middleRan = jest.fn();
                    const downstreamRan = jest.fn();
                    const legacyEntryRan = jest.fn();
                    const afterLegacyRan = jest.fn();
                    const independentRan = jest.fn();
                    const failingProducer = defineStep({
                        id: 'tome.score',
                        owner: 'tome',
                        requires: [],
                        run: () => { throw new Error('producer failure'); },
                        fallback: () => { throw new Error('fallback failure'); },
                    });
                    const middleConsumer = defineStep({
                        id: 'alchemy.tomeBubbles',
                        owner: 'alchemy',
                        requires: ['tome.score'],
                        run: (owner, deps) => {
                            middleRan(deps.get('tome.score').highestScore);
                            return owner;
                        },
                    });
                    const downstreamConsumer = defineStep({
                        id: 'tome.bonuses',
                        owner: 'tome',
                        requires: ['alchemy.tomeBubbles'],
                        run: owner => {
                            downstreamRan();
                            return owner;
                        },
                    });
                    const dependentLegacyBlock = defineLegacyBlock({
                        id: 'legacy.postTomePreArcadeRates',
                        requires: ['tome.bonuses'],
                        phaseLabel: 'post-processing',
                        persistResult: false,
                        entries: [{ key: 'legacyEntry', run: () => legacyEntryRan() }],
                        publishes: {
                            'stamps.core': data => data.get('stamps'),
                        },
                    });
                    const afterLegacyStep = defineStep({
                        id: 'arcade.rates',
                        owner: 'arcade',
                        requires: ['stamps.core'],
                        run: owner => {
                            afterLegacyRan();
                            return owner;
                        },
                    });
                    const independentStep = defineStep({
                        id: 'divinity.doot',
                        owner: 'divinity',
                        requires: [],
                        run: () => {
                            independentRan();
                            return { dootOwned: false };
                        },
                    });
                    const compiled = compilePipeline([
                        failingProducer,
                        middleConsumer,
                        downstreamConsumer,
                        dependentLegacyBlock,
                        afterLegacyStep,
                        independentStep,
                    ], []);
                    const result = executePipeline(
                        compiled,
                        new Map<string, any>([
                            ['tome', {}],
                            ['alchemy', {}],
                            ['stamps', []],
                            ['arcade', {}],
                            ['divinity', {}],
                        ]),
                        createMinimalStepContext(),
                        { cloudsave: Cloudsave.fromJSON({}), failOnStepError: false, onStepError, guardMode },
                    );
                    expect(result.failedSteps).toEqual([
                        'tome.score',
                        'alchemy.tomeBubbles',
                        'tome.bonuses',
                        'legacy.postTomePreArcadeRates',
                        'arcade.rates',
                    ]);
                    expect(middleRan).not.toHaveBeenCalled();
                    expect(downstreamRan).not.toHaveBeenCalled();
                    expect(legacyEntryRan).not.toHaveBeenCalled();
                    expect(afterLegacyRan).not.toHaveBeenCalled();
                    expect(independentRan).toHaveBeenCalledTimes(1);
                }
            } finally {
                statueSpy.mockRestore();
                consoleErrorSpy.mockRestore();
            }
        });

        it('runs labLineWidths Tome-Alchemy refresh through the guarded step executor (S5)', () => {
            const labSpy = jest.spyOn(labModule, 'updateLabLineWidths').mockImplementationOnce(() => true);
            let callCount = 0;
            const originalUpdateBonuses = Tome.prototype.updateBonuses;
            const tomeSpy = jest.spyOn(Tome.prototype, 'updateBonuses').mockImplementation(function (
                this: Tome,
                tomeScore,
                alchemy,
                grimoire,
                equipmentSet,
                eventShop,
                optionListAccount,
            ) {
                callCount++;
                if (callCount === 2) {
                    // Attempt foreign mutation during the forced labLineWidths refresh.
                    (alchemy as Alchemy).vialBonusMultiplier = 999;
                }
                return originalUpdateBonuses.call(this, tomeScore, alchemy, grimoire, equipmentSet, eventShop, optionListAccount);
            });

            try {
                expect(() => buildLatestSnapshot({ guardMode: true })).toThrow(
                    /cannot mutate read-only dependency "alchemy\.tomeBubbles"/,
                );
                expect(callCount).toBe(2);
            } finally {
                tomeSpy.mockRestore();
                labSpy.mockRestore();
            }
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
