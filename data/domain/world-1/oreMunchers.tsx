import { commaNotation, notateNumber } from '../../utility';
import { Domain, type RawData } from '../base/domain';
import { defineStep } from '../base/pipeline';
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from '../base/statBreakdown';
import { getCompanionActiveBonus, type Companion } from '../companions';
import type { EventShop } from '../eventShop';
import type { ImageData } from '../imageData';
import type { Item } from '../items';
import type { OreMunchUpgradeModel } from '../model/oreMunchUpgradeModel';
import type { DeepReadonly, StaticRepositories } from '../repositories';
import type { ArcadeBonusesOutput } from '../world-2/arcade';
import type { ResearchCoreOutput } from '../world-7/research';

const ORE_MUNCHER_COUNT = 7;
const UPGRADES_PER_MUNCHER = 5;

const ORE_MUNCHER_METADATA: readonly { name: string; mapName: string; mapId: number }[] = [
    { name: 'Sparkie', mapName: 'Firespark Gulch', mapId: 3 },
    { name: 'Lunarite', mapName: 'Astronomer Passageway', mapId: 25 },
    { name: 'Vampirium', mapName: 'Dwarven Upper Village', mapId: 33 },
    { name: 'Evermere', mapName: 'Dwarven Lower Village', mapId: 34 },
    { name: 'Bauble', mapName: 'Crimsondrop Cave', mapId: 35 },
    { name: 'Topazium', mapName: 'Glistening Gallows', mapId: 44 },
    { name: 'Behemoure', mapName: 'Blunder Mountain Core', mapId: 45 },
];

const createDefaultExpPerHourBreakdown = (): StatBreakdown => createStatBreakdown({
    id: 'oreMunchers.expPerHour',
    name: 'EXP per AFK hour',
    format: 'ratePerHour',
    suffix: '/hr',
    pools: [
        {
            id: 'base',
            label: 'Base',
            kind: 'base',
            contributors: [baseContributor('ore-munchers-base-exp', 'Base EXP rate', 1, { sourceDomain: 'oreMunchers' })],
        },
    ],
});

const createDefaultSharedCostReductionBreakdown = (): StatBreakdown => createStatBreakdown({
    id: 'oreMunchers.sharedCostReduction',
    name: 'Shared Feed Cost Reduction',
    format: 'multiplier',
    suffix: 'x',
    pools: [
        {
            id: 'base',
            label: 'Base',
            kind: 'base',
            contributors: [baseContributor('ore-munchers-shared-cost-base', 'Base', 1, { maxed: true })],
        },
    ],
});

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

    isPlaceholder(): boolean {
        return this.data.bonusPerLevel === 0;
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

    get name(): string {
        return ORE_MUNCHER_METADATA[this.index]?.name ?? `Muncher ${this.index + 1}`;
    }

    get mapName(): string {
        return ORE_MUNCHER_METADATA[this.index]?.mapName ?? '';
    }

    get mapId(): number {
        return ORE_MUNCHER_METADATA[this.index]?.mapId ?? -1;
    }

    getPrimaryOreImageData(): ImageData | undefined {
        return this.upgrades[0]?.material?.getImageData();
    }

    getActiveUpgrades(): OreMunchUpgrade[] {
        return this.upgrades.filter(upgrade => !upgrade.isPlaceholder());
    }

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
    expPerHourBreakdown: StatBreakdown = createDefaultExpPerHourBreakdown();
    sharedCostReductionBreakdown: StatBreakdown = createDefaultSharedCostReductionBreakdown();
    eventShopCostReductionOwned = false;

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
        this.expPerHourBreakdown = createDefaultExpPerHourBreakdown();
        this.sharedCostReductionBreakdown = createDefaultSharedCostReductionBreakdown();
        this.eventShopCostReductionOwned = false;
        return this;
    }

    parse(data: Map<string, unknown>): void {
        const oreMunchers = data.get(this.getDataKey()) as OreMunchers;
        const research = (data.get('Research') ?? []) as unknown[][];
        const progressRow = Array.isArray(research[19]) ? research[19] : [];
        const levelsRow = Array.isArray(research[20]) ? research[20] : [];

        oreMunchers.expPerHour = 1;
        oreMunchers.expPerHourBreakdown = createDefaultExpPerHourBreakdown();
        oreMunchers.sharedCostReductionBreakdown = createDefaultSharedCostReductionBreakdown();
        oreMunchers.eventShopCostReductionOwned = false;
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

    getCostReductionBreakdown(muncherIndex: number): StatBreakdown {
        const muncher = this.munchers[muncherIndex];
        const rank = muncher?.rank ?? 0;
        const perRankPercent = this.getCostReductionPerRank();
        const rankDivisor = 1 + (rank * perRankPercent) / 100;
        const sharedDivisor = this.sharedCostReductionBreakdown.value;

        return createStatBreakdown({
            id: `oreMunchers.muncher.${muncherIndex}.costReduction`,
            name: `${muncher?.name ?? `Muncher ${muncherIndex + 1}`} Feed Cost Reduction`,
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [baseContributor(`ore-munchers-${muncherIndex}-cost-base`, 'Base', 1, { maxed: true })],
                },
                {
                    id: 'reductions',
                    label: 'Cost Reduction',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(`ore-munchers-${muncherIndex}-cost-shared`, 'Shared Feed Cost Reduction', sharedDivisor, {
                            sourceDomain: 'oreMunchers',
                        }),
                        multiplierContributor(`ore-munchers-${muncherIndex}-cost-rank`, 'Muncher Rank', rankDivisor, {
                            sourceDomain: 'oreMunchers',
                            note: `Rank ${commaNotation(rank)} (+${commaNotation(perRankPercent)}%/rank)`,
                        }),
                    ],
                },
                {
                    id: 'cap',
                    label: 'Cap',
                    kind: 'clamp',
                    max: 1000,
                    transformLabel: 'Maximum Cost Reduction (1,000x)',
                    contributors: [],
                },
            ],
        });
    }

    getTotalCostReduction(muncherIndex: number): number {
        const rank = this.munchers[muncherIndex]?.rank ?? 0;
        const rankFactor = 1 / (1 + (rank * this.getCostReductionPerRank()) / 100);
        const upgrade3Factor = 1 / (1 + this.getUpgradeBonus(3, 1) / 100);
        const upgrade5Factor = 1 / (1 + this.getUpgradeBonus(5, 1) / 100);
        const eventShopFactor = 1 / (1 + 2 * Number(this.eventShopCostReductionOwned));
        return Math.max(0.001, rankFactor * upgrade3Factor * upgrade5Factor * eventShopFactor);
    }

    getCostReductionPercent(muncherIndex: number): number {
        return 100 * (1 - this.getTotalCostReduction(muncherIndex));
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

    getFormattedUpgradeDescription(muncherIndex: number, upgradeIndex: number, level?: number): string {
        const upgrade = this.munchers[muncherIndex]?.getUpgrade(upgradeIndex);
        if (!upgrade) {
            return '';
        }
        const bonus = upgrade.getBonus(level);
        const formattedBonus = bonus >= 1e5 ? notateNumber(bonus) : commaNotation(bonus);
        const multiplier = (1 + bonus / 100).toFixed(2);
        let text = upgrade.data.description
            .replace(/\{/g, formattedBonus)
            .replace(/\}/g, multiplier);

        if (muncherIndex === 0 && upgradeIndex === 1) {
            text = text.replace(/\$/g, this.expPerHour.toFixed(2));
        } else if (muncherIndex === 1 && upgradeIndex === 1) {
            text = text.replace(/\$/g, commaNotation(this.getCostReductionPerRank()));
        }

        return text;
    }

    getFirstLevelPreview(muncherIndex: number, upgradeIndex: number): string {
        // Sizzling Sparkie Skewers and Toasted Lunarite Dumplings show account-wide totals
        // in their live description; show the actual level 1 increase instead.
        if (muncherIndex === 0 && upgradeIndex === 1) {
            return '+1% EXP gain for all Ore Munchers';
        }
        if (muncherIndex === 1 && upgradeIndex === 1) {
            return '+1% feed cost reduction per rank';
        }
        return this.getFormattedUpgradeDescription(muncherIndex, upgradeIndex, 1);
    }

    updateRates(
        arcade: Readonly<ArcadeBonusesOutput>,
        companions: readonly Companion[],
        research: Readonly<ResearchCoreOutput>,
        eventShop: Readonly<EventShop>,
    ): void {
        const companionBonus = getCompanionActiveBonus(companions, 179);
        const arcadeBonus = arcade.bonuses.find(bonus => bonus.index === 76)?.getBonus() ?? 0;
        const researchBonus = research.getBonusForId(210);
        this.eventShopCostReductionOwned = eventShop.isBonusOwned(70);
        const expUpgradeContributors = [0, 2, 4, 6].map(muncherIndex => {
            const muncher = this.munchers[muncherIndex];
            const upgrade = muncher?.getUpgrade(1);
            const bonus = upgrade?.getBonus() ?? 0;
            const upgradeName = upgrade?.data.name ?? `${muncher?.name ?? `Muncher ${muncherIndex + 1}`} EXP Upgrade`;
            return percentContributor(`ore-munchers-exp-upgrade-${muncherIndex}`, upgradeName, bonus, {
                sourceDomain: 'oreMunchers',
                note: upgrade && upgrade.level > 0 ? `Lv. ${commaNotation(upgrade.level)}` : undefined,
            });
        });

        this.expPerHourBreakdown = createStatBreakdown({
            id: 'oreMunchers.expPerHour',
            name: 'EXP per AFK hour',
            format: 'ratePerHour',
            suffix: '/hr',
            pools: [
                {
                    id: 'base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [baseContributor('ore-munchers-base-exp', 'Base EXP rate', 1, { sourceDomain: 'oreMunchers' })],
                },
                {
                    id: 'companion',
                    label: 'Companion',
                    kind: 'addPercent',
                    contributors: [
                        percentContributor('companion-ore-muncher', 'Ore Muncher Companion', companionBonus, {
                            sourceDomain: 'companions',
                            potentialValue: companionBonus === 0 ? 50 : undefined,
                        }),
                    ],
                },
                {
                    id: 'arcade',
                    label: 'Arcade',
                    kind: 'addPercent',
                    contributors: [
                        percentContributor('arcade-ore-muncher-exp', 'Ore Muncher EXP', arcadeBonus, {
                            sourceDomain: 'arcade',
                        }),
                    ],
                },
                {
                    id: 'research',
                    label: 'Research Grid',
                    kind: 'addPercent',
                    contributors: [
                        percentContributor('research-grid-210', 'Research Grid — Oresome Munchers', researchBonus, {
                            sourceDomain: 'research',
                        }),
                    ],
                },
                {
                    id: 'upgrades',
                    label: 'Muncher Upgrades',
                    kind: 'addPercent',
                    contributors: expUpgradeContributors,
                },
            ],
        });
        this.expPerHour = this.expPerHourBreakdown.value;

        const evermereUpgrade = this.munchers[3]?.getUpgrade(1);
        const topaziumUpgrade = this.munchers[5]?.getUpgrade(1);
        const evermereBonus = evermereUpgrade?.getBonus() ?? 0;
        const topaziumBonus = topaziumUpgrade?.getBonus() ?? 0;
        const eventShopDivisor = 1 + 2 * Number(this.eventShopCostReductionOwned);

        this.sharedCostReductionBreakdown = createStatBreakdown({
            id: 'oreMunchers.sharedCostReduction',
            name: 'Shared Feed Cost Reduction',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [baseContributor('ore-munchers-shared-cost-base', 'Base', 1, { maxed: true })],
                },
                {
                    id: 'shared',
                    label: 'Shared Cost Reductions',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(
                            'ore-munchers-cost-upgrade-3',
                            evermereUpgrade?.data.name ?? 'Evermere Cost Upgrade',
                            1 + evermereBonus / 100,
                            {
                                sourceDomain: 'oreMunchers',
                                note: evermereUpgrade && evermereUpgrade.level > 0 ? `Lv. ${commaNotation(evermereUpgrade.level)}` : undefined,
                            },
                        ),
                        multiplierContributor(
                            'ore-munchers-cost-upgrade-5',
                            topaziumUpgrade?.data.name ?? 'Topazium Cost Upgrade',
                            1 + topaziumBonus / 100,
                            {
                                sourceDomain: 'oreMunchers',
                                note: topaziumUpgrade && topaziumUpgrade.level > 0 ? `Lv. ${commaNotation(topaziumUpgrade.level)}` : undefined,
                            },
                        ),
                        multiplierContributor(
                            'ore-munchers-event-shop-70',
                            'Event Shop — Lil Sack',
                            eventShopDivisor,
                            {
                                sourceDomain: 'eventShop',
                                potentialValue: this.eventShopCostReductionOwned ? undefined : 3,
                            },
                        ),
                    ],
                },
            ],
        });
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
    requires: ['arcade.bonuses', 'companions.parsed', 'research.core', 'eventShop.parsed'],
    run: (oreMunchers, deps) => {
        oreMunchers.updateRates(
            deps.get('arcade.bonuses'),
            deps.get('companions.parsed'),
            deps.get('research.core'),
            deps.get('eventShop.parsed'),
        );
        return oreMunchers;
    },
});
