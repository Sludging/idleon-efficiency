import { createDomainDataMap, defineStep } from "../base/pipeline";
import { UPCOMING_BUTTON_TASK_COUNT } from "./button";
import type { Button, ButtonTaskProgress } from "./button";
import { SkillsIndex } from "../SkillsIndex";
import { BoneType } from "../grimoire";
import type { Grimoire } from "../grimoire";
import { DustType } from "../compass";
import type { Compass } from "../compass";
import { TesseractType } from "../tesseract";
import type { Tesseract } from "../tesseract";
import { CauldronIndex } from "../world-2/alchemy/alchemy";
import type { Alchemy } from "../world-2/alchemy/alchemy";
import { SummonEssenceColor } from "../world-6/summoning";
import type { Summoning } from "../world-6/summoning";
import type { Player } from "../player";
import type { PlayerStatues } from "../world-1/statues";
import type { Stamp } from "../world-1/stamps";
import type { Printer } from "../world-3/construction/printer";
import type { Construction } from "../world-3/construction/construction";
import type { Worship } from "../world-3/worship";
import type { Bubba } from "../world-3/bubba";
import type { Breeding } from "../world-4/breeding";
import type { Cooking } from "../world-4/cooking";
import type { Tome } from "../world-4/tome";
import type { Divinity } from "../world-5/divinity";
import type { Sailing } from "../world-5/sailing/sailing";
import type { Gaming } from "../world-5/gaming";
import type { Slab } from "../world-5/slab";
import type { Poppy } from "../world-2/poppy";
import type { Orion } from "../world-1/orion";
import type { Farming } from "../world-6/farming";
import type { Sneaking } from "../world-6/sneaking";
import type { Emperor } from "../world-6/emperor";
import type { GoldenFood } from "../golden-food";
import type { Spelunking } from "./spelunking";
import type { SushiStation } from "./sushi";
import type { Account } from "../account";
import type { Bribe } from "../world-1/bribes";
import type { Arcade } from "../world-2/arcade";
import type { Hole } from "../world-5/hole/hole";
import type { ResearchGrid } from "./research";
import type { UpgradeVault } from "../upgradeVault";
import type { Companion } from "../companions";
import type { KillRoy } from "../world-2/killroy";
import type { EventShop } from "../eventShop";
import type { JellyOperator } from "./jellyOperator";
import type { Lab } from "../world-4/lab";
import type { Votes } from "../world-2/votes";
import type { Menagerie } from "../menagerie";
import type { OreMunchers } from "../world-1/oreMunchers";
import { getBoatArtifactFindMultiplier } from "../world-5/sailing/artifactChance";

type Progress = ButtonTaskProgress;

type ArtifactFindDomainKeys =
    | "sailing"
    | "account"
    | "breeding"
    | "bribes"
    | "arcade"
    | "hole"
    | "farming"
    | "research"
    | "upgradeVault"
    | "companions"
    | "killroy"
    | "button"
    | "alchemy"
    | "eventShop"
    | "sushi"
    | "summoning"
    | "jellyOperator"
    | "lab"
    | "tome"
    | "sneaking"
    | "votes"
    | "gaming"
    | "spelunking"
    | "menagerie"
    | "oreMunchers";

export interface ButtonTaskProgressInputs {
    readonly button: Readonly<Button>;
    readonly players: readonly Player[];
    readonly account: Readonly<Account>;
    readonly alchemy: Readonly<Alchemy>;
    readonly arcade: Readonly<Arcade>;
    readonly breeding: Readonly<Breeding>;
    readonly bribes: readonly Bribe[];
    readonly bubba: Readonly<Bubba>;
    readonly companions: readonly Companion[];
    readonly compass: Readonly<Compass>;
    readonly construction: Readonly<Construction>;
    readonly cooking: Readonly<Cooking>;
    readonly divinity: Readonly<Divinity>;
    readonly emperor: Readonly<Emperor>;
    readonly eventShop: Readonly<EventShop>;
    readonly farming: Readonly<Farming>;
    readonly gaming: Readonly<Gaming>;
    readonly goldenFood: Readonly<GoldenFood>;
    readonly grimoire: Readonly<Grimoire>;
    readonly hole: Readonly<Hole>;
    readonly jellyOperator: Readonly<JellyOperator>;
    readonly killroy: Readonly<KillRoy>;
    readonly lab: Readonly<Lab>;
    readonly menagerie: Readonly<Menagerie>;
    readonly oreMunchers: Readonly<OreMunchers>;
    readonly orion: Readonly<Orion>;
    readonly poppy: Readonly<Poppy>;
    readonly printer: Readonly<Printer>;
    readonly research: Readonly<ResearchGrid>;
    readonly sailing: Readonly<Sailing>;
    readonly slab: Readonly<Slab>;
    readonly sneaking: Readonly<Sneaking>;
    readonly spelunking: Readonly<Spelunking>;
    readonly stamps: readonly (readonly Stamp[])[];
    readonly statues: readonly PlayerStatues[];
    readonly summoning: Readonly<Summoning>;
    readonly sushi: Readonly<SushiStation>;
    readonly tesseract: Readonly<Tesseract>;
    readonly tome: Readonly<Tome>;
    readonly upgradeVault: Readonly<UpgradeVault>;
    readonly votes: Readonly<Votes>;
    readonly worship: Readonly<Worship>;
}

const BUTTON_STATUE_INDEXES = [29, 2, 6, 8, 9, 15, 16] as const;
const BUTTON_SKILL_INDEXES = [
    SkillsIndex.Intellect,
    SkillsIndex.Sneaking,
    SkillsIndex.Spelunking,
    SkillsIndex.Mining,
    SkillsIndex.Chopping,
    SkillsIndex.Divinity,
] as const;


const available = (value: number, characterName?: string): Progress => {
    return characterName === undefined
        ? { currentValue: value }
        : { currentValue: value, characterName };
};

const bestCharacterProgress = (
    players: readonly Player[],
    getValue: (player: Player) => number,
): Progress => {
    if (players.length === 0) {
        return available(0);
    }

    let bestValue = getValue(players[0]);
    let bestCharacterName = players[0].playerName;

    for (let index = 1; index < players.length; index++) {
        const player = players[index];
        const value = getValue(player);
        if (value > bestValue) {
            bestValue = value;
            bestCharacterName = player.playerName;
        }
    }

    return available(bestValue, bestCharacterName);
};

const getArtifactFindData = (inputs: ButtonTaskProgressInputs): Map<string, any> =>
    createDomainDataMap<ArtifactFindDomainKeys>({
        sailing: inputs.sailing,
        account: inputs.account,
        breeding: inputs.breeding,
        bribes: inputs.bribes,
        arcade: inputs.arcade,
        hole: inputs.hole,
        farming: inputs.farming,
        research: inputs.research,
        upgradeVault: inputs.upgradeVault,
        companions: inputs.companions,
        killroy: inputs.killroy,
        button: inputs.button,
        alchemy: inputs.alchemy,
        eventShop: inputs.eventShop,
        sushi: inputs.sushi,
        summoning: inputs.summoning,
        jellyOperator: inputs.jellyOperator,
        lab: inputs.lab,
        tome: inputs.tome,
        sneaking: inputs.sneaking,
        votes: inputs.votes,
        gaming: inputs.gaming,
        spelunking: inputs.spelunking,
        menagerie: inputs.menagerie,
        oreMunchers: inputs.oreMunchers,
    });

export const getButtonTaskProgressFromInputs = (
    inputs: ButtonTaskProgressInputs,
    taskIndex: number,
): Progress => {
    const { players } = inputs;
    switch (taskIndex) {
        case 0:
            return bestCharacterProgress(players, player => player.stats.strength);
        case 1:
            return bestCharacterProgress(players, player => player.stats.agility);
        case 2:
            return bestCharacterProgress(players, player => player.stats.wisdom);
        case 3:
            return bestCharacterProgress(players, player => player.stats.luck);
        case 4:
            return available(inputs.grimoire.resources[BoneType.Femur]);
        case 5:
            return available(inputs.compass.availableDust[DustType.Moondust]);
        case 6:
        case 7: {
            const resource = taskIndex === 6 ? TesseractType.Green : TesseractType.Red;
            return available(inputs.tesseract.resources[resource]);
        }
        case 8:
        case 9:
        case 10:
        case 11:
        case 12:
        case 13:
        case 14: {
            const statueIndex = BUTTON_STATUE_INDEXES[taskIndex - 8];
            return bestCharacterProgress(players, player => inputs.statues[player.playerID].statues[statueIndex].level);
        }
        case 15:
            return bestCharacterProgress(players, player => player.stats.classExpMultiplier);
        case 16:
            return bestCharacterProgress(players, player => player.stats.dropRateMultiplier);
        case 17:
            return available(inputs.stamps[2][2].level);
        case 18:
        case 19:
        case 20: {
            const cauldron = taskIndex === 18
                ? CauldronIndex.Power
                : taskIndex === 19
                    ? CauldronIndex.Quicc
                    : CauldronIndex.HighIQ;
            return available(inputs.alchemy.cauldrons[cauldron].bubbles[0].level);
        }
        case 21: {
            const best = inputs.construction.bestBuildingTiming;
            if (players.length === 0 || !best) {
                return available(0);
            }
            return available(best.normalBuildSpeed, best.playerName);
        }
        case 22: {
            for (const player of players) {
                const sample = inputs.printer.samples[player.playerID]?.find(item => item.item === "Copper");
                if (sample !== undefined) {
                    return available(sample.quantity, player.playerName);
                }
            }
            return available(0);
        }
        case 23:
            return available(inputs.orion.ownedFeather);
        case 24:
            return available(inputs.worship.totalizer.totalWaves);
        case 25:
            return available(inputs.breeding.firstStoredPetPower);
        case 26:
            return available(inputs.breeding.territory[0].trekkingSpeedHr);
        case 27:
        case 28: {
            const meal = taskIndex === 27
                ? inputs.cooking.meals.find(meal => meal.name === "Yumi Peachring")!
                : inputs.cooking.meals.find(meal => meal.name === "Sausy Sausage")!;
            return available(taskIndex === 27 ? meal.ribbonLevel : meal.level);
        }
        case 29: {
            if (players.length === 0) {
                return available(inputs.tome.getHighestScore());
            }
            return available(inputs.tome.getHighestScore(), players[inputs.tome.highestScoreIndex].playerName);
        }
        case 30:
        case 31:
        case 32:
        case 33:
        case 34:
        case 35: {
            const skillIndex = BUTTON_SKILL_INDEXES[taskIndex - 30];
            return bestCharacterProgress(players, player => player.skills.get(skillIndex)!.level);
        }
        case 36:
            return available(inputs.divinity.currentDivinity);
        case 37:
            return available(inputs.sailing.loot[0]);
        case 38: {
            const artifactFindData = getArtifactFindData(inputs);
            return bestCharacterProgress(players, player => getBoatArtifactFindMultiplier(artifactFindData, 0, player));
        }
        case 39:
            return available(inputs.gaming.bits);
        case 40:
            return available(inputs.gaming.evolvedPlantCount);
        case 41:
            return available(inputs.gaming.palette.bonusLuck);
        case 42:
            return available(inputs.slab.registeredItemCount);
        case 43:
        case 44:
            return available(taskIndex === 43
                ? inputs.summoning.summonEssences.find(essence => essence.color === SummonEssenceColor.White)!.quantity
                : inputs.summoning.summonBattles.getTotalVictories());
        case 45:
            return available(inputs.farming.magicBeansFromDepot);
        case 46:
            return available(inputs.sneaking.jade);
        case 47:
            return bestCharacterProgress(players, player =>
                Math.max(0, 100 * (inputs.goldenFood.getEffectivity(player) - 1)));
        case 48:
            return available(inputs.farming.registeredCropCount);
        case 49:
            return bestCharacterProgress(players, player => player.stats.maxDamage);
        case 50:
            return available(inputs.spelunking.persistentPower);
        case 51:
            return available(inputs.spelunking.tunnels[4].bestDepth);
        case 52:
            return bestCharacterProgress(players, player => player.money);
        case 53:
            return available(inputs.emperor.emperorKills + 1);
        case 54:
            return available(inputs.sushi.bucks);
        case 55:
            return available(inputs.poppy.ownedFishes);
        case 56:
            return available(inputs.bubba.ownedFlesh);
    }
    return available(0);
};

export const getButtonTaskProgress = (data: Map<string, unknown>, taskIndex: number): Progress =>
    getButtonTaskProgressFromInputs({
        button: data.get("button") as Button,
        players: data.get("players") as Player[],
        account: data.get("account") as Account,
        alchemy: data.get("alchemy") as Alchemy,
        arcade: data.get("arcade") as Arcade,
        breeding: data.get("breeding") as Breeding,
        bribes: data.get("bribes") as Bribe[],
        bubba: data.get("bubba") as Bubba,
        companions: data.get("companions") as Companion[],
        compass: data.get("compass") as Compass,
        construction: data.get("construction") as Construction,
        cooking: data.get("cooking") as Cooking,
        divinity: data.get("divinity") as Divinity,
        emperor: data.get("emperor") as Emperor,
        eventShop: data.get("eventShop") as EventShop,
        farming: data.get("farming") as Farming,
        gaming: data.get("gaming") as Gaming,
        goldenFood: data.get("goldenFood") as GoldenFood,
        grimoire: data.get("grimoire") as Grimoire,
        hole: data.get("hole") as Hole,
        jellyOperator: data.get("jellyOperator") as JellyOperator,
        killroy: data.get("killroy") as KillRoy,
        lab: data.get("lab") as Lab,
        menagerie: data.get("menagerie") as Menagerie,
        oreMunchers: data.get("oreMunchers") as OreMunchers,
        orion: data.get("orion") as Orion,
        poppy: data.get("poppy") as Poppy,
        printer: data.get("printer") as Printer,
        research: data.get("research") as ResearchGrid,
        sailing: data.get("sailing") as Sailing,
        slab: data.get("slab") as Slab,
        sneaking: data.get("sneaking") as Sneaking,
        spelunking: data.get("spelunking") as Spelunking,
        stamps: data.get("stamps") as Stamp[][],
        statues: data.get("statues") as PlayerStatues[],
        summoning: data.get("summoning") as Summoning,
        sushi: data.get("sushi") as SushiStation,
        tesseract: data.get("tesseract") as Tesseract,
        tome: data.get("tome") as Tome,
        upgradeVault: data.get("upgradeVault") as UpgradeVault,
        votes: data.get("votes") as Votes,
        worship: data.get("worship") as Worship,
    }, taskIndex);

export const buttonTaskProgressStep = defineStep({
    id: "button.taskProgress",
    owner: "button",
    requires: [
        "button.core",
        "players.combatBreakdowns",
        "account.core",
        "alchemy.final",
        "arcade.rates",
        "breeding.core",
        "bribes.parsed",
        "bubba.meatRate",
        "companions.parsed",
        "compass.efficiency",
        "construction.buildingTiming",
        "cooking.ribbons",
        "divinity.rates",
        "emperor.core",
        "eventShop.parsed",
        "farming.display",
        "gaming.display",
        "goldenFood.core",
        "grimoire.efficiency",
        "hole.presentation",
        "jellyOperator.presentation",
        "killroy.core",
        "lab.network",
        "menagerie.missions",
        "oreMunchers.parsed",
        "orion.featherRate",
        "poppy.fishRate",
        "printer.core",
        "research.display",
        "sailing.speed",
        "slab.display",
        "sneaking.rates",
        "spelunking.core",
        "stamps.maxCarry",
        "statues.core",
        "summoning.upgrades",
        "sushi.core",
        "tesseract.efficiency",
        "tome.bonuses",
        "upgradeVault.core",
        "votes.core",
        "worship.core",
    ],
    run: (button, deps) => {
        const inputs: ButtonTaskProgressInputs = {
            button,
            players: deps.get("players.combatBreakdowns"),
            account: deps.get("account.core"),
            alchemy: deps.get("alchemy.final"),
            arcade: deps.get("arcade.rates"),
            breeding: deps.get("breeding.core"),
            bribes: deps.get("bribes.parsed"),
            bubba: deps.get("bubba.meatRate"),
            companions: deps.get("companions.parsed"),
            compass: deps.get("compass.efficiency"),
            construction: deps.get("construction.buildingTiming"),
            cooking: deps.get("cooking.ribbons"),
            divinity: deps.get("divinity.rates"),
            emperor: deps.get("emperor.core"),
            eventShop: deps.get("eventShop.parsed"),
            farming: deps.get("farming.display"),
            gaming: deps.get("gaming.display"),
            goldenFood: deps.get("goldenFood.core"),
            grimoire: deps.get("grimoire.efficiency"),
            hole: deps.get("hole.presentation"),
            jellyOperator: deps.get("jellyOperator.presentation"),
            killroy: deps.get("killroy.core"),
            lab: deps.get("lab.network"),
            menagerie: deps.get("menagerie.missions"),
            oreMunchers: deps.get("oreMunchers.parsed"),
            orion: deps.get("orion.featherRate"),
            poppy: deps.get("poppy.fishRate"),
            printer: deps.get("printer.core"),
            research: deps.get("research.display"),
            sailing: deps.get("sailing.speed"),
            slab: deps.get("slab.display"),
            sneaking: deps.get("sneaking.rates"),
            spelunking: deps.get("spelunking.core"),
            stamps: deps.get("stamps.maxCarry"),
            statues: deps.get("statues.core"),
            summoning: deps.get("summoning.upgrades"),
            sushi: deps.get("sushi.core"),
            tesseract: deps.get("tesseract.efficiency"),
            tome: deps.get("tome.bonuses"),
            upgradeVault: deps.get("upgradeVault.core"),
            votes: deps.get("votes.core"),
            worship: deps.get("worship.core"),
        };
        button.upcomingTaskProgress = Array.from({ length: UPCOMING_BUTTON_TASK_COUNT }, (_, offset) =>
            getButtonTaskProgressFromInputs(inputs, button.getUpcomingTaskIndex(offset)));
        return button;
    },
});
