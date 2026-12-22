import { CardDataModel } from '../model/cardDataModel';

export class CardDataBase { constructor(public id: string, public data: CardDataModel) { } }



export const initCardRepo = () => {
    return [    
        new CardDataBase("mushG", <CardDataModel>{
                "cardID": "A0",
                "category": "Blunder Hills",
                "perTier": 5,
                "effect": "+{ Base HP",
                "bonus": 12,
                "order": 1
            }),
        new CardDataBase("mushR", <CardDataModel>{
                "cardID": "A1",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{ Base LUK",
                "bonus": 3,
                "order": 2
            }),
        new CardDataBase("frogG", <CardDataModel>{
                "cardID": "A2",
                "category": "Blunder Hills",
                "perTier": 6,
                "effect": "+{ Base MP",
                "bonus": 10,
                "order": 3
            }),
        new CardDataBase("beanG", <CardDataModel>{
                "cardID": "A3",
                "category": "Blunder Hills",
                "perTier": 7,
                "effect": "+{ Base Damage",
                "bonus": 7,
                "order": 4
            }),
        new CardDataBase("slimeG", <CardDataModel>{
                "cardID": "A4",
                "category": "Blunder Hills",
                "perTier": 8,
                "effect": "+{ Base WIS",
                "bonus": 2,
                "order": 5
            }),
        new CardDataBase("snakeG", <CardDataModel>{
                "cardID": "A5",
                "category": "Blunder Hills",
                "perTier": 9,
                "effect": "+{ Move Spd",
                "bonus": 1,
                "order": 6
            }),
        new CardDataBase("carrotO", <CardDataModel>{
                "cardID": "A6",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{ Base AGI",
                "bonus": 2,
                "order": 7
            }),
        new CardDataBase("goblinG", <CardDataModel>{
                "cardID": "A7",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{% Total HP",
                "bonus": 2,
                "order": 8
            }),
        new CardDataBase("plank", <CardDataModel>{
                "cardID": "A8",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{ Base STR",
                "bonus": 2,
                "order": 9
            }),
        new CardDataBase("frogBIG", <CardDataModel>{
                "cardID": "A9",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{% Card Drop Chance",
                "bonus": 5,
                "order": 10
            }),
        new CardDataBase("poopSmall", <CardDataModel>{
                "cardID": "A10",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{% Crystal Mob Spawn Chance",
                "bonus": 10,
                "order": 11
            }),
        new CardDataBase("ratB", <CardDataModel>{
                "cardID": "A11",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{% Critical Chance",
                "bonus": 1,
                "order": 12
            }),
        new CardDataBase("branch", <CardDataModel>{
                "cardID": "A12",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{ Base WIS",
                "bonus": 5,
                "order": 13
            }),
        new CardDataBase("acorn", <CardDataModel>{
                "cardID": "A13",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{% Money from Monsters",
                "bonus": 5,
                "order": 14
            }),
        new CardDataBase("Crystal0", <CardDataModel>{
                "cardID": "A14",
                "category": "Blunder Hills",
                "perTier": 3,
                "effect": "+{% Total Drop Rate",
                "bonus": 5,
                "order": 15
            }),
        new CardDataBase("mushW", <CardDataModel>{
                "cardID": "A16",
                "category": "Blunder Hills",
                "perTier": 10,
                "effect": "+{% Total Accuracy",
                "bonus": 5,
                "order": 16
            }),
        new CardDataBase("jarSand", <CardDataModel>{
                "cardID": "B1",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% EXP Conversion from Talent",
                "bonus": 12,
                "order": 1
            }),
        new CardDataBase("mimicA", <CardDataModel>{
                "cardID": "B2",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% Total Drop Rate",
                "bonus": 2,
                "order": 2
            }),
        new CardDataBase("crabcake", <CardDataModel>{
                "cardID": "B3",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% To not consume Food",
                "bonus": 5,
                "order": 3
            }),
        new CardDataBase("coconut", <CardDataModel>{
                "cardID": "B4",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{ Base AGI",
                "bonus": 5,
                "order": 4
            }),
        new CardDataBase("sandcastle", <CardDataModel>{
                "cardID": "B5",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% Total Accuracy",
                "bonus": 4,
                "order": 5
            }),
        new CardDataBase("pincermin", <CardDataModel>{
                "cardID": "B6",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{ Weapon Power",
                "bonus": 1,
                "order": 6
            }),
        new CardDataBase("potato", <CardDataModel>{
                "cardID": "B7",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% Critical Damage",
                "bonus": 3,
                "order": 7
            }),
        new CardDataBase("steak", <CardDataModel>{
                "cardID": "B8",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{ Base STR",
                "bonus": 5,
                "order": 8
            }),
        new CardDataBase("moonman", <CardDataModel>{
                "cardID": "B9",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% Monster EXP While Active",
                "bonus": 8,
                "order": 9
            }),
        new CardDataBase("sandgiant", <CardDataModel>{
                "cardID": "B10",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% Minimum Damage",
                "bonus": 2,
                "order": 10
            }),
        new CardDataBase("snailZ", <CardDataModel>{
                "cardID": "B11",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{% Card Drop Chance",
                "bonus": 8,
                "order": 11
            }),
        new CardDataBase("shovelR", <CardDataModel>{
                "cardID": "B12",
                "category": "Yum Yum Desert",
                "perTier": 10,
                "effect": "+{ Base LUK",
                "bonus": 6,
                "order": 12
            }),
        new CardDataBase("Crystal1", <CardDataModel>{
                "cardID": "B13",
                "category": "Yum Yum Desert",
                "perTier": 3,
                "effect": "+{% EXP from monsters",
                "bonus": 2,
                "order": 13
            }),
        new CardDataBase("Bandit_Bob", <CardDataModel>{
                "cardID": "B14",
                "category": "Yum Yum Desert",
                "perTier": 1,
                "effect": "+{% Money from Monsters",
                "bonus": 1,
                "order": 14
            }),
        new CardDataBase("Blank", <CardDataModel>{
                "cardID": "A0",
                "category": "Event",
                "perTier": 10,
                "effect": "+{% Base HP",
                "bonus": 3,
                "order": 32
            }),
        new CardDataBase("Copper", <CardDataModel>{
                "cardID": "C1",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{ Base accuracy",
                "bonus": 4,
                "order": 1
            }),
        new CardDataBase("Iron", <CardDataModel>{
                "cardID": "C2",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Total Mining Efficiency",
                "bonus": 5,
                "order": 2
            }),
        new CardDataBase("Gold", <CardDataModel>{
                "cardID": "C3",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Mining EXP",
                "bonus": 5,
                "order": 3
            }),
        new CardDataBase("ForgeA", <CardDataModel>{
                "cardID": "C16",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Smithing EXP (Passive)",
                "bonus": 4,
                "order": 4
            }),
        new CardDataBase("OakTree", <CardDataModel>{
                "cardID": "C4",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{ Base Defence",
                "bonus": 3,
                "order": 5
            }),
        new CardDataBase("BirchTree", <CardDataModel>{
                "cardID": "C5",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Total Choppin Efficiency",
                "bonus": 5,
                "order": 6
            }),
        new CardDataBase("JungleTree", <CardDataModel>{
                "cardID": "C6",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Choppin EXP",
                "bonus": 5,
                "order": 7
            }),
        new CardDataBase("ForestTree", <CardDataModel>{
                "cardID": "C7",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% EXP Conversion from Talent",
                "bonus": 8,
                "order": 8
            }),
        new CardDataBase("Fish1", <CardDataModel>{
                "cardID": "C8",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Total MP",
                "bonus": 3,
                "order": 9
            }),
        new CardDataBase("Fish2", <CardDataModel>{
                "cardID": "C9",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Total Fishing Efficiency",
                "bonus": 5,
                "order": 10
            }),
        new CardDataBase("Fish3", <CardDataModel>{
                "cardID": "C10",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Fishing EXP",
                "bonus": 5,
                "order": 11
            }),
        new CardDataBase("Bug1", <CardDataModel>{
                "cardID": "C11",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Monster EXP While Active",
                "bonus": 4,
                "order": 12
            }),
        new CardDataBase("Bug2", <CardDataModel>{
                "cardID": "C12",
                "category": "Easy Resources",
                "perTier": 10,
                "effect": "+{% Total Catching Efficiency",
                "bonus": 5,
                "order": 13
            }),
        new CardDataBase("Plat", <CardDataModel>{
                "cardID": "D2",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Mining Away Gains",
                "bonus": 2,
                "order": 1
            }),
        new CardDataBase("Dementia", <CardDataModel>{
                "cardID": "D1",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Mining Speed",
                "bonus": 4,
                "order": 2
            }),
        new CardDataBase("Void", <CardDataModel>{
                "cardID": "D3",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Total Mining Efficiency",
                "bonus": 6,
                "order": 3
            }),
        new CardDataBase("Lustre", <CardDataModel>{
                "cardID": "D4",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Mining Speed",
                "bonus": 5,
                "order": 4
            }),
        new CardDataBase("ForgeB", <CardDataModel>{
                "cardID": "D16",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Smithing EXP (Passive)",
                "bonus": 7,
                "order": 5
            }),
        new CardDataBase("PalmTree", <CardDataModel>{
                "cardID": "D7",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Choppin Away Gains",
                "bonus": 2,
                "order": 6
            }),
        new CardDataBase("ToiletTree", <CardDataModel>{
                "cardID": "D5",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Choppin Speed",
                "bonus": 4,
                "order": 7
            }),
        new CardDataBase("StumpTree", <CardDataModel>{
                "cardID": "D6",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Total Accuracy",
                "bonus": 3,
                "order": 8
            }),
        new CardDataBase("SaharanFoal", <CardDataModel>{
                "cardID": "D8",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Choppin Away Gains",
                "bonus": 2.5,
                "order": 9
            }),
        new CardDataBase("Tree7", <CardDataModel>{
                "cardID": "F2",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Choppin Speed",
                "bonus": 6,
                "order": 10
            }),
        new CardDataBase("AlienTree", <CardDataModel>{
                "cardID": "F13",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Total Choppin Efficiency",
                "bonus": 8,
                "order": 11
            }),
        new CardDataBase("Tree8", <CardDataModel>{
                "cardID": "F12",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Choppin Speed",
                "bonus": 7,
                "order": 12
            }),
        new CardDataBase("Fish4", <CardDataModel>{
                "cardID": "D11",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Fishing Away Gains",
                "bonus": 2,
                "order": 13
            }),
        new CardDataBase("Fish5", <CardDataModel>{
                "cardID": "F20",
                "category": "Medium Resources",
                "perTier": 8,
                "effect": "+{% Total Fishing Efficiency",
                "bonus": 8,
                "order": 14
            }),
        new CardDataBase("Fish6", <CardDataModel>{
                "cardID": "F21",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Fishing Speed",
                "bonus": 4,
                "order": 15
            }),
        new CardDataBase("Fish7", <CardDataModel>{
                "cardID": "F22",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Fishing EXP",
                "bonus": 10,
                "order": 16
            }),
        new CardDataBase("Fish8", <CardDataModel>{
                "cardID": "F23",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Fishing Away Gains",
                "bonus": 3,
                "order": 17
            }),
        new CardDataBase("Bug3", <CardDataModel>{
                "cardID": "D10",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Catching EXP",
                "bonus": 5,
                "order": 18
            }),
        new CardDataBase("Bug4", <CardDataModel>{
                "cardID": "D9",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Catching Away Gains",
                "bonus": 2,
                "order": 19
            }),
        new CardDataBase("Bug5", <CardDataModel>{
                "cardID": "F8",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Total Catching Efficiency",
                "bonus": 7,
                "order": 20
            }),
        new CardDataBase("Bug6", <CardDataModel>{
                "cardID": "F9",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Catching Away Gains",
                "bonus": 2.5,
                "order": 21
            }),
        new CardDataBase("Bug7", <CardDataModel>{
                "cardID": "F14",
                "category": "Medium Resources",
                "perTier": 10,
                "effect": "+{% Total Catching Efficiency",
                "bonus": 8,
                "order": 22
            }),
        new CardDataBase("SoulCard1", <CardDataModel>{
                "cardID": "D17",
                "category": "Medium Resources",
                "perTier": 3,
                "effect": "+{% Defence from Equipment",
                "bonus": 3,
                "order": 23
            }),
        new CardDataBase("SoulCard2", <CardDataModel>{
                "cardID": "D18",
                "category": "Medium Resources",
                "perTier": 3,
                "effect": "+{ Starting Pts in Worship",
                "bonus": 4,
                "order": 24
            }),
        new CardDataBase("SoulCard3", <CardDataModel>{
                "cardID": "F3",
                "category": "Medium Resources",
                "perTier": 3,
                "effect": "+{ Starting Pts in Worship",
                "bonus": 6,
                "order": 25
            }),
        new CardDataBase("SoulCard4", <CardDataModel>{
                "cardID": "F10",
                "category": "Medium Resources",
                "perTier": 4,
                "effect": "+{% Max Charge",
                "bonus": 7,
                "order": 26
            }),
        new CardDataBase("CritterCard1", <CardDataModel>{
                "cardID": "D19",
                "category": "Medium Resources",
                "perTier": 4,
                "effect": "+{% Shiny Critter Chance",
                "bonus": 3,
                "order": 27
            }),
        new CardDataBase("CritterCard2", <CardDataModel>{
                "cardID": "D20",
                "category": "Medium Resources",
                "perTier": 4,
                "effect": "+{% Trapping Efficiency",
                "bonus": 5,
                "order": 28
            }),
        new CardDataBase("CritterCard3", <CardDataModel>{
                "cardID": "D21",
                "category": "Medium Resources",
                "perTier": 4,
                "effect": "+{% Trapping EXP",
                "bonus": 5,
                "order": 29
            }),
        new CardDataBase("CritterCard4", <CardDataModel>{
                "cardID": "F4",
                "category": "Medium Resources",
                "perTier": 4,
                "effect": "+{% Shiny Critter Chance",
                "bonus": 5,
                "order": 30
            }),
        new CardDataBase("CritterCard5", <CardDataModel>{
                "cardID": "F5",
                "category": "Medium Resources",
                "perTier": 4,
                "effect": "+{% EXP from monsters",
                "bonus": 1.25,
                "order": 31
            }),
        new CardDataBase("sheep", <CardDataModel>{
                "cardID": "E0",
                "category": "Frostbite Tundra",
                "perTier": 11,
                "effect": "+{% Defence from Equipment",
                "bonus": 3,
                "order": 1
            }),
        new CardDataBase("flake", <CardDataModel>{
                "cardID": "E1",
                "category": "Frostbite Tundra",
                "perTier": 12,
                "effect": "+{ Base STR",
                "bonus": 7,
                "order": 2
            }),
        new CardDataBase("stache", <CardDataModel>{
                "cardID": "E2",
                "category": "Frostbite Tundra",
                "perTier": 13,
                "effect": "+{% Card Drop Chance",
                "bonus": 9,
                "order": 3
            }),
        new CardDataBase("bloque", <CardDataModel>{
                "cardID": "E3",
                "category": "Frostbite Tundra",
                "perTier": 14,
                "effect": "+{ Base AGI",
                "bonus": 7,
                "order": 4
            }),
        new CardDataBase("mamoth", <CardDataModel>{
                "cardID": "E4",
                "category": "Frostbite Tundra",
                "perTier": 15,
                "effect": "+{% Total HP",
                "bonus": 3.5,
                "order": 5
            }),
        new CardDataBase("snowball", <CardDataModel>{
                "cardID": "E5",
                "category": "Frostbite Tundra",
                "perTier": 15,
                "effect": "+{% Total Damage",
                "bonus": 3,
                "order": 6
            }),
        new CardDataBase("penguin", <CardDataModel>{
                "cardID": "E6",
                "category": "Frostbite Tundra",
                "perTier": 15,
                "effect": "+{ Base WIS",
                "bonus": 7,
                "order": 7
            }),
        new CardDataBase("thermostat", <CardDataModel>{
                "cardID": "E7",
                "category": "Frostbite Tundra",
                "perTier": 15,
                "effect": "+{% Critical Damage",
                "bonus": 4,
                "order": 8
            }),
        new CardDataBase("glass", <CardDataModel>{
                "cardID": "E8",
                "category": "Frostbite Tundra",
                "perTier": 17,
                "effect": "+{ Base LUK",
                "bonus": 7,
                "order": 9
            }),
        new CardDataBase("snakeB", <CardDataModel>{
                "cardID": "E9",
                "category": "Frostbite Tundra",
                "perTier": 17,
                "effect": "+{% MP regen rate",
                "bonus": 5,
                "order": 10
            }),
        new CardDataBase("speaker", <CardDataModel>{
                "cardID": "E10",
                "category": "Frostbite Tundra",
                "perTier": 17,
                "effect": "+{% Total Drop Rate",
                "bonus": 3.5,
                "order": 11
            }),
        new CardDataBase("eye", <CardDataModel>{
                "cardID": "E11",
                "category": "Frostbite Tundra",
                "perTier": 17,
                "effect": "+{% Total Accuracy",
                "bonus": 5,
                "order": 12
            }),
        new CardDataBase("ram", <CardDataModel>{
                "cardID": "E14",
                "category": "Frostbite Tundra",
                "perTier": 20,
                "effect": "+{ Weapon Power",
                "bonus": 2,
                "order": 13
            }),
        new CardDataBase("skele", <CardDataModel>{
                "cardID": "E12",
                "category": "Frostbite Tundra",
                "perTier": 15,
                "effect": "+{% Critical Chance",
                "bonus": 1,
                "order": 14
            }),
        new CardDataBase("skele2", <CardDataModel>{
                "cardID": "E13",
                "category": "Frostbite Tundra",
                "perTier": 15,
                "effect": "+{% Total Damage",
                "bonus": 3,
                "order": 15
            }),
        new CardDataBase("Crystal2", <CardDataModel>{
                "cardID": "E15",
                "category": "Frostbite Tundra",
                "perTier": 10,
                "effect": "+{% EXP from monsters",
                "bonus": 3,
                "order": 16
            }),
        new CardDataBase("Starfire", <CardDataModel>{
                "cardID": "F16",
                "category": "Hard Resources",
                "perTier": 12,
                "effect": "+{% Mining EXP",
                "bonus": 8,
                "order": 1
            }),
        new CardDataBase("Dreadlo", <CardDataModel>{
                "cardID": "F29",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Mining Away Gains",
                "bonus": 3,
                "order": 2
            }),
        new CardDataBase("Godshard", <CardDataModel>{
                "cardID": "F39",
                "category": "Hard Resources",
                "perTier": 400,
                "effect": "+{% Forge Cap and SPD (Passive)",
                "bonus": 30,
                "order": 3
            }),
        new CardDataBase("Prehistrium", <CardDataModel>{
                "cardID": "F44",
                "category": "Hard Resources",
                "perTier": 5000,
                "effect": "+{% Mining Away Gains",
                "bonus": 5,
                "order": 4
            }),
        new CardDataBase("Tree9", <CardDataModel>{
                "cardID": "F24",
                "category": "Hard Resources",
                "perTier": 12,
                "effect": "+{% Choppin Away Gains",
                "bonus": 3,
                "order": 5
            }),
        new CardDataBase("Tree10", <CardDataModel>{
                "cardID": "F25",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Choppin Speed",
                "bonus": 8,
                "order": 6
            }),
        new CardDataBase("Tree12", <CardDataModel>{
                "cardID": "F34",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Total Choppin Efficiency",
                "bonus": 10,
                "order": 7
            }),
        new CardDataBase("Tree13", <CardDataModel>{
                "cardID": "F35",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Choppin Away Gains",
                "bonus": 4,
                "order": 8
            }),
        new CardDataBase("Tree14", <CardDataModel>{
                "cardID": "F40",
                "category": "Hard Resources",
                "perTier": 1000,
                "effect": "+{% Choppin Away Gains",
                "bonus": 5,
                "order": 9
            }),
        new CardDataBase("Fish9", <CardDataModel>{
                "cardID": "F30",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Fishing EXP",
                "bonus": 15,
                "order": 10
            }),
        new CardDataBase("Fish10", <CardDataModel>{
                "cardID": "F31",
                "category": "Hard Resources",
                "perTier": 18,
                "effect": "+{% Total Fishing Efficiency",
                "bonus": 12,
                "order": 11
            }),
        new CardDataBase("Fish11", <CardDataModel>{
                "cardID": "F32",
                "category": "Hard Resources",
                "perTier": 24,
                "effect": "+{% Fishing Away Gains",
                "bonus": 3.5,
                "order": 12
            }),
        new CardDataBase("Fish12", <CardDataModel>{
                "cardID": "F33",
                "category": "Hard Resources",
                "perTier": 30,
                "effect": "+{% Fishing Speed",
                "bonus": 7,
                "order": 13
            }),
        new CardDataBase("Bug8", <CardDataModel>{
                "cardID": "F15",
                "category": "Hard Resources",
                "perTier": 10,
                "effect": "+{% Catching Speed",
                "bonus": 4,
                "order": 14
            }),
        new CardDataBase("Bug9", <CardDataModel>{
                "cardID": "F26",
                "category": "Hard Resources",
                "perTier": 12,
                "effect": "+{% Total Catching Efficiency",
                "bonus": 10,
                "order": 15
            }),
        new CardDataBase("Bug10", <CardDataModel>{
                "cardID": "F27",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Catching Away Gains",
                "bonus": 3,
                "order": 16
            }),
        new CardDataBase("Bug12", <CardDataModel>{
                "cardID": "F37",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Total Catching Efficiency",
                "bonus": 5,
                "order": 17
            }),
        new CardDataBase("Bug13", <CardDataModel>{
                "cardID": "F38",
                "category": "Hard Resources",
                "perTier": 15,
                "effect": "+{% Catching Speed",
                "bonus": 5,
                "order": 18
            }),
        new CardDataBase("Bug14", <CardDataModel>{
                "cardID": "F46",
                "category": "Hard Resources",
                "perTier": 1000,
                "effect": "+{% Total Catching Efficiency",
                "bonus": 8,
                "order": 19
            }),
        new CardDataBase("CritterCard6", <CardDataModel>{
                "cardID": "F6",
                "category": "Hard Resources",
                "perTier": 5,
                "effect": "+{% Shiny Critter Chance",
                "bonus": 6,
                "order": 20
            }),
        new CardDataBase("CritterCard7", <CardDataModel>{
                "cardID": "F7",
                "category": "Hard Resources",
                "perTier": 6,
                "effect": "+{% Skill AFK gain rate",
                "bonus": 1,
                "order": 21
            }),
        new CardDataBase("CritterCard8", <CardDataModel>{
                "cardID": "F17",
                "category": "Hard Resources",
                "perTier": 7,
                "effect": "+{% Trapping Efficiency",
                "bonus": 7,
                "order": 22
            }),
        new CardDataBase("CritterCard9", <CardDataModel>{
                "cardID": "F18",
                "category": "Hard Resources",
                "perTier": 9,
                "effect": "+{% Trapping EXP",
                "bonus": 8,
                "order": 23
            }),
        new CardDataBase("CritterCard10", <CardDataModel>{
                "cardID": "F19",
                "category": "Hard Resources",
                "perTier": 12,
                "effect": "+{% Shiny Critter Chance",
                "bonus": 8,
                "order": 24
            }),
        new CardDataBase("CritterCard11", <CardDataModel>{
                "cardID": "F47",
                "category": "Hard Resources",
                "perTier": 50,
                "effect": "+{% Shiny Critter Chance",
                "bonus": 15,
                "order": 25
            }),
        new CardDataBase("SoulCard5", <CardDataModel>{
                "cardID": "F11",
                "category": "Hard Resources",
                "perTier": 5,
                "effect": "+{% Charge Rate",
                "bonus": 5,
                "order": 26
            }),
        new CardDataBase("SoulCard6", <CardDataModel>{
                "cardID": "F28",
                "category": "Hard Resources",
                "perTier": 7,
                "effect": "+{% Max Charge",
                "bonus": 10,
                "order": 27
            }),
        new CardDataBase("SoulCard7", <CardDataModel>{
                "cardID": "F36",
                "category": "Hard Resources",
                "perTier": 7,
                "effect": "+{% Charge Rate",
                "bonus": 7,
                "order": 28
            }),
        new CardDataBase("SoulCard8", <CardDataModel>{
                "cardID": "F45",
                "category": "Hard Resources",
                "perTier": 250,
                "effect": "+{ Starting Pts in Worship",
                "bonus": 50,
                "order": 29
            }),
        new CardDataBase("SpelunkingCard0", <CardDataModel>{
                "cardID": "F41",
                "category": "Hard Resources",
                "perTier": 100,
                "effect": "+{% Spelunking EXP",
                "bonus": 4,
                "order": 30
            }),
        new CardDataBase("SpelunkingCard1", <CardDataModel>{
                "cardID": "F42",
                "category": "Hard Resources",
                "perTier": 300,
                "effect": "+{% Spelunking Efficiency",
                "bonus": 8,
                "order": 31
            }),
        new CardDataBase("SpelunkingCard2", <CardDataModel>{
                "cardID": "F43",
                "category": "Hard Resources",
                "perTier": 3000,
                "effect": "+{% Spelunking AFK Gain",
                "bonus": 2,
                "order": 32
            }),
        new CardDataBase("SpelunkingCard3", <CardDataModel>{
                "cardID": "F48",
                "category": "Hard Resources",
                "perTier": 40000,
                "effect": "+{% Spelunking EXP",
                "bonus": 8,
                "order": 33
            }),
        new CardDataBase("SpelunkingCard4", <CardDataModel>{
                "cardID": "F49",
                "category": "Hard Resources",
                "perTier": 150000,
                "effect": "+{% Spelunking AFK Gain",
                "bonus": 2,
                "order": 34
            }),
        new CardDataBase("SpelunkingCard5", <CardDataModel>{
                "cardID": "F50",
                "category": "Hard Resources",
                "perTier": 2.5e+06,
                "effect": "+{% Spelunking EXP",
                "bonus": 15,
                "order": 35
            }),
        new CardDataBase("SpelunkingCard6", <CardDataModel>{
                "cardID": "F51",
                "category": "Hard Resources",
                "perTier": 4e+06,
                "effect": "+{% Spelunking EXP",
                "bonus": 30,
                "order": 36
            }),
        new CardDataBase("mushP", <CardDataModel>{
                "cardID": "G1",
                "category": "Hyperion Nebula",
                "perTier": 15,
                "effect": "+{% Money from Monsters",
                "bonus": 8,
                "order": 1
            }),
        new CardDataBase("w4a2", <CardDataModel>{
                "cardID": "G2",
                "category": "Hyperion Nebula",
                "perTier": 17,
                "effect": "+{% Breeding EXP (Passive)",
                "bonus": 5,
                "order": 2
            }),
        new CardDataBase("w4a3", <CardDataModel>{
                "cardID": "G3",
                "category": "Hyperion Nebula",
                "perTier": 18,
                "effect": "+{% Defence from Equipment",
                "bonus": 4,
                "order": 3
            }),
        new CardDataBase("demonP", <CardDataModel>{
                "cardID": "G4",
                "category": "Hyperion Nebula",
                "perTier": 19,
                "effect": "+{% Crystal Mob Spawn Chance",
                "bonus": 15,
                "order": 4
            }),
        new CardDataBase("w4b2", <CardDataModel>{
                "cardID": "G6",
                "category": "Hyperion Nebula",
                "perTier": 20,
                "effect": "+{ Star Talent Pts (Passive)",
                "bonus": 5,
                "order": 5
            }),
        new CardDataBase("w4b1", <CardDataModel>{
                "cardID": "G5",
                "category": "Hyperion Nebula",
                "perTier": 21,
                "effect": "+{ Base WIS",
                "bonus": 12,
                "order": 6
            }),
        new CardDataBase("w4b3", <CardDataModel>{
                "cardID": "G7",
                "category": "Hyperion Nebula",
                "perTier": 22,
                "effect": "+{% Lab EXP gain",
                "bonus": 4,
                "order": 7
            }),
        new CardDataBase("w4b4", <CardDataModel>{
                "cardID": "G8",
                "category": "Hyperion Nebula",
                "perTier": 23,
                "effect": "+{ Weapon Power",
                "bonus": 2.5,
                "order": 8
            }),
        new CardDataBase("w4b5", <CardDataModel>{
                "cardID": "G9",
                "category": "Hyperion Nebula",
                "perTier": 24,
                "effect": "+{ Base AGI",
                "bonus": 12,
                "order": 9
            }),
        new CardDataBase("w4c1", <CardDataModel>{
                "cardID": "G10",
                "category": "Hyperion Nebula",
                "perTier": 26,
                "effect": "+{% Multikill per tier",
                "bonus": 1.5,
                "order": 10
            }),
        new CardDataBase("w4c2", <CardDataModel>{
                "cardID": "G11",
                "category": "Hyperion Nebula",
                "perTier": 27,
                "effect": "+{ Base STR",
                "bonus": 12,
                "order": 11
            }),
        new CardDataBase("w4c3", <CardDataModel>{
                "cardID": "G12",
                "category": "Hyperion Nebula",
                "perTier": 28,
                "effect": "+{% Critical Chance (Passive)",
                "bonus": 1.5,
                "order": 12
            }),
        new CardDataBase("w4c4", <CardDataModel>{
                "cardID": "G13",
                "category": "Hyperion Nebula",
                "perTier": 30,
                "effect": "+{% All Stat",
                "bonus": 0.5,
                "order": 13
            }),
        new CardDataBase("Crystal3", <CardDataModel>{
                "cardID": "G14",
                "category": "Hyperion Nebula",
                "perTier": 10,
                "effect": "+px Line Width (Passive)",
                "bonus": 2,
                "order": 14
            }),
        new CardDataBase("w5a1", <CardDataModel>{
                "cardID": "H1",
                "category": "Smolderin' Plateau",
                "perTier": 25,
                "effect": "+{% Multikill per tier",
                "bonus": 2,
                "order": 1
            }),
        new CardDataBase("w5a2", <CardDataModel>{
                "cardID": "H2",
                "category": "Smolderin' Plateau",
                "perTier": 28,
                "effect": "+{% Defence from Equipment",
                "bonus": 5,
                "order": 2
            }),
        new CardDataBase("w5a3", <CardDataModel>{
                "cardID": "H3",
                "category": "Smolderin' Plateau",
                "perTier": 32,
                "effect": "+{% Total Drop Rate",
                "bonus": 6,
                "order": 3
            }),
        new CardDataBase("w5a4", <CardDataModel>{
                "cardID": "H4",
                "category": "Smolderin' Plateau",
                "perTier": 35,
                "effect": "+{% Skill EXP (Passive)",
                "bonus": 5,
                "order": 4
            }),
        new CardDataBase("w5a5", <CardDataModel>{
                "cardID": "H5",
                "category": "Smolderin' Plateau",
                "perTier": 45,
                "effect": "+{% Divinity EXP (Passive)",
                "bonus": 6,
                "order": 5
            }),
        new CardDataBase("w5b1", <CardDataModel>{
                "cardID": "H6",
                "category": "Smolderin' Plateau",
                "perTier": 48,
                "effect": "+{% Money from mobs (Passive)",
                "bonus": 7,
                "order": 6
            }),
        new CardDataBase("w5b2", <CardDataModel>{
                "cardID": "H7",
                "category": "Smolderin' Plateau",
                "perTier": 52,
                "effect": "+{ Weapon Power (Passive)",
                "bonus": 1,
                "order": 7
            }),
        new CardDataBase("w5b3", <CardDataModel>{
                "cardID": "H8",
                "category": "Smolderin' Plateau",
                "perTier": 60,
                "effect": "+{% Total Damage",
                "bonus": 4.5,
                "order": 8
            }),
        new CardDataBase("w5b4", <CardDataModel>{
                "cardID": "H9",
                "category": "Smolderin' Plateau",
                "perTier": 65,
                "effect": "+{% EXP from monsters",
                "bonus": 4,
                "order": 9
            }),
        new CardDataBase("w5b5", <CardDataModel>{
                "cardID": "H10",
                "category": "Smolderin' Plateau",
                "perTier": 70,
                "effect": "+{ Base LUK",
                "bonus": 15,
                "order": 10
            }),
        new CardDataBase("w5b6", <CardDataModel>{
                "cardID": "H11",
                "category": "Smolderin' Plateau",
                "perTier": 75,
                "effect": "+{% Mining Speed",
                "bonus": 6,
                "order": 11
            }),
        new CardDataBase("w5c1", <CardDataModel>{
                "cardID": "H12",
                "category": "Smolderin' Plateau",
                "perTier": 80,
                "effect": "+{% Sailing Speed (Passive)",
                "bonus": 4,
                "order": 12
            }),
        new CardDataBase("w5c2", <CardDataModel>{
                "cardID": "H13",
                "category": "Smolderin' Plateau",
                "perTier": 100,
                "effect": "+{% All Stat",
                "bonus": 1,
                "order": 13
            }),
        new CardDataBase("caveB", <CardDataModel>{
                "cardID": "H15",
                "category": "Smolderin' Plateau",
                "perTier": 5000,
                "effect": "+{% Villager EXP (Passive)",
                "bonus": 4,
                "order": 14
            }),
        new CardDataBase("caveC", <CardDataModel>{
                "cardID": "H16",
                "category": "Smolderin' Plateau",
                "perTier": 10000,
                "effect": "+{% Total Drop Rate (Passive)",
                "bonus": 4,
                "order": 15
            }),
        new CardDataBase("caveD", <CardDataModel>{
                "cardID": "H17",
                "category": "Smolderin' Plateau",
                "perTier": 1e+06,
                "effect": "+{% Total Drop Rate (Passive)",
                "bonus": 6,
                "order": 16
            }),
        new CardDataBase("Crystal4", <CardDataModel>{
                "cardID": "H14",
                "category": "Smolderin' Plateau",
                "perTier": 15,
                "effect": "+{% Skill Efficncy (Passive)",
                "bonus": 3,
                "order": 17
            }),
        new CardDataBase("w6a1", <CardDataModel>{
                "cardID": "I1",
                "category": "Spirited Valley",
                "perTier": 50,
                "effect": "+{% Total Damage",
                "bonus": 5,
                "order": 1
            }),
        new CardDataBase("w6a2", <CardDataModel>{
                "cardID": "I2",
                "category": "Spirited Valley",
                "perTier": 60,
                "effect": "+{% DEF from Equips (Passive)",
                "bonus": 3,
                "order": 2
            }),
        new CardDataBase("w6a3", <CardDataModel>{
                "cardID": "I3",
                "category": "Spirited Valley",
                "perTier": 75,
                "effect": "+{% All Stat",
                "bonus": 1.5,
                "order": 3
            }),
        new CardDataBase("w6a4", <CardDataModel>{
                "cardID": "I4",
                "category": "Spirited Valley",
                "perTier": 85,
                "effect": "+{% Sneaking EXP (Passive)",
                "bonus": 3,
                "order": 4
            }),
        new CardDataBase("w6a5", <CardDataModel>{
                "cardID": "I5",
                "category": "Spirited Valley",
                "perTier": 100,
                "effect": "+{% Multikill per tier",
                "bonus": 3,
                "order": 5
            }),
        new CardDataBase("w6b1", <CardDataModel>{
                "cardID": "I6",
                "category": "Spirited Valley",
                "perTier": 150,
                "effect": "+{% Summoning EXP (Passive)",
                "bonus": 3,
                "order": 6
            }),
        new CardDataBase("w6b2", <CardDataModel>{
                "cardID": "I7",
                "category": "Spirited Valley",
                "perTier": 170,
                "effect": "+{% Farming EXP (Passive)",
                "bonus": 2,
                "order": 7
            }),
        new CardDataBase("w6b3", <CardDataModel>{
                "cardID": "I8",
                "category": "Spirited Valley",
                "perTier": 200,
                "effect": "+{% Skill AFK gain rate",
                "bonus": 2,
                "order": 8
            }),
        new CardDataBase("w6b4", <CardDataModel>{
                "cardID": "I9",
                "category": "Spirited Valley",
                "perTier": 250,
                "effect": "+{% Jade Coin gain (Passive)",
                "bonus": 4,
                "order": 9
            }),
        new CardDataBase("w6c1", <CardDataModel>{
                "cardID": "I10",
                "category": "Spirited Valley",
                "perTier": 400,
                "effect": "+{% Cooking Spd Multi (Passive)",
                "bonus": 5,
                "order": 10
            }),
        new CardDataBase("w6c2", <CardDataModel>{
                "cardID": "I11",
                "category": "Spirited Valley",
                "perTier": 500,
                "effect": "+{ Base LUK",
                "bonus": 20,
                "order": 11
            }),
        new CardDataBase("w6d1", <CardDataModel>{
                "cardID": "I12",
                "category": "Spirited Valley",
                "perTier": 900,
                "effect": "+{% Fighting AFK (Passive)",
                "bonus": 1,
                "order": 12
            }),
        new CardDataBase("w6d2", <CardDataModel>{
                "cardID": "I13",
                "category": "Spirited Valley",
                "perTier": 1300,
                "effect": "+{% Total Drop Rate",
                "bonus": 8,
                "order": 13
            }),
        new CardDataBase("w6d3", <CardDataModel>{
                "cardID": "I14",
                "category": "Spirited Valley",
                "perTier": 2500,
                "effect": "+{% All AFK Gains(Passive)",
                "bonus": 1.5,
                "order": 14
            }),
        new CardDataBase("Crystal5", <CardDataModel>{
                "cardID": "I15",
                "category": "Spirited Valley",
                "perTier": 5000,
                "effect": "+{% Sneaking Stealth (Passive)",
                "bonus": 4,
                "order": 15
            }),
        new CardDataBase("w7a1", <CardDataModel>{
                "cardID": "J1",
                "category": "Shimmerfin Deep",
                "perTier": 5000,
                "effect": "+{% Spelunking Efficiency",
                "bonus": 7,
                "order": 1
            }),
        new CardDataBase("w7a2", <CardDataModel>{
                "cardID": "J2",
                "category": "Shimmerfin Deep",
                "perTier": 7000,
                "effect": "+{% Total Damage Multi",
                "bonus": 3,
                "order": 2
            }),
        new CardDataBase("w7a3", <CardDataModel>{
                "cardID": "J3",
                "category": "Shimmerfin Deep",
                "perTier": 8500,
                "effect": "+{% Class EXP Multi",
                "bonus": 3,
                "order": 3
            }),
        new CardDataBase("w7a4", <CardDataModel>{
                "cardID": "J4",
                "category": "Shimmerfin Deep",
                "perTier": 11000,
                "effect": "+{% Spelunking AFK Gain",
                "bonus": 3,
                "order": 4
            }),
        new CardDataBase("w7a5", <CardDataModel>{
                "cardID": "J5",
                "category": "Shimmerfin Deep",
                "perTier": 15000,
                "effect": "+{% Spelunk POW (Passive)",
                "bonus": 4,
                "order": 5
            }),
        new CardDataBase("w7a6", <CardDataModel>{
                "cardID": "J6",
                "category": "Shimmerfin Deep",
                "perTier": 25000,
                "effect": "+{% Spelunking EXP",
                "bonus": 3,
                "order": 6
            }),
        new CardDataBase("w7a7", <CardDataModel>{
                "cardID": "J7",
                "category": "Shimmerfin Deep",
                "perTier": 35000,
                "effect": "+{% Spelunk Amber (Passive)",
                "bonus": 5,
                "order": 7
            }),
        new CardDataBase("w7a8", <CardDataModel>{
                "cardID": "J8",
                "category": "Shimmerfin Deep",
                "perTier": 65000,
                "effect": "+{% Class EXP Multi",
                "bonus": 3,
                "order": 8
            }),
        new CardDataBase("w7a9", <CardDataModel>{
                "cardID": "J9",
                "category": "Shimmerfin Deep",
                "perTier": 100000,
                "effect": "+{% Daily Coral (Passive)",
                "bonus": 2,
                "order": 9
            }),
        new CardDataBase("w7a10", <CardDataModel>{
                "cardID": "J10",
                "category": "Shimmerfin Deep",
                "perTier": 150000,
                "effect": "+{% Stamina Regen (Passive)",
                "bonus": 2,
                "order": 10
            }),
        new CardDataBase("w7a11", <CardDataModel>{
                "cardID": "J11",
                "category": "Shimmerfin Deep",
                "perTier": 250000,
                "effect": "+{% Gallery Bonus (Passive)",
                "bonus": 1,
                "order": 11
            }),
        new CardDataBase("w7a12", <CardDataModel>{
                "cardID": "J12",
                "category": "Shimmerfin Deep",
                "perTier": 400000,
                "effect": "+{% Drop Rate Multi",
                "bonus": 1,
                "order": 12
            }),
        new CardDataBase("w7b1", <CardDataModel>{
                "cardID": "J13",
                "category": "Shimmerfin Deep",
                "perTier": 100000,
                "effect": "+{% Research EXP (Passive)",
                "bonus": 1,
                "order": 13
            }),
        new CardDataBase("w7b2", <CardDataModel>{
                "cardID": "J14",
                "category": "Shimmerfin Deep",
                "perTier": 300000,
                "effect": "+{% Gaming Bit Multi (Passive)",
                "bonus": 20,
                "order": 14
            }),
        new CardDataBase("w7b3", <CardDataModel>{
                "cardID": "J15",
                "category": "Shimmerfin Deep",
                "perTier": 500000,
                "effect": "+{% Flaggy Rate Multi (Passive)",
                "bonus": 10,
                "order": 15
            }),
        new CardDataBase("w7b4", <CardDataModel>{
                "cardID": "J16",
                "category": "Shimmerfin Deep",
                "perTier": 900000,
                "effect": "+{% Research EXP (Passive)",
                "bonus": 2,
                "order": 16
            }),
        new CardDataBase("w7b5", <CardDataModel>{
                "cardID": "J17",
                "category": "Shimmerfin Deep",
                "perTier": 1.5e+06,
                "effect": "+{% Farming EVO Multi (Passive)",
                "bonus": 50,
                "order": 17
            }),
        new CardDataBase("w7b6", <CardDataModel>{
                "cardID": "J18",
                "category": "Shimmerfin Deep",
                "perTier": 3.5e+06,
                "effect": "+{% Class EXP Multi",
                "bonus": 5,
                "order": 18
            }),
        new CardDataBase("w7b7", <CardDataModel>{
                "cardID": "J19",
                "category": "Shimmerfin Deep",
                "perTier": 6e+06,
                "effect": "+{% Drop Rate Multi",
                "bonus": 1,
                "order": 19
            }),
        new CardDataBase("w7b8", <CardDataModel>{
                "cardID": "J20",
                "category": "Shimmerfin Deep",
                "perTier": 1e+07,
                "effect": "+{% Research EXP (Passive)",
                "bonus": 3,
                "order": 20
            }),
        new CardDataBase("w7b9", <CardDataModel>{
                "cardID": "J21",
                "category": "Shimmerfin Deep",
                "perTier": 2e+07,
                "effect": "+{% Drop Rate Multi",
                "bonus": 1,
                "order": 21
            }),
        new CardDataBase("w7b10", <CardDataModel>{
                "cardID": "J22",
                "category": "Shimmerfin Deep",
                "perTier": 3e+07,
                "effect": "+{% Lumi Hourly Gains (Passive)",
                "bonus": 5,
                "order": 22
            }),
        new CardDataBase("w7b11", <CardDataModel>{
                "cardID": "J23",
                "category": "Shimmerfin Deep",
                "perTier": 2e+07,
                "effect": "+{% Research AFK gain (Passive)",
                "bonus": 1,
                "order": 23
            }),
        new CardDataBase("w7b12", <CardDataModel>{
                "cardID": "J24",
                "category": "Shimmerfin Deep",
                "perTier": 4e+07,
                "effect": "+{% Spelunk Amber (Passive)",
                "bonus": 10,
                "order": 24
            }),
        new CardDataBase("Crystal6", <CardDataModel>{
                "cardID": "J99",
                "category": "Shimmerfin Deep",
                "perTier": 2.5e+06,
                "effect": "+{% Damage Multi (Passive)",
                "bonus": 1.5,
                "order": 25
            }),
        new CardDataBase("Ore1", <CardDataModel>{
                "cardID": "K1",
                "category": "Extreme Resources",
                "perTier": 10000,
                "effect": "+{% Mining Effncy Multi (Passive)",
                "bonus": 25,
                "order": 1
            }),
        new CardDataBase("Ore2", <CardDataModel>{
                "cardID": "K2",
                "category": "Extreme Resources",
                "perTier": 20000,
                "effect": "+{% Mining EXP Multi (Passive)",
                "bonus": 80,
                "order": 2
            }),
        new CardDataBase("Ore3", <CardDataModel>{
                "cardID": "K3",
                "category": "Extreme Resources",
                "perTier": 50000,
                "effect": "+{% Mining Effncy Multi (Passive)",
                "bonus": 50,
                "order": 3
            }),
        new CardDataBase("Ore4", <CardDataModel>{
                "cardID": "K4",
                "category": "Extreme Resources",
                "perTier": 100000,
                "effect": "+{% Multi Ore Drop (Passive)",
                "bonus": 5,
                "order": 4
            }),
        new CardDataBase("Ore5", <CardDataModel>{
                "cardID": "K5",
                "category": "Extreme Resources",
                "perTier": 200000,
                "effect": "+{% Mining EXP Multi (Passive)",
                "bonus": 150,
                "order": 5
            }),
        new CardDataBase("Ore6", <CardDataModel>{
                "cardID": "K6",
                "category": "Extreme Resources",
                "perTier": 350000,
                "effect": "+{% Mining Effncy Multi (Passive)",
                "bonus": 75,
                "order": 6
            }),
        new CardDataBase("Ore7", <CardDataModel>{
                "cardID": "K7",
                "category": "Extreme Resources",
                "perTier": 500000,
                "effect": "+{% Mining Effncy Multi (Passive)",
                "bonus": 100,
                "order": 7
            }),
        new CardDataBase("Ore8", <CardDataModel>{
                "cardID": "K8",
                "category": "Extreme Resources",
                "perTier": 1e+06,
                "effect": "+{% Mining EXP Multi (Passive)",
                "bonus": 250,
                "order": 8
            }),
        new CardDataBase("Ore9", <CardDataModel>{
                "cardID": "K9",
                "category": "Extreme Resources",
                "perTier": 2e+06,
                "effect": "+{% Multi Ore Drop (Passive)",
                "bonus": 7,
                "order": 9
            }),
        new CardDataBase("Ore10", <CardDataModel>{
                "cardID": "K10",
                "category": "Extreme Resources",
                "perTier": 2.5e+06,
                "effect": "+{% Mining EXP Multi (Passive)",
                "bonus": 300,
                "order": 10
            }),
        new CardDataBase("Ore11", <CardDataModel>{
                "cardID": "K11",
                "category": "Extreme Resources",
                "perTier": 5e+06,
                "effect": "+{% Mining Effncy Multi (Passive)",
                "bonus": 150,
                "order": 11
            }),
        new CardDataBase("Ore12", <CardDataModel>{
                "cardID": "K12",
                "category": "Extreme Resources",
                "perTier": 1e+07,
                "effect": "+{% Mining EXP Multi (Passive)",
                "bonus": 500,
                "order": 12
            }),
        new CardDataBase("Ore13", <CardDataModel>{
                "cardID": "K13",
                "category": "Extreme Resources",
                "perTier": 2e+07,
                "effect": "+{% Mining Effncy Multi (Passive)",
                "bonus": 200,
                "order": 13
            }),
        new CardDataBase("Ore14", <CardDataModel>{
                "cardID": "K14",
                "category": "Extreme Resources",
                "perTier": 3.5e+07,
                "effect": "+{% Multi Ore Drop (Passive)",
                "bonus": 18,
                "order": 14
            }),
        new CardDataBase("frogP", <CardDataModel>{
                "cardID": "X0",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{ Base Dungeon MP",
                "bonus": 2,
                "order": 1
            }),
        new CardDataBase("frogD", <CardDataModel>{
                "cardID": "X1",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{% Block Chance",
                "bonus": 2,
                "order": 2
            }),
        new CardDataBase("frogY", <CardDataModel>{
                "cardID": "X2",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{ Base Dungeon Damage",
                "bonus": 1.5,
                "order": 3
            }),
        new CardDataBase("frogR", <CardDataModel>{
                "cardID": "X14",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{% Dungeon Card Chance",
                "bonus": 6,
                "order": 4
            }),
        new CardDataBase("frogW", <CardDataModel>{
                "cardID": "X15",
                "category": "Dungeons",
                "perTier": 3,
                "effect": "+{% Dungeon Credits",
                "bonus": 2.5,
                "order": 5
            }),
        new CardDataBase("frogGG", <CardDataModel>{
                "cardID": "X22",
                "category": "Dungeons",
                "perTier": 5,
                "effect": "{% to start with RNG orb (Passive)",
                "bonus": 20,
                "order": 6
            }),
        new CardDataBase("frogGR", <CardDataModel>{
                "cardID": "X3",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "{% to start with RNG orb (Passive)",
                "bonus": 15,
                "order": 7
            }),
        new CardDataBase("frogGR2", <CardDataModel>{
                "cardID": "X4",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{% Dungeon Flurbos",
                "bonus": 4,
                "order": 8
            }),
        new CardDataBase("frogGR3", <CardDataModel>{
                "cardID": "X5",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{% Dungeon Credits",
                "bonus": 5,
                "order": 9
            }),
        new CardDataBase("frogGR4", <CardDataModel>{
                "cardID": "X21",
                "category": "Dungeons",
                "perTier": 1,
                "effect": "+{% Dungeon Move Speed",
                "bonus": 7,
                "order": 10
            }),
        new CardDataBase("target", <CardDataModel>{
                "cardID": "X6",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{ Base Dungeon HP",
                "bonus": 2,
                "order": 11
            }),
        new CardDataBase("rocky", <CardDataModel>{
                "cardID": "X7",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{% Dungeon Card Chance",
                "bonus": 8,
                "order": 12
            }),
        new CardDataBase("steakR", <CardDataModel>{
                "cardID": "X9",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{% Dungeon Money",
                "bonus": 6,
                "order": 13
            }),
        new CardDataBase("totem", <CardDataModel>{
                "cardID": "X16",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{% RNG item rarity",
                "bonus": 10,
                "order": 14
            }),
        new CardDataBase("cactus", <CardDataModel>{
                "cardID": "X8",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{% Dungeon Boss Dmg",
                "bonus": 3,
                "order": 15
            }),
        new CardDataBase("potatoB", <CardDataModel>{
                "cardID": "X10",
                "category": "Dungeons",
                "perTier": 5,
                "effect": "+{% Dungeon MP regen",
                "bonus": 5,
                "order": 16
            }),
        new CardDataBase("snakeZ", <CardDataModel>{
                "cardID": "X11",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{% Dungeon Drop Rate",
                "bonus": 4,
                "order": 17
            }),
        new CardDataBase("snakeZ2", <CardDataModel>{
                "cardID": "X12",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{% Total Dungeon Dmg",
                "bonus": 5,
                "order": 18
            }),
        new CardDataBase("snakeZ3", <CardDataModel>{
                "cardID": "X13",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{% Dungeon Flurbos",
                "bonus": 5,
                "order": 19
            }),
        new CardDataBase("iceknight", <CardDataModel>{
                "cardID": "X17",
                "category": "Dungeons",
                "perTier": 8,
                "effect": "+{% Dungeon MP regen",
                "bonus": 8,
                "order": 20
            }),
        new CardDataBase("iceBossZ", <CardDataModel>{
                "cardID": "X18",
                "category": "Dungeons",
                "perTier": 2,
                "effect": "+{% Dungeon Card Chance",
                "bonus": 15,
                "order": 21
            }),
        new CardDataBase("iceBossZ2", <CardDataModel>{
                "cardID": "X19",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{% Dungeon Credits",
                "bonus": 8,
                "order": 22
            }),
        new CardDataBase("iceBossZ3", <CardDataModel>{
                "cardID": "X20",
                "category": "Dungeons",
                "perTier": 1.5,
                "effect": "+{% Total Dungeon Dmg",
                "bonus": 8,
                "order": 23
            }),
        new CardDataBase("slimeB", <CardDataModel>{
                "cardID": "Z26",
                "category": "Bosses",
                "perTier": 2,
                "effect": "+{ Weapon Power",
                "bonus": 2,
                "order": 1
            }),
        new CardDataBase("babayaga", <CardDataModel>{
                "cardID": "Z0",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Money from Monsters",
                "bonus": 10,
                "order": 2
            }),
        new CardDataBase("poopBig", <CardDataModel>{
                "cardID": "Z1",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Total Damage",
                "bonus": 5,
                "order": 3
            }),
        new CardDataBase("poopD", <CardDataModel>{
                "cardID": "A15",
                "category": "Bosses",
                "perTier": 1,
                "effect": "+{% Fighting AFK gain rate",
                "bonus": 1,
                "order": 4
            }),
        new CardDataBase("wolfA", <CardDataModel>{
                "cardID": "Z2",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Skill AFK gain rate",
                "bonus": 2.5,
                "order": 5
            }),
        new CardDataBase("wolfB", <CardDataModel>{
                "cardID": "Z4",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Fighting AFK gain rate",
                "bonus": 2.5,
                "order": 6
            }),
        new CardDataBase("wolfC", <CardDataModel>{
                "cardID": "Z14",
                "category": "Bosses",
                "perTier": 10,
                "effect": "+{ Weapon Power",
                "bonus": 3,
                "order": 7
            }),
        new CardDataBase("babaHour", <CardDataModel>{
                "cardID": "Z5",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Double AFK claim chance",
                "bonus": 3,
                "order": 8
            }),
        new CardDataBase("babaMummy", <CardDataModel>{
                "cardID": "Z6",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Total Drop Rate",
                "bonus": 6,
                "order": 9
            }),
        new CardDataBase("Boss2A", <CardDataModel>{
                "cardID": "Z3",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% EXP from monsters",
                "bonus": 5,
                "order": 10
            }),
        new CardDataBase("Boss2B", <CardDataModel>{
                "cardID": "Z7",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Skill EXP",
                "bonus": 3.75,
                "order": 11
            }),
        new CardDataBase("Boss2C", <CardDataModel>{
                "cardID": "Z15",
                "category": "Bosses",
                "perTier": 11,
                "effect": "+{ Star Talent Pts (Passive)",
                "bonus": 15,
                "order": 12
            }),
        new CardDataBase("mini3a", <CardDataModel>{
                "cardID": "Z12",
                "category": "Bosses",
                "perTier": 5,
                "effect": "+{% Money from Monsters",
                "bonus": 12,
                "order": 13
            }),
        new CardDataBase("Boss3A", <CardDataModel>{
                "cardID": "Z8",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Cog Build Spd (Passive)",
                "bonus": 8,
                "order": 14
            }),
        new CardDataBase("Boss3B", <CardDataModel>{
                "cardID": "Z9",
                "category": "Bosses",
                "perTier": 1.5,
                "effect": "+{% Shrine Effects (Passive)",
                "bonus": 5,
                "order": 15
            }),
        new CardDataBase("Boss3C", <CardDataModel>{
                "cardID": "Z16",
                "category": "Bosses",
                "perTier": 12,
                "effect": "+{% All Stat",
                "bonus": 1.5,
                "order": 16
            }),
        new CardDataBase("mini4a", <CardDataModel>{
                "cardID": "Z13",
                "category": "Bosses",
                "perTier": 5,
                "effect": "+{% Cooking EXP gain",
                "bonus": 6,
                "order": 17
            }),
        new CardDataBase("Boss4A", <CardDataModel>{
                "cardID": "Z10",
                "category": "Bosses",
                "perTier": 2,
                "effect": "+{% Kitchen Speed (Passive)",
                "bonus": 6,
                "order": 18
            }),
        new CardDataBase("Boss4B", <CardDataModel>{
                "cardID": "Z11",
                "category": "Bosses",
                "perTier": 2,
                "effect": "+{% All Skill Efficiency",
                "bonus": 10,
                "order": 19
            }),
        new CardDataBase("Boss4C", <CardDataModel>{
                "cardID": "Z17",
                "category": "Bosses",
                "perTier": 4,
                "effect": "+{% Total Damage",
                "bonus": 7,
                "order": 20
            }),
        new CardDataBase("mini5a", <CardDataModel>{
                "cardID": "Z24",
                "category": "Bosses",
                "perTier": 4,
                "effect": "+{% Total Drop Rate (Passive)",
                "bonus": 1.5,
                "order": 21
            }),
        new CardDataBase("Boss5A", <CardDataModel>{
                "cardID": "Z18",
                "category": "Bosses",
                "perTier": 3,
                "effect": "+{% Sailing Speed (Passive)",
                "bonus": 6,
                "order": 22
            }),
        new CardDataBase("Boss5B", <CardDataModel>{
                "cardID": "Z19",
                "category": "Bosses",
                "perTier": 4,
                "effect": "+{% EXP from monsters",
                "bonus": 8,
                "order": 23
            }),
        new CardDataBase("Boss5C", <CardDataModel>{
                "cardID": "Z20",
                "category": "Bosses",
                "perTier": 5,
                "effect": "+{% Money from Monsters",
                "bonus": 18,
                "order": 24
            }),
        new CardDataBase("mini6a", <CardDataModel>{
                "cardID": "Z25",
                "category": "Bosses",
                "perTier": 5,
                "effect": "+{% Fighting AFK gain rate",
                "bonus": 2.5,
                "order": 25
            }),
        new CardDataBase("Boss6A", <CardDataModel>{
                "cardID": "Z21",
                "category": "Bosses",
                "perTier": 6,
                "effect": "+{% Total Drop Rate",
                "bonus": 12,
                "order": 26
            }),
        new CardDataBase("Boss6B", <CardDataModel>{
                "cardID": "Z22",
                "category": "Bosses",
                "perTier": 9,
                "effect": "+{% Total Damage Multi",
                "bonus": 8,
                "order": 27
            }),
        new CardDataBase("Boss6C", <CardDataModel>{
                "cardID": "Z23",
                "category": "Bosses",
                "perTier": 13,
                "effect": "+{% Multikill per tier",
                "bonus": 20,
                "order": 28
            }),
        new CardDataBase("fm_rat", <CardDataModel>{
                "cardID": "Z27",
                "category": "Bosses",
                "perTier": 1e+08,
                "effect": "+{% Masterclass Drops (Passive)",
                "bonus": 1,
                "order": 29
            }),
        new CardDataBase("ghost", <CardDataModel>{
                "cardID": "Y0",
                "category": "Event",
                "perTier": 2,
                "effect": "+{% Monster EXP While Active",
                "bonus": 3,
                "order": 1
            }),
        new CardDataBase("xmasEvent", <CardDataModel>{
                "cardID": "Y1",
                "category": "Event",
                "perTier": 1.5,
                "effect": "+{% Total Drop Rate",
                "bonus": 3,
                "order": 2
            }),
        new CardDataBase("xmasEvent2", <CardDataModel>{
                "cardID": "Y2",
                "category": "Event",
                "perTier": 1.5,
                "effect": "+{% Money from Monsters",
                "bonus": 3,
                "order": 3
            }),
        new CardDataBase("slimeR", <CardDataModel>{
                "cardID": "Y3",
                "category": "Event",
                "perTier": 2,
                "effect": "+{% Defence from Equipment",
                "bonus": 3,
                "order": 4
            }),
        new CardDataBase("loveEvent", <CardDataModel>{
                "cardID": "Y4",
                "category": "Event",
                "perTier": 1.5,
                "effect": "+{% Total HP",
                "bonus": 5,
                "order": 5
            }),
        new CardDataBase("loveEvent2", <CardDataModel>{
                "cardID": "Y5",
                "category": "Event",
                "perTier": 1.5,
                "effect": "+{% Boost Food Effect",
                "bonus": 4,
                "order": 6
            }),
        new CardDataBase("loveEvent3", <CardDataModel>{
                "cardID": "Y15",
                "category": "Event",
                "perTier": 1.5,
                "effect": "+{% EXP from monsters",
                "bonus": 3,
                "order": 7
            }),
        new CardDataBase("sheepB", <CardDataModel>{
                "cardID": "Y6",
                "category": "Event",
                "perTier": 3,
                "effect": "+{% MP regen rate",
                "bonus": 3,
                "order": 8
            }),
        new CardDataBase("snakeY", <CardDataModel>{
                "cardID": "Y7",
                "category": "Event",
                "perTier": 3,
                "effect": "+{ Base LUK",
                "bonus": 3,
                "order": 9
            }),
        new CardDataBase("EasterEvent1", <CardDataModel>{
                "cardID": "Y8",
                "category": "Event",
                "perTier": 1.5,
                "effect": "+{% Card Drop Chance",
                "bonus": 1,
                "order": 10
            }),
        new CardDataBase("EasterEvent2", <CardDataModel>{
                "cardID": "Y9",
                "category": "Event",
                "perTier": 1.5,
                "effect": "+{% Critical Damage",
                "bonus": 1,
                "order": 11
            }),
        new CardDataBase("shovelY", <CardDataModel>{
                "cardID": "Y13",
                "category": "Event",
                "perTier": 4,
                "effect": "+{ Base Defence",
                "bonus": 2,
                "order": 12
            }),
        new CardDataBase("crabcakeB", <CardDataModel>{
                "cardID": "Y10",
                "category": "Event",
                "perTier": 4,
                "effect": "+{% Total Drop Rate",
                "bonus": 3,
                "order": 13
            }),
        new CardDataBase("SummerEvent1", <CardDataModel>{
                "cardID": "Y11",
                "category": "Event",
                "perTier": 8,
                "effect": "+{% Fishing Away Gains",
                "bonus": 1,
                "order": 14
            }),
        new CardDataBase("SummerEvent2", <CardDataModel>{
                "cardID": "Y12",
                "category": "Event",
                "perTier": 8,
                "effect": "+{% Catching EXP",
                "bonus": 4,
                "order": 15
            }),
        new CardDataBase("xmasEvent3", <CardDataModel>{
                "cardID": "Y14",
                "category": "Event",
                "perTier": 1,
                "effect": "+{% Defence from Equipment",
                "bonus": 3,
                "order": 16
            }),
        new CardDataBase("springEvent1", <CardDataModel>{
                "cardID": "Y16",
                "category": "Event",
                "perTier": 1,
                "effect": "+{% Class EXP (Passive)",
                "bonus": 2,
                "order": 17
            }),
        new CardDataBase("springEvent2", <CardDataModel>{
                "cardID": "Y17",
                "category": "Event",
                "perTier": 1,
                "effect": "+{% All Skill EXP (Passive)",
                "bonus": 2,
                "order": 18
            }),
        new CardDataBase("fallEvent1", <CardDataModel>{
                "cardID": "Y18",
                "category": "Event",
                "perTier": 3,
                "effect": "+{ Star Talent Pts (Passive)",
                "bonus": 4,
                "order": 19
            }),
        new CardDataBase("anni4Event1", <CardDataModel>{
                "cardID": "Y19",
                "category": "Event",
                "perTier": 4,
                "effect": "+{% Drop Rate (Passive)",
                "bonus": 2,
                "order": 20
            }),
        new CardDataBase("cropfallEvent1", <CardDataModel>{
                "cardID": "Y20",
                "category": "Event",
                "perTier": 6,
                "effect": "+{% Gold Food Effect (Passive)",
                "bonus": 4,
                "order": 21
            }),
        new CardDataBase("xmasEvent4", <CardDataModel>{
                "cardID": "Y21",
                "category": "Event",
                "perTier": 1,
                "effect": "+{% Catching Away Gains",
                "bonus": 2,
                "order": 22
            }),
        new CardDataBase("luckEvent1", <CardDataModel>{
                "cardID": "Y22",
                "category": "Event",
                "perTier": 5,
                "effect": "+{% Drop Rate (Passive)",
                "bonus": 3,
                "order": 23
            }),
        new CardDataBase("luckEvent2", <CardDataModel>{
                "cardID": "Y23",
                "category": "Event",
                "perTier": 5,
                "effect": "+{% Money from Monsters",
                "bonus": 4,
                "order": 24
            }),
        new CardDataBase("anni5Event1", <CardDataModel>{
                "cardID": "Y24",
                "category": "Event",
                "perTier": 6,
                "effect": "+{% Gold Food Effect (Passive)",
                "bonus": 5,
                "order": 25
            }),
        new CardDataBase("fallEvent2", <CardDataModel>{
                "cardID": "Y25",
                "category": "Event",
                "perTier": 5,
                "effect": "+{% Total Damage (Passive)",
                "bonus": 1,
                "order": 26
            }),
        new CardDataBase("xmasEvent5", <CardDataModel>{
                "cardID": "Y26",
                "category": "Event",
                "perTier": 6,
                "effect": "+{% Class EXP (Passive)",
                "bonus": 2,
                "order": 27
            })    
]
}
