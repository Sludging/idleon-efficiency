import type { Account } from '../account';
import { EnemyInfo } from '../enemies';
import type { ImageData } from '../imageData';
import { Item } from '../items';
import { Skilling } from '../skilling';
import { SkillsIndex } from '../SkillsIndex';
import type { KillRoy } from '../world-2/killroy';
import type { Votes } from '../world-2/votes';
import type { Emperor } from '../world-6/emperor';
import type { Meritocraty } from '../world-7/meritocraty';
import type { Minehead } from '../world-7/minehead';
import type { ResearchGrid } from '../world-7/research';
import type { Spelunking } from '../world-7/spelunking';
import type { SushiStation } from '../world-7/sushi';
import { deriveAccountProgression } from './progression';
import type { ResetLedgerItem } from './types';

function iconSized(icon: ImageData, size: number = 28): ImageData {
    const maxDim = Math.max(icon.width, icon.height, 1);
    const ratio = size / maxDim;
    return {
        location: icon.location,
        width: Math.max(1, Math.round(icon.width * ratio)),
        height: Math.max(1, Math.round(icon.height * ratio)),
    };
}

function getDailyResetDeadlineSeconds(accountData: Map<string, any>): number | null {
    const timeAway = accountData.get('timeAway') as { GlobalTime?: number; ShopRestock?: number } | undefined;
    if (!timeAway) return null;
    const globalTime = Number(timeAway.GlobalTime);
    const shopRestock = Number(timeAway.ShopRestock);
    if (!Number.isFinite(globalTime) || !Number.isFinite(shopRestock) || globalTime <= 0) {
        return null;
    }
    return Math.floor(globalTime + Math.max(0, shopRestock));
}

function getReferenceUnixSeconds(accountData: Map<string, any>, nowSeconds?: number): number {
    if (typeof nowSeconds === 'number' && Number.isFinite(nowSeconds) && nowSeconds > 0) {
        return Math.floor(nowSeconds);
    }
    const timeAway = accountData.get('timeAway') as { GlobalTime?: number } | undefined;
    const globalTime = Number(timeAway?.GlobalTime);
    if (Number.isFinite(globalTime) && globalTime > 0) {
        return Math.floor(globalTime);
    }
    return 0;
}

/**
 * Formats remaining reset seconds into a compact, fixed-width-friendly string
 * (e.g. `2d 05h 14m` or `05h 14m 09s`).
 */
export function formatResetCountdown(secondsRemaining: number): string {
    const clamped = Math.max(0, Math.floor(secondsRemaining));
    const days = Math.floor(clamped / 86400);
    const hours = Math.floor((clamped % 86400) / 3600);
    const minutes = Math.floor((clamped % 3600) / 60);
    const seconds = clamped % 60;

    const pad = (value: number) => value.toString().padStart(2, '0');

    if (days > 0) {
        return `${days}d ${pad(hours)}h ${pad(minutes)}m`;
    }
    if (hours > 0) {
        return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
    }
    return `${minutes}m ${pad(seconds)}s`;
}

function applySaveAnchoredStaleness(
    item: ResetLedgerItem,
    nowSeconds?: number,
): ResetLedgerItem {
    if (
        item.isGlobalSchedule
        || item.resetAtSeconds === null
        || typeof nowSeconds !== 'number'
        || !Number.isFinite(nowSeconds)
        || nowSeconds < item.resetAtSeconds
    ) {
        return item;
    }

    return {
        ...item,
        status: 'stale',
        statusLabel: 'Resync needed',
        detail: 'Reset passed since last save',
    };
}

/**
 * Derives daily and weekly reset ledger items strictly from verified save state.
 * Pass live `nowSeconds` (from `useCurrentTime`) in UI components for accurate live
 * voting windows and countdowns; omit for SSR or deterministic tests using save time.
 */
export function deriveResetLedger(
    accountData: Map<string, any>,
    nowSeconds?: number,
): ResetLedgerItem[] {
    const progression = deriveAccountProgression(accountData);
    const referenceSeconds = getReferenceUnixSeconds(accountData, nowSeconds);
    const dailyResetAtSeconds = getDailyResetDeadlineSeconds(accountData);

    const items: ResetLedgerItem[] = [];

const SECONDS_PER_WEEK = 604800;

    // --- Weekly Resets ---

    const killroy = accountData.get('killroy') as KillRoy | undefined;
    const killroyProjection = killroy?.accountFightProjection;
    if (killroy && killroyProjection && progression.highestUnlockedWorld >= 2) {
        const remainingFights = killroyProjection.fights.length;
        const resetAt = typeof killroy.savedWeekEndTimestamp === 'number' && Number.isFinite(killroy.savedWeekEndTimestamp)
            ? killroy.savedWeekEndTimestamp
            : null;
        items.push({
            id: 'reset.weekly.killroy',
            name: 'Killroy',
            cadence: 'weekly',
            world: 'W2',
            status: remainingFights > 0 ? 'pending' : 'done',
            statusLabel: remainingFights > 0
                ? `${remainingFights} fight${remainingFights === 1 ? '' : 's'} left`
                : 'Done this week',
            detail: killroy.airhornUsed ? 'Airhorn used' : undefined,
            remaining: remainingFights,
            resetAtSeconds: resetAt,
            isGlobalSchedule: false,
            icon: iconSized(Item.getImageData('Quest69')),
            targetRoute: '/world-2/killroy',
        });
    }

    const account = accountData.get('account') as Account | undefined;
    const weeklyBoss = account?.weeklyBoss;
    if (weeklyBoss && progression.highestUnlockedWorld >= 2 && typeof weeklyBoss.getWeek === 'function') {
        const liveWeekNumber = referenceSeconds > 0
            ? Math.floor(referenceSeconds / SECONDS_PER_WEEK)
            : weeklyBoss.currentWeekNumber;
        const endsAtSeconds = (liveWeekNumber + 1) * SECONDS_PER_WEEK;
        const defeatedThisWeek = weeklyBoss.savedBattleWeekNumber === liveWeekNumber
            ? weeklyBoss.defeatedDifficultiesThisWeek
            : 0;
        const done = defeatedThisWeek > 0;
        items.push({
            id: 'reset.weekly.weekly-boss',
            name: 'Weekly Bosses',
            cadence: 'weekly',
            world: 'W2',
            status: done ? 'done' : 'pending',
            statusLabel: done
                ? `${defeatedThisWeek} stage${defeatedThisWeek === 1 ? '' : 's'} cleared`
                : 'Not cleared this week',
            resetAtSeconds: endsAtSeconds,
            isGlobalSchedule: true,
            icon: iconSized({ location: 'WeeklyBossTrophy', width: 23, height: 21 }),
            targetRoute: '/world-2/weekly-bosses',
        });
    }

    const votes = accountData.get('votes') as Votes | undefined;
    if (
        votes
        && progression.highestUnlockedWorld >= 2
        && referenceSeconds > 0
        && typeof votes.hasVotedThisWeek === 'function'
        && typeof votes.getNextRotationAt === 'function'
    ) {
        const voted = votes.hasVotedThisWeek(referenceSeconds);
        const iconIndex = votes.currentBonusIndex > 0 ? votes.currentBonusIndex : 1;
        items.push({
            id: 'reset.weekly.vote-ballot',
            name: 'Bonus Ballot',
            cadence: 'weekly',
            world: 'W2',
            status: voted ? 'done' : 'pending',
            statusLabel: voted ? 'Voted' : 'Vote available',
            resetAtSeconds: votes.getNextRotationAt(referenceSeconds),
            isGlobalSchedule: true,
            icon: { location: `VoteBon${iconIndex}`, width: 26, height: 26 },
            targetRoute: '/world-2/vote-ballot',
        });
    }

    const meritocraty = accountData.get('meritocraty') as Meritocraty | undefined;
    if (
        meritocraty
        && progression.hasMeritocracyVote
        && referenceSeconds > 0
        && typeof meritocraty.hasVotedThisWeek === 'function'
        && typeof meritocraty.getNextRotationAt === 'function'
    ) {
        const voted = meritocraty.hasVotedThisWeek(referenceSeconds);
        const iconIndex = meritocraty.currentBonusIndex > 0 ? meritocraty.currentBonusIndex : 1;
        items.push({
            id: 'reset.weekly.meritocracy',
            name: 'Meritocracy Ballot',
            cadence: 'weekly',
            world: 'W7',
            status: voted ? 'done' : 'pending',
            statusLabel: voted ? 'Voted' : 'Vote available',
            resetAtSeconds: meritocraty.getNextRotationAt(referenceSeconds),
            isGlobalSchedule: true,
            icon: { location: `MeritBon${iconIndex}`, width: 26, height: 26 },
            targetRoute: '/world-2/vote-ballot',
        });
    }

    // --- Daily Resets ---

    const emperor = accountData.get('emperor') as Emperor | undefined;
    if (emperor && progression.hasEmperor && typeof emperor.getAttemptsLeft === 'function') {
        const left = Math.max(0, emperor.getAttemptsLeft());
        const max = emperor.getDisplayedMaxAttempts();
        const status = max > 0 && left >= max
            ? 'capped'
            : left > 0
                ? 'pending'
                : 'done';
        const emperorEnemy = EnemyInfo.find(enemy => enemy.id === 'Boss6A');
        items.push({
            id: 'reset.daily.emperor',
            name: 'Emperor Showdowns',
            cadence: 'daily',
            world: 'W6',
            status,
            statusLabel: max > 0 ? `${left} / ${max} attempts` : `${left} attempts`,
            detail: status === 'capped' ? 'At max stack' : undefined,
            remaining: left,
            total: max > 0 ? max : undefined,
            resetAtSeconds: dailyResetAtSeconds,
            isGlobalSchedule: false,
            icon: emperorEnemy ? iconSized(emperorEnemy.getImageData()) : undefined,
            targetRoute: '/world-6/emperor',
        });
    }

    const research = accountData.get('research') as ResearchGrid | undefined;
    if (research && progression.hasResearch && (research.discoveryAllowance?.dailyAllocation ?? 0) > 0) {
        const remaining = Math.max(0, research.discoveryAllowance.remainingAttempts);
        const daily = research.discoveryAllowance.dailyAllocation;
        items.push({
            id: 'reset.daily.research-rolls',
            name: 'Research Observations',
            cadence: 'daily',
            world: 'W7',
            status: remaining > 0 ? 'pending' : 'done',
            statusLabel: remaining > 0 ? `${remaining} / ${daily} rolls` : 'No rolls left',
            remaining,
            total: daily,
            resetAtSeconds: dailyResetAtSeconds,
            isGlobalSchedule: false,
            icon: iconSized(Skilling.getSkillImageData(SkillsIndex.Research)),
            targetRoute: '/world-7/research',
        });
    }

    const spelunking = accountData.get('spelunking') as Spelunking | undefined;
    if (spelunking && progression.hasSpelunking && spelunking.dailyReadLimit > 0) {
        const remaining = Math.max(0, spelunking.dailyReadsRemaining);
        const limit = spelunking.dailyReadLimit;
        items.push({
            id: 'reset.daily.spelunking-reads',
            name: 'Spelunking Reads',
            cadence: 'daily',
            world: 'W7',
            status: remaining > 0 ? 'pending' : 'done',
            statusLabel: remaining > 0 ? `${remaining} / ${limit} reads` : 'All reads used',
            remaining,
            total: limit,
            resetAtSeconds: dailyResetAtSeconds,
            isGlobalSchedule: false,
            icon: iconSized(Skilling.getSkillImageData(SkillsIndex.Spelunking)),
            targetRoute: '/world-7/spelunking',
        });
    }

    const minehead = accountData.get('minehead') as Minehead | undefined;
    if (minehead && progression.hasMinehead && minehead.dailyTries > 0) {
        const remaining = Math.max(0, minehead.remainingDailyAttempts);
        const total = minehead.dailyTries;
        items.push({
            id: 'reset.daily.minehead-tries',
            name: 'Minehead Tries',
            cadence: 'daily',
            world: 'W7',
            status: remaining > 0 ? 'pending' : 'done',
            statusLabel: remaining > 0 ? `${remaining} / ${total} tries` : 'All tries used',
            remaining,
            total,
            resetAtSeconds: dailyResetAtSeconds,
            isGlobalSchedule: false,
            icon: iconSized({ location: 'MineH0', width: 40, height: 40 }),
            targetRoute: '/world-7/minehead',
        });
    }

    const sushi = accountData.get('sushi') as SushiStation | undefined;
    if (sushi && progression.hasSushi && sushi.shakers?.some(shaker => shaker.unlocked)) {
        const unlockedShakers = sushi.shakers.filter(shaker => shaker.unlocked);
        const totalRemaining = unlockedShakers.reduce((sum, shaker) => sum + Math.max(0, shaker.remainingUses), 0);
        const breakdownText = unlockedShakers
            .filter(shaker => shaker.remainingUses > 0)
            .map(shaker => `${shaker.kind[0].toUpperCase()}${shaker.kind.slice(1)} ${shaker.remainingUses}`)
            .join(', ');
        items.push({
            id: 'reset.daily.sushi-shakers',
            name: 'Sushi Shakers',
            cadence: 'daily',
            world: 'W7',
            status: totalRemaining > 0 ? 'pending' : 'done',
            statusLabel: totalRemaining > 0
                ? `${totalRemaining} use${totalRemaining === 1 ? '' : 's'} left`
                : 'All shakers used',
            detail: breakdownText || undefined,
            remaining: totalRemaining,
            resetAtSeconds: dailyResetAtSeconds,
            isGlobalSchedule: false,
            icon: iconSized({ location: 'Sushi0', width: 47, height: 47 }),
            targetRoute: '/world-7/sushi',
        });
    }

    return items.map(item => applySaveAnchoredStaleness(item, nowSeconds));
}
