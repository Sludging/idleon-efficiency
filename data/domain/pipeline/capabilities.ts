import type { Account } from "../account";
import type { Achievement } from "../achievements";
import type { Alerts } from "../alerts";
import type { Capacity } from "../capacity";
import type { Card } from "../cards";
import type { Companion } from "../companions";
import type { Compass } from "../compass";
import type { Constellation } from "../constellations";
import type { Dungeons } from "../dungeons";
import type { EventShop } from "../eventShop";
import type { Family } from "../family";
import type { Friends } from "../friends";
import type { GemStore } from "../gemPurchases";
import type { GoldenFood } from "../golden-food";
import type { Grimoire } from "../grimoire";
import type { Guild } from "../guild";
import type { MasterClasses } from "../masterClasses";
import type { Menagerie } from "../menagerie";
import type { EquipmentSets } from "../misc/equipmentSets";
import type { Player } from "../player";
import type { Quests } from "../quests";
import type { Skilling } from "../skilling";
import type { Speedrun } from "../speedrun";
import type { StarSigns } from "../starsigns";
import type { Storage } from "../storage";
import type { TaskBoard } from "../tasks";
import type { Tesseract } from "../tesseract";
import type { UpgradeVault } from "../upgradeVault";
import type { AnvilWrapper } from "../world-1/anvil";
import type { Bribe } from "../world-1/bribes";
import type { Darts } from "../world-1/darts";
import type { Forge } from "../world-1/forge";
import type { Hoops } from "../world-1/hoops";
import type { Orion } from "../world-1/orion";
import type { Stamp, StampAutomaticProgression } from "../world-1/stamps";
import type { PlayerStatues } from "../world-1/statues";
import type { Alchemy } from "../world-2/alchemy/alchemy";
import type { Sigils } from "../world-2/alchemy/sigils";
import type { Arcade } from "../world-2/arcade";
import type { IslandExpeditions } from "../world-2/islandExpedition";
import type { KillRoy } from "../world-2/killroy";
import type { ObolsData } from "../world-2/obols";
import type { Poppy } from "../world-2/poppy";
import type { POExtra } from "../world-2/postoffice";
import type { Votes } from "../world-2/votes";
import type { Bubba } from "../world-3/bubba";
import type { AtomCollider } from "../world-3/construction/atomCollider";
import type { Construction } from "../world-3/construction/construction";
import type { Deathnote } from "../world-3/construction/deathnote";
import type { Printer } from "../world-3/construction/printer";
import type { Refinery } from "../world-3/construction/refinery";
import type { SaltLick } from "../world-3/construction/saltLick";
import type { Shrine } from "../world-3/construction/shrines";
import type { Equinox } from "../world-3/equinox";
import type { Prayer } from "../world-3/prayers";
import type { Trap } from "../world-3/traps";
import type { Worship } from "../world-3/worship";
import type { Breeding } from "../world-4/breeding";
import type { CapeVine } from "../world-4/capeVine";
import type { Cooking } from "../world-4/cooking";
import type { Lab } from "../world-4/lab";
import type { Rift } from "../world-4/rift";
import type { Tome } from "../world-4/tome";
import type { Divinity } from "../world-5/divinity";
import type { Gaming } from "../world-5/gaming";
import type { Hole } from "../world-5/hole/hole";
import type { Sailing } from "../world-5/sailing/sailing";
import type { Slab } from "../world-5/slab";
import type { Emperor } from "../world-6/emperor";
import type { Farming } from "../world-6/farming";
import type { RoyalArmory } from "../world-6/royalArmory/royalArmory";
import type { Sneaking } from "../world-6/sneaking";
import type { Summoning } from "../world-6/summoning";
import type { BigFish } from "../world-7/bigFish";
import type { Button } from "../world-7/button";
import type { Clamworks } from "../world-7/clamworks";
import type { CoralKid } from "../world-7/coralKid";
import type { CoralReef } from "../world-7/coralReef";
import type { DancingCoral } from "../world-7/dancingCoral";
import type { Gallery } from "../world-7/gallery";
import type { Glimbo } from "../world-7/glimbo";
import type { HatRack } from "../world-7/hatRack";
import type { JellyOperator } from "../world-7/jellyOperator";
import type { LegendTalents } from "../world-7/legendTalents";
import type { Meritocraty } from "../world-7/meritocraty";
import type { Minehead } from "../world-7/minehead";
import type { ResearchGrid } from "../world-7/research";
import type { Spelunking } from "../world-7/spelunking";
import type { SushiStation } from "../world-7/sushi";
import type { ZenithMarket } from "../world-7/zenithShop";

/** Maps each registered domain key to the instance stored in AccountSnapshot. */
export interface DomainRegistry {
    stamps: Stamp[][];
    stampAutomaticProgression: StampAutomaticProgression;
    traps: Trap[][];
    statues: PlayerStatues[];
    anvil: AnvilWrapper;
    prayers: Prayer[];
    cards: Card[];
    players: Player[];
    goldenFood: GoldenFood;
    alchemy: Alchemy;
    bribes: Bribe[];
    guild: Guild;
    gems: GemStore;
    achievements: Achievement[];
    slab: Slab;
    shrines: Shrine[];
    storage: Storage;
    constellations: Constellation[];
    quests: Quests;
    refinery: Refinery;
    saltLick: SaltLick;
    printer: Printer;
    taskboard: TaskBoard;
    worship: Worship;
    construction: Construction;
    arcade: Arcade;
    obols: ObolsData;
    dungeons: Dungeons;
    forge: Forge;
    cooking: Cooking;
    lab: Lab;
    breeding: Breeding;
    sigils: Sigils;
    account: Account;
    divinity: Divinity;
    sailing: Sailing;
    gaming: Gaming;
    collider: AtomCollider;
    capacity: Capacity;
    deathnote: Deathnote;
    family: Family;
    alerts: Alerts;
    rift: Rift;
    POExtra: POExtra;
    equinox: Equinox;
    speedrun: Speedrun;
    sneaking: Sneaking;
    summoning: Summoning;
    farming: Farming;
    sushi: SushiStation;
    spelunking: Spelunking;
    research: ResearchGrid;
    minehead: Minehead;
    glimbo: Glimbo;
    jellyOperator: JellyOperator;
    starsigns: StarSigns;
    button: Button;
    islandExpeditions: IslandExpeditions;
    companions: Companion[];
    tome: Tome;
    killroy: KillRoy;
    votes: Votes;
    hole: Hole;
    upgradeVault: UpgradeVault;
    grimoire: Grimoire;
    tesseract: Tesseract;
    compass: Compass;
    emperor: Emperor;
    royalArmory: RoyalArmory;
    equipmentSets: EquipmentSets;
    eventShop: EventShop;
    friends: Friends;
    clamworks: Clamworks;
    meritocraty: Meritocraty;
    legendTalents: LegendTalents;
    masterClasses: MasterClasses;
    bubba: Bubba;
    coralKid: CoralKid;
    bigFish: BigFish;
    coralReef: CoralReef;
    dancingCoral: DancingCoral;
    hoops: Hoops;
    darts: Darts;
    orion: Orion;
    poppy: Poppy;
    zenithMarket: ZenithMarket;
    gallery: Gallery;
    hatRack: HatRack;
    capeVine: CapeVine;
    skilling: Skilling;
    menagerie: Menagerie;
}

export type DomainKey = keyof DomainRegistry;

export type ParsedCapabilityMap = {
    [K in DomainKey as `${K}.parsed`]: DomainRegistry[K];
};

/** Read-only score summary published by tome.score before Tome bonuses run. */
export interface TomeScoreOutput {
    readonly highestScore: number;
    readonly highestScoreIndex: number;
    readonly unlocked: boolean;
}

/** Read-only early Armory outputs published before Master Classes and Tome run. */
export interface RoyalArmoryEarlyOutput {
    readonly bargainBonus: number;
    readonly selectedOutpostBonusIndex: number;
    readonly compoundingOutpostingBonus: number;
    readonly totalRoyalStatueLevels: number;
    readonly builtOutpostCount: number;
    readonly totalResourceGrade: number;
    readonly allTalentCapBonus: number;
}

/** Read-only Arcade bonus outputs published after Reindeer applies, before Arcade rates run. */
export interface ArcadeBonusesOutput {
    readonly companion27Bonus: number;
    readonly totalUpgradeLevel: number;
    getBonus(index: number): number;
}

/** Read-only King Doot unlock marker published before Divinity links run. */
export interface DivinityDootOutput {
    readonly dootOwned: boolean;
}

/** Read-only Divinity link state published before Nobisect blessings run. */
export interface DivinityLinksOutput {
    readonly dootOwned: boolean;
    readonly godRank: number;
    readonly gamingGrowthMinorLinkBonus: number;
}

/** Read-only active bubble summary published by players.activeBubbles. */
export interface PlayerActiveBubblesOutput {
    readonly sheepOwned: boolean;
}

/**
 * Named calculation stages and their published read-only outputs.
 * Legacy markers remain until their owning domains migrate in Phase 3.
 */
export interface CapabilityMap extends ParsedCapabilityMap {
    // Pilot slice 1: Tome <-> Alchemy
    "tome.score": TomeScoreOutput;
    "alchemy.tomeBubbles": Alchemy;
    "tome.bonuses": Tome;

    // Pilot slice 2: Royal Armory early / late
    "royalArmory.early": RoyalArmoryEarlyOutput;
    "royalArmory.final": RoyalArmory;

    // Pilot slice 3: Companions foreign-writer removal
    "arcade.bonuses": ArcadeBonusesOutput;
    "arcade.rates": Arcade;
    "divinity.doot": DivinityDootOutput;
    "divinity.links": DivinityLinksOutput;
    "divinity.blessings": Divinity;
    "players.activeBubbles": PlayerActiveBubblesOutput;

    // Temporary legacy milestones published by Old Steps Blocks until Phase 3
    "hole.upgradeEffects": Hole;
    "jellyOperator.core": JellyOperator;
    "sneaking.progression": Sneaking;
    "minehead.core": Minehead;
    "bigFish.core": BigFish;
    "masterClasses.core": MasterClasses;
    "gaming.core": Gaming;
    "tesseract.core": Tesseract;
    "farming.stickers": Farming;
    "research.core": ResearchGrid;
    "bubba.core": Bubba;
    "slab.core": Slab;
    "summoning.core": Summoning;
    "deathnote.early": Deathnote;
    "alchemy.core": Alchemy;
    "storage.core": Storage;
    "coralKid.core": CoralKid;
    "players.talentPoints": Player[];
    "cards.core": Card[];
    "collider.core": AtomCollider;
    "sailing.artifacts": Sailing;
    "islandExpeditions.core": IslandExpeditions;
    "sigils.core": Sigils;
    "lab.core": Lab;
    "breeding.shinies": Breeding;
    "deathnote.miniboss": Deathnote;
    "stamps.core": Stamp[][];
    "farming.core": Farming;
    "players.final": Player[];
    "skilling.allEfficiencies": Skilling;
    "alchemy.settled": Alchemy;

    // Temporary Old Steps Block sequence markers
    "legacy.earlyPreArmory": void;
    "legacy.postArmoryPreDivinity": void;
    "legacy.postDivinityPreTome": void;
    "legacy.postTomeScorePreBonuses": void;
    "legacy.postTomePreArcadeRates": void;
    "legacy.postArcadePreDivinityBlessings": void;
    "legacy.lateCore": void;
    "legacy.postEarly": void;
    "legacy.postLate": void;
}

export type CapabilityId = keyof CapabilityMap;
