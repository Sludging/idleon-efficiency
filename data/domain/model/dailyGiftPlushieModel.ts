import { DailyGiftPlushieTierModel } from './dailyGiftPlushieTierModel';

export interface DailyGiftPlushieModel {
    index: number,
    setIndex: number,
    name: string,
    rarity: number,
    tiers: DailyGiftPlushieTierModel[]
}
