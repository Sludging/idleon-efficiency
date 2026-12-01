'use client'

import Link from 'next/link';
import { useContext, useMemo, useState } from 'react';
import { Box, Button, Grid, Heading, ResponsiveContext, Text } from 'grommet';
import { Configure } from 'grommet-icons';
import styled from 'styled-components';
import { useShallow } from 'zustand/react/shallow';
import { Account, Key } from '../../data/domain/account';
import {
    cloneDefaultAlertPreferences,
    DEFAULT_ALERT_PREFERENCES,
    deriveAccountProgression,
    deriveResetLedger,
    evaluateAlerts,
    formatResetCountdown,
    type AlertPreferences,
    type AlertWorld,
} from '../../data/domain/alerts';
import { EnemyInfo } from '../../data/domain/enemies';
import { AFKTypeEnum } from '../../data/domain/enum/aFKTypeEnum';
import { Player } from '../../data/domain/player';
import { Arcade } from '../../data/domain/world-2/arcade';
import { commaNotation, getCoinsArray, notateNumber } from '../../data/utility';
import useCurrentTime from '../../lib/hooks/useCurrentTime';
import { useAppDataStore } from '../../lib/providers/appDataStoreProvider';
import {
    useActiveAccountScope,
    useUserPreferencesStore,
} from '../../lib/providers/userPreferencesStoreProvider';
import { DataStatus } from '../../lib/stores/appDataStore';
import IconImage from '../base/IconImage';
import RoundedShadowBox from '../base/RoundedShadowBox';
import TextAndLabel from '../base/TextAndLabel';
import TipDisplay from '../base/TipDisplay';
import CoinsDisplay from '../coinsDisplay';
import AlertConfigModal from './AlertConfigModal';
import AlertTriageSection, { type DashboardLedgerTab } from './AlertTriageSection';
import { buildLedgerEntries } from './alertPresenter';
import ResetLedgerSection from './ResetLedgerSection';

const SummaryStrip = styled(Grid)`
    border-top: 1px solid #30333A;
    border-bottom: 1px solid #30333A;
    padding: 16px 0;
`;

const ClickableMetric = styled.button`
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    background: transparent;
    border: none;
    padding: 0;
    cursor: pointer;
    text-align: left;
    color: inherit;
    font: inherit;

    &:hover .metric-label {
        color: #efefef;
    }
`;

const PreferencesTrigger = styled(Button)`
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 6px;
    border: 1px solid #30333A;
    background: #1E2127;
    color: #BEC2CC;
    font-size: 13px;
    font-weight: 500;
    transition: border-color 120ms ease, color 120ms ease, background-color 120ms ease;

    &:hover {
        border-color: #0376E3;
        color: #efefef;
        background: #232730;
    }
`;

const KeyItemTile = styled(Box)<{ $capped: boolean }>`
    padding: 8px 10px;
    border-radius: 6px;
    background: #181A20;
    border: 1px solid ${props => (props.$capped ? 'rgba(255, 62, 130, 0.5)' : 'rgba(48, 51, 58, 0.7)')};
`;

const MiniBossCell = styled(Box)`
    padding: 10px 12px;
    border-radius: 6px;
    background: #181A20;
`;

function KeyTile({ toShow }: { toShow: Key }) {
    const capped = toShow.amountPerDay > 0 && toShow.daysSincePickup >= 3;
    const pickupCount = toShow.keysAvailableForPickup();
    const imgData = toShow.item.getImageData();
    const scale = Math.min(1, 24 / Math.max(imgData.width || 24, imgData.height || 24));

    return (
        <TipDisplay
            visibility={toShow.amountPerDay === 0 ? 'none' : ''}
            heading={`${toShow.item.displayName} (${pickupCount} ready to pick up)`}
            body={
                <Box gap="xsmall">
                    <Box direction="row" gap="small">
                        <TextAndLabel
                            label="Per day"
                            text={`${toShow.amountPerDay}`}
                            labelColor="black"
                            textSize="medium"
                        />
                        <TextAndLabel
                            label="Days since pickup"
                            text={`${toShow.daysSincePickup}`}
                            labelColor="black"
                            textSize="medium"
                        />
                    </Box>
                    {capped && (
                        <Text size="xsmall">
                            Keys stop accumulating at 3 days. Claim them to avoid wasting daily keys.
                        </Text>
                    )}
                </Box>
            }
        >
            <KeyItemTile $capped={capped} direction="row" align="center" gap="xsmall">
                <Box width="24px" height="24px" align="center" justify="center" flex={false}>
                    <IconImage data={imgData} scale={scale} />
                </Box>
                <Box>
                    <Text size="xsmall" weight={500} style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '16px' }}>
                        {notateNumber(toShow.item.count, 'Small')}
                    </Text>
                    {toShow.amountPerDay > 0 && (
                        <Text
                            size="xsmall"
                            color={capped ? 'accent-1' : 'accent-2'}
                            style={{ fontSize: '11px', fontVariantNumeric: 'tabular-nums', lineHeight: '14px' }}
                        >
                            +{pickupCount}
                        </Text>
                    )}
                </Box>
            </KeyItemTile>
        </TipDisplay>
    );
}

function Dashboard() {
    const size = useContext(ResponsiveContext);
    const currentTimeMs = useCurrentTime();
    const [configOpen, setConfigOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<DashboardLedgerTab>('all');
    const [worldFilter, setWorldFilter] = useState<'All worlds' | AlertWorld>('All worlds');
    const [ephemeralAlertPrefs, setEphemeralAlertPrefs] = useState<AlertPreferences>(() => cloneDefaultAlertPreferences());

    const { data, dataStatus, lastUpdated } = useAppDataStore(useShallow(
        state => ({
            data: state.data,
            dataStatus: state.dataStatus,
            lastUpdated: state.lastUpdated,
        }),
    ));
    const accountScope = useActiveAccountScope();
    const canPersistPreferences = dataStatus !== DataStatus.StaticData;

    const {
        storedAlertPrefs,
        setAlertRuleMuted,
        setAlertThreshold,
        setAlertPlayerExcluded,
        setAlertKeyMuted,
        resetAlertPreferences,
    } = useUserPreferencesStore(useShallow(state => ({
        storedAlertPrefs: accountScope ? state.byAccount[accountScope]?.alerts : undefined,
        setAlertRuleMuted: state.setAlertRuleMuted,
        setAlertThreshold: state.setAlertThreshold,
        setAlertPlayerExcluded: state.setAlertPlayerExcluded,
        setAlertKeyMuted: state.setAlertKeyMuted,
        resetAlertPreferences: state.resetAlertPreferences,
    })));

    const activeAlertPrefs = canPersistPreferences
        ? (storedAlertPrefs ?? DEFAULT_ALERT_PREFERENCES)
        : ephemeralAlertPrefs;

    const handleToggleRuleMuted = (ruleId: string, muted: boolean) => {
        if (canPersistPreferences) {
            setAlertRuleMuted(accountScope, ruleId, muted);
            return;
        }
        setEphemeralAlertPrefs(prev => {
            const nextMuted = muted
                ? (prev.mutedRuleIds.includes(ruleId) ? prev.mutedRuleIds : [...prev.mutedRuleIds, ruleId])
                : prev.mutedRuleIds.filter(id => id !== ruleId);
            return { ...prev, mutedRuleIds: nextMuted };
        });
    };

    const handleSetThreshold = (ruleId: string, value: number | undefined) => {
        if (canPersistPreferences) {
            setAlertThreshold(accountScope, ruleId, value);
            return;
        }
        setEphemeralAlertPrefs(prev => {
            const nextThresholds = { ...prev.thresholds };
            if (value === undefined || !Number.isFinite(value)) {
                delete nextThresholds[ruleId];
            } else {
                nextThresholds[ruleId] = value;
            }
            return { ...prev, thresholds: nextThresholds };
        });
    };

    const handleTogglePlayerExcluded = (playerId: number, excluded: boolean) => {
        if (canPersistPreferences) {
            setAlertPlayerExcluded(accountScope, playerId, excluded);
            return;
        }
        setEphemeralAlertPrefs(prev => {
            const nextExcluded = excluded
                ? (prev.excludedPlayerIds.includes(playerId) ? prev.excludedPlayerIds : [...prev.excludedPlayerIds, playerId])
                : prev.excludedPlayerIds.filter(id => id !== playerId);
            return { ...prev, excludedPlayerIds: nextExcluded };
        });
    };

    const handleMuteKey = (dedupeKey: string) => {
        if (canPersistPreferences) {
            setAlertKeyMuted(accountScope, dedupeKey, true);
            return;
        }
        setEphemeralAlertPrefs(prev => (
            prev.mutedAlertKeys.includes(dedupeKey)
                ? prev
                : { ...prev, mutedAlertKeys: [...prev.mutedAlertKeys, dedupeKey] }
        ));
    };

    const handleUnmuteKey = (dedupeKey: string) => {
        if (canPersistPreferences) {
            setAlertKeyMuted(accountScope, dedupeKey, false);
            return;
        }
        setEphemeralAlertPrefs(prev => ({
            ...prev,
            mutedAlertKeys: prev.mutedAlertKeys.filter(key => key !== dedupeKey),
        }));
    };

    const handleResetDefaults = () => {
        if (canPersistPreferences) {
            resetAlertPreferences(accountScope);
            return;
        }
        setEphemeralAlertPrefs(cloneDefaultAlertPreferences());
    };

    const theData = data.getData();
    const accountData = theData.get('account') as Account | undefined;
    const arcadeData = theData.get('arcade') as Arcade | undefined;
    const players = useMemo(() => (theData.get('players') as Player[] | undefined) ?? [], [theData, lastUpdated]);
    const progression = useMemo(() => deriveAccountProgression(theData), [theData, lastUpdated]);

    const effectiveAlertPrefs = useMemo<AlertPreferences>(
        () => ({ ...activeAlertPrefs, hideInfoTier: false }),
        [activeAlertPrefs],
    );

    const evaluatedAlerts = useMemo(
        () => evaluateAlerts(theData, effectiveAlertPrefs),
        [theData, lastUpdated, effectiveAlertPrefs],
    );

    const groupedWastingCount = useMemo(
        () => buildLedgerEntries(evaluatedAlerts.wastingAlerts).length,
        [evaluatedAlerts.wastingAlerts],
    );
    const groupedReadyCount = useMemo(
        () => buildLedgerEntries(evaluatedAlerts.readyAlerts).length,
        [evaluatedAlerts.readyAlerts],
    );

    const liveNowSeconds = currentTimeMs !== undefined ? Math.floor(currentTimeMs / 1000) : undefined;
    const resetItems = useMemo(
        () => deriveResetLedger(theData, liveNowSeconds),
        [theData, lastUpdated, liveNowSeconds],
    );

    const nextResetSummary = useMemo(() => {
        const upcoming = resetItems
            .filter(item => {
                if (item.resetAtSeconds === null || liveNowSeconds === undefined) return false;
                const remaining = item.resetAtSeconds - liveNowSeconds;
                if (remaining <= 0) return false;
                return item.status !== 'done' && item.status !== 'stale';
            })
            .sort((a, b) => (a.resetAtSeconds ?? Number.MAX_SAFE_INTEGER) - (b.resetAtSeconds ?? Number.MAX_SAFE_INTEGER));

        if (upcoming.length > 0 && upcoming[0].resetAtSeconds !== null && liveNowSeconds !== undefined) {
            return {
                primary: formatResetCountdown(upcoming[0].resetAtSeconds - liveNowSeconds),
                label: `Next pending · ${upcoming[0].name}`,
            };
        }

        const anyUpcoming = resetItems
            .filter(item => item.resetAtSeconds !== null && liveNowSeconds !== undefined && item.resetAtSeconds > liveNowSeconds)
            .sort((a, b) => (a.resetAtSeconds ?? Number.MAX_SAFE_INTEGER) - (b.resetAtSeconds ?? Number.MAX_SAFE_INTEGER));
        if (anyUpcoming.length > 0 && anyUpcoming[0].resetAtSeconds !== null && liveNowSeconds !== undefined) {
            return {
                primary: formatResetCountdown(anyUpcoming[0].resetAtSeconds - liveNowSeconds),
                label: `Next reset · ${anyUpcoming[0].name}`,
            };
        }

        return {
            primary: liveNowSeconds === undefined ? '--' : 'Caught up',
            label: 'Resets',
        };
    }, [resetItems, liveNowSeconds]);

    const customizationCount =
        activeAlertPrefs.mutedRuleIds.length
        + activeAlertPrefs.mutedAlertKeys.length
        + activeAlertPrefs.excludedPlayerIds.length
        + Object.keys(activeAlertPrefs.thresholds).length;

    if (!accountData) {
        return null;
    }

    const arcadeCapped = arcadeData !== undefined && arcadeData.maxBalls > 0 && arcadeData.ballsToClaim >= arcadeData.maxBalls;

    const libraryAnchorMs = accountData.library.calculatedAtMs > 0
        ? accountData.library.calculatedAtMs
        : lastUpdated.getTime();
    const elapsedSinceLibraryCalcSeconds = currentTimeMs !== undefined
        ? Math.max(0, Math.floor((currentTimeMs - libraryAnchorMs) / 1000))
        : 0;
    const libraryNextBookRemaining = Math.max(0, accountData.library.secondsToNextCheckout - elapsedSinceLibraryCalcSeconds);
    const libraryMaxRemaining = Math.max(0, accountData.library.secondsToMaxCheckout - elapsedSinceLibraryCalcSeconds);

    const visibleKeys = Array.from(
        accountData.keys.reduce((map, key) => {
            if (key.item.count <= 0 && key.amountPerDay <= 0 && key.keysAvailableForPickup() <= 0) return map;
            const existing = map.get(key.item.internalName);
            if (
                !existing
                || key.item.count > existing.item.count
                || (key.item.count === existing.item.count && key.amountPerDay > existing.amountPerDay)
            ) {
                map.set(key.item.internalName, key);
            }
            return map;
        }, new Map<string, Key>()).values(),
    );
    const excludedPlayerSet = new Set(activeAlertPrefs.excludedPlayerIds);
    const includedCharacters = players.filter(player => !excludedPlayerSet.has(player.playerID)).length;
    const activeActivities = Object.entries(accountData.activity).filter(([, count]) => count > 0);
    const isNarrow = size === 'small';

    const showLibraryMetric = progression.hasLibrary;
    const showArcadeMetric = progression.highestUnlockedWorld >= 2 && arcadeData !== undefined;
    const showCapacityColumn = showLibraryMetric || showArcadeMetric;

    return (
        <Box
            width={{ max: '1440px' }}
            margin={{ horizontal: 'auto' }}
            pad={{ horizontal: isNarrow ? 'medium' : 'large', top: 'medium', bottom: 'large' }}
            gap="medium"
            fill="horizontal"
        >
            {/* Page Header */}
            <Box direction="row" align="center" justify="between" wrap gap="small">
                <Heading level="2" size="medium" margin="none" style={{ fontWeight: 'normal' }}>
                    Dashboard
                </Heading>

                <Box direction="row" align="center" gap="small">
                    {!canPersistPreferences && (
                        <Text size="xsmall" color="accent-3">
                            Session-only
                        </Text>
                    )}
                    <PreferencesTrigger
                        plain
                        aria-label={`Preferences${customizationCount > 0 ? ` (${customizationCount})` : ''}`}
                        onClick={() => setConfigOpen(true)}
                    >
                        <Configure size="14px" color="#BEC2CC" aria-hidden="true" />
                        <span>
                            Preferences{customizationCount > 0 ? ` (${customizationCount})` : ''}
                        </span>
                    </PreferencesTrigger>
                </Box>
            </Box>

            {/* Open-Canvas Summary Strip */}
            <SummaryStrip
                columns={
                    isNarrow
                        ? ['minmax(0, 1fr)']
                        : showCapacityColumn
                            ? ['minmax(0, 1fr)', 'minmax(0, 1fr)', 'minmax(0, 1.15fr)', 'minmax(0, 1.15fr)']
                            : ['minmax(0, 1fr)', 'minmax(0, 1fr)', 'minmax(0, 1.2fr)']
                }
                gap={isNarrow ? 'medium' : 'none'}
            >
                {/* 1. Triage Counts */}
                <Box
                    direction="row"
                    align="baseline"
                    gap="large"
                    pad={isNarrow ? undefined : { right: 'medium' }}
                >
                    <ClickableMetric
                        type="button"
                        onClick={() => {
                            setWorldFilter('All worlds');
                            setActiveTab('wasting');
                        }}
                    >
                        <Text
                            size="xxlarge"
                            weight="normal"
                            color={groupedWastingCount > 0 ? 'accent-1' : undefined}
                            style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '38px' }}
                        >
                            {groupedWastingCount}
                        </Text>
                        <Text className="metric-label" size="xsmall" color="accent-2">
                            Wasting
                        </Text>
                    </ClickableMetric>

                    <ClickableMetric
                        type="button"
                        onClick={() => {
                            setWorldFilter('All worlds');
                            setActiveTab('ready');
                        }}
                    >
                        <Text
                            size="xxlarge"
                            weight="normal"
                            style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '38px' }}
                        >
                            {groupedReadyCount}
                        </Text>
                        <Text className="metric-label" size="xsmall" color="accent-2">
                            Ready
                        </Text>
                    </ClickableMetric>
                </Box>

                {/* 2. Next Reset */}
                <Box
                    justify="center"
                    pad={isNarrow ? undefined : { horizontal: 'medium' }}
                    border={isNarrow ? undefined : { side: 'left', color: 'grey-1' }}
                    style={{ minWidth: 0 }}
                >
                    <Text
                        size="xxlarge"
                        weight="normal"
                        style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '38px' }}
                        truncate
                    >
                        {nextResetSummary.primary}
                    </Text>
                    <Text size="xsmall" color="accent-2" truncate>
                        {nextResetSummary.label}
                    </Text>
                </Box>

                {/* 3. Library & Arcade */}
                {showCapacityColumn && (
                    <Box
                        direction="row"
                        align="end"
                        gap="large"
                        pad={isNarrow ? undefined : { horizontal: 'medium' }}
                        border={isNarrow ? undefined : { side: 'left', color: 'grey-1' }}
                        wrap
                    >
                        {showLibraryMetric && (
                            <Box style={{ minWidth: 0 }}>
                                <Box direction="row" align="baseline" gap="xsmall">
                                    <Text
                                        size="xxlarge"
                                        weight="normal"
                                        style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '38px' }}
                                    >
                                        {commaNotation(accountData.library.currentBooks)}
                                    </Text>
                                    {accountData.library.currentBooks < 20 && (
                                        <Text size="xsmall" color="accent-2" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                            +1 in {formatResetCountdown(libraryNextBookRemaining)}
                                        </Text>
                                    )}
                                </Box>
                                <Text size="xsmall" color="accent-2">
                                    Library books
                                    {accountData.library.currentBooks < 20
                                        ? ` · 20 in ${formatResetCountdown(libraryMaxRemaining)}`
                                        : ''}
                                </Text>
                            </Box>
                        )}

                        {showArcadeMetric && (
                            <Link href="/world-2/arcade" style={{ textDecoration: 'none', color: 'inherit' }}>
                                <Box>
                                    <Text
                                        size="xxlarge"
                                        weight="normal"
                                        color={arcadeCapped ? 'accent-1' : undefined}
                                        style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '38px' }}
                                    >
                                        {arcadeData.ballsToClaim}/{arcadeData.maxBalls}
                                    </Text>
                                    <Text size="xsmall" color="accent-2">
                                        Arcade balls
                                    </Text>
                                </Box>
                            </Link>
                        )}
                    </Box>
                )}

                {/* 4. Treasury & Crew */}
                <Box
                    justify="center"
                    gap="xsmall"
                    pad={isNarrow ? undefined : { left: 'medium' }}
                    border={isNarrow ? undefined : { side: 'left', color: 'grey-1' }}
                    style={{ minWidth: 0 }}
                >
                    <CoinsDisplay
                        coinMap={getCoinsArray(accountData.totalMoney)}
                        maxCoins={4}
                    />
                    {activeActivities.length > 0 && (
                        <Box direction="row" align="center" gap="small" wrap>
                            {activeActivities.map(([activity, count]) => (
                                <Box
                                    key={activity}
                                    title={`${activity}: ${count}`}
                                    direction="row"
                                    align="center"
                                    gap="xxsmall"
                                >
                                    <IconImage
                                        data={Player.getActivityIcon(AFKTypeEnum[activity as keyof typeof AFKTypeEnum])}
                                        scale={0.55}
                                    />
                                    <Text size="xsmall" color="accent-2" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                        {count}
                                    </Text>
                                </Box>
                            ))}
                        </Box>
                    )}
                </Box>
            </SummaryStrip>

            {/* Primary 2-Column Workspace */}
            <Grid
                columns={isNarrow ? ['minmax(0, 1fr)'] : ['minmax(0, 1.6fr)', 'minmax(300px, 0.85fr)']}
                gap="medium"
                align="start"
            >
                {/* Left Column: Unified Action Ledger */}
                <AlertTriageSection
                    wastingAlerts={evaluatedAlerts.wastingAlerts}
                    readyAlerts={evaluatedAlerts.readyAlerts}
                    includedCharacters={includedCharacters}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    worldFilter={worldFilter}
                    onWorldFilterChange={setWorldFilter}
                    onMuteKey={handleMuteKey}
                    onMuteRule={ruleId => handleToggleRuleMuted(ruleId, true)}
                />

                {/* Right Rail: Resets + Minibosses + Keys & Tickets */}
                <Box gap="medium">
                    <ResetLedgerSection
                        items={resetItems}
                        liveNowSeconds={liveNowSeconds}
                    />

                    {/* Minibosses */}
                    <RoundedShadowBox background="dark-1" pad="16px" gap="small">
                        <Text size="small" weight={600} style={{ color: '#ECEEF2' }}>
                            Minibosses
                        </Text>
                        <Grid columns={['minmax(0, 1fr)', 'minmax(0, 1fr)']} gap="small">
                            {accountData.miniBosses.map((miniBoss, index) => {
                                const miniBossInfo = EnemyInfo.find(enemy => enemy.id === miniBoss.bossInternalName);
                                if (!miniBossInfo) return null;
                                const maxed = miniBoss.currentCount >= miniBoss.getMaxCount();
                                const img = miniBossInfo.getImageData();
                                const scale = Math.min(0.5, 32 / Math.max(img.width || 32, img.height || 32));
                                return (
                                    <MiniBossCell
                                        key={`boss_${index}`}
                                        direction="row"
                                        align="center"
                                        gap="small"
                                    >
                                        <Box width="32px" height="32px" align="center" justify="center" flex={false}>
                                            <IconImage data={img} scale={scale} />
                                        </Box>
                                        <Box>
                                            <Text size="small" weight={500} style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '18px' }}>
                                                {miniBoss.currentCount}/{miniBoss.getMaxCount()}
                                            </Text>
                                            <Text size="xsmall" color={maxed ? 'accent-1' : 'accent-2'} style={{ lineHeight: '15px' }}>
                                                {maxed ? 'Maxed' : `+1 in ${miniBoss.daysToNext}d`}
                                            </Text>
                                        </Box>
                                    </MiniBossCell>
                                );
                            })}
                        </Grid>
                    </RoundedShadowBox>

                    {/* Keys & Tickets */}
                    {(visibleKeys.length > 0 || accountData.coloTickets.count > 0) && (
                        <RoundedShadowBox background="dark-1" pad="16px" gap="small">
                            <Text size="small" weight={600} style={{ color: '#ECEEF2' }}>
                                Keys &amp; Tickets
                            </Text>
                            <Grid columns={{ count: 'fit', size: '108px' }} gap="xsmall">
                                {visibleKeys.map(key => (
                                    <KeyTile key={key.item.internalName} toShow={key} />
                                ))}
                                <KeyItemTile $capped={false} direction="row" align="center" gap="xsmall">
                                    <Box width="24px" height="24px" align="center" justify="center" flex={false}>
                                        <IconImage data={accountData.coloTickets.getImageData()} scale={0.75} />
                                    </Box>
                                    <Box>
                                        <Text size="xsmall" weight={500} style={{ fontVariantNumeric: 'tabular-nums', lineHeight: '16px' }}>
                                            {notateNumber(accountData.coloTickets.count, 'Small')}
                                        </Text>
                                        <Text size="xsmall" color="accent-2" style={{ fontSize: '11px', lineHeight: '14px' }}>
                                            Tickets
                                        </Text>
                                    </Box>
                                </KeyItemTile>
                            </Grid>
                        </RoundedShadowBox>
                    )}
                </Box>
            </Grid>

            {configOpen && (
                <AlertConfigModal
                    accountData={theData}
                    players={players}
                    preferences={activeAlertPrefs}
                    canPersist={canPersistPreferences}
                    onSetThreshold={handleSetThreshold}
                    onTogglePlayerExcluded={handleTogglePlayerExcluded}
                    onRestoreRule={ruleId => handleToggleRuleMuted(ruleId, false)}
                    onUnmuteKey={handleUnmuteKey}
                    onResetDefaults={handleResetDefaults}
                    onClose={() => setConfigOpen(false)}
                />
            )}
        </Box>
    );
}

export default Dashboard;
