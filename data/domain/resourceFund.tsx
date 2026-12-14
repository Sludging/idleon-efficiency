import { commaNotation, notateNumber } from '../utility';
import { Domain, type RawData } from './base/domain';
import type { Item } from './items';
import type { ResourceFundEntryModel } from './model/resourceFundEntryModel';
import type { DeepReadonly, StaticRepositories } from './repositories';

const RESOURCE_FUND_TAB_METADATA: Record<number, { name: string; unlocked: boolean }> = {
    0: { name: 'Mining', unlocked: true },
    1: { name: 'Chopping', unlocked: false },
    2: { name: 'Fishing', unlocked: false },
    3: { name: 'Catching', unlocked: false },
    4: { name: 'Class', unlocked: true },
};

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
    maxBonusTotals: number[] = [];
    fundedCount = 0;

    constructor(
        public readonly tabIndex: number,
        public readonly entries: ResourceFundEntry[],
        public readonly bonusDescriptions: readonly string[],
    ) {
        this.maxBonusTotals = Array.from({ length: this.bonusDescriptions.length }, () => 0);
        for (const entry of this.entries) {
            const bonusIndex = entry.data.bonusIndex;
            while (this.maxBonusTotals.length <= bonusIndex) {
                this.maxBonusTotals.push(0);
            }
            this.maxBonusTotals[bonusIndex] += entry.data.bonusValue;
        }
        this.reset();
    }

    get name(): string {
        return RESOURCE_FUND_TAB_METADATA[this.tabIndex]?.name ?? `Tab ${this.tabIndex + 1}`;
    }

    get unlocked(): boolean {
        return RESOURCE_FUND_TAB_METADATA[this.tabIndex]?.unlocked ?? false;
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

    getMaxBonusTotal(bonusIndex: number): number {
        return this.maxBonusTotals[bonusIndex] ?? 0;
    }

    isFillerBonus(bonusIndex: number): boolean {
        const description = this.bonusDescriptions[bonusIndex] ?? '';
        return description === '' || description.includes('Filler');
    }

    hasEntriesForBonus(bonusIndex: number): boolean {
        return this.getMaxBonusTotal(bonusIndex) > 0;
    }

    private formatAmount(value: number): string {
        return value >= 1e5 ? notateNumber(value) : commaNotation(value);
    }

    formatBonusText(bonusIndex: number, value: number = this.getBonusTotal(bonusIndex)): string {
        const template = this.bonusDescriptions[bonusIndex] ?? '';
        if (!template) {
            return '';
        }
        if (template.includes('}')) {
            const multiplier = (1 + value / 100).toFixed(2);
            return template.replace(/\+\}/g, `${multiplier}`).replace(/\}/g, multiplier);
        }
        return template.replace(/\{/g, this.formatAmount(value));
    }

    formatBonusValueOnly(bonusIndex: number, value: number = this.getBonusTotal(bonusIndex)): string {
        const template = this.bonusDescriptions[bonusIndex] ?? '';
        if (!template) {
            return '';
        }
        if (template.includes('}')) {
            return `${(1 + value / 100).toFixed(2)}x`;
        }
        const formatted = this.formatAmount(value);
        return template.includes('{%') ? `+${formatted}%` : `+${formatted}`;
    }

    getBonusLabel(bonusIndex: number): string {
        const template = this.bonusDescriptions[bonusIndex] ?? '';
        const cleaned = template.replace(/^\+?[\{\}]%?x?\s*/i, '').trim();
        if (template.includes('}')) {
            return `${cleaned} Multi`;
        }
        return cleaned;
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

    getUnlockedTabs(): ResourceFundTab[] {
        return this.tabs.filter(tab => tab.unlocked);
    }

    getBonusTotal(tabIndex: number, bonusIndex: number): number {
        return this.tabs[tabIndex]?.getBonusTotal(bonusIndex) ?? 0;
    }
}
