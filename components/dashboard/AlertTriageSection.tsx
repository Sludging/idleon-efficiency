'use client'

import Link from 'next/link';
import { Box, Button, Text } from 'grommet';
import { Close, EmptyCircle, FormNextLink, Tools, UserSettings, BarChart } from 'grommet-icons';
import styled from 'styled-components';
import {
    AlertType,
    type AlertInstance,
    type AlertSeverity,
    type AlertTier,
} from '../../data/domain/alerts';
import type { Player } from '../../data/domain/player';
import IconImage from '../base/IconImage';
import ShadowBox from '../base/ShadowBox';
import TipDisplay from '../base/TipDisplay';

const TierHeader = styled(Box)`
    position: relative;
    z-index: 1;
    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.18);
`;

const AlertRow = styled(Box)`
    border-top: 1px solid #30333A;

    &:first-child {
        border-top: none;
    }
`;

const RouteLink = styled(Link)`
    color: #BEC2CC;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: 12px;
    padding: 3px 8px;
    border-radius: 4px;
    border: 1px solid #30333A;
    background: #1B1D24;
    white-space: nowrap;

    &:hover {
        color: #efefef;
        border-color: #0376E3;
    }
`;

const BreakdownChip = styled(Box)`
    background: #1B1C22;
    border: 1px solid #30333A;
    border-radius: 4px;
    padding: 2px 8px;
`;

const CountBadge = styled.span<{ $tone: 'wasting' | 'ready' }>`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 1px 7px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    background: ${props => (props.$tone === 'wasting' ? 'rgba(255, 62, 130, 0.18)' : 'rgba(3, 118, 227, 0.2)')};
    color: ${props => (props.$tone === 'wasting' ? '#FF3E82' : '#7BC0FF')};
    border: 1px solid ${props => (props.$tone === 'wasting' ? 'rgba(255, 62, 130, 0.4)' : 'rgba(3, 118, 227, 0.45)')};
`;

const WorldTag = styled.span`
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 11px;
    font-weight: 500;
    color: #BEC2CC;
    background: #22252B;
    border: 1px solid #30333A;
`;

const SeverityDot = styled.span<{ $severity: AlertSeverity }>`
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
    background: ${props => {
        switch (props.$severity) {
            case 'critical':
                return '#FF3E82';
            case 'warning':
                return '#ffc142';
            default:
                return '#6B747F';
        }
    }};
`;

const ChipLink = styled(Link)`
    color: #efefef;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 3px;

    &:hover {
        color: #7BC0FF;
    }
`;

const MuteButton = styled(Button)`
    padding: 3px;
    border-radius: 4px;
    color: #6B747F;

    &:hover {
        color: #efefef;
        background: #22252B;
    }
`;

function FallbackAlertIcon({ alert }: { alert: AlertInstance }) {
    const isPlayer = alert.scope === 'player';
    switch (alert.type) {
        case AlertType.Anvil:
            return isPlayer ? <Tools size="small" color="accent-2" /> : null;
        case AlertType.CardSet:
            return isPlayer ? <UserSettings size="small" color="accent-2" /> : null;
        case AlertType.EmptyObolSlot:
            return isPlayer ? <EmptyCircle size="small" color="accent-2" /> : null;
        case AlertType.Worship:
            return isPlayer ? <BarChart size="small" color="accent-2" /> : null;
        default:
            return null;
    }
}

function GlobalAlertItemRow({
    alert,
    tier,
    onMuteKey,
}: {
    alert: AlertInstance;
    tier: AlertTier;
    onMuteKey?: (dedupeKey: string) => void;
}) {
    const iconScale = alert.icon
        ? Math.min(1, 32 / Math.max(alert.icon.width, alert.icon.height, 1))
        : 1;

    return (
        <AlertRow
            direction="row"
            align="start"
            justify="between"
            gap="small"
            pad={{ horizontal: 'medium', vertical: 'small' }}
        >
            <Box direction="row" align="start" gap="small" style={{ minWidth: 0, flex: '1 1 0%' }}>
                <Box
                    width="34px"
                    height="34px"
                    align="center"
                    justify="center"
                    flex={false}
                    margin={{ top: '2px' }}
                >
                    {alert.icon ? (
                        <IconImage data={alert.icon} scale={iconScale} />
                    ) : (
                        <FallbackAlertIcon alert={alert} />
                    )}
                </Box>
                <Box gap="xxsmall" style={{ minWidth: 0, flex: '1 1 0%' }}>
                    <Box direction="row" align="center" gap="xsmall" wrap>
                        <SeverityDot $severity={alert.severity} />
                        <Text size="small" weight="bold">
                            {alert.title}
                        </Text>
                        {typeof alert.count === 'number' && alert.count > 0 && (
                            <CountBadge $tone={tier}>{alert.count}</CountBadge>
                        )}
                        {alert.world && <WorldTag>{alert.world}</WorldTag>}
                    </Box>
                    {alert.text && (
                        <Text size="xsmall" color="accent-2">
                            {alert.text}
                        </Text>
                    )}
                    {alert.breakdown && alert.breakdown.length > 0 && (
                        <Box direction="row" gap="xsmall" wrap margin={{ top: 'xxsmall' }}>
                            {alert.breakdown.map((entry, index) => {
                                const chipScale = entry.icon
                                    ? Math.min(1, 18 / Math.max(entry.icon.width, entry.icon.height, 1))
                                    : 1;
                                return (
                                    <BreakdownChip
                                        key={`${alert.id}:b:${index}`}
                                        direction="row"
                                        align="center"
                                        gap="xxsmall"
                                    >
                                        {entry.icon && (
                                            <IconImage data={entry.icon} scale={chipScale} />
                                        )}
                                        <Text size="xsmall" weight={500}>
                                            {entry.label}
                                        </Text>
                                        {entry.detail && (
                                            <Text size="xsmall" color="accent-2">
                                                {entry.detail}
                                            </Text>
                                        )}
                                    </BreakdownChip>
                                );
                            })}
                        </Box>
                    )}
                </Box>
            </Box>

            <Box direction="row" align="center" gap="xsmall" flex={false}>
                {alert.targetRoute && (
                    <RouteLink href={alert.targetRoute} prefetch={false}>
                        Open
                        <FormNextLink size="small" color="accent-2" />
                    </RouteLink>
                )}
                {onMuteKey && (
                    <TipDisplay heading="Mute this alert" body="Re-enable anytime from Configure." size="small">
                        <MuteButton
                            plain
                            icon={<Close size="12px" />}
                            a11yTitle={`Mute ${alert.title}`}
                            onClick={() => onMuteKey(alert.dedupeKey)}
                        />
                    </TipDisplay>
                )}
            </Box>
        </AlertRow>
    );
}

interface CharacterGroup {
    readonly player: Player;
    readonly alerts: AlertInstance[];
}

function groupPlayerAlerts(alerts: readonly AlertInstance[]): CharacterGroup[] {
    const byPlayer = new Map<number, CharacterGroup>();
    for (const alert of alerts) {
        if (alert.scope !== 'player' || alert.playerId === undefined || !alert.player) continue;
        const existing = byPlayer.get(alert.playerId);
        if (existing) {
            existing.alerts.push(alert);
        } else {
            byPlayer.set(alert.playerId, { player: alert.player, alerts: [alert] });
        }
    }
    return Array.from(byPlayer.values()).sort((left, right) => left.player.playerID - right.player.playerID);
}

function CharacterAlertsGroup({
    groups,
    tier,
    onMuteKey,
}: {
    groups: readonly CharacterGroup[];
    tier: AlertTier;
    onMuteKey?: (dedupeKey: string) => void;
}) {
    if (groups.length === 0) return null;

    return (
        <AlertRow pad={{ horizontal: 'medium', vertical: 'small' }} gap="xsmall">
            <Box direction="row" align="center" justify="between">
                <Text size="xsmall" weight="bold" color="accent-2">
                    {tier === 'wasting' ? 'Character issues' : 'Character actions ready'} ({groups.length})
                </Text>
                <RouteLink href="/players" prefetch={false}>
                    Players
                    <FormNextLink size="small" color="accent-2" />
                </RouteLink>
            </Box>
            <Box gap="xsmall">
                {groups.map(({ player, alerts }) => (
                    <Box
                        key={`char_group_${tier}_${player.playerID}`}
                        background="dark-3"
                        border={{ color: 'grey-1' }}
                        round="4px"
                        pad={{ horizontal: 'small', vertical: 'xsmall' }}
                        direction="row"
                        align="center"
                        gap="small"
                        wrap
                    >
                        <Box direction="row" align="center" gap="xsmall" width={{ min: '132px' }} flex={false}>
                            <IconImage data={player.getClassImageData()} scale={0.65} />
                            <Text size="small" weight="bold" truncate>
                                {player.playerName}
                            </Text>
                        </Box>
                        <Box direction="row" align="center" gap="xsmall" wrap flex="grow">
                            {alerts.map(alert => {
                                const iconScale = alert.icon
                                    ? Math.min(1, 20 / Math.max(alert.icon.width, alert.icon.height, 1))
                                    : 1;
                                const chipLabel = alert.text
                                    ? `${alert.title}: ${alert.text}`
                                    : alert.title;
                                return (
                                    <BreakdownChip
                                        key={alert.id}
                                        direction="row"
                                        align="center"
                                        gap="xxsmall"
                                    >
                                        <SeverityDot $severity={alert.severity} />
                                        {alert.icon ? (
                                            <IconImage data={alert.icon} scale={iconScale} />
                                        ) : (
                                            <FallbackAlertIcon alert={alert} />
                                        )}
                                        {alert.targetRoute && alert.targetRoute !== '/players' ? (
                                            <ChipLink href={alert.targetRoute} prefetch={false}>
                                                <Text size="xsmall">{chipLabel}</Text>
                                                <FormNextLink size="12px" color="accent-2" />
                                            </ChipLink>
                                        ) : (
                                            <Text size="xsmall">{chipLabel}</Text>
                                        )}
                                        {onMuteKey && (
                                            <MuteButton
                                                plain
                                                icon={<Close size="10px" />}
                                                a11yTitle={`Mute ${alert.title} for ${player.playerName}`}
                                                onClick={() => onMuteKey(alert.dedupeKey)}
                                            />
                                        )}
                                    </BreakdownChip>
                                );
                            })}
                        </Box>
                    </Box>
                ))}
            </Box>
        </AlertRow>
    );
}

export interface AlertTriageSectionProps {
    tier: AlertTier;
    title: string;
    subtitle: string;
    emptyText: string;
    alerts: readonly AlertInstance[];
    onMuteKey?: (dedupeKey: string) => void;
}

export default function AlertTriageSection({
    tier,
    title,
    subtitle,
    emptyText,
    alerts,
    onMuteKey,
}: AlertTriageSectionProps) {
    const globalAlerts = alerts.filter(alert => alert.scope === 'global');
    const playerGroups = groupPlayerAlerts(alerts);
    const totalCount = alerts.length;

    return (
        <ShadowBox
            background="dark-1"
            border={{ color: 'grey-1' }}
            overflow="hidden"
        >
            <TierHeader
                background="grey-1"
                pad={{ horizontal: 'medium', vertical: 'small' }}
                direction="row"
                align="center"
                justify="between"
                gap="small"
            >
                <Box direction="row" align="center" gap="small">
                    <Text size="small" weight="bold">
                        {title}
                    </Text>
                    <CountBadge $tone={tier}>{totalCount}</CountBadge>
                </Box>
                <Text size="xsmall" color="accent-2">
                    {subtitle}
                </Text>
            </TierHeader>

            {totalCount === 0 ? (
                <Box pad={{ horizontal: 'medium', vertical: 'small' }}>
                    <Text size="small" color="accent-2">
                        {emptyText}
                    </Text>
                </Box>
            ) : (
                <Box>
                    {globalAlerts.map(alert => (
                        <GlobalAlertItemRow
                            key={alert.id}
                            alert={alert}
                            tier={tier}
                            onMuteKey={onMuteKey}
                        />
                    ))}
                    <CharacterAlertsGroup
                        groups={playerGroups}
                        tier={tier}
                        onMuteKey={onMuteKey}
                    />
                </Box>
            )}
        </ShadowBox>
    );
}
