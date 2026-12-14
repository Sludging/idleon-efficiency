import { DailyGiftSetBonusModel } from './dailyGiftSetBonusModel';

export interface DailyGiftSetModel {
    index: number,
    rewards: string[],
    bonuses: DailyGiftSetBonusModel[]
}
