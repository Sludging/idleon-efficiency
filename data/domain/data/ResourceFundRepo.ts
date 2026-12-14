import { ResourceFundEntryModel } from '../model/resourceFundEntryModel';
import { ResourceFundTabModel } from '../model/resourceFundTabModel';

export class ResourceFundTabBase { constructor(public index: number, public data: ResourceFundTabModel) { } }



export const initResourceFundRepo = () => {
    return [    
        new ResourceFundTabBase(0, <ResourceFundTabModel>{
                "tabIndex": 0,
                "entries": [
                    <ResourceFundEntryModel>{
                        "index": 0,
                        "tabIndex": 0,
                        "name": "Starting Copper Investment",
                        "item": "Copper",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 1,
                        "tabIndex": 0,
                        "name": "Small Stash of Copper",
                        "item": "Copper",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 15
                    },
                    <ResourceFundEntryModel>{
                        "index": 2,
                        "tabIndex": 0,
                        "name": "Two Fiddy Copper",
                        "item": "Copper",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 0,
                        "bonusValue": 20
                    },
                    <ResourceFundEntryModel>{
                        "index": 3,
                        "tabIndex": 0,
                        "name": "Starting Iron Investment",
                        "item": "Iron",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 1,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 4,
                        "tabIndex": 0,
                        "name": "Grand Copper Deposit",
                        "item": "Copper",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 5,
                        "tabIndex": 0,
                        "name": "Small Stash of Iron",
                        "item": "Iron",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 6,
                        "tabIndex": 0,
                        "name": "Starting Gold Investment",
                        "item": "Gold",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 1,
                        "bonusValue": 15
                    },
                    <ResourceFundEntryModel>{
                        "index": 7,
                        "tabIndex": 0,
                        "name": "Equitable Copper Stake",
                        "item": "Copper",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 60
                    },
                    <ResourceFundEntryModel>{
                        "index": 8,
                        "tabIndex": 0,
                        "name": "Two Fiddy Iron",
                        "item": "Iron",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 2,
                        "bonusValue": 5
                    },
                    <ResourceFundEntryModel>{
                        "index": 9,
                        "tabIndex": 0,
                        "name": "Big Copper Business",
                        "item": "Copper",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 75
                    },
                    <ResourceFundEntryModel>{
                        "index": 10,
                        "tabIndex": 0,
                        "name": "Small Stash of Gold",
                        "item": "Gold",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 100
                    },
                    <ResourceFundEntryModel>{
                        "index": 11,
                        "tabIndex": 0,
                        "name": "Grand Iron Deposit",
                        "item": "Iron",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 6,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 12,
                        "tabIndex": 0,
                        "name": "Starting Plat Investment",
                        "item": "Plat",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 125
                    },
                    <ResourceFundEntryModel>{
                        "index": 13,
                        "tabIndex": 0,
                        "name": "Two Fiddy Gold",
                        "item": "Gold",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 14,
                        "tabIndex": 0,
                        "name": "True Copper Capitalism",
                        "item": "Copper",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 3,
                        "bonusValue": 20
                    },
                    <ResourceFundEntryModel>{
                        "index": 15,
                        "tabIndex": 0,
                        "name": "Equitable Iron Stake",
                        "item": "Iron",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 1,
                        "bonusValue": 35
                    },
                    <ResourceFundEntryModel>{
                        "index": 16,
                        "tabIndex": 0,
                        "name": "Mega Copper Magnate",
                        "item": "Copper",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 150
                    },
                    <ResourceFundEntryModel>{
                        "index": 17,
                        "tabIndex": 0,
                        "name": "Big Iron Business",
                        "item": "Iron",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 18,
                        "tabIndex": 0,
                        "name": "Ultimate Copper Empire",
                        "item": "Copper",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 3,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 19,
                        "tabIndex": 0,
                        "name": "Grand Gold Deposit",
                        "item": "Gold",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 250
                    },
                    <ResourceFundEntryModel>{
                        "index": 20,
                        "tabIndex": 0,
                        "name": "Small Stash of Plat",
                        "item": "Plat",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 6,
                        "bonusValue": 20
                    },
                    <ResourceFundEntryModel>{
                        "index": 21,
                        "tabIndex": 0,
                        "name": "Equitable Gold Stake",
                        "item": "Gold",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 1,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 22,
                        "tabIndex": 0,
                        "name": "True Iron Capitalism",
                        "item": "Iron",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 520
                    },
                    <ResourceFundEntryModel>{
                        "index": 23,
                        "tabIndex": 0,
                        "name": "Two Fiddy Plat",
                        "item": "Plat",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 4,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 24,
                        "tabIndex": 0,
                        "name": "Mega Iron Magnate",
                        "item": "Iron",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 700
                    },
                    <ResourceFundEntryModel>{
                        "index": 25,
                        "tabIndex": 0,
                        "name": "Starting Dementia Investment",
                        "item": "Dementia",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 1,
                        "bonusValue": 55
                    },
                    <ResourceFundEntryModel>{
                        "index": 26,
                        "tabIndex": 0,
                        "name": "Ultimate Iron Empire",
                        "item": "Iron",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 920
                    },
                    <ResourceFundEntryModel>{
                        "index": 27,
                        "tabIndex": 0,
                        "name": "Big Gold Business",
                        "item": "Gold",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 15
                    },
                    <ResourceFundEntryModel>{
                        "index": 28,
                        "tabIndex": 0,
                        "name": "Grand Plat Deposit",
                        "item": "Plat",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 6,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 29,
                        "tabIndex": 0,
                        "name": "Unstoppable Copper Billionaire",
                        "item": "Copper",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 0,
                        "bonusValue": 380
                    },
                    <ResourceFundEntryModel>{
                        "index": 30,
                        "tabIndex": 0,
                        "name": "True Gold Capitalism",
                        "item": "Gold",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 5,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 31,
                        "tabIndex": 0,
                        "name": "Small Stash of Dementia",
                        "item": "Dementia",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 1200
                    },
                    <ResourceFundEntryModel>{
                        "index": 32,
                        "tabIndex": 0,
                        "name": "Equitable Plat Stake",
                        "item": "Plat",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 6,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 33,
                        "tabIndex": 0,
                        "name": "Two Fiddy Dementia",
                        "item": "Dementia",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 60
                    },
                    <ResourceFundEntryModel>{
                        "index": 34,
                        "tabIndex": 0,
                        "name": "Big Plat Business",
                        "item": "Plat",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 35,
                        "tabIndex": 0,
                        "name": "Mega Gold Magnate",
                        "item": "Gold",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 6,
                        "bonusValue": 55
                    },
                    <ResourceFundEntryModel>{
                        "index": 36,
                        "tabIndex": 0,
                        "name": "Starting Void Investment",
                        "item": "Void",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 7,
                        "bonusValue": 2
                    },
                    <ResourceFundEntryModel>{
                        "index": 37,
                        "tabIndex": 0,
                        "name": "Unstoppable Iron Billionaire",
                        "item": "Iron",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 0,
                        "bonusValue": 1600
                    },
                    <ResourceFundEntryModel>{
                        "index": 38,
                        "tabIndex": 0,
                        "name": "Ultimate Gold Empire",
                        "item": "Gold",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 2,
                        "bonusValue": 20
                    },
                    <ResourceFundEntryModel>{
                        "index": 39,
                        "tabIndex": 0,
                        "name": "True Plat Capitalism",
                        "item": "Plat",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 2000
                    },
                    <ResourceFundEntryModel>{
                        "index": 40,
                        "tabIndex": 0,
                        "name": "Grand Dementia Deposit",
                        "item": "Dementia",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 4,
                        "bonusValue": 35
                    },
                    <ResourceFundEntryModel>{
                        "index": 41,
                        "tabIndex": 0,
                        "name": "Equitable Dementia Stake",
                        "item": "Dementia",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 3,
                        "bonusValue": 70
                    },
                    <ResourceFundEntryModel>{
                        "index": 42,
                        "tabIndex": 0,
                        "name": "Mega Plat Magnate",
                        "item": "Plat",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 1,
                        "bonusValue": 70
                    },
                    <ResourceFundEntryModel>{
                        "index": 43,
                        "tabIndex": 0,
                        "name": "Small Stash of Void",
                        "item": "Void",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 3300
                    },
                    <ResourceFundEntryModel>{
                        "index": 44,
                        "tabIndex": 0,
                        "name": "Starting Lustre Investment",
                        "item": "Lustre",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 1,
                        "bonusValue": 75
                    },
                    <ResourceFundEntryModel>{
                        "index": 45,
                        "tabIndex": 0,
                        "name": "Two Fiddy Void",
                        "item": "Void",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 0,
                        "bonusValue": 4200
                    },
                    <ResourceFundEntryModel>{
                        "index": 46,
                        "tabIndex": 0,
                        "name": "Big Dementia Business",
                        "item": "Dementia",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 85
                    },
                    <ResourceFundEntryModel>{
                        "index": 47,
                        "tabIndex": 0,
                        "name": "Unstoppable Gold Billionaire",
                        "item": "Gold",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 0,
                        "bonusValue": 2600
                    },
                    <ResourceFundEntryModel>{
                        "index": 48,
                        "tabIndex": 0,
                        "name": "Small Stash of Lustre",
                        "item": "Lustre",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 5,
                        "bonusValue": 70
                    },
                    <ResourceFundEntryModel>{
                        "index": 49,
                        "tabIndex": 0,
                        "name": "Ultimate Plat Empire",
                        "item": "Plat",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 5300
                    },
                    <ResourceFundEntryModel>{
                        "index": 50,
                        "tabIndex": 0,
                        "name": "Grand Void Deposit",
                        "item": "Void",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 6,
                        "bonusValue": 70
                    },
                    <ResourceFundEntryModel>{
                        "index": 51,
                        "tabIndex": 0,
                        "name": "True Dementia Capitalism",
                        "item": "Dementia",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 95
                    },
                    <ResourceFundEntryModel>{
                        "index": 52,
                        "tabIndex": 0,
                        "name": "Starting Starfire Investment",
                        "item": "Starfire",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 2,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 53,
                        "tabIndex": 0,
                        "name": "Two Fiddy Lustre",
                        "item": "Lustre",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 3,
                        "bonusValue": 90
                    },
                    <ResourceFundEntryModel>{
                        "index": 54,
                        "tabIndex": 0,
                        "name": "Equitable Void Stake",
                        "item": "Void",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 8400
                    },
                    <ResourceFundEntryModel>{
                        "index": 55,
                        "tabIndex": 0,
                        "name": "Mega Dementia Magnate",
                        "item": "Dementia",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 1,
                        "bonusValue": 105
                    },
                    <ResourceFundEntryModel>{
                        "index": 56,
                        "tabIndex": 0,
                        "name": "Unstoppable Plat Billionaire",
                        "item": "Plat",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 0,
                        "bonusValue": 6700
                    },
                    <ResourceFundEntryModel>{
                        "index": 57,
                        "tabIndex": 0,
                        "name": "Big Void Business",
                        "item": "Void",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 7,
                        "bonusValue": 3
                    },
                    <ResourceFundEntryModel>{
                        "index": 58,
                        "tabIndex": 0,
                        "name": "Ultimate Dementia Empire",
                        "item": "Dementia",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 11000
                    },
                    <ResourceFundEntryModel>{
                        "index": 59,
                        "tabIndex": 0,
                        "name": "Grand Lustre Deposit",
                        "item": "Lustre",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 6,
                        "bonusValue": 90
                    },
                    <ResourceFundEntryModel>{
                        "index": 60,
                        "tabIndex": 0,
                        "name": "True Void Capitalism",
                        "item": "Void",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 13000
                    },
                    <ResourceFundEntryModel>{
                        "index": 61,
                        "tabIndex": 0,
                        "name": "Small Stash of Starfire",
                        "item": "Starfire",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 4,
                        "bonusValue": 35
                    },
                    <ResourceFundEntryModel>{
                        "index": 62,
                        "tabIndex": 0,
                        "name": "Mega Void Magnate",
                        "item": "Void",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 16000
                    },
                    <ResourceFundEntryModel>{
                        "index": 63,
                        "tabIndex": 0,
                        "name": "Equitable Lustre Stake",
                        "item": "Lustre",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 3,
                        "bonusValue": 120
                    },
                    <ResourceFundEntryModel>{
                        "index": 64,
                        "tabIndex": 0,
                        "name": "Starting Dreadlo Investment",
                        "item": "Dreadlo",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 1,
                        "bonusValue": 125
                    },
                    <ResourceFundEntryModel>{
                        "index": 65,
                        "tabIndex": 0,
                        "name": "Two Fiddy Starfire",
                        "item": "Starfire",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 3,
                        "bonusValue": 140
                    },
                    <ResourceFundEntryModel>{
                        "index": 66,
                        "tabIndex": 0,
                        "name": "Unstoppable Dementia Billionaire",
                        "item": "Dementia",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 115
                    },
                    <ResourceFundEntryModel>{
                        "index": 67,
                        "tabIndex": 0,
                        "name": "Big Lustre Business",
                        "item": "Lustre",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 6,
                        "bonusValue": 110
                    },
                    <ResourceFundEntryModel>{
                        "index": 68,
                        "tabIndex": 0,
                        "name": "Grand Starfire Deposit",
                        "item": "Starfire",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 135
                    },
                    <ResourceFundEntryModel>{
                        "index": 69,
                        "tabIndex": 0,
                        "name": "Small Stash of Dreadlo",
                        "item": "Dreadlo",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 20000
                    },
                    <ResourceFundEntryModel>{
                        "index": 70,
                        "tabIndex": 0,
                        "name": "True Lustre Capitalism",
                        "item": "Lustre",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 4,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 71,
                        "tabIndex": 0,
                        "name": "Ultimate Void Empire",
                        "item": "Void",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 25000
                    },
                    <ResourceFundEntryModel>{
                        "index": 72,
                        "tabIndex": 0,
                        "name": "Equitable Starfire Stake",
                        "item": "Starfire",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 6,
                        "bonusValue": 130
                    },
                    <ResourceFundEntryModel>{
                        "index": 73,
                        "tabIndex": 0,
                        "name": "Two Fiddy Dreadlo",
                        "item": "Dreadlo",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 4,
                        "bonusValue": 45
                    },
                    <ResourceFundEntryModel>{
                        "index": 74,
                        "tabIndex": 0,
                        "name": "Big Starfire Business",
                        "item": "Starfire",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 6,
                        "bonusValue": 155
                    },
                    <ResourceFundEntryModel>{
                        "index": 75,
                        "tabIndex": 0,
                        "name": "Mega Lustre Magnate",
                        "item": "Lustre",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 1,
                        "bonusValue": 160
                    },
                    <ResourceFundEntryModel>{
                        "index": 76,
                        "tabIndex": 0,
                        "name": "True Starfire Capitalism",
                        "item": "Starfire",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 6,
                        "bonusValue": 180
                    },
                    <ResourceFundEntryModel>{
                        "index": 77,
                        "tabIndex": 0,
                        "name": "Unstoppable Void Billionaire",
                        "item": "Void",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 150
                    },
                    <ResourceFundEntryModel>{
                        "index": 78,
                        "tabIndex": 0,
                        "name": "Starting Godshard Investment",
                        "item": "Godshard",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 32000
                    },
                    <ResourceFundEntryModel>{
                        "index": 79,
                        "tabIndex": 0,
                        "name": "Ultimate Lustre Empire",
                        "item": "Lustre",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 3,
                        "bonusValue": 170
                    },
                    <ResourceFundEntryModel>{
                        "index": 80,
                        "tabIndex": 0,
                        "name": "Starting Sparkie Investment",
                        "item": "Ore1",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 39000
                    },
                    <ResourceFundEntryModel>{
                        "index": 81,
                        "tabIndex": 0,
                        "name": "Grand Dreadlo Deposit",
                        "item": "Dreadlo",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 175
                    },
                    <ResourceFundEntryModel>{
                        "index": 82,
                        "tabIndex": 0,
                        "name": "Small Stash of Godshard",
                        "item": "Godshard",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 48000
                    },
                    <ResourceFundEntryModel>{
                        "index": 83,
                        "tabIndex": 0,
                        "name": "Two Fiddy Godshard",
                        "item": "Godshard",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 4,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 84,
                        "tabIndex": 0,
                        "name": "Equitable Dreadlo Stake",
                        "item": "Dreadlo",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 60000
                    },
                    <ResourceFundEntryModel>{
                        "index": 85,
                        "tabIndex": 0,
                        "name": "Unstoppable Lustre Billionaire",
                        "item": "Lustre",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 3,
                        "bonusValue": 210
                    },
                    <ResourceFundEntryModel>{
                        "index": 86,
                        "tabIndex": 0,
                        "name": "Mega Starfire Magnate",
                        "item": "Starfire",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 5,
                        "bonusValue": 140
                    },
                    <ResourceFundEntryModel>{
                        "index": 87,
                        "tabIndex": 0,
                        "name": "Grand Godshard Deposit",
                        "item": "Godshard",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 190
                    },
                    <ResourceFundEntryModel>{
                        "index": 88,
                        "tabIndex": 0,
                        "name": "Big Dreadlo Business",
                        "item": "Dreadlo",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 73000
                    },
                    <ResourceFundEntryModel>{
                        "index": 89,
                        "tabIndex": 0,
                        "name": "Small Stash of Sparkie",
                        "item": "Ore1",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 7,
                        "bonusValue": 4
                    },
                    <ResourceFundEntryModel>{
                        "index": 90,
                        "tabIndex": 0,
                        "name": "True Dreadlo Capitalism",
                        "item": "Dreadlo",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 90000
                    },
                    <ResourceFundEntryModel>{
                        "index": 91,
                        "tabIndex": 0,
                        "name": "Ultimate Starfire Empire",
                        "item": "Starfire",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 2,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 92,
                        "tabIndex": 0,
                        "name": "Two Fiddy Sparkie",
                        "item": "Ore1",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 205
                    },
                    <ResourceFundEntryModel>{
                        "index": 93,
                        "tabIndex": 0,
                        "name": "Equitable Godshard Stake",
                        "item": "Godshard",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 110000
                    },
                    <ResourceFundEntryModel>{
                        "index": 94,
                        "tabIndex": 0,
                        "name": "Unstoppable Starfire Billionaire",
                        "item": "Starfire",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 2,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 95,
                        "tabIndex": 0,
                        "name": "Big Godshard Business",
                        "item": "Godshard",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 140000
                    },
                    <ResourceFundEntryModel>{
                        "index": 96,
                        "tabIndex": 0,
                        "name": "Mega Dreadlo Magnate",
                        "item": "Dreadlo",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 6,
                        "bonusValue": 210
                    },
                    <ResourceFundEntryModel>{
                        "index": 97,
                        "tabIndex": 0,
                        "name": "Grand Sparkie Deposit",
                        "item": "Ore1",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 5,
                        "bonusValue": 230
                    },
                    <ResourceFundEntryModel>{
                        "index": 98,
                        "tabIndex": 0,
                        "name": "Starting Flintil Investment",
                        "item": "Ore2",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 170000
                    },
                    <ResourceFundEntryModel>{
                        "index": 99,
                        "tabIndex": 0,
                        "name": "True Godshard Capitalism",
                        "item": "Godshard",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 3,
                        "bonusValue": 240
                    },
                    <ResourceFundEntryModel>{
                        "index": 100,
                        "tabIndex": 0,
                        "name": "Ultimate Dreadlo Empire",
                        "item": "Dreadlo",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 200000
                    },
                    <ResourceFundEntryModel>{
                        "index": 101,
                        "tabIndex": 0,
                        "name": "Mega Godshard Magnate",
                        "item": "Godshard",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 6,
                        "bonusValue": 240
                    },
                    <ResourceFundEntryModel>{
                        "index": 102,
                        "tabIndex": 0,
                        "name": "Small Stash of Flintil",
                        "item": "Ore2",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 250000
                    },
                    <ResourceFundEntryModel>{
                        "index": 103,
                        "tabIndex": 0,
                        "name": "Equitable Sparkie Stake",
                        "item": "Ore1",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 1,
                        "bonusValue": 220
                    },
                    <ResourceFundEntryModel>{
                        "index": 104,
                        "tabIndex": 0,
                        "name": "Unstoppable Dreadlo Billionaire",
                        "item": "Dreadlo",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 0,
                        "bonusValue": 310000
                    },
                    <ResourceFundEntryModel>{
                        "index": 105,
                        "tabIndex": 0,
                        "name": "Two Fiddy Flintil",
                        "item": "Ore2",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 240
                    },
                    <ResourceFundEntryModel>{
                        "index": 106,
                        "tabIndex": 0,
                        "name": "Starting Lunarite Investment",
                        "item": "Ore3",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 7,
                        "bonusValue": 5
                    },
                    <ResourceFundEntryModel>{
                        "index": 107,
                        "tabIndex": 0,
                        "name": "Big Sparkie Business",
                        "item": "Ore1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 280
                    },
                    <ResourceFundEntryModel>{
                        "index": 108,
                        "tabIndex": 0,
                        "name": "Grand Flintil Deposit",
                        "item": "Ore2",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 4,
                        "bonusValue": 55
                    },
                    <ResourceFundEntryModel>{
                        "index": 109,
                        "tabIndex": 0,
                        "name": "Ultimate Godshard Empire",
                        "item": "Godshard",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 255
                    },
                    <ResourceFundEntryModel>{
                        "index": 110,
                        "tabIndex": 0,
                        "name": "Small Stash of Lunarite",
                        "item": "Ore3",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 6,
                        "bonusValue": 275
                    },
                    <ResourceFundEntryModel>{
                        "index": 111,
                        "tabIndex": 0,
                        "name": "True Sparkie Capitalism",
                        "item": "Ore1",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 370000
                    },
                    <ResourceFundEntryModel>{
                        "index": 112,
                        "tabIndex": 0,
                        "name": "Equitable Flintil Stake",
                        "item": "Ore2",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 3,
                        "bonusValue": 320
                    },
                    <ResourceFundEntryModel>{
                        "index": 113,
                        "tabIndex": 0,
                        "name": "Unstoppable Godshard Billionaire",
                        "item": "Godshard",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 275
                    },
                    <ResourceFundEntryModel>{
                        "index": 114,
                        "tabIndex": 0,
                        "name": "Starting Celestium Investment",
                        "item": "Ore4",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 450000
                    },
                    <ResourceFundEntryModel>{
                        "index": 115,
                        "tabIndex": 0,
                        "name": "Mega Sparkie Magnate",
                        "item": "Ore1",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 4,
                        "bonusValue": 60
                    },
                    <ResourceFundEntryModel>{
                        "index": 116,
                        "tabIndex": 0,
                        "name": "Two Fiddy Lunarite",
                        "item": "Ore3",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 0,
                        "bonusValue": 550000
                    },
                    <ResourceFundEntryModel>{
                        "index": 117,
                        "tabIndex": 0,
                        "name": "Small Stash of Celestium",
                        "item": "Ore4",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 2,
                        "bonusValue": 45
                    },
                    <ResourceFundEntryModel>{
                        "index": 118,
                        "tabIndex": 0,
                        "name": "Big Flintil Business",
                        "item": "Ore2",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 670000
                    },
                    <ResourceFundEntryModel>{
                        "index": 119,
                        "tabIndex": 0,
                        "name": "Grand Lunarite Deposit",
                        "item": "Ore3",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 295
                    },
                    <ResourceFundEntryModel>{
                        "index": 120,
                        "tabIndex": 0,
                        "name": "Ultimate Sparkie Empire",
                        "item": "Ore1",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 4,
                        "bonusValue": 60
                    },
                    <ResourceFundEntryModel>{
                        "index": 121,
                        "tabIndex": 0,
                        "name": "Equitable Lunarite Stake",
                        "item": "Ore3",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 1,
                        "bonusValue": 315
                    },
                    <ResourceFundEntryModel>{
                        "index": 122,
                        "tabIndex": 0,
                        "name": "Unstoppable Sparkie Billionaire",
                        "item": "Ore1",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 4,
                        "bonusValue": 65
                    },
                    <ResourceFundEntryModel>{
                        "index": 123,
                        "tabIndex": 0,
                        "name": "True Flintil Capitalism",
                        "item": "Ore2",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 820000
                    },
                    <ResourceFundEntryModel>{
                        "index": 124,
                        "tabIndex": 0,
                        "name": "Two Fiddy Celestium",
                        "item": "Ore4",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 335
                    },
                    <ResourceFundEntryModel>{
                        "index": 125,
                        "tabIndex": 0,
                        "name": "Mega Flintil Magnate",
                        "item": "Ore2",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 2,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 126,
                        "tabIndex": 0,
                        "name": "Grand Celestium Deposit",
                        "item": "Ore4",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 7,
                        "bonusValue": 6
                    },
                    <ResourceFundEntryModel>{
                        "index": 127,
                        "tabIndex": 0,
                        "name": "Big Lunarite Business",
                        "item": "Ore3",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 355
                    },
                    <ResourceFundEntryModel>{
                        "index": 128,
                        "tabIndex": 0,
                        "name": "Ultimate Flintil Empire",
                        "item": "Ore2",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 990000
                    },
                    <ResourceFundEntryModel>{
                        "index": 129,
                        "tabIndex": 0,
                        "name": "Starting Faberge Investment",
                        "item": "Ore5",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 3,
                        "bonusValue": 360
                    },
                    <ResourceFundEntryModel>{
                        "index": 130,
                        "tabIndex": 0,
                        "name": "Unstoppable Flintil Billionaire",
                        "item": "Ore2",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 375
                    },
                    <ResourceFundEntryModel>{
                        "index": 131,
                        "tabIndex": 0,
                        "name": "True Lunarite Capitalism",
                        "item": "Ore3",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 2,
                        "bonusValue": 55
                    },
                    <ResourceFundEntryModel>{
                        "index": 132,
                        "tabIndex": 0,
                        "name": "Small Stash of Faberge",
                        "item": "Ore5",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 6,
                        "bonusValue": 305
                    },
                    <ResourceFundEntryModel>{
                        "index": 133,
                        "tabIndex": 0,
                        "name": "Starting Vampirium Investment",
                        "item": "Ore6",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 1200000
                    },
                    <ResourceFundEntryModel>{
                        "index": 134,
                        "tabIndex": 0,
                        "name": "Equitable Celestium Stake",
                        "item": "Ore4",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 1,
                        "bonusValue": 400
                    },
                    <ResourceFundEntryModel>{
                        "index": 135,
                        "tabIndex": 0,
                        "name": "Two Fiddy Faberge",
                        "item": "Ore5",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 0,
                        "bonusValue": 1500000
                    },
                    <ResourceFundEntryModel>{
                        "index": 136,
                        "tabIndex": 0,
                        "name": "Mega Lunarite Magnate",
                        "item": "Ore3",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 3,
                        "bonusValue": 410
                    },
                    <ResourceFundEntryModel>{
                        "index": 137,
                        "tabIndex": 0,
                        "name": "Grand Faberge Deposit",
                        "item": "Ore5",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 1800000
                    },
                    <ResourceFundEntryModel>{
                        "index": 138,
                        "tabIndex": 0,
                        "name": "Big Celestium Business",
                        "item": "Ore4",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 6,
                        "bonusValue": 345
                    },
                    <ResourceFundEntryModel>{
                        "index": 139,
                        "tabIndex": 0,
                        "name": "Ultimate Lunarite Empire",
                        "item": "Ore3",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 2100000
                    },
                    <ResourceFundEntryModel>{
                        "index": 140,
                        "tabIndex": 0,
                        "name": "Small Stash of Vampirium",
                        "item": "Ore6",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 6,
                        "bonusValue": 380
                    },
                    <ResourceFundEntryModel>{
                        "index": 141,
                        "tabIndex": 0,
                        "name": "Equitable Faberge Stake",
                        "item": "Ore5",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 2600000
                    },
                    <ResourceFundEntryModel>{
                        "index": 142,
                        "tabIndex": 0,
                        "name": "True Celestium Capitalism",
                        "item": "Ore4",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 5,
                        "bonusValue": 340
                    },
                    <ResourceFundEntryModel>{
                        "index": 143,
                        "tabIndex": 0,
                        "name": "Two Fiddy Vampirium",
                        "item": "Ore6",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 0,
                        "bonusValue": 3100000
                    },
                    <ResourceFundEntryModel>{
                        "index": 144,
                        "tabIndex": 0,
                        "name": "Unstoppable Lunarite Billionaire",
                        "item": "Ore3",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 420
                    },
                    <ResourceFundEntryModel>{
                        "index": 145,
                        "tabIndex": 0,
                        "name": "Big Faberge Business",
                        "item": "Ore5",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 450
                    },
                    <ResourceFundEntryModel>{
                        "index": 146,
                        "tabIndex": 0,
                        "name": "Mega Celestium Magnate",
                        "item": "Ore4",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 4,
                        "bonusValue": 70
                    },
                    <ResourceFundEntryModel>{
                        "index": 147,
                        "tabIndex": 0,
                        "name": "Grand Vampirium Deposit",
                        "item": "Ore6",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 3800000
                    },
                    <ResourceFundEntryModel>{
                        "index": 148,
                        "tabIndex": 0,
                        "name": "Ultimate Celestium Empire",
                        "item": "Ore4",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 445
                    },
                    <ResourceFundEntryModel>{
                        "index": 149,
                        "tabIndex": 0,
                        "name": "Starting Glausse Investment",
                        "item": "Ore7",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 4600000
                    },
                    <ResourceFundEntryModel>{
                        "index": 150,
                        "tabIndex": 0,
                        "name": "True Faberge Capitalism",
                        "item": "Ore5",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 470
                    },
                    <ResourceFundEntryModel>{
                        "index": 151,
                        "tabIndex": 0,
                        "name": "Equitable Vampirium Stake",
                        "item": "Ore6",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 5500000
                    },
                    <ResourceFundEntryModel>{
                        "index": 152,
                        "tabIndex": 0,
                        "name": "Mega Faberge Magnate",
                        "item": "Ore5",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 5,
                        "bonusValue": 470
                    },
                    <ResourceFundEntryModel>{
                        "index": 153,
                        "tabIndex": 0,
                        "name": "Big Vampirium Business",
                        "item": "Ore6",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 495
                    },
                    <ResourceFundEntryModel>{
                        "index": 154,
                        "tabIndex": 0,
                        "name": "Small Stash of Glausse",
                        "item": "Ore7",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 7,
                        "bonusValue": 7
                    },
                    <ResourceFundEntryModel>{
                        "index": 155,
                        "tabIndex": 0,
                        "name": "Unstoppable Celestium Billionaire",
                        "item": "Ore4",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 0,
                        "bonusValue": 6600000
                    },
                    <ResourceFundEntryModel>{
                        "index": 156,
                        "tabIndex": 0,
                        "name": "Two Fiddy Glausse",
                        "item": "Ore7",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 4,
                        "bonusValue": 75
                    },
                    <ResourceFundEntryModel>{
                        "index": 157,
                        "tabIndex": 0,
                        "name": "Starting Evermere Investment",
                        "item": "Ore8",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 1,
                        "bonusValue": 520
                    },
                    <ResourceFundEntryModel>{
                        "index": 158,
                        "tabIndex": 0,
                        "name": "Grand Glausse Deposit",
                        "item": "Ore7",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 8000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 159,
                        "tabIndex": 0,
                        "name": "Small Stash of Evermere",
                        "item": "Ore8",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 6,
                        "bonusValue": 420
                    },
                    <ResourceFundEntryModel>{
                        "index": 160,
                        "tabIndex": 0,
                        "name": "Ultimate Faberge Empire",
                        "item": "Ore5",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 2,
                        "bonusValue": 65
                    },
                    <ResourceFundEntryModel>{
                        "index": 161,
                        "tabIndex": 0,
                        "name": "True Vampirium Capitalism",
                        "item": "Ore6",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 6,
                        "bonusValue": 465
                    },
                    <ResourceFundEntryModel>{
                        "index": 162,
                        "tabIndex": 0,
                        "name": "Unstoppable Faberge Billionaire",
                        "item": "Ore5",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 3,
                        "bonusValue": 500
                    },
                    <ResourceFundEntryModel>{
                        "index": 163,
                        "tabIndex": 0,
                        "name": "Equitable Glausse Stake",
                        "item": "Ore7",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 9600000
                    },
                    <ResourceFundEntryModel>{
                        "index": 164,
                        "tabIndex": 0,
                        "name": "Mega Vampirium Magnate",
                        "item": "Ore6",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 3,
                        "bonusValue": 560
                    },
                    <ResourceFundEntryModel>{
                        "index": 165,
                        "tabIndex": 0,
                        "name": "Big Glausse Business",
                        "item": "Ore7",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 12000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 166,
                        "tabIndex": 0,
                        "name": "Starting Molt Investment",
                        "item": "Ore9",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 6,
                        "bonusValue": 510
                    },
                    <ResourceFundEntryModel>{
                        "index": 167,
                        "tabIndex": 0,
                        "name": "Two Fiddy Evermere",
                        "item": "Ore8",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 0,
                        "bonusValue": 14000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 168,
                        "tabIndex": 0,
                        "name": "Ultimate Vampirium Empire",
                        "item": "Ore6",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 3,
                        "bonusValue": 610
                    },
                    <ResourceFundEntryModel>{
                        "index": 169,
                        "tabIndex": 0,
                        "name": "Grand Evermere Deposit",
                        "item": "Ore8",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 17000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 170,
                        "tabIndex": 0,
                        "name": "Small Stash of Molt",
                        "item": "Ore9",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 1,
                        "bonusValue": 550
                    },
                    <ResourceFundEntryModel>{
                        "index": 171,
                        "tabIndex": 0,
                        "name": "Equitable Evermere Stake",
                        "item": "Ore8",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 6,
                        "bonusValue": 555
                    },
                    <ResourceFundEntryModel>{
                        "index": 172,
                        "tabIndex": 0,
                        "name": "True Glausse Capitalism",
                        "item": "Ore7",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 20000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 173,
                        "tabIndex": 0,
                        "name": "Unstoppable Vampirium Billionaire",
                        "item": "Ore6",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 2,
                        "bonusValue": 70
                    },
                    <ResourceFundEntryModel>{
                        "index": 174,
                        "tabIndex": 0,
                        "name": "Big Evermere Business",
                        "item": "Ore8",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 5,
                        "bonusValue": 620
                    },
                    <ResourceFundEntryModel>{
                        "index": 175,
                        "tabIndex": 0,
                        "name": "Mega Glausse Magnate",
                        "item": "Ore7",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 24000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 176,
                        "tabIndex": 0,
                        "name": "Two Fiddy Molt",
                        "item": "Ore9",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 575
                    },
                    <ResourceFundEntryModel>{
                        "index": 177,
                        "tabIndex": 0,
                        "name": "Ultimate Glausse Empire",
                        "item": "Ore7",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 6,
                        "bonusValue": 605
                    },
                    <ResourceFundEntryModel>{
                        "index": 178,
                        "tabIndex": 0,
                        "name": "Starting Bauble Investment",
                        "item": "Ore10",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 29000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 179,
                        "tabIndex": 0,
                        "name": "True Evermere Capitalism",
                        "item": "Ore8",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 605
                    },
                    <ResourceFundEntryModel>{
                        "index": 180,
                        "tabIndex": 0,
                        "name": "Grand Molt Deposit",
                        "item": "Ore9",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 35000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 181,
                        "tabIndex": 0,
                        "name": "Small Stash of Bauble",
                        "item": "Ore10",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 1,
                        "bonusValue": 635
                    },
                    <ResourceFundEntryModel>{
                        "index": 182,
                        "tabIndex": 0,
                        "name": "Equitable Molt Stake",
                        "item": "Ore9",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 4,
                        "bonusValue": 80
                    },
                    <ResourceFundEntryModel>{
                        "index": 183,
                        "tabIndex": 0,
                        "name": "Unstoppable Glausse Billionaire",
                        "item": "Ore7",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 6,
                        "bonusValue": 655
                    },
                    <ResourceFundEntryModel>{
                        "index": 184,
                        "tabIndex": 0,
                        "name": "Mega Evermere Magnate",
                        "item": "Ore8",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 42000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 185,
                        "tabIndex": 0,
                        "name": "Two Fiddy Bauble",
                        "item": "Ore10",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 4,
                        "bonusValue": 85
                    },
                    <ResourceFundEntryModel>{
                        "index": 186,
                        "tabIndex": 0,
                        "name": "Big Molt Business",
                        "item": "Ore9",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 7,
                        "bonusValue": 8
                    },
                    <ResourceFundEntryModel>{
                        "index": 187,
                        "tabIndex": 0,
                        "name": "Ultimate Evermere Empire",
                        "item": "Ore8",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 3,
                        "bonusValue": 670
                    },
                    <ResourceFundEntryModel>{
                        "index": 188,
                        "tabIndex": 0,
                        "name": "Starting Gemerald Investment",
                        "item": "Ore11",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 50000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 189,
                        "tabIndex": 0,
                        "name": "Unstoppable Evermere Billionaire",
                        "item": "Ore8",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 2,
                        "bonusValue": 75
                    },
                    <ResourceFundEntryModel>{
                        "index": 190,
                        "tabIndex": 0,
                        "name": "Small Stash of Gemerald",
                        "item": "Ore11",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 1,
                        "bonusValue": 665
                    },
                    <ResourceFundEntryModel>{
                        "index": 191,
                        "tabIndex": 0,
                        "name": "Grand Bauble Deposit",
                        "item": "Ore10",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 60000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 192,
                        "tabIndex": 0,
                        "name": "True Molt Capitalism",
                        "item": "Ore9",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 4,
                        "bonusValue": 85
                    },
                    <ResourceFundEntryModel>{
                        "index": 193,
                        "tabIndex": 0,
                        "name": "Starting Topazium Investment",
                        "item": "Ore12",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 0,
                        "bonusValue": 71000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 194,
                        "tabIndex": 0,
                        "name": "Two Fiddy Gemerald",
                        "item": "Ore11",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 695
                    },
                    <ResourceFundEntryModel>{
                        "index": 195,
                        "tabIndex": 0,
                        "name": "Small Stash of Topazium",
                        "item": "Ore12",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 3,
                        "bonusValue": 730
                    },
                    <ResourceFundEntryModel>{
                        "index": 196,
                        "tabIndex": 0,
                        "name": "Equitable Bauble Stake",
                        "item": "Ore10",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 85000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 197,
                        "tabIndex": 0,
                        "name": "Starting Quartz Investment",
                        "item": "Ore13",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 6,
                        "bonusValue": 705
                    },
                    <ResourceFundEntryModel>{
                        "index": 198,
                        "tabIndex": 0,
                        "name": "Mega Molt Magnate",
                        "item": "Ore9",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 100000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 199,
                        "tabIndex": 0,
                        "name": "Starting Behemoure Investment",
                        "item": "Ore14",
                        "costTier": 0,
                        "costQuantity": 10,
                        "bonusIndex": 1,
                        "bonusValue": 725
                    },
                    <ResourceFundEntryModel>{
                        "index": 200,
                        "tabIndex": 0,
                        "name": "Big Bauble Business",
                        "item": "Ore10",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 85
                    },
                    <ResourceFundEntryModel>{
                        "index": 201,
                        "tabIndex": 0,
                        "name": "Small Stash of Behemoure",
                        "item": "Ore14",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 1,
                        "bonusValue": 755
                    },
                    <ResourceFundEntryModel>{
                        "index": 202,
                        "tabIndex": 0,
                        "name": "Small Stash of Quartz",
                        "item": "Ore13",
                        "costTier": 1,
                        "costQuantity": 100,
                        "bonusIndex": 0,
                        "bonusValue": 120000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 203,
                        "tabIndex": 0,
                        "name": "Two Fiddy Topazium",
                        "item": "Ore12",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 790
                    },
                    <ResourceFundEntryModel>{
                        "index": 204,
                        "tabIndex": 0,
                        "name": "Grand Gemerald Deposit",
                        "item": "Ore11",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 7,
                        "bonusValue": 9
                    },
                    <ResourceFundEntryModel>{
                        "index": 205,
                        "tabIndex": 0,
                        "name": "True Bauble Capitalism",
                        "item": "Ore10",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 150000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 206,
                        "tabIndex": 0,
                        "name": "Two Fiddy Quartz",
                        "item": "Ore13",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 5,
                        "bonusValue": 800
                    },
                    <ResourceFundEntryModel>{
                        "index": 207,
                        "tabIndex": 0,
                        "name": "Ultimate Molt Empire",
                        "item": "Ore9",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 4,
                        "bonusValue": 90
                    },
                    <ResourceFundEntryModel>{
                        "index": 208,
                        "tabIndex": 0,
                        "name": "Equitable Gemerald Stake",
                        "item": "Ore11",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 3,
                        "bonusValue": 790
                    },
                    <ResourceFundEntryModel>{
                        "index": 209,
                        "tabIndex": 0,
                        "name": "Mega Bauble Magnate",
                        "item": "Ore10",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 170000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 210,
                        "tabIndex": 0,
                        "name": "Big Gemerald Business",
                        "item": "Ore11",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 860
                    },
                    <ResourceFundEntryModel>{
                        "index": 211,
                        "tabIndex": 0,
                        "name": "Grand Topazium Deposit",
                        "item": "Ore12",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 6,
                        "bonusValue": 760
                    },
                    <ResourceFundEntryModel>{
                        "index": 212,
                        "tabIndex": 0,
                        "name": "Grand Quartz Deposit",
                        "item": "Ore13",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 210000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 213,
                        "tabIndex": 0,
                        "name": "Two Fiddy Behemoure",
                        "item": "Ore14",
                        "costTier": 2,
                        "costQuantity": 250,
                        "bonusIndex": 1,
                        "bonusValue": 825
                    },
                    <ResourceFundEntryModel>{
                        "index": 214,
                        "tabIndex": 0,
                        "name": "Equitable Topazium Stake",
                        "item": "Ore12",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 250000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 215,
                        "tabIndex": 0,
                        "name": "Unstoppable Molt Billionaire",
                        "item": "Ore9",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 6,
                        "bonusValue": 820
                    },
                    <ResourceFundEntryModel>{
                        "index": 216,
                        "tabIndex": 0,
                        "name": "Grand Behemoure Deposit",
                        "item": "Ore14",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 5,
                        "bonusValue": 1000
                    },
                    <ResourceFundEntryModel>{
                        "index": 217,
                        "tabIndex": 0,
                        "name": "True Gemerald Capitalism",
                        "item": "Ore11",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 300000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 218,
                        "tabIndex": 0,
                        "name": "Ultimate Bauble Empire",
                        "item": "Ore10",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 855
                    },
                    <ResourceFundEntryModel>{
                        "index": 219,
                        "tabIndex": 0,
                        "name": "Equitable Quartz Stake",
                        "item": "Ore13",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 2,
                        "bonusValue": 90
                    },
                    <ResourceFundEntryModel>{
                        "index": 220,
                        "tabIndex": 0,
                        "name": "Unstoppable Bauble Billionaire",
                        "item": "Ore10",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 0,
                        "bonusValue": 350000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 221,
                        "tabIndex": 0,
                        "name": "Big Quartz Business",
                        "item": "Ore13",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 4,
                        "bonusValue": 95
                    },
                    <ResourceFundEntryModel>{
                        "index": 222,
                        "tabIndex": 0,
                        "name": "Big Topazium Business",
                        "item": "Ore12",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 6,
                        "bonusValue": 875
                    },
                    <ResourceFundEntryModel>{
                        "index": 223,
                        "tabIndex": 0,
                        "name": "Equitable Behemoure Stake",
                        "item": "Ore14",
                        "costTier": 4,
                        "costQuantity": 5000,
                        "bonusIndex": 0,
                        "bonusValue": 420000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 224,
                        "tabIndex": 0,
                        "name": "Mega Gemerald Magnate",
                        "item": "Ore11",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 2,
                        "bonusValue": 100
                    },
                    <ResourceFundEntryModel>{
                        "index": 225,
                        "tabIndex": 0,
                        "name": "Big Behemoure Business",
                        "item": "Ore14",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 500000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 226,
                        "tabIndex": 0,
                        "name": "True Topazium Capitalism",
                        "item": "Ore12",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 6,
                        "bonusValue": 935
                    },
                    <ResourceFundEntryModel>{
                        "index": 227,
                        "tabIndex": 0,
                        "name": "True Quartz Capitalism",
                        "item": "Ore13",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 890
                    },
                    <ResourceFundEntryModel>{
                        "index": 228,
                        "tabIndex": 0,
                        "name": "True Behemoure Capitalism",
                        "item": "Ore14",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 590000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 229,
                        "tabIndex": 0,
                        "name": "Mega Topazium Magnate",
                        "item": "Ore12",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 3,
                        "bonusValue": 930
                    },
                    <ResourceFundEntryModel>{
                        "index": 230,
                        "tabIndex": 0,
                        "name": "Ultimate Gemerald Empire",
                        "item": "Ore11",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 710000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 231,
                        "tabIndex": 0,
                        "name": "Mega Quartz Magnate",
                        "item": "Ore13",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 4,
                        "bonusValue": 100
                    },
                    <ResourceFundEntryModel>{
                        "index": 232,
                        "tabIndex": 0,
                        "name": "Unstoppable Gemerald Billionaire",
                        "item": "Ore11",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 925
                    },
                    <ResourceFundEntryModel>{
                        "index": 233,
                        "tabIndex": 0,
                        "name": "Mega Behemoure Magnate",
                        "item": "Ore14",
                        "costTier": 7,
                        "costQuantity": 1000000,
                        "bonusIndex": 0,
                        "bonusValue": 840000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 234,
                        "tabIndex": 0,
                        "name": "Ultimate Topazium Empire",
                        "item": "Ore12",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 6,
                        "bonusValue": 1000
                    },
                    <ResourceFundEntryModel>{
                        "index": 235,
                        "tabIndex": 0,
                        "name": "Ultimate Quartz Empire",
                        "item": "Ore13",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 3,
                        "bonusValue": 1000
                    },
                    <ResourceFundEntryModel>{
                        "index": 236,
                        "tabIndex": 0,
                        "name": "Ultimate Behemoure Empire",
                        "item": "Ore14",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 0,
                        "bonusValue": 1000000000
                    },
                    <ResourceFundEntryModel>{
                        "index": 237,
                        "tabIndex": 0,
                        "name": "Unstoppable Topazium Billionaire",
                        "item": "Ore12",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 965
                    },
                    <ResourceFundEntryModel>{
                        "index": 238,
                        "tabIndex": 0,
                        "name": "Unstoppable Quartz Billionaire",
                        "item": "Ore13",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 7,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 239,
                        "tabIndex": 0,
                        "name": "Unstoppable Behemoure Billionaire",
                        "item": "Ore14",
                        "costTier": 9,
                        "costQuantity": 1000000000,
                        "bonusIndex": 1,
                        "bonusValue": 1000
                    }
                ]
            }),
        new ResourceFundTabBase(1, <ResourceFundTabModel>{
                "tabIndex": 1,
                "entries": [
                    <ResourceFundEntryModel>{
                        "index": 0,
                        "tabIndex": 1,
                        "name": "First Tree",
                        "item": "OakTree",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 1,
                        "tabIndex": 1,
                        "name": "More Tree",
                        "item": "Tree8",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 2,
                        "tabIndex": 1,
                        "name": "More Ore",
                        "item": "Tree9",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 45
                    },
                    <ResourceFundEntryModel>{
                        "index": 3,
                        "tabIndex": 1,
                        "name": "More Ore",
                        "item": "OakTree",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 4,
                        "tabIndex": 1,
                        "name": "More Ore",
                        "item": "OakTree",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 5,
                        "tabIndex": 1,
                        "name": "More Ore",
                        "item": "OakTree",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 15
                    },
                    <ResourceFundEntryModel>{
                        "index": 6,
                        "tabIndex": 1,
                        "name": "More Ore",
                        "item": "OakTree",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 15
                    },
                    <ResourceFundEntryModel>{
                        "index": 7,
                        "tabIndex": 1,
                        "name": "More Ore",
                        "item": "OakTree",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 8,
                        "tabIndex": 1,
                        "name": "More Ore",
                        "item": "OakTree",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 5
                    }
                ]
            }),
        new ResourceFundTabBase(2, <ResourceFundTabModel>{
                "tabIndex": 2,
                "entries": [
                    <ResourceFundEntryModel>{
                        "index": 0,
                        "tabIndex": 2,
                        "name": "First Fish",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 20
                    },
                    <ResourceFundEntryModel>{
                        "index": 1,
                        "tabIndex": 2,
                        "name": "More Fish",
                        "item": "Fish2",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 45
                    },
                    <ResourceFundEntryModel>{
                        "index": 2,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish3",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 35
                    },
                    <ResourceFundEntryModel>{
                        "index": 3,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish4",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 4,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 5,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 6,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 5
                    },
                    <ResourceFundEntryModel>{
                        "index": 7,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 8,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 9,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 15
                    },
                    <ResourceFundEntryModel>{
                        "index": 10,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 11,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 20
                    },
                    <ResourceFundEntryModel>{
                        "index": 12,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 13,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 5
                    },
                    <ResourceFundEntryModel>{
                        "index": 14,
                        "tabIndex": 2,
                        "name": "More Ore",
                        "item": "Fish1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 35
                    }
                ]
            }),
        new ResourceFundTabBase(3, <ResourceFundTabModel>{
                "tabIndex": 3,
                "entries": [
                    <ResourceFundEntryModel>{
                        "index": 0,
                        "tabIndex": 3,
                        "name": "First Bug",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 1,
                        "tabIndex": 3,
                        "name": "More Bug",
                        "item": "Bug2",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 15
                    },
                    <ResourceFundEntryModel>{
                        "index": 2,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug3",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 3,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 4,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 5,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 2,
                        "bonusValue": 35
                    },
                    <ResourceFundEntryModel>{
                        "index": 6,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 35
                    },
                    <ResourceFundEntryModel>{
                        "index": 7,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 0,
                        "bonusValue": 5
                    },
                    <ResourceFundEntryModel>{
                        "index": 8,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 1,
                        "bonusValue": 45
                    },
                    <ResourceFundEntryModel>{
                        "index": 9,
                        "tabIndex": 3,
                        "name": "More Ore",
                        "item": "Bug1",
                        "costTier": 5,
                        "costQuantity": 20000,
                        "bonusIndex": 3,
                        "bonusValue": 20
                    }
                ]
            }),
        new ResourceFundTabBase(4, <ResourceFundTabModel>{
                "tabIndex": 4,
                "entries": [
                    <ResourceFundEntryModel>{
                        "index": 0,
                        "tabIndex": 4,
                        "name": "Small Copper Class Grant",
                        "item": "Copper",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 10
                    },
                    <ResourceFundEntryModel>{
                        "index": 1,
                        "tabIndex": 4,
                        "name": "Medium Copper Class Trust",
                        "item": "Copper",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 2,
                        "tabIndex": 4,
                        "name": "Large Copper Class Endowment",
                        "item": "Copper",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 25
                    },
                    <ResourceFundEntryModel>{
                        "index": 3,
                        "tabIndex": 4,
                        "name": "Small Iron Class Grant",
                        "item": "Iron",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 4,
                        "tabIndex": 4,
                        "name": "Medium Iron Class Trust",
                        "item": "Iron",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 100
                    },
                    <ResourceFundEntryModel>{
                        "index": 5,
                        "tabIndex": 4,
                        "name": "Large Iron Class Endowment",
                        "item": "Iron",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 30
                    },
                    <ResourceFundEntryModel>{
                        "index": 6,
                        "tabIndex": 4,
                        "name": "Small Gold Class Grant",
                        "item": "Gold",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 200
                    },
                    <ResourceFundEntryModel>{
                        "index": 7,
                        "tabIndex": 4,
                        "name": "Medium Gold Class Trust",
                        "item": "Gold",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 350
                    },
                    <ResourceFundEntryModel>{
                        "index": 8,
                        "tabIndex": 4,
                        "name": "Large Gold Class Endowment",
                        "item": "Gold",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 40
                    },
                    <ResourceFundEntryModel>{
                        "index": 9,
                        "tabIndex": 4,
                        "name": "Small Platinum Class Grant",
                        "item": "Plat",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 600
                    },
                    <ResourceFundEntryModel>{
                        "index": 10,
                        "tabIndex": 4,
                        "name": "Medium Platinum Class Trust",
                        "item": "Plat",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 1000
                    },
                    <ResourceFundEntryModel>{
                        "index": 11,
                        "tabIndex": 4,
                        "name": "Large Platinum Class Endowment",
                        "item": "Plat",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 50
                    },
                    <ResourceFundEntryModel>{
                        "index": 12,
                        "tabIndex": 4,
                        "name": "Small Dementia Class Grant",
                        "item": "Dementia",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 1500
                    },
                    <ResourceFundEntryModel>{
                        "index": 13,
                        "tabIndex": 4,
                        "name": "Medium Dementia Class Trust",
                        "item": "Dementia",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 2000
                    },
                    <ResourceFundEntryModel>{
                        "index": 14,
                        "tabIndex": 4,
                        "name": "Large Dementia Class Endowment",
                        "item": "Dementia",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 75
                    },
                    <ResourceFundEntryModel>{
                        "index": 15,
                        "tabIndex": 4,
                        "name": "Small Void Class Grant",
                        "item": "Void",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 3000
                    },
                    <ResourceFundEntryModel>{
                        "index": 16,
                        "tabIndex": 4,
                        "name": "Medium Void Class Trust",
                        "item": "Void",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 4000
                    },
                    <ResourceFundEntryModel>{
                        "index": 17,
                        "tabIndex": 4,
                        "name": "Large Void Class Endowment",
                        "item": "Void",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 100
                    },
                    <ResourceFundEntryModel>{
                        "index": 18,
                        "tabIndex": 4,
                        "name": "Small Lustre Class Grant",
                        "item": "Lustre",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 5000
                    },
                    <ResourceFundEntryModel>{
                        "index": 19,
                        "tabIndex": 4,
                        "name": "Medium Lustre Class Trust",
                        "item": "Lustre",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 7500
                    },
                    <ResourceFundEntryModel>{
                        "index": 20,
                        "tabIndex": 4,
                        "name": "Large Lustre Class Endowment",
                        "item": "Lustre",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 150
                    },
                    <ResourceFundEntryModel>{
                        "index": 21,
                        "tabIndex": 4,
                        "name": "Small Starfire Class Grant",
                        "item": "Starfire",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 10000
                    },
                    <ResourceFundEntryModel>{
                        "index": 22,
                        "tabIndex": 4,
                        "name": "Medium Starfire Class Trust",
                        "item": "Starfire",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 0,
                        "bonusValue": 15000
                    },
                    <ResourceFundEntryModel>{
                        "index": 23,
                        "tabIndex": 4,
                        "name": "Large Starfire Class Endowment",
                        "item": "Starfire",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 200
                    },
                    <ResourceFundEntryModel>{
                        "index": 24,
                        "tabIndex": 4,
                        "name": "Small Dreadlo Class Grant",
                        "item": "Dreadlo",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 20000
                    },
                    <ResourceFundEntryModel>{
                        "index": 25,
                        "tabIndex": 4,
                        "name": "Medium Dreadlo Class Trust",
                        "item": "Dreadlo",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 300
                    },
                    <ResourceFundEntryModel>{
                        "index": 26,
                        "tabIndex": 4,
                        "name": "Large Dreadlo Class Endowment",
                        "item": "Dreadlo",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 400
                    },
                    <ResourceFundEntryModel>{
                        "index": 27,
                        "tabIndex": 4,
                        "name": "Small Godshard Class Grant",
                        "item": "Godshard",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 25000
                    },
                    <ResourceFundEntryModel>{
                        "index": 28,
                        "tabIndex": 4,
                        "name": "Medium Godshard Class Trust",
                        "item": "Godshard",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 500
                    },
                    <ResourceFundEntryModel>{
                        "index": 29,
                        "tabIndex": 4,
                        "name": "Large Godshard Class Endowment",
                        "item": "Godshard",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 600
                    },
                    <ResourceFundEntryModel>{
                        "index": 30,
                        "tabIndex": 4,
                        "name": "Small Sparkie Class Grant",
                        "item": "Ore1",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 32500
                    },
                    <ResourceFundEntryModel>{
                        "index": 31,
                        "tabIndex": 4,
                        "name": "Medium Sparkie Class Trust",
                        "item": "Ore1",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 730
                    },
                    <ResourceFundEntryModel>{
                        "index": 32,
                        "tabIndex": 4,
                        "name": "Large Sparkie Class Endowment",
                        "item": "Ore1",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 900
                    },
                    <ResourceFundEntryModel>{
                        "index": 33,
                        "tabIndex": 4,
                        "name": "Small Flintil Class Grant",
                        "item": "Ore2",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 42500
                    },
                    <ResourceFundEntryModel>{
                        "index": 34,
                        "tabIndex": 4,
                        "name": "Medium Flintil Class Trust",
                        "item": "Ore2",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 1100
                    },
                    <ResourceFundEntryModel>{
                        "index": 35,
                        "tabIndex": 4,
                        "name": "Large Flintil Class Endowment",
                        "item": "Ore2",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 1300
                    },
                    <ResourceFundEntryModel>{
                        "index": 36,
                        "tabIndex": 4,
                        "name": "Small Lunarite Class Grant",
                        "item": "Ore3",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 55000
                    },
                    <ResourceFundEntryModel>{
                        "index": 37,
                        "tabIndex": 4,
                        "name": "Medium Lunarite Class Trust",
                        "item": "Ore3",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 1500
                    },
                    <ResourceFundEntryModel>{
                        "index": 38,
                        "tabIndex": 4,
                        "name": "Large Lunarite Class Endowment",
                        "item": "Ore3",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 1750
                    },
                    <ResourceFundEntryModel>{
                        "index": 39,
                        "tabIndex": 4,
                        "name": "Small Celestium Class Grant",
                        "item": "Ore4",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 70000
                    },
                    <ResourceFundEntryModel>{
                        "index": 40,
                        "tabIndex": 4,
                        "name": "Medium Celestium Class Trust",
                        "item": "Ore4",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 2000
                    },
                    <ResourceFundEntryModel>{
                        "index": 41,
                        "tabIndex": 4,
                        "name": "Large Celestium Class Endowment",
                        "item": "Ore4",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 2500
                    },
                    <ResourceFundEntryModel>{
                        "index": 42,
                        "tabIndex": 4,
                        "name": "Small Faberge Class Grant",
                        "item": "Ore5",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 87500
                    },
                    <ResourceFundEntryModel>{
                        "index": 43,
                        "tabIndex": 4,
                        "name": "Medium Faberge Class Trust",
                        "item": "Ore5",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 3000
                    },
                    <ResourceFundEntryModel>{
                        "index": 44,
                        "tabIndex": 4,
                        "name": "Large Faberge Class Endowment",
                        "item": "Ore5",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 3500
                    },
                    <ResourceFundEntryModel>{
                        "index": 45,
                        "tabIndex": 4,
                        "name": "Small Vampirium Class Grant",
                        "item": "Ore6",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 0,
                        "bonusValue": 115000
                    },
                    <ResourceFundEntryModel>{
                        "index": 46,
                        "tabIndex": 4,
                        "name": "Medium Vampirium Class Trust",
                        "item": "Ore6",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 4250
                    },
                    <ResourceFundEntryModel>{
                        "index": 47,
                        "tabIndex": 4,
                        "name": "Large Vampirium Class Endowment",
                        "item": "Ore6",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 5000
                    },
                    <ResourceFundEntryModel>{
                        "index": 48,
                        "tabIndex": 4,
                        "name": "Small Glausse Class Grant",
                        "item": "Ore7",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 6000
                    },
                    <ResourceFundEntryModel>{
                        "index": 49,
                        "tabIndex": 4,
                        "name": "Medium Glausse Class Trust",
                        "item": "Ore7",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 7500
                    },
                    <ResourceFundEntryModel>{
                        "index": 50,
                        "tabIndex": 4,
                        "name": "Large Glausse Class Endowment",
                        "item": "Ore7",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 9000
                    },
                    <ResourceFundEntryModel>{
                        "index": 51,
                        "tabIndex": 4,
                        "name": "Small Evermere Class Grant",
                        "item": "Ore8",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 11000
                    },
                    <ResourceFundEntryModel>{
                        "index": 52,
                        "tabIndex": 4,
                        "name": "Medium Evermere Class Trust",
                        "item": "Ore8",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 13000
                    },
                    <ResourceFundEntryModel>{
                        "index": 53,
                        "tabIndex": 4,
                        "name": "Large Evermere Class Endowment",
                        "item": "Ore8",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 16000
                    },
                    <ResourceFundEntryModel>{
                        "index": 54,
                        "tabIndex": 4,
                        "name": "Small Molt Class Grant",
                        "item": "Ore9",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 20000
                    },
                    <ResourceFundEntryModel>{
                        "index": 55,
                        "tabIndex": 4,
                        "name": "Medium Molt Class Trust",
                        "item": "Ore9",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 25000
                    },
                    <ResourceFundEntryModel>{
                        "index": 56,
                        "tabIndex": 4,
                        "name": "Large Molt Class Endowment",
                        "item": "Ore9",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 30000
                    },
                    <ResourceFundEntryModel>{
                        "index": 57,
                        "tabIndex": 4,
                        "name": "Small Bauble Class Grant",
                        "item": "Ore10",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 37500
                    },
                    <ResourceFundEntryModel>{
                        "index": 58,
                        "tabIndex": 4,
                        "name": "Medium Bauble Class Trust",
                        "item": "Ore10",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 45000
                    },
                    <ResourceFundEntryModel>{
                        "index": 59,
                        "tabIndex": 4,
                        "name": "Large Bauble Class Endowment",
                        "item": "Ore10",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 55000
                    },
                    <ResourceFundEntryModel>{
                        "index": 60,
                        "tabIndex": 4,
                        "name": "Small Gemerald Class Grant",
                        "item": "Ore11",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 67500
                    },
                    <ResourceFundEntryModel>{
                        "index": 61,
                        "tabIndex": 4,
                        "name": "Medium Gemerald Class Trust",
                        "item": "Ore11",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 82500
                    },
                    <ResourceFundEntryModel>{
                        "index": 62,
                        "tabIndex": 4,
                        "name": "Large Gemerald Class Endowment",
                        "item": "Ore11",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 100000
                    },
                    <ResourceFundEntryModel>{
                        "index": 63,
                        "tabIndex": 4,
                        "name": "Small Topazium Class Grant",
                        "item": "Ore12",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 125000
                    },
                    <ResourceFundEntryModel>{
                        "index": 64,
                        "tabIndex": 4,
                        "name": "Medium Topazium Class Trust",
                        "item": "Ore12",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 150000
                    },
                    <ResourceFundEntryModel>{
                        "index": 65,
                        "tabIndex": 4,
                        "name": "Large Topazium Class Endowment",
                        "item": "Ore12",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 180000
                    },
                    <ResourceFundEntryModel>{
                        "index": 66,
                        "tabIndex": 4,
                        "name": "Small Quartz Class Grant",
                        "item": "Ore13",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 210000
                    },
                    <ResourceFundEntryModel>{
                        "index": 67,
                        "tabIndex": 4,
                        "name": "Medium Quartz Class Trust",
                        "item": "Ore13",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 250000
                    },
                    <ResourceFundEntryModel>{
                        "index": 68,
                        "tabIndex": 4,
                        "name": "Large Quartz Class Endowment",
                        "item": "Ore13",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 300000
                    },
                    <ResourceFundEntryModel>{
                        "index": 69,
                        "tabIndex": 4,
                        "name": "Small Behemoure Class Grant",
                        "item": "Ore14",
                        "costTier": 3,
                        "costQuantity": 1000,
                        "bonusIndex": 1,
                        "bonusValue": 350000
                    },
                    <ResourceFundEntryModel>{
                        "index": 70,
                        "tabIndex": 4,
                        "name": "Medium Behemoure Class Trust",
                        "item": "Ore14",
                        "costTier": 6,
                        "costQuantity": 100000,
                        "bonusIndex": 1,
                        "bonusValue": 405000
                    },
                    <ResourceFundEntryModel>{
                        "index": 71,
                        "tabIndex": 4,
                        "name": "Large Behemoure Class Endowment",
                        "item": "Ore14",
                        "costTier": 8,
                        "costQuantity": 25000000,
                        "bonusIndex": 1,
                        "bonusValue": 475000
                    }
                ]
            })    
]
}
