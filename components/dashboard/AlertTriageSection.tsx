'use client'

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Box, Button, Select, Text } from 'grommet';
import {
    BarChart,
    EmptyCircle,
    FormDown,
    FormUp,
    Tools,
    UserSettings,
} from 'grommet-icons';
import { BellSlashIcon } from '@phosphor-icons/react/dist/csr/BellSlash';
import styled from 'styled-components';
import {
    AlertType,
    type AlertInstance,
    type AlertSeverity,
    type AlertTier,
    type AlertWorld,
} from '../../data/domain/alerts';
import type { ImageData } from '../../data/domain/imageData';
import IconImage from '../base/IconImage';
import RoundedShadowBox from '../base/RoundedShadowBox';
import TabButton from '../base/TabButton';
import {
    buildCharacterLedger,
    buildLedgerEntries,
    type CharacterLedgerGroup,
    type LedgerEntry,
} from './alertPresenter';

export type DashboardLedgerTab = 'all' | 'wasting' | 'ready' | 'characters';

const WORLD_OPTIONS: readonly ('All worlds' | AlertWorld)[] = [
    'All worlds',
    'Account',
    'W1',
    'W2',
    'W3',
    'W4',
    'W5',
    'W6',
    'W7',
];

const WorldSelect = styled(Select)`
    height: 32px;
    min-height: 32px;
    font-size: 12px;
`;

const GroupBand = styled(Box)`
    padding: 8px 18px;
    background: #181A20;
    border-top: 1px solid #30333A;

    &:first-child {
        border-top: none;
    }
`;

const GroupLabel = styled.span<{ $tone: 'wasting' | 'ready' }>`
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: ${props => (props.$tone === 'wasting' ? '#FF3E82' : '#7BC0FF')};
`;

const LedgerRowShell = styled(Box)<{ $accent?: string }>`
    position: relative;
    border-top: 1px solid rgba(48, 51, 58, 0.72);
    border-left: 3px solid ${props => props.$accent ?? 'transparent'};
    transition: background-color 120ms ease;

    &:first-child {
        border-top: none;
    }

    &:hover {
        background: #232730;
    }

    &:hover .ledger-mute-btn,
    &:focus-within .ledger-mute-btn {
        opacity: 0.9;
    }
`;

const RowLink = styled(Link)`
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1 1 0%;
    min-width: 0;
    text-decoration: none;
    color: inherit;
    padding: 11px 8px 11px 15px;

    &:hover .ledger-headline {
        color: #ffffff;
    }
`;

const RowStaticButton = styled.button`
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1 1 0%;
    min-width: 0;
    background: transparent;
    border: none;
    padding: 11px 8px 11px 15px;
    text-align: left;
    color: inherit;
    font: inherit;
    cursor: pointer;

    &:hover .ledger-headline {
        color: #ffffff;
    }
`;

const RowStaticDiv = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1 1 0%;
    min-width: 0;
    padding: 11px 8px 11px 15px;
`;

const MetricText = styled.span<{ $tone: 'critical' | 'warning' | 'ready' }>`
    font-size: 13px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    flex-shrink: 0;
    color: ${props => {
        if (props.$tone === 'critical') return '#FF5C96';
        if (props.$tone === 'warning') return '#F2C15A';
        return '#D8DCE6';
    }};
`;

const SubtleIconButton = styled(Button)`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: 4px;
    color: #8A93A2;
    transition: opacity 120ms ease, color 120ms ease, background-color 120ms ease;

    &:hover {
        color: #efefef;
        background: rgba(255, 255, 255, 0.06);
    }
`;

const QuietMuteButton = styled(SubtleIconButton)`
    opacity: 0.42;
`;

const ActionSlot = styled.div`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    flex-shrink: 0;
`;

const SubList = styled(Box)`
    background: #181A20;
    border-top: 1px solid rgba(48, 51, 58, 0.55);
    padding: 4px 12px 8px 54px;
`;

const SubRow = styled(Box)`
    min-height: 32px;
    border-top: 1px solid rgba(48, 51, 58, 0.35);

    &:first-child {
        border-top: none;
    }

    &:hover .sub-mute-btn,
    &:focus-within .sub-mute-btn {
        opacity: 0.9;
    }
`;

const SubLink = styled(Link)`
    color: #D8DCE6;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;

    &:hover {
        color: #7BC0FF;
    }
`;

const HideRuleLink = styled.button`
    background: transparent;
    border: none;
    padding: 4px 0 2px;
    color: #8A93A2;
    font-size: 11px;
    font-family: inherit;
    cursor: pointer;

    &:hover {
        color: #efefef;
        text-decoration: underline;
    }
`;

const CharacterRowShell = styled(Box)`
    border-top: 1px solid rgba(48, 51, 58, 0.72);
    padding: 12px 18px;

    &:first-child {
        border-top: none;
    }
`;

const CharacterIssueRow = styled(Box)`
    min-height: 28px;

    &:hover .char-mute-btn,
    &:focus-within .char-mute-btn {
        opacity: 0.9;
    }
`;

const InlineIssueLink = styled(Link)`
    color: #D8DCE6;
    text-decoration: none;
    font-size: 13px;

    &:hover {
        color: #7BC0FF;
    }
`;

function fitIconScale(icon: ImageData, maxSize: number): number {
    const largest = Math.max(icon.width || maxSize, icon.height || maxSize);
    return Math.min(1, maxSize / largest);
}

function EntryIcon({
    icon,
    fallbackType,
    size = 26,
}: {
    icon?: ImageData;
    fallbackType?: AlertType;
    size?: number;
}) {
    if (icon) {
        return (
            <Box width={`${size}px`} height={`${size}px`} align="center" justify="center" flex={false}>
                <IconImage data={icon} scale={fitIconScale(icon, size)} />
            </Box>
        );
    }

    let fallback = null;
    switch (fallbackType) {
        case AlertType.Anvil:
            fallback = <Tools size="small" color="accent-2" />;
            break;
        case AlertType.CardSet:
            fallback = <UserSettings size="small" color="accent-2" />;
            break;
        case AlertType.EmptyObolSlot:
            fallback = <EmptyCircle size="small" color="accent-2" />;
            break;
        case AlertType.Worship:
            fallback = <BarChart size="small" color="accent-2" />;
            break;
        default:
            break;
    }

    return (
        <Box width={`${size}px`} height={`${size}px`} align="center" justify="center" flex={false}>
            {fallback}
        </Box>
    );
}

function getRowAccent(tier: AlertTier, severity: AlertSeverity): string | undefined {
    if (tier !== 'wasting') return undefined;
    if (severity === 'critical') return '#FF3E82';
    if (severity === 'warning') return '#E0A43B';
    return '#4A5160';
}

function getMetricTone(tier: AlertTier, severity: AlertSeverity): 'critical' | 'warning' | 'ready' {
    if (tier === 'wasting' && severity === 'critical') return 'critical';
    if (tier === 'wasting' && severity === 'warning') return 'warning';
    return 'ready';
}

function LedgerRow({
    entry,
    expanded,
    onToggleExpand,
    onMuteKey,
    onMuteRule,
}: {
    entry: LedgerEntry;
    expanded: boolean;
    onToggleExpand: (key: string) => void;
    onMuteKey: (dedupeKey: string) => void;
    onMuteRule: (ruleId: string) => void;
}) {
    const hasDetails = entry.items.length > 0 || Boolean(entry.muteRuleId);
    const accent = getRowAccent(entry.tier, entry.severity);
    const metricTone = getMetricTone(entry.tier, entry.severity);

    const content = (
        <>
            <EntryIcon icon={entry.icon} fallbackType={entry.fallbackIconType} size={26} />
            <Box flex style={{ minWidth: 0 }}>
                <Text
                    className="ledger-headline"
                    size="small"
                    weight={500}
                    style={{ lineHeight: '20px', color: '#ECEEF2' }}
                    truncate
                >
                    {entry.headline}
                </Text>
                {entry.detail && (
                    <Text
                        size="xsmall"
                        color="accent-2"
                        style={{ lineHeight: '17px', opacity: 0.86 }}
                        truncate
                    >
                        {entry.detail}
                    </Text>
                )}
            </Box>
            {entry.metric && <MetricText $tone={metricTone}>{entry.metric}</MetricText>}
        </>
    );

    return (
        <LedgerRowShell $accent={accent}>
            <Box direction="row" align="center" pad={{ right: 'small' }} gap="xxsmall">
                {entry.targetRoute ? (
                    <RowLink href={entry.targetRoute}>{content}</RowLink>
                ) : hasDetails ? (
                    <RowStaticButton type="button" onClick={() => onToggleExpand(entry.key)}>
                        {content}
                    </RowStaticButton>
                ) : (
                    <RowStaticDiv>{content}</RowStaticDiv>
                )}

                <Box direction="row" align="center" gap="xxsmall" flex={false}>
                    <ActionSlot>
                        {hasDetails && (
                            <SubtleIconButton
                                plain
                                title={expanded ? 'Collapse details' : 'Show details'}
                                aria-label={expanded ? `Collapse ${entry.headline}` : `Expand ${entry.headline}`}
                                onClick={() => onToggleExpand(entry.key)}
                                icon={expanded ? <FormUp size="small" /> : <FormDown size="small" />}
                            />
                        )}
                    </ActionSlot>

                    <ActionSlot>
                        {entry.muteKey && (
                            <QuietMuteButton
                                className="ledger-mute-btn"
                                plain
                                title={`Mute ${entry.headline}`}
                                aria-label={`Hide ${entry.headline}`}
                                onClick={() => onMuteKey(entry.muteKey!)}
                                icon={<BellSlashIcon size={14} />}
                            />
                        )}
                    </ActionSlot>
                </Box>
            </Box>

            {hasDetails && expanded && (
                <SubList>
                    {entry.items.map(sub => {
                        const rowTarget = sub.targetRoute;
                        const labelNode = (
                            <Box direction="row" align="center" gap="xsmall" style={{ minWidth: 0 }}>
                                {sub.icon && (
                                    <Box width="18px" height="18px" align="center" justify="center" flex={false}>
                                        <IconImage data={sub.icon} scale={fitIconScale(sub.icon, 18)} />
                                    </Box>
                                )}
                                <Text size="xsmall" style={{ color: '#D8DCE6' }} truncate>
                                    {sub.label}
                                </Text>
                            </Box>
                        );

                        const subMuteLabel = sub.detail
                            ? `Hide ${sub.detail} for ${sub.label}`
                            : `Hide ${entry.headline} for ${sub.label}`;

                        return (
                            <SubRow
                                key={sub.key}
                                direction="row"
                                align="center"
                                justify="between"
                                gap="small"
                                pad={{ vertical: 'xxsmall' }}
                            >
                                <Box flex style={{ minWidth: 0 }}>
                                    {rowTarget ? (
                                        <SubLink href={rowTarget}>{labelNode}</SubLink>
                                    ) : (
                                        labelNode
                                    )}
                                </Box>
                                <Box direction="row" align="center" gap="xsmall" flex={false}>
                                    {sub.detail && (
                                        <Text
                                            size="xsmall"
                                            color="accent-2"
                                            style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                                        >
                                            {sub.detail}
                                        </Text>
                                    )}
                                    {sub.muteKey && (
                                        <QuietMuteButton
                                            className="sub-mute-btn"
                                            plain
                                            title={subMuteLabel}
                                            aria-label={subMuteLabel}
                                            onClick={() => onMuteKey(sub.muteKey!)}
                                            icon={<BellSlashIcon size={13} />}
                                        />
                                    )}
                                </Box>
                            </SubRow>
                        );
                    })}

                    {entry.muteRuleId && (
                        <Box
                            direction="row"
                            justify={entry.items.length === 0 && entry.muteKey ? 'between' : 'end'}
                            align="center"
                            gap="small"
                            pad={{ top: 'xxsmall' }}
                        >
                            {entry.items.length === 0 && entry.muteKey && (
                                <HideRuleLink
                                    type="button"
                                    onClick={() => onMuteKey(entry.muteKey!)}
                                >
                                    Hide this item only
                                </HideRuleLink>
                            )}
                            <HideRuleLink
                                type="button"
                                onClick={() => onMuteRule(entry.muteRuleId!)}
                            >
                                Hide all “{entry.muteRuleLabel ?? entry.headline}” alerts
                            </HideRuleLink>
                        </Box>
                    )}
                </SubList>
            )}
        </LedgerRowShell>
    );
}

function CharacterLedgerView({
    groups,
    includedCharacters,
    worldFilter,
    onMuteKey,
}: {
    groups: readonly CharacterLedgerGroup[];
    includedCharacters: number;
    worldFilter: 'All worlds' | AlertWorld;
    onMuteKey: (dedupeKey: string) => void;
}) {
    if (groups.length === 0) {
        return (
            <Box pad="large" align="center">
                <Text size="small" color="accent-2">
                    {worldFilter === 'All worlds'
                        ? 'No character alerts right now.'
                        : `No character alerts in ${worldFilter}.`}
                </Text>
            </Box>
        );
    }

    const clearCount = Math.max(0, includedCharacters - groups.length);
    const scopeSuffix = worldFilter === 'All worlds' ? '' : ` in ${worldFilter}`;

    return (
        <Box>
            {groups.map(group => (
                <CharacterRowShell key={group.playerId} gap="xsmall">
                    <Box direction="row" align="center" justify="between" gap="small">
                        <Box direction="row" align="center" gap="small" style={{ minWidth: 0 }}>
                            {group.player && (
                                <Box width="24px" height="24px" align="center" justify="center" flex={false}>
                                    <IconImage
                                        data={group.player.getClassImageData()}
                                        scale={fitIconScale(group.player.getClassImageData(), 24)}
                                    />
                                </Box>
                            )}
                            <Link href="/players" style={{ textDecoration: 'none', color: '#ECEEF2' }}>
                                <Text size="small" weight={500}>
                                    {group.playerName}
                                </Text>
                            </Link>
                        </Box>
                        <Text
                            size="xsmall"
                            color={group.wastingCount > 0 ? 'accent-1' : 'accent-2'}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                            {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                        </Text>
                    </Box>

                    <Box pad={{ left: '36px' }} gap="xxsmall">
                        {group.items.map(item => (
                            <CharacterIssueRow
                                key={item.key}
                                direction="row"
                                align="center"
                                justify="between"
                                gap="small"
                            >
                                <Box direction="row" align="center" gap="xsmall" flex style={{ minWidth: 0 }}>
                                    <EntryIcon icon={item.icon} fallbackType={item.fallbackIconType} size={18} />
                                    {item.targetRoute ? (
                                        <InlineIssueLink href={item.targetRoute}>
                                            {item.label}
                                            {item.detail ? ` — ${item.detail}` : ''}
                                        </InlineIssueLink>
                                    ) : (
                                        <Text size="small" style={{ color: '#D8DCE6' }}>
                                            {item.label}
                                            {item.detail ? ` — ${item.detail}` : ''}
                                        </Text>
                                    )}
                                </Box>
                                <QuietMuteButton
                                    className="char-mute-btn"
                                    plain
                                    title={`Mute ${item.label} for ${group.playerName}`}
                                    aria-label={`Hide ${item.label} for ${group.playerName}`}
                                    onClick={() => onMuteKey(item.dedupeKey)}
                                    icon={<BellSlashIcon size={13} />}
                                />
                            </CharacterIssueRow>
                        ))}
                    </Box>
                </CharacterRowShell>
            ))}

            {clearCount > 0 && (
                <Box
                    pad={{ horizontal: '18px', vertical: 'small' }}
                    border={{ side: 'top', color: 'grey-1' }}
                >
                    <Text size="xsmall" color="accent-2">
                        {clearCount} other {clearCount === 1 ? 'character has' : 'characters have'} no active alerts{scopeSuffix}.
                    </Text>
                </Box>
            )}
        </Box>
    );
}

interface AlertTriageSectionProps {
    wastingAlerts: readonly AlertInstance[];
    readyAlerts: readonly AlertInstance[];
    includedCharacters: number;
    activeTab: DashboardLedgerTab;
    onTabChange: (tab: DashboardLedgerTab) => void;
    worldFilter: 'All worlds' | AlertWorld;
    onWorldFilterChange: (world: 'All worlds' | AlertWorld) => void;
    onMuteKey: (dedupeKey: string) => void;
    onMuteRule: (ruleId: string) => void;
}

export default function AlertTriageSection({
    wastingAlerts,
    readyAlerts,
    includedCharacters,
    activeTab,
    onTabChange,
    worldFilter,
    onWorldFilterChange,
    onMuteKey,
    onMuteRule,
}: AlertTriageSectionProps) {
    const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

    const toggleExpand = (key: string) => {
        setExpandedKeys(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const allWastingEntries = useMemo(() => buildLedgerEntries(wastingAlerts), [wastingAlerts]);
    const allReadyEntries = useMemo(() => buildLedgerEntries(readyAlerts), [readyAlerts]);

    const filteredWasting = useMemo(
        () => (worldFilter === 'All worlds' ? allWastingEntries : allWastingEntries.filter(e => e.world === worldFilter)),
        [allWastingEntries, worldFilter],
    );
    const filteredReady = useMemo(
        () => (worldFilter === 'All worlds' ? allReadyEntries : allReadyEntries.filter(e => e.world === worldFilter)),
        [allReadyEntries, worldFilter],
    );

    const allAlerts = useMemo(
        () => [...wastingAlerts, ...readyAlerts],
        [wastingAlerts, readyAlerts],
    );
    const characterGroups = useMemo(() => {
        const scoped = worldFilter === 'All worlds'
            ? allAlerts
            : allAlerts.filter(alert => alert.world === worldFilter);
        return buildCharacterLedger(scoped);
    }, [allAlerts, worldFilter]);

    const showWasting = activeTab === 'all' || activeTab === 'wasting';
    const showReady = activeTab === 'all' || activeTab === 'ready';
    const visibleCount = (showWasting ? filteredWasting.length : 0) + (showReady ? filteredReady.length : 0);

    return (
        <Box gap="small">
            <Box direction="row" align="center" justify="between" wrap gap="small">
                <Box direction="row" align="center" gap="xsmall" wrap>
                    <TabButton
                        text="Action Queue"
                        isActive={activeTab === 'all'}
                        clickHandler={() => onTabChange('all')}
                    />
                    <TabButton
                        text="Wasting"
                        isActive={activeTab === 'wasting'}
                        clickHandler={() => onTabChange('wasting')}
                    />
                    <TabButton
                        text="Ready"
                        isActive={activeTab === 'ready'}
                        clickHandler={() => onTabChange('ready')}
                    />
                    <TabButton
                        text="By Character"
                        isActive={activeTab === 'characters'}
                        clickHandler={() => onTabChange('characters')}
                    />
                </Box>

                <Box width="128px" flex={false}>
                    <WorldSelect
                        aria-label="Filter alerts by world"
                        options={[...WORLD_OPTIONS]}
                        value={worldFilter}
                        onChange={({ option }) => onWorldFilterChange(option)}
                        size="small"
                    />
                </Box>
            </Box>

            <RoundedShadowBox background="dark-1" overflow="hidden">
                {activeTab === 'characters' ? (
                    <CharacterLedgerView
                        groups={characterGroups}
                        includedCharacters={includedCharacters}
                        worldFilter={worldFilter}
                        onMuteKey={onMuteKey}
                    />
                ) : visibleCount === 0 ? (
                    <Box pad="large" align="center">
                        <Text size="small" color="accent-2">
                            {worldFilter === 'All worlds'
                                ? activeTab === 'wasting'
                                    ? 'Nothing is currently capped, draining, or blocked.'
                                    : activeTab === 'ready'
                                        ? 'No pending claims or unspent points.'
                                        : 'Everything is caught up.'
                                : `No alerts in ${worldFilter}.`}
                        </Text>
                    </Box>
                ) : (
                    <Box>
                        {showWasting && filteredWasting.length > 0 && (
                            <Box>
                                {activeTab === 'all' && (
                                    <GroupBand direction="row" align="center" justify="between">
                                        <GroupLabel $tone="wasting">Wasting &amp; Blocking</GroupLabel>
                                        {worldFilter !== 'All worlds' && (
                                            <Text size="xsmall" color="accent-2" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                {filteredWasting.length}
                                            </Text>
                                        )}
                                    </GroupBand>
                                )}
                                <Box>
                                    {filteredWasting.map(entry => (
                                        <LedgerRow
                                            key={entry.key}
                                            entry={entry}
                                            expanded={Boolean(expandedKeys[entry.key])}
                                            onToggleExpand={toggleExpand}
                                            onMuteKey={onMuteKey}
                                            onMuteRule={onMuteRule}
                                        />
                                    ))}
                                </Box>
                            </Box>
                        )}

                        {showReady && filteredReady.length > 0 && (
                            <Box>
                                {activeTab === 'all' && (
                                    <GroupBand direction="row" align="center" justify="between">
                                        <GroupLabel $tone="ready">Ready to Claim &amp; Spend</GroupLabel>
                                        {worldFilter !== 'All worlds' && (
                                            <Text size="xsmall" color="accent-2" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                                {filteredReady.length}
                                            </Text>
                                        )}
                                    </GroupBand>
                                )}
                                <Box>
                                    {filteredReady.map(entry => (
                                        <LedgerRow
                                            key={entry.key}
                                            entry={entry}
                                            expanded={Boolean(expandedKeys[entry.key])}
                                            onToggleExpand={toggleExpand}
                                            onMuteKey={onMuteKey}
                                            onMuteRule={onMuteRule}
                                        />
                                    ))}
                                </Box>
                            </Box>
                        )}
                    </Box>
                )}
            </RoundedShadowBox>
        </Box>
    );
}
