'use client'

import { useMemo, useState } from 'react';
import { Box, Button, Layer, Text, TextInput } from 'grommet';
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

const WorldChip = styled.button<{ $active: boolean }>`
    padding: 4px 10px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
    cursor: pointer;
    border: 1px solid ${props => (props.$active ? '#0376E3' : 'transparent')};
    background: ${props => (props.$active ? 'rgba(3, 118, 227, 0.2)' : 'transparent')};
    color: ${props => (props.$active ? '#efefef' : '#9FA5B2')};
    font-family: inherit;
    transition: color 120ms ease, background-color 120ms ease;

    &:hover {
        color: #efefef;
        background: ${props => (props.$active ? 'rgba(3, 118, 227, 0.24)' : '#232730')};
    }
`;

const SwitchTrack = styled.button<{ $checked: boolean }>`
    position: relative;
    width: 32px;
    height: 18px;
    border-radius: 999px;
    border: none;
    padding: 0;
    cursor: pointer;
    flex-shrink: 0;
    background: ${props => (props.$checked ? '#0376E3' : '#30333A')};
    transition: background-color 140ms ease;

    &::after {
        content: '';
        position: absolute;
        top: 2px;
        left: ${props => (props.$checked ? '16px' : '2px')};
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: #efefef;
        transition: left 140ms ease;
    }
`;

const RuleRow = styled(Box)`
    border-top: 1px solid rgba(48, 51, 58, 0.65);

    &:first-child {
        border-top: none;
    }
`;

const ThresholdInput = styled(TextInput)`
    width: 68px;
    padding: 4px 8px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    text-align: right;
`;

const SecondaryAction = styled.button`
    background: transparent;
    border: 1px solid #30333A;
    border-radius: 5px;
    padding: 6px 12px;
    color: #BEC2CC;
    font-size: 12px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;

    &:hover {
        color: #efefef;
        border-color: #6B747F;
    }
`;

const PrimaryAction = styled.button`
    background: #0376E3;
    border: 1px solid #0376E3;
    border-radius: 5px;
    padding: 6px 16px;
    color: #ffffff;
    font-size: 13px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;

    &:hover {
        background: #1A86EB;
    }
`;

const WORLD_FILTERS: readonly ('All' | AlertWorld)[] = [
    'All',
    'Account',
    'W1',
    'W2',
    'W3',
    'W4',
    'W5',
    'W6',
    'W7',
];

type ModalTab = 'rules' | 'characters' | 'muted';

interface AlertConfigModalProps {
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
    const [tab, setTab] = useState<ModalTab>('rules');
    const [worldFilter, setWorldFilter] = useState<'All' | AlertWorld>('All');
    const [search, setSearch] = useState('');
    const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, string>>({});

    const mutedRuleSet = useMemo(() => new Set(preferences.mutedRuleIds), [preferences.mutedRuleIds]);
    const excludedPlayerSet = useMemo(() => new Set(preferences.excludedPlayerIds), [preferences.excludedPlayerIds]);

    const progression = useMemo(() => deriveAccountProgression(accountData), [accountData]);
    const relevanceCtx = useMemo<AlertRuleContext>(() => ({
        accountData,
        progression,
        preferences,
        getThreshold: (ruleId, fallback) => {
            const override = preferences.thresholds[ruleId];
            return typeof override === 'number' && Number.isFinite(override) ? override : fallback;
        },
        isPlayerExcluded: (playerId) => excludedPlayerSet.has(playerId),
    }), [accountData, progression, preferences, excludedPlayerSet]);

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

    return (
        <Layer
            onEsc={onClose}
            onClickOutside={onClose}
            position="center"
            responsive={false}
            background="dark-1"
            style={{ border: '1px solid #30333A', borderRadius: '8px', overflow: 'hidden' }}
        >
            <Box
                width={{ width: '700px', max: '94vw' }}
                height={{ max: '84vh' }}
                background="dark-1"
                style={{ display: 'flex', flexDirection: 'column' }}
            >
                {/* Header */}
                <Box
                    flex={false}
                    direction="row"
                    align="center"
                    justify="between"
                    pad={{ horizontal: 'medium', vertical: '14px' }}
                    border={{ side: 'bottom', color: 'grey-1' }}
                >
                    <Text size="medium" weight={500} style={{ color: '#ECEEF2' }}>
                        Dashboard Preferences
                    </Text>
                    <Button
                        plain
                        aria-label="Close Dashboard Preferences"
                        onClick={onClose}
                        icon={<Close size="small" color="accent-2" />}
                    />
                </Box>

                {!canPersist && (
                    <Box
                        flex={false}
                        background="#181A20"
                        pad={{ horizontal: 'medium', vertical: 'xsmall' }}
                        border={{ side: 'bottom', color: 'grey-1' }}
                    >
                        <Text size="xsmall" color="accent-2">
                            Public profile — changes apply to this session only and are not saved.
                        </Text>
                    </Box>
                )}

                {/* Tabs */}
                <Box flex={false} pad={{ horizontal: 'medium' }} border={{ side: 'bottom', color: 'grey-1' }}>
                    <ContentTabs<ModalTab>
                        options={[
                            { value: 'rules', label: `Rules (${DEFAULT_ALERT_RULES.length})` },
                            { value: 'characters', label: `Characters (${players.length})` },
                            { value: 'muted', label: `Muted (${preferences.mutedAlertKeys.length})` },
                        ]}
                        value={tab}
                        onChange={setTab}
                    />
                </Box>

                {/* Filter bar for Rules tab */}
                {tab === 'rules' && (
                    <Box
                        flex={false}
                        pad={{ horizontal: 'medium', vertical: 'small' }}
                        gap="small"
                        border={{ side: 'bottom', color: 'grey-1' }}
                    >
                        <Box direction="row" align="center" justify="between" wrap gap="small">
                            <Box direction="row" align="center" gap="small">
                                <SwitchTrack
                                    type="button"
                                    role="switch"
                                    aria-checked={preferences.hideInfoTier}
                                    aria-label="Hide low-priority (info) alerts"
                                    $checked={preferences.hideInfoTier}
                                    onClick={() => onToggleHideInfoTier(!preferences.hideInfoTier)}
                                />
                                <Text size="xsmall" color="accent-2">
                                    Hide low-priority alerts
                                </Text>
                            </Box>
                            <Box width={{ min: '180px', max: '240px' }}>
                                <TextInput
                                    size="xsmall"
                                    placeholder="Search rules..."
                                    value={search}
                                    onChange={event => setSearch(event.target.value)}
                                />
                            </Box>
                        </Box>

                        <Box direction="row" gap="xxsmall" wrap>
                            {WORLD_FILTERS.map(world => (
                                <WorldChip
                                    key={world}
                                    type="button"
                                    $active={worldFilter === world}
                                    onClick={() => setWorldFilter(world)}
                                >
                                    {world}
                                </WorldChip>
                            ))}
                        </Box>
                    </Box>
                )}

                {/* Scrollable Body */}
                <ScrollableBody pad={{ horizontal: 'medium', vertical: 'xsmall' }}>
                    {tab === 'rules' && (
                        <Box>
                            {filteredRules.map(rule => {
                                const enabled = !mutedRuleSet.has(rule.id);
                                const relevant = !rule.isRelevant || rule.isRelevant(relevanceCtx);
                                const currentThreshold =
                                    rule.threshold !== undefined
                                        ? (preferences.thresholds[rule.id] ?? rule.threshold.defaultValue)
                                        : undefined;
                                const draftValue =
                                    thresholdDrafts[rule.id]
                                    ?? (currentThreshold !== undefined ? String(currentThreshold) : '');

                                const metaParts = [
                                    rule.world,
                                    rule.tier === 'wasting' ? 'Wasting' : 'Ready',
                                ];
                                if (!relevant) {
                                    metaParts.push('Auto-hidden by progression');
                                }

                                return (
                                    <RuleRow
                                        key={rule.id}
                                        flex={false}
                                        direction="row"
                                        align="center"
                                        justify="between"
                                        gap="medium"
                                        pad={{ vertical: '10px' }}
                                        style={{ opacity: relevant ? 1 : 0.6 }}
                                    >
                                        <Box direction="row" align="start" gap="small" flex style={{ minWidth: 0 }}>
                                            <Box pad={{ top: '2px' }} flex={false}>
                                                <SwitchTrack
                                                    type="button"
                                                    role="switch"
                                                    aria-checked={enabled}
                                                    aria-label={`Toggle ${rule.name}`}
                                                    $checked={enabled}
                                                    onClick={() => onToggleRuleMuted(rule.id, enabled)}
                                                />
                                            </Box>
                                            <Box flex style={{ minWidth: 0 }}>
                                                <Text
                                                    size="small"
                                                    weight={500}
                                                    color={enabled ? undefined : 'accent-3'}
                                                    style={{ lineHeight: '20px' }}
                                                >
                                                    {rule.name}
                                                </Text>
                                                <Text size="xsmall" color="accent-2" style={{ fontSize: '11px', opacity: 0.78 }}>
                                                    {metaParts.join(' · ')}
                                                </Text>
                                            </Box>
                                        </Box>

                                        {rule.threshold && currentThreshold !== undefined && (
                                            <Box direction="row" align="center" gap="xsmall" flex={false}>
                                                <Text size="xsmall" color="accent-2" style={{ whiteSpace: 'nowrap' }}>
                                                    {rule.threshold.label}
                                                </Text>
                                                <ThresholdInput
                                                    aria-label={`${rule.name} ${rule.threshold.label}`}
                                                    type="number"
                                                    min={rule.threshold.min}
                                                    max={rule.threshold.max}
                                                    value={draftValue}
                                                    onChange={event => handleThresholdDraftChange(rule.id, event.target.value)}
                                                    onBlur={() => commitThresholdDraft(rule)}
                                                    onKeyDown={event => {
                                                        if (event.key === 'Enter') {
                                                            commitThresholdDraft(rule);
                                                        }
                                                    }}
                                                />
                                                {rule.threshold.unit && (
                                                    <Text size="xsmall" color="accent-2" style={{ minWidth: '28px' }}>
                                                        {rule.threshold.unit}
                                                    </Text>
                                                )}
                                            </Box>
                                        )}
                                    </RuleRow>
                                );
                            })}

                            {filteredRules.length === 0 && (
                                <Box pad="medium" align="center">
                                    <Text size="small" color="accent-2">
                                        No alert rules match this filter.
                                    </Text>
                                </Box>
                            )}
                        </Box>
                    )}

                    {tab === 'characters' && (
                        <Box>
                            {players.map(player => {
                                const included = !excludedPlayerSet.has(player.playerID);
                                const classImg = player.getClassImageData();
                                const scale = Math.min(0.75, 24 / Math.max(classImg.width || 24, classImg.height || 24));
                                return (
                                    <RuleRow
                                        key={player.playerID}
                                        flex={false}
                                        direction="row"
                                        align="center"
                                        justify="between"
                                        pad={{ vertical: '10px' }}
                                    >
                                        <Box direction="row" align="center" gap="small">
                                            <SwitchTrack
                                                type="button"
                                                role="switch"
                                                aria-checked={included}
                                                aria-label={`Show alerts for ${player.playerName}`}
                                                $checked={included}
                                                onClick={() => onTogglePlayerExcluded(player.playerID, included)}
                                            />
                                            <Box width="24px" height="24px" align="center" justify="center" flex={false}>
                                                <IconImage data={classImg} scale={scale} />
                                            </Box>
                                            <Text size="small" weight={500} color={included ? undefined : 'accent-3'}>
                                                {player.playerName}
                                            </Text>
                                        </Box>
                                        <Text size="xsmall" color="accent-2">
                                            {included ? 'Active' : 'Ignored'}
                                        </Text>
                                    </RuleRow>
                                );
                            })}
                        </Box>
                    )}

                    {tab === 'muted' && (
                        <Box>
                            {preferences.mutedAlertKeys.length === 0 ? (
                                <Box pad="large" align="center">
                                    <Text size="small" color="accent-2">
                                        No individually muted items.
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
                                            pad={{ vertical: '10px' }}
                                        >
                                            <Box style={{ minWidth: 0 }}>
                                                <Text size="small" weight={500} truncate>
                                                    {description.primary}
                                                </Text>
                                                {description.secondary && (
                                                    <Text size="xsmall" color="accent-2" truncate>
                                                        {description.secondary}
                                                    </Text>
                                                )}
                                            </Box>
                                            <SecondaryAction type="button" onClick={() => onUnmuteKey(key)}>
                                                Restore
                                            </SecondaryAction>
                                        </RuleRow>
                                    );
                                })
                            )}
                        </Box>
                    )}
                </ScrollableBody>

                {/* Footer */}
                <Box
                    flex={false}
                    direction="row"
                    align="center"
                    justify="between"
                    pad={{ horizontal: 'medium', vertical: '12px' }}
                    border={{ side: 'top', color: 'grey-1' }}
                >
                    <Text size="xsmall" color="accent-2">
                        {customizationCount > 0
                            ? `${customizationCount} custom setting${customizationCount === 1 ? '' : 's'}`
                            : 'Default settings'}
                    </Text>
                    <Box direction="row" gap="small">
                        {customizationCount > 0 && (
                            <SecondaryAction type="button" onClick={handleResetClick}>
                                Reset defaults
                            </SecondaryAction>
                        )}
                        <PrimaryAction type="button" onClick={onClose}>
                            Done
                        </PrimaryAction>
                    </Box>
                </Box>
            </Box>
        </Layer>
    );
}
