import {
    EfficiencyCalculator,
    EfficiencyDomain,
    EfficiencyUpgrade,
    ResourceKey,
} from "./efficiencyEngine";

/** Optimizes total upgrade levels gained at the lowest weighted resource cost. */
export class CheapestPathCalculator<
    T extends EfficiencyDomain<R>,
    R extends ResourceKey = number,
> implements EfficiencyCalculator<T, R> {
    name = "Cheapest Path";

    calculateValueWithUpgrade(
        _domain: T,
        simulatedUpgrades: EfficiencyUpgrade<R>[],
        _upgradeId: number,
        _simulatedResources: Record<R, number>,
    ): number {
        return simulatedUpgrades.reduce((sum, upgrade) => sum + upgrade.getLevel(), 0) + 1;
    }

    calculateCurrentValue(domain: T): number {
        return domain.upgrades.reduce((sum, upgrade) => sum + upgrade.getLevel(), 0);
    }

    getRelevantUpgradeIds(domain: T): number[] {
        return domain.upgrades
            .filter(u => u.isUnlocked() && u.getLevel() < u.getMaxLevel())
            .map(u => u.getId());
    }
}
