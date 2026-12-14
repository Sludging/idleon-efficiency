'use client';

import { Box, CheckBox, Grid, Heading, Meter, ResponsiveContext, Select, Text, ThemeType } from 'grommet';
import { Checkmark } from 'grommet-icons';
import { normalizeColor } from 'grommet/utils';
import { useContext, useMemo, useState } from 'react';
import styled from 'styled-components';
import { UpgradeTable } from '../../account/shared/UpgradeTable';
import type { FilterOptions } from '../../account/shared/UpgradeTableFilters';
import IconImage from '../../base/IconImage';
import RoundedShadowBox from '../../base/RoundedShadowBox';
import TextAndLabel from '../../base/TextAndLabel';
import type { CelestialSkullPrepRow, CelestialSkulls } from '../../../data/domain/world-3/construction/deathnote';
import { commaNotation, nFormatter, notateNumber } from '../../../data/utility';

const StatusPill = styled(Text).attrs({ size: 'xsmall', weight: 600 })<{ $tone: 'ok' | 'gold' | 'brand' | 'muted' }>`
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
    border-radius: 999px;
    padding: 2px 8px;
    background: ${({ $tone, theme }: { $tone: 'ok' | 'gold' | 'brand' | 'muted'; theme: ThemeType }) => {
        if ($tone === 'ok') return `color-mix(in srgb, ${normalizeColor('status-ok', theme)} 18%, transparent)`;
        if ($tone === 'gold') return 'rgba(225, 180, 84, 0.18)';
        if ($tone === 'brand') return `color-mix(in srgb, ${normalizeColor('brand', theme)} 22%, transparent)`;
        return 'rgba(255, 255, 255, 0.08)';
    }};
    color: ${({ $tone, theme }: { $tone: 'ok' | 'gold' | 'brand' | 'muted'; theme: ThemeType }) => {
        if ($tone === 'ok') return normalizeColor('status-ok', theme);
        if ($tone === 'gold') return '#ffe09a';
        if ($tone === 'brand') return normalizeColor('text', theme);
        return normalizeColor('accent-2', theme);
    }};
`;

const TaskCard = styled(Box)<{ $completed: boolean }>`
    border: 1px solid ${({ $completed, theme }: { $completed: boolean; theme: ThemeType }) => (
        $completed
            ? `color-mix(in srgb, ${normalizeColor('status-ok', theme)} 45%, transparent)`
            : normalizeColor('grey-1', theme)
    )};
    border-radius: 8px;
`;

interface PrepTableRow {
    id: number;
    row: CelestialSkullPrepRow;
}

const defaultFilters: FilterOptions = {
    hideLocked: false,
    hideMaxed: false,
    searchText: '',
    sortBy: 'default',
};

function TaskCheck({ done }: { done: boolean }) {
    if (done) {
        return (
            <Box direction="row" gap="xxsmall" align="center">
                <Checkmark size="small" color="status-ok" />
                <Text size="xsmall" color="status-ok">Done</Text>
            </Box>
        );
    }
    return <Text size="xsmall" color="accent-2">Missing</Text>;
}

export function CelestialSkullsPanel({
    celestialSkulls,
    riftLevel,
}: {
    celestialSkulls: CelestialSkulls;
    riftLevel?: number;
}) {
    const small = useContext(ResponsiveContext) === 'small';
    const [filters, setFilters] = useState<FilterOptions>(defaultFilters);
    const [worldFilter, setWorldFilter] = useState<string>('All worlds');
    const [missingPrepOnly, setMissingPrepOnly] = useState<boolean>(false);

    const prepRows = useMemo(() => celestialSkulls.getUpcomingPrepRows(), [celestialSkulls]);

    if (!celestialSkulls.unlocked) {
        return (
            <RoundedShadowBox background="dark-1" pad="medium">
                <Text size="small" color="accent-2">
                    Clear Rift 65 to unlock Celestial Skulls.
                    {riftLevel !== undefined ? ` Currently Rift ${commaNotation(riftLevel)}.` : ''}
                </Text>
            </RoundedShadowBox>
        );
    }

    const totalMobs = celestialSkulls.getTotalMobCount();
    const claimed = celestialSkulls.claimedSkulls;
    const readyToClaim = celestialSkulls.isReadyToClaim();
    const targetMob = celestialSkulls.targetMobInfo;
    const completedTaskCount = celestialSkulls.tasks.filter(task => task.completed).length;

    const bonuses = [
        {
            label: 'Class EXP',
            value: `${celestialSkulls.getBonus(0).toFixed(2)}x`,
            unlocked: true,
            note: '+5% per Celestial Skull',
        },
        {
            label: 'Drop Rate',
            value: `${celestialSkulls.getBonus(1).toFixed(2)}x`,
            unlocked: claimed >= 20,
            note: claimed >= 20 ? '+1% per skull past 19' : 'Unlocks at 20 skulls',
        },
        {
            label: 'Research EXP',
            value: `${celestialSkulls.getBonus(2).toFixed(2)}x`,
            unlocked: claimed >= 40,
            note: claimed >= 40 ? '+3% per skull past 39' : 'Unlocks at 40 skulls',
        },
        {
            label: 'Max Multikill Tier',
            value: `${commaNotation(50 + celestialSkulls.getMaxOverkillTierBonus())}`,
            unlocked: true,
            note: `+${commaNotation(celestialSkulls.getMaxOverkillTierBonus())} above base 50`,
        },
    ];

    const worldOptions = [
        'All worlds',
        ...Array.from(new Set(prepRows.map(row => row.world).filter(Boolean))),
    ];
    const effectiveWorldFilter = worldOptions.includes(worldFilter) ? worldFilter : 'All worlds';
    const searchText = filters.searchText.trim().toLowerCase();

    const filteredPrepRows: PrepTableRow[] = prepRows
        .filter(row => {
            if (effectiveWorldFilter !== 'All worlds' && row.world !== effectiveWorldFilter) return false;
            if (missingPrepOnly && row.missingNonKillTasks.length === 0) return false;
            if (searchText !== '') {
                const haystack = `${row.name} ${row.world} #${row.flatIndex + 1}`.toLowerCase();
                if (!haystack.includes(searchText)) return false;
            }
            return true;
        })
        .map(row => ({ id: row.flatIndex, row }));

    const prepColumns = [
        {
            property: 'monster',
            header: 'Monster',
            render: ({ row }: PrepTableRow) => (
                <Box direction="row" gap="small" align="center">
                    <Text size="xsmall" color="accent-2" style={{ minWidth: '28px' }}>
                        #{row.flatIndex + 1}
                    </Text>
                    {row.imageData && <IconImage data={row.imageData} scale={0.55} />}
                    <Box style={{ minWidth: 0 }}>
                        <Text size="xsmall" weight="bold">{row.name}</Text>
                        <Text size="xsmall" color="accent-2">{row.world}</Text>
                    </Box>
                </Box>
            ),
        },
        {
            property: 'kills',
            header: 'Death Note Kills',
            render: ({ row }: PrepTableRow) => {
                const pct = row.requiredKills > 0 ? Math.min(100, (row.currentKills / row.requiredKills) * 100) : 0;
                return (
                    <Box gap="xxsmall" style={{ minWidth: '150px' }}>
                        <Box direction="row" justify="between" align="center" gap="xsmall">
                            <Text size="xsmall" color={row.killsDone ? 'status-ok' : 'text'}>
                                {nFormatter(row.currentKills)} / {nFormatter(row.requiredKills)}
                            </Text>
                            {row.killsDone && <Checkmark size="small" color="status-ok" />}
                        </Box>
                        <Meter
                            type="bar"
                            size="full"
                            thickness="4px"
                            round
                            background="grey-1"
                            values={[{ value: pct, color: row.killsDone ? 'status-ok' : 'brand' }]}
                        />
                    </Box>
                );
            },
        },
        {
            property: 'knockout',
            header: 'Deathbringer Knockout',
            render: ({ row }: PrepTableRow) => <TaskCheck done={row.knockoutDone} />,
        },
        {
            property: 'medallion',
            header: 'Windwalker Medallion',
            render: ({ row }: PrepTableRow) => <TaskCheck done={row.medallionDone} />,
        },
        {
            property: 'arcane',
            header: 'Arcane Cultist Map Clear',
            render: ({ row }: PrepTableRow) => <TaskCheck done={row.arcaneDone} />,
        },
        {
            property: 'status',
            header: 'Prep Status',
            render: ({ row }: PrepTableRow) => {
                if (row.allPrepDone) {
                    return <StatusPill $tone="ok">Ready for Crystal Skulls</StatusPill>;
                }
                if (row.missingNonKillTasks.length === 0) {
                    return <StatusPill $tone="brand">Waiting on kills</StatusPill>;
                }
                return (
                    <Text size="xsmall" color="accent-2">
                        Needs {row.missingNonKillTasks.join(', ')}
                    </Text>
                );
            },
        },
    ];

    return (
        <Box gap="medium">
            <RoundedShadowBox background="dark-1" pad="medium" gap="medium">
                <Box direction={small ? 'column' : 'row'} justify="between" align={small ? 'start' : 'center'} gap="medium">
                    <Box direction="row" gap="small" align="center" wrap>
                        <Text size="medium" weight="bold">Celestial Skulls</Text>
                        {readyToClaim && <StatusPill $tone="gold">Ready to claim</StatusPill>}
                    </Box>
                    <Box direction="row" wrap gap="medium">
                        <TextAndLabel
                            label="Claimed"
                            text={`${commaNotation(claimed)} / ${commaNotation(totalMobs)}`}
                            textSize="small"
                            labelSize="xsmall"
                        />
                        <TextAndLabel
                            label="Crystal Skull base drop chance"
                            text={`1 in ${notateNumber(celestialSkulls.getCrystalSkullDropDenominator())}`}
                            textSize="small"
                            labelSize="xsmall"
                        />
                    </Box>
                </Box>

                <Grid columns={small ? ['flex', 'flex'] : ['flex', 'flex', 'flex', 'flex']} gap="small">
                    {bonuses.map(bonus => (
                        <Box
                            key={bonus.label}
                            background="grey-1"
                            round="small"
                            pad="small"
                            gap="xxsmall"
                            style={{ opacity: bonus.unlocked ? 1 : 0.58 }}
                        >
                            <Text size="xsmall" color="accent-2">{bonus.label}</Text>
                            <Text size="medium" weight="bold">{bonus.value}</Text>
                            <Text size="xsmall" color="accent-2">{bonus.note}</Text>
                        </Box>
                    ))}
                </Grid>

                {targetMob ? (
                    <Box gap="small">
                        <Box direction={small ? 'column' : 'row'} justify="between" align={small ? 'start' : 'center'} gap="small">
                            <Box direction="row" gap="small" align="center">
                                {targetMob.imageData && <IconImage data={targetMob.imageData} scale={0.75} />}
                                <Box gap="xxsmall">
                                    <Text size="xsmall" color="accent-2">
                                        Current target (#{claimed + 1} · {targetMob.world})
                                    </Text>
                                    <Text size="medium" weight="bold">{targetMob.name}</Text>
                                </Box>
                            </Box>
                            <StatusPill $tone={readyToClaim ? 'gold' : 'brand'}>
                                {completedTaskCount} / {celestialSkulls.tasks.length} tasks complete
                            </StatusPill>
                        </Box>

                        <Grid columns={small ? ['flex'] : ['flex', 'flex', 'flex', 'flex', 'flex']} gap="small">
                            {celestialSkulls.tasks.map(task => {
                                const hasProgress = task.current !== undefined && task.required !== undefined && task.required > 0;
                                const pct = hasProgress ? Math.min(100, (task.current! / task.required!) * 100) : 0;
                                return (
                                    <TaskCard
                                        key={task.id}
                                        $completed={task.completed}
                                        background="dark-3"
                                        pad="small"
                                        gap="xsmall"
                                    >
                                        <Box direction="row" justify="between" align="center" gap="xsmall">
                                            <Text size="xsmall" color="accent-2">{task.label}</Text>
                                            {task.completed && <Checkmark size="small" color="status-ok" />}
                                        </Box>
                                        <Text size="small" weight="bold" color={task.completed ? 'status-ok' : 'text'}>
                                            {task.detail}
                                        </Text>
                                        {hasProgress && (
                                            <Meter
                                                type="bar"
                                                size="full"
                                                thickness="4px"
                                                round
                                                background="grey-1"
                                                values={[{ value: pct, color: task.completed ? 'status-ok' : 'brand' }]}
                                            />
                                        )}
                                    </TaskCard>
                                );
                            })}
                        </Grid>
                    </Box>
                ) : (
                    <Text size="small" color="status-ok">All Celestial Skulls claimed.</Text>
                )}
            </RoundedShadowBox>

            {prepRows.length > 0 && (
                <Box gap="small">
                    <Heading level="3" size="small" margin="none" style={{ fontWeight: 'normal' }}>
                        Upcoming targets
                    </Heading>
                    <UpgradeTable<PrepTableRow>
                        tableName="Upcoming targets"
                        columns={prepColumns}
                        data={filteredPrepRows}
                        primaryKey="id"
                        filters={filters}
                        onFiltersChange={setFilters}
                        searchPlaceholder="Search upcoming monster or world..."
                        sortOptions={[]}
                        variant="panel"
                        minWidth="880px"
                        showLockedAndMaxedFilters={false}
                        pageSize={25}
                        additionalFilters={
                            <Box direction="row" wrap gap="small" align="center">
                                <Box width="180px">
                                    <Select
                                        size="small"
                                        aria-label="Filter by world"
                                        options={worldOptions}
                                        value={effectiveWorldFilter}
                                        onChange={({ option }) => setWorldFilter(option)}
                                    />
                                </Box>
                                <CheckBox
                                    checked={missingPrepOnly}
                                    label="Missing Knockout, Medallion, or Map Clear only"
                                    onChange={event => setMissingPrepOnly(event.target.checked)}
                                />
                            </Box>
                        }
                    />
                </Box>
            )}
        </Box>
    );
}
