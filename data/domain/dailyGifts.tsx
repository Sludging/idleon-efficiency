import { Domain, type RawData } from './base/domain';
import type { Item } from './items';
import type { DailyGiftCodeModel } from './model/dailyGiftCodeModel';
import type { DailyGiftMetadataModel } from './model/dailyGiftMetadataModel';
import type { DailyGiftPlushieModel } from './model/dailyGiftPlushieModel';
import type { DailyGiftSetModel } from './model/dailyGiftSetModel';
import type { DeepReadonly, StaticRepositories } from './repositories';

const MAX_PLUSHIE_SLOTS_PER_SET = 28;
const PLUSHIE_SLOT_STRIDE = 3;
const BONUSES_PER_SET = 4;

export class DailyGiftPlushie {
    highestLevelOwned = -1;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<DailyGiftPlushieModel>,
    ) {}

    isOwned(level: number = 0): boolean {
        return this.highestLevelOwned >= level;
    }

    reset(): void {
        this.highestLevelOwned = -1;
    }
}

export class DailyGiftSet {
    accumulatedBonuses: number[] = [];
    baseBonuses: number[] = [];
    giftsClaimed = 0;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<DailyGiftSetModel>,
        public readonly plushies: DailyGiftPlushie[],
    ) {
        this.reset();
    }

    reset(): void {
        this.accumulatedBonuses = Array.from({ length: BONUSES_PER_SET }, () => 0);
        this.baseBonuses = Array.from({ length: BONUSES_PER_SET }, () => 0);
        this.giftsClaimed = 0;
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

    getBonusTotal(bonusIndex: number): number {
        return (this.accumulatedBonuses[bonusIndex] ?? 0) + (this.baseBonuses[bonusIndex] ?? 0);
    }
}

export class DailyGiftCode {
    redeemed = false;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<DailyGiftCodeModel>,
    ) {}
}

export class DailyGifts extends Domain {
    sets: DailyGiftSet[] = [];
    plushies: DailyGiftPlushie[] = [];
    codes: DailyGiftCode[] = [];
    metadata?: DeepReadonly<DailyGiftMetadataModel>;

    getRawKeys(): RawData[] {
        return [
            { key: 'DailyGift', perPlayer: false, default: [] },
            { key: 'DailyGiftPlush', perPlayer: false, default: [] },
        ];
    }

    init(_allItems: Item[], _charCount: number, repositories?: StaticRepositories): DailyGifts {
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

        for (const set of dailyGifts.sets) {
            set.reset();
        }
        for (const code of dailyGifts.codes) {
            code.redeemed = false;
        }

        // Track highest owned tier per plushie ID across all DailyGiftPlush rows.
        for (const row of savedPlushies) {
            if (!Array.isArray(row)) {
                continue;
            }
            const slotCount = Math.min(MAX_PLUSHIE_SLOTS_PER_SET, Math.floor(row.length / PLUSHIE_SLOT_STRIDE));
            for (let slot = 0; slot < slotCount; slot++) {
                const plushieId = Math.trunc(Number(row[PLUSHIE_SLOT_STRIDE * slot] ?? -1));
                const level = Number(row[PLUSHIE_SLOT_STRIDE * slot + 1] ?? -1);
                if (plushieId >= 0 && plushieId < dailyGifts.plushies.length) {
                    const plushie = dailyGifts.plushies[plushieId];
                    if (level > plushie.highestLevelOwned) {
                        plushie.highestLevelOwned = level;
                    }
                }
            }
        }

        const accumulatedRow = Array.isArray(savedDailyGift[0]) ? savedDailyGift[0] : [];
        const setGiftCounts = Array.isArray(savedDailyGift[5]) ? savedDailyGift[5] : [];
        const redeemedFlags = Array.isArray(savedDailyGift[6]) ? savedDailyGift[6] : [];
        const plushieMaxLevel = dailyGifts.metadata?.plushieMaxLevel ?? 2;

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

    getBonusTotal(setIndex: number, bonusIndex: number): number {
        return this.sets[setIndex]?.getBonusTotal(bonusIndex) ?? 0;
    }

    isPlushieOwned(plushieIndex: number, level: number = 0): boolean {
        return this.plushies[plushieIndex]?.isOwned(level) ?? false;
    }
}
