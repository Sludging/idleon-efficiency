'use client'

import Link from 'next/link';
import { Box, Text } from 'grommet';
import { Checkmark, FormNextLink } from 'grommet-icons';
import styled from 'styled-components';
import {
    formatResetCountdown,
    type ResetLedgerItem,
    type ResetStatus,
} from '../../data/domain/alerts';
import IconImage from '../base/IconImage';
import ShadowBox from '../base/ShadowBox';

const LedgerHeader = styled(Box)`
    position: relative;
    z-index: 1;
    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.18);
`;

const ResetRow = styled(Box)`
    border-top: 1px solid #30333A;

    &:first-child {
        border-top: none;
    }
`;

const StatusPill = styled.span<{ $status: ResetStatus }>`
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    background: ${props => {
        switch (props.$status) {
            case 'capped':
                return 'rgba(255, 62, 130, 0.18)';
            case 'pending':
                return 'rgba(255, 193, 66, 0.16)';
            case 'stale':
                return '#22252B';
            default:
                return 'rgba(72, 187, 120, 0.14)';
        }
    }};
    color: ${props => {
        switch (props.$status) {
            case 'capped':
                return '#FF3E82';
            case 'pending':
                return '#ffc142';
            case 'stale':
                return '#BEC2CC';
            default:
                return '#68D391';
        }
    }};
    border: 1px solid ${props => {
        switch (props.$status) {
            case 'capped':
                return 'rgba(255, 62, 130, 0.4)';
            case 'pending':
                return 'rgba(255, 193, 66, 0.35)';
            case 'stale':
                return '#30333A';
            default:
                return 'rgba(72, 187, 120, 0.35)';
        }
    }};
`;

const CountdownText = styled(Text)`
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
`;

const ResetLink = styled(Link)`
    color: #efefef;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;

    &:hover {
        color: #0376E3;
    }
`;

const WorldTag = styled.span`
    display: inline-flex;
    align-items: center;
    padding: 1px 5px;
    border-radius: 3px;
    font-size: 10px;
    font-weight: 500;
    color: #BEC2CC;
    background: #22252B;
    border: 1px solid #30333A;
`;

function ResetItemRow({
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
                countdownDisplay = 'Reset elapsed';
                isElapsed = true;
            } else {
                countdownDisplay = formatResetCountdown(secondsRemaining);
            }
        }
    }

    return (
        <ResetRow
            direction="row"
            align="center"
            justify="between"
            gap="small"
            pad={{ horizontal: 'medium', vertical: 'xsmall' }}
        >
            <Box direction="row" align="center" gap="small" flex="grow" style={{ minWidth: 0 }}>
                <Box width="28px" height="28px" align="center" justify="center" flex={false}>
                    {item.icon && <IconImage data={item.icon} />}
                </Box>
                <Box style={{ minWidth: 0 }}>
                    <Box direction="row" align="center" gap="xsmall">
                        {item.targetRoute ? (
                            <ResetLink href={item.targetRoute} prefetch={false}>
                                <Text size="small" weight={500} truncate>
                                    {item.name}
                                </Text>
                                <FormNextLink size="14px" color="accent-2" />
                            </ResetLink>
                        ) : (
                            <Text size="small" weight={500} truncate>
                                {item.name}
                            </Text>
                        )}
                        <WorldTag>{item.world}</WorldTag>
                    </Box>
                    {item.detail && (
                        <Text size="xsmall" color="accent-2" truncate>
                            {item.detail}
                        </Text>
                    )}
                </Box>
            </Box>

            <Box align="end" gap="2px" flex={false}>
                <StatusPill $status={item.status}>
                    {item.status === 'done' && <Checkmark size="11px" color="#68D391" />}
                    {item.statusLabel}
                </StatusPill>
                {countdownDisplay && (
                    <CountdownText size="xsmall" color={isElapsed ? 'accent-3' : 'accent-2'}>
                        {isElapsed ? countdownDisplay : `Resets in ${countdownDisplay}`}
                    </CountdownText>
                )}
            </Box>
        </ResetRow>
    );
}

export interface ResetLedgerSectionProps {
    items: readonly ResetLedgerItem[];
    liveNowSeconds: number | undefined;
}

export default function ResetLedgerSection({
    items,
    liveNowSeconds,
}: ResetLedgerSectionProps) {
    const weeklyItems = items.filter(item => item.cadence === 'weekly');
    const dailyItems = items.filter(item => item.cadence === 'daily');
    const pendingCount = items.filter(item => item.status === 'pending' || item.status === 'capped').length;

    return (
        <ShadowBox
            background="dark-1"
            border={{ color: 'grey-1' }}
            overflow="hidden"
        >
            <LedgerHeader
                background="grey-1"
                pad={{ horizontal: 'medium', vertical: 'small' }}
                direction="row"
                align="center"
                justify="between"
                gap="small"
            >
                <Box direction="row" align="center" gap="small">
                    <Text size="small" weight="bold">
                        Daily &amp; Weekly Resets
                    </Text>
                    <Text size="xsmall" color={pendingCount > 0 ? 'gold-1' : 'accent-2'} weight="bold">
                        {pendingCount} pending
                    </Text>
                </Box>
                <Text size="xsmall" color="accent-2">
                    From save state
                </Text>
            </LedgerHeader>

            {items.length === 0 ? (
                <Box pad={{ horizontal: 'medium', vertical: 'small' }}>
                    <Text size="small" color="accent-2">
                        No tracked daily or weekly resets unlocked yet.
                    </Text>
                </Box>
            ) : (
                <Box>
                    {weeklyItems.length > 0 && (
                        <Box>
                            <Box
                                background="dark-3"
                                pad={{ horizontal: 'medium', vertical: 'xxsmall' }}
                                border={{ side: 'bottom', color: 'grey-1' }}
                            >
                                <Text size="xsmall" weight="bold" color="accent-2">
                                    Weekly
                                </Text>
                            </Box>
                            {weeklyItems.map(item => (
                                <ResetItemRow
                                    key={item.id}
                                    item={item}
                                    liveNowSeconds={liveNowSeconds}
                                />
                            ))}
                        </Box>
                    )}

                    {dailyItems.length > 0 && (
                        <Box>
                            <Box
                                background="dark-3"
                                pad={{ horizontal: 'medium', vertical: 'xxsmall' }}
                                border={{ side: 'horizontal', color: 'grey-1' }}
                            >
                                <Text size="xsmall" weight="bold" color="accent-2">
                                    Daily
                                </Text>
                            </Box>
                            {dailyItems.map(item => (
                                <ResetItemRow
                                    key={item.id}
                                    item={item}
                                    liveNowSeconds={liveNowSeconds}
                                />
                            ))}
                        </Box>
                    )}
                </Box>
            )}
        </ShadowBox>
    );
}
