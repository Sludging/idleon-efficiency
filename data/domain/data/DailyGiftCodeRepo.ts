import { DailyGiftCodeModel } from '../model/dailyGiftCodeModel';

export class DailyGiftCodeBase { constructor(public index: number, public data: DailyGiftCodeModel) { } }



export const initDailyGiftCodeRepo = () => {
    return [    
        new DailyGiftCodeBase(0, <DailyGiftCodeModel>{
                "index": 0,
                "code": "DOGGIEFTW",
                "description": "10 Event PTS & 5 Arcade Cosmic Balls & 2 Arcade Omega Balls"
            }),
        new DailyGiftCodeBase(1, <DailyGiftCodeModel>{"index": 1, "code": "DIGDUGWOW", "description": "5 Mining Gifts"}),
        new DailyGiftCodeBase(2, <DailyGiftCodeModel>{"index": 2, "code": "IREADGOOD", "description": "5 Mining Gifts"}),
        new DailyGiftCodeBase(3, <DailyGiftCodeModel>{
                "index": 3,
                "code": "GRIFFYBIT",
                "description": "5 Mining Gifts & 300 Gems & 10 Event PTS"
            }),
        new DailyGiftCodeBase(4, <DailyGiftCodeModel>{
                "index": 4,
                "code": "QPZRYUIOG",
                "description": "Hey code digger lets keep these codes between us aight homie"
            }),
        new DailyGiftCodeBase(5, <DailyGiftCodeModel>{"index": 5, "code": "MERRYXMAS", "description": "10 Event Plays"})    
]
}
