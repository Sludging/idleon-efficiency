'use client';

import { Box, Grid, Heading, ResponsiveContext, Text, ThemeType } from 'grommet';
import { Checkmark } from 'grommet-icons';
import { normalizeColor } from 'grommet/utils';
import { useContext, useState } from 'react';
import styled from 'styled-components';
import { useShallow } from 'zustand/react/shallow';
import BreakdownDisplay from '../../../components/base/BreakdownDisplay';
import ContentTabs from '../../../components/base/ContentTabs';
import DataRow from '../../../components/base/DataRow';
import IconImage from '../../../components/base/IconImage';
import RoundedShadowBox from '../../../components/base/RoundedShadowBox';
import TextAndLabel from '../../../components/base/TextAndLabel';
import { formatResetCountdown } from '../../../data/domain/alerts/resets';
import { getPlushieTierLabel, type DailyGiftPlushie, type DailyGifts as DailyGiftsDomain, type DailyGiftSet } from '../../../data/domain/dailyGifts';
import { commaNotation } from '../../../data/utility';
import useCurrentTime from '../../../lib/hooks/useCurrentTime';
import useHydrated from '../../../lib/hooks/useHydrated';
import { useAppDataStore } from '../../../lib/providers/appDataStoreProvider';

const WEEKDAY_LABELS = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];

const PlushieCardHeader = styled(Box)`
    position: relative;
    z-index: 1;
    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.18);
`;

const StatusPill = styled(Text).attrs({ size: 'xsmall', weight: 600 })<{ $tone: 'ok' | 'brand' | 'gold' | 'purple' | 'muted' }>`
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
    border-radius: 999px;
    padding: 2px 8px;
    background: ${({ $tone, theme }: { $tone: 'ok' | 'brand' | 'gold' | 'purple' | 'muted'; theme: ThemeType }) => {
        if ($tone === 'ok') return `color-mix(in srgb, ${normalizeColor('status-ok', theme)} 18%, transparent)`;
        if ($tone === 'brand') return `color-mix(in srgb, ${normalizeColor('brand', theme)} 22%, transparent)`;
        if ($tone === 'gold') return 'rgba(225, 180, 84, 0.16)';
        if ($tone === 'purple') return 'rgba(186, 128, 255, 0.18)';
        return 'rgba(255, 255, 255, 0.08)';
    }};
    color: ${({ $tone, theme }: { $tone: 'ok' | 'brand' | 'gold' | 'purple' | 'muted'; theme: ThemeType }) => {
        if ($tone === 'ok') return normalizeColor('status-ok', theme);
        if ($tone === 'brand') return normalizeColor('text', theme);
        if ($tone === 'gold') return '#ffe09a';
        if ($tone === 'purple') return '#d8b4ff';
        return normalizeColor('accent-2', theme);
    }};
`;

const CalendarDayTile = styled(Box)<{ $isToday: boolean; $claimed: boolean }>`
    border: 1px solid ${({ $isToday, $claimed, theme }: { $isToday: boolean; $claimed: boolean; theme: ThemeType }) => {
        if ($isToday) return normalizeColor('brand', theme);
        if ($claimed) return `color-mix(in srgb, ${normalizeColor('status-ok', theme)} 45%, transparent)`;
        return normalizeColor('grey-1', theme);
    }};
    border-radius: 8px;
`;

function SetBonusesPanel({ set, plushieMaxLevel }: { set: DailyGiftSet; plushieMaxLevel: number }) {
    const small = useContext(ResponsiveContext) === 'small';
    const doubleDaily = set.hasDoubleDailyBonus();

    return (
        <RoundedShadowBox background="dark-1" pad="medium" gap="small">
            <Box direction="row" justify="between" align="center" wrap gap="small">
                <Box direction="row" gap="small" align="center">
                    <IconImage data={set.getSmallGiftImageData()} scale={0.75} />
                    <Text size="small" weight="bold">{set.name} Bonuses</Text>
                </Box>
                <Box direction="row" gap="small" align="center">
                    {doubleDaily && <StatusPill $tone="gold">Moonmoon 2x Daily Active</StatusPill>}
                    <Text size="xsmall" color="accent-2">
                        {set.boardOccupiedSlots}/28 board slots
                        {set.overflowPlushieCount > 0 ? ` (+${set.overflowPlushieCount} waiting)` : ''}
                    </Text>
                </Box>
            </Box>

            <Grid columns={small ? ['flex'] : ['flex', 'flex', 'flex', 'flex']} gap="small">
                {set.data.bonuses.map(bonusMeta => {
                    const totalValue = set.getBonusTotal(bonusMeta.index);
                    const dailyGain = set.getDailyBonusGain(bonusMeta.index, plushieMaxLevel);
                    const unitSuffix = bonusMeta.formatType === 'base' ? '' : '%';
                    const breakdown = set.getBonusBreakdown(bonusMeta.index, plushieMaxLevel);

                    return (
                        <Box
                            key={bonusMeta.index}
                            background="dark-3"
                            round="xsmall"
                            pad="small"
                            gap="xsmall"
                        >
                            <Box direction="row" gap="small" align="center">
                                <IconImage data={set.getBonusImageData(bonusMeta.index)} scale={0.65} />
                                <Box style={{ minWidth: 0 }}>
                                    <Text size="xsmall" color="accent-2">{bonusMeta.label}</Text>
                                    <BreakdownDisplay
                                        breakdown={breakdown}
                                        trigger={
                                            <Text
                                                size="large"
                                                weight="bold"
                                                style={{ textDecoration: 'underline dotted', textUnderlineOffset: '4px' }}
                                            >
                                                {set.formatBonusValue(bonusMeta.index, totalValue)}
                                            </Text>
                                        }
                                    />
                                </Box>
                            </Box>
                            {dailyGain > 0 && (
                                <Text size="xsmall" color="status-ok">
                                    +{commaNotation(dailyGain)}{unitSuffix} / daily claim
                                </Text>
                            )}
                        </Box>
                    );
                })}
            </Grid>
        </RoundedShadowBox>
    );
}

function PlushieCard({
    plushie,
    set,
    dailyGifts,
}: {
    plushie: DailyGiftPlushie;
    set: DailyGiftSet;
    dailyGifts: DailyGiftsDomain;
}) {
    const maxLevel = dailyGifts.metadata?.plushieMaxLevel ?? 2;
    const owned = plushie.isOwned(0);
    const maxed = plushie.highestLevelOwned >= maxLevel;
    const nextMergeReq = owned && !maxed ? dailyGifts.getMergeRequirement(plushie.highestLevelOwned) : 0;
    const tierBadge = !owned
        ? 'Not owned'
        : maxed
            ? `${getPlushieTierLabel(plushie.highestLevelOwned)} (Max)`
            : getPlushieTierLabel(plushie.highestLevelOwned);
    const rarityColor = plushie.data.rarity === 0
        ? '#ffe09a'
        : plushie.data.rarity === 1
            ? '#d8b4ff'
            : plushie.data.rarity === 2
                ? 'status-ok'
                : 'accent-2';

    return (
        <RoundedShadowBox
            background="dark-1"
            pad="none"
            gap="none"
            overflow="hidden"
        >
            <PlushieCardHeader
                direction="row"
                align="center"
                justify="between"
                gap="small"
                background="grey-1"
                pad={{ horizontal: 'medium', vertical: 'small' }}
            >
                <Box direction="row" gap="small" align="center" style={{ minWidth: 0 }}>
                    <Box flex={false}>
                        <IconImage data={plushie.getImageData()} scale={0.68} />
                    </Box>
                    <Box style={{ minWidth: 0 }}>
                        <Text size="small" weight="bold">{plushie.data.name}</Text>
                        <Text size="xsmall" weight={600} color={rarityColor}>{plushie.rarityLabel}</Text>
                    </Box>
                </Box>
                <StatusPill $tone={maxed ? 'gold' : owned ? 'ok' : 'muted'}>
                    {tierBadge}
                </StatusPill>
            </PlushieCardHeader>

            <Box pad="medium" gap="small">
                {owned && (
                    <Box direction="row" justify="between" gap="small">
                        <Text size="xsmall" color="accent-2">
                            Copies on board: <Text size="xsmall" weight="bold">{plushie.boardCopies}</Text>
                            {plushie.overflowCopies > 0 ? ` (+${plushie.overflowCopies} waiting)` : ''}
                        </Text>
                        {!maxed && nextMergeReq > 0 && (
                            <Text size="xsmall" color="accent-2">
                                Merge: <Text size="xsmall" weight="bold">{plushie.bestMergeProgress}/{nextMergeReq}</Text>
                            </Text>
                        )}
                    </Box>
                )}
                <Box gap="xsmall">
                    {plushie.data.tiers.map(tier => {
                        const tierUnlocked = plushie.isOwned(tier.level);
                        return (
                            <Box
                                key={tier.level}
                                background="dark-3"
                                round="xsmall"
                                pad="small"
                                direction="row"
                                align="center"
                                justify="between"
                                gap="small"
                                border={tierUnlocked ? { color: 'status-ok', size: '1px' } : undefined}
                            >
                                <Box gap="xxsmall" style={{ minWidth: 0 }}>
                                    <Text size="xsmall" color="accent-2">{getPlushieTierLabel(tier.level)}</Text>
                                    <Text size="xsmall" weight={tierUnlocked ? 'bold' : 'normal'} color={tierUnlocked ? 'text' : 'accent-2'}>
                                        {set.formatPlushieTierDescription(tier)}
                                    </Text>
                                </Box>
                                {tierUnlocked && <Checkmark size="small" color="status-ok" />}
                            </Box>
                        );
                    })}
                </Box>
            </Box>
        </RoundedShadowBox>
    );
}

export default function DailyGiftsContent() {
    const hydrated = useHydrated();
    const nowMs = useCurrentTime();
    const { theData } = useAppDataStore(useShallow(state => ({
        theData: state.data.getData(),
        lastUpdated: state.lastUpdated,
    })));
    const dailyGifts = theData.get('dailyGifts') as DailyGiftsDomain | undefined;
    const small = useContext(ResponsiveContext) === 'small';
    const [activeTab, setActiveTab] = useState<string>('set-0');

    if (!hydrated || !dailyGifts) {
        return <>Loading Daily Gifts data...</>;
    }

    const availableSets = dailyGifts.getAvailableSets();
    const redeemableCodes = dailyGifts.getRedeemableCodes();
    const redeemedCodeCount = redeemableCodes.filter(code => code.redeemed).length;
    const nowSeconds = nowMs !== undefined ? Math.floor(nowMs / 1000) : dailyGifts.savedGlobalTime;
    const calendar = dailyGifts.getCalendarState(nowSeconds);
    const secondsUntilReset = Math.max(0, calendar.nextResetAtSeconds - nowSeconds);
    const plushieMaxLevel = dailyGifts.metadata?.plushieMaxLevel ?? 2;
    const daysUntilDouble = dailyGifts.getDaysUntilDoubleGift();

    const selectedSet = availableSets.find(set => `set-${set.index}` === activeTab) ?? availableSets[0];

    const tabOptions = [
        ...availableSets.map(set => ({ value: `set-${set.index}`, label: set.name })),
        { value: 'codes', label: `Gift Codes (${redeemedCodeCount}/${redeemableCodes.length})` },
    ];

    return (
        <Box gap="medium">
            <Heading level="2" size="medium" margin={{ top: 'medium', bottom: 'xsmall' }} style={{ fontWeight: 'normal' }}>
                Daily Gifts &amp; Plushies
            </Heading>

            <Grid
                columns={small ? ['minmax(0, 1fr)'] : ['minmax(0, 1fr)', 'minmax(0, 1fr)']}
                gap={small ? 'medium' : undefined}
                pad={{ vertical: 'small' }}
                fill
            >
                <Box gap="small" pad={small ? undefined : { right: 'medium' }} style={{ minWidth: 0 }}>
                    <Box direction="row" gap="xsmall" align="center">
                        <IconImage data={{ location: 'DG_GiftSmall0', width: 41, height: 32 }} scale={0.7} />
                        <Text size="small">Daily Claim</Text>
                    </Box>
                    <Box direction="row" wrap gap="medium" style={{ alignItems: 'baseline' }}>
                        <Box>
                            <Text size="xxlarge" weight="normal" color={calendar.claimedToday ? 'status-ok' : 'brand'}>
                                {calendar.claimedToday ? 'Claimed' : 'Available'}
                            </Text>
                            <Text size="xsmall" color="accent-2">
                                Resets in {formatResetCountdown(secondsUntilReset)} (08:00 UTC)
                            </Text>
                        </Box>
                    </Box>
                </Box>

                <Box
                    gap="small"
                    pad={small ? undefined : { left: 'medium' }}
                    border={small ? undefined : { side: 'left', color: 'grey-1' }}
                    style={{ minWidth: 0 }}
                >
                    <Text size="small">Claims &amp; Queue</Text>
                    <Box direction="row" wrap gap="medium" style={{ alignItems: 'baseline' }}>
                        <TextAndLabel
                            label="Days claimed"
                            text={commaNotation(dailyGifts.claimedDaysTotal)}
                            textSize="large"
                            labelSize="xsmall"
                        />
                        <TextAndLabel
                            label="Next double gift"
                            text={daysUntilDouble === 1 ? 'Next claim' : `In ${daysUntilDouble} claims`}
                            textSize="large"
                            labelSize="xsmall"
                        />
                        <TextAndLabel
                            label="Unopened boxes"
                            text={commaNotation(dailyGifts.unopenedGifts.length)}
                            textSize="large"
                            labelSize="xsmall"
                            textColor={dailyGifts.unopenedGifts.length > 0 ? 'status-ok' : undefined}
                        />
                    </Box>
                </Box>
            </Grid>

            <RoundedShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" justify="between" align="center" wrap gap="small">
                    <Text size="small" weight="bold">Weekly Calendar</Text>
                    <Text size="xsmall" color="accent-2">
                        Every 3rd claimed day grants Double Gifts.
                        {!calendar.isCurrentWeek ? ' New week started since last save.' : ''}
                    </Text>
                </Box>
                <Grid columns={small ? ['flex', 'flex'] : ['flex', 'flex', 'flex', 'flex', 'flex', 'flex', 'flex']} gap="small">
                    {calendar.weekClaims.map((claimed, dayIndex) => {
                        const isToday = dayIndex === calendar.todayIndex;
                        const isPast = dayIndex < calendar.todayIndex;
                        const statusText = claimed ? 'Claimed' : isToday ? 'Today' : isPast ? 'Missed' : 'Upcoming';
                        return (
                            <CalendarDayTile
                                key={dayIndex}
                                $isToday={isToday}
                                $claimed={claimed}
                                background="dark-3"
                                pad="small"
                                align="center"
                                gap="xxsmall"
                                style={{ opacity: !claimed && !isToday && !isPast ? 0.65 : 1 }}
                            >
                                <Text size="xsmall" color={isToday ? 'text' : 'accent-2'} weight={isToday ? 'bold' : 'normal'}>
                                    {WEEKDAY_LABELS[dayIndex]}
                                </Text>
                                <Text size="xsmall" weight="bold" color={claimed ? 'status-ok' : isToday ? 'brand' : 'accent-2'}>
                                    {statusText}
                                </Text>
                            </CalendarDayTile>
                        );
                    })}
                </Grid>

                {(dailyGifts.unopenedGifts.length > 0 || dailyGifts.unclaimedEquipment.length > 0) && (
                    <Box direction="row" wrap gap="medium" pad={{ top: 'xsmall' }} border={{ side: 'top', color: 'grey-1' }}>
                        {dailyGifts.unopenedGifts.length > 0 && (
                            <Box direction="row" gap="small" align="center">
                                <IconImage data={{ location: 'DG_GiftSmall0', width: 41, height: 32 }} scale={0.65} />
                                <Text size="xsmall">
                                    Unopened gift boxes: <Text size="xsmall" weight="bold">{dailyGifts.unopenedGifts.length}</Text>{' '}
                                    ({dailyGifts.unopenedGifts.reduce((sum, box) => sum + box.rolls, 0)} total rolls)
                                </Text>
                            </Box>
                        )}
                        {dailyGifts.unclaimedEquipment.length > 0 && (
                            <Box direction="row" gap="small" align="center" wrap>
                                <Text size="xsmall" color="accent-2">Unclaimed equipment:</Text>
                                {dailyGifts.unclaimedEquipment.map((item, idx) => (
                                    <Box key={`${item.internalName}-${idx}`} direction="row" gap="xxsmall" align="center">
                                        <IconImage data={item.getImageData()} scale={0.55} />
                                        <Text size="xsmall">{item.displayName}</Text>
                                    </Box>
                                ))}
                            </Box>
                        )}
                    </Box>
                )}
            </RoundedShadowBox>

            <ContentTabs<string>
                options={tabOptions}
                value={activeTab}
                onChange={setActiveTab}
            />

            {activeTab === 'codes' ? (
                <Box gap="small">
                    {redeemableCodes.map(code => (
                        <DataRow
                            key={code.index}
                            opacity={code.redeemed ? 0.72 : 1}
                            columns={['minmax(0, 20fr)', 'minmax(0, 60fr)', 'minmax(0, 20fr)']}
                            fields={[
                                { key: 'code', kind: 'identity', name: code.data.code },
                                { key: 'reward', kind: 'text', label: 'Reward', value: code.data.description, role: 'description' },
                                {
                                    key: 'status',
                                    kind: 'content',
                                    label: 'Status',
                                    content: (
                                        <Box align="start">
                                            <StatusPill $tone={code.redeemed ? 'ok' : 'brand'}>
                                                {code.redeemed ? 'Redeemed' : 'Available'}
                                            </StatusPill>
                                        </Box>
                                    ),
                                },
                            ]}
                        />
                    ))}
                </Box>
            ) : selectedSet ? (
                <Box gap="medium">
                    <SetBonusesPanel set={selectedSet} plushieMaxLevel={plushieMaxLevel} />
                    <Grid columns={small ? ['flex'] : { count: 'fit', size: '255px' }} gap="small">
                        {selectedSet.plushies.map(plushie => (
                            <PlushieCard
                                key={plushie.index}
                                plushie={plushie}
                                set={selectedSet}
                                dailyGifts={dailyGifts}
                            />
                        ))}
                    </Grid>
                </Box>
            ) : null}
        </Box>
    );
}
