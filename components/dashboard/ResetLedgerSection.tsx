'use client'

import Link from 'next/link';
import { Box, Text } from 'grommet';
import { Checkmark } from 'grommet-icons';
import styled from 'styled-components';
import {
    formatResetCountdown,
    type ResetLedgerItem,
    type ResetStatus,
} from '../../data/domain/alerts';
import type { ImageData } from '../../data/domain/imageData';
import IconImage from '../base/IconImage';
import RoundedShadowBox from '../base/RoundedShadowBox';

const CadenceBand = styled(Box)`
    padding: 7px 16px 5px;
    background: #181A20;
    border-top: 1px solid #30333A;
`;

const CadenceLabel = styled.span`
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #8A93A2;
`;

const ResetRowLink = styled(Link)<{ $dimmed: boolean }>`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 16px;
    text-decoration: none;
    color: inherit;
    border-top: 1px solid rgba(48, 51, 58, 0.65);
    opacity: ${props => (props.$dimmed ? 0.5 : 1)};
    transition: background-color 120ms ease, opacity 120ms ease;

    &:first-child {
        border-top: none;
    }

    &:hover {
        background: #232730;
        opacity: 1;
    }
`;

const StatusText = styled.span<{ $status: ResetStatus }>`
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: ${props => {
        switch (props.$status) {
            case 'capped':
                return '#FF5C96';
            case 'pending':
                return '#F2C15A';
            case 'done':
                return '#68D391';
            case 'stale':
            default:
                return '#8A93A2';
        }
    }};
`;

const CountdownText = styled(Text)`
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
`;

const ResetRowStatic = styled.div<{ $dimmed: boolean }>`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 16px;
    border-top: 1px solid rgba(48, 51, 58, 0.65);
    opacity: ${props => (props.$dimmed ? 0.5 : 1)};

    &:first-child {
        border-top: none;
    }
`;

function fitIconScale(icon: ImageData, maxSize: number): number {
    const largest = Math.max(icon.width || maxSize, icon.height || maxSize);
    return Math.min(1, maxSize / largest);
}

function ResetRow({
    item,
    liveNowSeconds,
}: {
    item: ResetLedgerItem;
    liveNowSeconds: number | undefined;
}) {
    let countdownDisplay: string | null = null;
    let isElapsed = false;

    if (item.resetAtSeconds !== null) {
        if (liveNowSeconds === undefined) {
            countdownDisplay = '--';
        } else {
            const secondsRemaining = item.resetAtSeconds - liveNowSeconds;
            if (secondsRemaining <= 0) {
                isElapsed = true;
            } else {
                countdownDisplay = formatResetCountdown(secondsRemaining);
            }
        }
    }

    const effectiveStatus: ResetStatus =
        item.status === 'stale' || (isElapsed && !item.isGlobalSchedule)
            ? 'stale'
            : item.status;

    const statusLabel = effectiveStatus === 'stale' ? 'Reset passed' : item.statusLabel;
    const dimmed = effectiveStatus === 'done' || effectiveStatus === 'stale';

    const inner = (
        <>
            <Box direction="row" align="center" gap="small" flex style={{ minWidth: 0 }}>
                <Box width="22px" height="22px" align="center" justify="center" flex={false}>
                    {item.icon && <IconImage data={item.icon} scale={fitIconScale(item.icon, 22)} />}
                </Box>
                <Box style={{ minWidth: 0 }}>
                    <Text size="small" weight={500} style={{ color: '#ECEEF2', lineHeight: '19px' }} truncate>
                        {item.name}
                    </Text>
                    {item.detail && effectiveStatus !== 'stale' && (
                        <Text size="xsmall" color="accent-2" style={{ lineHeight: '15px', opacity: 0.8 }} truncate>
                            {item.detail}
                        </Text>
                    )}
                </Box>
            </Box>

            <Box align="end" flex={false} gap="none">
                <StatusText $status={effectiveStatus}>
                    {effectiveStatus === 'done' && <Checkmark size="11px" color="#68D391" />}
                    {statusLabel}
                </StatusText>
                {countdownDisplay && effectiveStatus !== 'stale' && (
                    <CountdownText size="xsmall" color="accent-2" style={{ fontSize: '11px', opacity: 0.78 }}>
                        {countdownDisplay}
                    </CountdownText>
                )}
            </Box>
        </>
    );

    if (item.targetRoute) {
        return (
            <ResetRowLink href={item.targetRoute} $dimmed={dimmed}>
                {inner}
            </ResetRowLink>
        );
    }

    return <ResetRowStatic $dimmed={dimmed}>{inner}</ResetRowStatic>;
}

interface ResetLedgerSectionProps {
    items: readonly ResetLedgerItem[];
    liveNowSeconds: number | undefined;
}

export default function ResetLedgerSection({
    items,
    liveNowSeconds,
}: ResetLedgerSectionProps) {
    const weeklyItems = items.filter(item => item.cadence === 'weekly');
    const dailyItems = items.filter(item => item.cadence === 'daily');

    const activePendingCount = items.filter(item => {
        const elapsed =
            item.resetAtSeconds !== null
            && liveNowSeconds !== undefined
            && item.resetAtSeconds <= liveNowSeconds;
        const stale = item.status === 'stale' || (elapsed && !item.isGlobalSchedule);
        return !stale && item.status !== 'done';
    }).length;

    const staleCount = items.filter(item => {
        const elapsed =
            item.resetAtSeconds !== null
            && liveNowSeconds !== undefined
            && item.resetAtSeconds <= liveNowSeconds;
        return item.status === 'stale' || (elapsed && !item.isGlobalSchedule);
    }).length;

    return (
        <RoundedShadowBox background="dark-1" overflow="hidden">
            <Box
                pad={{ horizontal: '16px', vertical: '12px' }}
                direction="row"
                align="center"
                justify="between"
            >
                <Text size="small" weight={600} style={{ color: '#ECEEF2' }}>
                    Resets
                </Text>
                <Text
                    size="xsmall"
                    color={activePendingCount > 0 || staleCount > 0 ? 'accent-2' : 'status-ok'}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                    {items.length === 0
                        ? 'None unlocked'
                        : activePendingCount > 0
                            ? `${activePendingCount} pending`
                            : staleCount > 0
                                ? 'Save outdated'
                                : 'All done'}
                </Text>
            </Box>

            {staleCount > 0 && (
                <Box
                    background="#181A20"
                    pad={{ horizontal: '16px', vertical: 'xsmall' }}
                    border={{ side: 'top', color: 'grey-1' }}
                >
                    <Text size="xsmall" color="accent-2" style={{ fontSize: '11px', opacity: 0.85 }}>
                        A reset happened since this save. Log into IdleOn and refresh to update counts.
                    </Text>
                </Box>
            )}

            {items.length === 0 ? (
                <Box pad="medium" align="center" border={{ side: 'top', color: 'grey-1' }}>
                    <Text size="xsmall" color="accent-2">
                        Weekly and daily resets appear as you unlock World 2–7 systems.
                    </Text>
                </Box>
            ) : (
                <Box>
                    {weeklyItems.length > 0 && (
                        <Box>
                            <CadenceBand>
                                <CadenceLabel>Weekly</CadenceLabel>
                            </CadenceBand>
                            <Box>
                                {weeklyItems.map(item => (
                                    <ResetRow
                                        key={item.id}
                                        item={item}
                                        liveNowSeconds={liveNowSeconds}
                                    />
                                ))}
                            </Box>
                        </Box>
                    )}

                    {dailyItems.length > 0 && (
                        <Box>
                            <CadenceBand>
                                <CadenceLabel>Daily</CadenceLabel>
                            </CadenceBand>
                            <Box>
                                {dailyItems.map(item => (
                                    <ResetRow
                                        key={item.id}
                                        item={item}
                                        liveNowSeconds={liveNowSeconds}
                                    />
                                ))}
                            </Box>
                        </Box>
                    )}
                </Box>
            )}
        </RoundedShadowBox>
    );
}
