import {
    buildCharacterLedger,
    buildLedgerEntries,
} from '../../../components/dashboard/alertPresenter';
import {
    Alerts,
    AlertType,
    DEFAULT_ALERT_RULES,
    deriveAccountProgression,
    deriveResetLedger,
    describeMutedAlertKey,
    evaluateAlerts,
    type AlertPreferences,
} from '../../../data/domain/alerts';
import { Account } from '../../../data/domain/account';
import { initAllItems } from '../../../data/domain/items';
import { StaticRepositories } from '../../../data/domain/repositories';
import { Activity } from '../../../data/domain/player';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import { ClassIndex } from '../../../data/domain/talents';
import { StatusType } from '../../../data/domain/world-1/statues';
import { KillRoy } from '../../../data/domain/world-2/killroy';
import { Votes } from '../../../data/domain/world-2/votes';
import { Gaming } from '../../../data/domain/world-5/gaming';
import { Hole } from '../../../data/domain/world-5/hole/hole';
import { Sailing } from '../../../data/domain/world-5/sailing/sailing';
import { Emperor } from '../../../data/domain/world-6/emperor';
import { Farming } from '../../../data/domain/world-6/farming';
import { Sneaking, SneakingActivity } from '../../../data/domain/world-6/sneaking';
import { Summoning } from '../../../data/domain/world-6/summoning';
import { Glimbo } from '../../../data/domain/world-7/glimbo';
import { Meritocraty } from '../../../data/domain/world-7/meritocraty';
import { Minehead } from '../../../data/domain/world-7/minehead';
import { ResearchGrid } from '../../../data/domain/world-7/research';
import { Spelunking } from '../../../data/domain/world-7/spelunking';
import { SushiStation } from '../../../data/domain/world-7/sushi';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

function makePlayer(overrides: Record<string, any> = {}) {
    const skills = new Map<SkillsIndex, { level: number }>(overrides.skillsEntries ?? []);
    return {
        playerID: overrides.playerID ?? 0,
        playerName: overrides.playerName ?? 'Hero',
        classId: overrides.classId ?? ClassIndex.Beginner,
        skills,
        getActivityType: () => overrides.activity ?? Activity.Fighting,
        cardInfo: overrides.cardInfo ?? {
            getBonusForId: (id: number) => (overrides.cardSetBonusIds?.includes(id) ? 10 : 0),
            getCardSetText: () => 'Optimal Set',
            getCardSetIcon: () => 'CardSet0',
            equippedCards: overrides.equippedCards ?? [],
        },
        talents: overrides.talents ?? [],
        getTalent: (skillIndex: number) => (overrides.talents ?? []).find((t: any) => t.skillIndex === skillIndex),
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
    if (overrides.traps) data.set('traps', overrides.traps);
    if (overrides.account) data.set('account', overrides.account);
    if (overrides.refinery) data.set('refinery', overrides.refinery);
    if (overrides.alchemy) data.set('alchemy', overrides.alchemy);
    if (overrides.slab) data.set('slab', overrides.slab);
    if (overrides.storage) data.set('storage', overrides.storage);
    if (overrides.statues) data.set('statues', overrides.statues);
    if (overrides.divinity) data.set('divinity', overrides.divinity);
    if (overrides.hole) data.set('hole', overrides.hole);
    if (overrides.gaming) data.set('gaming', overrides.gaming);
    if (overrides.sneaking) data.set('sneaking', overrides.sneaking);
    if (overrides.emperor) data.set('emperor', overrides.emperor);
    if (overrides.farming) data.set('farming', overrides.farming);
    if (overrides.summoning) data.set('summoning', overrides.summoning);
    if (overrides.spelunking) data.set('spelunking', overrides.spelunking);
    if (overrides.research) data.set('research', overrides.research);
    if (overrides.legendTalents) data.set('legendTalents', overrides.legendTalents);
    if (overrides.zenithMarket) data.set('zenithMarket', overrides.zenithMarket);
    if (overrides.sushi) data.set('sushi', overrides.sushi);
    if (overrides.minehead) data.set('minehead', overrides.minehead);
    if (overrides.button) data.set('button', overrides.button);
    if (overrides.glimbo) data.set('glimbo', overrides.glimbo);
    if (overrides.meritocraty) data.set('meritocraty', overrides.meritocraty);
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

describe('Bet 3 extended alert rules and progression defaults', () => {
    describe('Account and W1-W4 extended rules', () => {
        it('global.account.boss-keys-capped triggers at 3-day cap and honors minDays threshold', () => {
            const data = makeAccountData({
                account: {
                    keys: [
                        {
                            item: { displayName: 'Forest Villa Key', getImageData: () => ({ location: 'Key1', width: 36, height: 36 }) },
                            amountPerDay: 8,
                            daysSincePickup: 3,
                            keysAvailableForPickup: () => 24,
                        },
                        {
                            item: { displayName: 'Efaunt Tomb Key', getImageData: () => ({ location: 'Key2', width: 36, height: 36 }) },
                            amountPerDay: 6,
                            daysSincePickup: 2,
                            keysAvailableForPickup: () => 12,
                        },
                    ],
                },
            });

            const defaultEval = evaluateAlerts(data);
            const alerts = defaultEval.wastingAlerts.filter(a => a.ruleId === 'global.account.boss-keys-capped');
            expect(alerts).toHaveLength(1);
            expect(alerts[0].count).toBe(1);
            expect(alerts[0].title).toBe('1 boss key at pickup cap');
            expect(alerts[0].breakdown).toHaveLength(1);

            const earlyEval = evaluateAlerts(data, makePrefs({ thresholds: { 'global.account.boss-keys-capped': 2 } }));
            const earlyAlerts = earlyEval.wastingAlerts.filter(a => a.ruleId === 'global.account.boss-keys-capped');
            expect(earlyAlerts[0].count).toBe(2);
            expect(earlyAlerts[0].title).toBe('1 boss key at cap, 1 at 2d+');

            const thresholdOnlyData = makeAccountData({
                account: {
                    keys: [
                        {
                            item: { displayName: 'Efaunt Tomb Key', getImageData: () => ({ location: 'Key2', width: 36, height: 36 }) },
                            amountPerDay: 6,
                            daysSincePickup: 2,
                            keysAvailableForPickup: () => 12,
                        },
                    ],
                },
            });
            const thresholdOnlyEval = evaluateAlerts(thresholdOnlyData, makePrefs({ thresholds: { 'global.account.boss-keys-capped': 2 } }));
            const thresholdOnlyAlerts = thresholdOnlyEval.wastingAlerts.filter(a => a.ruleId === 'global.account.boss-keys-capped');
            expect(thresholdOnlyAlerts[0].title).toBe('1 boss key ready (2d+ uncollected)');
        });

        it('global.refinery.salt-starvation detects unlocked salts with negative hourly balance', () => {
            const data = makeAccountData({
                refinery: {
                    salts: {
                        Refinery1: { unlocked: true, progress: 0, getCap: () => 100, balancePerHour: -42 },
                        Refinery2: { unlocked: true, progress: 0, getCap: () => 100, balancePerHour: 15 },
                        Refinery3: { unlocked: false, progress: 0, getCap: () => 100, balancePerHour: -10 },
                    },
                },
            });

            const result = evaluateAlerts(data);
            const starvation = result.wastingAlerts.filter(a => a.ruleId === 'global.refinery.salt-starvation');
            expect(starvation).toHaveLength(1);
            expect(starvation[0].type).toBe(AlertType.RefineryStarvation);
            expect(starvation[0].count).toBe(1);
            expect(starvation[0].breakdown?.[0].label).toBe('Redox Salts');
        });

        it('global.players.maestro-right-hand checks the last Maestro/Voidwalker with allocated points across all nine skills', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'Miner',
                        classId: ClassIndex.Squire,
                        cardSetBonusIds: [0],
                        skillsEntries: [
                            [SkillsIndex.Mining, { level: 90 }],
                            [SkillsIndex.Smithing, { level: 88 }],
                            [SkillsIndex.Alchemy, { level: 70 }],
                            [SkillsIndex.Construction, { level: 120 }],
                            [SkillsIndex.Chopping, { level: 50 }],
                        ],
                    }),
                    makePlayer({
                        playerID: 1,
                        playerName: 'Vman',
                        classId: ClassIndex.Voidwalker,
                        cardSetBonusIds: [0],
                        talents: [{ skillIndex: 43, pointsSpent: 100 }],
                        skillsEntries: [
                            [SkillsIndex.Mining, { level: 85 }],
                            [SkillsIndex.Smithing, { level: 80 }],
                            [SkillsIndex.Alchemy, { level: 65 }],
                            [SkillsIndex.Construction, { level: 110 }],
                            [SkillsIndex.Chopping, { level: 80 }],
                        ],
                    }),
                ],
            });

            const behind = evaluateAlerts(data).wastingAlerts.filter(a => a.ruleId === 'global.players.maestro-right-hand');
            expect(behind).toHaveLength(1);
            expect(behind[0].count).toBe(4);
            expect(behind[0].breakdown?.map(entry => entry.label)).toEqual(['Mining', 'Smithing', 'Alchemy', 'Construction']);

            // Excluded recipients do not trigger Right Hand warnings while Maestro source stays intact
            const excludedRecipient = evaluateAlerts(data, makePrefs({ excludedPlayerIds: [0] }))
                .wastingAlerts.filter(a => a.ruleId === 'global.players.maestro-right-hand');
            expect(excludedRecipient).toHaveLength(0);

            // No alert if Right Hand has 0 points spent
            const unallocated = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'Miner',
                        cardSetBonusIds: [0],
                        skillsEntries: [[SkillsIndex.Mining, { level: 90 }]],
                    }),
                    makePlayer({
                        playerID: 1,
                        playerName: 'Vman',
                        classId: ClassIndex.Voidwalker,
                        cardSetBonusIds: [0],
                        talents: [{ skillIndex: 43, pointsSpent: 0 }],
                        skillsEntries: [[SkillsIndex.Mining, { level: 50 }]],
                    }),
                ],
            });
            expect(evaluateAlerts(unallocated).wastingAlerts.filter(a => a.ruleId === 'global.players.maestro-right-hand')).toHaveLength(0);
        });

        it('global.alchemy.liquid-full respects percentFull threshold', () => {
            const data = makeAccountData({
                alchemy: {
                    liquids: [
                        { name: 'Water Droplets', amount: 90, capacity: 100, fillPercent: 90 },
                        { name: 'Liquid Nitrogen', amount: 50, capacity: 100, fillPercent: 50 },
                    ],
                },
            });

            expect(evaluateAlerts(data).wastingAlerts.filter(a => a.ruleId === 'global.alchemy.liquid-full')).toHaveLength(0);
            const at85 = evaluateAlerts(data, makePrefs({ thresholds: { 'global.alchemy.liquid-full': 85 } }));
            const full = at85.wastingAlerts.filter(a => a.ruleId === 'global.alchemy.liquid-full');
            expect(full).toHaveLength(1);
            expect(full[0].count).toBe(1);
            expect(full[0].title).toContain('>=85%');
            expect(full[0].title).not.toContain('full');
        });

        it('global.account.library-books-ready respects minBooks threshold', () => {
            const data = makeAccountData({
                account: {
                    keys: [],
                    library: { currentBooks: 18, maximumBookLevel: 299 },
                },
            });
            expect(evaluateAlerts(data).readyAlerts.filter(a => a.ruleId === 'global.account.library-books-ready')).toHaveLength(0);
            expect(evaluateAlerts(data, makePrefs({ thresholds: { 'global.account.library-books-ready': 15 } }))
                .readyAlerts.filter(a => a.ruleId === 'global.account.library-books-ready')).toHaveLength(1);
        });

        it('global.slab.owned-missing finds unregistered owned items across chest, bags, and gear while excluding unobtainables', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'Archer',
                        cardSetBonusIds: [0],
                        gear: {
                            equipment: [{ internalName: 'EqHat1' }],
                            tools: [],
                            food: [],
                        },
                    }),
                ],
                slab: {
                    obtainableItems: [
                        { internalName: 'AlreadyFound', displayName: 'Found', obtained: true },
                        { internalName: 'ChestItem', displayName: 'Chest Hat', obtained: false },
                        { internalName: 'BagItem', displayName: 'Bag Ring', obtained: false },
                        { internalName: 'EqHat1', displayName: 'Equipped Hat', obtained: false },
                        { internalName: 'Godshard', displayName: 'Unobtainable', obtained: false },
                    ],
                },
                storage: {
                    chest: [
                        { internalName: 'ChestItem', count: 1 },
                        { internalName: 'Godshard', count: 10 },
                    ],
                    playerStorage: [[{ internalName: 'BagItem', count: 2 }]],
                    amountInStorage: () => 0,
                },
            });

            const result = evaluateAlerts(data);
            const slabAlerts = result.readyAlerts.filter(a => a.ruleId === 'global.slab.owned-missing');
            expect(slabAlerts).toHaveLength(1);
            expect(slabAlerts[0].count).toBe(3);
            expect(slabAlerts[0].breakdown?.map(item => item.label)).toEqual(['Chest Hat', 'Bag Ring', 'Equipped Hat']);
        });

        it('global.statues.onyx-ready requires onyx unlock, Gold tier (not Basic), and 20,000 copies', () => {
            const baseOverrides = {
                statues: [{
                    statues: [
                        { internalName: 'EquipmentStatues1', displayName: 'Power Statue', type: StatusType.Gold },
                        { internalName: 'EquipmentStatues2', displayName: 'Speed Statue', type: StatusType.Onyx },
                        { internalName: 'EquipmentStatues3', displayName: 'Mining Statue', type: StatusType.Gold },
                        { internalName: 'EquipmentStatues4', displayName: 'Feasty Statue', type: StatusType.Basic },
                    ],
                }],
                storage: {
                    chest: [],
                    playerStorage: [],
                    amountInStorage: (name: string) => {
                        if (name === 'EquipmentStatues1') return 20_000;
                        if (name === 'EquipmentStatues2') return 50_000;
                        if (name === 'EquipmentStatues3') return 19_999;
                        if (name === 'EquipmentStatues4') return 25_000;
                        return 0;
                    },
                },
            };

            // Locked: suppressed
            expect(evaluateAlerts(makeAccountData({ ...baseOverrides, account: { onyxStatuesUnlocked: false } }))
                .readyAlerts.filter(a => a.ruleId === 'global.statues.onyx-ready')).toHaveLength(0);

            // Unlocked: only Gold Power Statue qualifies (Basic Feasty Statue is ignored)
            const unlocked = evaluateAlerts(makeAccountData({ ...baseOverrides, account: { onyxStatuesUnlocked: true } }))
                .readyAlerts.filter(a => a.ruleId === 'global.statues.onyx-ready');
            expect(unlocked).toHaveLength(1);
            expect(unlocked[0].count).toBe(1);
            expect(unlocked[0].breakdown?.[0].label).toBe('Power Statue');
            expect(unlocked[0].text).toContain('Drop an exact stack of 20,000 Gold statues');
        });
    });

    describe('World 5-7 rules and progression suppression', () => {
        it('Research Divine Design (bonus 173) suppresses player.divinity.arctis-in-lab', () => {
            const data = makeAccountData({
                players: [makePlayer({
                    playerID: 0,
                    activity: Activity.Lab,
                    cardSetBonusIds: [2],
                    skillsEntries: [[SkillsIndex.Divinity, { level: 40 }]],
                })],
                divinity: {
                    playerInfo: [{ active: false, style: { name: 'TranQi' }, gods: [{ data: { name: 'Arctis' } }] }],
                },
                research: {
                    progress: { highestLevel: 10 },
                    getBonusForId: (id: number) => (id === 173 ? 1 : 0),
                },
            });

            expect(deriveAccountProgression(data).hasPermanentArctis).toBe(true);
            expect(evaluateAlerts(data).allAlerts.filter(a => a.ruleId === 'player.divinity.arctis-in-lab')).toHaveLength(0);
        });

        it('World 5 Hole and Gaming rules trigger on verified ready/full states', () => {
            const data = makeAccountData({
                hole: {
                    villagers: [
                        { name: 'Polonai', level: 5, rescued: true, claimReady: true },
                        { name: 'Kaipu', level: 2, rescued: true, claimReady: false },
                    ],
                    studies: [
                        { index: 0, level: 3, claimReady: true, data: { name: 'Well Study' } },
                    ],
                    well: {
                        buckets: [{ unlocked: true, sedimentIndex: 0 }],
                        sediments: [
                            { index: 0, current: 500, currentMax: 500, data: { name: 'Gravel' } },
                            { index: 1, current: 500, currentMax: 500, data: { name: 'Goldust' } }, // unassigned
                        ],
                    },
                    monuments: {
                        monuments: {
                            Bravery: { name: 'Bravery', ready: true, storedAttemptSeconds: 1000, rewardLinearLimitSeconds: 500 },
                            Justice: { name: 'Justice', ready: false, storedAttemptSeconds: 0, rewardLinearLimitSeconds: 500 },
                        },
                    },
                    bell: {
                        modeNames: ['Ringing', 'Pinging', 'Cleaning', 'Renewing'],
                        getMethodTiming: (index: number) => (index === 0 ? { status: 'ready', hours: 0 } : { status: 'waiting', hours: 4 }),
                    },
                    majiks: {
                        remainingPoints: 2,
                        upgrades: [{ canPurchase: true }],
                    },
                },
                gaming: {
                    imports: [{ purchased: true }],
                    getImport: (id: number) => (id === 5 ? { purchased: true, nextGameSeconds: 0 } : undefined),
                },
            });

            const result = evaluateAlerts(data);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.hole.well-full')[0].count).toBe(1);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.studies-ready')).toHaveLength(1);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.villagers-ready')).toHaveLength(1);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.monuments-ready')[0].breakdown?.[0].detail)
                .toBe('Past linear multi cap');
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.bell-ready')).toHaveLength(1);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.majik-points')[0].count).toBe(2);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.gaming.logbook-ready')).toHaveLength(1);
        });

        it('World 6 Sneaking, Emperor, Farming Land Rank, and Summoning doubler rules trigger cleanly', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'NinjaOne',
                        cardSetBonusIds: [0],
                        skillsEntries: [
                            [SkillsIndex.Sneaking, { level: 20 }],
                            [SkillsIndex.Farming, { level: 20 }],
                            [SkillsIndex.Summoning, { level: 20 }],
                        ],
                    }),
                ],
                sneaking: {
                    players: [{ level: 20, floor: 2, activity: SneakingActivity.KnockedOut }],
                },
                emperor: {
                    emperorKills: 5,
                    getAttemptsLeft: () => 12,
                    getDisplayedMaxAttempts: () => 12,
                },
                farming: {
                    farmPlots: [],
                    canLevelLandRank: true,
                    landRankPointsTotal: 14,
                    landRankPointsSpent: 10,
                },
                summoning: {
                    summonUpgrades: [{ unlocked: true }],
                    summonEssences: [],
                    summoningDoublersAvailable: 3,
                },
            });

            const result = evaluateAlerts(data);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.sneaking.ninja-knocked-out')[0].count).toBe(1);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.emperor.attempts-capped')).toHaveLength(1);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.farming.land-rank-points')[0].count).toBe(4);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.summoning.unplaced-doublers')[0].count).toBe(3);
        });

        it('World 7 Spelunking stamina full triggers before Overstim and suppresses automatically once Overstim unlocks', () => {
            const baseOverrides = {
                players: [makePlayer({
                    playerID: 0,
                    playerName: 'Delver',
                    cardSetBonusIds: [0],
                    skillsEntries: [[SkillsIndex.Spelunking, { level: 30 }]],
                })],
                spelunking: {
                    stamina: [{ current: 100, maximum: 100 }],
                    overstim: { unlocked: false },
                },
            };

            const beforeOverstim = evaluateAlerts(makeAccountData(baseOverrides));
            expect(beforeOverstim.wastingAlerts.filter(a => a.ruleId === 'global.spelunking.stamina-full')).toHaveLength(1);

            const afterOverstim = evaluateAlerts(makeAccountData({
                ...baseOverrides,
                spelunking: {
                    stamina: [{ current: 100, maximum: 100 }],
                    overstim: { unlocked: true },
                },
            }));
            expect(afterOverstim.wastingAlerts.filter(a => a.ruleId === 'global.spelunking.stamina-full')).toHaveLength(0);
        });

        it('World 7 Research, Legend Talents, Zenith, Sushi, Minehead, Button, and Glimbo rules trigger accurately', () => {
            const data = makeAccountData({
                account: { zenithStatuesUnlocked: true },
                players: [makePlayer({
                    playerID: 0,
                    cardSetBonusIds: [0],
                    skillsEntries: [[SkillsIndex.Research, { level: 15 }]],
                })],
                meritocraty: { haveReachedW7: true, canVote: true },
                research: {
                    progress: { highestLevel: 15 },
                    points: { earned: 20, spent: 15, available: 5 },
                    upgrades: [{ reachable: true, atCap: false }],
                    lensOwnership: { unplacedLensCount: 2 },
                    getBonusForId: (id: number) => (id === 129 || id === 149 ? 1 : 0),
                },
                legendTalents: {
                    pointsOwned: 12,
                    pointsSpent: 9,
                    pointsAvaible: 3,
                    talents: [{ isAvailable: () => true, level: 1, getMaxLevel: () => 10 }],
                },
                statues: [{
                    statues: [{ internalName: 'EquipmentStatues1', displayName: 'Power Statue', type: StatusType.Onyx }],
                }],
                storage: {
                    chest: [],
                    playerStorage: [],
                    amountInStorage: (name: string) => (name === 'EquipmentStatues1' ? 1_000_000 : 0),
                },
                zenithMarket: {
                    depositedClusters: 50,
                    bonuses: [{ level: 1 }],
                    nonDepositedClusters: [{ source: 'Chest', quantity: 25 }],
                },
                sushi: {
                    uniqueSushi: 4,
                    fuel: 10,
                    sushiDoublersOwned: 3,
                    sushiDoublersRemaining: 1,
                    shakers: [],
                },
                minehead: {
                    dailyTries: 5,
                    opponentsDefeated: 1,
                    mineheadDoublersOwned: 2,
                    mineheadDoublersRemaining: 2,
                },
                button: {
                    pressCount: 3,
                    upcomingTaskProgress: [{ currentValue: 100 }],
                    bonuses: [],
                    getNextBonusIndex: () => 0,
                    getUpcomingTasks: () => [{
                        pressNumber: 4,
                        description: 'Reach 100 total',
                        progress: { currentValue: 100, isReady: true },
                    }],
                },
                glimbo: {
                    totalTrades: 0,
                    trades: [{
                        index: 0,
                        upgradeName: 'Drop Rate',
                        upgradeImageData: { location: 'VaultUpg0', width: 36, height: 36 },
                        canAfford: (budget: number) => budget >= 500,
                        getAffordableTradeCount: () => 2,
                    }],
                    getResourceBudget: () => 1000,
                },
            });

            const result = evaluateAlerts(data);
            const readyIds = new Set(result.readyAlerts.map(a => a.ruleId));
            expect(readyIds.has('global.research.grid-points')).toBe(true);
            expect(readyIds.has('global.research.unplaced-lenses')).toBe(true);
            expect(readyIds.has('global.legend-talents.unspent-points')).toBe(true);
            const zenithStatueAlert = result.readyAlerts.find(a => a.ruleId === 'global.statues.zenith-ready');
            expect(zenithStatueAlert?.targetRoute).toBeUndefined();
            expect(zenithStatueAlert?.text).toContain('Drop an exact stack of 1,000,000 Onyx statues');
            expect(readyIds.has('global.zenith.undeposited-clusters')).toBe(true);
            expect(readyIds.has('global.sushi.unplaced-doublers')).toBe(true);
            expect(readyIds.has('global.minehead.unplaced-doublers')).toBe(true);
            expect(readyIds.has('global.button.task-ready')).toBe(true);
            expect(readyIds.has('global.glimbo.trades-affordable')).toBe(true);

            // Without Glimbo Linguistics (bonus 149) and 0 trades, Glimbo alert stays suppressed even with Research unlocked
            const noGlimbo = evaluateAlerts(makeAccountData({
                players: [makePlayer({ playerID: 0, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Research, { level: 15 }]] })],
                research: { progress: { highestLevel: 15 }, getBonusForId: () => 0 },
                glimbo: {
                    totalTrades: 0,
                    trades: [{ index: 0, upgradeName: 'Drop Rate', canAfford: () => true, getAffordableTradeCount: () => 1 }],
                    getResourceBudget: () => 1000,
                },
            }));
            expect(noGlimbo.readyAlerts.filter(a => a.ruleId === 'global.glimbo.trades-affordable')).toHaveLength(0);

            // Without zenithStatuesUnlocked, Zenith statue alert stays suppressed even with 1M Onyx statues
            const noZenithTools = evaluateAlerts(makeAccountData({
                account: { zenithStatuesUnlocked: false },
                statues: [{ statues: [{ internalName: 'EquipmentStatues1', displayName: 'Power Statue', type: StatusType.Onyx }] }],
                storage: { chest: [], playerStorage: [], amountInStorage: () => 1_000_000 },
                zenithMarket: { depositedClusters: 50, bonuses: [{ level: 1 }], nonDepositedClusters: [] },
            }));
            expect(noZenithTools.readyAlerts.filter(a => a.ruleId === 'global.statues.zenith-ready')).toHaveLength(0);
        });

        it('respects excludedPlayerIds in grouped Trap, Sneaking, and Spelunking alerts', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'IgnoredChar',
                        cardSetBonusIds: [0],
                        skillsEntries: [
                            [SkillsIndex.Sneaking, { level: 20 }],
                            [SkillsIndex.Spelunking, { level: 20 }],
                        ],
                    }),
                    makePlayer({
                        playerID: 1,
                        playerName: 'ActiveChar',
                        cardSetBonusIds: [0],
                        skillsEntries: [
                            [SkillsIndex.Sneaking, { level: 20 }],
                            [SkillsIndex.Spelunking, { level: 20 }],
                        ],
                    }),
                ],
                traps: {
                    playerTraps: [
                        [{ placed: true, isReady: () => true }],
                        [{ placed: true, isReady: () => true }],
                    ],
                },
                sneaking: {
                    players: [
                        { level: 20, floor: 0, activity: SneakingActivity.KnockedOut },
                        { level: 20, floor: 1, activity: SneakingActivity.Sneaking },
                    ],
                },
                spelunking: {
                    stamina: [
                        { current: 100, maximum: 100 },
                        { current: 50, maximum: 100 },
                    ],
                    overstim: { unlocked: false },
                },
            });

            const filtered = evaluateAlerts(data, makePrefs({ excludedPlayerIds: [0] }));
            const trapAlert = filtered.readyAlerts.find(a => a.ruleId === 'global.traps.ready');
            expect(trapAlert?.count).toBe(1);
            expect(trapAlert?.breakdown?.map(b => b.label)).toEqual(['ActiveChar']);
            expect(filtered.wastingAlerts.filter(a => a.ruleId === 'global.sneaking.ninja-knocked-out')).toHaveLength(0);
            expect(filtered.wastingAlerts.filter(a => a.ruleId === 'global.spelunking.stamina-full')).toHaveLength(0);
        });

        it('does not falsely unlock W6/W7 progression or reset rows on an early W1 save with initialized domains', () => {
            const allItems = initAllItems();
            const repos = new StaticRepositories();

            // Construct real domain instances and run their init() + empty/W1 parse(),
            // simulating the exact default/base values produced before W6/W7 are unlocked.
            const account = new Account('account').init(allItems, 1, repos) as Account;
            const killroy = new KillRoy('killroy').init(allItems, 1, repos) as KillRoy;
            const votes = new Votes('votes').init(allItems, 1) as Votes;
            const sailing = new Sailing('sailing').init(allItems, 1) as Sailing;
            sailing.shopCaptainUnlocked = 2; // base shop slot count before unlocking Sailing
            const gaming = new Gaming('gaming').init(allItems, 1) as Gaming;
            const hole = new Hole('hole').init(allItems, 1) as Hole;
            const farming = new Farming('farming').init(allItems, 1) as Farming;
            const sneaking = new Sneaking('sneaking').init(allItems, 1) as Sneaking;
            const summoning = new Summoning('summoning').init(allItems, 1) as Summoning;
            const emperor = new Emperor('emperor').init(allItems, 1) as Emperor;
            const spelunking = new Spelunking('spelunking').init(allItems, 1, repos) as Spelunking;
            // Base stamina maximum and dailyReadLimit are calculated even before W7 unlock
            spelunking.stamina = [{ current: 100, maximum: 100 } as any];
            spelunking.dailyReadLimit = 5;
            const research = new ResearchGrid('research').init(allItems, 1, repos) as ResearchGrid;
            const sushi = new SushiStation('sushi').init(allItems, 1) as SushiStation;
            sushi.sushiDoublersOwned = 2;
            const minehead = new Minehead('minehead').init(allItems, 1) as Minehead;
            minehead.dailyTries = 3;
            minehead.remainingDailyAttempts = 3;
            minehead.mineheadDoublersOwned = 1;
            const meritocraty = new Meritocraty('meritocraty').init(allItems, 1) as Meritocraty;
            const glimbo = new Glimbo('glimbo').init(allItems, 1, repos) as Glimbo;

            const earlyData = new Map<string, any>([
                ['timeAway', { GlobalTime: 1_750_000_000, ShopRestock: 3600 }],
                ['players', [makePlayer({
                    playerID: 0,
                    playerName: 'Newbie',
                    cardSetBonusIds: [0],
                    skillsEntries: [
                        [SkillsIndex.Mining, { level: 5 }],
                        [SkillsIndex.Spelunking, { level: 0 }],
                        [SkillsIndex.Research, { level: 0 }],
                    ],
                })]],
                ['account', account],
                ['killroy', killroy],
                ['votes', votes],
                ['sailing', sailing],
                ['gaming', gaming],
                ['hole', hole],
                ['farming', farming],
                ['sneaking', sneaking],
                ['summoning', summoning],
                ['emperor', emperor],
                ['spelunking', spelunking],
                ['research', research],
                ['sushi', sushi],
                ['minehead', minehead],
                ['meritocraty', meritocraty],
                ['glimbo', glimbo],
            ]);

            const progression = deriveAccountProgression(earlyData);
            expect(progression.highestUnlockedWorld).toBe(1);
            expect(progression.hasW7).toBe(false);
            expect(progression.hasSailing).toBe(false);
            expect(progression.hasSummoning).toBe(false);
            expect(progression.hasSpelunking).toBe(false);
            expect(progression.hasMinehead).toBe(false);
            expect(progression.hasResearch).toBe(false);
            expect(progression.hasSushi).toBe(false);
            expect(progression.hasEmperor).toBe(false);
            expect(progression.hasGlimbo).toBe(false);
            expect(progression.hasHole).toBe(false);
            expect(deriveResetLedger(earlyData, 1_750_000_000)).toEqual([]);
        });
    });

    describe('Muted item key display labels', () => {
        it('resolves Anvil products, talent IDs, and refinery salts to human-readable display names', () => {
            const player = makePlayer({
                playerID: 2,
                playerName: 'MaestroTwo',
                talents: [{ skillIndex: 490, name: 'Printer Go Brrr', level: 100 }],
            });
            const data = makeAccountData({ players: [player] });
            data.set('itemsData', [
                { internalName: 'TrustyNails', displayName: 'Trusty Nails' },
                { internalName: 'Thread', displayName: 'Thread' },
            ]);
            data.set('anvil', {
                playerAnvils: {
                    2: {
                        production: [
                            { data: { item: 'TrustyNails' }, displayName: 'Trusty Nails' },
                        ],
                    },
                },
            });

            expect(describeMutedAlertKey('player.anvil.capacity:2:TrustyNails', data, [player as any])).toEqual({
                primary: 'Anvil production at capacity — MaestroTwo',
                secondary: 'Trusty Nails',
            });
            expect(describeMutedAlertKey('player.anvil.capacity:2:Thread', data, [player as any])).toEqual({
                primary: 'Anvil production at capacity — MaestroTwo',
                secondary: 'Thread',
            });
            expect(describeMutedAlertKey('player.talent.cooldown-ready:2:490', data, [player as any])).toEqual({
                primary: 'Talent cooldown ready — MaestroTwo',
                secondary: 'Printer Go Brrr',
            });
            // Talent lookup falls back to static TalentTreeRepo even if no player currently has it learned.
            expect(describeMutedAlertKey('player.talent.cooldown-ready:2:130', data, [player as any])).toEqual({
                primary: 'Talent cooldown ready — MaestroTwo',
                secondary: 'Refinery Throttle',
            });
            expect(describeMutedAlertKey('global.refinery.salt-rank-up:Refinery1', data, [player as any])).toEqual({
                primary: 'Refinery salt ready to rank up',
                secondary: 'Redox Salts',
            });
        });
    });

    describe('Dashboard alert ledger presenter', () => {
        it('groups multi-character alerts and multi-salt refinery rank-ups into concise non-redundant rows', () => {
            const p0 = makePlayer({ playerID: 0, playerName: 'Alpha' }) as any;
            const p1 = makePlayer({ playerID: 1, playerName: 'Beta' }) as any;
            const entries = buildLedgerEntries([
                {
                    id: 'player.anvil.capacity:0:Thread',
                    ruleId: 'player.anvil.capacity',
                    type: AlertType.Anvil,
                    scope: 'player',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W1',
                    title: 'Anvil issues',
                    text: 'Thread production is at capacity, go collect!',
                    playerId: 0,
                    player: p0,
                    dedupeKey: 'player.anvil.capacity:0:Thread',
                    targetRoute: '/world-1/anvil',
                },
                {
                    id: 'player.anvil.capacity:1:BoringBrick',
                    ruleId: 'player.anvil.capacity',
                    type: AlertType.Anvil,
                    scope: 'player',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W1',
                    title: 'Anvil issues',
                    text: 'Boring Brick production is at capacity, go collect!',
                    playerId: 1,
                    player: p1,
                    dedupeKey: 'player.anvil.capacity:1:BoringBrick',
                    targetRoute: '/world-1/anvil',
                },
                {
                    id: 'global.refinery.salt-rank-up:Refinery1',
                    ruleId: 'global.refinery.salt-rank-up',
                    type: AlertType.Refinery,
                    scope: 'global',
                    tier: 'ready',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W3',
                    title: 'Refinery1 is ready for rank up.',
                    text: 'Redox Salts reached rank cap.',
                    dedupeKey: 'global.refinery.salt-rank-up:Refinery1',
                    targetRoute: '/world-3/construction',
                },
                {
                    id: 'global.refinery.salt-rank-up:Refinery2',
                    ruleId: 'global.refinery.salt-rank-up',
                    type: AlertType.Refinery,
                    scope: 'global',
                    tier: 'ready',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W3',
                    title: 'Refinery2 is ready for rank up.',
                    text: 'Explosive Salts reached rank cap.',
                    dedupeKey: 'global.refinery.salt-rank-up:Refinery2',
                    targetRoute: '/world-3/construction',
                },
            ]);

            expect(entries).toHaveLength(2);
            expect(entries[0]).toMatchObject({
                headline: 'Anvil full',
                detail: 'Thread, Boring Brick',
                metric: '2 chars',
                muteRuleId: 'player.anvil.capacity',
            });
            expect(entries[0].items).toHaveLength(2);
            expect(entries[0].items[0].muteKey).toBe('player.anvil.capacity:0:Thread');

            expect(entries[1]).toMatchObject({
                headline: 'Refinery rank-ups',
                detail: 'Redox Salts, Explosive Salts',
                metric: '2 salts',
                muteRuleId: 'global.refinery.salt-rank-up',
            });
            expect(entries[1].items.map(i => i.label)).toEqual(['Redox Salts', 'Explosive Salts']);

            const byChar = buildCharacterLedger([
                {
                    id: 'player.anvil.capacity:0:Thread',
                    ruleId: 'player.anvil.capacity',
                    type: AlertType.Anvil,
                    scope: 'player',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W1',
                    title: 'Anvil issues',
                    text: 'Thread production is at capacity, go collect!',
                    playerId: 0,
                    player: p0,
                    dedupeKey: 'player.anvil.capacity:0:Thread',
                    targetRoute: '/world-1/anvil',
                },
            ]);
            expect(byChar).toHaveLength(1);
            expect(byChar[0].playerName).toBe('Alpha');
            expect(byChar[0].items[0]).toMatchObject({ label: 'Anvil full', detail: 'Thread' });

            // R1, R2, R3 regressions: Luckier Lad craftable wording, distinct talent names, Hole Bell methods preserved
            const edgeEntries = buildLedgerEntries([
                {
                    id: 'global.crafting.luckier-lad',
                    ruleId: 'global.crafting.luckier-lad',
                    type: AlertType.CanCraftLuckierLad,
                    scope: 'global',
                    tier: 'ready',
                    severity: 'info',
                    group: 'progression',
                    world: 'W1',
                    title: 'You have 75 Lucky Lads, enough to craft Luckier Lad!',
                    text: '75 / 75 Lucky Lads owned',
                    count: 1,
                    dedupeKey: 'global.crafting.luckier-lad',
                    targetRoute: '/account/storage',
                },
                {
                    id: 'player.talent.cooldown-ready:0:490',
                    ruleId: 'player.talent.cooldown-ready',
                    type: AlertType.CDReady,
                    scope: 'player',
                    tier: 'ready',
                    severity: 'info',
                    group: 'daily-reset',
                    world: 'Account',
                    title: 'Printer Go Brrr is ready',
                    text: '',
                    playerId: 0,
                    player: p0,
                    dedupeKey: 'player.talent.cooldown-ready:0:490',
                    targetRoute: '/players',
                },
                {
                    id: 'player.talent.cooldown-ready:0:130',
                    ruleId: 'player.talent.cooldown-ready',
                    type: AlertType.CDReady,
                    scope: 'player',
                    tier: 'ready',
                    severity: 'info',
                    group: 'daily-reset',
                    world: 'Account',
                    title: 'Refinery Throttle is ready',
                    text: '',
                    playerId: 0,
                    player: p0,
                    dedupeKey: 'player.talent.cooldown-ready:0:130',
                    targetRoute: '/players',
                },
                {
                    id: 'global.hole.bell-ready',
                    ruleId: 'global.hole.bell-ready',
                    type: AlertType.HoleBellReady,
                    scope: 'global',
                    tier: 'ready',
                    severity: 'warning',
                    group: 'progression',
                    world: 'W5',
                    title: '2 Hole Bell actions ready',
                    text: 'Ping and Clean are ready.',
                    count: 2,
                    breakdown: [
                        { label: 'Ping', detail: 'Ready' },
                        { label: 'Clean', detail: 'Ready' },
                    ],
                    dedupeKey: 'global.hole.bell-ready',
                    targetRoute: '/world-5/hole',
                },
            ]);

            expect(edgeEntries[0]).toMatchObject({
                headline: 'Luckier Lad craftable',
                detail: '75 / 75 Lucky Lads owned',
                metric: '1 craftable',
            });
            expect(edgeEntries[1].items.map(i => i.detail)).toEqual(['Printer Go Brrr', 'Refinery Throttle']);
            expect(edgeEntries[2]).toMatchObject({
                headline: 'Hole bell ready',
                detail: 'Ping, Clean',
                metric: '2 ready',
            });
            expect(edgeEntries[2].items).toHaveLength(2);
        });
    });

    describe('Real save integration smoke check', () => {
        it('evaluates cleanly against the latest fixture save with valid tier separation', () => {
            const saveData = loadGameDataFromSave('latest');
            const result = evaluateAlerts(saveData);

            expect(result.allAlerts.length).toBe(result.wastingAlerts.length + result.readyAlerts.length);
            expect(result.wastingAlerts.every(a => a.tier === 'wasting')).toBe(true);
            expect(result.readyAlerts.every(a => a.tier === 'ready')).toBe(true);

            // Every declared rule targetRoute must start with '/' when present.
            for (const rule of DEFAULT_ALERT_RULES) {
                if (rule.targetRoute !== undefined) {
                    expect(rule.targetRoute.startsWith('/')).toBe(true);
                }
            }
        });
    });
});
