import { getSharedStaticRepositories, type StaticRepositories } from './repositories';
import { initAllItems, Item } from './items';
import { Traps, trapsCoreStep } from './world-3/traps';
import {
    StampAutomaticProgression,
    Stamps,
    stampAutomaticProgressionCoreStep,
    stampsMaxCarryStep,
    stampsSettledStep,
} from './world-1/stamps';
import { Statues, statuesCoreStep } from './world-1/statues';
import {
    Players,
    Player,
    playersActiveBubblesStep,
    playersCardsStep,
    playersDeathnoteStep,
    playersEquipmentUniqueEffectsStep,
    playersExtraMathsStep,
    playersLabChipsStep,
    playersLabNetworkStep,
    playersLibraryBookLevelsStep,
    playersSpecialTalentsStep,
    playersSpeedrunTalentPointsStep,
    playersStarSignMeritocracyStep,
    playersStarSignsStep,
    playersTalentContextsStep,
    playersTalentLevelESStep,
    playersTalentLevelPreESStep,
    playersTalentPointsStep,
} from './player';
import {
    Alchemy,
    alchemyCoreStep,
    alchemyDailyBubbleProgressionStep,
    alchemyFinalStep,
    alchemyTomeBubblesStep,
} from './world-2/alchemy/alchemy';
import { playersTalentPresentationStep } from './talentSources';
import { GoldenFood, goldenFoodCoreStep } from './golden-food';
import {
    playersEquipmentPropertiesStep,
    playersFinalStep,
    playersSkillStatsDNStep,
} from './player-stats';
import { playersCombatBreakdownsStep } from './player-combat-breakdowns';
import { buttonTaskProgressStep } from './world-7/buttonTaskProgress';
import { Bribes, type Bribe } from './world-1/bribes';
import { GemStore } from './gemPurchases';
import { Achievements, type Achievement } from './achievements';
import { Shrines, shrinesCoreStep } from './world-3/construction/shrines';
import { Storage, storageCoreStep, storageGreenstacksStep } from './storage';
import { Quests } from './quests';
import { Prayers, prayersCoreStep } from './world-3/prayers';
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
import { Cards, cardsCoreStep } from './cards';
import { Arcade, arcadeBonusesStep, arcadeRatesStep } from './world-2/arcade';
import { ObolsData, obolsCombinedStatsStep, obolsPropertiesStep } from './world-2/obols';
import { Family, familyCoreStep } from './family';
import { Dungeons } from './dungeons';
import { Forge, forgeCoreStep } from './world-1/forge';
import { Cooking, cookingCoreStep, cookingMealBonusesStep, cookingRibbonsStep } from './world-4/cooking';
import { Lab, labLoadoutsStep, labNetworkStep } from './world-4/lab';
import { Breeding, breedingCoreStep, breedingShiniesStep } from './world-4/breeding';
import { notUndefined } from '../utility';
import { Sigils, sigilsChargeSpeedStep, sigilsCoreStep } from './world-2/alchemy/sigils';
import { AnvilWrapper, anvilCoreStep } from './world-1/anvil';
import { Alerts, alertsCoreStep } from './alerts';
import { Account, accountCoreStep } from './account';
import {
    Divinity,
    divinityBlessingsStep,
    divinityDootStep,
    divinityLinksStep,
    divinityRatesStep,
} from './world-5/divinity';
import { Sailing, sailingCaptainExperienceStep, sailingCoreStep, sailingSpeedStep } from './world-5/sailing/sailing';
import { Gaming, gamingCoreStep, gamingDisplayStep } from './world-5/gaming';
import { AtomCollider, atomColliderCoreStep } from './world-3/construction/atomCollider';
import { sailingArtifactBuildSpeedStep, sailingArtifactSlabBoostStep, sailingArtifactsStep } from './world-5/sailing/artifacts';
import { Constellations, type Constellation } from './constellations';
import { Slab, slabCoreStep, slabDisplayStep } from './world-5/slab';
import { Capacity, capacityCoreStep } from './capacity';
import { Deathnote, deathnoteCoreStep } from './world-3/construction/deathnote';
import { Companion, Companions } from './companions';
import type { CompanionState } from './companions/companionState';
import { HandleRawDataKey } from './base/domain';
import type { Domain } from './base/domain';
import {
    compilePipeline,
    executePipeline,
    type CalculationStep,
    type CompiledPipeline,
    type StepContext,
} from './base/pipeline';
import type { DomainKey } from './pipeline/capabilities';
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
import {
    StarSigns,
    starSignsInfinityStep,
    starSignsLabChipStep,
    starSignsUnlockedStep,
} from './starsigns';
import {
    IslandExpeditions,
    islandExpeditionsCoreStep,
    islandExpeditionsRewardPossessionStep,
} from './world-2/islandExpedition';
import { Tome, tomeBonusesStep, tomeScoreStep } from './world-4/tome';
import { KillRoy, killroyCoreStep } from './world-2/killroy';
import { Votes, votesCoreStep } from './world-2/votes';
import {
    Hole,
    holeCharacterCapabilitiesStep,
    holeCoreStep,
    holePresentationStep,
    holeUpgradeEffectsStep,
    holeWellStep,
} from './world-5/hole/hole';
import { UpgradeVault, upgradeVaultCoreStep, upgradeVaultEfficiencyStep } from './upgradeVault';
import { Grimoire, grimoireCoreStep, grimoireEfficiencyStep } from './grimoire';
import {
    Tesseract,
    tesseractArcaneCultistStep,
    tesseractCoreStep,
    tesseractEfficiencyStep,
} from './tesseract';
import {
    Compass,
    compassEfficiencyStep,
    compassExaltedStampBonusStep,
    compassUpgradeCostsStep,
} from './compass';
import { Emperor, emperorCoreStep } from './world-6/emperor';
import { RoyalArmory, royalArmoryEarlyStep, royalArmoryFinalStep } from './world-6/royalArmory/royalArmory';
import { EquipmentSets, equipmentSetsCoreStep } from './misc/equipmentSets';
import { EventShop } from './eventShop';
import { Friends, friendsCoreStep } from './friends';
import { Clamworks, clamworksCoreStep } from './world-7/clamworks';
import { Meritocraty, meritocratyCoreStep } from './world-7/meritocraty';
import { LegendTalents, legendTalentsCoreStep } from './world-7/legendTalents';
import { MasterClasses, masterClassesCoreStep } from './masterClasses';
import { CoralKid, coralKidCoreStep } from './world-7/coralKid';
import { Bubba, bubbaCoreStep, bubbaMeatRateStep } from './world-3/bubba';
import { BigFish, bigFishCoreStep } from './world-7/bigFish';
import { CoralReef, coralReefDailyGainStep, coralReefMaximumLevelsStep } from './world-7/coralReef';
import { DancingCoral } from './world-7/dancingCoral';
import { Hoops } from './world-1/hoops';
import { Darts } from './world-1/darts';
import { Orion, orionCoreStep, orionFeatherRateStep } from './world-1/orion';
import { Poppy, poppyCoreStep, poppyFishPerCatchStep, poppyFishRateStep } from './world-2/poppy';
import { ZenithMarket, zenithMarketCoreStep } from './world-7/zenithShop';
import { Gallery, galleryCoreStep } from './world-7/gallery';
import { HatRack, hatRackCoreStep } from './world-7/hatRack';
import { CapeVine, capeVineCoreStep } from './world-4/capeVine';
import {
    Skilling,
    skillingAllEfficienciesStep,
    skillingAllSkillExperienceBonusesStep,
    skillingAllSkillExperienceMultiplierStep,
    skillingMiningExperienceStep,
    skillingSkillEfficienciesStep,
} from './skilling';
import { Menagerie, menagerieMissionsStep, menageriePreparedStep } from "./menagerie";
import { Speedrun, speedrunCoreStep } from './speedrun';
import { OreMunchers, oreMunchersRatesStep } from './world-1/oreMunchers';
import { ResourceFund } from './resourceFund';
import { DailyGifts } from './dailyGifts';

const DOMAIN_FACTORIES: readonly (readonly [DomainKey, () => Domain])[] = [
    ["stamps", () => new Stamps("stamps")],
    ["stampAutomaticProgression", () => new StampAutomaticProgression("stampAutomaticProgression")],
    ["traps", () => new Traps("traps")],
    ["statues", () => new Statues("statues")],
    ["anvil", () => new AnvilWrapper("anvil")],
    ["prayers", () => new Prayers("prayers")],
    ["cards", () => new Cards("cards")],
    ["players", () => new Players("players")],
    ["goldenFood", () => new GoldenFood("goldenFood")],
    ["alchemy", () => new Alchemy("alchemy")],
    ["bribes", () => new Bribes("bribes")],
    ["guild", () => new Guild("guild")],
    ["gems", () => new GemStore("gems")],
    ["achievements", () => new Achievements("achievements")],
    ["slab", () => new Slab("slab")],
    ["shrines", () => new Shrines("shrines")],
    ["storage", () => new Storage("storage")],
    ["constellations", () => new Constellations("constellations")],
    // TODO: Confirm quests work, it had a special JSON parsing inside which I didn't keep when converting.
    ["quests", () => new Quests("quests")],
    ["refinery", () => new Refinery("refinery")],
    ["saltLick", () => new SaltLick("saltLick")],
    ["printer", () => new Printer("printer")],
    ["taskboard", () => new TaskBoard("taskboard")],
    ["worship", () => new Worship("worship")],
    ["construction", () => new Construction("construction")],
    ["arcade", () => new Arcade("arcade")],
    ["obols", () => new ObolsData("obols")],
    ["dungeons", () => new Dungeons("dungeons")],
    ["forge", () => new Forge("forge")],
    ["cooking", () => new Cooking("cooking")],
    ["lab", () => new Lab("lab")],
    ["breeding", () => new Breeding("breeding")],
    ["sigils", () => new Sigils("sigils")],
    ["account", () => new Account("account")],
    ["divinity", () => new Divinity("divinity")],
    ["sailing", () => new Sailing("sailing")],
    ["gaming", () => new Gaming("gaming")],
    ["collider", () => new AtomCollider("collider")],
    ["capacity", () => new Capacity("capacity")],
    ["deathnote", () => new Deathnote("deathnote")],
    ["family", () => new Family("family")],
    ["alerts", () => new Alerts("alerts")],
    ["rift", () => new Rift("rift")],
    ["POExtra", () => new POExtra("POExtra")],
    ["equinox", () => new Equinox("equinox")],
    ["speedrun", () => new Speedrun("speedrun")],
    ["sneaking", () => new Sneaking("sneaking")],
    ["summoning", () => new Summoning("summoning")],
    ["farming", () => new Farming("farming")],
    ["sushi", () => new SushiStation("sushi")],
    ["spelunking", () => new Spelunking("spelunking")],
    ["research", () => new ResearchGrid("research")],
    ["minehead", () => new Minehead("minehead")],
    ["glimbo", () => new Glimbo("glimbo")],
    ["jellyOperator", () => new JellyOperator("jellyOperator")],
    ["starsigns", () => new StarSigns("starsigns")],
    ["button", () => new Button("button")],
    ["islandExpeditions", () => new IslandExpeditions("islandExpeditions")],
    ["companions", () => new Companions("companions")],
    ["tome", () => new Tome("tome")],
    ["killroy", () => new KillRoy("killroy")],
    ["votes", () => new Votes("votes")],
    ["hole", () => new Hole("hole")],
    ["upgradeVault", () => new UpgradeVault("upgradeVault")],
    ["grimoire", () => new Grimoire("grimoire")],
    ["tesseract", () => new Tesseract("tesseract")],
    ["compass", () => new Compass("compass")],
    ["emperor", () => new Emperor("emperor")],
    ["royalArmory", () => new RoyalArmory("royalArmory")],
    ["equipmentSets", () => new EquipmentSets("equipmentSets")],
    ["eventShop", () => new EventShop("eventShop")],
    ["friends", () => new Friends("friends")],
    ["clamworks", () => new Clamworks("clamworks")],
    ["meritocraty", () => new Meritocraty("meritocraty")],
    ["legendTalents", () => new LegendTalents("legendTalents")],
    ["masterClasses", () => new MasterClasses("masterClasses")],
    ["bubba", () => new Bubba("bubba")],
    ["coralKid", () => new CoralKid("coralKid")],
    ["bigFish", () => new BigFish("bigFish")],
    ["coralReef", () => new CoralReef("coralReef")],
    ["dancingCoral", () => new DancingCoral("dancingCoral")],
    ["hoops", () => new Hoops("hoops")],
    ["darts", () => new Darts("darts")],
    ["orion", () => new Orion("orion")],
    ["poppy", () => new Poppy("poppy")],
    ["zenithMarket", () => new ZenithMarket("zenithMarket")],
    ["gallery", () => new Gallery("gallery")],
    ["hatRack", () => new HatRack("hatRack")],
    ["capeVine", () => new CapeVine("capeVine")],
    ["skilling", () => new Skilling("skilling")],
    ["menagerie", () => new Menagerie("menagerie")],
    ["oreMunchers", () => new OreMunchers("oreMunchers")],
    ["resourceFund", () => new ResourceFund("resourceFund")],
    ["dailyGifts", () => new DailyGifts("dailyGifts")],
];

// Create fresh domain instances for each snapshot so state never leaks across builds.
export const createDomainList = (): Domain[] => DOMAIN_FACTORIES.map(([, create]) => create());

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


// Type registrations for parse-only domains without calculation steps.
declare module './pipeline/capabilities' {
    interface DomainRegistry {
        bribes: Bribe[];
        guild: Guild;
        gems: GemStore;
        achievements: Achievement[];
        constellations: Constellation[];
        quests: Quests;
        saltLick: SaltLick;
        taskboard: TaskBoard;
        dungeons: Dungeons;
        POExtra: POExtra;
        companions: Companion[];
        eventShop: EventShop;
        dancingCoral: DancingCoral;
        hoops: Hoops;
        darts: Darts;
        resourceFund: ResourceFund;
        dailyGifts: DailyGifts;
    }
}

export const calculationPipelineSteps: readonly CalculationStep<any, any, any>[] = [
    arcadeBonusesStep,
    oreMunchersRatesStep,
    divinityDootStep,
    playersActiveBubblesStep,
    obolsCombinedStatsStep,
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
    friendsCoreStep,
    killroyCoreStep,
    orionCoreStep,
    poppyCoreStep,
    bubbaCoreStep,
    masterClassesCoreStep,
    tesseractCoreStep,
    compassUpgradeCostsStep,
    grimoireCoreStep,
    playersDeathnoteStep,
    playersSpecialTalentsStep,
    starSignsUnlockedStep,
    divinityLinksStep,
    playersTalentLevelPreESStep,
    familyCoreStep,
    playersTalentLevelESStep,
    tesseractArcaneCultistStep,
    starSignsInfinityStep,
    playersStarSignsStep,
    cardsCoreStep,
    playersCardsStep,
    atomColliderCoreStep,
    islandExpeditionsCoreStep,
    sigilsCoreStep,
    storageCoreStep,
    playersLabChipsStep,
    starSignsLabChipStep,
    labNetworkStep,
    playersLabNetworkStep,
    alchemyCoreStep,
    playersTalentPointsStep,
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
    compassExaltedStampBonusStep,
    stampsSettledStep,
    stampAutomaticProgressionCoreStep,
    forgeCoreStep,
    arcadeRatesStep,
    statuesCoreStep,
    shrinesCoreStep,
    galleryCoreStep,
    hatRackCoreStep,
    capeVineCoreStep,
    poppyFishPerCatchStep,
    bubbaMeatRateStep,
    playersEquipmentUniqueEffectsStep,
    equipmentSetsCoreStep,
    prayersCoreStep,
    capacityCoreStep,
    votesCoreStep,
    playersTalentContextsStep,
    speedrunCoreStep,
    playersSpeedrunTalentPointsStep,
    cookingCoreStep,
    constructionCoreStep,
    equinoxCoreStep,
    sneakingCoreStep,
    sneakingGemstonesStep,
    farmingLandRanksStep,
    holeWellStep,
    obolsPropertiesStep,
    playersEquipmentPropertiesStep,
    goldenFoodCoreStep,
    playersFinalStep,
    accountCoreStep,
    skillingAllEfficienciesStep,
    printerCoreStep,
    worshipCoreStep,
    mineheadCurrencyGainStep,
    divinityBlessingsStep,
    playersSkillStatsDNStep,
    skillingSkillEfficienciesStep,
    skillingAllSkillExperienceMultiplierStep,
    playersStarSignMeritocracyStep,
    storageGreenstacksStep,
    alchemyDailyBubbleProgressionStep,
    skillingAllSkillExperienceBonusesStep,
    skillingMiningExperienceStep,
    cookingRibbonsStep,
    constructionBuildingTimingStep,
    refineryCoreStep,
    breedingCoreStep,
    trapsCoreStep,
    holeCharacterCapabilitiesStep,
    sailingCoreStep,
    constructionLibraryBookLevelsStep,
    summoningUpgradesStep,
    slabDisplayStep,
    sailingSpeedStep,
    sailingCaptainExperienceStep,
    farmingDisplayStep,
    orionFeatherRateStep,
    poppyFishRateStep,
    stampsMaxCarryStep,
    islandExpeditionsRewardPossessionStep,
    playersExtraMathsStep,
    playersLibraryBookLevelsStep,
    anvilCoreStep,
    sigilsChargeSpeedStep,
    compassEfficiencyStep,
    grimoireEfficiencyStep,
    tesseractEfficiencyStep,
    upgradeVaultEfficiencyStep,
    zenithMarketCoreStep,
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
    buttonTaskProgressStep,
    playersTalentPresentationStep,
    divinityRatesStep,
    alchemyFinalStep,
    playersCombatBreakdownsStep,
    alertsCoreStep,
];

export const parsedCapabilityIds: readonly `${DomainKey}.parsed`[] = DOMAIN_FACTORIES.map(
    ([key]) => `${key}.parsed` as const,
);

// Compile once at module startup so missing prerequisites or cycles fail immediately.
export const defaultCompiledPipeline: CompiledPipeline = compilePipeline(
    calculationPipelineSteps,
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
        parseData.set("nowMs", nowMs);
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
        rawData: rawJson,
        nowMs,
        lastUpdatedMs: lastUpdated.getTime(),
        charCount: validCharCount,
        playerNames: charNames,
    };

    const { failedSteps } = executePipeline(pipeline, accountData, stepContext, {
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
