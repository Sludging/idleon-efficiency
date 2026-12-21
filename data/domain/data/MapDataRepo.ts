import { MapDataModel } from '../model/mapDataModel';
import { MapNameModel } from '../model/mapNameModel';

export class MapDataBase { constructor(public index: number, public data: MapDataModel) { } }



export const initMapDataRepo = () => {
    return [    
        new MapDataBase(0, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandaTown", "name": "Blunder Hills", "id": 0},
                "portalRequirements": [1, 0],
                "x": 562,
                "y": 167
            }),
        new MapDataBase(1, <MapDataModel>{
                "enemy": "mushG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsA", "name": "Spore Meadows", "id": 1},
                "portalRequirements": [21],
                "x": 603,
                "y": 190
            }),
        new MapDataBase(2, <MapDataModel>{
                "enemy": "frogG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsB", "name": "Froggy Fields", "id": 2},
                "portalRequirements": [25],
                "x": 519,
                "y": 211
            }),
        new MapDataBase(3, <MapDataModel>{
                "enemy": "Ore1",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Miningz1", "name": "Firespark Gulch", "id": 3},
                "portalRequirements": [100, 10],
                "x": 381,
                "y": 244
            }),
        new MapDataBase(4, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "PlayerSelect", "name": "PlayerSelect", "id": 4},
                "portalRequirements": [150],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(5, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "PlayerSelect", "name": "PlayerSelect", "id": 5},
                "portalRequirements": [150],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(6, <MapDataModel>{
                "enemy": "Copper",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "MininggA", "name": "Tunnels Entrance", "id": 6},
                "portalRequirements": [10],
                "x": 393,
                "y": 154
            }),
        new MapDataBase(7, <MapDataModel>{
                "enemy": "Iron",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "MininggB", "name": "Freefall Caverns", "id": 7},
                "portalRequirements": [25, 81],
                "x": 293,
                "y": 165
            }),
        new MapDataBase(8, <MapDataModel>{
                "enemy": "poopSmall",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "SewerA", "name": "Ploppy Sewers", "id": 8},
                "portalRequirements": [20000],
                "x": 532,
                "y": 142
            }),
        new MapDataBase(9, <MapDataModel>{
                "enemy": "poopSmall",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "SewerC", "name": "The Office", "id": 9},
                "portalRequirements": [0],
                "x": 470,
                "y": 130
            }),
        new MapDataBase(10, <MapDataModel>{
                "enemy": "Plat",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "MininggC", "name": "The Ol' Straightaway", "id": 10},
                "portalRequirements": [40],
                "x": 345,
                "y": 180
            }),
        new MapDataBase(11, <MapDataModel>{
                "enemy": "Void",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "MininggD", "name": "Echoing Egress", "id": 11},
                "portalRequirements": [50, 60],
                "x": 356,
                "y": 208
            }),
        new MapDataBase(12, <MapDataModel>{
                "enemy": "Starfire",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "MininggE", "name": "Slip Slidy Ledges", "id": 12},
                "portalRequirements": [60],
                "x": 254,
                "y": 223
            }),
        new MapDataBase(13, <MapDataModel>{
                "enemy": "branch",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TreeInteriorA", "name": "The Base Of The Bark", "id": 13},
                "portalRequirements": [2500, 50000],
                "x": 754,
                "y": 204
            }),
        new MapDataBase(14, <MapDataModel>{
                "enemy": "beanG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsC", "name": "Valley Of The Beans", "id": 14},
                "portalRequirements": [50, 2000],
                "x": 637,
                "y": 220
            }),
        new MapDataBase(15, <MapDataModel>{
                "enemy": "ratB",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "SewerB", "name": "Rats Nest", "id": 15},
                "portalRequirements": [35000],
                "x": 501,
                "y": 136
            }),
        new MapDataBase(16, <MapDataModel>{
                "enemy": "slimeG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "JungleA", "name": "Jungle Perimeter", "id": 16},
                "portalRequirements": [60, 3000],
                "x": 707,
                "y": 236
            }),
        new MapDataBase(17, <MapDataModel>{
                "enemy": "mushR",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsD", "name": "Birch Enclave", "id": 17},
                "portalRequirements": [0],
                "x": 672,
                "y": 170
            }),
        new MapDataBase(18, <MapDataModel>{
                "enemy": "acorn",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TreeInteriorB", "name": "Hollowed Trunk", "id": 18},
                "portalRequirements": [5000],
                "x": 765,
                "y": 169
            }),
        new MapDataBase(19, <MapDataModel>{
                "enemy": "snakeG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "JungleB", "name": "Winding Willows", "id": 19},
                "portalRequirements": [90],
                "x": 755,
                "y": 256
            }),
        new MapDataBase(20, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TutorialA", "name": "TutorialA", "id": 20},
                "portalRequirements": [7],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(21, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TutorialB", "name": "TutorialB", "id": 21},
                "portalRequirements": [5],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(22, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TutorialC", "name": "TutorialC", "id": 22},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(23, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TutorialD", "name": "TutorialD", "id": 23},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(24, <MapDataModel>{
                "enemy": "carrotO",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "JungleC", "name": "Vegetable Patch", "id": 24},
                "portalRequirements": [120, 2000],
                "x": 670,
                "y": 269
            }),
        new MapDataBase(25, <MapDataModel>{
                "enemy": "Ore3",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Miningz2", "name": "Astronomer Passageway", "id": 25},
                "portalRequirements": [200],
                "x": 354,
                "y": 258
            }),
        new MapDataBase(26, <MapDataModel>{
                "enemy": "goblinG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "ForestA", "name": "Forest Outskirts", "id": 26},
                "portalRequirements": [130],
                "x": 627,
                "y": 299
            }),
        new MapDataBase(27, <MapDataModel>{
                "enemy": "plank",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "ForestB", "name": "Encroaching Forest Villas", "id": 27},
                "portalRequirements": [30, 4200],
                "x": 545,
                "y": 333
            }),
        new MapDataBase(28, <MapDataModel>{
                "enemy": "frogBIG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "ForestC", "name": "Tucked Away", "id": 28},
                "portalRequirements": [0],
                "x": 530,
                "y": 379
            }),
        new MapDataBase(29, <MapDataModel>{
                "enemy": "plank",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "ForestBOSS", "name": "End Of The Road", "id": 29},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(30, <MapDataModel>{
                "enemy": "acorn",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TreeInteriorD", "name": "The Roots", "id": 30},
                "portalRequirements": [0],
                "x": 793,
                "y": 227
            }),
        new MapDataBase(31, <MapDataModel>{
                "enemy": "mushW",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "TreeInteriorC", "name": "Where the Branches End", "id": 31},
                "portalRequirements": [0],
                "x": 793,
                "y": 130
            }),
        new MapDataBase(32, <MapDataModel>{
                "enemy": "Godshard",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "MininggF", "name": "Motherlode Pit", "id": 32},
                "portalRequirements": [80],
                "x": 318,
                "y": 231
            }),
        new MapDataBase(33, <MapDataModel>{
                "enemy": "Ore5",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Miningz3", "name": "Dwarven Upper Village", "id": 33},
                "portalRequirements": [350],
                "x": 342,
                "y": 278
            }),
        new MapDataBase(34, <MapDataModel>{
                "enemy": "Ore7",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Miningz4", "name": "Dwarven Lower Village", "id": 34},
                "portalRequirements": [500],
                "x": 307,
                "y": 290
            }),
        new MapDataBase(35, <MapDataModel>{
                "enemy": "Ore9",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Miningz5", "name": "Crimsondrop Cave", "id": 35},
                "portalRequirements": [750],
                "x": 305,
                "y": 254
            }),
        new MapDataBase(36, <MapDataModel>{
                "enemy": "frogG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "ColosseumA", "name": "Dewdrop Colosseum", "id": 36},
                "portalRequirements": [0],
                "x": 635,
                "y": 164
            }),
        new MapDataBase(37, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "JungleGAME", "name": "Spike Surprise", "id": 37},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(38, <MapDataModel>{
                "enemy": "poopD",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "SewerD", "name": "Meel's Crypt", "id": 38},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(39, <MapDataModel>{
                "enemy": "frogG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsE", "name": "Grandfrog's Backyard", "id": 39},
                "portalRequirements": [0],
                "x": 488,
                "y": 195
            }),
        new MapDataBase(40, <MapDataModel>{
                "enemy": "frogG",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Dungeon1", "name": "Grandfrog's Gazebo", "id": 40},
                "portalRequirements": [0],
                "x": 518,
                "y": 182
            }),
        new MapDataBase(41, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsF", "name": "Pet Park", "id": 41},
                "portalRequirements": [0],
                "x": 600,
                "y": 152
            }),
        new MapDataBase(42, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsG", "name": "Grand Owl Perch", "id": 42},
                "portalRequirements": [0],
                "x": 662,
                "y": 135
            }),
        new MapDataBase(43, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "GrasslandsH", "name": "The Royal Castle", "id": 43},
                "portalRequirements": [0],
                "x": 300,
                "y": 900
            }),
        new MapDataBase(44, <MapDataModel>{
                "enemy": "Ore11",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Miningz6", "name": "Glistening Gallows", "id": 44},
                "portalRequirements": [1000],
                "x": 264,
                "y": 261
            }),
        new MapDataBase(45, <MapDataModel>{
                "enemy": "Ore13",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Miningz7", "name": "Blunder Mountain Core", "id": 45},
                "portalRequirements": [1500],
                "x": 225,
                "y": 279
            }),
        new MapDataBase(46, <MapDataModel>{
                "enemy": "Z",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 46},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(47, <MapDataModel>{
                "enemy": "Z",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 47},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(48, <MapDataModel>{
                "enemy": "Z",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 48},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(49, <MapDataModel>{
                "enemy": "Z",
                "world": "Blunder Hills",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 49},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(50, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertaTown", "name": "YumYum Grotto", "id": 50},
                "portalRequirements": [1, 0, 0],
                "x": 315,
                "y": 152
            }),
        new MapDataBase(51, <MapDataModel>{
                "enemy": "jarSand",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertCalmA", "name": "Jar Bridge", "id": 51},
                "portalRequirements": [100],
                "x": 388,
                "y": 188
            }),
        new MapDataBase(52, <MapDataModel>{
                "enemy": "mimicA",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertCalmB", "name": "The Mimic Hole", "id": 52},
                "portalRequirements": [120, 1000],
                "x": 429,
                "y": 263
            }),
        new MapDataBase(53, <MapDataModel>{
                "enemy": "crabcake",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertCalmC", "name": "Dessert Dunes", "id": 53},
                "portalRequirements": [150],
                "x": 505,
                "y": 277
            }),
        new MapDataBase(54, <MapDataModel>{
                "enemy": "FishSmall",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zFishingA", "name": "Salty Shores", "id": 54},
                "portalRequirements": [15],
                "x": 230,
                "y": 157
            }),
        new MapDataBase(55, <MapDataModel>{
                "enemy": "FishSmall",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zFishingB", "name": "Faraway Piers", "id": 55},
                "portalRequirements": [30],
                "x": 197,
                "y": 185
            }),
        new MapDataBase(56, <MapDataModel>{
                "enemy": "Filler",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Filler", "name": "Filler", "id": 56},
                "portalRequirements": [30],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(57, <MapDataModel>{
                "enemy": "coconut",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertMildA", "name": "The Grandioso Canyon", "id": 57},
                "portalRequirements": [200],
                "x": 608,
                "y": 273
            }),
        new MapDataBase(58, <MapDataModel>{
                "enemy": "sandcastle",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertMildB", "name": "Shifty Sandbox", "id": 58},
                "portalRequirements": [250],
                "x": 552,
                "y": 233
            }),
        new MapDataBase(59, <MapDataModel>{
                "enemy": "pincermin",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertMildC", "name": "Pincer Plateau", "id": 59},
                "portalRequirements": [300],
                "x": 510,
                "y": 192
            }),
        new MapDataBase(60, <MapDataModel>{
                "enemy": "potato",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertMildD", "name": "Slamabam Straightaway", "id": 60},
                "portalRequirements": [500, 0],
                "x": 490,
                "y": 125
            }),
        new MapDataBase(61, <MapDataModel>{
                "enemy": "FishMed",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zFishingC", "name": "Deepwater Docks", "id": 61},
                "portalRequirements": [30],
                "x": 227,
                "y": 215
            }),
        new MapDataBase(62, <MapDataModel>{
                "enemy": "steak",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertNightA", "name": "The Ring", "id": 62},
                "portalRequirements": [1000],
                "x": 566,
                "y": 130
            }),
        new MapDataBase(63, <MapDataModel>{
                "enemy": "moonman",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertNightB", "name": "Up Up Down Down", "id": 63},
                "portalRequirements": [2000],
                "x": 661,
                "y": 129
            }),
        new MapDataBase(64, <MapDataModel>{
                "enemy": "sandgiant",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertNightC", "name": "Sands of Time", "id": 64},
                "portalRequirements": [3000],
                "x": 740,
                "y": 181
            }),
        new MapDataBase(65, <MapDataModel>{
                "enemy": "snailZ",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertNightD", "name": "Djonnuttown", "id": 65},
                "portalRequirements": [1],
                "x": 732,
                "y": 259
            }),
        new MapDataBase(66, <MapDataModel>{
                "enemy": "snailZ",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertNightZboss", "name": "Efaunt's Tomb", "id": 66},
                "portalRequirements": [0],
                "x": 802,
                "y": 221
            }),
        new MapDataBase(67, <MapDataModel>{
                "enemy": "Bug2",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertCavernA", "name": "Bandit Bob's Hideout", "id": 67},
                "portalRequirements": [0],
                "x": 479,
                "y": 327
            }),
        new MapDataBase(68, <MapDataModel>{
                "enemy": "mimicA",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "ColosseumB", "name": "Sandstone Colosseum", "id": 68},
                "portalRequirements": [0],
                "x": 375,
                "y": 274
            }),
        new MapDataBase(69, <MapDataModel>{
                "enemy": "sandgiant",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertMummy", "name": "Mummy Memorial", "id": 69},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(70, <MapDataModel>{
                "enemy": "mimicA",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertCavernB", "name": "Heaty Hole", "id": 70},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(71, <MapDataModel>{
                "enemy": "mimicA",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Dungeon2", "name": "Gravel Tomb", "id": 71},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(72, <MapDataModel>{
                "enemy": "FishMed",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zFishingD", "name": "YumYum Islands", "id": 72},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(73, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "zDesertCalmD", "name": "The Oasis", "id": 73},
                "portalRequirements": [0],
                "x": 442,
                "y": 208
            }),
        new MapDataBase(74, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 74},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(75, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 75},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(76, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 76},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(77, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 77},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(78, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 78},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(79, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 79},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(80, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 80},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(81, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 81},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(82, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 82},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(83, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 83},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(84, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 84},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(85, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 85},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(86, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 86},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(87, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 87},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(88, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 88},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(89, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 89},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(90, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 90},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(91, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 91},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(92, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 92},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(93, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 93},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(94, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 94},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(95, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 95},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(96, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 96},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(97, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 97},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(98, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 98},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(99, <MapDataModel>{
                "enemy": "Z",
                "world": "Yum-Yum Desert",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 99},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(100, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowaTown", "name": "Frostbite Towndra", "id": 100},
                "portalRequirements": [1, 0],
                "x": 263,
                "y": 327
            }),
        new MapDataBase(101, <MapDataModel>{
                "enemy": "sheep",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowA1", "name": "Steep Sheep Ledge", "id": 101},
                "portalRequirements": [1000],
                "x": 283,
                "y": 275
            }),
        new MapDataBase(102, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowZ1", "name": "Trappers Folley", "id": 102},
                "portalRequirements": [4000],
                "x": 199,
                "y": 265
            }),
        new MapDataBase(103, <MapDataModel>{
                "enemy": "flake",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowA2", "name": "Snowfield Outskirts", "id": 103},
                "portalRequirements": [2000],
                "x": 294,
                "y": 227
            }),
        new MapDataBase(104, <MapDataModel>{
                "enemy": "stache",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowA3", "name": "The Stache Split", "id": 104},
                "portalRequirements": [3000, 100000],
                "x": 363,
                "y": 191
            }),
        new MapDataBase(105, <MapDataModel>{
                "enemy": "bloque",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowB1", "name": "Refrigeration Station", "id": 105},
                "portalRequirements": [4000],
                "x": 426,
                "y": 224
            }),
        new MapDataBase(106, <MapDataModel>{
                "enemy": "mamoth",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowB2", "name": "Mamooooth Mountain", "id": 106},
                "portalRequirements": [6000],
                "x": 484,
                "y": 239
            }),
        new MapDataBase(107, <MapDataModel>{
                "enemy": "snowball",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowB3", "name": "Rollin' Tundra", "id": 107},
                "portalRequirements": [8000],
                "x": 567,
                "y": 259
            }),
        new MapDataBase(108, <MapDataModel>{
                "enemy": "penguin",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowB4", "name": "Signature Slopes", "id": 108},
                "portalRequirements": [11000],
                "x": 683,
                "y": 285
            }),
        new MapDataBase(109, <MapDataModel>{
                "enemy": "thermostat",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowB5", "name": "Thermonuclear Climb", "id": 109},
                "portalRequirements": [15000],
                "x": 684,
                "y": 245
            }),
        new MapDataBase(110, <MapDataModel>{
                "enemy": "glass",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowC1", "name": "Waterlogged Entrance", "id": 110},
                "portalRequirements": [18000],
                "x": 698,
                "y": 208
            }),
        new MapDataBase(111, <MapDataModel>{
                "enemy": "snakeB",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowC2", "name": "Cryo Catacombs", "id": 111},
                "portalRequirements": [22000],
                "x": 661,
                "y": 167
            }),
        new MapDataBase(112, <MapDataModel>{
                "enemy": "speaker",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowC3", "name": "Overpass of Sound", "id": 112},
                "portalRequirements": [35000],
                "x": 611,
                "y": 136
            }),
        new MapDataBase(113, <MapDataModel>{
                "enemy": "eye",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowC4", "name": "Crystal Basecamp", "id": 113},
                "portalRequirements": [120000],
                "x": 670,
                "y": 121
            }),
        new MapDataBase(114, <MapDataModel>{
                "enemy": "eye",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowCBOSS", "name": "Chizoar's Cavern", "id": 114},
                "portalRequirements": [1000],
                "x": 749,
                "y": 126
            }),
        new MapDataBase(115, <MapDataModel>{
                "enemy": "flake",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ColosseumC", "name": "Coldsnap Colosseum", "id": 115},
                "portalRequirements": [1000],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(116, <MapDataModel>{
                "enemy": "ram",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowD1", "name": "Wam Wonderland", "id": 116},
                "portalRequirements": [250000],
                "x": 353,
                "y": 135
            }),
        new MapDataBase(117, <MapDataModel>{
                "enemy": "skele2",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowD2", "name": "Hell Hath Frozen Over", "id": 117},
                "portalRequirements": [0],
                "x": 287,
                "y": 114
            }),
        new MapDataBase(118, <MapDataModel>{
                "enemy": "sheep",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowA4", "name": "Inside the Igloo", "id": 118},
                "portalRequirements": [0],
                "x": 294,
                "y": 348
            }),
        new MapDataBase(119, <MapDataModel>{
                "enemy": "sheep",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Dungeon3", "name": "Igloo's Basement", "id": 119},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(120, <MapDataModel>{
                "enemy": "ram",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "ySnowD3", "name": "Equinox Valley", "id": 120},
                "portalRequirements": [0],
                "x": 310,
                "y": 87
            }),
        new MapDataBase(121, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 121},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(122, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 122},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(123, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 123},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(124, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 124},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(125, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 125},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(126, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 126},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(127, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 127},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(128, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 128},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(129, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 129},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(130, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 130},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(131, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 131},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(132, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 132},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(133, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 133},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(134, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 134},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(135, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 135},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(136, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 136},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(137, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 137},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(138, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 138},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(139, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 139},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(140, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 140},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(141, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 141},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(142, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 142},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(143, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 143},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(144, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 144},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(145, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 145},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(146, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 146},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(147, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 147},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(148, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 148},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(149, <MapDataModel>{
                "enemy": "Z",
                "world": "Frostbite Tundra",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 149},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(150, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceaaTown", "name": "Outer World Town", "id": 150},
                "portalRequirements": [1, 0],
                "x": 760,
                "y": 309
            }),
        new MapDataBase(151, <MapDataModel>{
                "enemy": "mushP",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceA1", "name": "Spaceway Raceway", "id": 151},
                "portalRequirements": [5000],
                "x": 717,
                "y": 243
            }),
        new MapDataBase(152, <MapDataModel>{
                "enemy": "w4a2",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceA2", "name": "TV Outpost", "id": 152},
                "portalRequirements": [12000],
                "x": 651,
                "y": 292
            }),
        new MapDataBase(153, <MapDataModel>{
                "enemy": "w4a3",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceA3", "name": "Donut Drive-In", "id": 153},
                "portalRequirements": [18000],
                "x": 587,
                "y": 344
            }),
        new MapDataBase(154, <MapDataModel>{
                "enemy": "demonP",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceA4", "name": "Outskirts of Fallstar Isle", "id": 154},
                "portalRequirements": [25000],
                "x": 514,
                "y": 272
            }),
        new MapDataBase(155, <MapDataModel>{
                "enemy": "w4b2",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceB1", "name": "Mountainous Deugh", "id": 155},
                "portalRequirements": [40000],
                "x": 394,
                "y": 298
            }),
        new MapDataBase(156, <MapDataModel>{
                "enemy": "w4b1",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceB2", "name": "Wurm Highway", "id": 156},
                "portalRequirements": [60000],
                "x": 287,
                "y": 321
            }),
        new MapDataBase(157, <MapDataModel>{
                "enemy": "w4b3",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceB3", "name": "Jelly Cube Bridge", "id": 157},
                "portalRequirements": [90000],
                "x": 281,
                "y": 234
            }),
        new MapDataBase(158, <MapDataModel>{
                "enemy": "w4b4",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceB4", "name": "Cocoa Tunnel", "id": 158},
                "portalRequirements": [120000],
                "x": 216,
                "y": 158
            }),
        new MapDataBase(159, <MapDataModel>{
                "enemy": "w4b5",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceB5", "name": "Standstill Plains", "id": 159},
                "portalRequirements": [150000],
                "x": 314,
                "y": 151
            }),
        new MapDataBase(160, <MapDataModel>{
                "enemy": "w4c1",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceC1", "name": "Shelled Shores", "id": 160},
                "portalRequirements": [190000],
                "x": 446,
                "y": 149
            }),
        new MapDataBase(161, <MapDataModel>{
                "enemy": "w4c2",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceC2", "name": "The Untraveled Octopath", "id": 161},
                "portalRequirements": [250000],
                "x": 545,
                "y": 142
            }),
        new MapDataBase(162, <MapDataModel>{
                "enemy": "w4c3",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceC3", "name": "Flamboyant Bayou", "id": 162},
                "portalRequirements": [300000],
                "x": 582,
                "y": 70
            }),
        new MapDataBase(163, <MapDataModel>{
                "enemy": "w4c4",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceC4", "name": "Enclave of Eyes", "id": 163},
                "portalRequirements": [350000],
                "x": 686,
                "y": 107
            }),
        new MapDataBase(164, <MapDataModel>{
                "enemy": "mushP",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "ColosseumD", "name": "Astro Colosseum", "id": 164},
                "portalRequirements": [250],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(165, <MapDataModel>{
                "enemy": "w4c4",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceCBOSS", "name": "Enclave a la Troll", "id": 165},
                "portalRequirements": [700],
                "x": 648,
                "y": 173
            }),
        new MapDataBase(166, <MapDataModel>{
                "enemy": "riftAll",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "xSpaceRift", "name": "The Rift", "id": 166},
                "portalRequirements": [100],
                "x": 818,
                "y": 50
            }),
        new MapDataBase(167, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 167},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(168, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 168},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(169, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 169},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(170, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 170},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(171, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 171},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(172, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 172},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(173, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 173},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(174, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 174},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(175, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 175},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(176, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 176},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(177, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 177},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(178, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 178},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(179, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 179},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(180, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 180},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(181, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 181},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(182, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 182},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(183, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 183},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(184, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 184},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(185, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 185},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(186, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 186},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(187, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 187},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(188, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 188},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(189, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 189},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(190, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 190},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(191, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 191},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(192, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 192},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(193, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 193},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(194, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 194},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(195, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 195},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(196, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 196},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(197, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 197},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(198, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 198},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(199, <MapDataModel>{
                "enemy": "Z",
                "world": "Hyperion Nebula",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 199},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(200, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaaTown", "name": "Magma Rivertown", "id": 200},
                "portalRequirements": [1, 0],
                "x": 737,
                "y": 109
            }),
        new MapDataBase(201, <MapDataModel>{
                "enemy": "w5a1",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaA1", "name": "Naut Sake Perimeter", "id": 201},
                "portalRequirements": [15000],
                "x": 691,
                "y": 177
            }),
        new MapDataBase(202, <MapDataModel>{
                "enemy": "w5a2",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaA2", "name": "Niagrilled Falls", "id": 202},
                "portalRequirements": [25000],
                "x": 631,
                "y": 210
            }),
        new MapDataBase(203, <MapDataModel>{
                "enemy": "w5a3",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaA3", "name": "The Killer Roundabout", "id": 203},
                "portalRequirements": [40000],
                "x": 647,
                "y": 263
            }),
        new MapDataBase(204, <MapDataModel>{
                "enemy": "w5a4",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaA4", "name": "Cracker Jack Lake", "id": 204},
                "portalRequirements": [50000],
                "x": 610,
                "y": 297
            }),
        new MapDataBase(205, <MapDataModel>{
                "enemy": "w5a5",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaA5", "name": "The Great Molehill", "id": 205},
                "portalRequirements": [75000],
                "x": 541,
                "y": 292
            }),
        new MapDataBase(206, <MapDataModel>{
                "enemy": "w5b1",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaB1", "name": "Erruption River", "id": 206},
                "portalRequirements": [100000],
                "x": 473,
                "y": 268
            }),
        new MapDataBase(207, <MapDataModel>{
                "enemy": "w5b2",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaB2", "name": "Mount Doomish", "id": 207},
                "portalRequirements": [200000],
                "x": 418,
                "y": 280
            }),
        new MapDataBase(208, <MapDataModel>{
                "enemy": "w5b3",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaB3", "name": "OJ Bay", "id": 208},
                "portalRequirements": [300000],
                "x": 400,
                "y": 243
            }),
        new MapDataBase(209, <MapDataModel>{
                "enemy": "w5b4",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaB4", "name": "Lampar Lake", "id": 209},
                "portalRequirements": [450000],
                "x": 341,
                "y": 264
            }),
        new MapDataBase(210, <MapDataModel>{
                "enemy": "w5b5",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaB5", "name": "Spitfire River", "id": 210},
                "portalRequirements": [600000],
                "x": 290,
                "y": 249
            }),
        new MapDataBase(211, <MapDataModel>{
                "enemy": "w5b6",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaB6", "name": "Miner Mole Outskirts", "id": 211},
                "portalRequirements": [1000000],
                "x": 221,
                "y": 265
            }),
        new MapDataBase(212, <MapDataModel>{
                "enemy": "w5c1",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaC1", "name": "Crawly Catacombs", "id": 212},
                "portalRequirements": [3000000],
                "x": 321,
                "y": 357
            }),
        new MapDataBase(213, <MapDataModel>{
                "enemy": "w5c2",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaC2", "name": "The Worm Nest", "id": 213},
                "portalRequirements": [60000],
                "x": 429,
                "y": 377
            }),
        new MapDataBase(214, <MapDataModel>{
                "enemy": "w5b6",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaCBOSS", "name": "KattleKruk's Volcano", "id": 214},
                "portalRequirements": [100],
                "x": 159,
                "y": 272
            }),
        new MapDataBase(215, <MapDataModel>{
                "enemy": "w5a2",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "ColosseumE", "name": "Molten Colosseum", "id": 215},
                "portalRequirements": [0],
                "x": 617,
                "y": 197
            }),
        new MapDataBase(216, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "wLavaAhole", "name": "The Hole", "id": 216},
                "portalRequirements": [0],
                "x": 819,
                "y": 288
            }),
        new MapDataBase(217, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 217},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(218, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 218},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(219, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 219},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(220, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 220},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(221, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 221},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(222, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 222},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(223, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 223},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(224, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 224},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(225, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 225},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(226, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 226},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(227, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 227},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(228, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 228},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(229, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 229},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(230, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 230},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(231, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 231},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(232, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 232},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(233, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 233},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(234, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 234},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(235, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 235},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(236, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 236},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(237, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 237},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(238, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 238},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(239, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 239},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(240, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 240},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(241, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 241},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(242, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 242},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(243, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 243},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(244, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 244},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(245, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 245},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(246, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 246},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(247, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 247},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(248, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 248},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(249, <MapDataModel>{
                "enemy": "Z",
                "world": "Smolderin' Plateau",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 249},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(250, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritaTown", "name": "Spirit Village", "id": 250},
                "portalRequirements": [1, 0],
                "x": 672,
                "y": 364
            }),
        new MapDataBase(251, <MapDataModel>{
                "enemy": "w6a1",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritA1", "name": "Gooble Goop Creek", "id": 251},
                "portalRequirements": [30000],
                "x": 634,
                "y": 354
            }),
        new MapDataBase(252, <MapDataModel>{
                "enemy": "w6a2",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritA2", "name": "Picnic Bridgeways", "id": 252},
                "portalRequirements": [50000],
                "x": 571,
                "y": 357
            }),
        new MapDataBase(253, <MapDataModel>{
                "enemy": "w6a3",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritA3", "name": "Irrigation Station", "id": 253},
                "portalRequirements": [100000],
                "x": 540,
                "y": 382
            }),
        new MapDataBase(254, <MapDataModel>{
                "enemy": "w6a4",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritA4", "name": "Troll Playground", "id": 254},
                "portalRequirements": [250000],
                "x": 476,
                "y": 385
            }),
        new MapDataBase(255, <MapDataModel>{
                "enemy": "w6a5",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritA5", "name": "Edge of the Valley", "id": 255},
                "portalRequirements": [400000],
                "x": 401,
                "y": 383
            }),
        new MapDataBase(256, <MapDataModel>{
                "enemy": "w6b1",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritB1", "name": "Bamboo Laboredge", "id": 256},
                "portalRequirements": [1100000],
                "x": 245,
                "y": 360
            }),
        new MapDataBase(257, <MapDataModel>{
                "enemy": "w6b2",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritB2", "name": "Lightway Path", "id": 257},
                "portalRequirements": [3200000],
                "x": 329,
                "y": 293
            }),
        new MapDataBase(258, <MapDataModel>{
                "enemy": "w6b3",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritB3", "name": "Troll Broodnest", "id": 258},
                "portalRequirements": [8000000],
                "x": 549,
                "y": 217
            }),
        new MapDataBase(259, <MapDataModel>{
                "enemy": "w6b4",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritB4", "name": "Above the Clouds", "id": 259},
                "portalRequirements": [12000000],
                "x": 656,
                "y": 130
            }),
        new MapDataBase(260, <MapDataModel>{
                "enemy": "w6c1",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritC1", "name": "Sleepy Skyline", "id": 260},
                "portalRequirements": [25000000],
                "x": 457,
                "y": 153
            }),
        new MapDataBase(261, <MapDataModel>{
                "enemy": "w6c2",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritC2", "name": "Dozey Dogpark", "id": 261},
                "portalRequirements": [70000000],
                "x": 323,
                "y": 179
            }),
        new MapDataBase(262, <MapDataModel>{
                "enemy": "w6d1",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritD1", "name": "Yolkrock Basin", "id": 262},
                "portalRequirements": [100000000],
                "x": 218,
                "y": 189
            }),
        new MapDataBase(263, <MapDataModel>{
                "enemy": "w6d2",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritD2", "name": "Chieftain Stairway", "id": 263},
                "portalRequirements": [150000000],
                "x": 165,
                "y": 124
            }),
        new MapDataBase(264, <MapDataModel>{
                "enemy": "w6d3",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritD3", "name": "Emperor's Castle Doorstep", "id": 264},
                "portalRequirements": [100],
                "x": 200,
                "y": 103
            }),
        new MapDataBase(265, <MapDataModel>{
                "enemy": "w6a2",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "ColosseumF", "name": "Whimsical Colosseum", "id": 265},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(266, <MapDataModel>{
                "enemy": "w6d3",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "vSpiritCBOSS", "name": "Emperor's Castle", "id": 266},
                "portalRequirements": [0],
                "x": 238,
                "y": 101
            }),
        new MapDataBase(267, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 267},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(268, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 268},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(269, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 269},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(270, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 270},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(271, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 271},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(272, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 272},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(273, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 273},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(274, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 274},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(275, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 275},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(276, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 276},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(277, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 277},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(278, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 278},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(279, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 279},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(280, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 280},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(281, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 281},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(282, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 282},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(283, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 283},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(284, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 284},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(285, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 285},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(286, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 286},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(287, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 287},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(288, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 288},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(289, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 289},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(290, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 290},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(291, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 291},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(292, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 292},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(293, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 293},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(294, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 294},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(295, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 295},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(296, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 296},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(297, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 297},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(298, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 298},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(299, <MapDataModel>{
                "enemy": "Z",
                "world": "Spirited Valley",
                "map": <MapNameModel>{"intName": "Z", "name": "Z", "id": 299},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(300, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaaTown", "name": "Shimmerfin Grove", "id": 300},
                "portalRequirements": [1, 0],
                "x": 256,
                "y": 72
            }),
        new MapDataBase(301, <MapDataModel>{
                "enemy": "w7a1",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA1", "name": "Refraction Bend", "id": 301},
                "portalRequirements": [100000],
                "x": 293,
                "y": 86
            }),
        new MapDataBase(302, <MapDataModel>{
                "enemy": "w7a2",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA2", "name": "Doodle Reef", "id": 302},
                "portalRequirements": [250000],
                "x": 215,
                "y": 96
            }),
        new MapDataBase(303, <MapDataModel>{
                "enemy": "w7a3",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA3", "name": "Seaweed Street", "id": 303},
                "portalRequirements": [10000000, 1500000],
                "x": 270,
                "y": 142
            }),
        new MapDataBase(304, <MapDataModel>{
                "enemy": "w7a4",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA4", "name": "Barnacle Curb", "id": 304},
                "portalRequirements": [5000000],
                "x": 202,
                "y": 141
            }),
        new MapDataBase(305, <MapDataModel>{
                "enemy": "w7a5",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA5", "name": "Balloon Bay", "id": 305},
                "portalRequirements": [20000000, 1000000],
                "x": 226,
                "y": 203
            }),
        new MapDataBase(306, <MapDataModel>{
                "enemy": "w7a6",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA6", "name": "The Clamworks", "id": 306},
                "portalRequirements": [0],
                "x": 153,
                "y": 162
            }),
        new MapDataBase(307, <MapDataModel>{
                "enemy": "w7a7",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA7", "name": "Plastic Basin", "id": 307},
                "portalRequirements": [250000000, 20000000],
                "x": 397,
                "y": 148
            }),
        new MapDataBase(308, <MapDataModel>{
                "enemy": "w7a8",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA8", "name": "Puffpuff Overpass", "id": 308},
                "portalRequirements": [60000000],
                "x": 364,
                "y": 118
            }),
        new MapDataBase(309, <MapDataModel>{
                "enemy": "w7a9",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA9", "name": "Pinpoint Summit", "id": 309},
                "portalRequirements": [0],
                "x": 357,
                "y": 77
            }),
        new MapDataBase(310, <MapDataModel>{
                "enemy": "w7a10",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA10", "name": "Middle of Nowhere", "id": 310},
                "portalRequirements": [500000000, 75000000],
                "x": 470,
                "y": 105
            }),
        new MapDataBase(311, <MapDataModel>{
                "enemy": "w7a11",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA11", "name": "Coralcave Outskirts", "id": 311},
                "portalRequirements": [1000000000],
                "x": 435,
                "y": 75
            }),
        new MapDataBase(312, <MapDataModel>{
                "enemy": "w7a12",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA12", "name": "Coralcave Perimeter", "id": 312},
                "portalRequirements": [0],
                "x": 401,
                "y": 51
            }),
        new MapDataBase(313, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA13", "name": "Unused", "id": 313},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(314, <MapDataModel>{
                "enemy": "Nothing",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaA14", "name": "Unused", "id": 314},
                "portalRequirements": [0],
                "x": 9999,
                "y": 9999
            }),
        new MapDataBase(315, <MapDataModel>{
                "enemy": "w7b1",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB1", "name": "Deep End of the Koipond", "id": 315},
                "portalRequirements": [2000000],
                "x": 352,
                "y": 261
            }),
        new MapDataBase(316, <MapDataModel>{
                "enemy": "w7b2",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB2", "name": "Minefield", "id": 316},
                "portalRequirements": [6000000],
                "x": 456,
                "y": 241
            }),
        new MapDataBase(317, <MapDataModel>{
                "enemy": "w7b3",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB3", "name": "Pirate Upper Deck", "id": 317},
                "portalRequirements": [1000000000, 40000000],
                "x": 560,
                "y": 214
            }),
        new MapDataBase(318, <MapDataModel>{
                "enemy": "w7b4",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB4", "name": "Sushi Perimeter", "id": 318},
                "portalRequirements": [60000000],
                "x": 619,
                "y": 179
            }),
        new MapDataBase(319, <MapDataModel>{
                "enemy": "w7b5",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB5", "name": "Jellofish Fields", "id": 319},
                "portalRequirements": [125000000],
                "x": 677,
                "y": 156
            }),
        new MapDataBase(320, <MapDataModel>{
                "enemy": "w7b6",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB6", "name": "Where the Kelp Meets Trench", "id": 320},
                "portalRequirements": [250000000],
                "x": 720,
                "y": 128
            }),
        new MapDataBase(321, <MapDataModel>{
                "enemy": "w7b7",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB7", "name": "Trench Precipice", "id": 321},
                "portalRequirements": [350000000],
                "x": 792,
                "y": 132
            }),
        new MapDataBase(322, <MapDataModel>{
                "enemy": "w7b8",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB8", "name": "The Glowing Underbelly", "id": 322},
                "portalRequirements": [500000000],
                "x": 776,
                "y": 166
            }),
        new MapDataBase(323, <MapDataModel>{
                "enemy": "w7b9",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB9", "name": "Ancient Fissure", "id": 323},
                "portalRequirements": [750000000],
                "x": 744,
                "y": 192
            }),
        new MapDataBase(324, <MapDataModel>{
                "enemy": "w7b10",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB10", "name": "Molten Edge", "id": 324},
                "portalRequirements": [1000000000],
                "x": 729,
                "y": 213
            }),
        new MapDataBase(325, <MapDataModel>{
                "enemy": "w7b11",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB11", "name": "Pirate Mess Hall", "id": 325},
                "portalRequirements": [2000000000],
                "x": 523,
                "y": 201
            }),
        new MapDataBase(326, <MapDataModel>{
                "enemy": "w7b12",
                "world": "Shimmerfin Deep",
                "map": <MapNameModel>{"intName": "uAquaB12", "name": "Dreadnaught Chamber", "id": 326},
                "portalRequirements": [0],
                "x": 591,
                "y": 238
            })    
]
}
