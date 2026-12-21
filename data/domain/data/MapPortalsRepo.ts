import { AFKTypeEnum } from '../enum/aFKTypeEnum';
import { MapInfoModel } from '../model/mapInfoModel';

export class MapInfoBase { constructor(public index: number, public data: MapInfoModel) { } }



export const initMapPortalsRepo = () => {
    return [    
        new MapInfoBase(0, <MapInfoModel>{
                "id": 0,
                "portalRequirements": [1, 0],
                "maxOnScreen": 0,
                "movementDistance": 100,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 562,
                "y": 167
            }),
        new MapInfoBase(1, <MapInfoModel>{
                "id": 1,
                "portalRequirements": [21],
                "maxOnScreen": 15,
                "movementDistance": 273,
                "afkTarget": "mushG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 603,
                "y": 190
            }),
        new MapInfoBase(2, <MapInfoModel>{
                "id": 2,
                "portalRequirements": [25],
                "maxOnScreen": 34,
                "movementDistance": 385,
                "afkTarget": "frogG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 519,
                "y": 211
            }),
        new MapInfoBase(3, <MapInfoModel>{
                "id": 3,
                "portalRequirements": [100, 10],
                "maxOnScreen": 34,
                "movementDistance": 300,
                "afkTarget": "Ore1",
                "afkType": AFKTypeEnum.Mining,
                "x": 381,
                "y": 244
            }),
        new MapInfoBase(4, <MapInfoModel>{
                "id": 4,
                "portalRequirements": [150],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(5, <MapInfoModel>{
                "id": 5,
                "portalRequirements": [150],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(6, <MapInfoModel>{
                "id": 6,
                "portalRequirements": [10],
                "maxOnScreen": 11,
                "movementDistance": 267,
                "afkTarget": "Copper",
                "afkType": AFKTypeEnum.Mining,
                "x": 393,
                "y": 154
            }),
        new MapInfoBase(7, <MapInfoModel>{
                "id": 7,
                "portalRequirements": [25, 81],
                "maxOnScreen": 20,
                "movementDistance": 230,
                "afkTarget": "Iron",
                "afkType": AFKTypeEnum.Mining,
                "x": 293,
                "y": 165
            }),
        new MapInfoBase(8, <MapInfoModel>{
                "id": 8,
                "portalRequirements": [20000],
                "maxOnScreen": 28,
                "movementDistance": 280,
                "afkTarget": "poopSmall",
                "afkType": AFKTypeEnum.Fighting,
                "x": 532,
                "y": 142
            }),
        new MapInfoBase(9, <MapInfoModel>{
                "id": 9,
                "portalRequirements": [0],
                "maxOnScreen": 7,
                "movementDistance": 330,
                "afkTarget": "poopSmall",
                "afkType": AFKTypeEnum.Fighting,
                "x": 470,
                "y": 130
            }),
        new MapInfoBase(10, <MapInfoModel>{
                "id": 10,
                "portalRequirements": [40],
                "maxOnScreen": 18,
                "movementDistance": 225,
                "afkTarget": "Plat",
                "afkType": AFKTypeEnum.Mining,
                "x": 345,
                "y": 180
            }),
        new MapInfoBase(11, <MapInfoModel>{
                "id": 11,
                "portalRequirements": [50, 60],
                "maxOnScreen": 29,
                "movementDistance": 248,
                "afkTarget": "Void",
                "afkType": AFKTypeEnum.Mining,
                "x": 356,
                "y": 208
            }),
        new MapInfoBase(12, <MapInfoModel>{
                "id": 12,
                "portalRequirements": [60],
                "maxOnScreen": 16,
                "movementDistance": 213,
                "afkTarget": "Starfire",
                "afkType": AFKTypeEnum.Mining,
                "x": 254,
                "y": 223
            }),
        new MapInfoBase(13, <MapInfoModel>{
                "id": 13,
                "portalRequirements": [2500, 50000],
                "maxOnScreen": 25,
                "movementDistance": 275,
                "afkTarget": "branch",
                "afkType": AFKTypeEnum.Fighting,
                "x": 754,
                "y": 204
            }),
        new MapInfoBase(14, <MapInfoModel>{
                "id": 14,
                "portalRequirements": [50, 2000],
                "maxOnScreen": 22,
                "movementDistance": 240,
                "afkTarget": "beanG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 637,
                "y": 220
            }),
        new MapInfoBase(15, <MapInfoModel>{
                "id": 15,
                "portalRequirements": [35000],
                "maxOnScreen": 25,
                "movementDistance": 280,
                "afkTarget": "ratB",
                "afkType": AFKTypeEnum.Fighting,
                "x": 501,
                "y": 136
            }),
        new MapInfoBase(16, <MapInfoModel>{
                "id": 16,
                "portalRequirements": [60, 3000],
                "maxOnScreen": 25,
                "movementDistance": 284,
                "afkTarget": "slimeG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 707,
                "y": 236
            }),
        new MapInfoBase(17, <MapInfoModel>{
                "id": 17,
                "portalRequirements": [0],
                "maxOnScreen": 15,
                "movementDistance": 300,
                "afkTarget": "mushR",
                "afkType": AFKTypeEnum.Fighting,
                "x": 672,
                "y": 170
            }),
        new MapInfoBase(18, <MapInfoModel>{
                "id": 18,
                "portalRequirements": [5000],
                "maxOnScreen": 25,
                "movementDistance": 375,
                "afkTarget": "acorn",
                "afkType": AFKTypeEnum.Fighting,
                "x": 765,
                "y": 169
            }),
        new MapInfoBase(19, <MapInfoModel>{
                "id": 19,
                "portalRequirements": [90],
                "maxOnScreen": 17,
                "movementDistance": 228,
                "afkTarget": "snakeG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 755,
                "y": 256
            }),
        new MapInfoBase(20, <MapInfoModel>{
                "id": 20,
                "portalRequirements": [7],
                "maxOnScreen": 7,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(21, <MapInfoModel>{
                "id": 21,
                "portalRequirements": [5],
                "maxOnScreen": 6,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(22, <MapInfoModel>{
                "id": 22,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(23, <MapInfoModel>{
                "id": 23,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(24, <MapInfoModel>{
                "id": 24,
                "portalRequirements": [120, 2000],
                "maxOnScreen": 16,
                "movementDistance": 303,
                "afkTarget": "carrotO",
                "afkType": AFKTypeEnum.Fighting,
                "x": 670,
                "y": 269
            }),
        new MapInfoBase(25, <MapInfoModel>{
                "id": 25,
                "portalRequirements": [200],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "Ore3",
                "afkType": AFKTypeEnum.Mining,
                "x": 354,
                "y": 258
            }),
        new MapInfoBase(26, <MapInfoModel>{
                "id": 26,
                "portalRequirements": [130],
                "maxOnScreen": 21,
                "movementDistance": 276,
                "afkTarget": "goblinG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 627,
                "y": 299
            }),
        new MapInfoBase(27, <MapInfoModel>{
                "id": 27,
                "portalRequirements": [30, 4200],
                "maxOnScreen": 17,
                "movementDistance": 371,
                "afkTarget": "plank",
                "afkType": AFKTypeEnum.Fighting,
                "x": 545,
                "y": 333
            }),
        new MapInfoBase(28, <MapInfoModel>{
                "id": 28,
                "portalRequirements": [0],
                "maxOnScreen": 16,
                "movementDistance": 225,
                "afkTarget": "frogBIG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 530,
                "y": 379
            }),
        new MapInfoBase(29, <MapInfoModel>{
                "id": 29,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "plank",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(30, <MapInfoModel>{
                "id": 30,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "acorn",
                "afkType": AFKTypeEnum.Fighting,
                "x": 793,
                "y": 227
            }),
        new MapInfoBase(31, <MapInfoModel>{
                "id": 31,
                "portalRequirements": [0],
                "maxOnScreen": 7,
                "movementDistance": 999,
                "afkTarget": "mushW",
                "afkType": AFKTypeEnum.Fighting,
                "x": 793,
                "y": 130
            }),
        new MapInfoBase(32, <MapInfoModel>{
                "id": 32,
                "portalRequirements": [80],
                "maxOnScreen": 15,
                "movementDistance": 999,
                "afkTarget": "Godshard",
                "afkType": AFKTypeEnum.Mining,
                "x": 318,
                "y": 231
            }),
        new MapInfoBase(33, <MapInfoModel>{
                "id": 33,
                "portalRequirements": [350],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Ore5",
                "afkType": AFKTypeEnum.Mining,
                "x": 342,
                "y": 278
            }),
        new MapInfoBase(34, <MapInfoModel>{
                "id": 34,
                "portalRequirements": [500],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Ore7",
                "afkType": AFKTypeEnum.Mining,
                "x": 307,
                "y": 290
            }),
        new MapInfoBase(35, <MapInfoModel>{
                "id": 35,
                "portalRequirements": [750],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Ore9",
                "afkType": AFKTypeEnum.Mining,
                "x": 305,
                "y": 254
            }),
        new MapInfoBase(36, <MapInfoModel>{
                "id": 36,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "frogG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 635,
                "y": 164
            }),
        new MapInfoBase(37, <MapInfoModel>{
                "id": 37,
                "portalRequirements": [0],
                "maxOnScreen": 10,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(38, <MapInfoModel>{
                "id": 38,
                "portalRequirements": [0],
                "maxOnScreen": 30,
                "movementDistance": 150,
                "afkTarget": "poopD",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(39, <MapInfoModel>{
                "id": 39,
                "portalRequirements": [0],
                "maxOnScreen": 5,
                "movementDistance": 999,
                "afkTarget": "frogG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 488,
                "y": 195
            }),
        new MapInfoBase(40, <MapInfoModel>{
                "id": 40,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "frogG",
                "afkType": AFKTypeEnum.Fighting,
                "x": 518,
                "y": 182
            }),
        new MapInfoBase(41, <MapInfoModel>{
                "id": 41,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 600,
                "y": 152
            }),
        new MapInfoBase(42, <MapInfoModel>{
                "id": 42,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 662,
                "y": 135
            }),
        new MapInfoBase(43, <MapInfoModel>{
                "id": 43,
                "portalRequirements": [0],
                "maxOnScreen": 15,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 300,
                "y": 900
            }),
        new MapInfoBase(44, <MapInfoModel>{
                "id": 44,
                "portalRequirements": [1000],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Ore11",
                "afkType": AFKTypeEnum.Mining,
                "x": 264,
                "y": 261
            }),
        new MapInfoBase(45, <MapInfoModel>{
                "id": 45,
                "portalRequirements": [1500],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Ore13",
                "afkType": AFKTypeEnum.Mining,
                "x": 225,
                "y": 279
            }),
        new MapInfoBase(46, <MapInfoModel>{
                "id": 46,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(47, <MapInfoModel>{
                "id": 47,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(48, <MapInfoModel>{
                "id": 48,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(49, <MapInfoModel>{
                "id": 49,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(50, <MapInfoModel>{
                "id": 50,
                "portalRequirements": [1, 0, 0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 315,
                "y": 152
            }),
        new MapInfoBase(51, <MapInfoModel>{
                "id": 51,
                "portalRequirements": [100],
                "maxOnScreen": 17,
                "movementDistance": 100,
                "afkTarget": "jarSand",
                "afkType": AFKTypeEnum.Fighting,
                "x": 388,
                "y": 188
            }),
        new MapInfoBase(52, <MapInfoModel>{
                "id": 52,
                "portalRequirements": [120, 1000],
                "maxOnScreen": 21,
                "movementDistance": 250,
                "afkTarget": "mimicA",
                "afkType": AFKTypeEnum.Fighting,
                "x": 429,
                "y": 263
            }),
        new MapInfoBase(53, <MapInfoModel>{
                "id": 53,
                "portalRequirements": [150],
                "maxOnScreen": 18,
                "movementDistance": 250,
                "afkTarget": "crabcake",
                "afkType": AFKTypeEnum.Fighting,
                "x": 505,
                "y": 277
            }),
        new MapInfoBase(54, <MapInfoModel>{
                "id": 54,
                "portalRequirements": [15],
                "maxOnScreen": 2,
                "movementDistance": 250,
                "afkTarget": "FishSmall",
                "afkType": AFKTypeEnum.Fishing,
                "x": 230,
                "y": 157
            }),
        new MapInfoBase(55, <MapInfoModel>{
                "id": 55,
                "portalRequirements": [30],
                "maxOnScreen": 3,
                "movementDistance": 250,
                "afkTarget": "FishSmall",
                "afkType": AFKTypeEnum.Fishing,
                "x": 197,
                "y": 185
            }),
        new MapInfoBase(56, <MapInfoModel>{
                "id": 56,
                "portalRequirements": [30],
                "maxOnScreen": 3,
                "movementDistance": 250,
                "afkTarget": "Filler",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(57, <MapInfoModel>{
                "id": 57,
                "portalRequirements": [200],
                "maxOnScreen": 15,
                "movementDistance": 250,
                "afkTarget": "coconut",
                "afkType": AFKTypeEnum.Fighting,
                "x": 608,
                "y": 273
            }),
        new MapInfoBase(58, <MapInfoModel>{
                "id": 58,
                "portalRequirements": [250],
                "maxOnScreen": 18,
                "movementDistance": 250,
                "afkTarget": "sandcastle",
                "afkType": AFKTypeEnum.Fighting,
                "x": 552,
                "y": 233
            }),
        new MapInfoBase(59, <MapInfoModel>{
                "id": 59,
                "portalRequirements": [300],
                "maxOnScreen": 14,
                "movementDistance": 250,
                "afkTarget": "pincermin",
                "afkType": AFKTypeEnum.Fighting,
                "x": 510,
                "y": 192
            }),
        new MapInfoBase(60, <MapInfoModel>{
                "id": 60,
                "portalRequirements": [500, 0],
                "maxOnScreen": 17,
                "movementDistance": 250,
                "afkTarget": "potato",
                "afkType": AFKTypeEnum.Fighting,
                "x": 490,
                "y": 125
            }),
        new MapInfoBase(61, <MapInfoModel>{
                "id": 61,
                "portalRequirements": [30],
                "maxOnScreen": 3,
                "movementDistance": 250,
                "afkTarget": "FishMed",
                "afkType": AFKTypeEnum.Fishing,
                "x": 227,
                "y": 215
            }),
        new MapInfoBase(62, <MapInfoModel>{
                "id": 62,
                "portalRequirements": [1000],
                "maxOnScreen": 17,
                "movementDistance": 250,
                "afkTarget": "steak",
                "afkType": AFKTypeEnum.Fighting,
                "x": 566,
                "y": 130
            }),
        new MapInfoBase(63, <MapInfoModel>{
                "id": 63,
                "portalRequirements": [2000],
                "maxOnScreen": 15,
                "movementDistance": 250,
                "afkTarget": "moonman",
                "afkType": AFKTypeEnum.Fighting,
                "x": 661,
                "y": 129
            }),
        new MapInfoBase(64, <MapInfoModel>{
                "id": 64,
                "portalRequirements": [3000],
                "maxOnScreen": 27,
                "movementDistance": 250,
                "afkTarget": "sandgiant",
                "afkType": AFKTypeEnum.Fighting,
                "x": 740,
                "y": 181
            }),
        new MapInfoBase(65, <MapInfoModel>{
                "id": 65,
                "portalRequirements": [1],
                "maxOnScreen": 13,
                "movementDistance": 250,
                "afkTarget": "snailZ",
                "afkType": AFKTypeEnum.Fighting,
                "x": 732,
                "y": 259
            }),
        new MapInfoBase(66, <MapInfoModel>{
                "id": 66,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 250,
                "afkTarget": "snailZ",
                "afkType": AFKTypeEnum.Fighting,
                "x": 802,
                "y": 221
            }),
        new MapInfoBase(67, <MapInfoModel>{
                "id": 67,
                "portalRequirements": [0],
                "maxOnScreen": 2,
                "movementDistance": 250,
                "afkTarget": "Bug2",
                "afkType": AFKTypeEnum.Catching,
                "x": 479,
                "y": 327
            }),
        new MapInfoBase(68, <MapInfoModel>{
                "id": 68,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "mimicA",
                "afkType": AFKTypeEnum.Fighting,
                "x": 375,
                "y": 274
            }),
        new MapInfoBase(69, <MapInfoModel>{
                "id": 69,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "sandgiant",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(70, <MapInfoModel>{
                "id": 70,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "mimicA",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(71, <MapInfoModel>{
                "id": 71,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "mimicA",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(72, <MapInfoModel>{
                "id": 72,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 500,
                "afkTarget": "FishMed",
                "afkType": AFKTypeEnum.Fishing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(73, <MapInfoModel>{
                "id": 73,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 442,
                "y": 208
            }),
        new MapInfoBase(74, <MapInfoModel>{
                "id": 74,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(75, <MapInfoModel>{
                "id": 75,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(76, <MapInfoModel>{
                "id": 76,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(77, <MapInfoModel>{
                "id": 77,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(78, <MapInfoModel>{
                "id": 78,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(79, <MapInfoModel>{
                "id": 79,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(80, <MapInfoModel>{
                "id": 80,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(81, <MapInfoModel>{
                "id": 81,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(82, <MapInfoModel>{
                "id": 82,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(83, <MapInfoModel>{
                "id": 83,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(84, <MapInfoModel>{
                "id": 84,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(85, <MapInfoModel>{
                "id": 85,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(86, <MapInfoModel>{
                "id": 86,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(87, <MapInfoModel>{
                "id": 87,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(88, <MapInfoModel>{
                "id": 88,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(89, <MapInfoModel>{
                "id": 89,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(90, <MapInfoModel>{
                "id": 90,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(91, <MapInfoModel>{
                "id": 91,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(92, <MapInfoModel>{
                "id": 92,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(93, <MapInfoModel>{
                "id": 93,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(94, <MapInfoModel>{
                "id": 94,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(95, <MapInfoModel>{
                "id": 95,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(96, <MapInfoModel>{
                "id": 96,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(97, <MapInfoModel>{
                "id": 97,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(98, <MapInfoModel>{
                "id": 98,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(99, <MapInfoModel>{
                "id": 99,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(100, <MapInfoModel>{
                "id": 100,
                "portalRequirements": [1, 0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 263,
                "y": 327
            }),
        new MapInfoBase(101, <MapInfoModel>{
                "id": 101,
                "portalRequirements": [1000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "sheep",
                "afkType": AFKTypeEnum.Fighting,
                "x": 283,
                "y": 275
            }),
        new MapInfoBase(102, <MapInfoModel>{
                "id": 102,
                "portalRequirements": [4000],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 199,
                "y": 265
            }),
        new MapInfoBase(103, <MapInfoModel>{
                "id": 103,
                "portalRequirements": [2000],
                "maxOnScreen": 14,
                "movementDistance": 300,
                "afkTarget": "flake",
                "afkType": AFKTypeEnum.Fighting,
                "x": 294,
                "y": 227
            }),
        new MapInfoBase(104, <MapInfoModel>{
                "id": 104,
                "portalRequirements": [3000, 100000],
                "maxOnScreen": 21,
                "movementDistance": 300,
                "afkTarget": "stache",
                "afkType": AFKTypeEnum.Fighting,
                "x": 363,
                "y": 191
            }),
        new MapInfoBase(105, <MapInfoModel>{
                "id": 105,
                "portalRequirements": [4000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "bloque",
                "afkType": AFKTypeEnum.Fighting,
                "x": 426,
                "y": 224
            }),
        new MapInfoBase(106, <MapInfoModel>{
                "id": 106,
                "portalRequirements": [6000],
                "maxOnScreen": 21,
                "movementDistance": 300,
                "afkTarget": "mamoth",
                "afkType": AFKTypeEnum.Fighting,
                "x": 484,
                "y": 239
            }),
        new MapInfoBase(107, <MapInfoModel>{
                "id": 107,
                "portalRequirements": [8000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "snowball",
                "afkType": AFKTypeEnum.Fighting,
                "x": 567,
                "y": 259
            }),
        new MapInfoBase(108, <MapInfoModel>{
                "id": 108,
                "portalRequirements": [11000],
                "maxOnScreen": 13,
                "movementDistance": 300,
                "afkTarget": "penguin",
                "afkType": AFKTypeEnum.Fighting,
                "x": 683,
                "y": 285
            }),
        new MapInfoBase(109, <MapInfoModel>{
                "id": 109,
                "portalRequirements": [15000],
                "maxOnScreen": 18,
                "movementDistance": 300,
                "afkTarget": "thermostat",
                "afkType": AFKTypeEnum.Fighting,
                "x": 684,
                "y": 245
            }),
        new MapInfoBase(110, <MapInfoModel>{
                "id": 110,
                "portalRequirements": [18000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "glass",
                "afkType": AFKTypeEnum.Fighting,
                "x": 698,
                "y": 208
            }),
        new MapInfoBase(111, <MapInfoModel>{
                "id": 111,
                "portalRequirements": [22000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "snakeB",
                "afkType": AFKTypeEnum.Fighting,
                "x": 661,
                "y": 167
            }),
        new MapInfoBase(112, <MapInfoModel>{
                "id": 112,
                "portalRequirements": [35000],
                "maxOnScreen": 18,
                "movementDistance": 300,
                "afkTarget": "speaker",
                "afkType": AFKTypeEnum.Fighting,
                "x": 611,
                "y": 136
            }),
        new MapInfoBase(113, <MapInfoModel>{
                "id": 113,
                "portalRequirements": [120000],
                "maxOnScreen": 22,
                "movementDistance": 300,
                "afkTarget": "eye",
                "afkType": AFKTypeEnum.Fighting,
                "x": 670,
                "y": 121
            }),
        new MapInfoBase(114, <MapInfoModel>{
                "id": 114,
                "portalRequirements": [1000],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "eye",
                "afkType": AFKTypeEnum.Fighting,
                "x": 749,
                "y": 126
            }),
        new MapInfoBase(115, <MapInfoModel>{
                "id": 115,
                "portalRequirements": [1000],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "flake",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(116, <MapInfoModel>{
                "id": 116,
                "portalRequirements": [250000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "ram",
                "afkType": AFKTypeEnum.Fighting,
                "x": 353,
                "y": 135
            }),
        new MapInfoBase(117, <MapInfoModel>{
                "id": 117,
                "portalRequirements": [0],
                "maxOnScreen": 17,
                "movementDistance": 300,
                "afkTarget": "skele2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 287,
                "y": 114
            }),
        new MapInfoBase(118, <MapInfoModel>{
                "id": 118,
                "portalRequirements": [0],
                "maxOnScreen": 5,
                "movementDistance": 300,
                "afkTarget": "sheep",
                "afkType": AFKTypeEnum.Fighting,
                "x": 294,
                "y": 348
            }),
        new MapInfoBase(119, <MapInfoModel>{
                "id": 119,
                "portalRequirements": [0],
                "maxOnScreen": 3,
                "movementDistance": 300,
                "afkTarget": "sheep",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(120, <MapInfoModel>{
                "id": 120,
                "portalRequirements": [0],
                "maxOnScreen": 1,
                "movementDistance": 999,
                "afkTarget": "ram",
                "afkType": AFKTypeEnum.Fighting,
                "x": 310,
                "y": 87
            }),
        new MapInfoBase(121, <MapInfoModel>{
                "id": 121,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(122, <MapInfoModel>{
                "id": 122,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(123, <MapInfoModel>{
                "id": 123,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(124, <MapInfoModel>{
                "id": 124,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(125, <MapInfoModel>{
                "id": 125,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(126, <MapInfoModel>{
                "id": 126,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(127, <MapInfoModel>{
                "id": 127,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(128, <MapInfoModel>{
                "id": 128,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(129, <MapInfoModel>{
                "id": 129,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(130, <MapInfoModel>{
                "id": 130,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(131, <MapInfoModel>{
                "id": 131,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(132, <MapInfoModel>{
                "id": 132,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(133, <MapInfoModel>{
                "id": 133,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(134, <MapInfoModel>{
                "id": 134,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(135, <MapInfoModel>{
                "id": 135,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(136, <MapInfoModel>{
                "id": 136,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(137, <MapInfoModel>{
                "id": 137,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(138, <MapInfoModel>{
                "id": 138,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(139, <MapInfoModel>{
                "id": 139,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(140, <MapInfoModel>{
                "id": 140,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(141, <MapInfoModel>{
                "id": 141,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(142, <MapInfoModel>{
                "id": 142,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(143, <MapInfoModel>{
                "id": 143,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(144, <MapInfoModel>{
                "id": 144,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(145, <MapInfoModel>{
                "id": 145,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(146, <MapInfoModel>{
                "id": 146,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(147, <MapInfoModel>{
                "id": 147,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(148, <MapInfoModel>{
                "id": 148,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(149, <MapInfoModel>{
                "id": 149,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(150, <MapInfoModel>{
                "id": 150,
                "portalRequirements": [1, 0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 760,
                "y": 309
            }),
        new MapInfoBase(151, <MapInfoModel>{
                "id": 151,
                "portalRequirements": [5000],
                "maxOnScreen": 13,
                "movementDistance": 300,
                "afkTarget": "mushP",
                "afkType": AFKTypeEnum.Fighting,
                "x": 717,
                "y": 243
            }),
        new MapInfoBase(152, <MapInfoModel>{
                "id": 152,
                "portalRequirements": [12000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "w4a2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 651,
                "y": 292
            }),
        new MapInfoBase(153, <MapInfoModel>{
                "id": 153,
                "portalRequirements": [18000],
                "maxOnScreen": 17,
                "movementDistance": 300,
                "afkTarget": "w4a3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 587,
                "y": 344
            }),
        new MapInfoBase(154, <MapInfoModel>{
                "id": 154,
                "portalRequirements": [25000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "demonP",
                "afkType": AFKTypeEnum.Fighting,
                "x": 514,
                "y": 272
            }),
        new MapInfoBase(155, <MapInfoModel>{
                "id": 155,
                "portalRequirements": [40000],
                "maxOnScreen": 26,
                "movementDistance": 300,
                "afkTarget": "w4b2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 394,
                "y": 298
            }),
        new MapInfoBase(156, <MapInfoModel>{
                "id": 156,
                "portalRequirements": [60000],
                "maxOnScreen": 22,
                "movementDistance": 300,
                "afkTarget": "w4b1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 287,
                "y": 321
            }),
        new MapInfoBase(157, <MapInfoModel>{
                "id": 157,
                "portalRequirements": [90000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "w4b3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 281,
                "y": 234
            }),
        new MapInfoBase(158, <MapInfoModel>{
                "id": 158,
                "portalRequirements": [120000],
                "maxOnScreen": 18,
                "movementDistance": 300,
                "afkTarget": "w4b4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 216,
                "y": 158
            }),
        new MapInfoBase(159, <MapInfoModel>{
                "id": 159,
                "portalRequirements": [150000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "w4b5",
                "afkType": AFKTypeEnum.Fighting,
                "x": 314,
                "y": 151
            }),
        new MapInfoBase(160, <MapInfoModel>{
                "id": 160,
                "portalRequirements": [190000],
                "maxOnScreen": 22,
                "movementDistance": 300,
                "afkTarget": "w4c1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 446,
                "y": 149
            }),
        new MapInfoBase(161, <MapInfoModel>{
                "id": 161,
                "portalRequirements": [250000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "w4c2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 545,
                "y": 142
            }),
        new MapInfoBase(162, <MapInfoModel>{
                "id": 162,
                "portalRequirements": [300000],
                "maxOnScreen": 26,
                "movementDistance": 300,
                "afkTarget": "w4c3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 582,
                "y": 70
            }),
        new MapInfoBase(163, <MapInfoModel>{
                "id": 163,
                "portalRequirements": [350000],
                "maxOnScreen": 14,
                "movementDistance": 300,
                "afkTarget": "w4c4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 686,
                "y": 107
            }),
        new MapInfoBase(164, <MapInfoModel>{
                "id": 164,
                "portalRequirements": [250],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "mushP",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(165, <MapInfoModel>{
                "id": 165,
                "portalRequirements": [700],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "w4c4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 648,
                "y": 173
            }),
        new MapInfoBase(166, <MapInfoModel>{
                "id": 166,
                "portalRequirements": [100],
                "maxOnScreen": 40,
                "movementDistance": 300,
                "afkTarget": "riftAll",
                "afkType": AFKTypeEnum.Fighting,
                "x": 818,
                "y": 50
            }),
        new MapInfoBase(167, <MapInfoModel>{
                "id": 167,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(168, <MapInfoModel>{
                "id": 168,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(169, <MapInfoModel>{
                "id": 169,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(170, <MapInfoModel>{
                "id": 170,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(171, <MapInfoModel>{
                "id": 171,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(172, <MapInfoModel>{
                "id": 172,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(173, <MapInfoModel>{
                "id": 173,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(174, <MapInfoModel>{
                "id": 174,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(175, <MapInfoModel>{
                "id": 175,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(176, <MapInfoModel>{
                "id": 176,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(177, <MapInfoModel>{
                "id": 177,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(178, <MapInfoModel>{
                "id": 178,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(179, <MapInfoModel>{
                "id": 179,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(180, <MapInfoModel>{
                "id": 180,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(181, <MapInfoModel>{
                "id": 181,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(182, <MapInfoModel>{
                "id": 182,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(183, <MapInfoModel>{
                "id": 183,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(184, <MapInfoModel>{
                "id": 184,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(185, <MapInfoModel>{
                "id": 185,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(186, <MapInfoModel>{
                "id": 186,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(187, <MapInfoModel>{
                "id": 187,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(188, <MapInfoModel>{
                "id": 188,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(189, <MapInfoModel>{
                "id": 189,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(190, <MapInfoModel>{
                "id": 190,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(191, <MapInfoModel>{
                "id": 191,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(192, <MapInfoModel>{
                "id": 192,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(193, <MapInfoModel>{
                "id": 193,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(194, <MapInfoModel>{
                "id": 194,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(195, <MapInfoModel>{
                "id": 195,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(196, <MapInfoModel>{
                "id": 196,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(197, <MapInfoModel>{
                "id": 197,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(198, <MapInfoModel>{
                "id": 198,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(199, <MapInfoModel>{
                "id": 199,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(200, <MapInfoModel>{
                "id": 200,
                "portalRequirements": [1, 0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 737,
                "y": 109
            }),
        new MapInfoBase(201, <MapInfoModel>{
                "id": 201,
                "portalRequirements": [15000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "w5a1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 691,
                "y": 177
            }),
        new MapInfoBase(202, <MapInfoModel>{
                "id": 202,
                "portalRequirements": [25000],
                "maxOnScreen": 25,
                "movementDistance": 300,
                "afkTarget": "w5a2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 631,
                "y": 210
            }),
        new MapInfoBase(203, <MapInfoModel>{
                "id": 203,
                "portalRequirements": [40000],
                "maxOnScreen": 25,
                "movementDistance": 300,
                "afkTarget": "w5a3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 647,
                "y": 263
            }),
        new MapInfoBase(204, <MapInfoModel>{
                "id": 204,
                "portalRequirements": [50000],
                "maxOnScreen": 25,
                "movementDistance": 300,
                "afkTarget": "w5a4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 610,
                "y": 297
            }),
        new MapInfoBase(205, <MapInfoModel>{
                "id": 205,
                "portalRequirements": [75000],
                "maxOnScreen": 30,
                "movementDistance": 300,
                "afkTarget": "w5a5",
                "afkType": AFKTypeEnum.Fighting,
                "x": 541,
                "y": 292
            }),
        new MapInfoBase(206, <MapInfoModel>{
                "id": 206,
                "portalRequirements": [100000],
                "maxOnScreen": 21,
                "movementDistance": 300,
                "afkTarget": "w5b1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 473,
                "y": 268
            }),
        new MapInfoBase(207, <MapInfoModel>{
                "id": 207,
                "portalRequirements": [200000],
                "maxOnScreen": 26,
                "movementDistance": 300,
                "afkTarget": "w5b2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 418,
                "y": 280
            }),
        new MapInfoBase(208, <MapInfoModel>{
                "id": 208,
                "portalRequirements": [300000],
                "maxOnScreen": 27,
                "movementDistance": 300,
                "afkTarget": "w5b3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 400,
                "y": 243
            }),
        new MapInfoBase(209, <MapInfoModel>{
                "id": 209,
                "portalRequirements": [450000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "w5b4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 341,
                "y": 264
            }),
        new MapInfoBase(210, <MapInfoModel>{
                "id": 210,
                "portalRequirements": [600000],
                "maxOnScreen": 23,
                "movementDistance": 300,
                "afkTarget": "w5b5",
                "afkType": AFKTypeEnum.Fighting,
                "x": 290,
                "y": 249
            }),
        new MapInfoBase(211, <MapInfoModel>{
                "id": 211,
                "portalRequirements": [1000000],
                "maxOnScreen": 22,
                "movementDistance": 300,
                "afkTarget": "w5b6",
                "afkType": AFKTypeEnum.Fighting,
                "x": 221,
                "y": 265
            }),
        new MapInfoBase(212, <MapInfoModel>{
                "id": 212,
                "portalRequirements": [3000000],
                "maxOnScreen": 27,
                "movementDistance": 300,
                "afkTarget": "w5c1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 321,
                "y": 357
            }),
        new MapInfoBase(213, <MapInfoModel>{
                "id": 213,
                "portalRequirements": [60000],
                "maxOnScreen": 35,
                "movementDistance": 300,
                "afkTarget": "w5c2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 429,
                "y": 377
            }),
        new MapInfoBase(214, <MapInfoModel>{
                "id": 214,
                "portalRequirements": [100],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "w5b6",
                "afkType": AFKTypeEnum.Fighting,
                "x": 159,
                "y": 272
            }),
        new MapInfoBase(215, <MapInfoModel>{
                "id": 215,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "w5a2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 617,
                "y": 197
            }),
        new MapInfoBase(216, <MapInfoModel>{
                "id": 216,
                "portalRequirements": [0],
                "maxOnScreen": 30,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 819,
                "y": 288
            }),
        new MapInfoBase(217, <MapInfoModel>{
                "id": 217,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(218, <MapInfoModel>{
                "id": 218,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(219, <MapInfoModel>{
                "id": 219,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(220, <MapInfoModel>{
                "id": 220,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(221, <MapInfoModel>{
                "id": 221,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(222, <MapInfoModel>{
                "id": 222,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(223, <MapInfoModel>{
                "id": 223,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(224, <MapInfoModel>{
                "id": 224,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(225, <MapInfoModel>{
                "id": 225,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(226, <MapInfoModel>{
                "id": 226,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(227, <MapInfoModel>{
                "id": 227,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(228, <MapInfoModel>{
                "id": 228,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(229, <MapInfoModel>{
                "id": 229,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(230, <MapInfoModel>{
                "id": 230,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(231, <MapInfoModel>{
                "id": 231,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(232, <MapInfoModel>{
                "id": 232,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(233, <MapInfoModel>{
                "id": 233,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(234, <MapInfoModel>{
                "id": 234,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(235, <MapInfoModel>{
                "id": 235,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(236, <MapInfoModel>{
                "id": 236,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(237, <MapInfoModel>{
                "id": 237,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(238, <MapInfoModel>{
                "id": 238,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(239, <MapInfoModel>{
                "id": 239,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(240, <MapInfoModel>{
                "id": 240,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(241, <MapInfoModel>{
                "id": 241,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(242, <MapInfoModel>{
                "id": 242,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(243, <MapInfoModel>{
                "id": 243,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(244, <MapInfoModel>{
                "id": 244,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(245, <MapInfoModel>{
                "id": 245,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(246, <MapInfoModel>{
                "id": 246,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(247, <MapInfoModel>{
                "id": 247,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(248, <MapInfoModel>{
                "id": 248,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(249, <MapInfoModel>{
                "id": 249,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(250, <MapInfoModel>{
                "id": 250,
                "portalRequirements": [1, 0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 672,
                "y": 364
            }),
        new MapInfoBase(251, <MapInfoModel>{
                "id": 251,
                "portalRequirements": [30000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "w6a1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 634,
                "y": 354
            }),
        new MapInfoBase(252, <MapInfoModel>{
                "id": 252,
                "portalRequirements": [50000],
                "maxOnScreen": 18,
                "movementDistance": 300,
                "afkTarget": "w6a2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 571,
                "y": 357
            }),
        new MapInfoBase(253, <MapInfoModel>{
                "id": 253,
                "portalRequirements": [100000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "w6a3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 540,
                "y": 382
            }),
        new MapInfoBase(254, <MapInfoModel>{
                "id": 254,
                "portalRequirements": [250000],
                "maxOnScreen": 21,
                "movementDistance": 300,
                "afkTarget": "w6a4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 476,
                "y": 385
            }),
        new MapInfoBase(255, <MapInfoModel>{
                "id": 255,
                "portalRequirements": [400000],
                "maxOnScreen": 22,
                "movementDistance": 300,
                "afkTarget": "w6a5",
                "afkType": AFKTypeEnum.Fighting,
                "x": 401,
                "y": 383
            }),
        new MapInfoBase(256, <MapInfoModel>{
                "id": 256,
                "portalRequirements": [1100000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "w6b1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 245,
                "y": 360
            }),
        new MapInfoBase(257, <MapInfoModel>{
                "id": 257,
                "portalRequirements": [3200000],
                "maxOnScreen": 21,
                "movementDistance": 300,
                "afkTarget": "w6b2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 329,
                "y": 293
            }),
        new MapInfoBase(258, <MapInfoModel>{
                "id": 258,
                "portalRequirements": [8000000],
                "maxOnScreen": 25,
                "movementDistance": 300,
                "afkTarget": "w6b3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 549,
                "y": 217
            }),
        new MapInfoBase(259, <MapInfoModel>{
                "id": 259,
                "portalRequirements": [12000000],
                "maxOnScreen": 26,
                "movementDistance": 300,
                "afkTarget": "w6b4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 656,
                "y": 130
            }),
        new MapInfoBase(260, <MapInfoModel>{
                "id": 260,
                "portalRequirements": [25000000],
                "maxOnScreen": 22,
                "movementDistance": 300,
                "afkTarget": "w6c1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 457,
                "y": 153
            }),
        new MapInfoBase(261, <MapInfoModel>{
                "id": 261,
                "portalRequirements": [70000000],
                "maxOnScreen": 24,
                "movementDistance": 300,
                "afkTarget": "w6c2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 323,
                "y": 179
            }),
        new MapInfoBase(262, <MapInfoModel>{
                "id": 262,
                "portalRequirements": [100000000],
                "maxOnScreen": 27,
                "movementDistance": 300,
                "afkTarget": "w6d1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 218,
                "y": 189
            }),
        new MapInfoBase(263, <MapInfoModel>{
                "id": 263,
                "portalRequirements": [150000000],
                "maxOnScreen": 31,
                "movementDistance": 300,
                "afkTarget": "w6d2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 165,
                "y": 124
            }),
        new MapInfoBase(264, <MapInfoModel>{
                "id": 264,
                "portalRequirements": [100],
                "maxOnScreen": 36,
                "movementDistance": 999,
                "afkTarget": "w6d3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 200,
                "y": 103
            }),
        new MapInfoBase(265, <MapInfoModel>{
                "id": 265,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "w6a2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(266, <MapInfoModel>{
                "id": 266,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "w6d3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 238,
                "y": 101
            }),
        new MapInfoBase(267, <MapInfoModel>{
                "id": 267,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(268, <MapInfoModel>{
                "id": 268,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(269, <MapInfoModel>{
                "id": 269,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(270, <MapInfoModel>{
                "id": 270,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(271, <MapInfoModel>{
                "id": 271,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(272, <MapInfoModel>{
                "id": 272,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(273, <MapInfoModel>{
                "id": 273,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(274, <MapInfoModel>{
                "id": 274,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(275, <MapInfoModel>{
                "id": 275,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(276, <MapInfoModel>{
                "id": 276,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(277, <MapInfoModel>{
                "id": 277,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(278, <MapInfoModel>{
                "id": 278,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(279, <MapInfoModel>{
                "id": 279,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(280, <MapInfoModel>{
                "id": 280,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(281, <MapInfoModel>{
                "id": 281,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(282, <MapInfoModel>{
                "id": 282,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(283, <MapInfoModel>{
                "id": 283,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(284, <MapInfoModel>{
                "id": 284,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(285, <MapInfoModel>{
                "id": 285,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(286, <MapInfoModel>{
                "id": 286,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(287, <MapInfoModel>{
                "id": 287,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(288, <MapInfoModel>{
                "id": 288,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(289, <MapInfoModel>{
                "id": 289,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(290, <MapInfoModel>{
                "id": 290,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(291, <MapInfoModel>{
                "id": 291,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(292, <MapInfoModel>{
                "id": 292,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(293, <MapInfoModel>{
                "id": 293,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(294, <MapInfoModel>{
                "id": 294,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(295, <MapInfoModel>{
                "id": 295,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(296, <MapInfoModel>{
                "id": 296,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(297, <MapInfoModel>{
                "id": 297,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(298, <MapInfoModel>{
                "id": 298,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(299, <MapInfoModel>{
                "id": 299,
                "portalRequirements": [0],
                "maxOnScreen": 0,
                "movementDistance": 999,
                "afkTarget": "Z",
                "afkType": undefined,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(300, <MapInfoModel>{
                "id": 300,
                "portalRequirements": [1, 0],
                "maxOnScreen": 0,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 256,
                "y": 72
            }),
        new MapInfoBase(301, <MapInfoModel>{
                "id": 301,
                "portalRequirements": [100000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "w7a1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 293,
                "y": 86
            }),
        new MapInfoBase(302, <MapInfoModel>{
                "id": 302,
                "portalRequirements": [250000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "w7a2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 215,
                "y": 96
            }),
        new MapInfoBase(303, <MapInfoModel>{
                "id": 303,
                "portalRequirements": [10000000, 1500000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "w7a3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 270,
                "y": 142
            }),
        new MapInfoBase(304, <MapInfoModel>{
                "id": 304,
                "portalRequirements": [5000000],
                "maxOnScreen": 15,
                "movementDistance": 300,
                "afkTarget": "w7a4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 202,
                "y": 141
            }),
        new MapInfoBase(305, <MapInfoModel>{
                "id": 305,
                "portalRequirements": [20000000, 1000000],
                "maxOnScreen": 29,
                "movementDistance": 300,
                "afkTarget": "w7a5",
                "afkType": AFKTypeEnum.Fighting,
                "x": 226,
                "y": 203
            }),
        new MapInfoBase(306, <MapInfoModel>{
                "id": 306,
                "portalRequirements": [0],
                "maxOnScreen": 25,
                "movementDistance": 300,
                "afkTarget": "w7a6",
                "afkType": AFKTypeEnum.Fighting,
                "x": 153,
                "y": 162
            }),
        new MapInfoBase(307, <MapInfoModel>{
                "id": 307,
                "portalRequirements": [250000000, 20000000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "w7a7",
                "afkType": AFKTypeEnum.Fighting,
                "x": 397,
                "y": 148
            }),
        new MapInfoBase(308, <MapInfoModel>{
                "id": 308,
                "portalRequirements": [60000000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "w7a8",
                "afkType": AFKTypeEnum.Fighting,
                "x": 364,
                "y": 118
            }),
        new MapInfoBase(309, <MapInfoModel>{
                "id": 309,
                "portalRequirements": [0],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "w7a9",
                "afkType": AFKTypeEnum.Fighting,
                "x": 357,
                "y": 77
            }),
        new MapInfoBase(310, <MapInfoModel>{
                "id": 310,
                "portalRequirements": [500000000, 75000000],
                "maxOnScreen": 25,
                "movementDistance": 300,
                "afkTarget": "w7a10",
                "afkType": AFKTypeEnum.Fighting,
                "x": 470,
                "y": 105
            }),
        new MapInfoBase(311, <MapInfoModel>{
                "id": 311,
                "portalRequirements": [1000000000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "w7a11",
                "afkType": AFKTypeEnum.Fighting,
                "x": 435,
                "y": 75
            }),
        new MapInfoBase(312, <MapInfoModel>{
                "id": 312,
                "portalRequirements": [0],
                "maxOnScreen": 40,
                "movementDistance": 300,
                "afkTarget": "w7a12",
                "afkType": AFKTypeEnum.Fighting,
                "x": 401,
                "y": 51
            }),
        new MapInfoBase(313, <MapInfoModel>{
                "id": 313,
                "portalRequirements": [0],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(314, <MapInfoModel>{
                "id": 314,
                "portalRequirements": [0],
                "maxOnScreen": 21,
                "movementDistance": 300,
                "afkTarget": "Nothing",
                "afkType": AFKTypeEnum.Nothing,
                "x": 9999,
                "y": 9999
            }),
        new MapInfoBase(315, <MapInfoModel>{
                "id": 315,
                "portalRequirements": [2000000],
                "maxOnScreen": 17,
                "movementDistance": 300,
                "afkTarget": "w7b1",
                "afkType": AFKTypeEnum.Fighting,
                "x": 352,
                "y": 261
            }),
        new MapInfoBase(316, <MapInfoModel>{
                "id": 316,
                "portalRequirements": [6000000],
                "maxOnScreen": 18,
                "movementDistance": 300,
                "afkTarget": "w7b2",
                "afkType": AFKTypeEnum.Fighting,
                "x": 456,
                "y": 241
            }),
        new MapInfoBase(317, <MapInfoModel>{
                "id": 317,
                "portalRequirements": [1000000000, 40000000],
                "maxOnScreen": 23,
                "movementDistance": 300,
                "afkTarget": "w7b3",
                "afkType": AFKTypeEnum.Fighting,
                "x": 560,
                "y": 214
            }),
        new MapInfoBase(318, <MapInfoModel>{
                "id": 318,
                "portalRequirements": [60000000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "w7b4",
                "afkType": AFKTypeEnum.Fighting,
                "x": 619,
                "y": 179
            }),
        new MapInfoBase(319, <MapInfoModel>{
                "id": 319,
                "portalRequirements": [125000000],
                "maxOnScreen": 21,
                "movementDistance": 300,
                "afkTarget": "w7b5",
                "afkType": AFKTypeEnum.Fighting,
                "x": 677,
                "y": 156
            }),
        new MapInfoBase(320, <MapInfoModel>{
                "id": 320,
                "portalRequirements": [250000000],
                "maxOnScreen": 18,
                "movementDistance": 300,
                "afkTarget": "w7b6",
                "afkType": AFKTypeEnum.Fighting,
                "x": 720,
                "y": 128
            }),
        new MapInfoBase(321, <MapInfoModel>{
                "id": 321,
                "portalRequirements": [350000000],
                "maxOnScreen": 19,
                "movementDistance": 300,
                "afkTarget": "w7b7",
                "afkType": AFKTypeEnum.Fighting,
                "x": 792,
                "y": 132
            }),
        new MapInfoBase(322, <MapInfoModel>{
                "id": 322,
                "portalRequirements": [500000000],
                "maxOnScreen": 20,
                "movementDistance": 300,
                "afkTarget": "w7b8",
                "afkType": AFKTypeEnum.Fighting,
                "x": 776,
                "y": 166
            }),
        new MapInfoBase(323, <MapInfoModel>{
                "id": 323,
                "portalRequirements": [750000000],
                "maxOnScreen": 16,
                "movementDistance": 300,
                "afkTarget": "w7b9",
                "afkType": AFKTypeEnum.Fighting,
                "x": 744,
                "y": 192
            }),
        new MapInfoBase(324, <MapInfoModel>{
                "id": 324,
                "portalRequirements": [1000000000],
                "maxOnScreen": 22,
                "movementDistance": 300,
                "afkTarget": "w7b10",
                "afkType": AFKTypeEnum.Fighting,
                "x": 729,
                "y": 213
            }),
        new MapInfoBase(325, <MapInfoModel>{
                "id": 325,
                "portalRequirements": [2000000000],
                "maxOnScreen": 33,
                "movementDistance": 300,
                "afkTarget": "w7b11",
                "afkType": AFKTypeEnum.Fighting,
                "x": 523,
                "y": 201
            }),
        new MapInfoBase(326, <MapInfoModel>{
                "id": 326,
                "portalRequirements": [0],
                "maxOnScreen": 37,
                "movementDistance": 300,
                "afkTarget": "w7b12",
                "afkType": AFKTypeEnum.Fighting,
                "x": 591,
                "y": 238
            })    
]
}
