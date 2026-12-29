import {
    EfficiencyEngine,
    type EfficiencyCalculateOptions,
    type EfficiencyCalculator,
    type EfficiencyDomain,
    type EfficiencyPathInfo,
    type EfficiencyUpgrade,
} from '../../../lib/efficiencyEngine/efficiencyEngine';
import type { ImageData } from '../imageData';
import type { Player } from '../player';
import { Talent } from '../talents';
import type { Alchemy } from '../world-2/alchemy/alchemy';
import type { LegendTalents } from '../world-7/legendTalents';
import { Sneaking, SneakingTrinket, type SneakingUpgrade } from './sneaking';
import {
    evaluateSneakingSetup,
    type SneakingSetupSolverInput,
} from './sneakingSetupSolver';
import { buildSneakingSetupSolverInput } from './sneakingSetupSolverInput';

export interface SneakingCostContext {
    readonly goldCouponBonus: number;
    readonly emeraldGemstoneBonus: number;
    readonly windWalkerTalent430Bonus: number;
    readonly alchemyBubbleY10Bonus: number;
}

/**
 * Exact Ninja Knowledge upgrade cost matching `_customBlock_Ninja("JadeUpgCost")` in idleon1.25.txt.
 */
export function calculateExactSneakingUpgradeCost(
    upgradeIndex: number,
    paidLevel: number,
    costBase: number,
    costExponent: number,
    getUpgradeBonus: (index: number) => number,
    ctx: SneakingCostContext,
): number {
    const centurionBonus = getUpgradeBonus(0);
    const centurionDiv = 1 / Math.pow(1 + centurionBonus / 100, Math.floor(paidLevel / 100));

    const wayOfBargainBonus = getUpgradeBonus(1);
    const sharedDiscount = (1 / (1 + ctx.goldCouponBonus / 100))
        / ((1 + wayOfBargainBonus / 100)
            * (1 + ctx.emeraldGemstoneBonus / 100)
            * (1 + ctx.windWalkerTalent430Bonus / 100));

    if (upgradeIndex > 16) {
        const tierMult = upgradeIndex === 31
            ? 1e55
            : Math.pow(10, Math.floor(2 * (upgradeIndex - 15)));
        return tierMult * sharedDiscount * costBase * Math.pow(costExponent, paidLevel) * centurionDiv;
    }

    if (upgradeIndex === 8) {
        return sharedDiscount
            * (1 / (1 + ctx.alchemyBubbleY10Bonus / 100))
            * costBase
            * Math.pow(costExponent, paidLevel)
            * centurionDiv;
    }

    if (upgradeIndex === 0) {
        return 1e45 * sharedDiscount * costBase * Math.pow(costExponent, paidLevel) * centurionDiv;
    }

    if (upgradeIndex === 13) {
        const cheaperStealth = getUpgradeBonus(18);
        const effExp = 1 + (costExponent - 1) / (1 + cheaperStealth / 1500);
        return sharedDiscount * costBase * Math.pow(effExp, paidLevel) * centurionDiv;
    }

    if (upgradeIndex === 1) {
        const cheaperBargain = getUpgradeBonus(26);
        const effExp = 1 + (costExponent - 1) / (1 + cheaperBargain / 1500);
        return sharedDiscount * costBase * Math.pow(effExp, paidLevel) * centurionDiv;
    }

    if (upgradeIndex === 3) {
        const cheaperMastery = getUpgradeBonus(24);
        return sharedDiscount
            * (1 / (1 + cheaperMastery / 100))
            * costBase
            * Math.pow(costExponent, paidLevel)
            * centurionDiv;
    }

    if (upgradeIndex === 4) {
        const cheaperHaste = getUpgradeBonus(25);
        return sharedDiscount
            * (1 / (1 + cheaperHaste / 100))
            * costBase
            * Math.pow(costExponent, paidLevel)
            * centurionDiv;
    }

    return sharedDiscount * costBase * Math.pow(costExponent, paidLevel) * centurionDiv;
}

class SneakingEfficiencyUpgradeWrapper implements EfficiencyUpgrade<number> {
    level: number;
    unlocked: boolean;

    constructor(
        public readonly source: SneakingUpgrade,
        private readonly costContext: SneakingCostContext,
        levelOverride?: number,
        unlockedOverride?: boolean,
    ) {
        this.level = levelOverride ?? source.level;
        this.unlocked = unlockedOverride ?? source.unlocked;
    }

    getId(): number {
        return this.source.index;
    }

    getLevel(): number {
        return this.level;
    }

    setLevel(level: number): void {
        this.level = level;
    }

    isUnlocked(): boolean {
        return this.unlocked;
    }

    getName(): string {
        return this.source.data.name;
    }

    getMaxLevel(): number {
        return 999999;
    }

    getCostType(): number {
        return 0;
    }

    getImageData(): ImageData {
        return this.source.getImageData();
    }

    getBonusAtLevel(level: number = this.level): number {
        return this.source.getBonus(level);
    }

    getCost(allUpgrades: EfficiencyUpgrade<number>[]): number {
        const wrappers = allUpgrades as SneakingEfficiencyUpgradeWrapper[];
        const getBonus = (idx: number): number => {
            const match = wrappers.find((u) => u.source.index === idx);
            return match ? match.getBonusAtLevel() : 0;
        };
        return calculateExactSneakingUpgradeCost(
            this.source.index,
            this.level,
            this.source.data.costBase,
            this.source.data.costExponent,
            getBonus,
            this.costContext,
        );
    }

    copyUpgrade(): EfficiencyUpgrade<number> {
        return new SneakingEfficiencyUpgradeWrapper(this.source, this.costContext, this.level, this.unlocked);
    }
}

export class SneakingEfficiencyAdapter implements EfficiencyDomain<number> {
    readonly upgrades: SneakingEfficiencyUpgradeWrapper[];

    constructor(
        public readonly sneaking: Sneaking,
        public readonly setupInput: SneakingSetupSolverInput,
        public readonly costContext: SneakingCostContext,
    ) {
        this.upgrades = sneaking.sneakingUpgrades
            .filter((u) => u.shouldBeDisplayed)
            .map((u) => new SneakingEfficiencyUpgradeWrapper(u, costContext));
    }

    getResourceCount(): number {
        return this.sneaking.jade;
    }

    getResourceImageData(): ImageData {
        return Sneaking.getJadeImageData();
    }

    canAffordUpgrade(upgrade: EfficiencyUpgrade<number>, cost?: number): boolean {
        return this.sneaking.jade >= (cost ?? upgrade.getCost(this.upgrades));
    }

    copyUpgrade(upgrade: EfficiencyUpgrade<number>): EfficiencyUpgrade<number> {
        return upgrade.copyUpgrade();
    }

    recalculateUpgrades(upgrades: EfficiencyUpgrade<number>[]): void {
        const wrappers = upgrades as SneakingEfficiencyUpgradeWrapper[];
        const levelById = new Map<number, number>();
        for (const u of wrappers) levelById.set(u.source.index, u.level);
        for (const u of wrappers) {
            if (u.source.index > 16) {
                u.unlocked = this.sneaking.secondPageUpgradeUnlocks > u.source.index - 17;
            } else {
                u.unlocked = u.source.data.unlockId === 0 || (levelById.get(u.source.data.unlockId) ?? 0) > 0;
            }
        }
    }

    getResources(): Record<number, number> {
        return { 0: this.sneaking.jade };
    }

    getResourceTypes(): Record<string, number> {
        return { Jade: 0 };
    }

    getResourceGeneralName(): string {
        return 'Jade';
    }

    getAdditionalCostArgs(): unknown[] {
        return [];
    }
}

/**
 * Evaluates live fleet metrics on `setupInput` under simulated Ninja Knowledge upgrade levels.
 */
function evaluateSimulatedSneakingMetrics(
    adapter: SneakingEfficiencyAdapter,
    simulatedUpgrades: readonly SneakingEfficiencyUpgradeWrapper[],
) {
    const getBonus = (idx: number): number =>
        simulatedUpgrades.find((u) => u.source.index === idx)?.getBonusAtLevel() ?? 0;

    const origUpgBonus = (idx: number): number =>
        adapter.sneaking.sneakingUpgrades.find((u) => u.index === idx)?.getBonus() ?? 0;

    const curNl2 = origUpgBonus(2);
    const curNl5 = origUpgBonus(5);
    const curNl8 = origUpgBonus(8);
    const curNl13 = origUpgBonus(13);
    const curNl19 = origUpgBonus(19);
    const curNl23 = origUpgBonus(23);
    const curNl27 = origUpgBonus(27);
    const curNl28 = origUpgBonus(28);

    const newNl2 = getBonus(2);
    const newNl4 = getBonus(4);
    const newNl5 = getBonus(5);
    const newNl8 = getBonus(8);
    const newNl13 = getBonus(13);
    const newNl14 = getBonus(14);
    const newNl15 = getBonus(15);
    const newNl19 = getBonus(19);
    const newNl21 = getBonus(21);
    const newNl23 = getBonus(23);
    const newNl27 = getBonus(27);
    const newNl28 = getBonus(28);

    const stealthRatioGlobal = (1 + newNl23 / 100) / Math.max(1e-12, 1 + curNl23 / 100);
    const jadeRatioGlobal = (1 + newNl28 / 100) / Math.max(1e-12, 1 + curNl28 / 100);
    const expRatioGlobal = ((1 + newNl2 / 100) * (1 + newNl19 / 100))
        / Math.max(1e-12, (1 + curNl2 / 100) * (1 + curNl19 / 100));
    const doorRatioGlobal = ((1 + newNl5 / 100) * (1 + newNl27 / 100))
        / Math.max(1e-12, (1 + curNl5 / 100) * (1 + curNl27 / 100));
    const untieRatioGlobal = (1 + newNl5 / 100) / Math.max(1e-12, 1 + curNl5 / 100);

    const modifiedTwins = adapter.setupInput.twins.map((twin) => {
        const stealthLvRatio = (10 + newNl13 * twin.sneakingLevel) / Math.max(1e-12, 10 + curNl13 * twin.sneakingLevel);
        const jadeLvRatio = (1 + (newNl8 * twin.sneakingLevel) / 100) / Math.max(1e-12, 1 + (curNl8 * twin.sneakingLevel) / 100);
        return {
            ...twin,
            baseStealthWithoutCharmsOrFloor: twin.baseStealthWithoutCharmsOrFloor * stealthLvRatio * stealthRatioGlobal,
            baseJadeMultiWithoutCharms: twin.baseJadeMultiWithoutCharms * jadeLvRatio * jadeRatioGlobal,
            baseXpMultiWithoutCharms: twin.baseXpMultiWithoutCharms * expRatioGlobal,
            doorDamageMultiplier: twin.doorDamageMultiplier * doorRatioGlobal,
            untieMultiplier: twin.untieMultiplier * untieRatioGlobal,
        };
    });

    const modifiedInput: SneakingSetupSolverInput = {
        ...adapter.setupInput,
        wayOfHasteBonus: newNl4,
        lootingAmbitionBonus: newNl14,
        thickSkinBonus: newNl15,
        funeralFlowerBonus: newNl21,
        twins: modifiedTwins,
    };

    const ev = evaluateSneakingSetup(modifiedInput, adapter.setupInput.baselineLayout);
    let totalStealth = 0;
    for (const row of ev.perTwin) {
        totalStealth += row.stealth;
    }

    // Ninja Knowledge door-damage upgrades apply across all Twins whenever you breach a door:
    // if no Twin currently has Nunchakus equipped, project Door Damage/hr using a standard Nunchaku
    // on the lowest unbroken door (or highest unlocked floor) so Door Damage upgrades always rank cleanly.
    let projectedDoorDamagePerHour = ev.totalDoorDamagePerHour;
    let usingProjectedDoorDamage = false;
    if (projectedDoorDamagePerHour <= 0) {
        const targetFloor = modifiedInput.floors.find((f) => f.unlocked && f.remainingDoorHp > 0)
            ?? [...modifiedInput.floors].reverse().find((f) => f.unlocked && f.index > 0);
        if (targetFloor) {
            usingProjectedDoorDamage = true;
            const bestNunchaku = modifiedInput.itemPool
                .filter((i) => i.category === 'weapon' && i.itemId === 1)
                .sort((a, b) => b.baseStat - a.baseStat)[0];
            const weaponBaseStat = bestNunchaku?.baseStat ?? 100;
            const virtualWeaponId = '__virtual_nunchaku__';
            const virtualInput: SneakingSetupSolverInput = {
                ...modifiedInput,
                floors: modifiedInput.floors.map((f) =>
                    f.index === targetFloor.index
                        ? { ...f, remainingDoorHp: Math.max(1, f.remainingDoorHp) }
                        : f,
                ),
                itemPool: [
                    ...modifiedInput.itemPool,
                    {
                        instanceId: virtualWeaponId,
                        category: 'weapon',
                        internalId: 'NjWep1',
                        name: 'Nunchaku',
                        itemId: 1,
                        level: bestNunchaku?.level ?? 1,
                        x1: 0,
                        x3: 0,
                        baseStat: weaponBaseStat,
                        currentTwinIndex: null,
                        currentSlot: 'inventory',
                    },
                ],
            };
            const virtualLayout = {
                assignments: adapter.setupInput.baselineLayout.assignments.map((a) => ({
                    ...a,
                    floor: targetFloor.index,
                    weaponId: virtualWeaponId,
                })),
            };
            projectedDoorDamagePerHour = evaluateSneakingSetup(virtualInput, virtualLayout).totalDoorDamagePerHour;
        }
    }

    return {
        ...ev,
        totalStealth,
        projectedDoorDamagePerHour,
        usingProjectedDoorDamage,
    };
}

class SneakingMetricCalculator implements EfficiencyCalculator<SneakingEfficiencyAdapter, number> {
    constructor(
        public readonly name: string,
        private readonly relevantUpgradeIds: readonly number[],
        private readonly extractMetric: (
            metrics: ReturnType<typeof evaluateSimulatedSneakingMetrics>,
        ) => number,
    ) {}

    getRelevantUpgradeIds(): number[] {
        return [...this.relevantUpgradeIds];
    }

    calculateCurrentValue(domain: SneakingEfficiencyAdapter): number {
        return this.extractMetric(evaluateSimulatedSneakingMetrics(domain, domain.upgrades));
    }

    calculateValueWithUpgrade(
        domain: SneakingEfficiencyAdapter,
        simulatedUpgrades: EfficiencyUpgrade<number>[],
        upgradeId: number,
    ): number {
        const wrappers = simulatedUpgrades as SneakingEfficiencyUpgradeWrapper[];
        const target = wrappers.find((u) => u.source.index === upgradeId);
        if (!target) {
            return this.extractMetric(evaluateSimulatedSneakingMetrics(domain, wrappers));
        }
        const orig = target.level;
        target.level = orig + 1;
        try {
            return this.extractMetric(evaluateSimulatedSneakingMetrics(domain, wrappers));
        } finally {
            target.level = orig;
        }
    }
}

export interface SneakingEfficiencyBundle {
    readonly results: Map<string, EfficiencyPathInfo<number>>;
    readonly currentMetrics: ReturnType<typeof evaluateSimulatedSneakingMetrics>;
    readonly costContext: SneakingCostContext;
    readonly nextUnbrokenDoor: { readonly floorIndex: number; readonly remainingHp: number; readonly maxHp: number } | null;
}

export function buildSneakingCostContext(theData: Map<string, unknown>): SneakingCostContext {
    const sneaking = theData.get('sneaking') as Sneaking | undefined;
    const players = (theData.get('players') as Player[] | undefined) ?? [];
    const alchemy = theData.get('alchemy') as Alchemy | undefined;
    const legendTalents = theData.get('legendTalents') as LegendTalents | undefined;

    let goldCouponBonus = 0;
    if (sneaking) {
        const stariteMult = 1 + (sneaking.gemstones.find((g) => g.gemstoneIndex === 3)?.getBonus() ?? 0) / 100;
        const legendBonus = legendTalents?.getBonusFromIndex(6) ?? 0;
        for (const item of sneaking.inventory) {
            if (item instanceof SneakingTrinket && item.data.itemId === 11) {
                const raw = item.getBonus();
                if (raw > goldCouponBonus) {
                    goldCouponBonus = raw * stariteMult * (1 + legendBonus / 100) * item.getSymbolMultiplier();
                }
            }
        }
    }

    let windWalkerTalent430Bonus = 0;
    for (const p of players) {
        windWalkerTalent430Bonus = Math.max(
            windWalkerTalent430Bonus,
            Talent.getAccountTalentBonus(players, 430, p.finalTalentInputs),
        );
    }

    return {
        goldCouponBonus,
        emeraldGemstoneBonus: sneaking?.gemstones.find((g) => g.gemstoneIndex === 6)?.getBonus() ?? 0,
        windWalkerTalent430Bonus,
        alchemyBubbleY10Bonus: alchemy?.getBubbleBonusForKey('Y10') ?? 0,
    };
}

/**
 * Computes Sneaking Ninja Knowledge (Jade Upgrade) optimization paths using EfficiencyEngine.
 */
export function computeSneakingEfficiencyResults(
    theData: Map<string, unknown>,
    maxUpgrades: number = 100,
    options?: EfficiencyCalculateOptions,
): SneakingEfficiencyBundle | null {
    const sneaking = theData.get('sneaking') as Sneaking | undefined;
    const setupInput = buildSneakingSetupSolverInput(theData, 'max-jade');
    if (!sneaking || !setupInput) {
        return null;
    }

    const costContext = buildSneakingCostContext(theData);
    const adapter = new SneakingEfficiencyAdapter(sneaking, setupInput, costContext);
    const engine = new EfficiencyEngine<SneakingEfficiencyAdapter, number>();
    const currentMetrics = evaluateSimulatedSneakingMetrics(adapter, adapter.upgrades);

    const resourceWeights: Record<number, number> = { 0: 1 };
    const results = new Map<string, EfficiencyPathInfo<number>>();

    const calculators: SneakingMetricCalculator[] = [
        new SneakingMetricCalculator(
            'Jade / hr',
            [4, 8, 13, 15, 21, 23, 28],
            (m) => m.totalJadePerHour,
        ),
        new SneakingMetricCalculator(
            'Sneaking EXP / hr',
            [2, 4, 13, 15, 19, 21, 23],
            (m) => m.totalXpPerHour,
        ),
        new SneakingMetricCalculator(
            'Total Stealth',
            [13, 21, 23],
            (m) => m.totalStealth,
        ),
        new SneakingMetricCalculator(
            'Action Speed & Item Find',
            [4, 13, 14, 15, 21, 23],
            (m) => m.totalExpectedItemsPerHour,
        ),
        new SneakingMetricCalculator(
            'Door Damage / hr',
            [4, 5, 13, 15, 21, 23, 27],
            (m) => m.projectedDoorDamagePerHour,
        ),
    ];

    for (const calc of calculators) {
        const initialValue = calc.calculateCurrentValue(adapter);
        const path = engine.calculateEfficiency(adapter, calc, maxUpgrades, resourceWeights, options);
        results.set(calc.name, { ...path, initialValue });
    }

    const unbrokenFloor = setupInput.floors.find((f) => f.unlocked && f.remainingDoorHp > 0) ?? null;

    return {
        results,
        currentMetrics,
        costContext,
        nextUnbrokenDoor: unbrokenFloor
            ? {
                floorIndex: unbrokenFloor.index,
                remainingHp: unbrokenFloor.remainingDoorHp,
                maxHp: unbrokenFloor.maxDoorHp,
            }
            : null,
    };
}
