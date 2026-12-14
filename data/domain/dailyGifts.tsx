import { commaNotation, notateNumber } from '../utility';
import { Domain, type RawData } from './base/domain';
import {
    baseContributor,
    createStatBreakdown,
    flatContributor,
    percentContributor,
    type BreakdownContributor,
    type StatBreakdown,
} from './base/statBreakdown';
import type { ImageData } from './imageData';
import type { Item } from './items';
import type { DailyGiftCodeModel } from './model/dailyGiftCodeModel';
import type { DailyGiftMetadataModel } from './model/dailyGiftMetadataModel';
import type { DailyGiftPlushieModel } from './model/dailyGiftPlushieModel';
import type { DailyGiftPlushieTierModel } from './model/dailyGiftPlushieTierModel';
import type { DailyGiftSetBonusModel } from './model/dailyGiftSetBonusModel';
import type { DailyGiftSetModel } from './model/dailyGiftSetModel';
import type { DeepReadonly, StaticRepositories } from './repositories';

const MAX_PLUSHIE_SLOTS_PER_SET = 28;
const PLUSHIE_SLOT_STRIDE = 3;
const BONUSES_PER_SET = 4;
const CALENDAR_DAYS_PER_WEEK = 7;
const DAILY_RESET_OFFSET_SECONDS = 28800; // 08:00 UTC daily reset
const SECONDS_PER_DAY = 86400;
const DECOY_GIFT_CODE_INDEX = 4;

const DAILY_GIFT_SET_NAMES: readonly string[] = ['Mining Gift', 'Choppin Gift'];
const PLUSHIE_RARITY_LABELS: Record<number, string> = {
    0: 'Legendary',
    1: 'Unique',
    2: 'Rare',
    3: 'Common',
};
const PLUSHIE_TIER_LABELS: readonly string[] = ['Default', 'Bronze', 'Silver'];

export function getPlushieTierLabel(level: number): string {
    return PLUSHIE_TIER_LABELS[level] ?? `Tier ${level + 1}`;
}

export interface DailyGiftBox {
    readonly setIndex: number;
    readonly boxTier: number;
    readonly rolls: number;
}

export interface DailyGiftCalendarState {
    readonly currentDay: number;
    readonly rootDay: number;
    readonly todayIndex: number;
    readonly isCurrentWeek: boolean;
    readonly weekClaims: readonly boolean[];
    readonly claimedToday: boolean;
    readonly nextResetAtSeconds: number;
}

export class DailyGiftPlushie {
    highestLevelOwned = -1;
    boardCopies = 0;
    overflowCopies = 0;
    bestMergeProgress = 0;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<DailyGiftPlushieModel>,
    ) {}

    isOwned(level: number = 0): boolean {
        return this.highestLevelOwned >= level;
    }

    get rarityLabel(): string {
        return PLUSHIE_RARITY_LABELS[this.data.rarity] ?? 'Common';
    }

    getImageData(): ImageData {
        return {
            location: `DG_Plushie${this.index}`,
            width: 58,
            height: 56,
        };
    }

    reset(): void {
        this.highestLevelOwned = -1;
        this.boardCopies = 0;
        this.overflowCopies = 0;
        this.bestMergeProgress = 0;
    }
}

export class DailyGiftSet {
    accumulatedBonuses: number[] = [];
    baseBonuses: number[] = [];
    giftsClaimed = 0;
    boardOccupiedSlots = 0;
    overflowPlushieCount = 0;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<DailyGiftSetModel>,
        public readonly plushies: DailyGiftPlushie[],
    ) {
        this.reset();
    }

    get name(): string {
        return DAILY_GIFT_SET_NAMES[this.index] ?? `Gift Set ${this.index + 1}`;
    }

    getGiftImageData(): ImageData {
        return {
            location: `DG_Gift${this.index}`,
            width: 77,
            height: 72,
        };
    }

    getSmallGiftImageData(): ImageData {
        return {
            location: `DG_GiftSmall${this.index}`,
            width: 41,
            height: 32,
        };
    }

    getBonusImageData(bonusIndex: number): ImageData {
        return {
            location: `DG_Bon${BONUSES_PER_SET * this.index + bonusIndex}`,
            width: 47,
            height: 45,
        };
    }

    reset(): void {
        this.accumulatedBonuses = Array.from({ length: BONUSES_PER_SET }, () => 0);
        this.baseBonuses = Array.from({ length: BONUSES_PER_SET }, () => 0);
        this.giftsClaimed = 0;
        this.boardOccupiedSlots = 0;
        this.overflowPlushieCount = 0;
        for (const plushie of this.plushies) {
            plushie.reset();
        }
    }

    recomputeBaseBonuses(plushieMaxLevel: number): void {
        this.baseBonuses = Array.from({ length: BONUSES_PER_SET }, () => 0);
        for (const plushie of this.plushies) {
            for (const tier of plushie.data.tiers) {
                if (tier.level > plushieMaxLevel || !plushie.isOwned(tier.level)) {
                    continue;
                }
                if (tier.isDaily || tier.bonusIndex === undefined || tier.amount === undefined) {
                    continue;
                }
                if (tier.bonusIndex >= 0 && tier.bonusIndex < this.baseBonuses.length) {
                    this.baseBonuses[tier.bonusIndex] += tier.amount;
                }
            }
        }
    }

    hasDoubleDailyBonus(): boolean {
        // Moonmoon (plushie index 4) at Tier 2 doubles daily gains for all Set 0 plushies.
        return this.index === 0 && (this.plushies.find(plushie => plushie.index === 4)?.isOwned(2) ?? false);
    }

    getDailyBonusGain(bonusIndex: number, plushieMaxLevel: number = 2): number {
        let dailyGain = 0;
        for (const plushie of this.plushies) {
            for (const tier of plushie.data.tiers) {
                if (tier.level > plushieMaxLevel || !plushie.isOwned(tier.level)) {
                    continue;
                }
                if (!tier.isDaily || tier.bonusIndex !== bonusIndex || tier.amount === undefined) {
                    continue;
                }
                dailyGain += tier.amount;
            }
        }
        return this.hasDoubleDailyBonus() ? dailyGain * 2 : dailyGain;
    }

    getBonusTotal(bonusIndex: number): number {
        return (this.accumulatedBonuses[bonusIndex] ?? 0) + (this.baseBonuses[bonusIndex] ?? 0);
    }

    getBonusBreakdown(bonusIndex: number, plushieMaxLevel: number = 2): StatBreakdown {
        const bonusMeta: DeepReadonly<DailyGiftSetBonusModel> | undefined = this.data.bonuses[bonusIndex];
        const label = bonusMeta?.label ?? `${this.name} Bonus ${bonusIndex + 1}`;
        const formatType = bonusMeta?.formatType ?? 'base';
        const isMulti = formatType === 'multi';
        const isPercent = formatType === 'pct';
        const unitSuffix = formatType === 'base' ? '' : '%';
        const accumulatedValue = this.accumulatedBonuses[bonusIndex] ?? 0;
        const dailyGain = this.getDailyBonusGain(bonusIndex, plushieMaxLevel);
        const doubleDaily = this.hasDoubleDailyBonus();

        const contributors: BreakdownContributor[] = [];
        for (const plushie of this.plushies) {
            let ownedBaseAmount = 0;
            let potentialBaseAmount = 0;
            for (const tier of plushie.data.tiers) {
                if (tier.level > plushieMaxLevel || tier.isDaily || tier.bonusIndex !== bonusIndex || tier.amount === undefined) {
                    continue;
                }
                potentialBaseAmount += tier.amount;
                if (plushie.isOwned(tier.level)) {
                    ownedBaseAmount += tier.amount;
                }
            }
            if (potentialBaseAmount > 0) {
                const entryLabel = `${plushie.data.name} Plush`;
                const options = {
                    sourceDomain: 'dailyGifts' as const,
                    active: ownedBaseAmount > 0,
                    potentialValue: ownedBaseAmount === 0 ? potentialBaseAmount : undefined,
                };
                contributors.push(
                    isMulti || isPercent
                        ? percentContributor(`daily-gift-plushie-${plushie.index}-bonus-${bonusIndex}`, entryLabel, ownedBaseAmount, options)
                        : flatContributor(`daily-gift-plushie-${plushie.index}-bonus-${bonusIndex}`, entryLabel, ownedBaseAmount, options),
                );
            }
        }

        const dailyNote = dailyGain > 0
            ? `+${commaNotation(dailyGain)}${unitSuffix} per daily claim${doubleDaily ? ' (2x Moonmoon)' : ''}`
            : undefined;
        contributors.push(
            isMulti || isPercent
                ? percentContributor(`daily-gift-set-${this.index}-accumulated-${bonusIndex}`, 'Daily accumulated', accumulatedValue, {
                    sourceDomain: 'dailyGifts',
                    active: accumulatedValue > 0,
                    note: dailyNote,
                })
                : flatContributor(`daily-gift-set-${this.index}-accumulated-${bonusIndex}`, 'Daily accumulated', accumulatedValue, {
                    sourceDomain: 'dailyGifts',
                    active: accumulatedValue > 0,
                    note: dailyNote,
                }),
        );

        if (isMulti) {
            return createStatBreakdown({
                id: `dailyGifts.set${this.index}.bonus${bonusIndex}`,
                name: label,
                format: 'multiplier',
                pools: [
                    {
                        id: 'base',
                        label: 'Base',
                        kind: 'base',
                        contributors: [baseContributor('base', 'Base', 1, { sourceDomain: 'dailyGifts' })],
                    },
                    {
                        id: 'bonuses',
                        label: 'Bonuses',
                        kind: 'addPercent',
                        contributors,
                    },
                ],
            });
        }

        if (isPercent) {
            return createStatBreakdown({
                id: `dailyGifts.set${this.index}.bonus${bonusIndex}`,
                name: label,
                format: 'percent',
                prefix: '+',
                pools: [
                    {
                        id: 'bonuses',
                        label: 'Bonuses',
                        kind: 'addPercent',
                        percentMode: 'raw',
                        contributors,
                    },
                ],
            });
        }

        return createStatBreakdown({
            id: `dailyGifts.set${this.index}.bonus${bonusIndex}`,
            name: label,
            format: 'number',
            prefix: '+',
            pools: [
                {
                    id: 'bonuses',
                    label: 'Bonuses',
                    kind: 'addFlat',
                    contributors,
                },
            ],
        });
    }

    private formatNumber(value: number): string {
        return value >= 1e5 ? notateNumber(value) : commaNotation(value);
    }

    formatBonusValue(bonusIndex: number, rawAmount: number = this.getBonusTotal(bonusIndex)): string {
        const bonusMeta: DeepReadonly<DailyGiftSetBonusModel> | undefined = this.data.bonuses[bonusIndex];
        if (!bonusMeta) {
            return this.formatNumber(rawAmount);
        }
        switch (bonusMeta.formatType) {
            case 'multi': {
                const multiplier = 1 + rawAmount / 100;
                return rawAmount >= 9900 ? `${this.formatNumber(Math.floor(multiplier))}x` : `${multiplier.toFixed(2)}x`;
            }
            case 'pct':
                return `+${this.formatNumber(rawAmount)}%`;
            default:
                return `+${this.formatNumber(rawAmount)}`;
        }
    }

    formatPlushieTierDescription(tier: DeepReadonly<DailyGiftPlushieTierModel>): string {
        if (tier.bonusIndex === undefined || tier.amount === undefined) {
            return tier.template;
        }
        const bonusMeta = this.data.bonuses[tier.bonusIndex];
        const label = bonusMeta?.label ?? '';
        const unit = bonusMeta?.formatType === 'base' ? '' : '%';
        return tier.template
            .replace(/\{/g, `${this.formatNumber(tier.amount)}${unit}`)
            .replace(/\$/g, label);
    }
}

export class DailyGiftCode {
    redeemed = false;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<DailyGiftCodeModel>,
    ) {}

    isDecoy(): boolean {
        return this.index === DECOY_GIFT_CODE_INDEX;
    }
}

export class DailyGifts extends Domain {
    sets: DailyGiftSet[] = [];
    plushies: DailyGiftPlushie[] = [];
    codes: DailyGiftCode[] = [];
    metadata?: DeepReadonly<DailyGiftMetadataModel>;
    claimedDaysTotal = 0;
    savedCalendarRootDay = 0;
    savedCalendarClaims: boolean[] = Array.from({ length: CALENDAR_DAYS_PER_WEEK }, () => false);
    savedGlobalTime = 0;
    unopenedGifts: DailyGiftBox[] = [];
    unclaimedEquipmentIds: string[] = [];
    unclaimedEquipment: Item[] = [];
    private itemsByInternalName: Map<string, Item> = new Map();

    getRawKeys(): RawData[] {
        return [
            { key: 'DailyGift', perPlayer: false, default: [] },
            { key: 'DailyGiftPlush', perPlayer: false, default: [] },
            { key: 'TimeAway', perPlayer: false, default: {} },
        ];
    }

    init(allItems: Item[], _charCount: number, repositories?: StaticRepositories): DailyGifts {
        this.itemsByInternalName = new Map(allItems.map(item => [item.internalName, item]));
        const rawSets = repositories?.get('DailyGiftSet') ?? [];
        const rawPlushies = repositories?.get('DailyGiftPlushie') ?? [];
        const rawCodes = repositories?.get('DailyGiftCode') ?? [];
        this.metadata = repositories?.get('DailyGiftMetadata')?.[0]?.data;

        this.plushies = rawPlushies.map(entry => new DailyGiftPlushie(entry.index, entry.data));
        this.sets = rawSets.map(entry => {
            const setPlushies = this.plushies.filter(plushie => plushie.data.setIndex === entry.data.index);
            return new DailyGiftSet(entry.data.index, entry.data, setPlushies);
        });
        this.codes = rawCodes.map(entry => new DailyGiftCode(entry.index, entry.data));

        return this;
    }

    parse(data: Map<string, unknown>): void {
        const dailyGifts = data.get(this.getDataKey()) as DailyGifts;
        const savedDailyGift = (data.get('DailyGift') ?? []) as unknown[][];
        const savedPlushies = (data.get('DailyGiftPlush') ?? []) as unknown[][];
        const timeAway = (data.get('TimeAway') ?? data.get('timeAway')) as { GlobalTime?: number } | undefined;

        for (const set of dailyGifts.sets) {
            set.reset();
        }
        for (const code of dailyGifts.codes) {
            code.redeemed = false;
        }
        dailyGifts.claimedDaysTotal = 0;
        dailyGifts.savedCalendarRootDay = 0;
        dailyGifts.savedCalendarClaims = Array.from({ length: CALENDAR_DAYS_PER_WEEK }, () => false);
        dailyGifts.savedGlobalTime = Number.isFinite(Number(timeAway?.GlobalTime)) ? Number(timeAway?.GlobalTime) : 0;
        dailyGifts.unopenedGifts = [];
        dailyGifts.unclaimedEquipmentIds = [];
        dailyGifts.unclaimedEquipment = [];

        // Parse plushie board slots (first 28 stride-3 entries) and overflow queue per set.
        savedPlushies.forEach((row, setIndex) => {
            if (!Array.isArray(row)) {
                return;
            }
            const set = dailyGifts.sets[setIndex];
            const totalSlots = Math.floor(row.length / PLUSHIE_SLOT_STRIDE);
            const boardSlots = Math.min(MAX_PLUSHIE_SLOTS_PER_SET, totalSlots);

            for (let slot = 0; slot < totalSlots; slot++) {
                const plushieId = Math.trunc(Number(row[PLUSHIE_SLOT_STRIDE * slot] ?? -1));
                const level = Number(row[PLUSHIE_SLOT_STRIDE * slot + 1] ?? -1);
                const mergeProgress = Number(row[PLUSHIE_SLOT_STRIDE * slot + 2] ?? 0);
                const isBoardSlot = slot < boardSlots;

                if (plushieId >= 0 && plushieId < dailyGifts.plushies.length) {
                    const plushie = dailyGifts.plushies[plushieId];
                    if (isBoardSlot) {
                        plushie.boardCopies += 1;
                        if (set) {
                            set.boardOccupiedSlots += 1;
                        }
                        if (level > plushie.highestLevelOwned) {
                            plushie.highestLevelOwned = level;
                            plushie.bestMergeProgress = Math.max(0, mergeProgress);
                        } else if (level === plushie.highestLevelOwned) {
                            plushie.bestMergeProgress = Math.max(plushie.bestMergeProgress, mergeProgress);
                        }
                    } else {
                        plushie.overflowCopies += 1;
                        if (set) {
                            set.overflowPlushieCount += 1;
                        }
                    }
                }
            }
        });

        const accumulatedRow = Array.isArray(savedDailyGift[0]) ? savedDailyGift[0] : [];
        const calendarMetaRow = Array.isArray(savedDailyGift[1]) ? savedDailyGift[1] : [];
        const calendarClaimsRow = Array.isArray(savedDailyGift[2]) ? savedDailyGift[2] : [];
        const giftboxQueueRow = Array.isArray(savedDailyGift[3]) ? savedDailyGift[3] : [];
        const equipmentQueueRow = Array.isArray(savedDailyGift[4]) ? savedDailyGift[4] : [];
        const setGiftCounts = Array.isArray(savedDailyGift[5]) ? savedDailyGift[5] : [];
        const redeemedFlags = Array.isArray(savedDailyGift[6]) ? savedDailyGift[6] : [];
        const plushieMaxLevel = dailyGifts.metadata?.plushieMaxLevel ?? 2;
        const rewardQuantities = dailyGifts.metadata?.rewardQuantities ?? [1, 5, 20];

        dailyGifts.claimedDaysTotal = Math.max(0, Math.floor(Number(calendarMetaRow[3] ?? 0)));
        dailyGifts.savedCalendarRootDay = Math.floor(Number(calendarMetaRow[4] ?? 0));
        dailyGifts.savedCalendarClaims = Array.from(
            { length: CALENDAR_DAYS_PER_WEEK },
            (_, dayIndex) => Number(calendarClaimsRow[dayIndex] ?? 0) === 1,
        );

        const unopenedBoxCount = Math.floor(giftboxQueueRow.length / 2);
        for (let index = 0; index < unopenedBoxCount; index++) {
            const setIndex = Math.trunc(Number(giftboxQueueRow[2 * index] ?? 0));
            const boxTier = Math.trunc(Number(giftboxQueueRow[2 * index + 1] ?? 0));
            dailyGifts.unopenedGifts.push({
                setIndex,
                boxTier,
                rolls: rewardQuantities[boxTier] ?? 1,
            });
        }

        for (const rawItemId of equipmentQueueRow) {
            const itemId = String(rawItemId ?? '').trim();
            if (!itemId) {
                continue;
            }
            dailyGifts.unclaimedEquipmentIds.push(itemId);
            const item = dailyGifts.itemsByInternalName.get(itemId);
            if (item) {
                dailyGifts.unclaimedEquipment.push(item);
            }
        }

        for (const set of dailyGifts.sets) {
            set.giftsClaimed = Number(setGiftCounts[set.index] ?? 0);
            for (let bonusIndex = 0; bonusIndex < BONUSES_PER_SET; bonusIndex++) {
                set.accumulatedBonuses[bonusIndex] = Number(accumulatedRow[BONUSES_PER_SET * set.index + bonusIndex] ?? 0);
            }
            set.recomputeBaseBonuses(plushieMaxLevel);
        }

        for (const code of dailyGifts.codes) {
            code.redeemed = Number(redeemedFlags[code.index] ?? 0) === 1;
        }
    }

    getAvailableSets(): DailyGiftSet[] {
        const availableCount = this.metadata?.setsAvailable ?? 1;
        return this.sets.slice(0, availableCount);
    }

    getRedeemableCodes(): DailyGiftCode[] {
        return this.codes.filter(code => !code.isDecoy());
    }

    getMergeRequirement(level: number): number {
        if (level < 0) {
            return 0;
        }
        return this.metadata?.plushieLevelRequirements[level] ?? 0;
    }

    getDaysUntilDoubleGift(): number {
        const remainder = this.claimedDaysTotal % 3;
        return 3 - remainder;
    }

    getCalendarState(unixSeconds: number = this.savedGlobalTime): DailyGiftCalendarState {
        const safeSeconds = Number.isFinite(unixSeconds) && unixSeconds > 0 ? unixSeconds : this.savedGlobalTime;
        const currentDay = Math.floor((safeSeconds - DAILY_RESET_OFFSET_SECONDS) / SECONDS_PER_DAY);
        const rootDay = 7 * Math.floor((currentDay + 4) / 7) - 4;
        const todayIndex = Math.max(0, Math.min(CALENDAR_DAYS_PER_WEEK - 1, currentDay - rootDay));
        const isCurrentWeek = this.savedCalendarRootDay === rootDay;
        const weekClaims = isCurrentWeek
            ? [...this.savedCalendarClaims]
            : Array.from({ length: CALENDAR_DAYS_PER_WEEK }, () => false);
        const claimedToday = weekClaims[todayIndex] === true;
        const nextResetAtSeconds = (currentDay + 1) * SECONDS_PER_DAY + DAILY_RESET_OFFSET_SECONDS;

        return {
            currentDay,
            rootDay,
            todayIndex,
            isCurrentWeek,
            weekClaims,
            claimedToday,
            nextResetAtSeconds,
        };
    }

    getBonusTotal(setIndex: number, bonusIndex: number): number {
        return this.sets[setIndex]?.getBonusTotal(bonusIndex) ?? 0;
    }

    isPlushieOwned(plushieIndex: number, level: number = 0): boolean {
        return this.plushies[plushieIndex]?.isOwned(level) ?? false;
    }
}
