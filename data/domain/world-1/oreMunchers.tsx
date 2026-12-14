import { Domain, type RawData } from '../base/domain';
import { defineStep } from '../base/pipeline';
import { getCompanionActiveBonus, type Companion } from '../companions';
import type { Item } from '../items';
import type { OreMunchUpgradeModel } from '../model/oreMunchUpgradeModel';
import type { DeepReadonly, StaticRepositories } from '../repositories';
import type { ArcadeBonusesOutput } from '../world-2/arcade';

const ORE_MUNCHER_COUNT = 7;
const UPGRADES_PER_MUNCHER = 5;

export class OreMunchUpgrade {
    level = 0;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<OreMunchUpgradeModel>,
        public readonly material?: Item,
    ) {}

    getBonus(level: number = this.level): number {
        return this.data.bonusPerLevel * level;
    }

    isUnlocked(muncherRank: number): boolean {
        return muncherRank >= this.data.rankRequired;
    }
}

export class OreMuncher {
    rank = 0;
    exp = 0;

    constructor(
        public readonly index: number,
        public readonly upgrades: OreMunchUpgrade[],
    ) {}

    getExpRequired(rank: number = this.rank): number {
        return Math.pow(rank, 2) + 5 * Math.pow(1.12, rank) + 3 * rank;
    }

    getUpgrade(upgradeIndex: number): OreMunchUpgrade | undefined {
        return this.upgrades[upgradeIndex];
    }

    reset(): void {
        this.rank = 0;
        this.exp = 0;
        for (const upgrade of this.upgrades) {
            upgrade.level = 0;
        }
    }
}

export class OreMunchers extends Domain {
    munchers: OreMuncher[] = [];
    upgrades: OreMunchUpgrade[] = [];
    expPerHour = 1;

    getRawKeys(): RawData[] {
        return [
            { key: 'Research', perPlayer: false, default: [] },
        ];
    }

    init(allItems: Item[], _charCount: number, repositories?: StaticRepositories): OreMunchers {
        const itemsByInternalName = new Map(allItems.map(item => [item.internalName, item]));
        const rawUpgrades = repositories?.get('OreMunch') ?? [];

        this.upgrades = rawUpgrades.map(entry =>
            new OreMunchUpgrade(entry.index, entry.data, itemsByInternalName.get(entry.data.costItem)),
        );

        this.munchers = Array.from({ length: ORE_MUNCHER_COUNT }, (_, muncherIndex) => {
            const upgrades = this.upgrades
                .filter(upgrade => upgrade.data.muncherIndex === muncherIndex)
                .sort((left, right) => left.data.upgradeIndex - right.data.upgradeIndex);
            return new OreMuncher(muncherIndex, upgrades);
        });

        this.expPerHour = 1;
        return this;
    }

    parse(data: Map<string, unknown>): void {
        const oreMunchers = data.get(this.getDataKey()) as OreMunchers;
        const research = (data.get('Research') ?? []) as unknown[][];
        const progressRow = Array.isArray(research[19]) ? research[19] : [];
        const levelsRow = Array.isArray(research[20]) ? research[20] : [];

        oreMunchers.expPerHour = 1;
        for (const muncher of oreMunchers.munchers) {
            muncher.reset();
            muncher.rank = Number(progressRow[2 * muncher.index] ?? 0);
            muncher.exp = Number(progressRow[2 * muncher.index + 1] ?? 0);
            for (const upgrade of muncher.upgrades) {
                const flatIndex = UPGRADES_PER_MUNCHER * muncher.index + upgrade.data.upgradeIndex;
                upgrade.level = Number(levelsRow[flatIndex] ?? 0);
            }
        }
    }

    getUpgradeBonus(muncherIndex: number, upgradeIndex: number): number {
        return this.munchers[muncherIndex]?.getUpgrade(upgradeIndex)?.getBonus() ?? 0;
    }

    getCostReductionPerRank(): number {
        return 1 + this.getUpgradeBonus(1, 1);
    }

    getTotalCostReduction(muncherIndex: number): number {
        const rank = this.munchers[muncherIndex]?.rank ?? 0;
        const rankFactor = 1 / (1 + (rank * this.getCostReductionPerRank()) / 100);
        const upgrade3Factor = 1 / (1 + this.getUpgradeBonus(3, 1) / 100);
        const upgrade5Factor = 1 / (1 + this.getUpgradeBonus(5, 1) / 100);
        return Math.max(0.001, rankFactor * upgrade3Factor * upgrade5Factor);
    }

    getUpgradeCost(muncherIndex: number, upgradeIndex: number, level?: number): number {
        const upgrade = this.munchers[muncherIndex]?.getUpgrade(upgradeIndex);
        if (!upgrade) {
            return 0;
        }
        const targetLevel = level ?? upgrade.level;
        return this.getTotalCostReduction(muncherIndex)
            * upgrade.data.baseCost
            * Math.pow(upgrade.data.costScale, targetLevel);
    }

    updateRates(arcade: Readonly<ArcadeBonusesOutput>, companions: readonly Companion[]): void {
        const companionBonus = getCompanionActiveBonus(companions, 179);
        const arcadeBonus = arcade.bonuses.find(bonus => bonus.index === 76)?.getBonus() ?? 0;
        const upgradeExpBonus = this.getUpgradeBonus(0, 1)
            + this.getUpgradeBonus(2, 1)
            + this.getUpgradeBonus(4, 1)
            + this.getUpgradeBonus(6, 1);

        this.expPerHour = (1 + companionBonus / 100)
            * (1 + arcadeBonus / 100)
            * (1 + upgradeExpBonus / 100);
    }
}

declare module '../pipeline/capabilities' {
    interface DomainRegistry {
        oreMunchers: OreMunchers;
    }

    interface CapabilityMap {
        'oreMunchers.rates': OreMunchers;
    }
}

export const oreMunchersRatesStep = defineStep({
    id: 'oreMunchers.rates',
    owner: 'oreMunchers',
    requires: ['arcade.bonuses', 'companions.parsed'],
    run: (oreMunchers, deps) => {
        oreMunchers.updateRates(deps.get('arcade.bonuses'), deps.get('companions.parsed'));
        return oreMunchers;
    },
});
