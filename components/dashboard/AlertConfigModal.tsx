'use client'

import { useMemo, useState } from 'react';
import { Box, Button, CheckBox, Layer, Text, TextInput } from 'grommet';
import { Close } from 'grommet-icons';
import styled from 'styled-components';
import {
    DEFAULT_ALERT_RULES,
    deriveAccountProgression,
    describeMutedAlertKey,
    type AlertPreferences,
    type AlertRule,
    type AlertRuleContext,
    type AlertWorld,
} from '../../data/domain/alerts';
import type { Player } from '../../data/domain/player';
import ContentTabs from '../base/ContentTabs';
import IconImage from '../base/IconImage';
import SmallButton from '../base/SmallButton';

const ScrollableBody = styled(Box)`
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: #6B747F #1B1D24;

    &::-webkit-scrollbar {
        width: 8px;
    }

    &::-webkit-scrollbar-track {
        background: #1B1D24;
    }

    &::-webkit-scrollbar-thumb {
        background: #6B747F;
        border-radius: 4px;
    }
`;

const FilterPill = styled(Button)<{ $active: boolean }>`
    padding: 3px 9px;
    border-radius: 4px;
    font-size: 12px;
    line-height: 1.4;
    background: ${props => (props.$active ? '#0376E3' : '#1B1D24')};
    color: ${props => (props.$active ? '#efefef' : '#BEC2CC')};
    border: 1px solid ${props => (props.$active ? '#0376E3' : '#30333A')};

    &:hover {
        color: #efefef;
        border-color: #0376E3;
    }
`;

const RuleRow = styled(Box)`
    border-bottom: 1px solid #30333A;

    &:last-child {
        border-bottom: none;
    }
`;

const TagBadge = styled.span<{ $tone?: 'wasting' | 'ready' | 'muted' }>`
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 11px;
    background: ${props => {
        if (props.$tone === 'wasting') return 'rgba(255, 62, 130, 0.16)';
        if (props.$tone === 'ready') return 'rgba(3, 118, 227, 0.18)';
        return '#22252B';
    }};
    color: ${props => {
        if (props.$tone === 'wasting') return '#FF3E82';
        if (props.$tone === 'ready') return '#7BC0FF';
        return '#BEC2CC';
    }};
    border: 1px solid #30333A;
`;

const WORLD_FILTERS: readonly ('All' | AlertWorld)[] = [
    'All', 'Account', 'W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7',
];

type ConfigTab = 'rules' | 'characters' | 'muted';

export interface AlertConfigModalProps {
    accountData: Map<string, any>;
    players: readonly Player[];
    preferences: AlertPreferences;
    canPersist: boolean;
    onToggleRuleMuted: (ruleId: string, muted: boolean) => void;
    onSetThreshold: (ruleId: string, value: number | undefined) => void;
    onTogglePlayerExcluded: (playerId: number, excluded: boolean) => void;
    onUnmuteKey: (dedupeKey: string) => void;
    onToggleHideInfoTier: (hide: boolean) => void;
    onResetDefaults: () => void;
    onClose: () => void;
}

export default function AlertConfigModal({
    accountData,
    players,
    preferences,
    canPersist,
    onToggleRuleMuted,
    onSetThreshold,
    onTogglePlayerExcluded,
    onUnmuteKey,
    onToggleHideInfoTier,
    onResetDefaults,
    onClose,
}: AlertConfigModalProps) {
    const [tab, setTab] = useState<ConfigTab>('rules');
    const [worldFilter, setWorldFilter] = useState<'All' | AlertWorld>('All');
    const [search, setSearch] = useState('');
    const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, string>>({});

    const mutedRuleSet = useMemo(() => new Set(preferences.mutedRuleIds), [preferences.mutedRuleIds]);
    const excludedPlayerSet = useMemo(() => new Set(preferences.excludedPlayerIds), [preferences.excludedPlayerIds]);

    const relevanceMap = useMemo(() => {
        const progression = deriveAccountProgression(accountData);
        const ctx: AlertRuleContext = {
            accountData,
            progression,
            preferences,
            getThreshold: (ruleId, fallback) => preferences.thresholds[ruleId] ?? fallback,
            isPlayerExcluded: (playerId) => excludedPlayerSet.has(playerId),
        };
        const map = new Map<string, boolean>();
        for (const rule of DEFAULT_ALERT_RULES) {
            map.set(rule.id, rule.isRelevant ? rule.isRelevant(ctx) : true);
        }
        return map;
    }, [accountData, preferences, excludedPlayerSet]);

    const filteredRules = useMemo(() => {
        const query = search.trim().toLowerCase();
        return DEFAULT_ALERT_RULES.filter((rule: AlertRule) => {
            if (worldFilter !== 'All' && rule.world !== worldFilter) return false;
            if (query) {
                const haystack = `${rule.name} ${rule.description ?? ''} ${rule.world}`.toLowerCase();
                if (!haystack.includes(query)) return false;
            }
            return true;
        });
    }, [worldFilter, search]);

    const describeMutedKey = (dedupeKey: string): { primary: string; secondary?: string } => (
        describeMutedAlertKey(dedupeKey, accountData, players)
    );

    const customizationCount =
        preferences.mutedRuleIds.length
        + preferences.mutedAlertKeys.length
        + preferences.excludedPlayerIds.length
        + Object.keys(preferences.thresholds).length
        + (preferences.hideInfoTier ? 1 : 0);

    const handleThresholdDraftChange = (ruleId: string, raw: string) => {
        setThresholdDrafts(prev => ({ ...prev, [ruleId]: raw }));
    };

    const commitThresholdDraft = (rule: AlertRule) => {
        if (!rule.threshold) return;
        const raw = thresholdDrafts[rule.id];
        if (raw === undefined) return;

        setThresholdDrafts(prev => {
            const next = { ...prev };
            delete next[rule.id];
            return next;
        });

        const trimmed = raw.trim();
        if (trimmed === '') {
            onSetThreshold(rule.id, undefined);
            return;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) {
            return;
        }
        let clamped = parsed;
        if (rule.threshold.min !== undefined) clamped = Math.max(rule.threshold.min, clamped);
        if (rule.threshold.max !== undefined) clamped = Math.min(rule.threshold.max, clamped);
        onSetThreshold(rule.id, clamped === rule.threshold.defaultValue ? undefined : clamped);
    };

    const handleResetClick = () => {
        setThresholdDrafts({});
        onResetDefaults();
    };

    const tabOptions = [
        { value: 'rules' as const, label: `Rules (${DEFAULT_ALERT_RULES.length})` },
        { value: 'characters' as const, label: `Characters (${players.length})` },
        { value: 'muted' as const, label: `Muted Items (${preferences.mutedAlertKeys.length})` },
    ];

    return (
        <Layer
            onEsc={onClose}
            onClickOutside={onClose}
            position="center"
            background="dark-1"
            role="dialog"
            aria-modal="true"
            aria-label="Configure Dashboard Alerts"
        >
            <Box
                background="dark-1"
                border={{ color: 'grey-1' }}
                pad="medium"
                gap="small"
                overflow="hidden"
                width={{ width: '92vw', max: '760px' }}
                height={{ max: '84vh' }}
                style={{ display: 'flex', flexDirection: 'column' }}
            >
                <Box direction="row" align="center" justify="between" flex={false}>
                    <Box>
                        <Text size="medium" weight="bold">
                            Alert Preferences
                        </Text>
                        <Text size="xsmall" color="accent-2">
                            Mute rules, tune thresholds, or exclude characters from Dashboard triage.
                        </Text>
                    </Box>
                    <Button
                        plain
                        icon={<Close size="small" />}
                        a11yTitle="Close alert preferences"
                        onClick={onClose}
                    />
                </Box>

                {!canPersist && (
                    <Box
                        background="dark-3"
                        border={{ color: 'grey-1' }}
                        round="4px"
                        pad={{ horizontal: 'small', vertical: 'xsmall' }}
                        flex={false}
                    >
                        <Text size="xsmall" color="accent-2">
                            Public profile view — changes apply only during this session and are not saved to browser storage.
                        </Text>
                    </Box>
                )}

                <Box flex={false} border={{ side: 'bottom', color: 'grey-1' }}>
                    <ContentTabs
                        options={tabOptions}
                        value={tab}
                        onChange={(next) => setTab(next as ConfigTab)}
                    />
                </Box>

                {tab === 'rules' && (
                    <Box gap="xsmall" flex={false} pad={{ vertical: 'xsmall' }}>
                        <Box direction="row" align="center" justify="between" gap="small" wrap>
                            <CheckBox
                                checked={preferences.hideInfoTier}
                                label={<Text size="xsmall">Hide low-priority (info) alerts</Text>}
                                onChange={event => onToggleHideInfoTier(event.target.checked)}
                            />
                            <Box width="220px">
                                <TextInput
                                    size="xsmall"
                                    placeholder="Filter rules..."
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                />
                            </Box>
                        </Box>
                        <Box direction="row" gap="xxsmall" wrap>
                            {WORLD_FILTERS.map(world => (
                                <FilterPill
                                    key={world}
                                    plain
                                    $active={worldFilter === world}
                                    label={world}
                                    onClick={() => setWorldFilter(world)}
                                />
                            ))}
                        </Box>
                    </Box>
                )}

                <ScrollableBody pad={{ right: 'xsmall' }}>
                    {tab === 'rules' && (
                        <Box>
                            {filteredRules.map(rule => {
                                const enabled = !mutedRuleSet.has(rule.id);
                                const relevant = relevanceMap.get(rule.id) ?? true;
                                const currentThreshold = rule.threshold
                                    ? (preferences.thresholds[rule.id] ?? rule.threshold.defaultValue)
                                    : undefined;

                                return (
                                    <RuleRow
                                        key={rule.id}
                                        flex={false}
                                        gap="xsmall"
                                        pad={{ vertical: 'small', right: 'xsmall' }}
                                    >
                                        <Box direction="row" align="start" gap="small" style={{ minWidth: 0 }}>
                                            <Box pad={{ top: '2px' }} flex={false}>
                                                <CheckBox
                                                    checked={enabled}
                                                    aria-label={`Enable ${rule.name}`}
                                                    onChange={event => onToggleRuleMuted(rule.id, !event.target.checked)}
                                                />
                                            </Box>
                                            <Box gap="2px" style={{ minWidth: 0, flex: '1 1 0%' }}>
                                                <Box direction="row" align="center" gap="xsmall" wrap>
                                                    <Text size="small" weight={500} color={enabled ? undefined : 'accent-3'}>
                                                        {rule.name}
                                                    </Text>
                                                    <TagBadge>{rule.world}</TagBadge>
                                                    <TagBadge $tone={rule.tier}>
                                                        {rule.tier === 'wasting' ? 'Wasting' : 'Ready'}
                                                    </TagBadge>
                                                    {!relevant && (
                                                        <TagBadge $tone="muted">Suppressed by progression</TagBadge>
                                                    )}
                                                </Box>
                                                {rule.description && (
                                                    <Text size="xsmall" color="accent-2">
                                                        {rule.description}
                                                    </Text>
                                                )}
                                                {rule.threshold && (
                                                    <Box direction="row" align="center" gap="xsmall" pad={{ top: 'xsmall' }} wrap>
                                                        <Text size="xsmall" color="accent-2">
                                                            {rule.threshold.label}:
                                                        </Text>
                                                        <Box width="72px">
                                                            <TextInput
                                                                type="number"
                                                                size="xsmall"
                                                                min={rule.threshold.min}
                                                                max={rule.threshold.max}
                                                                value={
                                                                    thresholdDrafts[rule.id] !== undefined
                                                                        ? thresholdDrafts[rule.id]
                                                                        : (currentThreshold !== undefined ? String(currentThreshold) : '')
                                                                }
                                                                aria-label={`${rule.name} ${rule.threshold.label}`}
                                                                onChange={event => handleThresholdDraftChange(rule.id, event.target.value)}
                                                                onBlur={() => commitThresholdDraft(rule)}
                                                                onKeyDown={event => {
                                                                    if (event.key === 'Enter') {
                                                                        commitThresholdDraft(rule);
                                                                    }
                                                                }}
                                                            />
                                                        </Box>
                                                        <Text size="xsmall" color="accent-2">
                                                            {rule.threshold.unit}
                                                        </Text>
                                                    </Box>
                                                )}
                                            </Box>
                                        </Box>
                                    </RuleRow>
                                );
                            })}
                            {filteredRules.length === 0 && (
                                <Box pad="medium" align="center">
                                    <Text size="small" color="accent-2">
                                        No rules match your filter.
                                    </Text>
                                </Box>
                            )}
                        </Box>
                    )}

                    {tab === 'characters' && (
                        <Box>
                            {players.map(player => {
                                const included = !excludedPlayerSet.has(player.playerID);
                                return (
                                    <RuleRow
                                        key={player.playerID}
                                        flex={false}
                                        direction="row"
                                        align="center"
                                        justify="between"
                                        pad={{ vertical: 'small', right: 'xsmall' }}
                                    >
                                        <Box direction="row" align="center" gap="small">
                                            <CheckBox
                                                checked={included}
                                                aria-label={`Show alerts for ${player.playerName}`}
                                                onChange={event => onTogglePlayerExcluded(player.playerID, !event.target.checked)}
                                            />
                                            <IconImage data={player.getClassImageData()} scale={0.7} />
                                            <Text size="small" weight={500} color={included ? undefined : 'accent-3'}>
                                                {player.playerName}
                                            </Text>
                                        </Box>
                                        <Text size="xsmall" color="accent-2">
                                            {included ? 'Alerts active' : 'Ignored'}
                                        </Text>
                                    </RuleRow>
                                );
                            })}
                        </Box>
                    )}

                    {tab === 'muted' && (
                        <Box>
                            {preferences.mutedAlertKeys.length === 0 ? (
                                <Box pad="medium" align="center">
                                    <Text size="small" color="accent-2">
                                        No individually muted alerts. Use the close button on any alert row to mute it.
                                    </Text>
                                </Box>
                            ) : (
                                preferences.mutedAlertKeys.map(key => {
                                    const description = describeMutedKey(key);
                                    return (
                                        <RuleRow
                                            key={key}
                                            flex={false}
                                            direction="row"
                                            align="center"
                                            justify="between"
                                            gap="small"
                                            pad={{ vertical: 'small', right: 'xsmall' }}
                                        >
                                            <Box gap="2px" style={{ minWidth: 0 }}>
                                                <Text size="small" weight={500}>
                                                    {description.primary}
                                                </Text>
                                                {description.secondary && (
                                                    <Text size="xsmall" color="accent-2">
                                                        {description.secondary}
                                                    </Text>
                                                )}
                                            </Box>
                                            <SmallButton
                                                secondary
                                                color="brand"
                                                label="Unmute"
                                                onClick={() => onUnmuteKey(key)}
                                            />
                                        </RuleRow>
                                    );
                                })
                            )}
                        </Box>
                    )}
                </ScrollableBody>

                <Box
                    direction="row"
                    align="center"
                    justify="between"
                    border={{ side: 'top', color: 'grey-1' }}
                    pad={{ top: 'small' }}
                    flex={false}
                >
                    <Text size="xsmall" color="accent-2">
                        {customizationCount === 0
                            ? 'Using progression-aware defaults'
                            : `${customizationCount} active customization${customizationCount === 1 ? '' : 's'}`}
                    </Text>
                    <Box direction="row" align="center" gap="small">
                        {customizationCount > 0 && (
                            <SmallButton
                                secondary
                                color="brand"
                                label="Reset defaults"
                                onClick={handleResetClick}
                            />
                        )}
                        <Button primary color="brand" size="small" label="Done" onClick={onClose} />
                    </Box>
                </Box>
            </Box>
        </Layer>
    );
}
