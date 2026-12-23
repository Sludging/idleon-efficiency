'use client'

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Text, TextInput } from 'grommet';
import { Close } from 'grommet-icons';
import styled from 'styled-components';
import {
    DEFAULT_ALERT_RULES,
    deriveAccountProgression,
    describeMutedAlertKey,
    type AlertPreferences,
    type AlertRule,
    type AlertRuleContext,
} from '../../data/domain/alerts';
import type { Player } from '../../data/domain/player';
import ContentTabs from '../base/ContentTabs';
import IconImage from '../base/IconImage';

const PreferencesDialog = styled.dialog`
    width: min(640px, 94vw);
    max-width: none;
    max-height: none;
    padding: 0;
    margin: auto;
    border: 1px solid #30333A;
    border-radius: 8px;
    overflow: hidden;
    background: #202329;
    color: inherit;

    html:has(&[open]) {
        overflow: hidden;
    }

    &::backdrop {
        background: rgba(0, 0, 0, 0.6);
    }

    > div {
        max-height: 90vh;
        max-height: 90dvh;
    }

    @media (max-width: 640px) {
        input {
            font-size: 16px;
            min-height: 40px;
        }

        button {
            min-height: 44px;
            min-width: 44px;
        }
    }
`;

const PreferencesTabs = styled(Box)`
    @media (max-width: 640px) {
        padding: 0;

        > div {
            gap: 0;
            justify-content: space-evenly;
        }

        button > div {
            padding: 0 4px;
            align-items: center;
            height: 44px;
        }

        button span {
            font-size: 13px;
            text-align: center;
        }
    }
`;

const ScrollableBody = styled(Box)`
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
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

const SettingRow = styled(Box)`
    border-top: 1px solid rgba(48, 51, 58, 0.65);

    &:first-child {
        border-top: none;
    }
`;

const ThresholdInput = styled(TextInput)`
    width: 68px;
    padding: 4px 10px;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    text-align: right;
    appearance: textfield;
    -moz-appearance: textfield;

    &::-webkit-outer-spin-button,
    &::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
    }
`;

const UnitLabel = styled(Text)`
    width: 56px;
    flex-shrink: 0;
    white-space: nowrap;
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

const SectionLabel = styled(Text)`
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #8A93A2;
`;

type ModalTab = 'thresholds' | 'characters' | 'hidden';

interface AlertConfigModalProps {
    accountData: Map<string, any>;
    players: readonly Player[];
    preferences: AlertPreferences;
    canPersist: boolean;
    onSetThreshold: (ruleId: string, value: number | undefined) => void;
    onTogglePlayerExcluded: (playerId: number, excluded: boolean) => void;
    onRestoreRule: (ruleId: string) => void;
    onUnmuteKey: (dedupeKey: string) => void;
    onResetDefaults: () => void;
    onClose: () => void;
}

export default function AlertConfigModal({
    accountData,
    players,
    preferences,
    canPersist,
    onSetThreshold,
    onTogglePlayerExcluded,
    onRestoreRule,
    onUnmuteKey,
    onResetDefaults,
    onClose,
}: AlertConfigModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    useLayoutEffect(() => {
        // The browser places modal dialogs above floating ads and makes the page inert.
        const dialog = dialogRef.current!;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    const handleClose = () => {
        // Escape can dismiss the dialog before the active threshold commits on blur.
        dialogRef.current?.querySelector<HTMLInputElement>('input:focus')?.blur();
        onClose();
    };

    const [tab, setTab] = useState<ModalTab>('thresholds');
    const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, string>>({});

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

    const rulesById = useMemo(
        () => new Map(DEFAULT_ALERT_RULES.map(rule => [rule.id, rule])),
        [],
    );

    const thresholdRules = useMemo(() => {
        const withThresholds = DEFAULT_ALERT_RULES.filter(rule => rule.threshold !== undefined);
        return [...withThresholds].sort((left, right) => {
            const leftRelevant = !left.isRelevant || left.isRelevant(relevanceCtx);
            const rightRelevant = !right.isRelevant || right.isRelevant(relevanceCtx);
            if (leftRelevant !== rightRelevant) return leftRelevant ? -1 : 1;
            return 0;
        });
    }, [relevanceCtx]);

    const hiddenRuleEntries = useMemo(() => (
        preferences.mutedRuleIds.map(ruleId => {
            const rule = rulesById.get(ruleId);
            return {
                id: ruleId,
                primary: rule?.name ?? ruleId,
                secondary: rule ? `All alerts · ${rule.world}` : 'All alerts',
            };
        })
    ), [preferences.mutedRuleIds, rulesById]);

    const hiddenItemEntries = useMemo(() => (
        preferences.mutedAlertKeys.map(key => ({
            key,
            ...describeMutedAlertKey(key, accountData, players),
        }))
    ), [preferences.mutedAlertKeys, accountData, players]);

    const hiddenCount = hiddenRuleEntries.length + hiddenItemEntries.length;

    const customizationCount =
        hiddenCount
        + preferences.excludedPlayerIds.length
        + Object.keys(preferences.thresholds).length;

    const handleThresholdDraftChange = (thresholdKey: string, raw: string) => {
        setThresholdDrafts(prev => ({ ...prev, [thresholdKey]: raw }));
    };

    const commitThresholdDraft = (rule: AlertRule) => {
        if (!rule.threshold) return;
        const thresholdKey = rule.threshold.storageKey ?? rule.id;
        const raw = thresholdDrafts[thresholdKey];
        if (raw === undefined) return;

        setThresholdDrafts(prev => {
            const next = { ...prev };
            delete next[thresholdKey];
            return next;
        });

        const trimmed = raw.trim();
        if (trimmed === '') {
            onSetThreshold(thresholdKey, undefined);
            return;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) {
            return;
        }
        let clamped = parsed;
        if (rule.threshold.min !== undefined) clamped = Math.max(rule.threshold.min, clamped);
        if (rule.threshold.max !== undefined) clamped = Math.min(rule.threshold.max, clamped);
        onSetThreshold(thresholdKey, clamped === rule.threshold.defaultValue ? undefined : clamped);
    };

    const handleResetClick = () => {
        setThresholdDrafts({});
        onResetDefaults();
    };

    return (
        <PreferencesDialog
            ref={dialogRef}
            aria-label="Dashboard Preferences"
            onCancel={event => {
                event.preventDefault();
                handleClose();
            }}
        >
            <Box background="dark-1">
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
                        onClick={handleClose}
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
                <PreferencesTabs flex={false} pad={{ horizontal: 'medium' }} border={{ side: 'bottom', color: 'grey-1' }}>
                    <ContentTabs<ModalTab>
                        options={[
                            { value: 'thresholds', label: `Thresholds (${thresholdRules.length})` },
                            { value: 'characters', label: `Characters (${players.length})` },
                            { value: 'hidden', label: `Hidden (${hiddenCount})` },
                        ]}
                        value={tab}
                        onChange={setTab}
                    />
                </PreferencesTabs>

                {/* Scrollable Body */}
                <ScrollableBody pad={{ horizontal: 'medium', vertical: 'xsmall' }}>
                    {tab === 'thresholds' && (
                        <Box>
                            <Box flex={false} pad={{ top: '10px', bottom: '8px' }}>
                                <Text size="xsmall" color="accent-2" style={{ lineHeight: '18px' }}>
                                    Alerts automatically adapt to your account progression. Tune numeric thresholds below, or click the mute bell on any dashboard row to hide it.
                                </Text>
                            </Box>
                            {thresholdRules.map(rule => {
                                if (!rule.threshold) return null;
                                const thresholdKey = rule.threshold.storageKey ?? rule.id;
                                const relevant = !rule.isRelevant || rule.isRelevant(relevanceCtx);
                                const currentThreshold = preferences.thresholds[thresholdKey] ?? rule.threshold.defaultValue;
                                const draftValue = thresholdDrafts[thresholdKey] ?? String(currentThreshold);

                                const metaParts: string[] = [rule.world];
                                if (!relevant) {
                                    metaParts.push('Unlocks later');
                                }

                                return (
                                    <SettingRow
                                        key={rule.id}
                                        flex={false}
                                        direction="row"
                                        align="center"
                                        justify="between"
                                        gap="medium"
                                        pad={{ vertical: '10px' }}
                                        style={{ opacity: relevant ? 1 : 0.6 }}
                                    >
                                        <Box flex style={{ minWidth: 0 }}>
                                            <Text
                                                size="small"
                                                weight={500}
                                                style={{ lineHeight: '20px', color: '#ECEEF2' }}
                                            >
                                                {rule.name}
                                            </Text>
                                            <Text size="xsmall" color="accent-2" style={{ fontSize: '11px', opacity: 0.78 }}>
                                                {rule.threshold.label} · {metaParts.join(' · ')}
                                            </Text>
                                        </Box>

                                        <Box direction="row" align="center" gap="xsmall" flex={false}>
                                            <ThresholdInput
                                                aria-label={`${rule.name} ${rule.threshold.label}`}
                                                type="number"
                                                min={rule.threshold.min}
                                                max={rule.threshold.max}
                                                value={draftValue}
                                                onChange={event => handleThresholdDraftChange(thresholdKey, event.target.value)}
                                                onBlur={() => commitThresholdDraft(rule)}
                                                onKeyDown={event => {
                                                    if (event.key === 'Enter') {
                                                        commitThresholdDraft(rule);
                                                    }
                                                }}
                                            />
                                            <UnitLabel size="xsmall" color="accent-2">
                                                {rule.threshold.unit ?? ''}
                                            </UnitLabel>
                                        </Box>
                                    </SettingRow>
                                );
                            })}
                        </Box>
                    )}

                    {tab === 'characters' && (
                        <Box>
                            {players.map(player => {
                                const included = !excludedPlayerSet.has(player.playerID);
                                const classImg = player.getClassImageData();
                                const scale = Math.min(0.75, 24 / Math.max(classImg.width || 24, classImg.height || 24));
                                return (
                                    <SettingRow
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
                                    </SettingRow>
                                );
                            })}
                        </Box>
                    )}

                    {tab === 'hidden' && (
                        <Box>
                            {hiddenCount === 0 ? (
                                <Box pad="large" align="center">
                                    <Text size="small" color="accent-2" textAlign="center">
                                        Nothing hidden yet. Click the mute bell on any alert in the dashboard to hide it, and restore it here anytime.
                                    </Text>
                                </Box>
                            ) : (
                                <Box gap="small" pad={{ vertical: 'xsmall' }}>
                                    {hiddenRuleEntries.length > 0 && (
                                        <Box>
                                            <Box pad={{ bottom: '4px' }}>
                                                <SectionLabel>Hidden alert types</SectionLabel>
                                            </Box>
                                            {hiddenRuleEntries.map(entry => (
                                                <SettingRow
                                                    key={`rule:${entry.id}`}
                                                    flex={false}
                                                    direction="row"
                                                    align="center"
                                                    justify="between"
                                                    gap="small"
                                                    pad={{ vertical: '10px' }}
                                                >
                                                    <Box style={{ minWidth: 0 }}>
                                                        <Text size="small" weight={500} truncate>
                                                            {entry.primary}
                                                        </Text>
                                                        <Text size="xsmall" color="accent-2" truncate>
                                                            {entry.secondary}
                                                        </Text>
                                                    </Box>
                                                    <SecondaryAction type="button" onClick={() => onRestoreRule(entry.id)}>
                                                        Restore
                                                    </SecondaryAction>
                                                </SettingRow>
                                            ))}
                                        </Box>
                                    )}

                                    {hiddenItemEntries.length > 0 && (
                                        <Box>
                                            <Box pad={{ bottom: '4px' }}>
                                                <SectionLabel>Hidden items</SectionLabel>
                                            </Box>
                                            {hiddenItemEntries.map(entry => (
                                                <SettingRow
                                                    key={`item:${entry.key}`}
                                                    flex={false}
                                                    direction="row"
                                                    align="center"
                                                    justify="between"
                                                    gap="small"
                                                    pad={{ vertical: '10px' }}
                                                >
                                                    <Box style={{ minWidth: 0 }}>
                                                        <Text size="small" weight={500} truncate>
                                                            {entry.primary}
                                                        </Text>
                                                        {entry.secondary && (
                                                            <Text size="xsmall" color="accent-2" truncate>
                                                                {entry.secondary}
                                                            </Text>
                                                        )}
                                                    </Box>
                                                    <SecondaryAction type="button" onClick={() => onUnmuteKey(entry.key)}>
                                                        Restore
                                                    </SecondaryAction>
                                                </SettingRow>
                                            ))}
                                        </Box>
                                    )}
                                </Box>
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
                        <PrimaryAction type="button" onClick={handleClose}>
                            Done
                        </PrimaryAction>
                    </Box>
                </Box>
            </Box>
        </PreferencesDialog>
    );
}
