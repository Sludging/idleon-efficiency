import { getSharedStaticRepositories, type StaticRepositories } from './repositories';
import { initAllItems, Item } from './items';
import { Traps, trapsCoreStep } from './world-3/traps';
import { StampAutomaticProgression, Stamps, type Stamp, updateStampMaxCarry, updateStamps } from './world-1/stamps';
import { Statues, type PlayerStatues, updateStatueBonuses } from './world-1/statues';
import {
    Players,
    playerExtraCalculations,
    playersActiveBubblesStep,
    playersLabChipsStep,
    playersLabNetworkStep,
    playersLibraryBookLevelsStep,
    updatePlayerDeathnote,
    updatePlayerStarSigns,
    updatePlayerTalentLevelExceptESBonus,
    updatePlayers,
    updatePlayerTalentLevelESBonus,
    updatePlayerTalentPoints,
    Player,
    updatePlayerSpecialTalents,
} from './player';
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
import { Refinery, refineryCoreStep } from './world-3/construction/refinery';
import { SaltLick } from './world-3/construction/saltLick';
import { Printer, printerCoreStep } from './world-3/construction/printer';
import { TaskBoard } from './tasks';
import { Cloudsave } from './cloudsave';
import { Worship, worshipCoreStep, worshipTotalizerStep } from './world-3/worship';
import {
    Construction,
    constructionBuildingTimingStep,
    constructionCoreStep,
    constructionLibraryBookLevelsStep,
} from './world-3/construction/construction';
import { updateCards, Cards, type Card } from './cards';
import { Arcade, arcadeBonusesStep, arcadeRatesStep } from './world-2/arcade';
import { ObolsData } from './world-2/obols';
import { Family, calculateFamily } from './family';
import { Dungeons } from './dungeons';
import { Forge, updateForge } from './world-1/forge';
import { Cooking, cookingCoreStep, cookingMealBonusesStep, cookingRibbonsStep } from './world-4/cooking';
import { Lab, labLoadoutsStep, labNetworkStep } from './world-4/lab';
import { Breeding, breedingCoreStep, breedingShiniesStep } from './world-4/breeding';
import { notUndefined } from '../utility';
import { Sigils, updateSigils, updateSigilsChargeSpeed } from './world-2/alchemy/sigils';
import { AnvilWrapper, updateAnvil } from './world-1/anvil';
import { Alerts, updateAlerts } from './alerts';
import { Account, updateAccount } from './account';
import { Divinity, divinityBlessingsStep, divinityDootStep, divinityLinksStep, updateDivinityRates } from './world-5/divinity';
import { Sailing, sailingCaptainExperienceStep, sailingCoreStep, sailingSpeedStep } from './world-5/sailing/sailing';
import { Gaming, gamingCoreStep, gamingDisplayStep } from './world-5/gaming';
import { AtomCollider, updateAtomCollider } from './world-3/construction/atomCollider';
import { sailingArtifactBuildSpeedStep, sailingArtifactSlabBoostStep, sailingArtifactsStep } from './world-5/sailing/artifacts';
import { Constellations, type Constellation } from './constellations';
import { Slab, slabCoreStep, slabDisplayStep } from './world-5/slab';
import { Capacity, updateCapacity } from './capacity';
import { Deathnote, deathnoteCoreStep } from './world-3/construction/deathnote';
import { Companion, Companions } from './companions';
import type { CompanionState } from './companions/companionState';
import { HandleRawDataKey } from './base/domain';
import type { Domain } from './base/domain';
import {
    compilePipeline,
    defineLegacyBlock,
    executePipeline,
    type CompiledPipeline,
    type LegacyStepEntry,
    type PipelineNode,
    type StepContext,
} from './base/pipeline';
import { Guild } from './guild';
import { Rift, riftInfiniteStarsStep, riftSneakMasteryStep } from "./world-4/rift";
import { Equinox, equinoxCoreStep } from './world-3/equinox';
import { POExtra } from './world-2/postoffice';
import {
    Sneaking,
    sneakingCoreStep,
    sneakingGemstonesStep,
    sneakingNinjasStep,
    sneakingOmnijadeStep,
    sneakingProgressionStep,
    sneakingRatesStep,
} from './world-6/sneaking';
import { Summoning, summoningCoreStep, summoningUpgradesStep } from './world-6/summoning';
import {
    Farming,
    farmingCoreStep,
    farmingDisplayStep,
    farmingLandRanksStep,
    farmingStickersStep,
} from './world-6/farming';
import { SushiStation, sushiCoreStep } from './world-7/sushi';
import { Spelunking, spelunkingCoreStep } from './world-7/spelunking';
import { ResearchGrid, researchCoreStep, researchDisplayStep } from './world-7/research';
import { Minehead, mineheadCoreStep, mineheadCombatStep, mineheadCurrencyGainStep } from './world-7/minehead';
import { Glimbo, glimboCoreStep } from './world-7/glimbo';
import { JellyOperator, jellyOperatorCoreStep, jellyOperatorPresentationStep } from './world-7/jellyOperator';
import { Button, buttonCoreStep } from './world-7/button';
import { StarSigns, starSignsLabChipStep, updateInfinityStarSigns, updateStarSignsUnlocked, updateStarSignMeritocracyBonus } from './starsigns';
import { IslandExpeditions, updateIslandExpeditions, updateIslandRewardPossession } from './world-2/islandExpedition';
import { Tome, tomeBonusesStep, tomeScoreStep } from './world-4/tome';
import { KillRoy, updateKillroy } from './world-2/killroy';
import { updateVotesBonus, Votes } from './world-2/votes';
import {
    Hole,
    holeCharacterCapabilitiesStep,
    holeCoreStep,
    holePresentationStep,
    holeUpgradeEffectsStep,
    holeWellStep,
} from './world-5/hole/hole';
import { UpgradeVault, upgradeVaultCoreStep } from './upgradeVault';
import { Grimoire, updateGrimoireEfficiency, updateGrimoireUpgradeCosts } from './grimoire';
import { Tesseract, updateArcaneCultistImpact, updateTesseractEfficiency, updateTesseractUpgradeCosts } from './tesseract';
import { Compass, updateCompassDamageEfficiency, updateCompassExaltedStampBonus, updateCompassUpgradeCosts } from './compass';
import { Emperor, emperorCoreStep } from './world-6/emperor';
import { RoyalArmory, royalArmoryEarlyStep, royalArmoryFinalStep } from './world-6/royalArmory/royalArmory';
import { EquipmentSets, updateEquipmentSetAvailability } from './misc/equipmentSets';
import { EventShop } from './eventShop';
import { Friends, updateFriends } from './friends';
import { Clamworks, clamworksCoreStep } from './world-7/clamworks';
import { Meritocraty, meritocratyCoreStep } from './world-7/meritocraty';
import { LegendTalents, legendTalentsCoreStep } from './world-7/legendTalents';
import { MasterClasses, updateMasterClasses } from './masterClasses';
import { CoralKid, coralKidCoreStep } from './world-7/coralKid';
import { Bubba, updateBubba, updateBubbaMeatRate } from './world-3/bubba';
import { BigFish, bigFishCoreStep } from './world-7/bigFish';
import { CoralReef, coralReefDailyGainStep, coralReefMaximumLevelsStep } from './world-7/coralReef';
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
import { Menagerie, menagerieMissionsStep, menageriePreparedStep } from "./menagerie";
import { Speedrun, updateSpeedrunBonuses } from './speedrun';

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
        statues: PlayerStatues[];
        anvil: AnvilWrapper;
        prayers: Prayer[];
        cards: Card[];
        goldenFood: GoldenFood;
        bribes: Bribe[];
        guild: Guild;
        gems: GemStore;
        achievements: Achievement[];
        shrines: Shrine[];
        storage: Storage;
        constellations: Constellation[];
        quests: Quests;
        saltLick: SaltLick;
        taskboard: TaskBoard;
        obols: ObolsData;
        dungeons: Dungeons;
        forge: Forge;
        sigils: Sigils;
        account: Account;
        collider: AtomCollider;
        capacity: Capacity;
        family: Family;
        alerts: Alerts;
        POExtra: POExtra;
        speedrun: Speedrun;
        islandExpeditions: IslandExpeditions;
        companions: Companion[];
        killroy: KillRoy;
        votes: Votes;
        grimoire: Grimoire;
        tesseract: Tesseract;
        compass: Compass;
        equipmentSets: EquipmentSets;
        eventShop: EventShop;
        friends: Friends;
        masterClasses: MasterClasses;
        bubba: Bubba;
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
    }

    interface CapabilityMap {
        "killroy.core": KillRoy;
        "masterClasses.core": MasterClasses;
        "tesseract.core": Tesseract;
        "bubba.core": Bubba;
        "alchemy.core": Alchemy;
        "storage.core": Storage;
        "players.talentLevelES": Player[];
        "players.talentPoints": Player[];
        "cards.core": Card[];
        "collider.core": AtomCollider;
        "family.core": Family;
        "islandExpeditions.core": IslandExpeditions;
        "sigils.core": Sigils;
        "stamps.core": Stamp[][];
        "players.talentContexts": Player[];
        "players.final": Player[];
        "players.extraMaths": Player[];
        "skilling.allEfficiencies": Skilling;
        "skilling.skillEfficiencies": Skilling;
        "skilling.allSkillExperienceMultiplier": Skilling;
        "alchemy.settled": Alchemy;
        "statues.core": PlayerStatues[];
        "gallery.core": Gallery;
        "equipmentSets.core": EquipmentSets;
        "prayers.core": Prayer[];
        "stamps.settled": Stamp[][];
        "votes.core": Votes;
        "account.core": Account;
        "starsigns.settled": StarSigns;
        "legacy.postArmoryPreDivinity": void;
        "legacy.postDivinityPreLab": void;
        "legacy.postLabPreTome": void;
        "legacy.postTomePreArcadeRates": void;
        "legacy.postArcadeToLab": void;
        "legacy.postLabPreDivinityBlessings": void;
        "legacy.lateCore": void;
        "legacy.postEarly": void;
        "legacy.postFinal": void;
    }
}

const toLegacyEntries = (
    map: Record<string, (doc: Cloudsave, accountData: Map<string, any>) => unknown>,
): LegacyStepEntry[] =>
    Object.entries(map).map(([key, run]) => ({ key, run }));

const legacyPostArmoryPreDivinityBlock = defineLegacyBlock({
    id: "legacy.postArmoryPreDivinity",
    requires: [
        "breeding.shinies",
        "deathnote.core",
        "royalArmory.early",
        "arcade.bonuses",
        "divinity.doot",
        "players.activeBubbles",
        "menagerie.prepared",
        "coralReef.maximumLevels",
        "clamworks.core",
        "minehead.combat",
        "button.core",
        "bigFish.core",
        "meritocraty.core",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        // Friend Bonuses consumes parsed companion and Event Shop state.
        "friends": (_doc, accountData) => updateFriends(accountData),
        // Killroy uses Rift progress and prepares run requirements before shared bonuses.
        "killroy": (_doc, accountData) => updateKillroy(accountData),
        "updateOrionGlobalBonus": (_doc, accountData) => updateOrionGlobalBonus(accountData),
        "updatePoppyGlobalBonus": (_doc, accountData) => updatePoppyGlobalBonus(accountData),
        "updateBubba": (_doc, accountData) => updateBubba(accountData),
        // Daily Shopping Spree and early Royal Armory Bargain inputs are ready before shared upgrade costs.
        // Parsed Research accumulation and Outpost selection combine with Compounding Outposting bonus before first-three costs.
        "updateMasterClasses": (_doc, accountData) => updateMasterClasses(accountData),
        // Tesseract prices consume both prepared Master Classes multipliers.
        "tesseractUpgradeCosts": (_doc, accountData) => updateTesseractUpgradeCosts(accountData),
        // Compass prices also require the prepared shared and first-three discounts.
        "compassUpgradeCosts": (_doc, accountData) => updateCompassUpgradeCosts(accountData),
        // Grimoire prices use the same prepared account discounts as Tesseract.
        "grimoireUpgradeCosts": (_doc, accountData) => updateGrimoireUpgradeCosts(accountData),
        "updatePlayerDeathnote": (_doc, accountData) => updatePlayerDeathnote(accountData),
        "updatePlayerSpecialTalents": (_doc, accountData) => updatePlayerSpecialTalents(accountData),
        "starSignsUnlocked": (_doc, accountData) => updateStarSignsUnlocked(accountData),
    }),
    publishes: {
        "killroy.core": accountData => accountData.get("killroy"),
        "masterClasses.core": accountData => accountData.get("masterClasses"),
        "tesseract.core": accountData => accountData.get("tesseract"),
        "bubba.core": accountData => accountData.get("bubba"),
    },
});

const legacyPostDivinityPreLabBlock = defineLegacyBlock({
    id: "legacy.postDivinityPreLab",
    requires: [
        "legacy.postArmoryPreDivinity",
        "divinity.links",
        "gaming.core",
        "slab.core",
        "summoning.core",
        "sailing.artifacts",
        "rift.infiniteStars",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "updatePlayerTalentLevelWithoutESBonus": (_doc, accountData) => updatePlayerTalentLevelExceptESBonus(accountData),
        "family": (_doc, accountData) => calculateFamily(accountData),
        "updatePlayerTalentLevelESBonus": (_doc, accountData) => updatePlayerTalentLevelESBonus(accountData),
        "arcaneCultistImpact": (_doc, accountData) => updateArcaneCultistImpact(accountData),
        "updateInfinityStarSigns": (_doc, accountData) => updateInfinityStarSigns(accountData),
        "playerStarSigns": (_doc, accountData) => updatePlayerStarSigns(accountData),
        "cards": (_doc, accountData) => updateCards(accountData),
        "collider": (_doc, accountData) => updateAtomCollider(accountData),
        "islandExpeditions": (_doc, accountData) => updateIslandExpeditions(accountData),
        "sigils": (_doc, accountData) => updateSigils(accountData),
        "storage": (_doc, accountData) => updateStorage(accountData),
    }),
    publishes: {
        "players.talentLevelES": accountData => accountData.get("players"),
        "cards.core": accountData => accountData.get("cards"),
        "collider.core": accountData => accountData.get("collider"),
        "family.core": accountData => accountData.get("family"),
        "islandExpeditions.core": accountData => accountData.get("islandExpeditions"),
        "sigils.core": accountData => accountData.get("sigils"),
        "storage.core": accountData => accountData.get("storage"),
    },
});

const legacyPostLabPreTomeBlock = defineLegacyBlock({
    id: "legacy.postLabPreTome",
    requires: [
        "legacy.postDivinityPreLab",
        "lab.network",
        "players.labChips",
        "starsigns.labChip",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "alchemySlabBubbles": (_doc, accountData) => updateAlchemySlabBubbles(accountData),
        "alchemy": (_doc, accountData) => updateAlchemy(accountData),
        "playerTalentPoints": (_doc, accountData) => updatePlayerTalentPoints(accountData),
    }),
    publishes: {
        "alchemy.core": accountData => accountData.get("alchemy"),
        "players.talentPoints": accountData => accountData.get("players"),
    },
});

const legacyPostTomePreArcadeRatesBlock = defineLegacyBlock({
    id: "legacy.postTomePreArcadeRates",
    requires: [
        "legacy.postLabPreTome",
        "tome.bonuses",
        "hole.core",
        "farming.core",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        // Prepare exalted stamp scaling after its account inputs and before stamp bonuses.
        "compassExaltedStampBonus": (_doc, accountData) => updateCompassExaltedStampBonus(accountData),
        "stamps": (_doc, accountData) => updateStamps(accountData),
        "forge": (_doc, accountData) => updateForge(accountData.get("forge"), accountData.get("gems"), accountData.get("menagerie"), accountData.get("cards")),
    }),
    publishes: {
        "alchemy.settled": accountData => accountData.get("alchemy"),
        "stamps.core": accountData => accountData.get("stamps"),
        "stamps.settled": accountData => accountData.get("stamps"),
    },
});

const legacyPostArcadeToLabBlock = defineLegacyBlock({
    id: "legacy.postArcadeToLab",
    requires: [
        "legacy.postTomePreArcadeRates",
        "arcade.rates",
        "sushi.core",
        "coralKid.core",
        "glimbo.core",
        "upgradeVault.core",
        "farming.core",
        "sailing.artifactSlabBoost",
        "players.labNetwork",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "statueBuffs": (_doc, accountData) => updateStatueBonuses(accountData),
        "shrines": (_doc, accountData) => updateShrines(accountData),
        // Gallery consumes settled Alchemy, Cards and character-specific Lab chips.
        "gallery": (_doc, accountData) => updateGallery(accountData),
        // Hat Rack consumes settled Minehead, companion, Event Shop and Sushi state.
        "hatRack": (_doc, accountData) => updateHatRack(accountData),
        // Cape Vine reads prepared Hat Rack properties and companion bonuses before equipment replacement.
        "capeVine": (_doc, accountData) => updateCapeVine(accountData),
        "updatePoppyFishPerCatch": (_doc, accountData) => updatePoppyFishPerCatch(accountData),
        "updateBubbaMeatRate": (_doc, accountData) => updateBubbaMeatRate(accountData),
        "players": (_doc, accountData) => updatePlayers(accountData),
        // Smithy availability uses parsed inventories after Storage and player equipment updates.
        "equipmentSetAvailability": (_doc, accountData) => updateEquipmentSetAvailability(accountData),
        // Prepare passive Prayer bonuses from parsed Superbits before capacity and later character consumers.
        "prayerPlayerBonuses": (_doc, accountData) => updatePrayerPlayerBonuses(accountData),
        "capacity": (_doc, accountData) => updateCapacity(accountData),
        "votes": (_doc, accountData) => updateVotesBonus(accountData),
        "playerTalentContexts": (_doc, accountData) => updatePlayerTalentContexts(accountData),
        "speedrunBonuses": (_doc, accountData) => updateSpeedrunBonuses(accountData),
        // Refresh only Voidwalker's fourth-tab total after One Step Ahead receives its final talent inputs.
        "speedrunTalentPoints": (_doc, accountData) => updateSpeedrunTalentPoints(accountData),
    }),
    publishes: {
        "players.talentContexts": accountData => accountData.get("players"),
        "statues.core": accountData => accountData.get("statues"),
        "gallery.core": accountData => accountData.get("gallery"),
        "equipmentSets.core": accountData => accountData.get("equipmentSets"),
        "prayers.core": accountData => accountData.get("prayers"),
        "votes.core": accountData => accountData.get("votes"),
    },
});

const legacyPostLabPreDivinityBlessingsBlock = defineLegacyBlock({
    id: "legacy.postLabPreDivinityBlessings",
    requires: [
        "legacy.postArcadeToLab",
        "cooking.core",
        "construction.core",
        "equinox.core",
        "sneaking.gemstones",
        "farming.landRanks",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        // Prepare Will Of The Eldest's account-wide level cap before attribute source consumers.
        "attributeTalents": (_doc, accountData) => updateAttributeTalents(accountData),
        // Beginner Best Class uses its own beginner-line level cap before weapon-power consumers.
        "powerTalents": (_doc, accountData) => updatePowerTalents(accountData),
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
        "account": (_doc, accountData) => updateAccount(accountData),
        // Nobisect reads independent all-skill efficiency after attributes and health-scaled bubbles are ready.
        "allEfficiencies": (_doc, accountData) => updateAllEfficiencies(accountData),
    }),
    publishes: {
        "players.final": accountData => accountData.get("players"),
        "skilling.allEfficiencies": accountData => accountData.get("skilling"),
        "account.core": accountData => accountData.get("account"),
    },
});

const legacyLateCoreBlock = defineLegacyBlock({
    id: "legacy.lateCore",
    requires: [
        "legacy.postLabPreDivinityBlessings",
        "divinity.blessings",
        "printer.core",
        "worship.core",
    ],
    phaseLabel: "post-processing",
    persistResult: false,
    entries: toLegacyEntries({
        "updatePlayerSkillStatsDN": (_doc, accountData) => updatePlayerSkillStatsDN(accountData),
        // Talent contexts and caps are settled above; prepare Right Hand before shared skill efficiency reads it.
        "rightHandOfActionBonuses": (_doc, accountData) => updateRightHandOfActionBonuses(accountData),
        "updateSkillEfficiencies": (_doc, accountData) => updateSkillEfficiencies(accountData),
        "allSkillExperienceMultiplier": (_doc, accountData) => updateAllSkillExperienceMultiplier(accountData),
        "starSignMeritocracyBonus": (_doc, accountData) => updateStarSignMeritocracyBonus(accountData),
        "storageGreenstacks": (_doc, accountData) => updateStorageGreenstacks(accountData),
        "alchemyDailyBubbleProgression": (_doc, accountData) => updateAlchemyDailyBubbleProgression(accountData),
        // Shared skill EXP uses final talent contexts and settled account bonuses before Anvil calculations.
        "allSkillExperienceBonuses": (_doc, accountData) => (accountData.get("skilling") as Skilling).updateAllSkillExperienceBonuses(accountData),
    }),
    publishes: {
        "starsigns.settled": accountData => accountData.get("starsigns"),
        "skilling.skillEfficiencies": accountData => accountData.get("skilling"),
        "skilling.allSkillExperienceMultiplier": accountData => accountData.get("skilling"),
    },
});

const legacyPostEarlyBlock = defineLegacyBlock({
    id: "legacy.postEarly",
    requires: [
        "legacy.lateCore",
        "cooking.ribbons",
        "construction.buildingTiming",
        "refinery.core",
        "breeding.core",
        "traps.core",
    ],
    phaseLabel: "post-post-processing",
    persistResult: true,
    entries: toLegacyEntries({
        "updateOrionFeatherRate": (_doc, accountData) => updateOrionFeatherRate(accountData),
        "updatePoppyFishRate": (_doc, accountData) => updatePoppyFishRate(accountData),
        "stamps": (_doc, accountData) => updateStampMaxCarry(accountData),
        "islandRewardPossession": (_doc, accountData) => updateIslandRewardPossession(accountData),
        "playersExtraMaths": (_doc, accountData) => playerExtraCalculations(accountData),
        "anvil": (_doc, accountData) => updateAnvil(accountData),
        "sigilsChargeSpeed": (_doc, accountData) => updateSigilsChargeSpeed(accountData),
        "compassDamageEfficiency": (_doc, accountData) => updateCompassDamageEfficiency(accountData),
        "grimoireEfficiency": (_doc, accountData) => updateGrimoireEfficiency(accountData),
        "tesseractEfficiency": (_doc, accountData) => updateTesseractEfficiency(accountData),
        "nonDepositedZenithClusters": (_doc, accountData) => updateNonDepositedZenithClusters(accountData),
    }),
    publishes: {
        "players.extraMaths": accountData => accountData.get("players"),
    },
});

const legacyPostFinalBlock = defineLegacyBlock({
    id: "legacy.postFinal",
    requires: [
        "legacy.postEarly",
        "royalArmory.final",
        "jellyOperator.presentation",
        "coralReef.dailyGain",
        "minehead.currencyGain",
        "spelunking.core",
        "research.display",
        "menagerie.missions",
        "gaming.display",
        "summoning.upgrades",
        "slab.display",
        "sailing.artifactBuildSpeed",
        "sailing.speed",
        "sailing.captainExperience",
        "farming.display",
        "hole.presentation",
        "sneaking.omnijade",
        "sneaking.rates",
        "rift.sneakMastery",
        "players.libraryBookLevels",
    ],
    phaseLabel: "post-post-processing",
    persistResult: true,
    entries: toLegacyEntries({
        // Button task progress uses settled account and character results.
        "buttonTaskProgress": (_doc, accountData) => updateButtonTaskProgress(accountData),
        // Talent presentation needs final character inputs, account sources, and prepared Library eligibility.
        "playerTalentPresentation": (_doc, accountData) => updatePlayerTalentPresentation(accountData),
        "divinityRates": (_doc, accountData) => updateDivinityRates(accountData),
        // Brewing needs final attributes, talent bonuses, Star Signs, and shared bonuses. Liquids need final capacity bonuses.
        "alchemy": (_doc, accountData) => {
            updateAlchemyBrewing(accountData);
            return updateAlchemyLiquids(accountData);
        },
        // Late character combat and AFK breakdowns consume every settled account and character domain.
        "playerCombatBreakdowns": (_doc, accountData) => updatePlayerCombatBreakdowns(accountData),
        // Alerts evaluate after all late display and calculation updaters finish.
        "alerts": (_doc, accountData) => updateAlerts(accountData),
    }),
});

export const calculationPipelineNodes: readonly PipelineNode[] = [
    arcadeBonusesStep,
    divinityDootStep,
    playersActiveBubblesStep,
    breedingShiniesStep,
    deathnoteCoreStep,
    riftInfiniteStarsStep,
    labLoadoutsStep,
    sneakingProgressionStep,
    riftSneakMasteryStep,
    holeUpgradeEffectsStep,
    sailingArtifactsStep,
    menageriePreparedStep,
    clamworksCoreStep,
    coralReefMaximumLevelsStep,
    mineheadCoreStep,
    jellyOperatorCoreStep,
    researchCoreStep,
    buttonCoreStep,
    bigFishCoreStep,
    legendTalentsCoreStep,
    meritocratyCoreStep,
    mineheadCombatStep,
    farmingStickersStep,
    gamingCoreStep,
    worshipTotalizerStep,
    slabCoreStep,
    emperorCoreStep,
    summoningCoreStep,
    cookingMealBonusesStep,
    royalArmoryEarlyStep,
    legacyPostArmoryPreDivinityBlock,
    divinityLinksStep,
    legacyPostDivinityPreLabBlock,
    playersLabChipsStep,
    starSignsLabChipStep,
    labNetworkStep,
    playersLabNetworkStep,
    legacyPostLabPreTomeBlock,
    sailingArtifactSlabBoostStep,
    farmingCoreStep,
    coralKidCoreStep,
    glimboCoreStep,
    upgradeVaultCoreStep,
    sushiCoreStep,
    tomeScoreStep,
    holeCoreStep,
    alchemyTomeBubblesStep,
    tomeBonusesStep,
    legacyPostTomePreArcadeRatesBlock,
    arcadeRatesStep,
    legacyPostArcadeToLabBlock,
    cookingCoreStep,
    constructionCoreStep,
    equinoxCoreStep,
    sneakingCoreStep,
    sneakingGemstonesStep,
    farmingLandRanksStep,
    holeWellStep,
    legacyPostLabPreDivinityBlessingsBlock,
    printerCoreStep,
    worshipCoreStep,
    mineheadCurrencyGainStep,
    divinityBlessingsStep,
    legacyLateCoreBlock,
    cookingRibbonsStep,
    constructionBuildingTimingStep,
    refineryCoreStep,
    breedingCoreStep,
    trapsCoreStep,
    holeCharacterCapabilitiesStep,
    sailingCoreStep,
    constructionLibraryBookLevelsStep,
    playersLibraryBookLevelsStep,
    summoningUpgradesStep,
    slabDisplayStep,
    sailingSpeedStep,
    sailingCaptainExperienceStep,
    farmingDisplayStep,
    legacyPostEarlyBlock,
    sailingArtifactBuildSpeedStep,
    jellyOperatorPresentationStep,
    coralReefDailyGainStep,
    royalArmoryFinalStep,
    spelunkingCoreStep,
    researchDisplayStep,
    sneakingNinjasStep,
    sneakingOmnijadeStep,
    sneakingRatesStep,
    gamingDisplayStep,
    holePresentationStep,
    menagerieMissionsStep,
    legacyPostFinalBlock,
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
        lastUpdatedMs: lastUpdated.getTime(),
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
