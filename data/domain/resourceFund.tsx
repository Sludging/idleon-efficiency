import { Domain, type RawData } from './base/domain';
import type { Item } from './items';
import type { ResourceFundEntryModel } from './model/resourceFundEntryModel';
import type { DeepReadonly, StaticRepositories } from './repositories';

export class ResourceFundEntry {
    funded = false;

    constructor(
        public readonly index: number,
        public readonly data: DeepReadonly<ResourceFundEntryModel>,
        public readonly material?: Item,
    ) {}

    getBonus(): number {
        return this.funded ? this.data.bonusValue : 0;
    }
}

export class ResourceFundTab {
    bonusTotals: number[] = [];
    fundedCount = 0;

    constructor(
        public readonly tabIndex: number,
        public readonly entries: ResourceFundEntry[],
        public readonly bonusDescriptions: readonly string[],
    ) {
        this.reset();
    }

    reset(): void {
        this.fundedCount = 0;
        this.bonusTotals = Array.from({ length: this.bonusDescriptions.length }, () => 0);
        for (const entry of this.entries) {
            entry.funded = false;
        }
    }

    parse(fundedFlags: readonly unknown[]): void {
        this.reset();
        for (const entry of this.entries) {
            entry.funded = Number(fundedFlags[entry.index] ?? 0) === 1;
            if (!entry.funded) {
                continue;
            }
            this.fundedCount += 1;
            const bonusIndex = entry.data.bonusIndex;
            while (this.bonusTotals.length <= bonusIndex) {
                this.bonusTotals.push(0);
            }
            this.bonusTotals[bonusIndex] += entry.data.bonusValue;
        }
    }

    getBonusTotal(bonusIndex: number): number {
        return this.bonusTotals[bonusIndex] ?? 0;
    }
}

export class ResourceFund extends Domain {
    tabs: ResourceFundTab[] = [];
    costTiers: readonly number[] = [];

    getRawKeys(): RawData[] {
        return [
            { key: 'ResFund', perPlayer: false, default: [] },
        ];
    }

    init(allItems: Item[], _charCount: number, repositories?: StaticRepositories): ResourceFund {
        const itemsByInternalName = new Map(allItems.map(item => [item.internalName, item]));
        const rawTabs = repositories?.get('ResourceFund') ?? [];
        const info = repositories?.get('ResourceFundInfo')?.[0]?.data;

        this.costTiers = info?.costTiers ?? [];
        const descriptionsByTab = new Map<number, readonly string[]>(
            (info?.tabs ?? []).map(tabInfo => [tabInfo.tabIndex, tabInfo.bonusDescriptions]),
        );

        this.tabs = rawTabs.map(tabBase => {
            const entries = tabBase.data.entries.map(entry =>
                new ResourceFundEntry(entry.index, entry, itemsByInternalName.get(entry.item)),
            );
            const descriptions = descriptionsByTab.get(tabBase.data.tabIndex) ?? [];
            return new ResourceFundTab(tabBase.data.tabIndex, entries, descriptions);
        });

        return this;
    }

    parse(data: Map<string, unknown>): void {
        const resourceFund = data.get(this.getDataKey()) as ResourceFund;
        const savedTabs = (data.get('ResFund') ?? []) as unknown[][];

        for (const tab of resourceFund.tabs) {
            const row = Array.isArray(savedTabs[tab.tabIndex]) ? savedTabs[tab.tabIndex] : [];
            tab.parse(row);
        }
    }

    getBonusTotal(tabIndex: number, bonusIndex: number): number {
        return this.tabs[tabIndex]?.getBonusTotal(bonusIndex) ?? 0;
    }
}
