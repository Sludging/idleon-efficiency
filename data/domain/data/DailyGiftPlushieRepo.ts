import { DailyGiftPlushieModel } from '../model/dailyGiftPlushieModel';
import { DailyGiftPlushieTierModel } from '../model/dailyGiftPlushieTierModel';

export class DailyGiftPlushieBase { constructor(public index: number, public data: DailyGiftPlushieModel) { } }



export const initDailyGiftPlushieRepo = () => {
    return [    
        new DailyGiftPlushieBase(0, <DailyGiftPlushieModel>{
                "index": 0,
                "setIndex": 0,
                "name": "Mushie",
                "rarity": 3,
                "tiers": [
                    <DailyGiftPlushieTierModel>{"level": 0, "template": "+{ $", "bonusIndex": 0, "amount": 200, "isDaily": false},
                    <DailyGiftPlushieTierModel>{"level": 1, "template": "+{ $", "bonusIndex": 0, "amount": 500, "isDaily": false},
                    <DailyGiftPlushieTierModel>{
                        "level": 2,
                        "template": "+{ $ (Daily)",
                        "bonusIndex": 0,
                        "amount": 100,
                        "isDaily": true
                    }
                ]
            }),
        new DailyGiftPlushieBase(1, <DailyGiftPlushieModel>{
                "index": 1,
                "setIndex": 0,
                "name": "Shroom",
                "rarity": 2,
                "tiers": [
                    <DailyGiftPlushieTierModel>{"level": 0, "template": "+{ $", "bonusIndex": 1, "amount": 100, "isDaily": false},
                    <DailyGiftPlushieTierModel>{
                        "level": 1,
                        "template": "+{ $ (Daily)",
                        "bonusIndex": 1,
                        "amount": 25,
                        "isDaily": true
                    },
                    <DailyGiftPlushieTierModel>{"level": 2, "template": "+{ $", "bonusIndex": 1, "amount": 500, "isDaily": false}
                ]
            }),
        new DailyGiftPlushieBase(2, <DailyGiftPlushieModel>{
                "index": 2,
                "setIndex": 0,
                "name": "Coco",
                "rarity": 2,
                "tiers": [
                    <DailyGiftPlushieTierModel>{"level": 0, "template": "+{ $", "bonusIndex": 2, "amount": 100, "isDaily": false},
                    <DailyGiftPlushieTierModel>{
                        "level": 1,
                        "template": "+{ $",
                        "bonusIndex": 2,
                        "amount": 1000,
                        "isDaily": false
                    },
                    <DailyGiftPlushieTierModel>{
                        "level": 2,
                        "template": "+{ $",
                        "bonusIndex": 2,
                        "amount": 3000,
                        "isDaily": false
                    }
                ]
            }),
        new DailyGiftPlushieBase(3, <DailyGiftPlushieModel>{
                "index": 3,
                "setIndex": 0,
                "name": "Mashed",
                "rarity": 1,
                "tiers": [
                    <DailyGiftPlushieTierModel>{"level": 0, "template": "+{ $", "bonusIndex": 3, "amount": 25, "isDaily": false},
                    <DailyGiftPlushieTierModel>{"level": 1, "template": "+{ $", "bonusIndex": 3, "amount": 100, "isDaily": false},
                    <DailyGiftPlushieTierModel>{
                        "level": 2,
                        "template": "+{ $ (Daily)",
                        "bonusIndex": 3,
                        "amount": 10,
                        "isDaily": true
                    }
                ]
            }),
        new DailyGiftPlushieBase(4, <DailyGiftPlushieModel>{
                "index": 4,
                "setIndex": 0,
                "name": "Moonmoon",
                "rarity": 0,
                "tiers": [
                    <DailyGiftPlushieTierModel>{"level": 0, "template": "+{ $", "bonusIndex": 1, "amount": 300, "isDaily": false},
                    <DailyGiftPlushieTierModel>{
                        "level": 1,
                        "template": "+{ $",
                        "bonusIndex": 0,
                        "amount": 5000,
                        "isDaily": false
                    },
                    <DailyGiftPlushieTierModel>{
                        "level": 2,
                        "template": "All Mining Plushies give 2x Daily Bonus",
                        "bonusIndex": undefined,
                        "amount": undefined,
                        "isDaily": false
                    }
                ]
            })    
]
}
