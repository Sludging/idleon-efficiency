import {
    deriveResetLedger,
    formatResetCountdown,
} from '../../../data/domain/alerts';
import { SkillsIndex } from '../../../data/domain/SkillsIndex';
import { loadGameDataFromSave } from '../../utils/cloudsave-loader';

function makePlayerWithSkills(entries: [SkillsIndex, { level: number }][], level: number = 100) {
    return {
        playerID: 0,
        playerName: 'Hero',
        level,
        skills: new Map(entries),
    };
}

describe('Reset Ledger derivations', () => {
    it('formats countdowns cleanly across days, hours, minutes, and zero/negative bounds', () => {
        expect(formatResetCountdown(0)).toBe('0m 00s');
        expect(formatResetCountdown(-42)).toBe('0m 00s');
        expect(formatResetCountdown(65)).toBe('1m 05s');
        expect(formatResetCountdown(3661)).toBe('1h 01m 01s');
        expect(formatResetCountdown(90061)).toBe('1d 01h 01m');
    });

    it('derives verified weekly and daily reset items with exact statuses and deadlines', () => {
        const nowSeconds = 1_750_000_000;
        const liveWeekNumber = Math.floor(nowSeconds / 604800);
        const data = new Map<string, any>();
        data.set('timeAway', { GlobalTime: nowSeconds - 3600, ShopRestock: 7200 });
        data.set('players', [
            makePlayerWithSkills([
                [SkillsIndex.Alchemy, { level: 50 }],
                [SkillsIndex.Spelunking, { level: 30 }],
                [SkillsIndex.Research, { level: 20 }],
            ]),
        ]);
        data.set('killroy', {
            accountFightProjection: { fights: [{}, {}] },
            savedWeekEndTimestamp: nowSeconds + 86400,
            airhornUsed: true,
        });
        data.set('account', {
            weeklyBoss: {
                savedBattleWeekNumber: liveWeekNumber,
                currentWeekNumber: liveWeekNumber,
                defeatedDifficultiesThisWeek: 4,
                getWeek: () => ({ endsAtSeconds: (liveWeekNumber + 1) * 604800 }),
            },
        });
        data.set('votes', {
            currentBonusIndex: 3,
            hasVotedThisWeek: () => false,
            getNextRotationAt: () => nowSeconds + 150_000,
        });
        data.set('meritocraty', {
            haveReachedW7: true,
            canVote: true,
            currentBonusIndex: 2,
            hasVotedThisWeek: () => true,
            getNextRotationAt: () => nowSeconds + 160_000,
        });
        data.set('emperor', {
            emperorKills: 10,
            getAttemptsLeft: () => 16,
            getDisplayedMaxAttempts: () => 16,
        });
        data.set('research', {
            progress: { highestLevel: 20 },
            discoveryAllowance: { remainingAttempts: 3, dailyAllocation: 5 },
            getBonusForId: (id: number) => (id === 129 ? 1 : 0),
        });
        data.set('spelunking', {
            stamina: [{ maximum: 100 }],
            dailyReadLimit: 6,
            dailyReadsRemaining: 0,
        });
        data.set('minehead', {
            dailyTries: 5,
            remainingDailyAttempts: 2,
            opponentsDefeated: 1,
            mineheadDoublersOwned: 0,
        });
        data.set('sushi', {
            uniqueSushi: 5,
            fuel: 10,
            sushiDoublersOwned: 0,
            shakers: [
                { kind: 'salt', unlocked: true, remainingUses: 2 },
                { kind: 'pepper', unlocked: true, remainingUses: 1 },
                { kind: 'saffron', unlocked: false, remainingUses: 0 },
            ],
        });

        const items = deriveResetLedger(data, nowSeconds);
        const byId = new Map(items.map(item => [item.id, item]));

        expect(byId.get('reset.weekly.killroy')).toMatchObject({
            cadence: 'weekly',
            status: 'pending',
            statusLabel: '2 fights left',
            detail: 'Airhorn used',
            resetAtSeconds: nowSeconds + 86400,
            isGlobalSchedule: false,
        });

        expect(byId.get('reset.weekly.weekly-boss')).toMatchObject({
            cadence: 'weekly',
            status: 'done',
            statusLabel: '4 stages cleared',
            resetAtSeconds: (liveWeekNumber + 1) * 604800,
            isGlobalSchedule: true,
        });

        // After weekly rotation (live time advances into next week), last week's clear flips to pending with updated deadline,
        // and save-anchored daily/Killroy rows past their reset deadline flip to stale ('Resync needed').
        const nextWeekItems = deriveResetLedger(data, nowSeconds + 604800);
        const nextWeekBoss = nextWeekItems.find(item => item.id === 'reset.weekly.weekly-boss');
        expect(nextWeekBoss).toMatchObject({
            status: 'pending',
            statusLabel: 'Not cleared this week',
            resetAtSeconds: (liveWeekNumber + 2) * 604800,
        });
        expect(nextWeekItems.find(item => item.id === 'reset.weekly.killroy')).toMatchObject({
            status: 'stale',
            statusLabel: 'Resync needed',
        });
        expect(nextWeekItems.find(item => item.id === 'reset.daily.emperor')).toMatchObject({
            status: 'stale',
            statusLabel: 'Resync needed',
        });

        expect(byId.get('reset.weekly.vote-ballot')).toMatchObject({
            status: 'pending',
            statusLabel: 'Vote available',
            resetAtSeconds: nowSeconds + 150_000,
        });

        expect(byId.get('reset.weekly.meritocracy')).toMatchObject({
            status: 'done',
            statusLabel: 'Voted',
            resetAtSeconds: nowSeconds + 160_000,
        });

        expect(byId.get('reset.daily.emperor')).toMatchObject({
            cadence: 'daily',
            status: 'capped',
            statusLabel: '16 / 16 attempts',
            resetAtSeconds: nowSeconds + 3600,
        });

        expect(byId.get('reset.daily.research-rolls')).toMatchObject({
            status: 'pending',
            statusLabel: '3 / 5 rolls',
        });

        expect(byId.get('reset.daily.spelunking-reads')).toMatchObject({
            status: 'done',
            statusLabel: 'All reads used',
        });

        expect(byId.get('reset.daily.minehead-tries')).toMatchObject({
            status: 'pending',
            statusLabel: '2 / 5 tries',
        });

        expect(byId.get('reset.daily.sushi-shakers')).toMatchObject({
            status: 'pending',
            statusLabel: '3 uses left',
            detail: 'Salt 2, Pepper 1',
        });
    });

    it('gates resets off on early W1/under-60 W2 accounts, adds Boron/Sneaking/Jelly daily resets, and excludes W7 resets on pre-W7 saves', () => {
        const early = new Map<string, any>();
        early.set('players', [makePlayerWithSkills([], 15)]);
        expect(deriveResetLedger(early, 1_750_000_000)).toEqual([]);

        // W2 account under class level 60 should NOT see Weekly Bosses
        const under60 = new Map<string, any>();
        under60.set('players', [makePlayerWithSkills([[SkillsIndex.Alchemy, { level: 5 }]], 59)]);
        under60.set('account', {
            weeklyBoss: {
                savedBattleWeekNumber: 0,
                currentWeekNumber: 1,
                defeatedDifficultiesThisWeek: 0,
                getWeek: () => ({ endsAtSeconds: 1_800_000_000 }),
            },
        });
        expect(deriveResetLedger(under60, 1_750_000_000).some(i => i.id === 'reset.weekly.weekly-boss')).toBe(false);

        // Boron atom clicks, Sneaking charm rolls, and Jelly Operator daily resets
        const nowSeconds = 1_750_000_000;
        const expanded = new Map<string, any>();
        expanded.set('timeAway', { GlobalTime: nowSeconds - 1000, ShopRestock: 7200 });
        const optLacc: number[] = [];
        optLacc[135] = 8;
        expanded.set('OptLacc', optLacc);
        expanded.set('players', [makePlayerWithSkills([
            [SkillsIndex.Construction, { level: 40 }],
            [SkillsIndex.Sneaking, { level: 30 }],
            [SkillsIndex.Spelunking, { level: 10 }],
        ], 200)]);
        expanded.set('collider', {
            atoms: [
                undefined,
                undefined,
                undefined,
                undefined,
                { level: 10, getBonus: () => 20, getImageData: () => ({ location: 'Atom4', width: 32, height: 32 }) },
            ],
        });
        expanded.set('sneaking', {
            players: [{ level: 30 }],
            pristineCharms: [{ unlocked: true }],
            dailyCharmRolls: {
                pristineRollLimit: 120,
                symbolRollLimit: 75,
                used: 20,
                pristineRemaining: 100,
                symbolRemaining: 55,
                symbolsUnlocked: true,
            },
        });
        expanded.set('jellyOperator', {
            successfulOperations: 4,
            dailyAllowance: 3,
            attemptsRemaining: 2,
        });
        const expandedItems = new Map(deriveResetLedger(expanded, nowSeconds).map(item => [item.id, item]));
        expect(expandedItems.get('reset.daily.atom-clicks')).toMatchObject({
            cadence: 'daily',
            status: 'pending',
            statusLabel: '8 / 20 clicks',
        });
        expect(expandedItems.get('reset.daily.sneaking-charms')).toMatchObject({
            cadence: 'daily',
            status: 'pending',
            statusLabel: '100 / 120 rolls',
            detail: 'Pristine 100/120 · Symbol 55/75',
        });
        expect(expandedItems.get('reset.daily.jelly-operator')).toMatchObject({
            cadence: 'daily',
            status: 'pending',
            statusLabel: '2 / 3 ops',
        });

        const saveData = loadGameDataFromSave('latest');
        const ledger = deriveResetLedger(saveData);
        expect(ledger.length).toBeGreaterThan(0);
        for (const item of ledger) {
            expect(['daily', 'weekly']).toContain(item.cadence);
            expect(['pending', 'capped', 'done', 'stale']).toContain(item.status);
        }

        // Real parsed save with canonical W7 portal/option locked must emit ZERO W7 resets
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
        const optLaccCopy = [...((saveData.get('OptLacc') as number[]) ?? [])];
        optLaccCopy[408] = 0;
        const preW7View = new Map(saveData);
        preW7View.set('rawData', rawData);
        preW7View.set('OptLacc', optLaccCopy);
        preW7View.set('meritocraty', { ...saveData.get('meritocraty'), haveReachedW7: false, canVote: false });
        expect(deriveResetLedger(preW7View).filter(item => item.world === 'W7')).toEqual([]);
    });
});
