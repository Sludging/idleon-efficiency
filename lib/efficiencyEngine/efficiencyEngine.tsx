import { ImageData } from "../../data/domain/imageData";

/**
 * Resource key type for efficiency domains.
 * Each EfficiencyDomain<R> must use a uniform key kind (either numeric keys or string keys, not mixed)
 * because JavaScript Record maps coerce numeric and string keys identically.
 */
export type ResourceKey = string | number;

/** Base interface for upgrades that participate in greedy efficiency calculations. */
export interface EfficiencyUpgrade<R extends ResourceKey = number> {
    getId(): number;
    getLevel(): number;
    setLevel(level: number): void;
    isUnlocked(): boolean;

    getName(): string;
    getMaxLevel(): number;
    getUnlockRequirement?(): number | undefined;

    getCost(allUpgrades: EfficiencyUpgrade<R>[], ...args: any[]): number;
    getCostType(): R;
    getImageData(): ImageData;
    copyUpgrade(): EfficiencyUpgrade<R>;
}

/**
 * Base interface for domains that have upgrade systems with efficiency calculations.
 * Resource tracking methods are included directly on the domain contract.
 */
export interface EfficiencyDomain<R extends ResourceKey = number> {
    upgrades: EfficiencyUpgrade<R>[];

    getResourceCount(resourceType: R): number;
    getResourceImageData(resourceType: R): ImageData;
    canAffordUpgrade(upgrade: EfficiencyUpgrade<R>, cost?: number): boolean;

    copyUpgrade(upgrade: EfficiencyUpgrade<R>): EfficiencyUpgrade<R>;
    recalculateUpgrades(upgrades: EfficiencyUpgrade<R>[]): void;
    getResources(): Record<R, number>;
    getResourceTypes(): Record<string, R>;
    getResourceGeneralName(): string;
    getAdditionalCostArgs(): any[];
}

/** Base interface for all efficiency calculators. */
export interface EfficiencyCalculator<
    T extends EfficiencyDomain<R>,
    R extends ResourceKey = number,
> {
    name: string;
    calculateCurrentValue(domain: T): number;
    getRelevantUpgradeIds(domain: T): number[];
    calculateValueWithUpgrade(
        domain: T,
        simulatedUpgrades: EfficiencyUpgrade<R>[],
        upgradeId: number,
        simulatedResources: Record<R, number>,
    ): number;
}

/** Result entry for a single simulated upgrade purchase step. */
export interface EfficientUpgrade<R extends ResourceKey = number> {
    upgrade: EfficiencyUpgrade<R>;
    valueIncrease: number;
    resourceCost: number;
    efficiency: number;
}

/** Output of an EfficiencyEngine calculation pass. */
export interface EfficiencyPathInfo<R extends ResourceKey = number> {
    goal: string;
    pathUpgrades: EfficientUpgrade<R>[];
    totalValue: number;
    resourceCosts: Partial<Record<R, number>>;
    /** Metric value before applying any upgrades in pathUpgrades. */
    initialValue?: number;
}

export interface EfficiencyCalculateOptions {
    /** Restrict candidates to upgrades affordable with remaining simulated resources. */
    onlyAffordable?: boolean;
}

export function compareResourceKeys<R extends ResourceKey>(left: R, right: R): number {
    if (typeof left === 'number' && typeof right === 'number') {
        return left - right;
    }
    return String(left).localeCompare(String(right));
}

function assertUniformResourceKeys<R extends ResourceKey>(domain: EfficiencyDomain<R>): void {
    let seenKind: 'number' | 'string' | undefined;
    const check = (key: R) => {
        const kind = typeof key as 'number' | 'string';
        if (seenKind === undefined) {
            seenKind = kind;
        } else if (seenKind !== kind) {
            throw new Error('EfficiencyDomain cannot mix numeric and string resource keys');
        }
    };

    for (const key of Object.values(domain.getResourceTypes()) as R[]) {
        check(key);
    }
    for (const upgrade of domain.upgrades) {
        check(upgrade.getCostType());
    }
}

export class EfficiencyEngine<
    T extends EfficiencyDomain<R>,
    R extends ResourceKey = number,
> {
    calculateEfficiency(
        domain: T,
        calculator: EfficiencyCalculator<T, R>,
        maxUpgrades: number = 100,
        resourceWeights?: Partial<Record<R, number>>,
        options?: EfficiencyCalculateOptions,
    ): EfficiencyPathInfo<R> {
        assertUniformResourceKeys(domain);
        const currentValue = calculator.calculateCurrentValue(domain);
        const result: EfficiencyPathInfo<R> = {
            goal: calculator.name,
            pathUpgrades: [],
            totalValue: 0,
            resourceCosts: {},
            initialValue: currentValue,
        };

        if (maxUpgrades <= 0) {
            return result;
        }

        const relevantUpgradeIds = calculator.getRelevantUpgradeIds(domain);

        // Work on isolated copies so the real domain state is never mutated.
        const simulatedUpgrades = domain.upgrades.map(u => domain.copyUpgrade(u));
        const simulatedResources = { ...domain.getResources() } as Record<R, number>;
        let simulatedValue = currentValue;

        for (let purchaseStep = 0; purchaseStep < maxUpgrades; purchaseStep++) {
            let bestUpgrade: EfficiencyUpgrade<R> | null = null;
            let bestEfficiency = 0;
            let bestValueIncrease = 0;
            let bestNewValue = 0;
            let bestResourceCost = 0;

            for (const upgradeId of relevantUpgradeIds) {
                const upgrade = simulatedUpgrades.find(u => u.getId() === upgradeId);
                if (!upgrade || !upgrade.isUnlocked() || upgrade.getLevel() >= upgrade.getMaxLevel()) {
                    continue;
                }

                const resourceCost = upgrade.getCost(simulatedUpgrades, ...domain.getAdditionalCostArgs());
                if (!Number.isFinite(resourceCost) || resourceCost < 0) {
                    continue;
                }

                const resourceType = upgrade.getCostType();
                const weight = resourceWeights?.[resourceType] ?? 1.0;

                // Skip upgrades that require resources with zero or invalid weight.
                if (!Number.isFinite(weight) || weight <= 0) {
                    continue;
                }

                // Temporarily deduct resource cost to account for opportunity cost.
                const originalResources = simulatedResources[resourceType] ?? 0;
                if (options?.onlyAffordable && originalResources < resourceCost) {
                    continue;
                }
                simulatedResources[resourceType] = Math.max(0, originalResources - resourceCost);

                const newValue = calculator.calculateValueWithUpgrade(
                    domain,
                    simulatedUpgrades,
                    upgradeId,
                    simulatedResources,
                );
                const valueIncrease = newValue - simulatedValue;

                // Restore simulated resources before checking the next candidate.
                simulatedResources[resourceType] = originalResources;

                // Ignore upgrades that do not improve the target metric.
                if (!Number.isFinite(valueIncrease) || valueIncrease <= 0) {
                    continue;
                }

                // Higher weight means faster farming, lower effective cost, and higher efficiency.
                const weightedCost = resourceCost / weight;
                const efficiency = weightedCost === 0
                    ? Number.POSITIVE_INFINITY
                    : valueIncrease / weightedCost;

                const isBetter = bestUpgrade === null
                    || efficiency > bestEfficiency
                    || (
                        efficiency === Number.POSITIVE_INFINITY
                        && bestEfficiency === Number.POSITIVE_INFINITY
                        && valueIncrease > bestValueIncrease
                    );

                if (isBetter) {
                    bestUpgrade = upgrade;
                    bestEfficiency = efficiency;
                    bestValueIncrease = valueIncrease;
                    bestNewValue = newValue;
                    bestResourceCost = resourceCost;
                }
            }

            if (bestUpgrade) {
                const upgradeSnapshot = bestUpgrade.copyUpgrade();

                result.pathUpgrades.push({
                    upgrade: upgradeSnapshot,
                    valueIncrease: bestValueIncrease,
                    resourceCost: bestResourceCost,
                    efficiency: bestEfficiency,
                });

                const resourceType = bestUpgrade.getCostType();
                result.resourceCosts[resourceType] = (result.resourceCosts[resourceType] ?? 0) + bestResourceCost;
                result.totalValue += bestValueIncrease;

                bestUpgrade.setLevel(bestUpgrade.getLevel() + 1);
                simulatedValue = bestNewValue;
                simulatedResources[resourceType] = Math.max(
                    0,
                    (simulatedResources[resourceType] ?? 0) - bestResourceCost,
                );

                domain.recalculateUpgrades(simulatedUpgrades);
            } else {
                break;
            }
        }

        return result;
    }
}
