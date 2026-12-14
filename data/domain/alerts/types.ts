import type { ImageData } from '../imageData';
import type { Player } from '../player';
import type { AlertPreferences } from './preferences';

export type { AlertPreferences };
export { DEFAULT_ALERT_PREFERENCES, cloneDefaultAlertPreferences } from './preferences';

export enum AlertType {
    CardSet = "Card Set",
    NoActivity = "No Activity",
    Anvil = "Anvil",
    EmptyObolSlot = "Empty Obol Slot",
    Worship = "Worship",
    Refinery = "Refinery",
    CDReady = "Cooldown Ready",
    Traps = "Traps",
    ArcadeFull = "Arcade Full",
    Prayer = "Prayer",
    Construction = "Construction",
    Cooking = "Cooking",
    Farming = "Farming",
    Sneaking = "Sneaking",
    EquinoxFull = "Equinox Full",
    CanCraftLuckierLad = "Can craft Luckier Lad",
    CanBuyFamiliar = "Can buy a familiar for Summoning",
    PassiveCardEquipped = "Cards that are passive are equipped",
    DivinityStyleBad = "Divinity style should be changed",
    DivinityGodBad = "Divinity linked should be changed",
    EnderCaptain = "Go check sailing captains to buy",
    BossKeysCapped = "Boss Keys Capped",
    RefineryStarvation = "Refinery Salt Starvation",
    MaestroRightHand = "Maestro Right Hand Behind",
    AlchemyLiquidFull = "Alchemy Liquid Full",
    LibraryBooksReady = "Library Books Ready",
    SlabMissingOwned = "Owned Items Missing from Slab",
    OnyxStatueReady = "Onyx Statue Ready",
    ZenithStatueReady = "Zenith Statue Ready",
    ZenithClustersUndeposited = "Undeposited Zenith Clusters",
    GamingLogbookReady = "Gaming Logbook Ready",
    HoleWellFull = "Hole Well Sediment Full",
    HoleStudiesReady = "Hole Studies Ready",
    HoleVillagersReady = "Hole Villagers Ready",
    HoleMonumentsReady = "Hole Monuments Ready",
    HoleBellReady = "Hole Bell Ready",
    HoleMajikPoints = "Unspent Hole Majik Points",
    FarmingLandRankPoints = "Unspent Land Rank Points",
    SummoningDoublers = "Unplaced Summoning Doublers",
    EmperorAttemptsCapped = "Emperor Attempts Capped",
    SpelunkingStaminaFull = "Spelunking Stamina Full",
    ResearchGridPoints = "Unspent Research Grid Points",
    ResearchLenses = "Unplaced Research Lenses",
    LegendTalentPoints = "Unspent Legend Talent Points",
    SushiDoublers = "Unplaced Sushi Doublers",
    MineheadDoublers = "Unplaced Minehead Doublers",
    ButtonTaskReady = "The Button Task Ready",
    GlimboTradesAffordable = "Glimbo Trades Affordable",
    TrapsMissing = "Traps Missing",
    RefineryMissingMaterials = "Refinery Missing Materials",
    CookingRibbonsFull = "Cooking Ribbons Full",
    CookingMasteryPoints = "Unspent Cooking Mastery Points",
    BreedingEggsFull = "Breeding Eggs Full",
    GamingGardenFull = "Gaming Garden Full",
    HoleJarsFull = "Hole Jars Full",
    HoleHarpReady = "Hole Harp Ready",
    FarmingEmptyPlots = "Empty Farming Plots",
    IslandsCrystalCliff = "Crystal Island Cliff",
    IslandsTrashCap = "Trash Island Cap",
    SushiFuelFull = "Sushi Fuel Full",
    SushiKnowledgeReady = "Sushi Knowledge Ready",
    GalleryPendingDeposits = "Gallery Pending Deposits",
    HatRackPendingDeposits = "Hat Rack Pending Deposits",
    SneakingBeanstalkReady = "Beanstalk Golden Food Ready",
    StampsGildedAtomReady = "Gilded Stamp Discount Ready",
    AlchemySigilReady = "Alchemy Sigil Ready",
    MenagerieMissionsReady = "Menagerie Missions Ready",
    MenagerieUnplacedResources = "Unplaced Menagerie Resources",
    ClamworksReady = "Clamworks Ready",
    RoyalArmoryReady = "Royal Armory Ready",
    OreMunchersAffordable = "Ore Muncher Upgrades Affordable",
    ResourceFundAffordable = "Resource Fund Entries Affordable",
    DailyGiftsUnopened = "Unopened Daily Gifts",
    CelestialSkullReady = "Celestial Skull Ready",
}

export type AlertSeverity = 'critical' | 'warning' | 'info';

export type AlertTier = 'wasting' | 'ready';

export type AlertWorld = 'Account' | 'W1' | 'W2' | 'W3' | 'W4' | 'W5' | 'W6' | 'W7';

export type AlertGroup =
    | 'daily-reset'
    | 'capacity'
    | 'character-setup'
    | 'progression'
    | 'economy';

export type AlertScope = 'global' | 'player';

export interface AlertBreakdownItem {
    readonly label: string;
    readonly detail?: string;
    readonly icon?: ImageData;
}

export interface AlertThresholdSpec {
    readonly key: string;
    /** Optional persisted key in `preferences.thresholds` when migrating threshold semantics. */
    readonly storageKey?: string;
    readonly label: string;
    readonly unit: string;
    readonly defaultValue: number;
    readonly min?: number;
    readonly max?: number;
}

export interface AlertInstance {
    /** Unique identifier for this emitted alert instance. */
    readonly id: string;
    /** Stable rule identifier (e.g. 'player.anvil.capacity'). */
    readonly ruleId: string;
    readonly type: AlertType;
    readonly scope: AlertScope;
    readonly tier: AlertTier;
    readonly severity: AlertSeverity;
    readonly group: AlertGroup;
    readonly world?: AlertWorld;
    readonly title: string;
    readonly text: string;
    readonly count?: number;
    readonly breakdown?: readonly AlertBreakdownItem[];
    readonly icon?: ImageData;
    readonly playerId?: number;
    /** Preserved for character alert display components. */
    readonly player?: Player;
    /** Stable key for per-alert muting across save updates. */
    readonly dedupeKey: string;
    /** Optional owning route for triage navigation. */
    readonly targetRoute?: string;
}

export interface AccountProgressionContext {
    readonly highestUnlockedWorld: number;
    readonly highestClassLevel: number;
    readonly dootOwned: boolean;
    readonly hasPermanentArctis: boolean;
    readonly hasLibrary: boolean;
    readonly hasEquinox: boolean;
    readonly hasCooking: boolean;
    readonly hasBreeding: boolean;
    readonly hasSailing: boolean;
    readonly hasDivinity: boolean;
    readonly hasGaming: boolean;
    readonly hasHole: boolean;
    readonly hasSummoning: boolean;
    readonly hasFarming: boolean;
    readonly hasSneaking: boolean;
    readonly hasEmperor: boolean;
    readonly hasRoyalArmory: boolean;
    readonly hasW7: boolean;
    readonly hasSpelunking: boolean;
    readonly hasOverstim: boolean;
    readonly hasResearch: boolean;
    readonly hasSushi: boolean;
    readonly hasMinehead: boolean;
    readonly hasLegendTalents: boolean;
    readonly hasOnyxStatues: boolean;
    readonly hasZenithStatues: boolean;
    readonly hasZenithMarket: boolean;
    readonly hasSlab: boolean;
    readonly hasButton: boolean;
    readonly hasMeritocracyVote: boolean;
    readonly hasGlimbo: boolean;
    readonly hasMenagerie: boolean;
    readonly hasJellyOperator: boolean;
    readonly hasClamworks: boolean;
}

export interface AlertRuleContext {
    readonly accountData: Map<string, any>;
    readonly progression: AccountProgressionContext;
    readonly preferences?: AlertPreferences;
    /** Resolves user threshold override when present, otherwise returns `fallback`. */
    getThreshold(ruleId: string, fallback: number): number;
    /** Returns true when the character ID is excluded in user alert preferences. */
    isPlayerExcluded(playerId: number): boolean;
}

export interface AlertRule {
    readonly id: string;
    readonly name: string;
    readonly description?: string;
    readonly scope: AlertScope;
    readonly tier: AlertTier;
    readonly world: AlertWorld;
    readonly defaultSeverity: AlertSeverity;
    readonly group: AlertGroup;
    readonly threshold?: AlertThresholdSpec;
    readonly targetRoute?: string;
    /** Progression gate: returns false when the mechanic is not yet relevant to this account. */
    readonly isRelevant?: (ctx: AlertRuleContext) => boolean;
    readonly evaluate: (ctx: AlertRuleContext) => AlertInstance[];
}

export interface AlertEvaluationResult {
    readonly allAlerts: AlertInstance[];
    readonly generalAlerts: AlertInstance[];
    readonly playerAlerts: Record<number, AlertInstance[]>;
    readonly wastingAlerts: AlertInstance[];
    readonly readyAlerts: AlertInstance[];
}

export type ResetCadence = 'daily' | 'weekly';

export type ResetStatus = 'pending' | 'capped' | 'done' | 'stale';

export interface ResetLedgerItem {
    readonly id: string;
    readonly name: string;
    readonly cadence: ResetCadence;
    readonly world: AlertWorld;
    readonly status: ResetStatus;
    readonly statusLabel: string;
    readonly detail?: string;
    readonly remaining?: number;
    readonly total?: number;
    /** Absolute Unix timestamp in seconds when the current cycle resets. */
    readonly resetAtSeconds: number | null;
    /** True for fixed server schedules; false for save-anchored ShopRestock timers. */
    readonly isGlobalSchedule: boolean;
    readonly icon?: ImageData;
    readonly targetRoute?: string;
}
