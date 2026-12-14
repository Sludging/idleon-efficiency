import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
    baseContributor,
    createStatBreakdown,
    flatContributor,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "../base/statBreakdown";
import { getCompanionActiveBonus, isCompanionLevelTwo, type Companion } from "../companions";
import { MineheadMetadataBase, initMineheadMetadataRepo } from "../data/MineheadMetadataRepo";
import { MineheadOpponentBase, initMineheadOpponentRepo } from "../data/MineheadOpponentRepo";
import { MineheadUpgradeBase, initMineheadUpgradeRepo } from "../data/MineheadUpgradeRepo";
import { Item } from "../items";
import { SkillsIndex } from "../SkillsIndex";
import { MineheadMetadataModel } from "../model/mineheadMetadataModel";
import { MineheadOpponentModel } from "../model/mineheadOpponentModel";
import { MineheadUpgradeModel } from "../model/mineheadUpgradeModel";
import { TaskBoard } from "../tasks";
import { commaNotation, lavaLog, notateNumber } from "../../utility";
import type { EventShop } from "../eventShop";
import type { ImageData } from "../imageData";
import type { MenageriePreparedOutput } from "../menagerie";
import type { ArcadeBonusesOutput } from "../world-2/arcade";
import type { OreMunchers } from "../world-1/oreMunchers";
import type { AtomCollider } from "../world-3/construction/atomCollider";
import type { Equinox } from "../world-3/equinox";
import type { Cooking } from "../world-4/cooking";
import type { Gaming } from "../world-5/gaming";
import type { Sailing } from "../world-5/sailing/sailing";
import type { RoyalArmoryEarlyOutput } from "../world-6/royalArmory/royalArmory";
import type { Sneaking } from "../world-6/sneaking";
import type { ButtonCoreOutput } from "./button";
import type { DancingCoral } from "./dancingCoral";
import type { JellyOperatorCoreOutput } from "./jellyOperator";
import type { LegendTalents } from "./legendTalents";
import type { ResearchCoreOutput } from "./research";
import type { Spelunking } from "./spelunking";
import { SushiStation } from "./sushi";

/** Read-only Minehead opponent unlocks and upgrades published before combat stats run. */
export interface MineheadCoreOutput {
    readonly opponents: readonly MineheadOpponent[];
    readonly opponentsDefeated: number;
    getOpponentsDefeated(): number;
    getBonusFromIndex(index: number): number;
}

export interface MineheadCombatOutput extends MineheadCoreOutput {
    getTradeDropRateMultiplier(): number;
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        minehead: Minehead;
    }
    interface CapabilityMap {
        "minehead.core": MineheadCoreOutput;
        "minehead.combat": MineheadCombatOutput;
        "minehead.currencyGain": Minehead;
    }
}

// Native upgrades use these token rules; opponent rewards use them only for website previews, not native-render parity.
const formatMineheadDescription = (description: string, value: number): string => {
    const multiplier = notateNumber(1 + value / 100, "MultiplierInfo").replace("#", "");
    return description.replace(/{/g, commaNotation(value))
        .replace(/}/g, multiplier)
        .replace(/_/g, " ")
        .replace(/@/g, " ");
};

export class MineheadOpponent {
    defeated: boolean = false;
    maximumHp = 0;
    depthCharges = 0;

    constructor(public index: number, public data: MineheadOpponentModel) { }

    getImageData(): ImageData {
        return { location: `MineH${this.data.displayId}`, width: 40, height: 40 };
    }

    static fromBase(data: MineheadOpponentBase[]): MineheadOpponent[] {
        return data.map(opponent => new MineheadOpponent(opponent.index, opponent.data));
    }

    getBaseBonus(): number {
        return this.data.bonusValue;
    }

    getDescription(): string {
        // The approved preview omits only these appended unresolved current-context clauses.
        const contextualClause = this.index === 1 ? " Current Research AFK rate:"
            : this.index === 4 ? " Based on your current weapon,"
                : this.index === 18 ? ", which build things" : undefined;
        const description = contextualClause
            ? this.data.bonusDescription.split(contextualClause)[0]
            : this.data.bonusDescription;
        return formatMineheadDescription(description, this.getBaseBonus());
    }


    getBonus(): number {
        // Base bonus is the preview value; earned bonus additionally requires defeating this progression index.
        return this.defeated ? this.getBaseBonus() : 0;
    }
}

export class MineheadUpgrade {
    level: number = 0;
    unlocked: boolean = false;
    serverCostScaling: number = 1;
    mineheadCostReduction: number = 1;
    sushiCostReduction: number = 1;
    menagerieDoubled = false;

    constructor(public index: number, public data: MineheadUpgradeModel) { }

    getImageData(): ImageData {
        return { location: `MineUpg${this.index}`, width: 43, height: 43 };
    }

    static fromBase(data: MineheadUpgradeBase[]): MineheadUpgrade[] {
        return data.map(upgrade => new MineheadUpgrade(upgrade.index, upgrade.data));
    }

    getBonus(): number {
        return this.data.quantityPerLevel * this.level * (this.menagerieDoubled ? 2 : 1);
    }

    getDescriptionValue(minehead: Minehead): number | undefined {
        const quantity = this.getBonus();

        switch (this.index) {
            case 1:
                return Math.round(1 + (quantity + 1 + Math.min(1, Math.floor((quantity + 1) / 9))));
            case 12:
                return minehead.metadata.damageMultiplierByQuantity[quantity];
            case 17:
                return minehead.metadata.additivePercentByQuantity[quantity];
            case 14:
                return 1.5 + quantity / 100;
            case 23:
                return quantity === 0 ? undefined : Math.ceil(1 / (0.01 * (1 + quantity / 100)));
            case 24:
                return Math.ceil(minehead.getJackpotTiles());
            case 26:
                return Math.round(10000 * (1 - 1 / (1 + quantity / 100))) / 100;
            case 28:
                return minehead.getUpgrade28CurrencyBonus();
            default:
                return undefined;
        }
    }

    getDescription(minehead: Minehead): string {
        const description = formatMineheadDescription(this.data.description, this.getBonus());

        switch (this.index) {
            case 1:
                return this.level === 17
                    ? "Your max possible number is 19, that's the MAXIMUM max number there is!!!"
                    : description.replace("$", `${this.getDescriptionValue(minehead)}`);
            case 2: {
                const grid = minehead.metadata.gridSizesByLevel;
                if (this.level === 16) {
                    return "Your grid is 12x6, that's a full grid right there! Rock on!";
                }
                const current = grid[this.level];
                const next = grid[this.level + 1];
                return description.replace("$", `Expands your grid to ${next.width}x${next.height} tiles, that's ${next.width * next.height} total tiles! Way more than your current ${current.width}x${current.height} grid.`);
            }
            case 12:
                return this.getBonus() === 0
                    ? "Unlocks the chance to reveal Multiplier Tiles instead of boring Number Tiles!"
                    : description.replace("$", `${this.getDescriptionValue(minehead)}x`);
            case 14:
                return description.replace("$", `${notateNumber(this.getDescriptionValue(minehead)!, "MultiplierInfo").replace("#", "")}x`);
            case 17:
                return this.getBonus() === 0
                    ? "Unlocks the chance to reveal Additive Tiles!"
                    : description.replace("$", `${this.getDescriptionValue(minehead)}%`);
            case 23:
                return this.getBonus() === 0
                    ? "Unlocks the chance to reveal JACKPOT Tiles! These are awesome!"
                    : description.replace("$", `${this.getDescriptionValue(minehead)}`);
            case 24:
            case 26:
                return description.replace("$", `${this.getDescriptionValue(minehead)}`);
            case 28: {
                const currencyBonus = minehead.getUpgradeBonus(28);
                return `+${commaNotation(currencyBonus)}% Mine Currency per POW 10 of your best ever hit, so +${notateNumber(this.getDescriptionValue(minehead)!)}% total.`;
            }
            default:
                return description;
        }
    }


    getRequiredLevel(): number {
        const index = this.index;
        // Shop requirements gain an extra Research level every third and eleventh upgrade.
        return 1 + (3 * index + (Math.floor(index / 3) + Math.floor(index / 11)));
    }

    costAtLevel(level: number): number {
        const index = this.index;
        // Keep the server scaling and two independent discounts in game multiplication order.
        return (5 + index + Math.pow(Math.max(0, index - 2), 1.3))
            * Math.pow(2, Math.max(0, index - 4))
            * Math.pow(this.serverCostScaling, Math.max(0, index - 9))
            * this.mineheadCostReduction
            * this.sushiCostReduction
            * Math.pow(this.data.costExponent, level);
    }

    getCostToLevel(targetLevel: number): number {
        const finalLevel = this.data.maxLevel < 999
            ? Math.min(targetLevel, this.data.maxLevel)
            : targetLevel;
        let total = 0;
        for (let level = this.level; level < finalLevel; level++) {
            total += this.costAtLevel(level);
        }
        return total;
    }

    nextLevelCost(): number {
        return this.costAtLevel(this.level);
    }

    isUnlocked(): boolean {
        return this.unlocked;
    }

    isMaxed(): boolean {
        // Large listed maximums are unlimited; the max-zero shop entry is already capped.
        return this.data.maxLevel < 999 && this.level >= this.data.maxLevel;
    }
}

export class Minehead extends Domain {
    readonly metadata: MineheadMetadataModel = (initMineheadMetadataRepo()[0] as MineheadMetadataBase).data;
    opponents: MineheadOpponent[] = [];
    upgrades: MineheadUpgrade[] = [];
    opponentsDefeated: number = 0;
    currency: number = 0;
    remainingDailyAttempts = 0;
    dailyTries = 0;
    maxLives = 0;
    baseDamage = 0;
    baseDamageBreakdown: StatBreakdown = createStatBreakdown({
        id: "minehead.baseDamage",
        name: "Minehead Base Damage",
        format: "number",
        pools: [],
    });
    currencyGainBreakdown: StatBreakdown = createStatBreakdown({
        id: "minehead.currencyGain",
        name: "Minehead Currency Rate",
        format: "ratePerHour",
        suffix: " / hr",
        pools: [],
    });
    currencyGain = 0;
    mineCurrencyLogScaling = 0;
    mineHpScaling = 1;
    serverCostScaling: number = 1;
    mineheadDoublersOwned = 0;
    mineheadDoublersRemaining = 0;
    private preparedTradeDropRateMultiplier = 1;
    prepareMenagerieDoublerSelections(menagerie: { isMineheadUpgradeDoubled(index: number): boolean }): void {
        this.upgrades.forEach(upgrade => {
            upgrade.menagerieDoubled = menagerie.isMineheadUpgradeDoubled(upgrade.index);
        });
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Research", perPlayer: false, default: [] },
            // Minehead uses player 0's Research skill level for account-wide shop unlocks.
            { key: "Lv0_0", perPlayer: false, default: [] }
        ];
    }

    init(_allItems: Item[], _charCount: number) {
        if (this.opponents.length === 0) {
            this.opponents = MineheadOpponent.fromBase(initMineheadOpponentRepo());
        }
        if (this.upgrades.length === 0) {
            this.upgrades = MineheadUpgrade.fromBase(initMineheadUpgradeRepo());
        }
        return this;
    }

    parse(data: Map<string, any>): void {
        const minehead = data.get(this.getDataKey()) as Minehead;
        minehead.preparedTradeDropRateMultiplier = 1;
        const researchData = data.get("Research") as number[][];
        const upgradeLevels = researchData[8] || [];
        const player0Skills = data.get("Lv0_0") as number[];
        const researchLevel = Number(player0Skills[SkillsIndex.Research]) || 0;
        const serverVars = data.get("servervars") as Record<string, unknown> | undefined;
        minehead.serverCostScaling = Number(serverVars?.A_MineCost ?? 1);
        minehead.mineHpScaling = Number(serverVars?.A_MineHP ?? 1);

        // Account values must be reset on every parse when old-save rows are absent.
        minehead.remainingDailyAttempts = Number(researchData[7]?.[8] ?? 0);
        minehead.opponentsDefeated = Number(researchData[7]?.[4]) || 0;
        minehead.currency = Number(researchData[7]?.[5]) || 0;
        minehead.mineCurrencyLogScaling = Number(researchData[7]?.[6] ?? 0);
        minehead.upgrades.forEach(upgrade => {
            upgrade.level = Number(upgradeLevels[upgrade.index]) || 0;
            upgrade.unlocked = researchLevel >= upgrade.getRequiredLevel();
        });
    }

    prepareTradeDropRateMultiplier(researchBonus: number, tradeBonusPercent: number): void {
        // Insider Trading Secrets grants its trade bonus only when its primary Research bonus reaches one.
        this.preparedTradeDropRateMultiplier = researchBonus >= 1 ? 1 + tradeBonusPercent / 100 : 1;
    }

    getTradeDropRateMultiplier(): number {
        return this.preparedTradeDropRateMultiplier;
    }

    getOpponentsDefeated(): number {
        return this.opponentsDefeated;
    }

    setOpponentMaximumHp(): void {
        this.opponents.forEach(opponent => {
            const index = opponent.index;
            opponent.maximumHp = (5 + 2 * index + Math.pow(index, 2))
                * Math.pow(1.8, index)
                * Math.pow(1.85, Math.floor(Math.max(0, index - 4) / 3))
                * Math.pow(4, Math.floor(Math.max(0, index - 5) / 7))
                * Math.pow(Math.max(1, this.mineHpScaling), Math.max(0, index - 9));
        });
    }

    setOpponentDepthCharges(gaming: { isSuperbitPurchased(index: number): boolean }, dreamBonus: number,
        ninjaPurchased: boolean, spelunkingCellLevel: number): void {
        this.opponents.forEach(opponent => {
            const index = opponent.index;
            const charges = 1 - (Math.min(1, Number(gaming.isSuperbitPurchased(66)))
                + Math.min(1, dreamBonus) + Number(ninjaPurchased)
                + Math.min(3, Math.ceil(spelunkingCellLevel / 2)))
                + Math.floor(index / 3) + Math.floor(index / 7) + Math.floor(index / 13)
                + Math.min(1, Math.floor(index / 15)) + Math.floor(index / 17);
            opponent.depthCharges = Math.round(Math.min(40, Math.max(1, charges)));
        });
    }

    setDailyTries(research: Readonly<ResearchCoreOutput>): void {
        this.dailyTries = Math.round(3 + research.getBonusForId(147, 1));
    }

    private upgradeLabel(index: number): string {
        return this.upgrades.find(u => u.index === index)!.data.name;
    }

    setBaseDamage(research: Readonly<ResearchCoreOutput>, sailingBonus: number, dancingCoralBonus: number,
        legendTalentBonus: number, jellyBonus: number): void {
        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        this.baseDamageBreakdown = createStatBreakdown({
            id: "minehead.baseDamage",
            name: "Minehead Base Damage",
            format: "number",
            pools: [
                {
                    id: "minehead.dmg.base",
                    label: "Base Damage",
                    kind: "base",
                    contributors: [
                        baseContributor("minehead.dmg.base1", "Base Damage", 1, { maxed: true }),
                        flatContributor("minehead.dmg.upg0", `Minehead Upgrade — ${this.upgradeLabel(0)}`, this.getUpgradeBonus(0), { sourceDomain: "minehead" }),
                        flatContributor("minehead.dmg.upg7", `Minehead Upgrade — ${this.upgradeLabel(7)}`, this.getUpgradeBonus(7), { sourceDomain: "minehead" }),
                        flatContributor("minehead.dmg.upg25", `Minehead Upgrade — ${this.upgradeLabel(25)}`, this.getUpgradeBonus(25), { sourceDomain: "minehead" }),
                        flatContributor("minehead.dmg.dancingCoral", "Dancing Coral — Minehead Damage", dancingCoralBonus, { sourceDomain: "dancingCoral" }),
                    ],
                },
                {
                    id: "minehead.dmg.upgradesPct",
                    label: "Minehead Damage Upgrades",
                    displayGroup: MULTI,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("minehead.dmg.upg4", `Minehead Upgrade — ${this.upgradeLabel(4)}`, this.getUpgradeBonus(4), { sourceDomain: "minehead" }),
                        percentContributor("minehead.dmg.upg21", `Minehead Upgrade — ${this.upgradeLabel(21)}`, this.getUpgradeBonus(21), { sourceDomain: "minehead" }),
                        percentContributor("minehead.dmg.upg27", `Minehead Upgrade — ${this.upgradeLabel(27)}`, this.getUpgradeBonus(27), { sourceDomain: "minehead" }),
                    ],
                },
                {
                    id: "minehead.dmg.multipliers",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("minehead.dmg.research167", "Research Grid — Minehead Damage", 1 + research.getBonusForId(167) / 100, { sourceDomain: "research" }),
                        multiplierContributor("minehead.dmg.sailing", "Sailing Artifact — Minehead Damage", 1 + 50 * sailingBonus / 100, { sourceDomain: "sailing" }),
                        multiplierContributor("minehead.dmg.legendTalent", "Legend Talent — Minehead Damage", 1 + legendTalentBonus / 100, { sourceDomain: "legendTalents" }),
                        multiplierContributor("minehead.dmg.jelly", "Jelly Operator — Minehead Damage", 1 + jellyBonus / 100, { sourceDomain: "jellyOperator" }),
                    ],
                },
            ],
        });
        this.baseDamage = this.baseDamageBreakdown.value;
    }

    setCurrencyGain(inputs: {
        research: Readonly<ResearchCoreOutput>;
        sushi: Readonly<SushiStation>;
        companions: readonly Companion[];
        eventShop: Readonly<EventShop>;
        armory: Readonly<RoyalArmoryEarlyOutput>;
        jelly: Readonly<JellyOperatorCoreOutput>;
        dancingCoral: Readonly<DancingCoral>;
        button: Readonly<ButtonCoreOutput>;
        arcade: Readonly<ArcadeBonusesOutput>;
        collider: Readonly<AtomCollider>;
        cooking: Readonly<Cooking>;
        tasks: Readonly<TaskBoard>;
        legend: Readonly<LegendTalents>;
        oreMunchers: Readonly<OreMunchers>;
    }): void {
        const {
            research,
            sushi,
            companions,
            eventShop,
            armory,
            jelly,
            dancingCoral,
            button,
            arcade,
            collider,
            cooking,
            tasks,
            legend,
            oreMunchers,
        } = inputs;
        const taskLevel = tasks.merits.find(merit => merit.index === 52)!.level;
        const companion143 = companions.find(c => c.id === 143)!;
        const companionBonus = Math.max(1, Math.min(2, getCompanionActiveBonus(companions, 143))
            + Number(isCompanionLevelTwo(companions, 143)));
        const arcadeBonus = arcade.getBonus(62);
        const colliderBonus = collider.atoms.find(atom => atom.index === 13)!.getBonus();

        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        this.currencyGainBreakdown = createStatBreakdown({
            id: "minehead.currencyGain",
            name: "Minehead Currency Rate",
            format: "ratePerHour",
            suffix: " / hr",
            pools: [
                {
                    id: "minehead.curr.base",
                    label: "Base",
                    kind: "base",
                    contributors: [
                        baseContributor("minehead.curr.research129", "Research Grid — Base Minehead Currency", research.getBonusForId(129), { sourceDomain: "research" }),
                    ],
                },
                {
                    id: "minehead.curr.earlyMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("minehead.curr.eventShop44", "Event Shop — Minehead Currency", 1 + Number(eventShop.isBonusOwned(44)), { sourceDomain: "eventShop" }),
                        multiplierContributor("minehead.curr.research148", "Research Grid — Minehead Currency Boost", 1 + research.getBonusForId(148) / 100, { sourceDomain: "research" }),
                        multiplierContributor("minehead.curr.royalArmory", "Royal Armory — Minehead Outpost", Math.max(1, armory.mineheadCurrencyOutpostMultiplier), { sourceDomain: "royalArmory" }),
                        multiplierContributor("minehead.curr.sushi12", "Sushi Station — Minehead Currency", 1 + sushi.getBonusFromIndex(12) / 100, { sourceDomain: "sushi" }),
                        multiplierContributor("minehead.curr.oreMunch24", `Ore Munchers — ${oreMunchers.munchers[2].upgrades[4].data.name}`, 1 + oreMunchers.getUpgradeBonus(2, 4) / 100, { sourceDomain: "oreMunchers" }),
                        multiplierContributor("minehead.curr.jelly8", "Jelly Operator — Fatbone", 1 + jelly.getObstructionBonus(8) / 100, { sourceDomain: "jellyOperator" }),
                        multiplierContributor("minehead.curr.bundleBanJ", "Gem Shop — Companion Bundle", 1 + Number(sushi.bundleBanJ), { sourceDomain: "bundles" }),
                        multiplierContributor("minehead.curr.merit52", "World 7 Merit — Minehead Currency", 1 + 10 * taskLevel / 100, { sourceDomain: "taskBoard" }),
                        multiplierContributor("minehead.curr.companion143", `Companion — ${companion143.name}`, companionBonus, { sourceDomain: "companions" }),
                        multiplierContributor("minehead.curr.opponent6", "Minehead Opponent — Currency Multi", Math.min(3, 1 + this.getBonusFromIndex(6) / 100), { sourceDomain: "minehead", cap: 3 }),
                    ],
                },
                {
                    id: "minehead.curr.upgradePool",
                    label: "Minehead Currency Upgrades",
                    displayGroup: MULTI,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("minehead.curr.upg5", `Minehead Upgrade — ${this.upgradeLabel(5)}`, this.getUpgradeBonus(5), { sourceDomain: "minehead" }),
                        percentContributor("minehead.curr.upg22", `Minehead Upgrade — ${this.upgradeLabel(22)}`, this.getUpgradeBonus(22), { sourceDomain: "minehead" }),
                        percentContributor("minehead.curr.upg28", `Minehead Upgrade — ${this.upgradeLabel(28)}`, this.getUpgrade28CurrencyBonus(), { sourceDomain: "minehead" }),
                        percentContributor("minehead.curr.dancingCoral5", "Dancing Coral — Minehead Currency", dancingCoral.getBonusFromIndex(5), { sourceDomain: "dancingCoral" }),
                    ],
                },
                {
                    id: "minehead.curr.lateMulti",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("minehead.curr.button1", "The Button — Minehead Currency", 1 + button.getBonusForIndex(1) / 100, { sourceDomain: "button" }),
                        multiplierContributor("minehead.curr.arcade62", "Arcade — Minehead Currency", 1 + arcadeBonus / 100, { sourceDomain: "arcade" }),
                        multiplierContributor("minehead.curr.atom13", "Atom Collider — Minehead Currency", 1 + colliderBonus / 100, { sourceDomain: "collider" }),
                        multiplierContributor("minehead.curr.legend40", "Legend Talent — Minehead Currency", 1 + legend.getBonusFromIndex(40) / 100, { sourceDomain: "legendTalents" }),
                    ],
                },
                {
                    id: "minehead.curr.researchMealPool",
                    label: "Research & Cooking",
                    displayGroup: MULTI,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("minehead.curr.research147", "Research Grid — Minehead Currency I", research.getBonusForId(147), { sourceDomain: "research" }),
                        percentContributor("minehead.curr.research166", "Research Grid — Minehead Currency II", research.getBonusForId(166), { sourceDomain: "research" }),
                        percentContributor("minehead.curr.meal", "Cooking Meal — Minehead Currency", cooking.getMealBonusForKey("MineCurr"), { sourceDomain: "cooking" }),
                    ],
                },
            ],
        });
        this.currencyGain = this.currencyGainBreakdown.value;
    }
    getCurrencyLogScalingFactor(): number {
        return lavaLog(this.mineCurrencyLogScaling);
    }
    getUpgrade28CurrencyBonus(): number {
        return this.getUpgradeBonus(28) * this.getCurrencyLogScalingFactor();
    }
    getJackpotTiles(): number {
        return Math.round(3 + this.getUpgradeBonus(24));
    }



    getBonusFromIndex(index: number): number {
        return this.opponents.find(opponent => opponent.index === index)?.getBonus() ?? 0;
    }

    getUpgradeBonus(index: number): number {
        return this.upgrades.find(upgrade => upgrade.index === index)?.getBonus() ?? 0;
    }

    canAffordUpgrade(index: number): boolean {
        const upgrade = this.upgrades.find(upgrade => upgrade.index === index);
        return upgrade !== undefined && this.currency >= upgrade.nextLevelCost() && !upgrade.isMaxed();
    }

    canBuyUpgrade(index: number): boolean {
        const upgrade = this.upgrades.find(upgrade => upgrade.index === index);
        // The shop adds the account Research unlock to the funds-and-cap check.
        return upgrade !== undefined && upgrade.isUnlocked()
            && this.currency >= upgrade.nextLevelCost() && !upgrade.isMaxed();
    }

    getCoreOutput(): MineheadCoreOutput {
        return {
            opponents: this.opponents,
            opponentsDefeated: this.opponentsDefeated,
            getOpponentsDefeated: () => this.getOpponentsDefeated(),
            getBonusFromIndex: index => this.getBonusFromIndex(index),
        };
    }

    updateCore(menagerie: Readonly<MenageriePreparedOutput>, sushi: Readonly<SushiStation>): MineheadCoreOutput {
        this.prepareMenagerieDoublerSelections(menagerie);
        this.mineheadDoublersOwned = menagerie.resourceBalances.mineheadDoublersOwned;
        this.mineheadDoublersRemaining = menagerie.resourceBalances.mineheadDoublers;

        this.maxLives = Math.round(3 + this.getUpgradeBonus(6));
        // Progression indices gate earned rewards; display IDs are presentation-only.
        this.opponents.forEach(opponent => {
            opponent.defeated = this.opponentsDefeated > opponent.index;
        });
        this.setOpponentMaximumHp();

        const serverCostScaling = Math.max(1, this.serverCostScaling);
        const mineheadCostReduction = 1 / (1 + this.getUpgradeBonus(26) / 100);
        // Sushi discounts replace one another; they do not stack, and leave at least 10% of the cost.
        const sushiCostReduction = Math.max(0.1, 1 - Math.max(sushi.getBonusFromIndex(1), sushi.getBonusFromIndex(16)) / 100);
        this.upgrades.forEach(upgrade => {
            upgrade.serverCostScaling = serverCostScaling;
            upgrade.mineheadCostReduction = mineheadCostReduction;
            upgrade.sushiCostReduction = sushiCostReduction;
        });
        return this.getCoreOutput();
    }

    getCombatOutput(): MineheadCombatOutput {
        return {
            ...this.getCoreOutput(),
            getTradeDropRateMultiplier: () => this.getTradeDropRateMultiplier(),
        };
    }

    updateCombat(inputs: {
        research: Readonly<ResearchCoreOutput>;
        sailing: Readonly<Sailing>;
        dancingCoral: Readonly<DancingCoral>;
        legendTalents: Readonly<LegendTalents>;
        jellyOperator: Readonly<JellyOperatorCoreOutput>;
        gaming: Readonly<Gaming>;
        equinox: Readonly<Equinox>;
        sneaking: Readonly<Sneaking>;
        spelunking: Readonly<Spelunking>;
    }): void {
        const {
            research,
            sailing,
            dancingCoral,
            legendTalents,
            jellyOperator,
            gaming,
            equinox,
            sneaking,
            spelunking,
        } = inputs;

        this.setDailyTries(research);
        this.prepareTradeDropRateMultiplier(research.getBonusForId(168, 0), research.getBonusForId(168, 2));
        this.setBaseDamage(
            research,
            sailing.getMineheadDamageSailingLevel(),
            dancingCoral.getBonusFromIndex(5),
            legendTalents.getBonusFromIndex(40),
            jellyOperator.getObstructionBonus(9),
        );
        this.setOpponentDepthCharges(
            gaming,
            equinox.getChallengeBonus(41),
            sneaking.jadeUpgrades.find(upgrade => upgrade.index === 45)?.purchased ?? false,
            spelunking.getMineheadDepthChargeCellLevel(),
        );
    }
}

export const mineheadCoreStep = defineStep({
    id: "minehead.core",
    owner: "minehead",
    requires: ["menagerie.prepared", "sushi.parsed"],
    run: (minehead, deps) => minehead.updateCore(
        deps.get("menagerie.prepared"),
        deps.get("sushi.parsed"),
    ),
    fallback: minehead => minehead.getCoreOutput(),
});

export const mineheadCombatStep = defineStep({
    id: "minehead.combat",
    owner: "minehead",
    requires: [
        "minehead.core",
        "research.core",
        "sailing.parsed",
        "dancingCoral.parsed",
        "legendTalents.core",
        "jellyOperator.core",
        "gaming.parsed",
        "equinox.parsed",
        "sneaking.parsed",
        "spelunking.parsed",
    ],
    run: (minehead, deps) => {
        minehead.updateCombat({
            research: deps.get("research.core"),
            sailing: deps.get("sailing.parsed"),
            dancingCoral: deps.get("dancingCoral.parsed"),
            legendTalents: deps.get("legendTalents.core"),
            jellyOperator: deps.get("jellyOperator.core"),
            gaming: deps.get("gaming.parsed"),
            equinox: deps.get("equinox.parsed"),
            sneaking: deps.get("sneaking.parsed"),
            spelunking: deps.get("spelunking.parsed"),
        });
        return minehead.getCombatOutput();
    },
    fallback: minehead => minehead.getCombatOutput(),
});

export const mineheadCurrencyGainStep = defineStep({
    id: "minehead.currencyGain",
    owner: "minehead",
    requires: [
        "minehead.combat",
        "research.core",
        "sushi.core",
        "companions.parsed",
        "eventShop.parsed",
        "royalArmory.early",
        "jellyOperator.core",
        "dancingCoral.parsed",
        "button.core",
        "arcade.bonuses",
        "collider.core",
        "cooking.core",
        "taskboard.parsed",
        "legendTalents.core",
        "oreMunchers.parsed",
    ],
    run: (minehead, deps) => {
        minehead.setCurrencyGain({
            research: deps.get("research.core"),
            sushi: deps.get("sushi.core"),
            companions: deps.get("companions.parsed"),
            eventShop: deps.get("eventShop.parsed"),
            armory: deps.get("royalArmory.early"),
            jelly: deps.get("jellyOperator.core"),
            dancingCoral: deps.get("dancingCoral.parsed"),
            button: deps.get("button.core"),
            arcade: deps.get("arcade.bonuses"),
            collider: deps.get("collider.core"),
            cooking: deps.get("cooking.core"),
            tasks: deps.get("taskboard.parsed"),
            legend: deps.get("legendTalents.core"),
            oreMunchers: deps.get("oreMunchers.parsed"),
        });
        return minehead;
    },
});
