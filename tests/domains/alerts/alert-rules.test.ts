import {
    Alerts,
    AlertType,
    DEFAULT_ALERT_RULES,
    evaluateAlerts,
    updateAlerts,
    type AlertPreferences,
} from '../../../data/domain/alerts';
import { Activity } from '../../../data/domain/player';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import { SummonEssenceColor } from '../../../data/domain/world-6/summoning';

function makePlayer(overrides: Record<string, any> = {}) {
    const skills = new Map<SkillsIndex, { level: number }>(overrides.skillsEntries ?? []);
    return {
        playerID: overrides.playerID ?? 0,
        playerName: overrides.playerName ?? 'Hero',
        skills,
        getActivityType: () => overrides.activity ?? Activity.Fighting,
        cardInfo: overrides.cardInfo ?? {
            getBonusForId: (id: number) => (overrides.cardSetBonusIds?.includes(id) ? 10 : 0),
            getCardSetText: () => 'Test Card Set',
            getCardSetIcon: () => 'CardSet0',
            equippedCards: overrides.equippedCards ?? [],
        },
        talents: overrides.talents ?? [],
        getCurrentCooldown: (skillIndex: number) => overrides.cooldowns?.[skillIndex] ?? 999,
        activePrayers: overrides.activePrayers ?? [],
        afkFor: overrides.afkFor ?? 0,
        gear: overrides.gear ?? { equipment: [], tools: [], food: [] },
        getClassImageData: () => ({ location: 'ClassIcons1', width: 36, height: 36 }),
    };
}

function makeAccountData(overrides: Record<string, any> = {}): Map<string, any> {
    const data = new Map<string, any>();
    data.set('alerts', new Alerts('alerts'));
    data.set('players', overrides.players ?? [makePlayer({ cardSetBonusIds: [0] })]);
    data.set('companions', overrides.companions ?? []);
    data.set('divinity', overrides.divinity ?? { playerInfo: [] });
    data.set('anvil', overrides.anvil ?? { playerAnvils: [{ production: [], currentlySelect: [0] }] });
    data.set('obols', overrides.obols ?? { playerObols: [[]] });
    data.set('worship', overrides.worship ?? {
        playerData: [{ currentCharge: 0, maxCharge: 100 }],
        totalData: { maxCharge: 100, overFlowTime: 3600 },
    });
    data.set('prayers', overrides.prayers ?? [
        undefined,
        undefined,
        { data: { name: 'Unending Energy' }, getImageData: () => ({ location: 'Prayer2', width: 36, height: 36 }) },
    ]);
    data.set('refinery', overrides.refinery ?? { salts: {} });
    data.set('traps', overrides.traps ?? { playerTraps: [] });
    data.set('arcade', overrides.arcade ?? { maxBalls: 100, ballsToClaim: 10 });
    data.set('construction', overrides.construction ?? { buildings: [] });
    data.set('equinox', overrides.equinox ?? {
        bar: { current: 10, max: 100 },
        upgrades: [
            { unlocked: true, level: 0, maxLevel: 5 },
            ...Array(8).fill({ unlocked: false, level: 0, maxLevel: 5 }),
            { unlocked: true, level: 0, maxLevel: 5, isCapped: () => false },
        ],
        challenges: [{ index: 16, complete: false }],
    });
    data.set('farming', overrides.farming ?? { farmPlots: [] });
    data.set('storage', overrides.storage ?? { amountInStorage: () => 0 });
    data.set('summoning', overrides.summoning ?? {
        summonUpgrades: [],
        summonEssences: [],
    });
    data.set('sailing', overrides.sailing ?? {
        enderCaptainUnlocked: false,
        shopCaptainUnlocked: 0,
        shopCaptains: [],
    });
    return data;
}

function makePrefs(partial: Partial<AlertPreferences> = {}): AlertPreferences {
    return {
        mutedRuleIds: [],
        mutedAlertKeys: [],
        excludedPlayerIds: [],
        thresholds: {},
        hideInfoTier: false,
        ...partial,
    };
}

describe('Modular Alerts rule registry', () => {
    it('registers unique rules with valid tiers, worlds, and routes', () => {
        const ids = DEFAULT_ALERT_RULES.map(rule => rule.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(DEFAULT_ALERT_RULES.every(r => r.tier === 'wasting' || r.tier === 'ready')).toBe(true);
        // Prayers live on /world-3/worship (regression fix for 404 /world-3/prayers).
        const prayerRule = DEFAULT_ALERT_RULES.find(r => r.id === 'player.prayer.unending-energy-overcap');
        expect(prayerRule?.targetRoute).toBe('/world-3/worship');
    });

    describe('Player alert rules', () => {
        it('player.card-set.suboptimal triggers for suboptimal fighting/lab/skilling, skips optimal sets, and suppresses when no card set is unlocked', () => {
            const bad = evaluateAlerts(makeAccountData({
                players: [
                    makePlayer({ playerID: 0, activity: Activity.Fighting, cardSetBonusIds: [] }),
                    makePlayer({ playerID: 1, activity: Activity.Lab, cardSetBonusIds: [0] }),
                    makePlayer({ playerID: 2, activity: Activity.Skilling, cardSetBonusIds: [0] }),
                ],
            }));
            expect(bad.allAlerts.filter(a => a.ruleId === 'player.card-set.suboptimal')).toHaveLength(3);

            const good = evaluateAlerts(makeAccountData({
                players: [
                    makePlayer({ playerID: 0, activity: Activity.Fighting, cardSetBonusIds: [0] }),
                    makePlayer({ playerID: 1, activity: Activity.Lab, cardSetBonusIds: [2] }),
                    makePlayer({ playerID: 2, activity: Activity.Skilling, cardSetBonusIds: [3] }),
                ],
            }));
            expect(good.allAlerts.filter(a => a.ruleId === 'player.card-set.suboptimal')).toHaveLength(0);

            const noSetUnlocked = evaluateAlerts(makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        activity: Activity.Fighting,
                        cardInfo: {
                            cardSet: { id: -1, text: "You don't have one equipped!", bonus: 0 },
                            getBonusForId: () => 0,
                            getCardSetText: () => '',
                            getCardSetIcon: () => '',
                            equippedCards: [],
                        },
                    }),
                ],
            }).set('cards', [{ count: 0 }]));
            expect(noSetUnlocked.allAlerts.filter(a => a.ruleId === 'player.card-set.suboptimal')).toHaveLength(0);
        });

        it('player.divinity.arctis-in-lab and global.crafting.luckier-lad are no longer registered noisy rules', () => {
            expect(DEFAULT_ALERT_RULES.some(r => r.id === 'player.divinity.arctis-in-lab')).toBe(false);
            expect(DEFAULT_ALERT_RULES.some(r => r.id === 'global.crafting.luckier-lad')).toBe(false);
            expect(DEFAULT_ALERT_RULES.some(r => r.id === 'global.sneaking.ninja-knocked-out')).toBe(false);
        });

        it('player.activity.idle triggers only for Activity.Unknown', () => {
            const idle = evaluateAlerts(makeAccountData({
                players: [makePlayer({ activity: Activity.Unknown })],
            }));
            expect(idle.allAlerts.filter(a => a.ruleId === 'player.activity.idle')).toHaveLength(1);

            const active = evaluateAlerts(makeAccountData({
                players: [makePlayer({ activity: Activity.Fighting, cardSetBonusIds: [0] })],
            }));
            expect(active.allAlerts.filter(a => a.ruleId === 'player.activity.idle')).toHaveLength(0);
        });

        it('player.divinity.meditation-style emits AlertType.DivinityStyleBad (regression fix) across level brackets', () => {
            const result = evaluateAlerts(makeAccountData({
                players: [
                    makePlayer({ playerID: 0, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Divinity, { level: 45 }]] }),
                    makePlayer({ playerID: 1, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Divinity, { level: 85 }]] }),
                ],
                divinity: {
                    playerInfo: [
                        { active: false, style: { name: 'Kinesis' }, gods: [] },
                        { active: true, style: { name: 'Zen' }, gods: [] },
                    ],
                },
            }));
            const styleAlerts = result.allAlerts.filter(a => a.ruleId === 'player.divinity.meditation-style');
            expect(styleAlerts).toHaveLength(2);
            expect(styleAlerts.every(a => a.type === AlertType.DivinityStyleBad)).toBe(true);

            const optimal = evaluateAlerts(makeAccountData({
                players: [
                    makePlayer({ playerID: 0, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Divinity, { level: 45 }]] }),
                    makePlayer({ playerID: 1, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Divinity, { level: 85 }]] }),
                ],
                divinity: {
                    playerInfo: [
                        { active: false, style: { name: 'TranQi' }, gods: [] },
                        { active: true, style: { name: 'Mindful' }, gods: [] },
                    ],
                },
            }));
            expect(optimal.allAlerts.filter(a => a.ruleId === 'player.divinity.meditation-style')).toHaveLength(0);
        });

        it('player.cards.passive-equipped triggers only when a passive card is equipped', () => {
            const triggered = evaluateAlerts(makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], equippedCards: [{ passive: true }] })],
            }));
            expect(triggered.allAlerts.filter(a => a.ruleId === 'player.cards.passive-equipped')).toHaveLength(1);

            const clean = evaluateAlerts(makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], equippedCards: [{ passive: false }] })],
            }));
            expect(clean.allAlerts.filter(a => a.ruleId === 'player.cards.passive-equipped')).toHaveLength(0);
        });

        it('player.anvil.capacity and player.anvil.unused-hammer honor thresholds and hammer selection', () => {
            const data = makeAccountData({
                anvil: {
                    playerAnvils: [{
                        production: [{ displayName: 'Thread', timeTillCap: 30 * 60, data: { item: 'Thread' } }],
                        currentlySelect: [0, -1],
                    }],
                },
            });

            // Default threshold (0 min): Thread (30 min left) does not trigger, unused hammer does
            const defaultEval = evaluateAlerts(data);
            expect(defaultEval.allAlerts.filter(a => a.ruleId === 'player.anvil.capacity')).toHaveLength(0);
            expect(defaultEval.allAlerts.filter(a => a.ruleId === 'player.anvil.unused-hammer')).toHaveLength(1);

            // Custom threshold (45 min): Thread now triggers as nearing cap (not full)
            const earlyWarn = evaluateAlerts(data, makePrefs({ thresholds: { 'player.anvil.capacity': 45 } }));
            const anvilAlerts = earlyWarn.allAlerts.filter(a => a.ruleId === 'player.anvil.capacity');
            expect(anvilAlerts).toHaveLength(1);
            expect(anvilAlerts[0].title).toBe('Anvil nearing capacity');
            expect(anvilAlerts[0].text).toContain('hits capacity in 30m');
        });

        it('player.obols.empty-slots gates on W2 and respects configurable minEmptySlots threshold', () => {
            const w1Data = makeAccountData({
                obols: {
                    playerObols: [[
                        { item: { internalName: 'Blank' } },
                        { item: { internalName: 'Blank' } },
                    ]],
                },
            });
            expect(evaluateAlerts(w1Data).allAlerts.filter(a => a.ruleId === 'player.obols.empty-slots')).toHaveLength(0);

            const data = makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Alchemy, { level: 5 }]] })],
                obols: {
                    playerObols: [[
                        { item: { internalName: 'Blank' } },
                        { item: { internalName: 'Blank' } },
                        { item: { internalName: 'ObolBronze0' } },
                    ]],
                },
            });
            expect(evaluateAlerts(data).allAlerts.filter(a => a.ruleId === 'player.obols.empty-slots')).toHaveLength(1);
            expect(evaluateAlerts(data, makePrefs({ thresholds: { 'player.obols.empty-slots': 3 } }))
                .allAlerts.filter(a => a.ruleId === 'player.obols.empty-slots')).toHaveLength(0);
        });

        it('player.traps.missing triggers on W3 when placed traps are below equipped trap box capacity', () => {
            const data = makeAccountData({
                players: [makePlayer({
                    playerID: 0,
                    cardSetBonusIds: [0],
                    skillsEntries: [[SkillsIndex.Construction, { level: 10 }]],
                    gear: {
                        equipment: [],
                        tools: [undefined, undefined, undefined, undefined, { internalName: 'TrapBoxSet3' }],
                        food: [],
                    },
                })],
                traps: {
                    playerTraps: [[
                        { placed: true, isReady: () => false },
                    ]],
                },
            });
            const missing = evaluateAlerts(data).wastingAlerts.filter(a => a.ruleId === 'player.traps.missing');
            expect(missing).toHaveLength(1);
            expect(missing[0].type).toBe(AlertType.TrapsMissing);
            expect(missing[0].count).toBeGreaterThan(0);
        });

        it('player.worship.charge-full gates on W3 and respects percentFull threshold', () => {
            const data = makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Worship, { level: 10 }]] })],
                worship: {
                    playerData: [{ currentCharge: 90, maxCharge: 100 }],
                    totalData: { maxCharge: 100, overFlowTime: 3600 },
                },
            });
            expect(evaluateAlerts(data).allAlerts.filter(a => a.ruleId === 'player.worship.charge-full')).toHaveLength(0);
            expect(evaluateAlerts(data, makePrefs({ thresholds: { 'player.worship.charge-full': 85 } }))
                .allAlerts.filter(a => a.ruleId === 'player.worship.charge-full')).toHaveLength(1);
        });

        it('player.talent.cooldown-ready triggers only for tracked talents at <= 0 cooldown', () => {
            const data = makeAccountData({
                players: [makePlayer({
                    cardSetBonusIds: [0],
                    talents: [
                        { skillIndex: 32, level: 10, name: 'Printer Go Brrr', getImageData: () => ({ location: 'UISkillIcon32', width: 36, height: 36 }) },
                        { skillIndex: 130, level: 5, name: 'Refinery Throttle', getImageData: () => ({ location: 'UISkillIcon130', width: 36, height: 36 }) },
                    ],
                    cooldowns: { 32: 0, 130: 120 },
                })],
            });
            const cdAlerts = evaluateAlerts(data).allAlerts.filter(a => a.ruleId === 'player.talent.cooldown-ready');
            expect(cdAlerts).toHaveLength(1);
            expect(cdAlerts[0].title).toContain('Printer Go Brrr');
        });

        it('player.prayer.unending-energy-overcap respects maxAfkHours threshold and formats title with it', () => {
            const data = makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], activePrayers: [2], afkFor: 11 * 3600 })],
            });
            const defaultAlerts = evaluateAlerts(data).allAlerts.filter(a => a.ruleId === 'player.prayer.unending-energy-overcap');
            expect(defaultAlerts).toHaveLength(1);
            expect(defaultAlerts[0].title).toContain('>10 hours');

            const customAlerts = evaluateAlerts(data, makePrefs({ thresholds: { 'player.prayer.unending-energy-overcap': 8 } }))
                .allAlerts.filter(a => a.ruleId === 'player.prayer.unending-energy-overcap');
            expect(customAlerts).toHaveLength(1);
            expect(customAlerts[0].title).toContain('>8 hours');

            expect(evaluateAlerts(data, makePrefs({ thresholds: { 'player.prayer.unending-energy-overcap': 12 } }))
                .allAlerts.filter(a => a.ruleId === 'player.prayer.unending-energy-overcap')).toHaveLength(0);

            // Sparse prayer array must not throw when slot 2 is undefined
            const sparsePrayers = makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], activePrayers: [2], afkFor: 11 * 3600 })],
                prayers: [undefined, undefined, undefined],
            });
            expect(evaluateAlerts(sparsePrayers).allAlerts.filter(a => a.ruleId === 'player.prayer.unending-energy-overcap')).toHaveLength(0);
        });
    });

    describe('Global alert rules', () => {
        const w2Player = () => makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Alchemy, { level: 5 }]] });
        const w3Player = () => makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Construction, { level: 5 }], [SkillsIndex.Worship, { level: 5 }]] });

        it('global.worship.charge-overflow gates on W3, triggers at overFlowTime <= 0, and ignores NaN overflow', () => {
            const overflow = evaluateAlerts(makeAccountData({
                players: [w3Player()],
                worship: { playerData: [], totalData: { maxCharge: 500, overFlowTime: 0, chargeRate: 10 } },
            }));
            expect(overflow.generalAlerts.filter(a => a.ruleId === 'global.worship.charge-overflow')).toHaveLength(1);

            const nanOverflow = evaluateAlerts(makeAccountData({
                players: [w3Player()],
                worship: { playerData: [], totalData: { maxCharge: 500, overFlowTime: Number.NaN, chargeRate: 0 } },
            }));
            expect(nanOverflow.generalAlerts.filter(a => a.ruleId === 'global.worship.charge-overflow')).toHaveLength(0);

            const ok = evaluateAlerts(makeAccountData({
                players: [w3Player()],
                worship: { playerData: [], totalData: { maxCharge: 500, overFlowTime: 60, chargeRate: 10 } },
            }));
            expect(ok.generalAlerts.filter(a => a.ruleId === 'global.worship.charge-overflow')).toHaveLength(0);
        });

        it('global.refinery.salt-rank-up triggers when unlocked salt reaches or exceeds cap', () => {
            const result = evaluateAlerts(makeAccountData({
                players: [w3Player()],
                refinery: {
                    salts: {
                        Refinery1: { unlocked: true, progress: 100, getCap: () => 100 },
                        Refinery2: { unlocked: false, progress: 100, getCap: () => 100 },
                        Refinery3: { unlocked: true, progress: 50, getCap: () => 100 },
                    },
                },
            }));
            const saltAlerts = result.generalAlerts.filter(a => a.ruleId === 'global.refinery.salt-rank-up');
            expect(saltAlerts).toHaveLength(1);
            expect(saltAlerts[0].title).toContain('Refinery1');
        });

        it('global.traps.ready respects minReadyCount threshold', () => {
            const data = makeAccountData({
                players: [w3Player()],
                traps: {
                    playerTraps: [[
                        { placed: true, isReady: () => true },
                        { placed: true, isReady: () => true },
                        { placed: false, isReady: () => true },
                    ]],
                },
            });
            expect(evaluateAlerts(data).generalAlerts.filter(a => a.ruleId === 'global.traps.ready')).toHaveLength(1);
            expect(evaluateAlerts(data, makePrefs({ thresholds: { 'global.traps.ready': 3 } }))
                .generalAlerts.filter(a => a.ruleId === 'global.traps.ready')).toHaveLength(0);
        });

        it('global.arcade.balls-capped gates on W2 and triggers when ballsToClaim >= maxBalls', () => {
            expect(evaluateAlerts(makeAccountData({ arcade: { maxBalls: 50, ballsToClaim: 50 } }))
                .generalAlerts.filter(a => a.ruleId === 'global.arcade.balls-capped')).toHaveLength(0);
            expect(evaluateAlerts(makeAccountData({ players: [w2Player()], arcade: { maxBalls: 50, ballsToClaim: 50 } }))
                .generalAlerts.filter(a => a.ruleId === 'global.arcade.balls-capped')).toHaveLength(1);
            expect(evaluateAlerts(makeAccountData({ players: [w2Player()], arcade: { maxBalls: 50, ballsToClaim: 49 } }))
                .generalAlerts.filter(a => a.ruleId === 'global.arcade.balls-capped')).toHaveLength(0);
        });

        it('global.construction.buildings-finished counts finished buildings', () => {
            const result = evaluateAlerts(makeAccountData({
                players: [w3Player()],
                construction: { buildings: [[{ finishedUpgrade: true }, { finishedUpgrade: false }]] },
            }));
            expect(result.generalAlerts.filter(a => a.ruleId === 'global.construction.buildings-finished')).toHaveLength(1);
        });

        it('global.equinox.food-lust-capped and global.equinox.bar-full gate on progression and handle >= boundary', () => {
            // Beginner account with 0 Equinox upgrade levels: both rules gated off
            const beginner = makeAccountData({
                equinox: {
                    bar: { current: 100, max: 100 },
                    upgrades: [
                        { unlocked: true, level: 0, maxLevel: 5 },
                        ...Array(8).fill({ unlocked: false, level: 0, maxLevel: 5 }),
                        { unlocked: true, level: 0, maxLevel: 5, isCapped: () => true },
                    ],
                    challenges: [],
                },
            });
            expect(evaluateAlerts(beginner).generalAlerts.filter(a => a.ruleId.startsWith('global.equinox'))).toHaveLength(0);

            // Progressed account with >= bar.max and capped Food Lust
            const progressed = makeAccountData({
                equinox: {
                    bar: { current: 120, max: 100 },
                    upgrades: [
                        { unlocked: true, level: 2, maxLevel: 5 },
                        ...Array(8).fill({ unlocked: false, level: 0, maxLevel: 5 }),
                        { unlocked: true, level: 1, maxLevel: 5, isCapped: () => true },
                    ],
                    challenges: [],
                },
            });
            expect(evaluateAlerts(progressed).generalAlerts.filter(a => a.ruleId === 'global.equinox.food-lust-capped')).toHaveLength(1);
            expect(evaluateAlerts(progressed).generalAlerts.filter(a => a.ruleId === 'global.equinox.bar-full')).toHaveLength(1);
        });

        it('global.farming.crops-ready is wasting before Overgrowth and ready with minOgLevel threshold once Overgrowth unlocks', () => {
            const preOg = makeAccountData({
                farming: {
                    canOvergrow: false,
                    farmPlots: [
                        { seed: { index: 0 }, readyToCollect: true, OGlevel: 0 },
                        { seed: { index: 0 }, readyToCollect: true, OGlevel: 0 },
                    ],
                },
            });
            const preOgResult = evaluateAlerts(preOg);
            const preOgAlerts = preOgResult.wastingAlerts.filter(a => a.ruleId === 'global.farming.crops-ready');
            expect(preOgAlerts).toHaveLength(1);
            expect(preOgAlerts[0].tier).toBe('wasting');
            expect(preOgAlerts[0].count).toBe(2);

            const postOg = makeAccountData({
                farming: {
                    canOvergrow: true,
                    farmPlots: [
                        { seed: { index: 0 }, readyToCollect: true, OGlevel: 2 },
                        { seed: { index: 0 }, readyToCollect: true, OGlevel: 0 },
                    ],
                },
            });
            const defaultPostOg = evaluateAlerts(postOg).readyAlerts.filter(a => a.ruleId === 'global.farming.crops-ready');
            expect(defaultPostOg).toHaveLength(1);
            expect(defaultPostOg[0].tier).toBe('ready');
            expect(defaultPostOg[0].count).toBe(1);

            // Legacy plot-count key 'global.farming.crops-ready' must NOT silence post-OG plots
            expect(evaluateAlerts(postOg, makePrefs({ thresholds: { 'global.farming.crops-ready': 20 } }))
                .readyAlerts.filter(a => a.ruleId === 'global.farming.crops-ready')).toHaveLength(1);

            // New storageKey 'global.farming.crops-ready:minOgLevel' controls the OG threshold
            expect(evaluateAlerts(postOg, makePrefs({ thresholds: { 'global.farming.crops-ready:minOgLevel': 3 } }))
                .readyAlerts.filter(a => a.ruleId === 'global.farming.crops-ready')).toHaveLength(0);
        });

        it('global.summoning.familiar-affordable triggers on exact cost equality (<=) and stops when maxed', () => {
            const exactCostData = makeAccountData({
                summoning: {
                    summonUpgrades: [{ index: 2, unlocked: true, level: 4, data: { maxLvl: 10 }, nextLevelCost: () => 500 }],
                    summonEssences: [{ color: SummonEssenceColor.White, quantity: 500 }],
                },
            });
            expect(evaluateAlerts(exactCostData).generalAlerts.filter(a => a.ruleId === 'global.summoning.familiar-affordable')).toHaveLength(1);

            const maxedData = makeAccountData({
                summoning: {
                    summonUpgrades: [{ index: 2, unlocked: true, level: 10, data: { maxLvl: 10 }, nextLevelCost: () => 500 }],
                    summonEssences: [{ color: SummonEssenceColor.White, quantity: 1000 }],
                },
            });
            expect(evaluateAlerts(maxedData).generalAlerts.filter(a => a.ruleId === 'global.summoning.familiar-affordable')).toHaveLength(0);
        });

        it('global.sailing.ender-captain checks only unlocked shop captain slots', () => {
            const data = makeAccountData({
                sailing: {
                    enderCaptainUnlocked: true,
                    shopCaptainUnlocked: 2,
                    shopCaptains: [{ tier: 6 }, { tier: 3 }, { tier: 6 }],
                },
            });
            const enderAlerts = evaluateAlerts(data).generalAlerts.filter(a => a.ruleId === 'global.sailing.ender-captain');
            expect(enderAlerts).toHaveLength(1);
            expect(enderAlerts[0].title).toContain("There's an Ender Captain");
        });
    });

    describe('Preferences, sorting, and updateAlerts reset safety', () => {
        it('supports rule mutes, dedupeKey mutes, player exclusions, hideInfoTier, and severity ordering', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({ playerID: 0, activity: Activity.Unknown, skillsEntries: [[SkillsIndex.Alchemy, { level: 5 }]] }), // critical
                    makePlayer({ playerID: 1, cardSetBonusIds: [], skillsEntries: [[SkillsIndex.Alchemy, { level: 5 }]] }), // warning
                ],
                obols: {
                    playerObols: [
                        [{ item: { internalName: 'Blank' } }], // info
                        [{ item: { internalName: 'Blank' } }], // info
                    ],
                },
                arcade: { maxBalls: 50, ballsToClaim: 50 }, // critical
            });

            const full = evaluateAlerts(data);
            expect(full.allAlerts[0].severity).toBe('critical');
            expect(full.allAlerts[full.allAlerts.length - 1].severity).toBe('info');

            const filtered = evaluateAlerts(data, makePrefs({
                mutedRuleIds: ['global.arcade.balls-capped'],
                excludedPlayerIds: [1],
                hideInfoTier: true,
            }));
            expect(filtered.generalAlerts).toHaveLength(0);
            expect(filtered.playerAlerts[1]).toBeUndefined();
            expect(filtered.playerAlerts[0].every(a => a.severity !== 'info')).toBe(true);

            const keyMuted = evaluateAlerts(data, makePrefs({
                mutedAlertKeys: ['player.activity.idle:0'],
            }));
            expect(keyMuted.allAlerts.some(a => a.dedupeKey === 'player.activity.idle:0')).toBe(false);
        });

        it('resets playerAlerts on updateAlerts so removed players never linger', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({ playerID: 0, activity: Activity.Unknown }),
                    makePlayer({ playerID: 1, activity: Activity.Unknown }),
                ],
            });
            const alerts = updateAlerts(data);
            expect(Object.keys(alerts.playerAlerts)).toEqual(['0', '1']);

            // Simulate switching to a save with only player 0
            data.set('players', [makePlayer({ playerID: 0, activity: Activity.Unknown })]);
            updateAlerts(data);
            expect(Object.keys(alerts.playerAlerts)).toEqual(['0']);
        });
    });
});
