import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import { SkillsIndex } from "../SkillsIndex";
import { Item } from "../items";
import { Player } from "../player";
import { initGamingBoxRepo } from "../data/GamingBoxRepo";
import { initGamingImportRepo } from "../data/GamingImportRepo";
import { initGamingMetadataRepo } from "../data/GamingMetadataRepo";
import { initGamingPaletteRepo } from "../data/GamingPaletteRepo";
import { initGamingSpeciesRepo } from "../data/GamingSpeciesRepo";
import { initGamingSuperbitsRepo } from "../data/GamingSuperbitsRepo";
import { initGamingUpgradeRepo } from "../data/GamingUpgradeRepo";
import { initRandoList2Repo } from "../data/RandoList2Repo";
import { GamingMetadataModel } from "../model/gamingMetadataModel";
import type { Achievement } from "../achievements";
import type { Card } from "../cards";
import type { Companion } from "../companions";
import type { GemStore } from "../gemPurchases";
import type { MenageriePreparedOutput } from "../menagerie";
import type { UpgradeVault } from "../upgradeVault";
import type { Bribe } from "../world-1/bribes";
import type { OreMunchers } from "../world-1/oreMunchers";
import type { Alchemy } from "../world-2/alchemy/alchemy";
import type { ArcadeBonusesOutput } from "../world-2/arcade";
import type { IslandExpeditions } from "../world-2/islandExpedition";
import type { Votes } from "../world-2/votes";
import type { AtomCollider } from "../world-3/construction/atomCollider";
import type { Equinox } from "../world-3/equinox";
import type { Worship } from "../world-3/worship";
import type { Cooking } from "../world-4/cooking";
import type { Rift } from "../world-4/rift";
import type { Tome } from "../world-4/tome";
import type { Divinity } from "./divinity";
import type { Hole } from "./hole/hole";
import type { Sailing } from "./sailing/sailing";
import type { Emperor } from "../world-6/emperor";
import type { Farming } from "../world-6/farming";
import type { Sneaking } from "../world-6/sneaking";
import type { Summoning } from "../world-6/summoning";
import type { JellyOperatorCoreOutput } from "../world-7/jellyOperator";
import type { LegendTalents } from "../world-7/legendTalents";
import type { Meritocraty } from "../world-7/meritocraty";
import type { ResearchCoreOutput } from "../world-7/research";
import type { SushiStation } from "../world-7/sushi";
import { FertilizerUpgrade, Garden, Logbook, MutationProgress, Plant } from "./gaming/garden";
import { Import } from "./gaming/imports";
import { PaletteColor, PaletteProgress, Superbit, SuperbitBoard } from "./gaming/palette";

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        gaming: Gaming;
    }
    interface CapabilityMap {
        "gaming.core": Gaming;
        "gaming.display": Gaming;
    }
}

export interface GamingDisplayInputs {
    readonly islandExpeditions: Readonly<IslandExpeditions>;
    readonly bribes: readonly Bribe[];
    readonly arcade: Readonly<ArcadeBonusesOutput>;
    readonly votes: Readonly<Votes>;
    readonly equinox: Readonly<Equinox>;
    readonly hole: Readonly<Hole>;
    readonly collider: Readonly<AtomCollider>;
    readonly research: Readonly<ResearchCoreOutput>;
    readonly sushi: Readonly<SushiStation>;
    readonly jellyOperator: Readonly<JellyOperatorCoreOutput>;
    readonly farming: Readonly<Farming>;
    readonly sneaking: Readonly<Sneaking>;
    readonly gems: Readonly<GemStore>;
    readonly alchemy: Readonly<Alchemy>;
    readonly divinity: Readonly<Divinity>;
    readonly sailing: Readonly<Sailing>;
    readonly companions: readonly Companion[];
    readonly rift: Readonly<Rift>;
    readonly worship: Readonly<Worship>;
    readonly cards: readonly Card[];
    readonly cooking: Readonly<Cooking>;
    readonly players: readonly Player[];
    readonly achievements: readonly Achievement[];
    readonly summoning: Readonly<Summoning>;
    readonly emperor: Readonly<Emperor>;
    readonly meritocraty: Readonly<Meritocraty>;
    readonly upgradeVault: Readonly<UpgradeVault>;
    readonly tome: Readonly<Tome>;
    readonly oreMunchers: Readonly<OreMunchers>;
    readonly serverVars: Readonly<Record<string, unknown>>;
}

const cglunkoBonusCoefficient = Number(initRandoList2Repo()[13].data.elements[14]);

export class Gaming extends Domain {
    level = 0;
    bits = 0;
    reclaimedCrownCount = 0;
    evolvedPlantCount = 0;
    cglunkoBonus: number | null = null;
    metadata: GamingMetadataModel = initGamingMetadataRepo()[0].data;
    plants: Plant[] = Plant.fromBase(initGamingSpeciesRepo());
    fertilizer: FertilizerUpgrade[] = FertilizerUpgrade.fromBase(initGamingUpgradeRepo());
    imports: Import[] = Import.fromBase(initGamingImportRepo(), initGamingBoxRepo());
    superbits: Superbit[] = Superbit.fromBase(initGamingSuperbitsRepo());
    superbitBoards: SuperbitBoard[] = [0, 1, 2].map(index => new SuperbitBoard(index, this.superbits));
    paletteColors: PaletteColor[] = PaletteColor.fromBase(initGamingPaletteRepo());
    garden = new Garden();
    mutations = new MutationProgress();
    logbook = new Logbook(this.plants);
    palette = new PaletteProgress();

    isSuperbitPurchased = (id: number): boolean =>
        this.superbits.find(superbit => superbit.superbitId === id)?.purchased ?? false;

    getSuperbitTalentLevelsAtClassLevel(classLevel: number): number {
        return Math.max(0, Math.floor((classLevel - 500) / 100));
    }

    getPaletteBonus = (index: number): number => this.paletteColors.find(color => color.index === index)?.getBonus() ?? 0;

    getImport = (id: number): Import | undefined => this.imports.find(importItem => importItem.importId === id);

    getCglunkoBonus(): number | null {
        return this.cglunkoBonus;
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Gaming", perPlayer: false, default: [] },
            { key: "GamingSprout", perPlayer: false, default: [] },
            { key: "Spelunk", perPlayer: false, default: [] },
            { key: "Research", perPlayer: false, default: [] },
            { key: "OptLacc", perPlayer: false, default: [] },
            { key: "GemItemsPurchased", perPlayer: false, default: [] },
        ];
    }

    init(_allItems: Item[], _charCount: number): Gaming {
        this.level = 0;
        this.bits = 0;
        this.reclaimedCrownCount = 0;
        this.evolvedPlantCount = 0;
        this.cglunkoBonus = null;

        this.metadata = initGamingMetadataRepo()[0].data;
        this.plants = Plant.fromBase(initGamingSpeciesRepo());
        this.fertilizer = FertilizerUpgrade.fromBase(initGamingUpgradeRepo());
        this.imports = Import.fromBase(initGamingImportRepo(), initGamingBoxRepo());
        this.superbits = Superbit.fromBase(initGamingSuperbitsRepo());
        this.superbitBoards = [0, 1, 2].map(index => new SuperbitBoard(index, this.superbits));
        this.paletteColors = PaletteColor.fromBase(initGamingPaletteRepo());

        this.garden = new Garden();
        this.mutations = new MutationProgress();
        this.logbook = new Logbook(this.plants);
        this.palette = new PaletteProgress();
        return this;
    }

    parse(data: Map<string, any>): void {
        const gaming = data.get(this.getDataKey()) as Gaming;
        gaming.init([], 0);

        const savedGaming = data.get("Gaming") as unknown[] ?? [];
        gaming.bits = Number(savedGaming[0] ?? 0);
        const savedAccountOptions = data.get("OptLacc") as number[] | null;
        const cglunkoUpgradeLevel = savedAccountOptions?.[644];
        gaming.cglunkoBonus = cglunkoUpgradeLevel == null ? null
            : Number(cglunkoUpgradeLevel) * cglunkoBonusCoefficient;
        const savedSprouts = data.get("GamingSprout") as number[][];
        // Native migration initializes an empty GamingSprout list before reading row 28.
        gaming.evolvedPlantCount = savedSprouts.length === 0 ? 0 : Number(savedSprouts[28][1]);
        const research = data.get("Research") as unknown[][] ?? [];
        gaming.reclaimedCrownCount = research[11]?.length ?? 0;

        // Parse purchase flags before the aspects that use them.
        gaming.imports.forEach(importItem => importItem.parse(data));
        gaming.superbits.forEach(superbit => superbit.parse(data));
        gaming.palette.parse(data);

        gaming.mutations.parse(data);
        gaming.plants.forEach(plant => plant.parse(data));

        gaming.fertilizer.forEach(upgrade => upgrade.parse(data));
        gaming.garden.parse(data);
        gaming.logbook.parse(data);
    }
    updateCore(
        players: readonly Player[],
        legendTalents: Readonly<LegendTalents>,
        menagerie: Readonly<MenageriePreparedOutput>,
    ): void {
        this.level = players.reduce(
            (highestLevel, player) => Math.max(highestLevel, player.skills.get(SkillsIndex.Gaming)?.level ?? 0),
            0,
        );
        this.palette.updateBonuses(this, legendTalents, menagerie);
    }

    updateDisplay(inputs: GamingDisplayInputs): void {
        this.imports.forEach(importItem => importItem.update(this, inputs));

        this.plants.forEach(plant => plant.update(this));
        this.mutations.update(this, inputs.votes);

        // Logbook entries need the maximum stage; harvest then consumes the Logbook multiplier.
        this.garden.prepare(this, inputs);
        this.logbook.update(this, inputs.alchemy);
        this.garden.update(this, inputs);

        this.fertilizer.forEach(upgrade => upgrade.update(this, inputs.serverVars));

        this.palette.update(this, inputs);
        this.superbitBoards.forEach(board => board.update(this, inputs.research));
    }
}

export const gamingCoreStep = defineStep({
    id: "gaming.core",
    owner: "gaming",
    requires: ["players.parsed", "legendTalents.core", "menagerie.prepared"],
    run: (gaming, deps) => {
        gaming.updateCore(
            deps.get("players.parsed"),
            deps.get("legendTalents.core"),
            deps.get("menagerie.prepared"),
        );
        return gaming;
    },
});

export const gamingDisplayStep = defineStep({
    id: "gaming.display",
    owner: "gaming",
    requires: [
        "gaming.core",
        "islandExpeditions.core",
        "bribes.parsed",
        "arcade.bonuses",
        "votes.core",
        "equinox.core",
        "hole.core",
        "collider.core",
        "research.core",
        "sushi.core",
        "jellyOperator.core",
        "farming.core",
        "sneaking.parsed",
        "gems.parsed",
        "alchemy.tomeBubbles",
        "divinity.blessings",
        "sailing.core",
        "companions.parsed",
        "rift.parsed",
        "worship.totalizer",
        "cards.core",
        "cooking.core",
        "players.final",
        "achievements.parsed",
        "summoning.core",
        "emperor.core",
        "meritocraty.core",
        "upgradeVault.parsed",
        "tome.bonuses",
        "oreMunchers.parsed",
    ],
    run: (gaming, deps, context) => {
        gaming.updateDisplay({
            islandExpeditions: deps.get("islandExpeditions.core"),
            bribes: deps.get("bribes.parsed"),
            arcade: deps.get("arcade.bonuses"),
            votes: deps.get("votes.core"),
            equinox: deps.get("equinox.core"),
            hole: deps.get("hole.core"),
            collider: deps.get("collider.core"),
            research: deps.get("research.core"),
            sushi: deps.get("sushi.core"),
            jellyOperator: deps.get("jellyOperator.core"),
            farming: deps.get("farming.core"),
            sneaking: deps.get("sneaking.parsed"),
            gems: deps.get("gems.parsed"),
            alchemy: deps.get("alchemy.tomeBubbles"),
            divinity: deps.get("divinity.blessings"),
            sailing: deps.get("sailing.core"),
            companions: deps.get("companions.parsed"),
            rift: deps.get("rift.parsed"),
            worship: deps.get("worship.totalizer"),
            cards: deps.get("cards.core"),
            cooking: deps.get("cooking.core"),
            players: deps.get("players.final"),
            achievements: deps.get("achievements.parsed"),
            summoning: deps.get("summoning.core"),
            emperor: deps.get("emperor.core"),
            meritocraty: deps.get("meritocraty.core"),
            upgradeVault: deps.get("upgradeVault.parsed"),
            tome: deps.get("tome.bonuses"),
            oreMunchers: deps.get("oreMunchers.parsed"),
            serverVars: context.serverVars,
        });
        return gaming;
    },
});
