'use client';

import { Box, CheckBox, Grid, Heading, Meter, ResponsiveContext, Select, Text, ThemeType } from 'grommet';
import { normalizeColor } from 'grommet/utils';
import { useContext, useMemo, useState } from 'react';
import styled from 'styled-components';
import { useShallow } from 'zustand/react/shallow';
import { UpgradeTable } from '../../../components/account/shared/UpgradeTable';
import type { FilterOptions } from '../../../components/account/shared/UpgradeTableFilters';
import BreakdownDisplay from '../../../components/base/BreakdownDisplay';
import IconImage from '../../../components/base/IconImage';
import RoundedShadowBox from '../../../components/base/RoundedShadowBox';
import TextAndLabel from '../../../components/base/TextAndLabel';
import TipDisplay from '../../../components/base/TipDisplay';
import type { Storage } from '../../../data/domain/storage';
import type { OreMuncher, OreMunchers as OreMunchersDomain, OreMunchUpgrade } from '../../../data/domain/world-1/oreMunchers';
import { commaNotation, notateNumber } from '../../../data/utility';
import useHydrated from '../../../lib/hooks/useHydrated';
import { useAppDataStore } from '../../../lib/providers/appDataStoreProvider';

const MuncherCardHeader = styled(Box)`
    position: relative;
    z-index: 1;
    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.18);
`;

const MuncherCard = styled(RoundedShadowBox)<{ $selected: boolean }>`
    cursor: pointer;
    border-color: ${({ $selected, theme }: { $selected: boolean; theme: ThemeType }) => (
        $selected ? normalizeColor('brand', theme) : normalizeColor('grey-1', theme)
    )};
    transition: border-color 120ms ease;
`;

const StatusPill = styled(Text).attrs({ size: 'xsmall', weight: 600 })<{ $tone: 'brand' | 'ok' | 'muted' }>`
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
    border-radius: 999px;
    padding: 2px 8px;
    background: ${({ $tone, theme }: { $tone: 'brand' | 'ok' | 'muted'; theme: ThemeType }) => {
        if ($tone === 'brand') return `color-mix(in srgb, ${normalizeColor('brand', theme)} 22%, transparent)`;
        if ($tone === 'ok') return `color-mix(in srgb, ${normalizeColor('status-ok', theme)} 18%, transparent)`;
        return 'rgba(255, 255, 255, 0.08)';
    }};
    color: ${({ $tone, theme }: { $tone: 'brand' | 'ok' | 'muted'; theme: ThemeType }) => {
        if ($tone === 'brand') return normalizeColor('text', theme);
        if ($tone === 'ok') return normalizeColor('status-ok', theme);
        return normalizeColor('accent-2', theme);
    }};
`;

interface UpgradeRow {
    id: number;
    muncher: OreMuncher;
    upgrade: OreMunchUpgrade;
    locked: boolean;
    cost: number;
    totalOwned: number;
    budget: number;
    canAfford: boolean;
    description: string;
    firstLevelDescription: string;
}

const defaultFilters: FilterOptions = {
    hideLocked: false,
    hideMaxed: false,
    searchText: '',
    sortBy: 'default',
};

function MuncherOverview({
    oreMunchers,
    affordableCount,
}: {
    oreMunchers: OreMunchersDomain;
    affordableCount: number;
}) {
    const small = useContext(ResponsiveContext) === 'small';
    const totalRanks = oreMunchers.munchers.reduce((sum, muncher) => sum + muncher.rank, 0);

    return (
        <Grid
            columns={small ? ['minmax(0, 1fr)'] : ['minmax(0, 1fr)', 'minmax(0, 1fr)', 'minmax(0, 1fr)']}
            gap={small ? 'medium' : undefined}
            pad={{ vertical: 'small' }}
            fill
        >
            <Box gap="small" pad={small ? undefined : { right: 'medium' }} style={{ minWidth: 0 }}>
                <Text size="small">EXP Gain</Text>
                <Box style={{ minWidth: 0 }}>
                    <BreakdownDisplay
                        breakdown={oreMunchers.expPerHourBreakdown}
                        trigger={
                            <Text
                                size="xxlarge"
                                weight="normal"
                                style={{ textDecoration: 'underline dotted', textUnderlineOffset: '4px' }}
                            >
                                {oreMunchers.expPerHour.toFixed(2)}/hr
                            </Text>
                        }
                    />
                    <Text size="xsmall" color="accent-2">EXP per AFK hour</Text>
                </Box>
            </Box>

            <Box
                gap="small"
                pad={small ? undefined : { horizontal: 'medium' }}
                border={small ? undefined : { side: 'left', color: 'grey-1' }}
                style={{ minWidth: 0 }}
            >
                <Text size="small">Ranks &amp; Discount</Text>
                <Box direction="row" wrap gap="medium" style={{ alignItems: 'baseline', minWidth: 0 }}>
                    <TextAndLabel label="Total ranks" text={commaNotation(totalRanks)} textSize="large" labelSize="xsmall" />
                    <TextAndLabel
                        label="Feed cost reduction per rank"
                        text={`+${commaNotation(oreMunchers.getCostReductionPerRank())}%`}
                        textSize="large"
                        labelSize="xsmall"
                    />
                    <TextAndLabel
                        label="Event Shop — Lil Sack"
                        text={oreMunchers.eventShopCostReductionOwned ? '3x cheaper' : 'Not owned'}
                        textSize="large"
                        labelSize="xsmall"
                    />
                </Box>
            </Box>

            <Box
                gap="small"
                pad={small ? undefined : { left: 'medium' }}
                border={small ? undefined : { side: 'left', color: 'grey-1' }}
                style={{ minWidth: 0 }}
            >
                <Text size="small">Upgrades</Text>
                <Box style={{ minWidth: 0 }}>
                    <Text size="xxlarge" weight="normal" color={affordableCount > 0 ? 'status-ok' : undefined}>
                        {commaNotation(affordableCount)}
                    </Text>
                    <Text size="xsmall" color="accent-2">Affordable upgrades</Text>
                </Box>
            </Box>
        </Grid>
    );
}

function MuncherProgressCard({
    muncher,
    oreMunchers,
    selected,
    onToggleSelect,
}: {
    muncher: OreMuncher;
    oreMunchers: OreMunchersDomain;
    selected: boolean;
    onToggleSelect: () => void;
}) {
    const expRequired = muncher.getExpRequired();
    const expPercent = expRequired > 0 ? Math.min(100, (muncher.exp / expRequired) * 100) : 0;
    const remainingExp = Math.max(0, expRequired - muncher.exp);
    const hoursToNextRank = oreMunchers.expPerHour > 0 ? remainingExp / oreMunchers.expPerHour : 0;
    const costReduxPercent = oreMunchers.getCostReductionPercent(muncher.index);
    const costSources = oreMunchers.getCostReductionSources(muncher.index);
    const activeUpgrades = muncher.getActiveUpgrades();
    const unlockedCount = activeUpgrades.filter(upgrade => upgrade.isUnlocked(muncher.rank)).length;
    const oreImage = muncher.getPrimaryOreImageData();

    return (
        <MuncherCard
            $selected={selected}
            background="dark-1"
            pad="none"
            gap="none"
            overflow="hidden"
            onClick={onToggleSelect}
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onToggleSelect();
                }
            }}
        >
            <MuncherCardHeader
                direction="row"
                align="center"
                justify="between"
                gap="small"
                background="grey-1"
                pad={{ horizontal: 'medium', vertical: 'small' }}
            >
                <Box direction="row" gap="small" align="center" style={{ minWidth: 0 }}>
                    {oreImage && <Box flex={false}><IconImage data={oreImage} scale={0.75} /></Box>}
                    <Box style={{ minWidth: 0 }}>
                        <Text size="small" weight="bold">{muncher.name}</Text>
                        <Text size="xsmall" color="accent-2" truncate>{muncher.mapName}</Text>
                    </Box>
                </Box>
                <StatusPill $tone={selected ? 'brand' : muncher.rank > 0 ? 'ok' : 'muted'}>
                    Rank {commaNotation(muncher.rank)}
                </StatusPill>
            </MuncherCardHeader>

            <Box pad="medium" gap="small">
                <Box gap="xxsmall">
                    <Box direction="row" justify="between" align="baseline" gap="small">
                        <Text size="xsmall" color="accent-2">
                            {notateNumber(muncher.exp)} / {notateNumber(expRequired)} EXP
                        </Text>
                        <Text size="xsmall" color="accent-2">
                            {hoursToNextRank > 0 ? `${hoursToNextRank.toFixed(1)}h AFK` : 'Ready'}
                        </Text>
                    </Box>
                    <Meter
                        type="bar"
                        size="full"
                        thickness="6px"
                        round
                        background="grey-1"
                        values={[{ value: expPercent, color: 'brand' }]}
                    />
                </Box>
                <Box direction="row" justify="between" gap="small">
                    <TipDisplay
                        heading={`${muncher.name} feed cost reduction`}
                        size="small"
                        maxWidth="medium"
                        body={
                            <Box gap="xxsmall">
                                <Text size="small" style={{ opacity: costSources.rank > 0 ? 1 : 0.6 }}>
                                    Rank {commaNotation(costSources.rank)} (+{commaNotation(costSources.perRankPercent)}%/rank): ÷{costSources.rankDivisor.toFixed(2)}
                                </Text>
                                <Text size="small" style={{ opacity: costSources.evermereBonusPercent > 0 ? 1 : 0.6 }}>
                                    {costSources.evermereUpgradeName}: ÷{(1 + costSources.evermereBonusPercent / 100).toFixed(2)}
                                </Text>
                                <Text size="small" style={{ opacity: costSources.topaziumBonusPercent > 0 ? 1 : 0.6 }}>
                                    {costSources.topaziumUpgradeName}: ÷{(1 + costSources.topaziumBonusPercent / 100).toFixed(2)}
                                </Text>
                                <Text size="small" style={{ opacity: costSources.eventShopLilSackOwned ? 1 : 0.6 }}>
                                    Event Shop — Lil Sack: {costSources.eventShopLilSackOwned ? '÷3.00' : 'Not owned (÷3.00)'}
                                </Text>
                                {costSources.cappedAtMinimum && (
                                    <Text size="small">Capped at -99.9% maximum reduction.</Text>
                                )}
                            </Box>
                        }
                    >
                        <Text
                            size="xsmall"
                            color="accent-2"
                            style={{ textDecoration: 'underline dotted', textUnderlineOffset: '3px', cursor: 'help' }}
                        >
                            Feed cost: <Text size="xsmall" weight="bold">-{costReduxPercent.toFixed(1)}%</Text>
                        </Text>
                    </TipDisplay>
                    <Text size="xsmall" color="accent-2">
                        {unlockedCount}/{activeUpgrades.length} upgrades
                    </Text>
                </Box>
            </Box>
        </MuncherCard>
    );
}

export default function OreMunchersContent() {
    const hydrated = useHydrated();
    const { theData, lastUpdated } = useAppDataStore(useShallow(state => ({
        theData: state.data.getData(),
        lastUpdated: state.lastUpdated,
    })));
    const oreMunchers = theData.get('oreMunchers') as OreMunchersDomain | undefined;
    const storage = theData.get('storage') as Storage | undefined;
    const small = useContext(ResponsiveContext) === 'small';

    const [filters, setFilters] = useState<FilterOptions>(defaultFilters);
    const [selectedMuncher, setSelectedMuncher] = useState<string>('All munchers');
    const [affordableOnly, setAffordableOnly] = useState(false);
    const [maintainGreenstacks, setMaintainGreenstacks] = useState(false);

    const allRows = useMemo<UpgradeRow[]>(() => {
        if (!oreMunchers) return [];
        const rows: UpgradeRow[] = [];
        for (const muncher of oreMunchers.munchers) {
            for (const upgrade of muncher.getActiveUpgrades()) {
                const locked = !upgrade.isUnlocked(muncher.rank);
                const cost = oreMunchers.getUpgradeCost(muncher.index, upgrade.data.upgradeIndex);
                const totalOwned = storage?.getSpendableAmount(upgrade.data.costItem, false) ?? 0;
                const budget = storage?.getSpendableAmount(upgrade.data.costItem, maintainGreenstacks) ?? 0;
                rows.push({
                    id: upgrade.index,
                    muncher,
                    upgrade,
                    locked,
                    cost,
                    totalOwned,
                    budget,
                    canAfford: !locked && cost > 0 && budget >= cost,
                    description: oreMunchers.getFormattedUpgradeDescription(muncher.index, upgrade.data.upgradeIndex),
                    firstLevelDescription: oreMunchers.getFirstLevelPreview(muncher.index, upgrade.data.upgradeIndex),
                });
            }
        }
        return rows;
    }, [oreMunchers, storage, maintainGreenstacks, lastUpdated]);

    if (!hydrated || !oreMunchers) {
        return <>Loading Ore Munchers data...</>;
    }

    const affordableCount = allRows.filter(row => row.canAfford).length;
    const searchText = filters.searchText.trim().toLowerCase();

    const filteredRows = allRows.filter(row => {
        if (selectedMuncher !== 'All munchers' && row.muncher.name !== selectedMuncher) return false;
        if (filters.hideLocked && row.locked) return false;
        if (affordableOnly && !row.canAfford) return false;
        if (searchText !== '') {
            const haystack = `${row.muncher.name} ${row.upgrade.data.name} ${row.description} ${row.upgrade.material?.displayName ?? ''}`.toLowerCase();
            if (!haystack.includes(searchText)) return false;
        }
        return true;
    });

    const displayedRows = [...filteredRows].sort((left, right) => {
        switch (filters.sortBy) {
            case 'cost-asc':
                return left.cost - right.cost;
            case 'level-desc':
                return right.upgrade.level - left.upgrade.level || left.id - right.id;
            case 'affordable':
                return Number(right.canAfford) - Number(left.canAfford) || left.cost - right.cost;
            default:
                return left.id - right.id;
        }
    });

    const muncherOptions = ['All munchers', ...oreMunchers.munchers.map(muncher => muncher.name)];

    const columns = [
        {
            property: 'muncher',
            header: 'Muncher',
            render: (row: UpgradeRow) => {
                const oreImage = row.muncher.getPrimaryOreImageData();
                return (
                    <Box direction="row" gap="xsmall" align="center" style={{ opacity: row.locked ? 0.55 : 1, whiteSpace: 'nowrap' }}>
                        {oreImage && <IconImage data={oreImage} scale={0.55} />}
                        <Text size="xsmall">{row.muncher.name}</Text>
                    </Box>
                );
            },
        },
        {
            property: 'upgrade',
            header: 'Upgrade',
            render: (row: UpgradeRow) => (
                <Box direction="row" gap="small" align="center" style={{ minWidth: '180px', opacity: row.locked ? 0.55 : 1 }}>
                    {row.upgrade.material && <IconImage data={row.upgrade.material.getImageData()} scale={0.65} />}
                    <Box>
                        <Text size="xsmall" weight="bold">{row.upgrade.data.name}</Text>
                        {row.locked && (
                            <Text size="xsmall" color="accent-2">
                                Requires Rank {row.upgrade.data.rankRequired}
                            </Text>
                        )}
                    </Box>
                </Box>
            ),
        },
        {
            property: 'level',
            header: 'Level',
            render: (row: UpgradeRow) => (
                <Text size="xsmall" style={{ opacity: row.locked ? 0.55 : 1 }}>
                    {commaNotation(row.upgrade.level)}
                </Text>
            ),
        },
        {
            property: 'effect',
            header: 'Effect',
            render: (row: UpgradeRow) => (
                <Box gap="xxsmall" style={{ opacity: row.locked ? 0.65 : 1 }}>
                    <Text size="xsmall">{row.description}</Text>
                    {row.upgrade.level === 0 && (
                        <Text size="xsmall" color="accent-2">At Lv. 1: {row.firstLevelDescription}</Text>
                    )}
                </Box>
            ),
        },
        {
            property: 'cost',
            header: 'Next cost',
            render: (row: UpgradeRow) => (
                <Box gap="xxsmall" style={{ whiteSpace: 'nowrap', opacity: row.locked ? 0.55 : 1 }}>
                    <Box direction="row" gap="xsmall" align="center">
                        {row.upgrade.material && <IconImage data={row.upgrade.material.getImageData()} scale={0.5} />}
                        <TipDisplay
                            heading={row.upgrade.material?.displayName ?? row.upgrade.data.costItem}
                            size="small"
                            body={
                                <Box gap="xxsmall">
                                    <Text size="small">Cost: {commaNotation(Math.ceil(row.cost))}</Text>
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
                Ore Munchers
            </Heading>

            <MuncherOverview oreMunchers={oreMunchers} affordableCount={affordableCount} />

            <Grid columns={small ? ['flex'] : { count: 'fit', size: '280px' }} gap="small">
                {oreMunchers.munchers.map(muncher => (
                    <MuncherProgressCard
                        key={muncher.index}
                        muncher={muncher}
                        oreMunchers={oreMunchers}
                        selected={selectedMuncher === muncher.name}
                        onToggleSelect={() => setSelectedMuncher(prev => (prev === muncher.name ? 'All munchers' : muncher.name))}
                    />
                ))}
            </Grid>

            <UpgradeTable<UpgradeRow>
                tableName="Ore Muncher upgrades"
                columns={columns}
                data={displayedRows}
                primaryKey="id"
                filters={filters}
                onFiltersChange={setFilters}
                searchPlaceholder="Search upgrade, ore, or effect..."
                sortOptions={[
                    { label: 'In-game order', value: 'default' },
                    { label: 'Affordable first', value: 'affordable' },
                    { label: 'Lowest cost', value: 'cost-asc' },
                    { label: 'Highest level', value: 'level-desc' },
                ]}
                variant="panel"
                minWidth="900px"
                showLockedAndMaxedFilters={false}
                additionalFilters={
                    <Box direction="row" wrap gap="small" align="center">
                        <Box width="160px">
                            <Select
                                size="small"
                                aria-label="Filter by Ore Muncher"
                                options={muncherOptions}
                                value={selectedMuncher}
                                onChange={({ option }) => setSelectedMuncher(option)}
                            />
                        </Box>
                        <CheckBox
                            checked={filters.hideLocked}
                            label="Hide locked"
                            onChange={event => setFilters({ ...filters, hideLocked: event.target.checked })}
                        />
                        <CheckBox
                            checked={affordableOnly}
                            label="Affordable only"
                            onChange={event => setAffordableOnly(event.target.checked)}
                        />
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
