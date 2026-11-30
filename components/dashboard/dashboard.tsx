'use client'

import { useContext, useMemo, useState } from 'react';
import { Box, Grid, Heading, ResponsiveContext, Text } from 'grommet';
import { Configure } from 'grommet-icons';
import styled from 'styled-components';
import { useShallow } from 'zustand/react/shallow';
import { Account, Key } from '../../data/domain/account';
import {
    cloneDefaultAlertPreferences,
    deriveResetLedger,
    evaluateAlerts,
    formatResetCountdown,
    type AlertPreferences,
} from '../../data/domain/alerts';
import { EnemyInfo } from '../../data/domain/enemies';
import { AFKTypeEnum } from '../../data/domain/enum/aFKTypeEnum';
import { Player } from '../../data/domain/player';
import { Arcade } from '../../data/domain/world-2/arcade';
import { getCoinsArray, notateNumber } from '../../data/utility';
import useCurrentTime from '../../lib/hooks/useCurrentTime';
import { useAppDataStore } from '../../lib/providers/appDataStoreProvider';
import {
    useActiveAccountScope,
    useUserPreferencesStore,
} from '../../lib/providers/userPreferencesStoreProvider';
import { DataStatus } from '../../lib/stores/appDataStore';
import IconImage from '../base/IconImage';
import ShadowBox from '../base/ShadowBox';
import SmallButton from '../base/SmallButton';
import TextAndLabel from '../base/TextAndLabel';
import TipDisplay from '../base/TipDisplay';
import CoinsDisplay from '../coinsDisplay';
import AlertConfigModal from './AlertConfigModal';
import AlertTriageSection from './AlertTriageSection';
import ResetLedgerSection from './ResetLedgerSection';

const SummaryPill = styled(Box)<{ $tone: 'wasting' | 'ready' | 'reset' }>`
    padding: 3px 10px;
    border-radius: 4px;
    border: 1px solid ${props => {
        if (props.$tone === 'wasting') return 'rgba(255, 62, 130, 0.35)';
        if (props.$tone === 'ready') return 'rgba(3, 118, 227, 0.4)';
        return 'rgba(255, 193, 66, 0.35)';
    }};
    background: ${props => {
        if (props.$tone === 'wasting') return 'rgba(255, 62, 130, 0.12)';
        if (props.$tone === 'ready') return 'rgba(3, 118, 227, 0.14)';
        return 'rgba(255, 193, 66, 0.12)';
    }};
`;

const SectionHeader = styled(Box)`
    position: relative;
    z-index: 1;
    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.18);
`;

function KeyDisplay({ toShow }: { toShow: Key }) {
    const capped = toShow.amountPerDay > 0 && toShow.daysSincePickup >= 3;
    return (
        <Box style={{ opacity: toShow.item.count === 0 ? 0.45 : 1 }}>
            <TipDisplay
                visibility={toShow.amountPerDay === 0 ? 'none' : ''}
                heading={`${toShow.item.displayName} (${toShow.keysAvailableForPickup()} ready to pick up)`}
                body={
                    <Box gap="xsmall">
                        <Box direction="row" gap="small">
                            <TextAndLabel
                                label="Characters per day"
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
                <Box
                    direction="row"
                    border={{ color: capped ? 'accent-1' : 'grey-1' }}
                    background="accent-4"
                    pad={{ horizontal: 'small', vertical: 'xsmall' }}
                    align="center"
                    gap="xsmall"
                    round="4px"
                >
                    <IconImage
                        data={toShow.item.getImageData()}
                        scale={toShow.item.getImageData().width > 36 ? 0.5 : 0.85}
                    />
                    <Box>
                        <Text size="xsmall" weight={500}>
                            {notateNumber(toShow.item.count, 'Small')}
                        </Text>
                        {toShow.amountPerDay > 0 && (
                            <Text color={capped ? 'accent-1' : 'accent-2'} size="xsmall">
                                +{toShow.keysAvailableForPickup()}
                            </Text>
                        )}
                    </Box>
                </Box>
            </TipDisplay>
        </Box>
    );
}

function ActivityDisplay({ activity, count }: { activity: AFKTypeEnum; count: number }) {
    return (
        <Box
            direction="row"
            gap="xxsmall"
            align="center"
            background="accent-4"
            border={{ color: 'grey-1' }}
            round="4px"
            pad={{ horizontal: 'small', vertical: 'xsmall' }}
            title={activity}
        >
            <IconImage data={Player.getActivityIcon(activity)} scale={0.75} />
            <Text size="xsmall" weight="bold">
                {count}
            </Text>
        </Box>
    );
}

function Dashboard() {
    const size = useContext(ResponsiveContext);
    const currentTimeMs = useCurrentTime();
    const liveNowSeconds = currentTimeMs !== undefined ? Math.floor(currentTimeMs / 1000) : undefined;

    const { theData, dataStatus, lastUpdated } = useAppDataStore(
        useShallow((state) => ({
            theData: state.data.getData(),
            dataStatus: state.dataStatus,
            lastUpdated: state.lastUpdated,
        })),
    );
    const accountScope = useActiveAccountScope();
    const canPersistPreferences = dataStatus !== DataStatus.StaticData && accountScope !== null;

    const {
        storedAlertPrefs,
        setAlertRuleMuted,
        setAlertKeyMuted,
        setAlertPlayerExcluded,
        setAlertThreshold,
        setHideInfoTier,
        resetAlertPreferences,
    } = useUserPreferencesStore(
        useShallow((state) => ({
            storedAlertPrefs: accountScope ? state.byAccount[accountScope]?.alerts : undefined,
            setAlertRuleMuted: state.setAlertRuleMuted,
            setAlertKeyMuted: state.setAlertKeyMuted,
            setAlertPlayerExcluded: state.setAlertPlayerExcluded,
            setAlertThreshold: state.setAlertThreshold,
            setHideInfoTier: state.setHideInfoTier,
            resetAlertPreferences: state.resetAlertPreferences,
        })),
    );

    // Ephemeral session-only preferences used exclusively on public profiles (zero storage writes).
    const [ephemeralPrefs, setEphemeralPrefs] = useState<AlertPreferences>(() => cloneDefaultAlertPreferences());
    const [configOpen, setConfigOpen] = useState(false);

    const activeAlertPrefs = useMemo(
        () => (canPersistPreferences ? (storedAlertPrefs ?? cloneDefaultAlertPreferences()) : ephemeralPrefs),
        [canPersistPreferences, storedAlertPrefs, ephemeralPrefs],
    );

    const accountData = theData.get('account') as Account | undefined;
    const players = (theData.get('players') as Player[] | undefined) ?? [];

    const evaluatedAlerts = useMemo(
        () => evaluateAlerts(theData, activeAlertPrefs),
        [theData, lastUpdated, activeAlertPrefs],
    );

    const resetItems = useMemo(
        () => deriveResetLedger(theData, liveNowSeconds),
        [theData, lastUpdated, liveNowSeconds],
    );

    if (!accountData) {
        return null;
    }

    const handleToggleRuleMuted = (ruleId: string, muted: boolean) => {
        if (canPersistPreferences) {
            setAlertRuleMuted(accountScope, ruleId, muted);
            return;
        }
        setEphemeralPrefs(prev => {
            const next = new Set(prev.mutedRuleIds);
            if (muted) next.add(ruleId);
            else next.delete(ruleId);
            return { ...prev, mutedRuleIds: Array.from(next) };
        });
    };

    const handleMuteKey = (dedupeKey: string) => {
        if (canPersistPreferences) {
            setAlertKeyMuted(accountScope, dedupeKey, true);
            return;
        }
        setEphemeralPrefs(prev => {
            const next = new Set(prev.mutedAlertKeys);
            next.add(dedupeKey);
            return { ...prev, mutedAlertKeys: Array.from(next) };
        });
    };

    const handleUnmuteKey = (dedupeKey: string) => {
        if (canPersistPreferences) {
            setAlertKeyMuted(accountScope, dedupeKey, false);
            return;
        }
        setEphemeralPrefs(prev => ({
            ...prev,
            mutedAlertKeys: prev.mutedAlertKeys.filter(key => key !== dedupeKey),
        }));
    };

    const handleSetThreshold = (ruleId: string, value: number | undefined) => {
        if (canPersistPreferences) {
            setAlertThreshold(accountScope, ruleId, value);
            return;
        }
        setEphemeralPrefs(prev => {
            const thresholds = { ...prev.thresholds };
            if (value === undefined || !Number.isFinite(value)) {
                delete thresholds[ruleId];
            } else {
                thresholds[ruleId] = value;
            }
            return { ...prev, thresholds };
        });
    };

    const handleTogglePlayerExcluded = (playerId: number, excluded: boolean) => {
        if (canPersistPreferences) {
            setAlertPlayerExcluded(accountScope, playerId, excluded);
            return;
        }
        setEphemeralPrefs(prev => {
            const next = new Set(prev.excludedPlayerIds);
            if (excluded) next.add(playerId);
            else next.delete(playerId);
            return { ...prev, excludedPlayerIds: Array.from(next) };
        });
    };

    const handleToggleHideInfoTier = (hide: boolean) => {
        if (canPersistPreferences) {
            setHideInfoTier(accountScope, hide);
            return;
        }
        setEphemeralPrefs(prev => ({ ...prev, hideInfoTier: hide }));
    };

    const handleResetDefaults = () => {
        if (canPersistPreferences) {
            resetAlertPreferences(accountScope);
            return;
        }
        setEphemeralPrefs(cloneDefaultAlertPreferences());
    };

    const customizationCount =
        activeAlertPrefs.mutedRuleIds.length
        + activeAlertPrefs.mutedAlertKeys.length
        + activeAlertPrefs.excludedPlayerIds.length
        + Object.keys(activeAlertPrefs.thresholds).length
        + (activeAlertPrefs.hideInfoTier ? 1 : 0);

    const pendingResetsCount = resetItems.filter(item => item.status === 'pending' || item.status === 'capped').length;

    const libraryCalculatedAtSeconds = accountData.library.calculatedAtMs > 0
        ? Math.floor(accountData.library.calculatedAtMs / 1000)
        : Math.floor(lastUpdated.getTime() / 1000);
    const elapsedSinceLibraryCalcSeconds = liveNowSeconds !== undefined
        ? Math.max(0, liveNowSeconds - libraryCalculatedAtSeconds)
        : 0;
    const nextBookSeconds = Math.max(0, accountData.library.secondsToNextCheckout - elapsedSinceLibraryCalcSeconds);
    const maxBookSeconds = Math.max(0, accountData.library.secondsToMaxCheckout - elapsedSinceLibraryCalcSeconds);

    const mainColumns = size === 'small' ? ['100%'] : ['flex', '420px'];

    return (
        <Box
            width={{ max: '1440px' }}
            pad={{ left: 'large', right: 'large', bottom: 'medium' }}
            fill
            margin={{ left: 'auto', right: 'auto' }}
            gap="medium"
        >
            {/* Header & Live Triage Summary */}
            <Box direction="row" align="center" justify="between" wrap gap="small">
                <Box direction="row" align="center" gap="medium" wrap>
                    <Heading margin="none" level="2" size="medium" style={{ fontWeight: 'normal' }}>
                        Dashboard
                    </Heading>
                    <Box direction="row" align="center" gap="xsmall" wrap>
                        <SummaryPill $tone="wasting" direction="row" align="center" gap="xxsmall">
                            <Text size="xsmall" color="accent-2">Wasting</Text>
                            <Text size="xsmall" weight="bold" color="#FF3E82">
                                {evaluatedAlerts.wastingAlerts.length}
                            </Text>
                        </SummaryPill>
                        <SummaryPill $tone="ready" direction="row" align="center" gap="xxsmall">
                            <Text size="xsmall" color="accent-2">Ready</Text>
                            <Text size="xsmall" weight="bold" color="#7BC0FF">
                                {evaluatedAlerts.readyAlerts.length}
                            </Text>
                        </SummaryPill>
                        <SummaryPill $tone="reset" direction="row" align="center" gap="xxsmall">
                            <Text size="xsmall" color="accent-2">Resets</Text>
                            <Text size="xsmall" weight="bold" color="gold-1">
                                {pendingResetsCount} pending
                            </Text>
                        </SummaryPill>
                    </Box>
                </Box>

                <Box direction="row" align="center" gap="small">
                    {!canPersistPreferences && (
                        <Text size="xsmall" color="accent-2">
                            Public profile (read-only storage)
                        </Text>
                    )}
                    <SmallButton
                        secondary
                        color="brand"
                        icon={<Configure size="14px" />}
                        label={customizationCount > 0 ? `Configure (${customizationCount})` : 'Configure'}
                        onClick={() => setConfigOpen(true)}
                    />
                </Box>
            </Box>

            {/* Compact Account Snapshot Strip */}
            <ShadowBox background="dark-1" border={{ color: 'grey-1' }} pad="small">
                <Box direction="row" align="center" justify="between" gap="medium" wrap>
                    <Box direction="row" align="center" gap="xsmall" wrap>
                        {accountData.keys.map((key, index) => (
                            <KeyDisplay key={`key_${index}`} toShow={key} />
                        ))}
                        <Box
                            direction="row"
                            border={{ color: 'grey-1' }}
                            background="accent-4"
                            pad={{ horizontal: 'small', vertical: 'xsmall' }}
                            align="center"
                            gap="xsmall"
                            round="4px"
                        >
                            <IconImage
                                data={accountData.coloTickets.getImageData()}
                                scale={accountData.coloTickets.getImageData().width > 36 ? 0.5 : 0.85}
                            />
                            <Text size="xsmall" weight={500}>
                                {notateNumber(accountData.coloTickets.count, 'Small')}
                            </Text>
                        </Box>
                        <Box
                            direction="row"
                            border={{
                                color: accountData.arcadeMaxBalls > 0 && accountData.arcadeBallsToClaim >= accountData.arcadeMaxBalls
                                    ? 'accent-1'
                                    : 'grey-1',
                            }}
                            background="accent-4"
                            pad={{ horizontal: 'small', vertical: 'xsmall' }}
                            align="center"
                            gap="xsmall"
                            round="4px"
                        >
                            <IconImage data={Arcade.silverBallImageData()} scale={0.85} />
                            <Text size="xsmall" weight={500}>
                                {accountData.arcadeBallsToClaim}/{accountData.arcadeMaxBalls}
                            </Text>
                        </Box>
                    </Box>

                    <Box direction="row" align="center" gap="medium" wrap>
                        <Box>
                            <CoinsDisplay coinMap={getCoinsArray(accountData.totalMoney)} maxCoins={4} />
                        </Box>
                        <Box direction="row" align="center" gap="xsmall" wrap>
                            {Object.entries(accountData.activity).map(([activity, count]) => {
                                if (count === 0) return null;
                                return (
                                    <ActivityDisplay
                                        key={activity}
                                        activity={AFKTypeEnum[activity as keyof typeof AFKTypeEnum]}
                                        count={count}
                                    />
                                );
                            })}
                        </Box>
                    </Box>
                </Box>
            </ShadowBox>

            {/* Signal-First 3-Tier Triage Ledger */}
            <Grid columns={mainColumns} gap="medium" align="start">
                {/* Left Column: Tier 1 (Wasting / Blocking) + Tier 2 (Ready to Act / Unspent) */}
                <Box gap="medium">
                    <AlertTriageSection
                        tier="wasting"
                        title="Wasting / Blocking Progress"
                        subtitle="Hard caps, starving production, and setup leaks"
                        emptyText="Nothing is currently capped, starving, or blocked."
                        alerts={evaluatedAlerts.wastingAlerts}
                        onMuteKey={handleMuteKey}
                    />

                    <AlertTriageSection
                        tier="ready"
                        title="Ready to Act / Unspent"
                        subtitle="Claimable progress, unspent points, and ready upgrades"
                        emptyText="No pending claims or unspent points right now."
                        alerts={evaluatedAlerts.readyAlerts}
                        onMuteKey={handleMuteKey}
                    />
                </Box>

                {/* Right Column: Tier 3 (Daily & Weekly Resets) + Library & Minibosses */}
                <Box gap="medium">
                    <ResetLedgerSection
                        items={resetItems}
                        liveNowSeconds={liveNowSeconds}
                    />

                    <ShadowBox background="dark-1" border={{ color: 'grey-1' }} overflow="hidden">
                        <SectionHeader
                            background="grey-1"
                            pad={{ horizontal: 'medium', vertical: 'small' }}
                            direction="row"
                            align="center"
                            justify="between"
                        >
                            <Text size="small" weight="bold">Library &amp; Minibosses</Text>
                            <Text size="xsmall" color="accent-2">Timers</Text>
                        </SectionHeader>

                        <Box pad="medium" gap="small">
                            {/* Library */}
                            <Box
                                direction="row"
                                align="center"
                                gap="medium"
                                pad={{ bottom: 'small' }}
                                border={{ side: 'bottom', color: 'grey-1' }}
                                wrap
                            >
                                <IconImage data={accountData.library.getImageData()} scale={0.85} />
                                <TextAndLabel
                                    label="Books"
                                    text={accountData.library.currentBooks.toString()}
                                />
                                <TextAndLabel
                                    label="Next book"
                                    text={liveNowSeconds === undefined ? '--' : formatResetCountdown(nextBookSeconds)}
                                />
                                {accountData.library.currentBooks < 20 && (
                                    <TextAndLabel
                                        label="Time to 20"
                                        text={liveNowSeconds === undefined ? '--' : formatResetCountdown(maxBookSeconds)}
                                    />
                                )}
                            </Box>

                            {/* Minibosses */}
                            <Box direction="row" gap="xsmall" wrap>
                                {accountData.miniBosses.map((miniBoss, index) => {
                                    const miniBossInfo = EnemyInfo.find(enemy => enemy.id === miniBoss.bossInternalName);
                                    if (!miniBossInfo) return null;
                                    const maxed = miniBoss.currentCount >= miniBoss.getMaxCount();
                                    return (
                                        <Box
                                            key={`boss_${index}`}
                                            background="dark-3"
                                            border={{ color: maxed ? 'accent-1' : 'grey-1' }}
                                            round="4px"
                                            pad={{ horizontal: 'small', vertical: 'xsmall' }}
                                            direction="row"
                                            align="center"
                                            gap="xsmall"
                                        >
                                            <IconImage data={miniBossInfo.getImageData()} scale={0.45} />
                                            <Box>
                                                <Text size="xsmall" weight="bold">
                                                    {miniBoss.currentCount}/{miniBoss.getMaxCount()}
                                                </Text>
                                                <Text size="xsmall" color={maxed ? 'accent-1' : 'accent-2'}>
                                                    {maxed ? 'Maxed' : `+1 in ${miniBoss.daysToNext}d`}
                                                </Text>
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Box>
                        </Box>
                    </ShadowBox>
                </Box>
            </Grid>

            {configOpen && (
                <AlertConfigModal
                    accountData={theData}
                    players={players}
                    preferences={activeAlertPrefs}
                    canPersist={canPersistPreferences}
                    onToggleRuleMuted={handleToggleRuleMuted}
                    onSetThreshold={handleSetThreshold}
                    onTogglePlayerExcluded={handleTogglePlayerExcluded}
                    onUnmuteKey={handleUnmuteKey}
                    onToggleHideInfoTier={handleToggleHideInfoTier}
                    onResetDefaults={handleResetDefaults}
                    onClose={() => setConfigOpen(false)}
                />
            )}
        </Box>
    );
}

export default Dashboard;
