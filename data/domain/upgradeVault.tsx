import { CheapestPathCalculator } from "../../lib/efficiencyEngine/calculators";
import {
    EfficiencyEngine,
    type EfficiencyCalculateOptions,
    type EfficiencyCalculator,
    type EfficiencyDomain,
    type EfficiencyPathInfo,
    type EfficiencyUpgrade,
} from "../../lib/efficiencyEngine/efficiencyEngine";
import { lavaLog, nFormatter } from "../utility";
import type { Account } from "./account";
import { Domain, RawData } from "./base/domain";
import { defineStep } from "./base/pipeline";
import { UpgradeVaultBase, initUpgradeVaultRepo } from "./data/UpgradeVaultRepo";
import { ImageData } from "./imageData";
import { Item } from "./items";
import { UpgradeVaultModel } from "./model/upgradeVaultModel";
import { EventShop } from "./eventShop";
import type { Player } from "./player";
import type { Glimbo, GlimboTrade } from "./world-7/glimbo";
import { getCompanionActiveBonus, type Companion } from "./companions";
import type { SushiStation } from "./world-7/sushi";

export type UpgradeVaultResourceType = "coins";

const VAULT_COIN_IMAGE: ImageData = {
    location: "Coins1",
    width: 21,
    height: 21,
};

// Mastery IDs [32, 61, 89] are candidate upgrades only; their value comes solely from multiplying band rows.
const VAULT_DAMAGE_MULTIPLIER_UPGRADE_IDS = [10, 15, 27, 41, 80, 32, 61, 89] as const;
const VAULT_BASE_DAMAGE_UPGRADE_IDS = [0, 20, 32] as const;
const VAULT_CLASS_EXP_UPGRADE_IDS = [3, 35, 32, 61] as const;

const getVaultKillPow10 = (players: readonly Player[], mapId: number): number => {
    let totalKills = 0;
    for (const player of players) {
        totalKills += player.killInfo.get(mapId) ?? 0;
    }
    return totalKills < 10 ? 0 : Math.floor(lavaLog(totalKills));
};

class UpgradeVaultMetricCalculator implements EfficiencyCalculator<UpgradeVault, UpgradeVaultResourceType> {
    constructor(
        public readonly name: string,
        private readonly relevantUpgradeIds: readonly number[],
        private readonly evaluate: (domain: UpgradeVault, simulatedUpgrades: VaultUpgBonus[]) => number,
    ) { }

    getRelevantUpgradeIds(_domain: UpgradeVault): number[] {
        return [...this.relevantUpgradeIds];
    }

    calculateCurrentValue(domain: UpgradeVault): number {
        return this.evaluate(domain, domain.bonuses);
    }

    calculateValueWithUpgrade(
        domain: UpgradeVault,
        simulatedUpgrades: EfficiencyUpgrade<UpgradeVaultResourceType>[],
        upgradeId: number,
    ): number {
        const vaultUpgrades = simulatedUpgrades as VaultUpgBonus[];
        const target = vaultUpgrades[upgradeId]?.id === upgradeId
            ? vaultUpgrades[upgradeId]
            : vaultUpgrades.find(upgrade => upgrade.id === upgradeId);
        if (!target) {
            return this.evaluate(domain, vaultUpgrades);
        }

        const originalLevel = target.level;
        target.level = originalLevel + 1;
        try {
            return this.evaluate(domain, vaultUpgrades);
        } finally {
            target.level = originalLevel;
        }
    }
}

declare module "./pipeline/capabilities" {
    interface DomainRegistry {
        upgradeVault: UpgradeVault;
    }
    interface CapabilityMap {
        "upgradeVault.core": UpgradeVault;
        "upgradeVault.efficiency": UpgradeVault;
    }
}

export class VaultUpgBonus implements EfficiencyUpgrade<UpgradeVaultResourceType> {
    public level: number = 0;
    public unlocked: boolean = false;
    public bonus: number = 0;
    public cost: number = 0;
    public costToMax: number = 0;
    public reductionFromDarts: number = 0;
    private companionDiscountPercent: number = 0;
    private sushiDiscountPercent: number = 0;
    private gildedAwningsOwned: boolean = false;
    private bundleUpgradeCount: number = 0;
    private glimboTrade: GlimboTrade | undefined;
    private enhancedMaximumIncrease: number = 1;

    constructor(
        public id: number,
        public data: UpgradeVaultModel,
    ) { 
        // Remove the "製" from the name if it exists, they are used in-game to indicate tooltips.
        if (data.name.indexOf("製") > -1) {
            this.data.name = this.data.name.split("製")[0].trim();
        }
        // $ is used as placeholder for additional text (depending on other game mechanics), remove it.
        this.data.name = data.name.replace("$", "");
    }

    static fromBase = (data: UpgradeVaultBase[]): VaultUpgBonus[] => {
        return data.map((upgrade, index) => new VaultUpgBonus(
            index,
            upgrade.data
        ));
    }

    getId = (): number => {
        return this.id;
    }

    getLevel = (): number => {
        return this.level;
    }

    setLevel = (level: number): void => {
        this.level = level;
    }

    isUnlocked = (): boolean => {
        return this.unlocked;
    }

    getName = (): string => {
        return this.data.name;
    }

    getUnlockRequirement = (): number => {
        return this.data.unlock_req;
    }

    getCostType = (): UpgradeVaultResourceType => {
        return "coins";
    }

    getImageData = (): ImageData => {
        return VaultUpgBonus.imageDataForId(this.id);
    }

    static imageDataForId = (id: number): ImageData => {
        return {
            location: `VaultUpg${id}`,
            height: 56,
            width: 51,
        }
    }

    getBonus = (allUpgrades: VaultUpgBonus[]): number => {
        if (this.level === 0) {
            return 0;
        }

        // These rows ignore their color band's Vault Mastery multiplier.
        const isDirectUpgrade = [
            1, 6, 7, 8, 9, 13, 32, 33, 36, 40, 42, 43, 44, 49, 51, 52, 53, 57, 61,
            64, 70, 73, 74, 76, 79, 85, 86, 88, 89,
        ].includes(this.id);

        const baseBonus = this.level * this.data.value;
        if (isDirectUpgrade) {
            return baseBonus;
        }

        // Base damage gains extra points past its level thresholds, then blue Vault Mastery.
        if (this.id === 0) {
            const extraBonus = (
                Math.max(0, this.level - 25) +
                Math.max(0, this.level - 50) +
                Math.max(0, this.level - 100)
            );
            const vaultMasteryBonus: number = allUpgrades[32]?.getBonus(allUpgrades) || 0;
            return (baseBonus + extraBonus) * (1 + vaultMasteryBonus / 100);
        }

        // Cooking gains increasingly weighted threshold points, a level multiplier, then green Vault Mastery.
        if (this.id === 60) {
            const extraBonus = (
                Math.max(0, this.level - 25) +
                Math.max(0, this.level - 50) +
                2 * Math.max(0, this.level - 100) +
                3 * Math.max(0, this.level - 200) +
                5 * Math.max(0, this.level - 300) +
                7 * Math.max(0, this.level - 400) +
                10 * Math.max(0, this.level - 450)
            );
            const levelMultiplier = 1 + Math.floor(this.level / 25) / 5;
            const vaultMasteryBonus2: number = allUpgrades[61]?.getBonus(allUpgrades) || 0;
            return (baseBonus + extraBonus) * levelMultiplier * (1 + vaultMasteryBonus2 / 100);
        }

        // Ordinary rows use the Vault Mastery upgrade at the end of their color band.
        if (this.id < 32) {
            const vaultMasteryBonus: number = allUpgrades[32]?.getBonus(allUpgrades) || 0;
            return this.level * this.data.value * (1 + vaultMasteryBonus / 100);
        }

        if (this.id < 61) {
            const vaultMasteryBonus2: number = allUpgrades[61]?.getBonus(allUpgrades) || 0;
            return this.level * this.data.value * (1 + vaultMasteryBonus2 / 100);
        }

        if (this.id < 89) {
            const vaultMasteryBonus3: number = allUpgrades[89]?.getBonus(allUpgrades) || 0;
            return this.level * this.data.value * (1 + vaultMasteryBonus3 / 100);
        }

        return 0;
    }

    prepareMaximumLevelInputs(
        gildedAwningsOwned: boolean,
        bundleUpgradeCount: number,
        glimboTrade: GlimboTrade | undefined,
        enhancedMaximumIncrease: number,
    ): void {
        this.gildedAwningsOwned = gildedAwningsOwned;
        this.bundleUpgradeCount = bundleUpgradeCount;
        this.glimboTrade = glimboTrade;
        this.enhancedMaximumIncrease = enhancedMaximumIncrease;
    }

    getMaxLevel = (): number => {
        const eventShopIncrease = this.data.eventShopMaxLevelEligible
            ? 25 * Number(this.gildedAwningsOwned) : 0;
        const bundleIncrease = Math.max(0, Math.min(10, 10 * this.bundleUpgradeCount));

        if (this.glimboTrade !== undefined) {
            const tradeIncrease = this.glimboTrade.data.enhancedMaxLevelEligible
                ? this.enhancedMaximumIncrease : 1;
            return Math.round(
                this.data.max_level + (eventShopIncrease + bundleIncrease)
                + tradeIncrease * this.glimboTrade.count,
            );
        }

        // One-level upgrades receive the event increase, but not the bundle increase.
        if (this.data.max_level >= 2) {
            return Math.round(this.data.max_level + (eventShopIncrease + bundleIncrease));
        }
        return Math.round(this.data.max_level + eventShopIncrease);
    }

    preparePriceInputs(companionDiscountPercent: number, sushiDiscountPercent: number): void {
        this.companionDiscountPercent = companionDiscountPercent;
        this.sushiDiscountPercent = sushiDiscountPercent;
    }

    getCost = (allUpgrades: EfficiencyUpgrade<UpgradeVaultResourceType>[]): number => {
        if (this.level >= this.getMaxLevel()) {
            return 0;
        }

        return this.getRawCost(allUpgrades as VaultUpgBonus[]);
    }

    copyUpgrade = (): VaultUpgBonus => {
        const copy = new VaultUpgBonus(this.id, { ...this.data });
        copy.level = this.level;
        copy.unlocked = this.unlocked;
        copy.bonus = this.bonus;
        copy.cost = this.cost;
        copy.costToMax = this.costToMax;
        copy.reductionFromDarts = this.reductionFromDarts;
        copy.companionDiscountPercent = this.companionDiscountPercent;
        copy.sushiDiscountPercent = this.sushiDiscountPercent;
        copy.gildedAwningsOwned = this.gildedAwningsOwned;
        copy.bundleUpgradeCount = this.bundleUpgradeCount;
        copy.glimboTrade = this.glimboTrade;
        copy.enhancedMaximumIncrease = this.enhancedMaximumIncrease;
        return copy;
    }

    // Native quotes remain available when the effective cap blocks a purchase.
    getRawCost = (allUpgrades: VaultUpgBonus[]): number => {
        const dartsFactor = 1 / (1 + this.reductionFromDarts / 100);
        // Major Discount applies only to the first color band, before its lower floor.
        let costMultiplier = this.id < 33
            ? Math.max(0.001, (1 / (1 + allUpgrades[13].getBonus(allUpgrades) / 100)) * dartsFactor)
            : Math.max(0.01, dartsFactor);
        costMultiplier *= Math.max(0.1, 1 - this.companionDiscountPercent / 100);
        costMultiplier *= Math.max(0.1, 1 - this.sushiDiscountPercent / 100);
        if (this.id >= 33) {
            costMultiplier *= Math.pow(1.1, Math.max(0, this.id - 61));
        }

        const baseCost = this.level + (this.data.base_cost + this.level) * Math.pow(this.data.scaling_factor, this.level);
        return costMultiplier * baseCost;
    }

    getCostToMax = (allUpgrades: VaultUpgBonus[]): number => {
        let totalCost = 0;
        const tempUpgrade = new VaultUpgBonus(this.id, this.data);
        tempUpgrade.level = this.level;
        tempUpgrade.reductionFromDarts = this.reductionFromDarts;
        tempUpgrade.preparePriceInputs(this.companionDiscountPercent, this.sushiDiscountPercent);
        tempUpgrade.prepareMaximumLevelInputs(
            this.gildedAwningsOwned,
            this.bundleUpgradeCount,
            this.glimboTrade,
            this.enhancedMaximumIncrease,
        );
        const maximumLevel = this.getMaxLevel();

        for (let i = this.level; i < maximumLevel; i++) {
            totalCost += tempUpgrade.getCost(allUpgrades);
            tempUpgrade.level++;
        }

        return totalCost;
    }

    getDescription = (): string => {
        // For now we only care about line1
        /* const fullDescription = this.data.description_line2 ?
            [this.data.description_line1, this.data.description_line2].join(' ') :
            this.data.description_line1; */

        const fullDescription = this.data.description_line1;

        // Lava decided that upgrade 13 (Major Discount) deserves it's own special handling
        if (this.id == 13) {
            return fullDescription.replace('$',
                (Math.round(1e4 * (1 - 1 / (1 + this.bonus / 100))) / 100).toFixed(2)
            )
        }
        return fullDescription.replace('{', this.bonus.toFixed(2))
            .replace('}', nFormatter(1 + this.bonus / 100, "MultiplierInfo"))
            .replace('$', this.bonus.toFixed(2));
    }
}

export class UpgradeVault extends Domain implements EfficiencyDomain<UpgradeVaultResourceType> {
    bonuses: VaultUpgBonus[] = [];
    totalVaultLevel: number = 0;
    totalCoins: number = 0;
    knockouts: number = 0;
    branchKillPow10: number = 0;
    carrotKillPow10: number = 0;
    damageVaultProgressLog: number = 0;
    lifetimeFishCaughtLog: number = 0;
    private dartsDiscountPercent: number = 0;
    private companionDiscountPercent: number = 0;
    private sushiDiscountPercent: number = 0;

    get upgrades(): VaultUpgBonus[] {
        return this.bonuses;
    }

    private get dartsCostFactor(): number {
        return 1 / (1 + this.dartsDiscountPercent / 100);
    }

    private get companionCostFactor(): number {
        return Math.max(0.1, 1 - this.companionDiscountPercent / 100);
    }

    private get sushiCostFactor(): number {
        return Math.max(0.1, 1 - this.sushiDiscountPercent / 100);
    }

    getCostReductionMultiplier(): number {
        return 1 / (this.dartsCostFactor * this.companionCostFactor * this.sushiCostFactor);
    }

    getCostReductionMultipliers(): { darts: number; sushiRoll: number; sushiStation: number } {
        return {
            darts: 1 / this.dartsCostFactor,
            sushiRoll: 1 / this.companionCostFactor,
            sushiStation: 1 / this.sushiCostFactor,
        };
    }

    getRawKeys(): RawData[] {   
        return [
            { key: "UpgVault", perPlayer: false, default: [] }
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.bonuses = VaultUpgBonus.fromBase(initUpgradeVaultRepo());
        return this;
    }

    parse(data: Map<string, any>): void {
        const upgradeVault = data.get(this.getDataKey()) as UpgradeVault;
        const upgradesData = data.get("UpgVault") as number[];
        const optionList = data.get("OptLacc") as number[];

        upgradeVault.bonuses.forEach(upgrade => {
            upgrade.prepareMaximumLevelInputs(false, 0, undefined, 1);
            upgrade.preparePriceInputs(0, 0);
            upgrade.cost = 0;
            upgrade.costToMax = 0;
        });
    
        // Calculate total vault level first
        upgradeVault.totalVaultLevel = upgradesData.reduce((sum, level) => sum + level, 0);

        // Retrieve it directly without using the domain class to avoid a post parse recalculation
        const costReductionFromDarts = optionList[437] || 0;
        upgradeVault.dartsDiscountPercent = costReductionFromDarts;
        upgradeVault.companionDiscountPercent = 0;
        upgradeVault.sushiDiscountPercent = 0;
        upgradeVault.totalCoins = 0;
        upgradeVault.knockouts = 0;
        upgradeVault.branchKillPow10 = 0;
        upgradeVault.carrotKillPow10 = 0;
        upgradeVault.damageVaultProgressLog = 0;
        upgradeVault.lifetimeFishCaughtLog = 0;
    
        upgradesData.forEach((level, index) => {
            if (index < upgradeVault.bonuses.length) {
                const upgrade = upgradeVault.bonuses[index];
                upgrade.level = level;
                upgrade.reductionFromDarts = costReductionFromDarts;
                
                // Set unlocked status based on total vault level
                upgrade.unlocked = upgradeVault.totalVaultLevel >= upgrade.data.unlock_req;
            }
        });

        // Mastery-aware bonuses remain available during parsing.
        // Mastery rows must be available before their color bands are cached.
        const specialUpgrades = [13, 32, 61, 89];
        const specialUpgradesBonuses = upgradeVault.bonuses.filter(bonus => specialUpgrades.includes(bonus.id));

        specialUpgradesBonuses.forEach(bonus => {
            bonus.bonus = bonus.getBonus(upgradeVault.bonuses);
        });

        // Then we can calculate the bonuses for the other upgrades
        upgradeVault.bonuses.forEach(bonus => {
            bonus.bonus = bonus.getBonus(upgradeVault.bonuses);
        });
    }

    updateMaximumLevels(
        eventShop: Readonly<EventShop>,
        glimbo: Readonly<Glimbo>,
        companions: readonly Companion[],
        sushi: Readonly<SushiStation>,
    ): void {
        const gildedAwningsOwned = eventShop.isBonusOwned(65);
        const companionDiscountPercent = getCompanionActiveBonus(companions, 99);
        const sushiDiscountPercent = Math.max(sushi.getBonusFromIndex(38), sushi.getBonusFromIndex(47));
        this.companionDiscountPercent = companionDiscountPercent;
        this.sushiDiscountPercent = sushiDiscountPercent;

        this.bonuses.forEach(upgrade => {
            const trade = glimbo.trades.find(trade => trade.data.vaultUpgradeIndex === upgrade.id);
            upgrade.prepareMaximumLevelInputs(
                gildedAwningsOwned, glimbo.bundleUpgradeCount, trade, glimbo.enhancedMaximumIncrease,
            );
            upgrade.preparePriceInputs(companionDiscountPercent, sushiDiscountPercent);
            upgrade.cost = upgrade.getCost(this.bonuses);
            upgrade.costToMax = upgrade.getCostToMax(this.bonuses);
        });
    }

    getBonusForId = (id: number): number => {
        const upgrade = this.bonuses.find(bonus => bonus.id === id);
        if (!upgrade) {
            return 0;
        }

        return upgrade.getBonus(this.bonuses);
    }

    private getSimulatedBonusForId(simulatedUpgrades: VaultUpgBonus[], id: number): number {
        const upgrade = simulatedUpgrades[id]?.id === id
            ? simulatedUpgrades[id]
            : simulatedUpgrades.find(candidate => candidate.id === id);
        return upgrade ? upgrade.getBonus(simulatedUpgrades) : 0;
    }

    prepareEfficiencyInputs(account: Readonly<Account>, players: readonly Player[]): void {
        this.totalCoins = account.totalMoney;
        this.knockouts = account.randomizerMonsterTargetsCompleted;
        this.branchKillPow10 = getVaultKillPow10(players, 13);
        this.carrotKillPow10 = getVaultKillPow10(players, 24);
        this.damageVaultProgressLog = lavaLog(account.damageVaultProgress);
        this.lifetimeFishCaughtLog = lavaLog(account.lifetimeFishCaught);
    }

    getNextLockedUpgrade(): VaultUpgBonus | null {
        return this.bonuses
            .filter(upgrade => !upgrade.unlocked)
            .sort((left, right) => left.data.unlock_req - right.data.unlock_req)[0] ?? null;
    }

    calculateDamageMultiplierWithUpgrades(simulatedUpgrades: VaultUpgBonus[] = this.bonuses): number {
        const percentDamageFactor = 1 + (
            this.getSimulatedBonusForId(simulatedUpgrades, 15) * this.knockouts
            + this.getSimulatedBonusForId(simulatedUpgrades, 27) * this.branchKillPow10
            + 0.4 * this.getSimulatedBonusForId(simulatedUpgrades, 10)
            + this.getSimulatedBonusForId(simulatedUpgrades, 80)
        ) / 100;
        const multiDamageFactor = 1 + (
            this.getSimulatedBonusForId(simulatedUpgrades, 41) * this.damageVaultProgressLog
        ) / 100;
        return percentDamageFactor * multiDamageFactor;
    }

    calculateBaseDamageWithUpgrades(simulatedUpgrades: VaultUpgBonus[] = this.bonuses): number {
        return this.getSimulatedBonusForId(simulatedUpgrades, 0)
            + this.getSimulatedBonusForId(simulatedUpgrades, 20) * this.carrotKillPow10;
    }

    calculateClassExpPercentWithUpgrades(simulatedUpgrades: VaultUpgBonus[] = this.bonuses): number {
        return this.getSimulatedBonusForId(simulatedUpgrades, 3)
            + this.getSimulatedBonusForId(simulatedUpgrades, 35) * this.lifetimeFishCaughtLog;
    }

    // EfficiencyDomain<'coins'> implementation
    getResourceCount(resourceType: UpgradeVaultResourceType): number {
        return resourceType === "coins" ? this.totalCoins : 0;
    }

    getResourceImageData(_resourceType: UpgradeVaultResourceType): ImageData {
        return VAULT_COIN_IMAGE;
    }

    canAffordUpgrade(upgrade: EfficiencyUpgrade<UpgradeVaultResourceType>, cost?: number): boolean {
        const upgradeCost = cost ?? upgrade.getCost(this.bonuses);
        return this.totalCoins >= upgradeCost;
    }

    copyUpgrade(upgrade: EfficiencyUpgrade<UpgradeVaultResourceType>): EfficiencyUpgrade<UpgradeVaultResourceType> {
        return upgrade.copyUpgrade();
    }

    recalculateUpgrades(upgrades: EfficiencyUpgrade<UpgradeVaultResourceType>[]): void {
        const vaultUpgrades = upgrades as VaultUpgBonus[];
        const simulatedTotalVaultLevel = vaultUpgrades.reduce((sum, upgrade) => sum + upgrade.level, 0);

        for (const upgrade of vaultUpgrades) {
            upgrade.unlocked = simulatedTotalVaultLevel >= upgrade.data.unlock_req;
        }

        // Update Major Discount and Vault Mastery I-III before ordinary rows read them.
        for (const specialId of [13, 32, 61, 89]) {
            const specialUpgrade = vaultUpgrades[specialId];
            if (specialUpgrade) {
                specialUpgrade.bonus = specialUpgrade.getBonus(vaultUpgrades);
            }
        }

        for (const upgrade of vaultUpgrades) {
            upgrade.bonus = upgrade.getBonus(vaultUpgrades);
            upgrade.cost = upgrade.getCost(vaultUpgrades);
        }
    }

    getResources(): Record<UpgradeVaultResourceType, number> {
        return { coins: this.totalCoins };
    }

    getResourceTypes(): Record<string, UpgradeVaultResourceType> {
        return { Coins: "coins" };
    }

    getResourceGeneralName(): string {
        return "Coins";
    }

    getAdditionalCostArgs(): any[] {
        return [];
    }

    computeEfficiencyResults(
        maxUpgrades: number = 100,
        options?: EfficiencyCalculateOptions,
    ): Map<string, EfficiencyPathInfo<UpgradeVaultResourceType>> {
        const engine = new EfficiencyEngine<UpgradeVault, UpgradeVaultResourceType>();
        const results = new Map<string, EfficiencyPathInfo<UpgradeVaultResourceType>>();

        const nextLocked = this.getNextLockedUpgrade();
        const unlockMaxUpgrades = nextLocked
            ? Math.max(0, nextLocked.data.unlock_req - this.totalVaultLevel)
            : 0;
        const unlockCalculator = new CheapestPathCalculator<UpgradeVault, UpgradeVaultResourceType>();
        unlockCalculator.name = "Unlock Path";
        results.set("Unlock Path", engine.calculateEfficiency(this, unlockCalculator, unlockMaxUpgrades, undefined, options));

        const calculators: EfficiencyCalculator<UpgradeVault, UpgradeVaultResourceType>[] = [
            new UpgradeVaultMetricCalculator(
                "Vault Damage Multiplier",
                VAULT_DAMAGE_MULTIPLIER_UPGRADE_IDS,
                (domain, simulatedUpgrades) => domain.calculateDamageMultiplierWithUpgrades(simulatedUpgrades),
            ),
            new UpgradeVaultMetricCalculator(
                "Vault Base Damage",
                VAULT_BASE_DAMAGE_UPGRADE_IDS,
                (domain, simulatedUpgrades) => domain.calculateBaseDamageWithUpgrades(simulatedUpgrades),
            ),
            new UpgradeVaultMetricCalculator(
                "Vault Class EXP Bonus %",
                VAULT_CLASS_EXP_UPGRADE_IDS,
                (domain, simulatedUpgrades) => domain.calculateClassExpPercentWithUpgrades(simulatedUpgrades),
            ),
        ];

        for (const calculator of calculators) {
            results.set(calculator.name, engine.calculateEfficiency(this, calculator, maxUpgrades, undefined, options));
        }

        return results;
    }
}

export const upgradeVaultCoreStep = defineStep({
    id: "upgradeVault.core",
    owner: "upgradeVault",
    requires: [
        "glimbo.core",
        "eventShop.parsed",
        "companions.parsed",
        "sushi.parsed",
    ],
    run: (upgradeVault, deps) => {
        upgradeVault.updateMaximumLevels(
            deps.get("eventShop.parsed"),
            deps.get("glimbo.core"),
            deps.get("companions.parsed"),
            deps.get("sushi.parsed"),
        );
        return upgradeVault;
    },
});

export const upgradeVaultEfficiencyStep = defineStep({
    id: "upgradeVault.efficiency",
    owner: "upgradeVault",
    requires: [
        "upgradeVault.core",
        "account.core",
        "players.final",
    ],
    run: (upgradeVault, deps) => {
        upgradeVault.prepareEfficiencyInputs(
            deps.get("account.core"),
            deps.get("players.final"),
        );
        return upgradeVault;
    },
});
