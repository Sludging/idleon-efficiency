'use client';

import { Box, CheckBox, Grid, Heading, Meter, ResponsiveContext, Text, TextInput, ThemeType } from 'grommet';
import { Checkmark, Star } from 'grommet-icons';
import { normalizeColor } from 'grommet/utils';
import Link from 'next/link';
import { useContext, useMemo, useState } from 'react';
import styled from 'styled-components';
import { useShallow } from 'zustand/react/shallow';
import IconImage from '../../base/IconImage';
import RoundedShadowBox from '../../base/RoundedShadowBox';
import TextAndLabel from '../../base/TextAndLabel';
import type { Deathnote } from '../../../data/domain/world-3/construction/deathnote';
import { commaNotation, nFormatter } from '../../../data/utility';
import { useAppDataStore } from '../../../lib/providers/appDataStoreProvider';

const ALL_WORLDS = 'All Worlds';

const WorldChip = styled.button<{ $active: boolean }>`
    appearance: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid ${({ $active, theme }: { $active: boolean; theme: ThemeType }) => (
        $active ? normalizeColor('brand', theme) : normalizeColor('grey-1', theme)
    )};
    background: ${({ $active, theme }: { $active: boolean; theme: ThemeType }) => (
        $active
            ? `color-mix(in srgb, ${normalizeColor('brand', theme)} 20%, transparent)`
            : normalizeColor('dark-1', theme)
    )};
    color: ${({ $active, theme }: { $active: boolean; theme: ThemeType }) => (
        $active ? normalizeColor('text', theme) : normalizeColor('accent-2', theme)
    )};
    font-size: 13px;
    line-height: 1.2;
    transition: border-color 120ms ease, background-color 120ms ease;

    &:hover {
        border-color: ${({ theme }: { theme: ThemeType }) => normalizeColor('brand', theme)};
        color: ${({ theme }: { theme: ThemeType }) => normalizeColor('text', theme)};
    }
`;

const RiftQuickLink = styled(Link)`
    color: #63b3ed;
    text-decoration: none;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;

    &:hover {
        text-decoration: underline;
    }
`;

const MobGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 10px;
`;

interface DeathnoteMobEntry {
    readonly mobName: string;
    readonly killCount: number;
    readonly rank: number;
    readonly nextRank: number;
    readonly hasNextRank: boolean;
    readonly isCelestialClaimed: boolean;
    readonly isCelestialTarget: boolean;
}

interface DeathnoteWorldSection {
    readonly worldName: string;
    readonly rankSum: number;
    readonly maxedCount: number;
    readonly mobs: readonly DeathnoteMobEntry[];
}

export function DeathnoteDisplay() {
    const { theData, lastUpdated } = useAppDataStore(useShallow(state => ({
        theData: state.data.getData(),
        lastUpdated: state.lastUpdated,
    })));
    const deathnoteData = theData.get('deathnote') as Deathnote | undefined;
    const small = useContext(ResponsiveContext) === 'small';
    const [selectedWorld, setSelectedWorld] = useState<string>(ALL_WORLDS);
    const [searchText, setSearchText] = useState<string>('');
    const [hideMaxed, setHideMaxed] = useState<boolean>(false);

    const worldSections = useMemo<DeathnoteWorldSection[]>(() => {
        if (!deathnoteData) return [];

        const killsByWorld = deathnoteData.getKillsMap();
        const claimedMobNames = deathnoteData.celestialSkulls.getClaimedMobNames();
        const celestialTargetName = deathnoteData.celestialSkulls.targetMobInfo?.name;
        const celestialUnlocked = deathnoteData.celestialSkulls.unlocked;

        // Place regular worlds first in game order, followed by Minibosses if unlocked.
        const entries = [...killsByWorld.entries()].sort(([left], [right]) => {
            if (left === 'Minibosses') return 1;
            if (right === 'Minibosses') return -1;
            return 0;
        });

        return entries.map(([worldName, mobsMap]) => {
            const isMinibosses = worldName === 'Minibosses';
            let rankSum = 0;
            let maxedCount = 0;
            const mobs: DeathnoteMobEntry[] = [];

            mobsMap.forEach((killCount, mobName) => {
                const rank = isMinibosses
                    ? deathnoteData.getDeathnoteMinibossRank(killCount)
                    : deathnoteData.getDeathnoteRank(killCount);
                const nextRank = isMinibosses
                    ? deathnoteData.getNextMinibossRankReq(rank)
                    : deathnoteData.getNextRankReq(rank);
                const hasNextRank = nextRank > 0;

                rankSum += rank;
                if (!hasNextRank) maxedCount += 1;

                mobs.push({
                    mobName,
                    killCount,
                    rank,
                    nextRank,
                    hasNextRank,
                    isCelestialClaimed: !isMinibosses && celestialUnlocked && claimedMobNames.has(mobName),
                    isCelestialTarget: !isMinibosses && celestialUnlocked && mobName === celestialTargetName,
                });
            });

            return { worldName, rankSum, maxedCount, mobs };
        });
    }, [deathnoteData, lastUpdated]);

    if (!deathnoteData) {
        return (
            <Box align="center" pad="medium">
                <Heading level="3">Come back when you unlocked this!</Heading>
            </Box>
        );
    }

    const totalRank = worldSections.reduce((sum, section) => sum + section.rankSum, 0);
    const celestial = deathnoteData.celestialSkulls;
    const effectiveWorld = selectedWorld === ALL_WORLDS || worldSections.some(s => s.worldName === selectedWorld)
        ? selectedWorld
        : ALL_WORLDS;
    const normalizedSearch = searchText.trim().toLowerCase();

    const visibleSections = worldSections
        .filter(section => effectiveWorld === ALL_WORLDS || section.worldName === effectiveWorld)
        .map(section => ({
            ...section,
            filteredMobs: section.mobs.filter(mob => {
                if (hideMaxed && !mob.hasNextRank) return false;
                if (normalizedSearch !== '' && !mob.mobName.toLowerCase().includes(normalizedSearch)) return false;
                return true;
            }),
        }))
        .filter(section => section.filteredMobs.length > 0);

    return (
        <Box gap="medium">
            <Grid
                columns={small
                    ? ['minmax(0, 1fr)']
                    : celestial.unlocked
                        ? ['minmax(0, 1fr)', 'minmax(0, 1fr)', 'minmax(0, 1fr)']
                        : ['minmax(0, 1fr)', 'minmax(0, 1fr)']}
                gap={small ? 'medium' : undefined}
                pad={{ vertical: 'small' }}
                fill
            >
                <Box gap="xxsmall" pad={small ? undefined : { right: 'medium' }} style={{ minWidth: 0 }}>
                    <Text size="xxlarge" weight="normal">{commaNotation(totalRank)}</Text>
                    <Text size="xsmall" color="accent-2">Total Death Note skull points</Text>
                </Box>

                <Box
                    gap="xsmall"
                    pad={small ? undefined : { horizontal: 'medium' }}
                    border={small ? undefined : { side: 'left', color: 'grey-1' }}
                    style={{ minWidth: 0 }}
                >
                    <Box direction="row" wrap gap="medium" style={{ alignItems: 'baseline' }}>
                        <TextAndLabel
                            label="Maxed skulls"
                            text={`${commaNotation(worldSections.reduce((sum, s) => sum + s.maxedCount, 0))} / ${commaNotation(worldSections.reduce((sum, s) => sum + s.mobs.length, 0))}`}
                            textSize="large"
                            labelSize="xsmall"
                        />
                        {deathnoteData.hasRiftBonus && (
                            <TextAndLabel
                                label="Eclipse damage bonus"
                                text={`+${commaNotation(deathnoteData.getEclipseSkullsDamageBonus())}%`}
                                textSize="large"
                                labelSize="xsmall"
                            />
                        )}
                    </Box>
                </Box>

                {celestial.unlocked && (
                    <Box
                        gap="xxsmall"
                        pad={small ? undefined : { left: 'medium' }}
                        border={small ? undefined : { side: 'left', color: 'grey-1' }}
                        style={{ minWidth: 0 }}
                    >
                        <Box direction="row" align="baseline" justify="between" gap="small" wrap>
                            <Text size="large" weight="normal">
                                {commaNotation(celestial.claimedSkulls)} / {commaNotation(celestial.getTotalMobCount())}
                            </Text>
                            <RiftQuickLink href="/world-4/rift?tab=celestial-skulls">
                                Manage in Rift →
                            </RiftQuickLink>
                        </Box>
                        <Text size="xsmall" color="accent-2">
                            Celestial Skulls · <Text size="xsmall" color="status-ok">Claimed</Text> /{' '}
                            <Text size="xsmall" color="#ffe09a">Current target</Text>
                        </Text>
                    </Box>
                )}
            </Grid>

            <Box gap="small">
                <Box direction="row" wrap gap="xsmall" align="center">
                    <WorldChip
                        type="button"
                        $active={effectiveWorld === ALL_WORLDS}
                        onClick={() => setSelectedWorld(ALL_WORLDS)}
                    >
                        <span>All Worlds</span>
                    </WorldChip>
                    {worldSections.map(section => (
                        <WorldChip
                            key={section.worldName}
                            type="button"
                            $active={effectiveWorld === section.worldName}
                            onClick={() => setSelectedWorld(section.worldName)}
                        >
                            <span>{section.worldName}</span>
                            <Text size="xsmall" color="accent-2">{section.rankSum}%</Text>
                        </WorldChip>
                    ))}
                </Box>

                <Box direction="row" wrap gap="medium" align="center">
                    <Box width="240px">
                        <TextInput
                            size="small"
                            placeholder="Search monster..."
                            aria-label="Search monster"
                            value={searchText}
                            onChange={event => setSearchText(event.target.value)}
                        />
                    </Box>
                    <CheckBox
                        checked={hideMaxed}
                        label="Hide maxed skulls"
                        onChange={event => setHideMaxed(event.target.checked)}
                    />
                </Box>
            </Box>

            {visibleSections.length === 0 ? (
                <RoundedShadowBox background="dark-1" pad="medium">
                    <Text size="small" color="accent-2">No monsters match your current filters.</Text>
                </RoundedShadowBox>
            ) : (
                <Box gap="medium">
                    {visibleSections.map(section => (
                        <Box key={section.worldName} gap="small">
                            <Box direction="row" justify="between" align="baseline" gap="small" wrap>
                                <Box direction="row" gap="small" align="baseline">
                                    <Heading level="3" size="small" margin="none" style={{ fontWeight: 'normal' }}>
                                        {section.worldName}
                                    </Heading>
                                    <Text size="small" weight="bold">{commaNotation(section.rankSum)}%</Text>
                                </Box>
                                <Text size="xsmall" color="accent-2">
                                    {section.maxedCount} / {section.mobs.length} maxed
                                </Text>
                            </Box>

                            <MobGrid>
                                {section.filteredMobs.map(mob => {
                                    const pct = mob.hasNextRank && mob.nextRank > 0
                                        ? Math.min(100, (mob.killCount / mob.nextRank) * 100)
                                        : 100;
                                    const nameColor = mob.isCelestialTarget
                                        ? '#ffe09a'
                                        : mob.isCelestialClaimed
                                            ? 'status-ok'
                                            : 'text';

                                    return (
                                        <RoundedShadowBox
                                            key={mob.mobName}
                                            background="dark-1"
                                            pad={{ horizontal: 'medium', vertical: 'small' }}
                                            gap="xsmall"
                                        >
                                            <Box direction="row" align="center" justify="between" gap="small">
                                                <Box direction="row" align="center" gap="xsmall" style={{ minWidth: 0 }}>
                                                    <Box flex={false}>
                                                        <IconImage data={deathnoteData.getRankImageData(mob.rank)} />
                                                    </Box>
                                                    <Text
                                                        size="small"
                                                        weight="bold"
                                                        color={nameColor}
                                                        truncate
                                                        title={mob.isCelestialTarget
                                                            ? `${mob.mobName} (Current Celestial Skull target)`
                                                            : mob.isCelestialClaimed
                                                                ? `${mob.mobName} (Celestial Skull claimed)`
                                                                : mob.mobName}
                                                    >
                                                        {mob.mobName}
                                                    </Text>
                                                    {mob.isCelestialClaimed && (
                                                        <Box flex={false} title="Celestial Skull claimed">
                                                            <Checkmark size="12px" color="status-ok" aria-label="Celestial Skull claimed" />
                                                        </Box>
                                                    )}
                                                    {mob.isCelestialTarget && (
                                                        <Box flex={false} title="Current Celestial Skull target">
                                                            <Star size="12px" color="#ffe09a" aria-label="Current Celestial Skull target" />
                                                        </Box>
                                                    )}
                                                </Box>
                                                <Text size="xsmall" color="accent-2" style={{ whiteSpace: 'nowrap' }}>
                                                    +{mob.rank}%
                                                </Text>
                                            </Box>

                                            <Meter
                                                type="bar"
                                                size="full"
                                                thickness="4px"
                                                round
                                                background="grey-1"
                                                max={100}
                                                values={[{ value: pct, color: mob.hasNextRank ? 'brand' : 'status-ok' }]}
                                                aria-label={`${mob.mobName} death note kill progress`}
                                            />

                                            <Box direction="row" justify="between" align="baseline" gap="xsmall">
                                                <Text size="xsmall" color="accent-2">{nFormatter(mob.killCount)}</Text>
                                                <Text size="xsmall" color={mob.hasNextRank ? 'accent-2' : 'status-ok'}>
                                                    {mob.hasNextRank ? `Next: ${nFormatter(mob.nextRank)}` : 'Max skull'}
                                                </Text>
                                            </Box>
                                        </RoundedShadowBox>
                                    );
                                })}
                            </MobGrid>
                        </Box>
                    ))}
                </Box>
            )}
        </Box>
    );
}
