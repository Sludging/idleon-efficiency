import { getSharedStaticRepositories, type StaticRepositories } from './repositories';
import { initAllItems, Item } from './items';
import { Traps, type Trap, updateShinyCritterRewardMultiplier, updateTrapDisplayData } from './world-3/traps';
import { StampAutomaticProgression, Stamps, type Stamp, updateStampMaxCarry, updateStamps } from './world-1/stamps';
import { Statues, type PlayerStatues, updateStatueBonuses } from './world-1/statues';
import { Players, playerExtraCalculations, playersActiveBubblesStep, updatePlayerDeathnote, updatePlayerStarSigns, updatePlayerTalentLevelExceptESBonus, updatePlayers, updatePlayerTalentLevelESBonus, updatePlayerTalentPoints, Player, updatePlayerSpecialTalents } from './player';
import { Alchemy, alchemyTomeBubblesStep, updateAlchemy, updateAlchemyDailyBubbleProgression, updateAlchemySlabBubbles, updateAlchemyBrewing } from './world-2/alchemy/alchemy';
import { updateAlchemyLiquids } from './world-2/alchemy/liquidCauldron';
import { updatePlayerTalentContexts } from './player';
import { updateSpeedrunTalentPoints } from './player';
import { updatePlayerTalentPresentation } from './talentSources';
import { updateEquipmentProperties } from './equipment';
import { GoldenFood, updateGoldenFood } from './golden-food';
import { updatePlayerDropRates, updatePlayerPowers, updatePlayerSecondaryStats, updatePlayerSkillStatsDN, updatePlayerStats } from './player-stats';
import { updatePlayerCombatBreakdowns } from './player-combat-breakdowns';
import { updateButtonTaskProgress } from './world-7/buttonTaskProgress';
import { Bribes, type Bribe } from './world-1/bribes';
import { GemStore } from './gemPurchases';
import { Achievements, type Achievement } from './achievements';
import { Shrines, type Shrine, updateShrines } from './world-3/construction/shrines';
import { Storage, updateStorage, updateStorageGreenstacks } from './storage';
import { Quests } from './quests';
import { Prayers, type Prayer, updatePrayerPlayerBonuses } from './world-3/prayers';
import { Refinery, updateRefinery, updateRefinerySustainability } from './world-3/construction/refinery';
import { SaltLick } from './world-3/construction/saltLick';
import { Printer, updatePrinter } from './world-3/construction/printer';
import { TaskBoard } from './tasks';
import { Cloudsave } from './cloudsave';
import { Worship, updateTotemsBonuses, updateWorship, updateWorshipTotalizer } from './world-3/worship';
import { Construction, updateConstruction, updateConstructionBuildingTiming, updateLibraryBookLevels } from './world-3/construction/construction';
import { updateCards, Cards, type Card } from './cards';
import { Arcade, arcadeBonusesStep, arcadeRatesStep } from './world-2/arcade';
import { ObolsData } from './world-2/obols';
import { Family, calculateFamily } from './family';
import { Dungeons } from './dungeons';
import { Forge, updateForge } from './world-1/forge';
import { Cooking, updateCooking, updateCookingRibbons } from './world-4/cooking';
import { Lab, updateLab, updateLabLineWidths } from './world-4/lab';
import { Breeding, updateAllShinyEffects, updateBeastMasterImpact, updateBreeding, updateBreedingDisplayData, prepareBreedingCrucibleLevel, prepareBreedingShinyLevels } from './world-4/breeding';
import { notUndefined } from '../utility';
import { Sigils, updateSigils, updateSigilsChargeSpeed } from './world-2/alchemy/sigils';
import { AnvilWrapper, updateAnvil } from './world-1/anvil';
import { Alerts, updateAlerts } from './alerts';
import { Account, updateAccount } from './account';
import { Divinity, divinityBlessingsStep, divinityDootStep, divinityLinksStep, updateDivinityRates } from './world-5/divinity';
import { Sailing, updateSailing, updateMinTravelTimeAndSpeed, updateSailingCaptainExperience } from './world-5/sailing/sailing';
import { Gaming, updateGaming, updateGamingDisplay, updateSuperbitImpacts } from './world-5/gaming';
import { AtomCollider, updateAtomCollider } from './world-3/construction/atomCollider';
import { updateArtifactBuildSpeed, updateArtifacts, updateSailingArtifactSlabBoost } from './world-5/sailing/artifacts';
import { Constellations, type Constellation } from './constellations';
import { Slab, updateSlabBonusDisplay, updateSlabBonusMultiplier } from './world-5/slab';
import { Capacity, updateCapacity } from './capacity';
import { Deathnote, updateDeathnote, updateDeathnoteMiniboss, updateDeathnoteWorldRanks } from './world-3/construction/deathnote';
import { Companion, Companions } from './companions';
import type { CompanionState } from './companions/companionState';
import { HandleRawDataKey } from './base/domain';
import type { Domain } from './base/domain';
import {
    compilePipeline,
    defineLegacyBlock,
    executePipeline,
    type CompiledPipeline,
    type LegacyRunHelpers,
    type LegacyStepEntry,
    type PipelineNode,
    type StepContext,
} from './base/pipeline';
import { Guild } from './guild';
import { Rift } from "./world-4/rift";
import { Equinox, updateEquinoxBar } from './world-3/equinox';
import { POExtra } from './world-2/postoffice';
import { Sneaking, updateSneaking, updateSneakingGemstones, updateSneakingNinjas, updateSneakingOmnijade, updateSneakingProgression, updateSneakingRates } from './world-6/sneaking';
import { Summoning, updateSummoningUpgrades, updateSummoningWinnerBonusBoost, updateSummoningWinnerImpact } from './world-6/summoning';
import { Farming, updateFarmingCropScientistBonuses, updateFarmingDisplayData, updateFarmingLandRankBonuses, updateFarmingLevel, updateFarmingStickerBonuses } from './world-6/farming';
import { SushiStation, updateSushiStation } from './world-7/sushi';
import { Spelunking, updateSpelunkingChapterBonuses, updateSpelunkingUpgradeBonuses, updateSpelunkingPower, updateSpelunkingAccountMetrics, updateSpelunkingLateCalculations, updateSpelunkingPresentation } from './world-7/spelunking';
import { ResearchGrid, updateResearchGrid, updateResearchDisplay } from './world-7/research';
import { Minehead, updateMinehead, updateMineheadDropRate, updateMineheadDailyTries, updateMineheadBaseDamage, updateMineheadDepthCharges, updateMineheadCurrencyGain } from './world-7/minehead';
import { Glimbo, updateGlimbo } from './world-7/glimbo';
import { JellyOperator, updateJellyOperator, updateJellyOperatorPresentation } from './world-7/jellyOperator';
import { Button, updateButton } from './world-7/button';
import { StarSigns, updateInfinityStarSigns, updateStarSignsUnlocked, updateStarSignMeritocracyBonus } from './starsigns';
import { IslandExpeditions, updateIslandExpeditions, updateIslandRewardPossession } from './world-2/islandExpedition';
import { Tome, tomeBonusesStep, tomeScoreStep } from './world-4/tome';
import { KillRoy, updateKillroy } from './world-2/killroy';
import { updateVotesBonus, Votes } from './world-2/votes';
import { Hole, updateHole, updateHoleCharacterCapabilities, updateHolePresentation, updateHoleStudyEffects, updateHoleUpgradeEffects, updateHoleWell } from './world-5/hole/hole';
import { UpgradeVault } from './upgradeVault';
import { Grimoire, updateGrimoireEfficiency, updateGrimoireUpgradeCosts } from './grimoire';
import { Tesseract, updateArcaneCultistImpact, updateTesseractEfficiency, updateTesseractUpgradeCosts } from './tesseract';
import { Compass, updateCompassDamageEfficiency, updateCompassExaltedStampBonus, updateCompassUpgradeCosts } from './compass';
import { Emperor, updateEmperorMaxAttempts, updateEmperorBonuses } from './world-6/emperor';
import { RoyalArmory, royalArmoryEarlyStep, royalArmoryFinalStep } from './world-6/royalArmory/royalArmory';
import { EquipmentSets, updateEquipmentSetAvailability } from './misc/equipmentSets';
import { EventShop } from './eventShop';
import { Friends, updateFriends } from './friends';
import { Clamworks, updateClamWorkOutputs } from './world-7/clamworks';
import { Meritocraty, updateMeritocratyBonus, updateMeritocratyLate } from './world-7/meritocraty';
import { LegendTalents, updateLegendTalents } from './world-7/legendTalents';
import { MasterClasses, updateMasterClasses } from './masterClasses';
import { CoralKid, updateCoralKid } from './world-7/coralKid';
import { Bubba, updateBubba, updateBubbaMeatRate } from './world-3/bubba';
import { BigFish, updateBigFishUnlocked } from './world-7/bigFish';
import { CoralReef, updateCoralReefDailyGain, updateCoralReefMaximumLevels } from './world-7/coralReef';
import { DancingCoral } from './world-7/dancingCoral';
import { Hoops } from './world-1/hoops';
import { Darts } from './world-1/darts';
import { Orion, updateOrionFeatherRate, updateOrionGlobalBonus } from './world-1/orion';
import { Poppy, updatePoppyFishRate, updatePoppyFishPerCatch, updatePoppyGlobalBonus } from './world-2/poppy';
import { updateNonDepositedZenithClusters, ZenithMarket } from './world-7/zenithShop';
import { Gallery, updateGallery } from './world-7/gallery';
import { HatRack, updateHatRack } from './world-7/hatRack';
import { CapeVine, updateCapeVine } from './world-4/capeVine';
import { Skilling, updateAllEfficiencies, updateAllSkillExperienceMultiplier, updateSkillEfficiencies } from './skilling';
import { updateAttributeTalents, updatePowerTalents, updateRightHandOfActionBonuses } from './talents';
import { updatePlayerHealth } from './player-health';
import { Menagerie, prepareMenagerie, updateMenagerieMissions } from "./menagerie";
import { Speedrun, updateSpeedrunBonuses, updateSpeedrun } from './speedrun';
import { updateWeeklyBoss } from './weekly-boss';

export interface IParser {
    (raw: Cloudsave, data: Map<string, any>): void
}

// Create fresh domain instances for each snapshot so state never leaks across builds.
export const createDomainList = (): Domain[] => [
    new Stamps("stamps"),
    new StampAutomaticProgression('stampAutomaticProgression'),
    new Traps("traps"),
    new Statues("statues"),
    new AnvilWrapper("anvil"),
    new Prayers("prayers"),
    new Cards("cards"),
    new Players("players"),
    new GoldenFood("goldenFood"),
    new Alchemy("alchemy"),
    new Bribes("bribes"),
    new Guild("guild"),
    new GemStore("gems"),
    new Achievements("achievements"),
    new Slab("slab"),
    new Shrines("shrines"),
    new Storage("storage"),
    new Constellations("constellations"),
    // TODO: Confirm quests work, it had a special JSON parsing inside which I didn't keep when converting.
    new Quests("quests"),
    new Refinery("refinery"),
    new SaltLick("saltLick"),
    new Printer("printer"),
    new TaskBoard("taskboard"),
    new Worship("worship"),
    new Construction("construction"),
    new Arcade("arcade"),
    new ObolsData("obols"),
    new Dungeons("dungeons"),
    new Forge("forge"),
    new Cooking("cooking"),
    new Lab("lab"),
    new Breeding("breeding"),
    new Sigils("sigils"),
    new Account("account"),
    new Divinity("divinity"),
    new Sailing("sailing"),
    new Gaming("gaming"),
    new AtomCollider("collider"),
    new Capacity("capacity"),
    new Deathnote("deathnote"),
    new Family("family"),
    new Alerts("alerts"),
    new Rift("rift"),
    new POExtra("POExtra"),
    new Equinox("equinox"),
    new Speedrun("speedrun"),
    new Sneaking("sneaking"),
    new Summoning("summoning"),
    new Farming("farming"),
    new SushiStation("sushi"),
    new Spelunking("spelunking"),
    new ResearchGrid("research"),
    new Minehead("minehead"),
    new Glimbo("glimbo"),
    new JellyOperator("jellyOperator"),
    new StarSigns("starsigns"),
    new Button("button"),
    new IslandExpeditions("islandExpeditions"),
    new Companions("companions"),
    new Tome("tome"),
    new KillRoy("killroy"),
    new Votes("votes"),
    new Hole("hole"),
    new UpgradeVault("upgradeVault"),
    new Grimoire("grimoire"),
    new Tesseract("tesseract"),
    new Compass("compass"),
    new Emperor("emperor"),
    new RoyalArmory("royalArmory"),
    new EquipmentSets("equipmentSets"),
    new EventShop("eventShop"),
    new Friends("friends"),
    new Clamworks("clamworks"),
    new Meritocraty("meritocraty"),
    new LegendTalents("legendTalents"),
    new MasterClasses("masterClasses"),
    new Bubba("bubba"),
    new CoralKid("coralKid"),
    new BigFish("bigFish"),
    new CoralReef("coralReef"),
    new DancingCoral("dancingCoral"),
    new Hoops("hoops"),
    new Darts("darts"),
    new Orion("orion"),
    new Poppy("poppy"),
    new ZenithMarket("zenithMarket"),
    new Gallery("gallery"),
    new HatRack("hatRack"),
    new CapeVine("capeVine"),
    new Skilling("skilling"),
    new Menagerie("menagerie"),
];

export interface BuildSnapshotInputs {
    charNames: string[];
    companions: CompanionState[];
    serverVars: Record<string, any>;
    isStatic?: boolean;
    nowMs?: number;
    companionOverrides?: Companion[];
    failOnStepError?: boolean;
    onStepError?: (stepKey: string, error: unknown) => void;
    pipeline?: CompiledPipeline;
    guardMode?: boolean;
}

export class IdleonData {
    private data: Map<string, any>
    private lastUpdated: Date
    public readonly failedSteps: readonly string[];

    public initialized: boolean = false;

    constructor(data: Map<string, any>, lastUpdated: Date, failedSteps: readonly string[] = []) {
        this.data = data;
        this.lastUpdated = lastUpdated;
        this.failedSteps = failedSteps;
    }

    public getData = () => {
        return this.data;
    }

    public getDomain = <T = unknown,>(key: string): T => {
        return this.data.get(key) as T;
    }

    public getLastUpdated = (raw: boolean = false) => {
        if (raw) {
            return this.lastUpdated;
        }
        if (this.lastUpdated) {
            const resolvedFormat = Intl.DateTimeFormat().resolvedOptions();
            const options: Intl.DateTimeFormatOptions = {
                year: "numeric", month: "numeric", day: "numeric",
                hour: "numeric", minute: "numeric", second: "numeric",
                hour12: resolvedFormat.hour12,
                timeZone: resolvedFormat.timeZone
            };
            return Intl.DateTimeFormat(resolvedFormat.locale, options).format(this.lastUpdated);
        }

        return "";
    }

    public setLastUpdated = (lastUpdated: Date) => {
        this.lastUpdated = lastUpdated;
    }
}

export type AccountSnapshot = IdleonData;

const initAccountDataForDomains = (
    domains: readonly Domain[],
    allItems: Item[],
    repositories: StaticRepositories,
): Map<string, any> => {
    const accountData: Map<string, any> = new Map();
    accountData.set("itemsData", allItems);
    domains.forEach(dataDomain => {
        if (!dataDomain.initialized) {
            const key = dataDomain.getDataKey();
            const domainData = dataDomain.init(allItems, 0, repositories);
            // This is to protect from mistakes of forgetting to return a value from init.
            if (!domainData) {
                console.error("forgot to return data for init, key:", key);
            }
            else {
                accountData.set(key, domainData);
            }
        }
    });

    return accountData;
};

export const initAccountDataKeys = (
    allItems: Item[],
    repositories: StaticRepositories = getSharedStaticRepositories(),
) => {
    return initAccountDataForDomains(createDomainList(), allItems, repositories);
};

export const buildEmptySnapshot = (
    repositories: StaticRepositories = getSharedStaticRepositories(),
): AccountSnapshot => {
    const initData = initAccountDataKeys(initAllItems(repositories), repositories);
    const snapshot = new IdleonData(initData, new Date());
    snapshot.initialized = true;
    return snapshot;
};


// Temporary type registrations for unmigrated domains and Old Steps Blocks.
// Each entry moves into its owning domain file (or is deleted) as Phase 3 migrates it.
declare module './pipeline/capabilities' {
    interface DomainRegistry {
        stamps: Stamp[][];
        stampAutomaticProgression: StampAutomaticProgression;
        traps: Trap[][];
        statues: PlayerStatues[];
        anvil: AnvilWrapper;
        prayers: Prayer[];
        cards: Card[];
        goldenFood: GoldenFood;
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
        obols: ObolsData;
        dungeons: Dungeons;
        forge: Forge;
        cooking: Cooking;
        lab: Lab;
        breeding: Breeding;
        sigils: Sigils;
        account: Account;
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
        killroy: KillRoy;
        votes: Votes;
        hole: Hole;
        upgradeVault: UpgradeVault;
        grimoire: Grimoire;
        tesseract: Tesseract;
        compass: Compass;
        emperor: Emperor;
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

    interface CapabilityMap {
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
}

const toLegacyEntries = (
    map: Record<string, (doc: Cloudsave, accountData: Map<string, any>, helpers: LegacyRunHelpers) => unknown>,
): LegacyStepEntry[] =>
    Object.entries(map).map(([key, run]) => ({ key, run }));

const legacyEarlyPreArmoryBlock = defineLegacyBlock({
    id: "legacy.earlyPreArmory",
    requires: [],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        // Tome reads mastery-scaled open floors before the existing Sneaking update.
        "sneakingProgression": (_doc, accountData) => updateSneakingProgression(accountData),
        // Study effects use saved state and must be ready before schematic consumers.
        "holeStudyEffects": (_doc, accountData) => updateHoleStudyEffects(accountData),
        // Camp effects use parsed Majik and Harp state before their shared consumers.
        "holeUpgradeEffects": (_doc, accountData) => updateHoleUpgradeEffects(accountData),
        // Pet Arena Crucible rewards need parsed Menagerie unlocks before Menagerie prepares Lumi inputs.
        "breedingCrucibleLevel": (_doc, accountData) => prepareBreedingCrucibleLevel(accountData),
        // Shiny levels need their Menagerie cap before account-wide shiny effects are distributed.
        "breedingShinyLevels": (_doc, accountData) => prepareBreedingShinyLevels(accountData),
        // Parse-owned Menagerie effects must be ready before the earliest recipient calculation.
        "menageriePrepared": (_doc, accountData) => prepareMenagerie(accountData),
        // Coral Reef maximum levels use parsed Menagerie unlocks before cap consumers run.
        "coralReefMaximumLevels": (_doc, accountData) => updateCoralReefMaximumLevels(accountData),
        // Clam Work uses parsed Menagerie state and must settle before post-post-processing consumers.
        "clamWorkOutputs": (_doc, accountData) => updateClamWorkOutputs(accountData),
        // Minehead rewards are account-wide inputs to downstream bonus consumers.
        "minehead": (_doc, accountData) => updateMinehead(accountData),
        "jellyOperator": (_doc, accountData) => updateJellyOperator(accountData),
    }),
    publishes: {
        "hole.upgradeEffects": accountData => accountData.get("hole"),
        "jellyOperator.core": accountData => accountData.get("jellyOperator"),
        "sneaking.progression": accountData => accountData.get("sneaking"),
        "minehead.core": accountData => accountData.get("minehead"),
    },
});

const legacyPostArmoryPreDivinityBlock = defineLegacyBlock({
    id: "legacy.postArmoryPreDivinity",
    requires: [
        "legacy.earlyPreArmory",
        "royalArmory.early",
        "arcade.bonuses",
        "divinity.doot",
        "players.activeBubbles",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        // Friend Bonuses consumes parsed companion and Event Shop state.
        "friends": (_doc, accountData) => updateFriends(accountData),
        // Parsed ownership contributes to Equinox before Research and to Collider/Construction before their consumers.
        "gamingSuperbitImpacts": (_doc, accountData) => updateSuperbitImpacts(accountData),
        // Killroy uses Rift progress and prepares run requirements before shared bonuses.
        "killroy": (_doc, accountData) => updateKillroy(accountData),
        // Research consumes parsed companion, Equinox, and Sushi state before downstream consumers calculate.
        "researchGrid": (_doc, accountData) => updateResearchGrid(accountData),
        "glimbo": (_doc, accountData) => updateGlimbo(accountData),
        "mineheadDailyTries": (_doc, accountData) => updateMineheadDailyTries(accountData),
        // Minehead's trade multiplier consumes prepared Research without delaying early opponent rewards.
        "mineheadDropRate": (_doc, accountData) => updateMineheadDropRate(accountData),
        // Prepare the canonical account Farming level before sticker odds.
        "farmingLevel": (_doc, accountData) => updateFarmingLevel(accountData),
        // Stickers need prepared Research and companion effects; Arcade levels, Sushi unlocks and Menagerie ownership are parsed inputs.
        "farmingStickerBonuses": (_doc, accountData) => updateFarmingStickerBonuses(accountData),
        "button": (_doc, accountData) => updateButton(accountData),
        "updateOrionGlobalBonus": (_doc, accountData) => updateOrionGlobalBonus(accountData),
        "updatePoppyGlobalBonus": (_doc, accountData) => updatePoppyGlobalBonus(accountData),
        "updateBubba": (_doc, accountData) => updateBubba(accountData),
        "updateBigFish": (_doc, accountData) => updateBigFishUnlocked(accountData),
        "updateMeritocraty": (_doc, accountData) => updateMeritocratyBonus(accountData),
        "updateLegendTalents": (_doc, accountData) => updateLegendTalents(accountData),
        "mineheadBaseDamage": (_doc, accountData) => updateMineheadBaseDamage(accountData),
        // Earned Palette bonuses consume Legend Talents, not the later equipped-color Luck calculation.
        "gaming": (_doc, accountData) => updateGaming(accountData),
        "mineheadDepthCharges": (_doc, accountData) => updateMineheadDepthCharges(accountData),
        // Daily Shopping Spree and early Royal Armory Bargain inputs are ready before shared upgrade costs.
        // Parsed Research accumulation and Outpost selection combine with Compounding Outposting bonus before first-three costs.
        "updateMasterClasses": (_doc, accountData) => updateMasterClasses(accountData),
        // Tesseract prices consume both prepared Master Classes multipliers.
        "tesseractUpgradeCosts": (_doc, accountData) => updateTesseractUpgradeCosts(accountData),
        // Compass prices also require the prepared shared and first-three discounts.
        "compassUpgradeCosts": (_doc, accountData) => updateCompassUpgradeCosts(accountData),
        // Grimoire prices use the same prepared account discounts as Tesseract.
        "grimoireUpgradeCosts": (_doc, accountData) => updateGrimoireUpgradeCosts(accountData),
        "updateSlabBonusMultiplier": (_doc, accountData) => updateSlabBonusMultiplier(accountData),
        "updatePlayerDeathnote": (_doc, accountData) => updatePlayerDeathnote(accountData),
        "updatePlayerSpecialTalents": (_doc, accountData) => updatePlayerSpecialTalents(accountData),
        "emperorBonuses": (_doc, accountData) => updateEmperorBonuses(accountData),
        "summoningWinnerBonus": (_doc, accountData) => updateSummoningWinnerBonusBoost(accountData),
        "summoningWinnerImpact": (_doc, accountData) => updateSummoningWinnerImpact(accountData),
        "starSignsUnlocked": (_doc, accountData) => updateStarSignsUnlocked(accountData),
    }),
    publishes: {
        "bigFish.core": accountData => accountData.get("bigFish"),
        "masterClasses.core": accountData => accountData.get("masterClasses"),
        "gaming.core": accountData => accountData.get("gaming"),
        "tesseract.core": accountData => accountData.get("tesseract"),
        "farming.stickers": accountData => accountData.get("farming"),
        "research.core": accountData => accountData.get("research"),
        "bubba.core": accountData => accountData.get("bubba"),
        "slab.core": accountData => accountData.get("slab"),
        "summoning.core": accountData => accountData.get("summoning"),
        "deathnote.early": accountData => accountData.get("deathnote"),
    },
});

const legacyPostDivinityPreTomeBlock = defineLegacyBlock({
    id: "legacy.postDivinityPreTome",
    requires: ["legacy.postArmoryPreDivinity", "divinity.links"],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "updatePlayerTalentLevelWithoutESBonus": (_doc, accountData) => updatePlayerTalentLevelExceptESBonus(accountData),
        "family": (_doc, accountData) => calculateFamily(accountData),
        "updatePlayerTalentLevelESBonus": (_doc, accountData) => updatePlayerTalentLevelESBonus(accountData),
        "arcaneCultistImpact": (_doc, accountData) => updateArcaneCultistImpact(accountData),
        "updateAllShinies": (_doc, accountData) => updateAllShinyEffects(accountData),
        "updateInfinityStarSigns": (_doc, accountData) => updateInfinityStarSigns(accountData),
        "playerStarSigns": (_doc, accountData) => updatePlayerStarSigns(accountData),
        "cards": (_doc, accountData) => updateCards(accountData),
        "collider": (_doc, accountData) => updateAtomCollider(accountData),
        "artifacts": (_doc, accountData) => updateArtifacts(accountData),
        "islandExpeditions": (_doc, accountData) => updateIslandExpeditions(accountData),
        "sigils": (_doc, accountData) => updateSigils(accountData),
        "storage": (_doc, accountData) => updateStorage(accountData),
        // Coral Kid projections use parsed character skills and settled Divinity, Menagerie, Coral Reef, and Storage inputs.
        "coralKid": (_doc, accountData) => updateCoralKid(accountData),
        "lab": (_doc, accountData) => updateLab(accountData),
        "artifactsSlabBonus": (_doc, accountData) => updateSailingArtifactSlabBoost(accountData),
        // Journal effects consume the prepared Sailing artifact, including its Slab boost.
        "spelunkingChapterBonuses": (_doc, accountData) => updateSpelunkingChapterBonuses(accountData),
        "alchemySlabBubbles": (_doc, accountData) => updateAlchemySlabBubbles(accountData),
        "deathnoteMiniboss": (_doc, accountData) => updateDeathnoteMiniboss(accountData),
        "alchemy": (_doc, accountData) => updateAlchemy(accountData),
        "playerTalentPoints": (_doc, accountData) => updatePlayerTalentPoints(accountData),
    }),
    publishes: {
        "alchemy.core": accountData => accountData.get("alchemy"),
        "storage.core": accountData => accountData.get("storage"),
        "coralKid.core": accountData => accountData.get("coralKid"),
        "players.talentPoints": accountData => accountData.get("players"),
        "cards.core": accountData => accountData.get("cards"),
        "collider.core": accountData => accountData.get("collider"),
        "sailing.artifacts": accountData => accountData.get("sailing"),
        "islandExpeditions.core": accountData => accountData.get("islandExpeditions"),
        "sigils.core": accountData => accountData.get("sigils"),
        "lab.core": accountData => accountData.get("lab"),
        "breeding.shinies": accountData => accountData.get("breeding"),
        "deathnote.miniboss": accountData => accountData.get("deathnote"),
    },
});

const legacyPostTomeScorePreBonusesBlock = defineLegacyBlock({
    id: "legacy.postTomeScorePreBonuses",
    requires: ["legacy.postDivinityPreTome", "tome.score"],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "deathnoteWorldRanks": (_doc, accountData) => updateDeathnoteWorldRanks(accountData),
        "hole": (_doc, accountData) => updateHole(accountData),
    }),
});

const legacyPostTomePreArcadeRatesBlock = defineLegacyBlock({
    id: "legacy.postTomePreArcadeRates",
    requires: ["legacy.postTomeScorePreBonuses", "tome.bonuses"],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "sneaking": (_doc, accountData) => updateSneaking(accountData),
        "farmingCropScientist": (_doc, accountData) => updateFarmingCropScientistBonuses(accountData),
        // Prepare exalted stamp scaling after its account inputs and before stamp bonuses.
        "compassExaltedStampBonus": (_doc, accountData) => updateCompassExaltedStampBonus(accountData),
        "stamps": (_doc, accountData) => updateStamps(accountData),
        // Well rates use calculated Cavern Resource Stamp bonuses.
        "holeWell": (_doc, accountData) => updateHoleWell(accountData),
        "forge": (_doc, accountData) => updateForge(accountData.get("forge"), accountData.get("gems"), accountData.get("menagerie"), accountData.get("cards")),
        "worshipTotalizer": (_doc, accountData) => updateWorshipTotalizer(accountData),
    }),
    publishes: {
        "stamps.core": accountData => accountData.get("stamps"),
        "farming.core": accountData => accountData.get("farming"),
    },
});

const legacyPostArcadePreDivinityBlessingsBlock = defineLegacyBlock({
    id: "legacy.postArcadePreDivinityBlessings",
    requires: ["legacy.postTomePreArcadeRates", "arcade.rates"],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "cooking": (_doc, accountData) => updateCooking(accountData),
        "statueBuffs": (_doc, accountData) => updateStatueBonuses(accountData),
        "sailing": (_doc, accountData) => updateSailing(accountData),
        "breeding": (_doc, accountData) => updateBreeding(accountData),
        "shrines": (_doc, accountData) => updateShrines(accountData),
        // Gallery consumes settled Alchemy, Cards and character-specific Lab chips.
        "gallery": (_doc, accountData) => updateGallery(accountData),
        // Hat Rack consumes settled Minehead, companion, Event Shop and Sushi state.
        "hatRack": (_doc, accountData) => updateHatRack(accountData),
        // Cape Vine reads prepared Hat Rack properties and companion bonuses before equipment replacement.
        "capeVine": (_doc, accountData) => updateCapeVine(accountData),
        // Sushi consumes settled Arcade, Gaming, Collider, Sailing, Research, Button, Jelly and Minehead state.
        "sushiStation": (_doc, accountData) => updateSushiStation(accountData),
        "updatePoppyFishPerCatch": (_doc, accountData) => updatePoppyFishPerCatch(accountData),
        "updateBubbaMeatRate": (_doc, accountData) => updateBubbaMeatRate(accountData),
        "mineheadCurrencyGain": (_doc, accountData) => updateMineheadCurrencyGain(accountData),
        "players": (_doc, accountData) => updatePlayers(accountData),
        // Smithy availability uses parsed inventories after Storage and player equipment updates.
        "equipmentSetAvailability": (_doc, accountData) => updateEquipmentSetAvailability(accountData),
        // Prepare passive Prayer bonuses from parsed Superbits before capacity and later character consumers.
        "prayerPlayerBonuses": (_doc, accountData) => updatePrayerPlayerBonuses(accountData),
        "capacity": (_doc, accountData) => updateCapacity(accountData),
        "votes": (_doc, accountData) => updateVotesBonus(accountData),
        "playerTalentContexts": (_doc, accountData) => updatePlayerTalentContexts(accountData),
        // Settle Lab line widths and connections after Cooking meals and final talent contexts are ready.
        "labLineWidths": (_doc, accountData, helpers) => {
            if (updateLabLineWidths(accountData)) {
                // Recompute early Lab consumers (including Stamp-dependent Well and Capacity) when active connections change.
                updateSailingArtifactSlabBoost(accountData);
                updateAlchemy(accountData);
                helpers.refreshCapability("alchemy.core", accountData.get("alchemy"));
                helpers.runSteps([tomeScoreStep, alchemyTomeBubblesStep, tomeBonusesStep]);
                updateStamps(accountData);
                updateHoleWell(accountData);
                updateCooking(accountData);
                updateSailing(accountData);
                updateBreeding(accountData);
                updateShrines(accountData);
                updateCapacity(accountData);
                updateLabLineWidths(accountData);
            }
        },
        "speedrunBonuses": (_doc, accountData) => updateSpeedrunBonuses(accountData),
        // Refresh only Voidwalker's fourth-tab total after One Step Ahead receives its final talent inputs.
        "speedrunTalentPoints": (_doc, accountData) => updateSpeedrunTalentPoints(accountData),
        // Gemstone effects use each character's final actual talent level.
        "sneakingGemstones": (_doc, accountData) => updateSneakingGemstones(accountData),
        // Prepare Will Of The Eldest's account-wide level cap before attribute source consumers.
        "attributeTalents": (_doc, accountData) => updateAttributeTalents(accountData),
        // Beginner Best Class uses its own beginner-line level cap before weapon-power consumers.
        "powerTalents": (_doc, accountData) => updatePowerTalents(accountData),
        // Land Rank bonuses use final recipient contexts before stat consumers and Farming display snapshots.
        "farmingLandRankBonuses": (_doc, accountData) => updateFarmingLandRankBonuses(accountData),
        // Equipment and Obol attribute modifiers consume each character's final talent context.
        "equipmentProperties": (_doc, accountData) => updateEquipmentProperties(accountData),
        "goldenFood": (_doc, accountData) => updateGoldenFood(accountData),
        // Calculate primary attributes after Golden Food and before attribute-dependent health.
        "playerStats": (_doc, accountData) => updatePlayerStats(accountData),
        // Prepare each character's normal maxima before player-aware efficiency consumers.
        "playerHealth": (_doc, accountData) => updatePlayerHealth(accountData),
        "playerPowers": (_doc, accountData) => updatePlayerPowers(accountData),
        "playerSecondaryStats": (_doc, accountData) => updatePlayerSecondaryStats(accountData),
        // Drop rate follows Luck and every prepared persistent source, including late Lab and Sigil results.
        "playerDropRates": (_doc, accountData) => updatePlayerDropRates(accountData),
        "printer": (_doc, accountData) => updatePrinter(accountData),
        "worship": (_doc, accountData) => updateWorship(accountData),
        "account": (_doc, accountData) => updateAccount(accountData),
        "construction": (_doc, accountData) => updateConstruction(accountData),
        "deathnoteEquinox": (_doc, accountData) => updateDeathnote(accountData),
        "equinox": (_doc, accountData) => updateEquinoxBar(accountData),
        // Nobisect reads independent all-skill efficiency after attributes and health-scaled bubbles are ready.
        "allEfficiencies": (_doc, accountData) => updateAllEfficiencies(accountData),
    }),
    publishes: {
        "players.final": accountData => accountData.get("players"),
        "skilling.allEfficiencies": accountData => accountData.get("skilling"),
        "alchemy.settled": accountData => accountData.get("alchemy"),
    },
});

const legacyLateCoreBlock = defineLegacyBlock({
    id: "legacy.lateCore",
    requires: ["legacy.postArcadePreDivinityBlessings", "divinity.blessings"],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "updatePlayerSkillStatsDN": (_doc, accountData) => updatePlayerSkillStatsDN(accountData),
        // Talent contexts and caps are settled above; prepare Right Hand before shared skill efficiency reads it.
        "rightHandOfActionBonuses": (_doc, accountData) => updateRightHandOfActionBonuses(accountData),
        "updateSkillEfficiencies": (_doc, accountData) => updateSkillEfficiencies(accountData),
        "updateHoleCharacterCapabilities": (_doc, accountData) => updateHoleCharacterCapabilities(accountData),
        // Persistent POW consumes settled producers and effective account upgrade bonuses.
        "spelunkingUpgradeBonuses": (_doc, accountData) => updateSpelunkingUpgradeBonuses(accountData),
        "spelunkingPower": (_doc, accountData) => updateSpelunkingPower(accountData),
        // Saved metrics use final character inputs and effective account upgrade bonuses.
        "spelunkingAccountMetrics": (_doc, accountData) => updateSpelunkingAccountMetrics(accountData),
        // Calculate Meritocracy and Star Sign bonuses before character-specific Construction rates.
        "meritocratyLate": (_doc, accountData) => updateMeritocratyLate(accountData),
        "allSkillExperienceMultiplier": (_doc, accountData) => updateAllSkillExperienceMultiplier(accountData),
        // Daily ribbons use the highest Ribbon Winning bonus across characters and the final Meritocracy bonus.
        "cookingRibbons": (_doc, accountData) => updateCookingRibbons(accountData),
        "starSignMeritocracyBonus": (_doc, accountData) => updateStarSignMeritocracyBonus(accountData),
        "storageGreenstacks": (_doc, accountData) => updateStorageGreenstacks(accountData),
        "alchemyDailyBubbleProgression": (_doc, accountData) => updateAlchemyDailyBubbleProgression(accountData),
        "constructionBuildingTiming": (_doc, accountData) => updateConstructionBuildingTiming(accountData),
        // Refinery rates use prepared cycle times, Printer output, Merits and Companions.
        "refinery": (_doc, accountData) => updateRefinery(accountData),
        "refinerySustainability": (_doc, accountData) => updateRefinerySustainability(accountData),
        // Shared skill EXP uses final talent contexts and settled account bonuses before Anvil calculations.
        "allSkillExperienceBonuses": (_doc, accountData) => (accountData.get("skilling") as Skilling).updateAllSkillExperienceBonuses(accountData),
    }),
});

const legacyPostEarlyBlock = defineLegacyBlock({
    id: "legacy.postEarly",
    requires: ["legacy.lateCore"],
    phaseLabel: "post-post-processing",
    persistResult: true,
    entries: toLegacyEntries({
        "jellyOperator": (_doc, accountData) => updateJellyOperatorPresentation(accountData),
        "updateSummoningUpgrades": (_doc, accountData) => updateSummoningUpgrades(accountData),
        "updateWorshipTotemsSoulGainBonuses": (_doc, accountData) => updateTotemsBonuses(accountData),
        "updateOrionFeatherRate": (_doc, accountData) => updateOrionFeatherRate(accountData),
        "updatePoppyFishRate": (_doc, accountData) => updatePoppyFishRate(accountData),
        "stamps": (_doc, accountData) => updateStampMaxCarry(accountData),
        "traps": (_doc, accountData) => updateTrapDisplayData(accountData),
        "slab": (_doc, accountData) => updateSlabBonusDisplay(accountData),
        "islandRewardPossession": (_doc, accountData) => updateIslandRewardPossession(accountData),
        "playersExtraMaths": (_doc, accountData) => playerExtraCalculations(accountData),
        "artifactBuildSpeed": (_doc, accountData) => updateArtifactBuildSpeed(accountData),
        "anvil": (_doc, accountData) => updateAnvil(accountData),
        "sailing": (_doc, accountData) => updateMinTravelTimeAndSpeed(accountData),
        "sailingCaptainExperience": (_doc, accountData) => updateSailingCaptainExperience(accountData),
        "farming": (_doc, accountData) => updateFarmingDisplayData(accountData),
        "sigilsChargeSpeed": (_doc, accountData) => updateSigilsChargeSpeed(accountData),
        "breedingShinyAndBreedingSpeed": (_doc, accountData) => updateBreedingDisplayData(accountData),
        "petBeastmaster": (_doc, accountData) => updateBeastMasterImpact(accountData),
        "compassDamageEfficiency": (_doc, accountData) => updateCompassDamageEfficiency(accountData),
        "grimoireEfficiency": (_doc, accountData) => updateGrimoireEfficiency(accountData),
        "emperorMaxAttempts": (_doc, accountData) => updateEmperorMaxAttempts(accountData),
        "tesseractEfficiency": (_doc, accountData) => updateTesseractEfficiency(accountData),
        "coralReefDailyGains": (_doc, accountData) => updateCoralReefDailyGain(accountData),
        "nonDepositedZenithClusters": (_doc, accountData) => updateNonDepositedZenithClusters(accountData),
    }),
});

const legacyPostLateBlock = defineLegacyBlock({
    id: "legacy.postLate",
    requires: ["legacy.postEarly", "royalArmory.final"],
    phaseLabel: "post-post-processing",
    persistResult: true,
    entries: toLegacyEntries({
        // Shared ninja inputs need settled account Star Signs and final talent, statue, ballot, and Land Rank bonuses.
        "sneakingNinjas": (_doc, accountData) => updateSneakingNinjas(accountData),
        // Omnijade summaries and Charm Collector need the prepared permanent charms and settled account providers.
        "sneakingOmnijade": (_doc, accountData) => updateSneakingOmnijade(accountData),
        "shinyCritterRewardMultiplier": (_doc, accountData) => updateShinyCritterRewardMultiplier(accountData),
        // Numerical stamina inputs need late Royal Armory and Meritocracy before page-stack preparation.
        "spelunkingLateCalculations": (_doc, accountData) => updateSpelunkingLateCalculations(accountData),
        "spelunkingPresentation": (_doc, accountData) => updateSpelunkingPresentation(accountData),
        // These Gaming results are UI-only; Imports, Garden and Palette chances need the settled account inputs above.
        "gaming": (_doc, accountData) => updateGamingDisplay(accountData),
        // Research presentation needs settled producers and the selected Royal Outpost's late inputs.
        "researchDisplay": (_doc, accountData) => updateResearchDisplay(accountData),
        // Hole inspection uses settled account bonuses, Player contexts and matching Statue bonuses.
        "holePresentation": (_doc, accountData) => updateHolePresentation(accountData),
        "menagerieMissions": (_doc, accountData) => updateMenagerieMissions(accountData),
        // Button task progress uses settled account and character results.
        "buttonTaskProgress": (_doc, accountData) => updateButtonTaskProgress(accountData),
        // Library eligibility uses settled account bonuses and each character's class.
        "libraryBookLevels": (_doc, accountData) => updateLibraryBookLevels(accountData),
        // Talent presentation needs final character inputs, account sources, and prepared Library eligibility.
        "playerTalentPresentation": (_doc, accountData) => updatePlayerTalentPresentation(accountData),
        "divinityRates": (_doc, accountData) => updateDivinityRates(accountData),
        // Weekly task inputs need final character, capacity, stamp, shrine, prayer, and companion preparation.
        "weeklyBoss": (_doc, accountData) => {
            updateWeeklyBoss(accountData);
            return (accountData.get("account") as Account).weeklyBoss;
        },
        "speedrun": (_doc, accountData) => {
            updateSpeedrun(accountData);
            // This map stores updater returns, so retain the registered domain.
            return accountData.get("speedrun");
        },
        // Brewing needs final attributes, talent bonuses, Star Signs, and shared bonuses. Liquids need final capacity bonuses.
        "alchemy": (_doc, accountData) => {
            updateAlchemyBrewing(accountData);
            return updateAlchemyLiquids(accountData);
        },
        // Late character combat and AFK breakdowns consume every settled account and character domain.
        "playerCombatBreakdowns": (_doc, accountData) => updatePlayerCombatBreakdowns(accountData),
        // Sneaking ninja rate breakdowns consume final talent contexts and account multipliers.
        "sneakingRates": (_doc, accountData) => updateSneakingRates(accountData),
        // Alerts evaluate after all late display and calculation updaters finish.
        "alerts": (_doc, accountData) => updateAlerts(accountData),
    }),
});

export const calculationPipelineNodes: readonly PipelineNode[] = [
    arcadeBonusesStep,
    divinityDootStep,
    playersActiveBubblesStep,
    legacyEarlyPreArmoryBlock,
    royalArmoryEarlyStep,
    legacyPostArmoryPreDivinityBlock,
    divinityLinksStep,
    legacyPostDivinityPreTomeBlock,
    tomeScoreStep,
    legacyPostTomeScorePreBonusesBlock,
    alchemyTomeBubblesStep,
    tomeBonusesStep,
    legacyPostTomePreArcadeRatesBlock,
    arcadeRatesStep,
    legacyPostArcadePreDivinityBlessingsBlock,
    divinityBlessingsStep,
    legacyLateCoreBlock,
    legacyPostEarlyBlock,
    royalArmoryFinalStep,
    legacyPostLateBlock,
];

export const parsedCapabilityIds: readonly string[] = createDomainList().map(
    domain => `${domain.getDataKey()}.parsed`,
);

// Compile once at module startup so missing prerequisites or cycles fail immediately.
export const defaultCompiledPipeline: CompiledPipeline = compilePipeline(
    calculationPipelineNodes,
    parsedCapabilityIds,
);

const runPipeline = (
    domains: readonly Domain[],
    accountData: Map<string, any>,
    data: Cloudsave,
    inputs: BuildSnapshotInputs,
): AccountSnapshot => {
    const {
        charNames,
        companions,
        serverVars,
        isStatic = false,
        nowMs = Date.now(),
        companionOverrides,
        failOnStepError = process.env.NODE_ENV !== "production",
        onStepError,
        pipeline = defaultCompiledPipeline,
        guardMode,
    } = inputs;

    const rawJson = data.toJSON();
    const timeAway = data.getJson<Record<string, number>>("TimeAway", {});

    accountData.set("playerNames", charNames);
    accountData.set("servervars", serverVars);
    accountData.set("OptLacc", data.get("OptLacc"));
    accountData.set("rawData", rawJson);
    accountData.set("timeAway", timeAway);
    accountData.set("ownedCompanions", companions);
    accountData.set("buildNowMs", nowMs);

    // Validate raw save timestamp and Date range before committing lastUpdated.
    const saveGlobalTime = timeAway["GlobalTime"];
    const saveTimestampDate =
        typeof saveGlobalTime === "number" && Number.isFinite(saveGlobalTime)
            ? new Date(saveGlobalTime * 1000)
            : new Date(Number.NaN);
    if (Number.isNaN(saveTimestampDate.getTime())) {
        throw new Error("Missing or invalid TimeAway.GlobalTime in save data.");
    }
    const lastUpdated = isStatic ? saveTimestampDate : new Date(nowMs);
    if (Number.isNaN(lastUpdated.getTime())) {
        throw new Error("Invalid snapshot timestamp.");
    }
    accountData.set("lastUpdated", lastUpdated);

    const validCharCount = [...Array(charNames.length)].map((_, i) => data.get(`Lv0_${i}`) as number[]).filter(notUndefined).length;
    accountData.set("charCount", validCharCount);

    // Parse each domain into its fresh instance.
    domains.forEach(dataDomain => {
        const rawKeys = dataDomain.getRawKeys();
        const parseData = new Map<string, any>();
        rawKeys.forEach(raw => {
            HandleRawDataKey(raw, parseData, data, validCharCount);
        });

        parseData.set(dataDomain.getDataKey(), accountData.get(dataDomain.getDataKey()));
        parseData.set("charCount", validCharCount);
        parseData.set("OptLacc", accountData.get("OptLacc"));
        parseData.set("lastUpdated", accountData.get("lastUpdated"));
        parseData.set("itemsData", accountData.get("itemsData"));
        parseData.set("playerNames", charNames);
        parseData.set("servervars", serverVars);
        parseData.set("ownedCompanions", companions);
        parseData.set("cloudsave", data);
        parseData.set("rawData", rawJson);
        if (companionOverrides !== undefined) {
            parseData.set("companionOverrides", companionOverrides);
        }

        dataDomain.parse(parseData);
    });

    const stepContext: StepContext = {
        optionListAccount: (accountData.get("OptLacc") ?? []) as readonly (string | number)[],
        serverVars,
        timeAway,
        nowMs,
        charCount: validCharCount,
        playerNames: charNames,
    };

    const { failedSteps } = executePipeline(pipeline, accountData, stepContext, {
        cloudsave: data,
        failOnStepError,
        onStepError,
        guardMode,
    });

    // Keep player roster ordered by playerID after calculations finish.
    const players = accountData.get("players") as Player[];
    players.sort((playera, playerb) => playera.playerID > playerb.playerID ? 1 : -1);

    const snapshot = new IdleonData(accountData, lastUpdated, failedSteps);
    snapshot.initialized = true;
    return snapshot;
};

export const buildSnapshot = (
    data: Cloudsave,
    inputs: BuildSnapshotInputs,
    repositories: StaticRepositories = getSharedStaticRepositories(),
): AccountSnapshot => {
    const domains = createDomainList();
    const allItems = initAllItems(repositories);
    const accountData = initAccountDataForDomains(domains, allItems, repositories);
    return runPipeline(domains, accountData, data, inputs);
};
