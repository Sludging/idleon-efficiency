import { DailyGiftSetBonusModel } from '../model/dailyGiftSetBonusModel';
import { DailyGiftSetModel } from '../model/dailyGiftSetModel';

export class DailyGiftSetBase { constructor(public index: number, public data: DailyGiftSetModel) { } }



export const initDailyGiftSetRepo = () => {
    return [    
        new DailyGiftSetBase(0, <DailyGiftSetModel>{
                "index": 0,
                "rewards": [
                    "Plushie4",
                    "EquipmentNametag45",
                    "EquipmentCape24",
                    "EquipmentHats152",
                    "Plushie3",
                    "Plushie2",
                    "Plushie1",
                    "Plushie0",
                    "Misc"
                ],
                "bonuses": [
                    <DailyGiftSetBonusModel>{
                        "index": 0,
                        "label": "Mining Efficiency",
                        "formatType": "pct",
                        "colourThresholdBase": 1000
                    },
                    <DailyGiftSetBonusModel>{
                        "index": 1,
                        "label": "Mining EXP Gain",
                        "formatType": "multi",
                        "colourThresholdBase": 500
                    },
                    <DailyGiftSetBonusModel>{
                        "index": 2,
                        "label": "Ore Carry Cap",
                        "formatType": "base",
                        "colourThresholdBase": 100
                    },
                    <DailyGiftSetBonusModel>{
                        "index": 3,
                        "label": "Mining AFK Rate",
                        "formatType": "pct",
                        "colourThresholdBase": 25
                    }
                ]
            }),
        new DailyGiftSetBase(1, <DailyGiftSetModel>{
                "index": 1,
                "rewards": [
                    "Plushie4",
                    "EquipmentNametag16",
                    "EquipmentCape14",
                    "EquipmentHats147",
                    "Plushie3",
                    "Plushie2",
                    "Plushie1",
                    "Plushie0",
                    "Misc"
                ],
                "bonuses": [
                    <DailyGiftSetBonusModel>{
                        "index": 0,
                        "label": "Choppin Efficiency",
                        "formatType": "pct",
                        "colourThresholdBase": 1000
                    },
                    <DailyGiftSetBonusModel>{
                        "index": 1,
                        "label": "Choppin EXP Gain",
                        "formatType": "multi",
                        "colourThresholdBase": 500
                    },
                    <DailyGiftSetBonusModel>{
                        "index": 2,
                        "label": "Log Carry Capacity",
                        "formatType": "base",
                        "colourThresholdBase": 100
                    },
                    <DailyGiftSetBonusModel>{
                        "index": 3,
                        "label": "AFK Gains Rate",
                        "formatType": "pct",
                        "colourThresholdBase": 10
                    }
                ]
            })    
]
}
