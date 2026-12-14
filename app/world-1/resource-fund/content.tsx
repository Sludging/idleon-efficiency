'use client';

import { Box, CheckBox, Grid, Heading, Meter, ResponsiveContext, Select, Text, ThemeType } from 'grommet';
import { normalizeColor } from 'grommet/utils';
import { useContext, useMemo, useState } from 'react';
import styled from 'styled-components';
import { useShallow } from 'zustand/react/shallow';
import { UpgradeTable } from '../../../components/account/shared/UpgradeTable';
import type { FilterOptions } from '../../../components/account/shared/UpgradeTableFilters';
import ContentTabs from '../../../components/base/ContentTabs';
import IconImage from '../../../components/base/IconImage';
import RoundedShadowBox from '../../../components/base/RoundedShadowBox';
import TipDisplay from '../../../components/base/TipDisplay';
import type { ResourceFund as ResourceFundDomain, ResourceFundEntry, ResourceFundTab } from '../../../data/domain/resourceFund';
import type { Storage } from '../../../data/domain/storage';
import { commaNotation, notateNumber } from '../../../data/utility';
import useHydrated from '../../../lib/hooks/useHydrated';
import { useAppDataStore } from '../../../lib/providers/appDataStoreProvider';

type EntryStatusFilter = 'All statuses' | 'Affordable' | 'Unfunded' | 'Funded';

const StatusPill = styled(Text).attrs({ size: 'xsmall', weight: 600 })<{ $state: 'funded' | 'affordable' | 'unfunded' }>`
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
    border-radius: 999px;
    padding: 2px 8px;
    background: ${({ $state, theme }: { $state: 'funded' | 'affordable' | 'unfunded'; theme: ThemeType }) => {
        if ($state === 'funded') return `color-mix(in srgb, ${normalizeColor('status-ok', theme)} 18%, transparent)`;
        if ($state === 'affordable') return `color-mix(in srgb, ${normalizeColor('brand', theme)} 22%, transparent)`;
        return 'rgba(255, 255, 255, 0.08)';
    }};
    color: ${({ $state, theme }: { $state: 'funded' | 'affordable' | 'unfunded'; theme: ThemeType }) => {
        if ($state === 'funded') return normalizeColor('status-ok', theme);
        if ($state === 'affordable') return normalizeColor('text', theme);
        return normalizeColor('accent-2', theme);
    }};
`;

interface FundRow {
    id: number;
    entry: ResourceFundEntry;
    bonusLabel: string;
    bonusText: string;
    cost: number;
    totalOwned: number;
    budget: number;
    canAfford: boolean;
    state: 'funded' | 'affordable' | 'unfunded';
}

const defaultFilters: FilterOptions = {
    hideLocked: false,
    hideMaxed: false,
    searchText: '',
    sortBy: 'default',
};

function TabBonusesPanel({ tab }: { tab: ResourceFundTab }) {
    const small = useContext(ResponsiveContext) === 'small';
    const activeBonusIndices = tab.bonusDescriptions
        .map((_, bonusIndex) => bonusIndex)
        .filter(bonusIndex => !tab.isFillerBonus(bonusIndex) && tab.hasEntriesForBonus(bonusIndex));

    return (
        <RoundedShadowBox background="dark-1" pad="medium" gap="small">
            <Text size="small" weight="bold">{tab.name} Fund Bonuses</Text>
            <Grid columns={small ? ['flex'] : ['flex', 'flex', 'flex', 'flex']} gap="medium">
                {activeBonusIndices.map(bonusIndex => {
                    const current = tab.getBonusTotal(bonusIndex);
                    const maximum = tab.getMaxBonusTotal(bonusIndex);
                    const pct = maximum > 0 ? Math.min(100, (current / maximum) * 100) : 0;
                    const isMaxed = maximum > 0 && current >= maximum;
                    const pctText = isMaxed ? '100%' : pct >= 99.5 ? '99%' : `${Math.round(pct)}%`;

                    return (
                        <Box key={bonusIndex} gap="xxsmall" style={{ minWidth: 0 }}>
                            <Text size="xsmall" color="accent-2" truncate>
                                {tab.getBonusLabel(bonusIndex)}
                            </Text>
                            <Box direction="row" justify="between" align="baseline" gap="xsmall">
                                <Text size="small" weight="bold" color={isMaxed ? 'status-ok' : current > 0 ? 'text' : 'accent-2'}>
                                    {tab.formatBonusValueOnly(bonusIndex, current)}
                                    <Text size="xsmall" weight="normal" color="accent-2">
                                        {' '}/ {tab.formatBonusValueOnly(bonusIndex, maximum)}
                                    </Text>
                                </Text>
                                <Text size="xsmall" color={isMaxed ? 'status-ok' : 'accent-2'}>
                                    {pctText}
                                </Text>
                            </Box>
                            <Meter
                                type="bar"
                                size="full"
                                thickness="4px"
                                background="grey-1"
                                round
                                max={100}
                                values={[{ value: pct, color: isMaxed ? 'status-ok' : 'brand' }]}
                                aria-label={`${tab.getBonusLabel(bonusIndex)} bonus progress`}
                            />
                        </Box>
                    );
                })}
            </Grid>
        </RoundedShadowBox>
    );
}

export default function ResourceFundContent() {
    const hydrated = useHydrated();
    const { theData, lastUpdated } = useAppDataStore(useShallow(state => ({
        theData: state.data.getData(),
        lastUpdated: state.lastUpdated,
    })));
    const resourceFund = theData.get('resourceFund') as ResourceFundDomain | undefined;
    const storage = theData.get('storage') as Storage | undefined;
    const small = useContext(ResponsiveContext) === 'small';

    const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
    const [filters, setFilters] = useState<FilterOptions>(defaultFilters);
    const [statusFilter, setStatusFilter] = useState<EntryStatusFilter>('All statuses');
    const [bonusFilter, setBonusFilter] = useState<string>('All bonuses');
    const [maintainGreenstacks, setMaintainGreenstacks] = useState<boolean>(false);

    const unlockedTabs = useMemo(() => resourceFund?.getUnlockedTabs() ?? [], [resourceFund, lastUpdated]);
    const activeTab = unlockedTabs.find(tab => tab.tabIndex === activeTabIndex) ?? unlockedTabs[0];

    const summaryStats = useMemo(() => {
        let totalFunded = 0;
        let totalEntries = 0;
        let totalAffordable = 0;
        for (const tab of unlockedTabs) {
            totalFunded += tab.fundedCount;
            totalEntries += tab.entries.length;
            for (const entry of tab.entries) {
                if (entry.funded) continue;
                const budget = storage?.getSpendableAmount(entry.data.item, maintainGreenstacks) ?? 0;
                if (budget >= entry.data.costQuantity) {
                    totalAffordable += 1;
                }
            }
        }
        return { totalFunded, totalEntries, totalAffordable };
    }, [unlockedTabs, storage, maintainGreenstacks, lastUpdated]);

    const tabRows = useMemo<FundRow[]>(() => {
        if (!activeTab) return [];
        return activeTab.entries.map(entry => {
            const totalOwned = storage?.getSpendableAmount(entry.data.item, false) ?? 0;
            const budget = storage?.getSpendableAmount(entry.data.item, maintainGreenstacks) ?? 0;
            const canAfford = !entry.funded && budget >= entry.data.costQuantity;
            const state: FundRow['state'] = entry.funded ? 'funded' : canAfford ? 'affordable' : 'unfunded';
            return {
                id: entry.index,
                entry,
                bonusLabel: activeTab.getBonusLabel(entry.data.bonusIndex),
                bonusText: activeTab.formatBonusText(entry.data.bonusIndex, entry.data.bonusValue),
                cost: entry.data.costQuantity,
                totalOwned,
                budget,
                canAfford,
                state,
            };
        });
    }, [activeTab, storage, maintainGreenstacks, lastUpdated]);

    if (!hydrated || !resourceFund || !activeTab) {
        return <>Loading Resource Fund data...</>;
    }

    const bonusOptions = [
        'All bonuses',
        ...activeTab.bonusDescriptions
            .map((_, index) => index)
            .filter(index => !activeTab.isFillerBonus(index) && activeTab.hasEntriesForBonus(index))
            .map(index => activeTab.getBonusLabel(index)),
    ];
    const effectiveBonusFilter = bonusOptions.includes(bonusFilter) ? bonusFilter : 'All bonuses';

    const searchText = filters.searchText.trim().toLowerCase();
    const filteredRows = tabRows.filter(row => {
        if (statusFilter === 'Affordable' && !row.canAfford) return false;
        if (statusFilter === 'Unfunded' && row.entry.funded) return false;
        if (statusFilter === 'Funded' && !row.entry.funded) return false;
        if (effectiveBonusFilter !== 'All bonuses' && row.bonusLabel !== effectiveBonusFilter) return false;
        if (searchText !== '') {
            const haystack = `${row.entry.data.name} ${row.entry.material?.displayName ?? ''} ${row.bonusText}`.toLowerCase();
            if (!haystack.includes(searchText)) return false;
        }
        return true;
    });

    const displayedRows = [...filteredRows].sort((left, right) => {
        switch (filters.sortBy) {
            case 'cost-asc':
                return left.cost - right.cost || left.id - right.id;
            case 'cost-desc':
                return right.cost - left.cost || left.id - right.id;
            case 'affordable': {
                const rank = (row: FundRow) => (row.state === 'affordable' ? 0 : row.state === 'unfunded' ? 1 : 2);
                return rank(left) - rank(right) || left.cost - right.cost;
            }
            default:
                return left.id - right.id;
        }
    });

    const columns = [
        {
            property: 'investment',
            header: 'Investment',
            render: (row: FundRow) => (
                <Box direction="row" gap="small" align="center" style={{ opacity: row.entry.funded ? 0.72 : 1 }}>
                    {row.entry.material && <IconImage data={row.entry.material.getImageData()} scale={0.65} />}
                    <Box>
                        <Text size="xsmall" weight="bold">{row.entry.data.name}</Text>
                        <Text size="xsmall" color="accent-2">{row.entry.material?.displayName ?? row.entry.data.item}</Text>
                    </Box>
                </Box>
            ),
        },
        {
            property: 'status',
            header: 'Status',
            render: (row: FundRow) => (
                <StatusPill $state={row.state}>
                    {row.state === 'funded' ? 'Funded' : row.state === 'affordable' ? 'Affordable' : 'Unfunded'}
                </StatusPill>
            ),
        },
        {
            property: 'bonus',
            header: 'Bonus',
            render: (row: FundRow) => (
                <Text size="xsmall" style={{ opacity: row.entry.funded ? 0.85 : 1 }}>{row.bonusText}</Text>
            ),
        },
        {
            property: 'cost',
            header: 'Cost',
            render: (row: FundRow) => row.entry.funded ? (
                <Text size="xsmall" color="accent-2">Completed</Text>
            ) : (
                <Box gap="xxsmall" style={{ whiteSpace: 'nowrap' }}>
                    <Box direction="row" gap="xsmall" align="center">
                        {row.entry.material && <IconImage data={row.entry.material.getImageData()} scale={0.5} />}
                        <TipDisplay
                            heading={row.entry.material?.displayName ?? row.entry.data.item}
                            size="small"
                            body={
                                <Box gap="xxsmall">
                                    <Text size="small">Required: {commaNotation(row.cost)}</Text>
                                    <Text size="small">Owned: {commaNotation(Math.floor(row.totalOwned))}</Text>
                                    {row.budget < row.totalOwned && (
                                        <Text size="small">Available (keeping 10M greenstack): {commaNotation(Math.floor(row.budget))}</Text>
                                    )}
                                </Box>
                            }
                        >
                            <Text size="xsmall" color={row.canAfford ? 'green-2' : 'status-critical'}>
                                {notateNumber(row.cost)}
                            </Text>
                        </TipDisplay>
                    </Box>
                    <Text size="xsmall" color="accent-2">
                        {row.budget < row.totalOwned
                            ? `Available: ${notateNumber(row.budget)}`
                            : `Owned: ${notateNumber(row.totalOwned)}`}
                    </Text>
                </Box>
            ),
        },
    ];

    return (
        <Box gap="medium">
            <Heading level="2" size="medium" margin={{ top: 'medium', bottom: 'xsmall' }} style={{ fontWeight: 'normal' }}>
                Resource Fund
            </Heading>

            <Grid
                columns={small ? ['minmax(0, 1fr)'] : ['minmax(0, 1fr)', 'minmax(0, 1fr)']}
                gap={small ? 'medium' : undefined}
                pad={{ vertical: 'small' }}
                fill
            >
                <Box gap="xsmall" pad={small ? undefined : { right: 'medium' }}>
                    <Text size="xxlarge" weight="normal">
                        {commaNotation(summaryStats.totalFunded)} / {commaNotation(summaryStats.totalEntries)}
                    </Text>
                    <Text size="xsmall" color="accent-2">Total entries funded</Text>
                </Box>

                <Box
                    gap="xsmall"
                    pad={small ? undefined : { left: 'medium' }}
                    border={small ? undefined : { side: 'left', color: 'grey-1' }}
                >
                    <Text size="xxlarge" weight="normal" color={summaryStats.totalAffordable > 0 ? 'status-ok' : undefined}>
                        {commaNotation(summaryStats.totalAffordable)}
                    </Text>
                    <Text size="xsmall" color="accent-2">Ready to fund</Text>
                </Box>
            </Grid>

            <ContentTabs<string>
                options={unlockedTabs.map(tab => ({
                    value: String(tab.tabIndex),
                    label: `${tab.name} (${tab.fundedCount}/${tab.entries.length})`,
                }))}
                value={String(activeTab.tabIndex)}
                onChange={nextTab => {
                    setActiveTabIndex(Number(nextTab));
                    setBonusFilter('All bonuses');
                }}
            />

            <TabBonusesPanel tab={activeTab} />

            <UpgradeTable<FundRow>
                tableName={`${activeTab.name} Resource Fund`}
                columns={columns}
                data={displayedRows}
                primaryKey="id"
                filters={filters}
                onFiltersChange={setFilters}
                searchPlaceholder="Search entry, ore, or bonus..."
                sortOptions={[
                    { label: 'In-game order', value: 'default' },
                    { label: 'Affordable first', value: 'affordable' },
                    { label: 'Lowest cost', value: 'cost-asc' },
                    { label: 'Highest cost', value: 'cost-desc' },
                ]}
                variant="panel"
                minWidth="850px"
                showLockedAndMaxedFilters={false}
                pageSize={50}
                additionalFilters={
                    <Box direction="row" wrap gap="small" align="center">
                        <Box width="150px">
                            <Select
                                size="small"
                                aria-label="Filter by status"
                                options={['All statuses', 'Affordable', 'Unfunded', 'Funded']}
                                value={statusFilter}
                                onChange={({ option }) => setStatusFilter(option as EntryStatusFilter)}
                            />
                        </Box>
                        <Box width="210px">
                            <Select
                                size="small"
                                aria-label="Filter by bonus type"
                                options={bonusOptions}
                                value={effectiveBonusFilter}
                                onChange={({ option }) => setBonusFilter(option)}
                            />
                        </Box>
                        <CheckBox
                            checked={maintainGreenstacks}
                            label="Maintain greenstacks"
                            onChange={event => setMaintainGreenstacks(event.target.checked)}
                        />
                    </Box>
                }
            />
        </Box>
    );
}
