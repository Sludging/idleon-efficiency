import { EventShopBonusModel } from '../model/eventShopBonusModel';

export class EventShopBonusBase { constructor(public index: number, public data: EventShopBonusModel) { } }



export const initEventShopBonusRepo = () => {
    return [    
        new EventShopBonusBase(0, <EventShopBonusModel>{
                "name": "Golden Tome",
                "desc": "Adds a new DMG Multi bonus type to the Tome in World 4",
                "price": 35
            }),
        new EventShopBonusBase(1, <EventShopBonusModel>{
                "name": "Stamp Stack",
                "desc": "Get +3 Stamp LVs every day for a random Stamp",
                "price": 30
            }),
        new EventShopBonusBase(2, <EventShopBonusModel>{
                "name": "Bubble Broth",
                "desc": "Get +5 LVs for a random Alchemy Bubble every day",
                "price": 20
            }),
        new EventShopBonusBase(3, <EventShopBonusModel>{
                "name": "Equinox Enhancement",
                "desc": "Get 1.5x faster Bar Fill Rate in Equinox Valley in World 3",
                "price": 15
            }),
        new EventShopBonusBase(4, <EventShopBonusModel>{
                "name": "Supreme Wiring",
                "desc": "+2% Printer Output per day, taking new sample resets this",
                "price": 45
            }),
        new EventShopBonusBase(5, <EventShopBonusModel>{
                "name": "Sleepy Joe Armstrong",
                "desc": "+20% AFK Gains for all things IdleOn related",
                "price": 25
            }),
        new EventShopBonusBase(6, <EventShopBonusModel>{
                "name": "Village Encouragement",
                "desc": "All Villagers in World 5 Camp get 1.25x EXP Gain",
                "price": 40
            }),
        new EventShopBonusBase(7, <EventShopBonusModel>{
                "name": "Gilded Vote Button",
                "desc": "Get +17% higher Ballot Bonus Multi from Voting",
                "price": 35
            }),
        new EventShopBonusBase(8, <EventShopBonusModel>{
                "name": "Extra Page",
                "desc": "Get +1 more Filter Page. Find it on the left side of Cards",
                "price": 20
            }),
        new EventShopBonusBase(9, <EventShopBonusModel>{
                "name": "Coin Stacking",
                "desc": "Get a 1.50x multiplier to ALL coin gain, and profit big time!",
                "price": 15
            }),
        new EventShopBonusBase(10, <EventShopBonusModel>{
                "name": "Storage Chest",
                "desc": "Get +12 storage slots for your storage chest",
                "price": 20
            }),
        new EventShopBonusBase(11, <EventShopBonusModel>{
                "name": "Storage Vault",
                "desc": "Get +16 storage slots for your storage chest",
                "price": 40
            }),
        new EventShopBonusBase(12, <EventShopBonusModel>{
                "name": "Secret Pouch",
                "desc": "Get +3 Inventory slots for your Items Backpack",
                "price": 30
            }),
        new EventShopBonusBase(13, <EventShopBonusModel>{
                "name": "Ribbon Connoisseur",
                "desc": "Get +3 more ribbons every day for your Ribbon Shelf",
                "price": 60
            }),
        new EventShopBonusBase(14, <EventShopBonusModel>{
                "name": "Golden Square",
                "desc": "Get +1 Trimmed Construction slot, which has 3x speed!",
                "price": 23
            }),
        new EventShopBonusBase(15, <EventShopBonusModel>{
                "name": "Summoning Star",
                "desc": "Get +10 Summoning Doublers, used on Summoning Upgrades!",
                "price": 50
            }),
        new EventShopBonusBase(16, <EventShopBonusModel>{
                "name": "Royal Vote Button",
                "desc": "Get +30% higher Ballot Bonus Multi instead of +17%",
                "price": 35
            }),
        new EventShopBonusBase(17, <EventShopBonusModel>{
                "name": "Another Page",
                "desc": "Get +1 more Filter Page. Find it on the left side of Cards",
                "price": 50
            }),
        new EventShopBonusBase(18, <EventShopBonusModel>{
                "name": "Extra Exaltedness",
                "desc": "Get +1 Exalted Stamp use, and +20% Exalt Bonus.",
                "price": 35
            }),
        new EventShopBonusBase(19, <EventShopBonusModel>{
                "name": "Smiley Statue",
                "desc": "All statues give 1.30x higher bonuses, forever!",
                "price": 90
            }),
        new EventShopBonusBase(20, <EventShopBonusModel>{
                "name": "Government Subsidy",
                "desc": "Get 1.60x more coins from defeating monsters!",
                "price": 17
            }),
        new EventShopBonusBase(21, <EventShopBonusModel>{
                "name": "Automated Mail",
                "desc": "Get +5 Boxes at the Post Office every day you play!",
                "price": 15
            }),
        new EventShopBonusBase(22, <EventShopBonusModel>{
                "name": "Friendly Slot",
                "desc": "Adds +1 more slot for your Friend Bonuses in Codex!",
                "price": 12
            }),
        new EventShopBonusBase(23, <EventShopBonusModel>{
                "name": "Fossil Meritocracy",
                "desc": "Get +20% higher Meritocracy Bonus in World 7",
                "price": 45
            }),
        new EventShopBonusBase(24, <EventShopBonusModel>{
                "name": "Bonus Points",
                "desc": "You now earn 1.5x PTS for the Hoops and Darts shops!",
                "price": 20
            }),
        new EventShopBonusBase(25, <EventShopBonusModel>{
                "name": "Coolral",
                "desc": "Boosts daily gain for the Coral Reef in W7 by 1.30x",
                "price": 30
            }),
        new EventShopBonusBase(26, <EventShopBonusModel>{
                "name": "Plain Showcase",
                "desc": "Get +1 more trophy slot for the Gallery in World 7",
                "price": 35
            }),
        new EventShopBonusBase(27, <EventShopBonusModel>{
                "name": "Singed Tome",
                "desc": "Adds a new Drop Rate Multi bonus to the Tome in World 4",
                "price": 125
            }),
        new EventShopBonusBase(28, <EventShopBonusModel>{"name": "Higgs Boson", "desc": "All atoms have a +20 higher Max LV", "price": 150}),
        new EventShopBonusBase(29, <EventShopBonusModel>{
                "name": "Worldclass Showcase",
                "desc": "Turns a Gallery Slot in World 7 to Grade 4",
                "price": 180
            }),
        new EventShopBonusBase(30, <EventShopBonusModel>{"name": "King of the Rack", "desc": "+10% Hat Rack Bonus Multi", "price": 35}),
        new EventShopBonusBase(31, <EventShopBonusModel>{
                "name": "Omega Bubble",
                "desc": "Kattlekruk divinity gives 1.50x more daily bubbles",
                "price": 90
            }),
        new EventShopBonusBase(32, <EventShopBonusModel>{
                "name": "Legend Scroll",
                "desc": "Get +2 more Legend Talent PTS for World 7",
                "price": 25
            }),
        new EventShopBonusBase(33, <EventShopBonusModel>{
                "name": "Kaleidoscope",
                "desc": "Gives you 1 more Kaleidoscope for Research in World 7",
                "price": 35
            }),
        new EventShopBonusBase(34, <EventShopBonusModel>{
                "name": "Magnifying Glass",
                "desc": "Gives you 1 more Magnifier for Research in World 7",
                "price": 25
            }),
        new EventShopBonusBase(35, <EventShopBonusModel>{
                "name": "Keen Observations",
                "desc": "Get +3 more Daily Attempts at finding Observations!",
                "price": 33
            }),
        new EventShopBonusBase(36, <EventShopBonusModel>{
                "name": "Shape Obsession",
                "desc": "Get +1 more Shape for your Research Grid in World 7",
                "price": 200
            }),
        new EventShopBonusBase(37, <EventShopBonusModel>{
                "name": "Rift Guy Sticker",
                "desc": "Increases all Sticker Bonuses by +30%",
                "price": 75
            }),
        new EventShopBonusBase(38, <EventShopBonusModel>{
                "name": "Glimbo Coupon",
                "desc": "Lowers the cost of all Glimbo Trades in World 7 by 25%",
                "price": 60
            }),
        new EventShopBonusBase(39, <EventShopBonusModel>{
                "name": "Tiny Cog Twins",
                "desc": "Daily producion of Tiny Cogs is now double!",
                "price": 175
            }),
        new EventShopBonusBase(40, <EventShopBonusModel>{
                "name": "Glimbo VIP Pass",
                "desc": "Each Glimbo Trade boosts Vault Max LV by +2 not +1",
                "price": 210
            }),
        new EventShopBonusBase(41, <EventShopBonusModel>{
                "name": "Golden Registrant",
                "desc": "Registering for Tournament gives 1000 Gold Balls",
                "price": 15
            }),
        new EventShopBonusBase(42, <EventShopBonusModel>{"name": "Glass Dice", "desc": "+50% total Crystal Mob Spawn Chance", "price": 35}),
        new EventShopBonusBase(43, <EventShopBonusModel>{
                "name": "Magnate Exotica",
                "desc": "+8 weekly Exotic Market purchases and +30% are free",
                "price": 170
            }),
        new EventShopBonusBase(44, <EventShopBonusModel>{
                "name": "Minehead Money",
                "desc": "Earn 2x more currency for World 7's Depth Charge",
                "price": 35
            }),
        new EventShopBonusBase(45, <EventShopBonusModel>{
                "name": "Sushi Stackz",
                "desc": "Earn 2x more currency for World 7's Sushi Station",
                "price": 20
            }),
        new EventShopBonusBase(46, <EventShopBonusModel>{
                "name": "Research Registrant",
                "desc": "Registering for Tournament gives 12hrs Research gains",
                "price": 180
            }),
        new EventShopBonusBase(47, <EventShopBonusModel>{
                "name": "Monumental Reverence",
                "desc": "+100 LVs for all Monument bonuses every day forever",
                "price": 175
            }),
        new EventShopBonusBase(48, <EventShopBonusModel>{
                "name": "Noble Sluggo",
                "desc": "Roams your dock, giving 1.50x Artifact Find chance",
                "price": 90
            }),
        new EventShopBonusBase(49, <EventShopBonusModel>{
                "name": "Doggie Sticker",
                "desc": "Boosts Sticker odds by 2x daily, resets when finding one",
                "price": 250
            }),
        new EventShopBonusBase(50, <EventShopBonusModel>{
                "name": "6 Star Cardifiers",
                "desc": "Gives you EIGHT usable 6star cardifiers!",
                "price": 200
            }),
        new EventShopBonusBase(51, <EventShopBonusModel>{
                "name": "Elegant Ribbons",
                "desc": "New ribbons have 25% chance to be +1 Tier higher!",
                "price": 190
            }),
        new EventShopBonusBase(52, <EventShopBonusModel>{
                "name": "Fishmaxxing",
                "desc": "5x Fish and 75% cheaper upgrades for Poppy!",
                "price": 275
            }),
        new EventShopBonusBase(53, <EventShopBonusModel>{"name": "Dough Roller", "desc": "2x Cooking Speed", "price": 50}),
        new EventShopBonusBase(54, <EventShopBonusModel>{
                "name": "Bejeweled Ladle",
                "desc": "+5 Purple and Yellow PTS for Cooking Mastery!",
                "price": 250
            }),
        new EventShopBonusBase(55, <EventShopBonusModel>{
                "name": "Boat Discount",
                "desc": "All sailing boat upgrades are 30% cheaper",
                "price": 100
            }),
        new EventShopBonusBase(56, <EventShopBonusModel>{
                "name": "Big Clot",
                "desc": "Earn 2x more currency from World 7's Jelly Operator",
                "price": 30
            }),
        new EventShopBonusBase(57, <EventShopBonusModel>{"name": "Ivory Locket", "desc": "+3 Slot Unlocks for Jelly Operator", "price": 100}),
        new EventShopBonusBase(58, <EventShopBonusModel>{
                "name": "Meatmaxxing",
                "desc": "3x Fish and 50% cheaper upgrades for Bubba!",
                "price": 250
            }),
        new EventShopBonusBase(59, <EventShopBonusModel>{
                "name": "Smol Pouch",
                "desc": "Get +2 Inventory slots for your Items Backpack",
                "price": 25
            }),
        new EventShopBonusBase(60, <EventShopBonusModel>{
                "name": "A North Star",
                "desc": "+1 Black Star to use in the Gaming Palette",
                "price": 60
            }),
        new EventShopBonusBase(61, <EventShopBonusModel>{
                "name": "Organic Label",
                "desc": "+5 uses, doubles your choice of Exotic Market upgrade!",
                "price": 90
            }),
        new EventShopBonusBase(62, <EventShopBonusModel>{
                "name": "Extra Lumi",
                "desc": "+50% Lumi Gains for the Menagerie in World 7",
                "price": 50
            }),
        new EventShopBonusBase(63, <EventShopBonusModel>{
                "name": "Menagerie Shell",
                "desc": "Instantly get +5 Shells for the Luminous Menagerie",
                "price": 250
            }),
        new EventShopBonusBase(64, <EventShopBonusModel>{"name": "Graduate Thesis", "desc": "Get +1 Research PTS", "price": 15}),
        new EventShopBonusBase(65, <EventShopBonusModel>{
                "name": "Gilded Awnings",
                "desc": "+25 Max LV for most of the Upgrade Vault",
                "price": 120
            }),
        new EventShopBonusBase(66, <EventShopBonusModel>{
                "name": "Full Kitchen Simmer",
                "desc": "10x Max Fuel Capacity for the Sushi Station",
                "price": 190
            }),
        new EventShopBonusBase(67, <EventShopBonusModel>{
                "name": "Slot of Friendship",
                "desc": "Adds +1 more slot for your Friend Bonuses",
                "price": 200
            }),
        new EventShopBonusBase(68, <EventShopBonusModel>{"name": "Sharp Pickaxe", "desc": "Boosts Mining Efficiency by 2x", "price": 25}),
        new EventShopBonusBase(69, <EventShopBonusModel>{
                "name": "Golden Vine",
                "desc": "+1 Golden Vine slot for the Cape Vine in W4",
                "price": 60
            }),
        new EventShopBonusBase(70, <EventShopBonusModel>{"name": "Lil Sack", "desc": "All Ore Muncher costs are reduced by 3x", "price": 70}),
        new EventShopBonusBase(71, <EventShopBonusModel>{
                "name": "Omega Balls",
                "desc": "Instantly get +10 Omega Balls for the Arcade",
                "price": 200
            }),
        new EventShopBonusBase(72, <EventShopBonusModel>{
                "name": "Nametag Opus",
                "desc": "Having 5 of the same nametag now gives 3.00x bonus",
                "price": 300
            })    
]
}
