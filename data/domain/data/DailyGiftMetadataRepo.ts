import { DailyGiftMetadataModel } from '../model/dailyGiftMetadataModel';

export class DailyGiftMetadataBase { constructor(public index: number, public data: DailyGiftMetadataModel) { } }



export const initDailyGiftMetadataRepo = () => {
    return [    
        new DailyGiftMetadataBase(0, <DailyGiftMetadataModel>{
                "setsAvailable": 1,
                "plushieMaxLevel": 2,
                "plushieLevelRequirements": [
                    1,
                    2,
                    3,
                    4,
                    2,
                    3
                ],
                "rewardQuantities": [1, 5, 20],
                "baseRewardOdds": [
                    0.03,
                    0.02,
                    0.01,
                    0.01,
                    0.07,
                    0.09,
                    0.09,
                    0.13,
                    0.55
                ],
                "tabTypes": [
                    0,
                    1,
                    2,
                    3,
                    4,
                    5,
                    6,
                    7,
                    8,
                    9,
                    10,
                    11
                ]
            })    
]
}
