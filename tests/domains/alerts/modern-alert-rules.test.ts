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
import type { Tome } from '../../../data/domain/world-4/tome';
import type { Arcade } from '../../../data/domain/world-2/arcade';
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
    if (overrides.construction) data.set('construction', overrides.construction);
    if (overrides.refinery) data.set('refinery', overrides.refinery);
    if (overrides.alchemy) data.set('alchemy', overrides.alchemy);
    if (overrides.sigils) data.set('sigils', overrides.sigils);
    if (overrides.islandExpeditions) data.set('islandExpeditions', overrides.islandExpeditions);
    if (overrides.collider) data.set('collider', overrides.collider);
    if (overrides.stamps) data.set('stamps', overrides.stamps);
    if (overrides.cooking) data.set('cooking', overrides.cooking);
    if (overrides.breeding) data.set('breeding', overrides.breeding);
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
    if (overrides.royalArmory) data.set('royalArmory', overrides.royalArmory);
    if (overrides.hatRack) data.set('hatRack', overrides.hatRack);
    if (overrides.gallery) data.set('gallery', overrides.gallery);
    if (overrides.menagerie) data.set('menagerie', overrides.menagerie);
    if (overrides.jellyOperator) data.set('jellyOperator', overrides.jellyOperator);
    if (overrides.clamworks) data.set('clamworks', overrides.clamworks);
    if (overrides.spelunking) data.set('spelunking', overrides.spelunking);
    if (overrides.research) data.set('research', overrides.research);
    if (overrides.legendTalents) data.set('legendTalents', overrides.legendTalents);
    if (overrides.zenithMarket) data.set('zenithMarket', overrides.zenithMarket);
    if (overrides.sushi) data.set('sushi', overrides.sushi);
    if (overrides.minehead) data.set('minehead', overrides.minehead);
    if (overrides.button) data.set('button', overrides.button);
    if (overrides.glimbo) data.set('glimbo', overrides.glimbo);
    if (overrides.meritocraty) data.set('meritocraty', overrides.meritocraty);
    if (overrides.rawData) data.set('rawData', overrides.rawData);
    if (overrides.OptLacc) data.set('OptLacc', overrides.OptLacc);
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
                players: [makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Construction, { level: 10 }]] })],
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

        it('global.alchemy.liquid-full gates on W2 and respects percentFull threshold', () => {
            const data = makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Alchemy, { level: 10 }]] })],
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

        it('global.account.library-books-ready gates on built W3 Library and respects minBooks threshold', () => {
            // Unbuilt Library (building[1].level === 0) must stay suppressed
            const unbuilt = makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Construction, { level: 5 }]] })],
                construction: { buildings: [{ level: 1 }, { level: 0 }] },
                account: {
                    keys: [],
                    library: { currentBooks: 20, maximumBookLevel: 120 },
                },
            });
            expect(evaluateAlerts(unbuilt).readyAlerts.filter(a => a.ruleId === 'global.account.library-books-ready')).toHaveLength(0);

            const data = makeAccountData({
                players: [makePlayer({ cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Construction, { level: 5 }]] })],
                construction: { buildings: [{ level: 1 }, { level: 1 }] },
                account: {
                    keys: [],
                    library: { currentBooks: 18, maximumBookLevel: 299 },
                },
            });
            expect(evaluateAlerts(data).readyAlerts.filter(a => a.ruleId === 'global.account.library-books-ready')).toHaveLength(0);
            expect(evaluateAlerts(data, makePrefs({ thresholds: { 'global.account.library-books-ready': 15 } }))
                .readyAlerts.filter(a => a.ruleId === 'global.account.library-books-ready')).toHaveLength(1);
        });

        it('global.slab.owned-missing gates on W5 and finds unregistered owned items across chest, bags, and gear while excluding unobtainables', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'Archer',
                        cardSetBonusIds: [0],
                        skillsEntries: [[SkillsIndex.Sailing, { level: 5 }]],
                        gear: {
                            equipment: [{ internalName: 'EqHat1' }],
                            tools: [],
                            food: [],
                        },
                    }),
                ],
                slab: {
                    obtainableItems: [
                        { internalName: 'AlreadyFound', displayName: 'Found' },
                        { internalName: 'ChestItem', displayName: 'Chest Hat' },
                        { internalName: 'BagItem', displayName: 'Bag Ring' },
                        { internalName: 'EqHat1', displayName: 'Equipped Hat' },
                        { internalName: 'Godshard', displayName: 'Unobtainable' },
                    ],
                    isItemObtained: (internalName: string) => internalName === 'AlreadyFound',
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
        it('W2-W4 vetted rules (Refinery missing mats, Islands cliff/cap, Gilded Stamp+Atom, Sigils, Cooking Ribbons/Mastery, Breeding Eggs, Hat Rack) trigger accurately', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'Builder',
                        cardSetBonusIds: [0],
                        skillsEntries: [
                            [SkillsIndex.Alchemy, { level: 20 }],
                            [SkillsIndex.Construction, { level: 20 }],
                            [SkillsIndex.Cooking, { level: 20 }],
                        ],
                    }),
                ],
                refinery: {
                    salts: {
                        Refinery1: { unlocked: true, active: true, storedFuelInsufficient: true, nextCycleFuelInsufficient: true, progress: 0, getCap: () => 100 },
                        Refinery2: { unlocked: true, active: false, storedFuelInsufficient: true, nextCycleFuelInsufficient: true, progress: 0, getCap: () => 100 },
                        Refinery3: { unlocked: true, active: true, storedFuelInsufficient: true, nextCycleFuelInsufficient: false, progress: 0, getCap: () => 100 },
                    },
                },
                islandExpeditions: {
                    access: { isIslandUnlocked: (idx: number) => idx === 0 || idx === 2 },
                    crystal: { unclaimedDays: 13, dayCap: 14, mobsWaiting: 27 },
                    trash: { unclaimedDays: 100 },
                },
                collider: {
                    atoms: [{ level: 10, getBonus: () => 90, getImageData: () => ({ location: 'Atom0', width: 32, height: 32 }) }],
                },
                stamps: [[{ gildedAvailable: true, gildedCount: 3 }]],
                sigils: {
                    sigils: [
                        { index: 0, boostLevel: 0, progress: 120, activePlayers: 2, canBeIonized: false, data: { name: 'Peculiar Vial', unlockCost: 10, boostCost: 100 } },
                        { index: 1, boostLevel: 1, progress: 9999, activePlayers: 0, canBeIonized: false, data: { name: 'Locked Ionize', unlockCost: 10, boostCost: 100, x1: 500 } },
                    ],
                },
                cooking: {
                    ribbons: {
                        unlocked: true,
                        shelf: Array.from({ length: 28 }, (_, index) => ({ index, rank: 1 })),
                    },
                    mastery: {
                        unlocked: true,
                        yellowPoints: { total: 5, spent: 3, available: 2 },
                        purplePoints: { total: 4, spent: 3, available: 1 },
                    },
                },
                breeding: {
                    eggCapacity: 4,
                    eggs: [{ rarity: 1 }, { rarity: 2 }, { rarity: 1 }, { rarity: 3 }],
                },
                hatRack: {
                    hats: [
                        { internalName: 'EquipmentHats100', name: 'Party Hat', stored: false, item: {} },
                        { internalName: 'EquipmentHats101', name: 'Stored Hat', stored: true, item: {} },
                    ],
                    isUnlocked: () => true,
                },
                storage: {
                    chest: [{ internalName: 'EquipmentHats100', count: 1 }],
                    playerStorage: [],
                    amountInStorage: () => 0,
                },
            });

            const result = evaluateAlerts(data);
            const wastingIds = new Set(result.wastingAlerts.map(a => a.ruleId));
            const readyIds = new Set(result.readyAlerts.map(a => a.ruleId));

            expect(wastingIds.has('global.refinery.missing-materials')).toBe(true);
            expect(result.wastingAlerts.find(a => a.ruleId === 'global.refinery.missing-materials')?.count).toBe(1);
            expect(wastingIds.has('global.islands.crystal-cliff')).toBe(true);
            expect(wastingIds.has('global.islands.trash-cap')).toBe(true);
            expect(wastingIds.has('global.cooking.ribbons-shelf-full')).toBe(true);
            expect(wastingIds.has('global.breeding.eggs-full')).toBe(true);

            expect(readyIds.has('global.stamps.gilded-atom-ready')).toBe(true);
            const sigilAlert = result.readyAlerts.find(a => a.ruleId === 'global.alchemy.sigils-ready');
            expect(sigilAlert?.count).toBe(1);
            expect(sigilAlert?.breakdown?.[0].label).toBe('Peculiar Vial');
            expect(result.readyAlerts.find(a => a.ruleId === 'global.cooking.mastery-points')?.count).toBe(3);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.hat-rack.pending-deposits')?.count).toBe(1);
        });
    });

    describe('World 5-7 rules and progression suppression', () => {
        it('World 5 Hole and Gaming rules enforce cavern unlocks, expandWhenFull, Bolaia, Bell Renew exclusion, and Jars/Harp/Garden caps', () => {
            const data = makeAccountData({
                hole: {
                    villagers: [
                        { name: 'Polonai', level: 13, rescued: true, claimReady: true },
                        { name: 'Kaipu', level: 2, rescued: true, claimReady: false },
                        { name: 'Cosmo', level: 2, rescued: true, claimReady: false },
                        { name: 'Minau', level: 2, rescued: true, claimReady: false },
                        { name: 'Bolaia', level: 2, rescued: true, claimReady: false },
                    ],
                    studies: [
                        { index: 0, level: 3, claimReady: true, data: { name: 'Well Study' } },
                    ],
                    well: {
                        expandWhenFull: false,
                        buckets: [{ unlocked: true, sedimentIndex: 0 }],
                        sediments: [
                            { index: 0, current: 500, currentMax: 500, data: { name: 'Gravel' } },
                            { index: 1, current: 500, currentMax: 500, data: { name: 'Goldust' } }, // unassigned
                        ],
                    },
                    jar: { unlocked: true, boardCount: 120, boardCapacity: 120 },
                    harp: { unlocked: true, power: 105 },
                    monuments: {
                        monuments: {
                            Bravery: { name: 'Bravery', cavernUnlocked: true, ready: true, storedAttemptSeconds: 1000, rewardLinearLimitSeconds: 500 },
                            Justice: { name: 'Justice', cavernUnlocked: true, ready: true, storedAttemptSeconds: 100, rewardLinearLimitSeconds: 500 },
                            Wisdom: { name: 'Wisdom', cavernUnlocked: false, ready: true, storedAttemptSeconds: 9999, rewardLinearLimitSeconds: 500 },
                        },
                    },
                    bell: {
                        unlocked: true,
                        modeNames: ['Ringing', 'Pinging', 'Cleaning', 'Renewing'],
                        getMethodTiming: (index: number) => (index === 0 || index === 3 ? { status: 'ready', hours: 0 } : { status: 'waiting', hours: 4 }),
                    },
                    majiks: {
                        remainingPoints: 2,
                        upgrades: [{ canPurchase: true }],
                    },
                },
                gaming: {
                    imports: [{ purchased: true }],
                    garden: {
                        capacity: 3,
                        slots: [
                            { index: 0, active: true, plant: { name: 'Sprout' } },
                            { index: 1, active: true, plant: { name: 'Sprout' } },
                            { index: 2, active: true, plant: { name: 'Sprout' } },
                        ],
                    },
                    getImport: (id: number) => (id === 5 ? { purchased: true, nextGameSeconds: 0 } : undefined),
                },
            });

            const result = evaluateAlerts(data);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.hole.well-full')[0].count).toBe(1);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.hole.jars-full')).toHaveLength(1);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.hole.harp-ready')).toHaveLength(1);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.gaming.garden-full')).toHaveLength(1);
            // Monument past linear cap elevates to wasting; normal ready stays ready; locked Wisdom is suppressed
            const wastingMonument = result.wastingAlerts.find(a => a.ruleId === 'global.hole.monuments-ready');
            expect(wastingMonument?.count).toBe(1);
            expect(wastingMonument?.breakdown?.map(b => b.label)).toEqual(['Bravery']);
            const readyMonument = result.readyAlerts.find(a => a.ruleId === 'global.hole.monuments-ready');
            expect(readyMonument?.count).toBe(1);
            expect(readyMonument?.breakdown?.map(b => b.label)).toEqual(['Justice']);
            // Bell only includes Ringing (Renewing at index 3 is excluded)
            const bellAlert = result.readyAlerts.find(a => a.ruleId === 'global.hole.bell-ready');
            expect(bellAlert?.count).toBe(1);
            expect(bellAlert?.breakdown?.map(b => b.label)).toEqual(['Ringing']);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.studies-ready')).toHaveLength(1);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.villagers-ready')).toHaveLength(1);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.hole.majik-points')[0].count).toBe(2);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.gaming.logbook-ready')).toHaveLength(1);

            // Auto-expand ON suppresses sediments under 14 expansions, but fires once expansions >= 14 without schematic 13
            const autoExpandAtLimit = makeAccountData({
                hole: {
                    villagers: [
                        { name: 'Polonai', level: 2, rescued: true, claimReady: false },
                        { name: 'Kaipu', level: 0, rescued: false, claimReady: false },
                        { name: 'Cosmo', level: 0, rescued: false, claimReady: false },
                        { name: 'Minau', level: 0, rescued: false, claimReady: false },
                        { name: 'Bolaia', level: 0, rescued: false, claimReady: false },
                    ],
                    studies: [{ index: 0, level: 0, claimReady: true, data: { name: 'Well Study' } }],
                    well: {
                        expandWhenFull: true,
                        expansionUpgradeOwned: false,
                        buckets: [
                            { unlocked: true, sedimentIndex: 0 },
                            { unlocked: true, sedimentIndex: 1 },
                        ],
                        sediments: [
                            { index: 0, expansions: 5, current: 500, currentMax: 500, data: { name: 'Gravel' } },
                            { index: 1, expansions: 14, current: 500, currentMax: 500, data: { name: 'Goldust' } },
                        ],
                    },
                    jar: { unlocked: false, boardCount: 120, boardCapacity: 120 },
                    harp: { unlocked: true, power: Number.NaN },
                    bell: {
                        unlocked: false,
                        modeNames: ['Ringing', 'Pinging', 'Cleaning', 'Renewing'],
                        getMethodTiming: () => ({ status: 'ready', hours: 0 }),
                    },
                },
            });
            const autoExpandResult = evaluateAlerts(autoExpandAtLimit);
            const limitWellAlerts = autoExpandResult.wastingAlerts.filter(a => a.ruleId === 'global.hole.well-full');
            expect(limitWellAlerts).toHaveLength(1);
            expect(limitWellAlerts[0].breakdown?.map(b => b.label)).toEqual(['Goldust']);
            expect(autoExpandResult.allAlerts.filter(a => a.ruleId === 'global.hole.harp-ready')).toHaveLength(0);
            expect(autoExpandResult.allAlerts.filter(a => a.ruleId === 'global.hole.studies-ready')).toHaveLength(0);
            expect(autoExpandResult.allAlerts.filter(a => a.ruleId === 'global.hole.bell-ready')).toHaveLength(0);
            expect(autoExpandResult.allAlerts.filter(a => a.ruleId === 'global.hole.jars-full')).toHaveLength(0);

            // Real Hole parser boundary test (C9): verify Holes[11][10] auto-expand + Polonai cavern count + Bolaia locked study
            const latestSave = loadGameDataFromSave('latest');
            const parsedHole = new Hole('hole').init(initAllItems(), 1) as Hole;
            const latestRawHoles = (latestSave.get('rawData') as Record<string, any>).Holes;
            const baseRawHoles: any[] = typeof latestRawHoles === 'string' ? JSON.parse(latestRawHoles) : latestRawHoles;
            const rawHoles: any[] = baseRawHoles.map(row => (Array.isArray(row) ? [...row] : row));
            // Polonai level 3 -> 3 caverns owned (Well=0; Bravery=3, Bell=4, Harp=5, Jars=10 are all locked)
            rawHoles[1] = [3, 1, 1, 1, 2]; // Villager levels: Polonai=3, Bolaia=2 (rescued)
            rawHoles[8] = [14, 5, ...rawHoles[8].slice(2)]; // Gravel at 14 expansions (cap), Goldust at 5 (auto-expands)
            rawHoles[9] = [1e30, 1e30, ...rawHoles[9].slice(2)]; // Both sediments capped
            rawHoles[10] = [0, 1, ...Array(Math.max(0, (rawHoles[10]?.length ?? 2) - 2)).fill(-1)]; // Bucket 0 -> Gravel, Bucket 1 -> Goldust
            rawHoles[11] = [...(rawHoles[11] ?? [])];
            rawHoles[11][10] = 1; // Expand When Full ON
            rawHoles[13] = [...(rawHoles[13] ?? [])];
            rawHoles[13][13] = 0; // Schematic 13 NOT owned -> auto-expand stops at 14
            rawHoles[15] = [1e7, 1e7, 1e7]; // All monuments would appear ready if not cavern-gated
            rawHoles[26] = Array(20).fill(0); // Study levels = 0
            rawHoles[27] = Array(20).fill(1e12); // Study progress exceeds requirement on all studies, including locked index >= 3

            const holeParseMap = new Map(latestSave);
            holeParseMap.set('hole', parsedHole);
            holeParseMap.set('Holes', rawHoles);
            holeParseMap.set('Jars', Array.from({ length: 120 }, () => [0, 0, 0, 0, 0]));
            parsedHole.parse(holeParseMap);
            parsedHole.prepareSharedStudyEffects();
            const tome = holeParseMap.get('tome') as Tome;
            const arcade = holeParseMap.get('arcade') as Arcade;
            parsedHole.updateCore({
                slab: holeParseMap.get('slab'),
                taskboard: holeParseMap.get('taskboard'),
                tomeScore: {
                    highestScore: tome.getHighestScore(),
                    highestScoreIndex: tome.highestScoreIndex,
                    unlocked: tome.unlocked,
                    totalAccountLevel: tome.totalAccountLevel,
                    totalSkillLevel: tome.totalSkillLevel,
                },
                farming: holeParseMap.get('farming'),
                deathnote: holeParseMap.get('deathnote'),
                tesseract: holeParseMap.get('tesseract'),
                legendTalents: holeParseMap.get('legendTalents'),
                zenithMarket: holeParseMap.get('zenithMarket'),
                gaming: holeParseMap.get('gaming'),
                arcade: {
                    companion27Bonus: arcade.bonuses[0].companion27Bonus,
                    totalUpgradeLevel: arcade.bonuses.reduce((sum, bonus) => sum + bonus.level, 0),
                    getBonus: index => arcade.bonuses[index].getBonus(),
                },
                players: holeParseMap.get('players'),
                divinity: holeParseMap.get('divinity'),
                meritocraty: holeParseMap.get('meritocraty'),
            });

            expect(parsedHole.cavernsOwned).toBe(3);
            expect(parsedHole.well.expandWhenFull).toBe(true);
            expect(parsedHole.well.expansionUpgradeOwned).toBe(false);
            expect(parsedHole.monuments.monuments.Bravery.cavernUnlocked).toBe(false);
            expect(parsedHole.bell.unlocked).toBe(false);
            expect(parsedHole.harp.unlocked).toBe(false);
            expect(parsedHole.jar.unlocked).toBe(false);
            expect(parsedHole.studies[0]?.access).toBe(true);
            expect(parsedHole.studies[0]?.claimReady).toBe(true);
            expect(parsedHole.studies[2]?.access).toBe(true);
            expect(parsedHole.studies[2]?.claimReady).toBe(true);
            expect(parsedHole.studies[3]?.access).toBe(false);
            expect(parsedHole.studies[3]?.claimReady).toBe(false);
            const parsedHoleAlerts = evaluateAlerts(holeParseMap);
            const parsedWellAlert = parsedHoleAlerts.wastingAlerts.find(a => a.ruleId === 'global.hole.well-full');
            expect(parsedWellAlert?.breakdown?.map(b => b.label)).toEqual(['Gravel']);
            expect(parsedHoleAlerts.allAlerts.filter(a => a.ruleId === 'global.hole.monuments-ready')).toHaveLength(0);
            expect(parsedHoleAlerts.allAlerts.filter(a => a.ruleId === 'global.hole.bell-ready')).toHaveLength(0);
            expect(parsedHoleAlerts.allAlerts.filter(a => a.ruleId === 'global.hole.harp-ready')).toHaveLength(0);
            expect(parsedHoleAlerts.allAlerts.filter(a => a.ruleId === 'global.hole.jars-full')).toHaveLength(0);
            // Exactly the 3 unlocked studies (0, 1, 2) are ready; locked studies (3+) stay excluded with Bolaia rescued
            const parsedStudiesAlert = parsedHoleAlerts.readyAlerts.find(a => a.ruleId === 'global.hole.studies-ready');
            expect(parsedStudiesAlert?.count).toBe(3);
        });

        it('World 6 Emperor overflow warning, Farming empty plots/Land Rank, Beanstalk, Summoning doublers, and Royal Armory depleted links trigger cleanly', () => {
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
                    beanstalking: {
                        unlocked: true,
                        supersizedUnlocked: true,
                        bonuses: [
                            { level: 0, item: { internalName: 'FoodG1', displayName: 'Golden Peanuts' } },
                            { level: 1, item: { internalName: 'FoodG2', displayName: 'Golden Kebabs' } },
                        ],
                    },
                },
                storage: {
                    chest: [],
                    playerStorage: [],
                    amountInStorage: (name: string) => (name === 'FoodG1' ? 12_000 : name === 'FoodG2' ? 105_000 : 0),
                },
                emperor: {
                    emperorKills: 5,
                    dailyEmperorTries: 4,
                    getAttemptsLeft: () => 10,
                    getDisplayedMaxAttempts: () => 12,
                },
                farming: {
                    farmPlots: [{ seed: undefined, readyToCollect: false, OGlevel: 0 }],
                    canLevelLandRank: true,
                    landRankPointsTotal: 14,
                    landRankPointsSpent: 10,
                },
                summoning: {
                    summonUpgrades: [{ unlocked: true }],
                    summonEssences: [],
                    summoningDoublersAvailable: 3,
                },
                royalArmory: {
                    builtOutpostCount: 2,
                    mapStates: new Map([
                        [1, { mapId: 1, isOutpost: () => true, linkDetails: [{ exhausted: true, alternatives: [{}] }, { exhausted: false, alternatives: [] }] }],
                        // Exhausted link with no active alternatives in range should NOT alert
                        [2, { mapId: 2, isOutpost: () => true, linkDetails: [{ exhausted: true, alternatives: [] }, { exhausted: false, alternatives: [] }] }],
                    ]),
                },
            });

            const result = evaluateAlerts(data);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.sneaking.ninja-knocked-out')).toHaveLength(0);
            const emperorAlert = result.wastingAlerts.find(a => a.ruleId === 'global.emperor.attempts-capped');
            expect(emperorAlert).toBeDefined();
            expect(emperorAlert?.title).toContain('will overflow next reset');
            // 10 + 4 = 14 >= 12 -> must spend at least 3 so 7 + 4 = 11 < 12
            expect(emperorAlert?.text).toContain('spend at least 3');

            // Exact equality (8 + 4 === 12) also skips daily grant and warns to spend 1
            const emperorEquality = evaluateAlerts(makeAccountData({
                emperor: {
                    emperorKills: 5,
                    dailyEmperorTries: 4,
                    getAttemptsLeft: () => 8,
                    getDisplayedMaxAttempts: () => 12,
                },
            })).wastingAlerts.find(a => a.ruleId === 'global.emperor.attempts-capped');
            expect(emperorEquality).toBeDefined();
            expect(emperorEquality?.text).toContain('spend at least 1');
            expect(result.wastingAlerts.find(a => a.ruleId === 'global.farming.empty-plots')?.count).toBe(1);
            expect(result.wastingAlerts.find(a => a.ruleId === 'global.royal-armory.ready')?.count).toBe(1);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.farming.land-rank-points')?.count).toBe(4);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.sneaking.beanstalk-ready')?.count).toBe(2);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.summoning.unplaced-doublers')?.count).toBe(3);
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

        it('World 7 Gallery, Sushi Fuel/Knowledge, Menagerie, and Clamworks rules trigger and respect Overtuned Fuel suppression', () => {
            const data = makeAccountData({
                players: [makePlayer({ playerID: 0, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Spelunking, { level: 10 }]] })],
                meritocraty: { haveReachedW7: true, canVote: true },
                gallery: {
                    isUnlocked: () => true,
                    trophies: [{ name: 'Lucky Lad', hasPendingDeposit: true }],
                    nametags: [{ name: 'Champion', hasPendingDeposit: true }],
                },
                sushi: {
                    uniqueSushi: 4,
                    fuel: 500,
                    fuelOverflow: 0,
                    upgrades: [{ index: 28, level: 0 }],
                    getFuelCapacity: () => 500,
                    sushi: [{
                        index: 0,
                        unlocked: true,
                        data: { name: 'Salmon Nigiri' },
                        getKnowledgeLevel: () => 2,
                        getKnowledgeExperience: () => 50,
                        getKnowledgeExperienceRequired: () => 40,
                    }],
                    sushiDoublersRemaining: 0,
                    shakers: [],
                },
                menagerie: {
                    rank: 2,
                    lumiBalance: 500,
                    unlocks: [{ owned: true }],
                    missions: [{ index: 0, ready: true, progress: 100, currentRequirement: 100, data: { description: 'Catch { jellyfish' } }],
                    getResourceBalances: () => ({
                        blackStarsOwned: 2,
                        blackStarsAvailable: 1,
                        organicLabels: 3,
                        organicLabelsAvailable: 2,
                        mineheadDoublersOwned: 0,
                        mineheadDoublers: 0,
                        sushiDoublersOwned: 0,
                        sushiDoublers: 0,
                        jellyOperatorDoublersOwned: 1,
                        jellyOperatorDoublers: 1,
                    }),
                },
                jellyOperator: { jellyOperatorDoublersRemaining: 1 },
                sneaking: { omnijade: { getAvailableCount: () => 1 } },
                clamworks: {
                    promoLevel: 1,
                    pearlsOwned: 2_000_000,
                    scurgePointsRemaining: 2,
                    getFirstPendingCompensationReward: () => ({ index: 1 }),
                    getPromoTryCost: () => 1_000_000,
                },
            });

            const result = evaluateAlerts(data);
            expect(result.wastingAlerts.filter(a => a.ruleId === 'global.sushi.fuel-full')).toHaveLength(1);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.gallery.pending-deposits')?.count).toBe(2);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.sushi.knowledge-ready')?.count).toBe(1);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.sushi.knowledge-ready')?.text).toContain('Bonus tab');
            expect(result.readyAlerts.find(a => a.ruleId === 'global.menagerie.missions-ready')?.count).toBe(1);
            expect(result.readyAlerts.find(a => a.ruleId === 'global.menagerie.missions-ready')?.breakdown?.[0].label).toBe('Catch 100 jellyfish');
            expect(result.readyAlerts.find(a => a.ruleId === 'global.menagerie.unplaced-resources')?.count).toBe(5);
            expect(result.readyAlerts.filter(a => a.ruleId === 'global.clamworks.ready')).toHaveLength(1);

            // Overtuned Fuel (upgrade 28 > 0) suppresses Sushi Fuel Full
            const overtuned = makeAccountData({
                players: [makePlayer({ playerID: 0, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Spelunking, { level: 10 }]] })],
                meritocraty: { haveReachedW7: true, canVote: true },
                sushi: {
                    uniqueSushi: 4,
                    fuel: 500,
                    fuelOverflow: 100,
                    upgrades: [{ index: 28, level: 1 }],
                    getFuelCapacity: () => 500,
                    sushi: [],
                    shakers: [],
                },
            });
            expect(evaluateAlerts(overtuned).wastingAlerts.filter(a => a.ruleId === 'global.sushi.fuel-full')).toHaveLength(0);
        });

        it('respects excludedPlayerIds in grouped Trap and Spelunking alerts', () => {
            const data = makeAccountData({
                players: [
                    makePlayer({
                        playerID: 0,
                        playerName: 'IgnoredChar',
                        cardSetBonusIds: [0],
                        skillsEntries: [
                            [SkillsIndex.Construction, { level: 20 }],
                            [SkillsIndex.Spelunking, { level: 20 }],
                        ],
                    }),
                    makePlayer({
                        playerID: 1,
                        playerName: 'ActiveChar',
                        cardSetBonusIds: [0],
                        skillsEntries: [
                            [SkillsIndex.Construction, { level: 20 }],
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
            expect(filtered.wastingAlerts.filter(a => a.ruleId === 'global.spelunking.stamina-full')).toHaveLength(0);
        });

        it('uses canonical KLA_ portals so early-W6 accounts with login-migrated Research Lv 1 never unlock W7 or Emperor', () => {
            const kla = Array.from({ length: 330 }, () => [1000]);
            kla[0] = [0];   // W2 portal cleared
            kla[50] = [0];  // W3 portal cleared
            kla[100] = [0]; // W4 portal cleared
            kla[150] = [0]; // W5 portal cleared
            kla[200] = [0]; // W6 portal cleared
            // Map 250 (W7), Map 263 (Emperor), Map 320 (Button) remain uncleared

            const earlyW6 = makeAccountData({
                rawData: { KLA_0: JSON.stringify(kla) },
                players: [makePlayer({
                    playerID: 0,
                    cardSetBonusIds: [0],
                    skillsEntries: [[SkillsIndex.Research, { level: 1 }]], // login-migrated Lv0[20] = 1
                })],
                emperor: { emperorKills: 0, getAttemptsLeft: () => 12, getDisplayedMaxAttempts: () => 12 },
                research: { discoveryAllowance: { remainingAttempts: 5, dailyAllocation: 5 }, points: { available: 1 }, upgrades: [{ reachable: true, atCap: false }] },
                button: { pressCount: 0, getUpcomingTasks: () => [{ pressNumber: 1, description: 'Test', progress: { isReady: true } }], bonuses: [], getNextBonusIndex: () => 0 },
            });

            const prog = deriveAccountProgression(earlyW6);
            expect(prog.highestUnlockedWorld).toBe(6);
            expect(prog.hasW7).toBe(false);
            expect(prog.hasEmperor).toBe(false);
            expect(prog.hasResearch).toBe(false);
            expect(prog.hasButton).toBe(false);
            const alerts = evaluateAlerts(earlyW6);
            expect(alerts.allAlerts.filter(a => a.world === 'W7')).toEqual([]);
            // Null portal entries (KLA_0[250] = [null]) and non-character KLA_extra keys must NOT unlock W7
            const nullPortalKla: any[] = Array.from({ length: 330 }, () => [1000]);
            nullPortalKla[0] = [0];
            nullPortalKla[50] = [0];
            nullPortalKla[100] = [0];
            nullPortalKla[150] = [0];
            nullPortalKla[200] = [0];
            nullPortalKla[250] = [null];
            const bogusExtraKla = Array.from({ length: 330 }, () => [0]);

            const nullPortalMerit = new Meritocraty('meritocraty').init(initAllItems(), 1) as Meritocraty;
            const nullPortalMap = makeAccountData({
                rawData: { KLA_0: JSON.stringify(nullPortalKla), KLA_extra: JSON.stringify(bogusExtraKla) },
                players: [makePlayer({ playerID: 0, cardSetBonusIds: [0], skillsEntries: [[SkillsIndex.Research, { level: 1 }]] })],
            });
            nullPortalMap.set('charCount', 1);
            nullPortalMap.set('KLA_0', nullPortalKla);
            nullPortalMap.set('OptLacc', []);
            nullPortalMap.set('servervars', {});
            nullPortalMap.set('meritocraty', nullPortalMerit);
            nullPortalMerit.parse(nullPortalMap);
            expect(nullPortalMerit.haveReachedW7).toBe(false);
            expect(deriveAccountProgression(nullPortalMap).hasW7).toBe(false);
            expect(deriveAccountProgression(nullPortalMap).highestUnlockedWorld).toBe(6);

            // Boolean `false` portal entry, KLA_99 with 0 characters, malformed KLA_0, and stale Meritocracy state must NOT unlock W7 or Meritocracy ballot
            const falsePortalKla: any[] = Array.from({ length: 330 }, () => [1000]);
            falsePortalKla[250] = [false];
            const falseMerit = new Meritocraty('meritocraty').init(initAllItems(), 1) as Meritocraty;
            const falsePortalMap = makeAccountData({ players: [makePlayer({ playerID: 0 })] });
            falsePortalMap.set('charCount', 1);
            falsePortalMap.set('KLA_0', falsePortalKla);
            falsePortalMap.set('OptLacc', []);
            falsePortalMap.set('servervars', {});
            falsePortalMap.set('meritocraty', falseMerit);
            falseMerit.parse(falsePortalMap);
            expect(falseMerit.haveReachedW7).toBe(false);

            const zeroCharKla99 = makeAccountData({
                players: [],
                rawData: { KLA_99: JSON.stringify(bogusExtraKla), KLA_0: 'malformed-json' },
                meritocraty: { haveReachedW7: true, canVote: true },
            });
            const zeroCharProg = deriveAccountProgression(zeroCharKla99);
            expect(zeroCharProg.hasW7).toBe(false);
            expect(zeroCharProg.hasMeritocracyVote).toBe(false);
        });

        it('does not falsely unlock W6/W7 progression or reset rows on an early W1 save with initialized domains', () => {
            const allItems = initAllItems();
            const repos = new StaticRepositories();

            // Construct real domain instances and run their init() + empty/W1 parse(),
            // simulating the exact default/base values produced before W6/W7 are unlocked.
            const account = new Account('account').init(allItems, 1, repos) as Account;
            const killroy = new KillRoy('killroy').init(allItems, 1) as KillRoy;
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
            expect(describeMutedAlertKey('global.refinery.salt-rank-up:Refinery7', data, [player as any])).toEqual({
                primary: 'Refinery salt ready to rank up',
                secondary: 'Crosslink Salt',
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

            // Distinct talent names, Hole Bell methods preserved, and Monument wasting vs ready presenter headlines
            const edgeEntries = buildLedgerEntries([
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
                {
                    id: 'global.hole.monuments-ready:wasting',
                    ruleId: 'global.hole.monuments-ready',
                    type: AlertType.HoleMonumentsReady,
                    scope: 'global',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'daily-reset',
                    world: 'W5',
                    title: '1 Hole Monument past linear multi cap',
                    text: 'Run capped Monument stories.',
                    count: 1,
                    breakdown: [{ label: 'Bravery', detail: 'Past linear multi cap' }],
                    dedupeKey: 'global.hole.monuments-ready:wasting',
                    targetRoute: '/world-5/hole',
                },
            ]);

            expect(edgeEntries[0].items.map(i => i.detail)).toEqual(['Printer Go Brrr', 'Refinery Throttle']);
            expect(edgeEntries[1]).toMatchObject({
                headline: 'Hole bell ready',
                detail: 'Ping, Clean',
                metric: '2 ready',
            });
            expect(edgeEntries[1].items).toHaveLength(2);
            // Anvil threshold warning (not yet full) vs full, single-row muteRuleId, and compact Harp notation
            const anvilWarningEntries = buildLedgerEntries([
                {
                    id: 'player.anvil.capacity:0:Thread',
                    ruleId: 'player.anvil.capacity',
                    type: AlertType.Anvil,
                    scope: 'player',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W1',
                    title: 'Anvil nearing capacity',
                    text: 'Thread production hits capacity in 30m',
                    playerId: 0,
                    player: p0,
                    dedupeKey: 'player.anvil.capacity:0:Thread',
                    targetRoute: '/world-1/anvil',
                },
                {
                    id: 'global.hole.harp-ready',
                    ruleId: 'global.hole.harp-ready',
                    type: AlertType.HoleHarpReady,
                    scope: 'global',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W5',
                    title: 'Hole Harp charged (440141% power)',
                    text: 'Strum the Harp in Cavern 6 to collect notes and reset charge.',
                    count: 440141,
                    dedupeKey: 'global.hole.harp-ready',
                    targetRoute: '/world-5/hole',
                },
            ]);
            expect(anvilWarningEntries[0]).toMatchObject({
                headline: 'Anvil nearing cap',
                detail: 'Thread (30m)',
                muteKey: 'player.anvil.capacity:0:Thread',
                muteRuleId: 'player.anvil.capacity',
                muteRuleLabel: 'Anvil capacity',
            });
            expect(anvilWarningEntries[1].metric).toBe('441K%');

            // Single Refinery salt rank-up uses rule-level muteRuleLabel and Sushi Knowledge preserves Bonus tab hint
            const singleSaltAndSushi = buildLedgerEntries([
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
                    id: 'global.sushi.knowledge-ready',
                    ruleId: 'global.sushi.knowledge-ready',
                    type: AlertType.SushiKnowledgeReady,
                    scope: 'global',
                    tier: 'ready',
                    severity: 'info',
                    group: 'progression',
                    world: 'W7',
                    title: '1 Sushi Knowledge level-up ready',
                    text: 'Open the Sushi Station Bonus tab to apply pending Knowledge level-ups.',
                    count: 1,
                    breakdown: [{ label: 'Salmon Nigiri', detail: 'Knowledge Lv 2 -> 3' }],
                    dedupeKey: 'global.sushi.knowledge-ready',
                    targetRoute: '/world-7/sushi',
                },
            ]);
            expect(singleSaltAndSushi[0]).toMatchObject({
                headline: 'Redox Salts rank-up',
                muteKey: 'global.refinery.salt-rank-up:Refinery1',
                muteRuleId: 'global.refinery.salt-rank-up',
                muteRuleLabel: 'Refinery rank-ups',
            });
            expect(singleSaltAndSushi[1].detail).toContain('Open Bonus tab');
            expect(singleSaltAndSushi[1].detail).toContain('Salmon Nigiri');
            const anvilWarningByChar = buildCharacterLedger([
                {
                    id: 'player.anvil.capacity:0:Thread',
                    ruleId: 'player.anvil.capacity',
                    type: AlertType.Anvil,
                    scope: 'player',
                    tier: 'wasting',
                    severity: 'warning',
                    group: 'capacity',
                    world: 'W1',
                    title: 'Anvil nearing capacity',
                    text: 'Thread production hits capacity in 30m',
                    playerId: 0,
                    player: p0,
                    dedupeKey: 'player.anvil.capacity:0:Thread',
                    targetRoute: '/world-1/anvil',
                },
            ]);
            expect(anvilWarningByChar[0].items[0]).toMatchObject({
                label: 'Anvil nearing cap',
                detail: 'Thread (30m)',
            });
        });
    });

    describe('Real save integration smoke check', () => {
        it('emits zero W7 alerts on a full parsed save whose canonical W7 portal/option gates are locked', () => {
            const saveData = loadGameDataFromSave('latest');
            const rawData = { ...(saveData.get('rawData') as Record<string, any>) };
            for (const key of Object.keys(rawData)) {
                if (!key.startsWith('KLA_')) continue;
                const parsed = typeof rawData[key] === 'string' ? JSON.parse(rawData[key]) : rawData[key];
                if (Array.isArray(parsed) && Array.isArray(parsed[250])) {
                    const cloned = parsed.map((row: any) => (Array.isArray(row) ? [...row] : row));
                    cloned[250][0] = 50000;
                    rawData[key] = JSON.stringify(cloned);
                }
            }
            const optLacc = [...((saveData.get('OptLacc') as number[]) ?? [])];
            optLacc[408] = 0;

            const preW7View = new Map(saveData);
            preW7View.set('rawData', rawData);
            preW7View.set('OptLacc', optLacc);
            preW7View.set('meritocraty', { ...saveData.get('meritocraty'), haveReachedW7: false, canVote: false });

            const progression = deriveAccountProgression(preW7View);
            expect(progression.hasW7).toBe(false);
            expect(progression.highestUnlockedWorld).toBe(6);

            const result = evaluateAlerts(preW7View);
            expect(result.allAlerts.filter(a => a.world === 'W7')).toEqual([]);
        });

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
