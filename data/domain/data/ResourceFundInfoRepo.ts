import { ResourceFundInfoModel } from '../model/resourceFundInfoModel';
import { ResourceFundTabInfoModel } from '../model/resourceFundTabInfoModel';

export class ResourceFundInfoBase { constructor(public index: number, public data: ResourceFundInfoModel) { } }



export const initResourceFundInfoRepo = () => {
    return [    
        new ResourceFundInfoBase(0, <ResourceFundInfoModel>{
                "tabs": [
                    <ResourceFundTabInfoModel>{
                        "tabIndex": 0,
                        "bonusDescriptions": [
                            "+{ Base Mining Efficiency",
                            "+{% Mining Efficiency",
                            "+}x Mining Efficiency",
                            "+{ Carry Capacity for Ores",
                            "+{% Forge Speed",
                            "+{ Forge Capacity",
                            "+{% Mining EXP Gain",
                            "+{% Mining AFK Gains Rate"
                        ]
                    },
                    <ResourceFundTabInfoModel>{
                        "tabIndex": 1,
                        "bonusDescriptions": [
                            "+{ Base Choppin Efficiency",
                            "+{% Choppin Efficiency",
                            "+}x Choppin Efficiency",
                            "+{ Carry Capacity for Logs",
                            "+{% Filler",
                            "+{ Filler",
                            "+{% Choppin EXP Gain",
                            "+{% Choppin AFK Gains Rate"
                        ]
                    },
                    <ResourceFundTabInfoModel>{
                        "tabIndex": 2,
                        "bonusDescriptions": [
                            "+{ Base Fishing Efficiency",
                            "+{% Fishing Efficiency",
                            "}x Fishing Efficiency",
                            "+{ Carry Capacity for Fish",
                            "+{% Filler",
                            "+{ Filler",
                            "+{% Fishing EXP Gain",
                            "+{% Fishing AFK Gains Rate"
                        ]
                    },
                    <ResourceFundTabInfoModel>{
                        "tabIndex": 3,
                        "bonusDescriptions": [
                            "+{ Base Catching Efficiency",
                            "+{% Catching Efficiency",
                            "}x Catching Efficiency",
                            "+{ Carry Capacity for Bugs",
                            "+{% Filler",
                            "+{ Filler",
                            "+{% Catching EXP Gain",
                            "+{% Catching AFK Gains Rate"
                        ]
                    },
                    <ResourceFundTabInfoModel>{
                        "tabIndex": 4,
                        "bonusDescriptions": [
                            "+{ Base Damage",
                            "+{% Total Damage",
                            "+{% Coins from Mobs",
                            "+{% Class EXP Gain",
                            "+{% Drop Rate",
                            "+{ Carry Cap for Mats",
                            "+{% Filler",
                            "+{% Filler"
                        ]
                    }
                ],
                "costTiers": [
                    10,
                    100,
                    250,
                    1000,
                    5000,
                    20000,
                    100000,
                    1000000,
                    25000000,
                    1000000000
                ]
            })    
]
}
