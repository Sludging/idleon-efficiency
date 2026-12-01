"use client"

import { Box, Button, Layer, Text, TextInput } from "grommet";
import { Close } from "grommet-icons";
import { useCallback, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import styled from "styled-components";
import {
    flattenTransparentContributors,
    getContributorSystemLabel,
    groupBreakdownForDisplay,
    partitionContributorsForDisplay,
    stripRedundantSystemPrefix,
    type BreakdownContributor,
    type DisplayBreakdownGroup,
    type StatBreakdown,
} from "../../data/domain/base/statBreakdown";
import { commaNotation, notateNumber } from "../../data/utility";
import { ComponentAndLabel } from "./TextAndLabel";
import TipDisplay, { TipDirection } from "./TipDisplay";

export interface BreakdownExtraSection {
    readonly heading: string;
    readonly contributors: readonly BreakdownContributor[];
    readonly preserveOrder?: boolean;
}

export interface BreakdownDisplayProps {
    breakdown: StatBreakdown;
    /**
     * - `'auto'` (default): compact non-scrolling hover tooltip when <= 12 visible rows;
     *   non-scrolling pool-summary tooltip + click-to-open dialog when > 12 rows.
     * - `'tooltip'`: always render full breakdown in a hover tooltip.
     * - `'dialog'`: always use summary hover tooltip + click-to-open breakdown dialog.
     * - `'inline'`: render breakdown rows directly inline.
     */
    mode?: 'auto' | 'tooltip' | 'dialog' | 'inline';
    trigger?: ReactNode;
    labelSize?: string;
    textSize?: string;
    direction?: TipDirection;
    showInactive?: boolean;
    formatDisplayValue?: (breakdown: StatBreakdown) => string;
    extraSections?: readonly BreakdownExtraSection[];
}

type SourceFilterMode = 'active' | 'unlockable' | 'all';

const COMPACT_TOOLTIP_MAX_ROWS = 12;

const ScrollableLedgerBody = styled(Box)`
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
        background-color: #6B747F;
        border-radius: 4px;
    }
    &::-webkit-scrollbar-thumb:hover {
        background-color: #BEC2CC;
    }
`;

export function formatBreakdownValue(breakdown: StatBreakdown): string {
    const prefix = breakdown.prefix ?? '';
    const suffix = breakdown.suffix ?? '';

    switch (breakdown.format) {
        case 'multiplier':
            return `${prefix}${notateNumber(breakdown.value, "MultiplierInfo").replace("#", "")}${suffix || 'x'}`;
        case 'percent':
            return `${prefix}${notateNumber(breakdown.value, "Smaller")}${suffix || '%'}`;
        case 'inverse':
            return `${prefix || '1 in '}${commaNotation(breakdown.value)}${suffix}`;
        case 'ratePerHour':
            return `${prefix}${notateNumber(breakdown.value, "Smaller")}${suffix || '/HR'}`;
        default:
            return `${prefix}${notateNumber(breakdown.value, "Smaller")}${suffix}`;
    }
}

function formatContributorAmount(
    operation: BreakdownContributor['operation'],
    value: number,
    breakdownFormat?: StatBreakdown['format'],
): string {
    switch (operation) {
        case 'multiply':
            return `×${notateNumber(value, "Smaller")}`;
        case 'addPercent':
            return `${value >= 0 ? '+' : ''}${notateNumber(value, "Smaller")}%`;
        case 'addFlat':
            return `${value >= 0 ? '+' : ''}${notateNumber(value, "Smaller")}`;
        case 'base':
            if (breakdownFormat === 'inverse' && value > 0 && value < 1) {
                return `1 in ${commaNotation(Math.round(1 / value))}`;
            }
            return notateNumber(value, "Smaller");
    }
}

function formatCapValue(operation: BreakdownContributor['operation'], cap: number): string {
    if (operation === 'multiply') {
        return `×${notateNumber(cap, "Smaller")}`;
    }
    if (operation === 'addPercent') {
        return `+${notateNumber(cap, "Smaller")}%`;
    }
    if (operation === 'addFlat') {
        return `+${notateNumber(cap, "Smaller")}`;
    }
    return notateNumber(cap, "Smaller");
}

function hasActionableInactiveValue(contributor: BreakdownContributor): boolean {
    if (contributor.potentialValue !== undefined || contributor.cap !== undefined) {
        return true;
    }
    if (contributor.components && contributor.components.length > 0) {
        return flattenTransparentContributors(contributor.components).some(
            child => child.active || hasActionableInactiveValue(child),
        );
    }
    return false;
}

function contributorCategoryRank(contributor: BreakdownContributor): 0 | 1 | 2 {
    if (contributor.active) return 0;
    if (hasActionableInactiveValue(contributor)) return 1;
    return 2;
}

function filterContributors(
    contributors: readonly BreakdownContributor[],
    filterMode: SourceFilterMode,
    searchQuery: string,
): BreakdownContributor[] {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const matchesSearch = (contributor: BreakdownContributor): boolean => {
        if (!normalizedQuery) return true;
        if (contributor.label.toLowerCase().includes(normalizedQuery)) return true;
        if (getContributorSystemLabel(contributor).toLowerCase().includes(normalizedQuery)) return true;
        if (contributor.gate?.toLowerCase().includes(normalizedQuery)) return true;
        if (contributor.components && contributor.components.length > 0) {
            return flattenTransparentContributors(contributor.components).some(matchesSearch);
        }
        return false;
    };

    return contributors.filter(contributor => {
        if (!matchesSearch(contributor)) return false;
        const rank = contributorCategoryRank(contributor);
        if (filterMode === 'active') return rank === 0;
        if (filterMode === 'unlockable') return rank <= 1;
        return true;
    });
}

function summarizeSourceCounts(
    groups: readonly DisplayBreakdownGroup[],
    extraSections?: readonly BreakdownExtraSection[],
): { activeCount: number; unlockableCount: number; zeroCount: number; totalCount: number } {
    let activeCount = 0;
    let unlockableCount = 0;
    let zeroCount = 0;

    const tally = (list: readonly BreakdownContributor[]) => {
        for (const contributor of list) {
            const rank = contributorCategoryRank(contributor);
            if (rank === 0) activeCount += 1;
            else if (rank === 1) unlockableCount += 1;
            else zeroCount += 1;
        }
    };

    for (const group of groups) {
        tally(group.contributors);
    }
    if (extraSections) {
        for (const section of extraSections) {
            tally(flattenTransparentContributors(section.contributors));
        }
    }

    return {
        activeCount,
        unlockableCount,
        zeroCount,
        totalCount: activeCount + unlockableCount + zeroCount,
    };
}

function ContributorRow({
    contributor,
    depth = 0,
    layout = 'compact',
    breakdownFormat,
    filterMode = 'unlockable',
    labelOverride,
}: {
    contributor: BreakdownContributor;
    depth?: number;
    layout?: 'compact' | 'ledger';
    breakdownFormat?: StatBreakdown['format'];
    filterMode?: SourceFilterMode;
    labelOverride?: string;
}) {
    const isInactive = !contributor.active;
    const showingCapAsValue = isInactive && contributor.potentialValue === undefined && contributor.cap !== undefined;

    const valueText = isInactive && contributor.potentialValue !== undefined
        ? formatContributorAmount(contributor.operation, contributor.potentialValue, breakdownFormat)
        : showingCapAsValue
            ? `Up to ${formatCapValue(contributor.operation, contributor.cap!)}`
            : formatContributorAmount(contributor.operation, contributor.currentValue, breakdownFormat);

    const metaParts: string[] = [];
    if (contributor.cap !== undefined && !showingCapAsValue) {
        metaParts.push(`Cap: ${formatCapValue(contributor.operation, contributor.cap)}`);
    }
    if (contributor.gate) {
        metaParts.push(contributor.gate);
    }
    const metaSuffix = metaParts.length > 0 ? ` · ${metaParts.join(' · ')}` : '';
    const displayLabel = labelOverride ?? contributor.label;

    const visibleChildren = useMemo(() => {
        if (!contributor.components || contributor.components.length === 0) {
            return [];
        }
        const filtered = filterContributors(flattenTransparentContributors(contributor.components), filterMode, '');
        const partitioned = partitionContributorsForDisplay(filtered, false);
        return [...partitioned.active, ...partitioned.inactive];
    }, [contributor.components, filterMode]);

    if (layout === 'ledger') {
        return (
            <Box flex={false} gap="xxsmall">
                <Box
                    direction="row"
                    justify="between"
                    align="baseline"
                    gap="medium"
                    pad={{ left: depth > 0 ? 'medium' : 'none', vertical: '2px' }}
                    data-breakdown-contributor={contributor.id}
                    style={{ opacity: isInactive ? 0.58 : 1 }}
                >
                    <Text size="xsmall" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                        {displayLabel}
                        {metaSuffix && (
                            <Text size="xsmall" color="accent-2">{metaSuffix}</Text>
                        )}
                    </Text>
                    <Text
                        size="xsmall"
                        weight={contributor.active ? 500 : 400}
                        style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                    >
                        {valueText}
                    </Text>
                </Box>
                {visibleChildren.length > 0 && (
                    <Box flex={false} gap="xxsmall">
                        {visibleChildren.map(child => (
                            <ContributorRow
                                key={child.id}
                                contributor={child}
                                depth={depth + 1}
                                layout="ledger"
                                breakdownFormat={breakdownFormat}
                                filterMode={filterMode}
                            />
                        ))}
                    </Box>
                )}
            </Box>
        );
    }

    return (
        <Box flex={false} pad={depth > 0 ? { left: 'small' } : undefined} gap="xxsmall">
            <Text
                size="xsmall"
                data-breakdown-contributor={contributor.id}
                style={{ opacity: isInactive ? 0.6 : 1 }}
            >
                {displayLabel}: {valueText}{metaSuffix}
            </Text>
            {visibleChildren.length > 0 && (
                <Box flex={false} gap="xxsmall">
                    {visibleChildren.map(child => (
                        <ContributorRow
                            key={child.id}
                            contributor={child}
                            depth={depth + 1}
                            layout="compact"
                            breakdownFormat={breakdownFormat}
                            filterMode={filterMode}
                        />
                    ))}
                </Box>
            )}
        </Box>
    );
}

function ContributorList({
    contributors,
    preserveOrder,
    breakdownFormat,
    filterMode,
    layout,
}: {
    contributors: readonly BreakdownContributor[];
    preserveOrder: boolean;
    breakdownFormat: StatBreakdown['format'];
    filterMode: SourceFilterMode;
    layout: 'compact' | 'ledger';
}) {
    if (preserveOrder) {
        return (
            <>
                {contributors.map(contributor => (
                    <ContributorRow
                        key={contributor.id}
                        contributor={contributor}
                        layout={layout}
                        breakdownFormat={breakdownFormat}
                        filterMode={filterMode}
                    />
                ))}
            </>
        );
    }

    const partitioned = partitionContributorsForDisplay(contributors, false);

    if (layout === 'compact') {
        return (
            <>
                {partitioned.active.map(contributor => (
                    <ContributorRow
                        key={contributor.id}
                        contributor={contributor}
                        layout="compact"
                        breakdownFormat={breakdownFormat}
                        filterMode={filterMode}
                    />
                ))}
                {partitioned.inactive.map(contributor => (
                    <ContributorRow
                        key={contributor.id}
                        contributor={contributor}
                        layout="compact"
                        breakdownFormat={breakdownFormat}
                        filterMode={filterMode}
                    />
                ))}
            </>
        );
    }

    return (
        <>
            {partitioned.active.map(contributor => (
                <ContributorRow
                    key={contributor.id}
                    contributor={contributor}
                    layout="ledger"
                    breakdownFormat={breakdownFormat}
                    filterMode={filterMode}
                />
            ))}
            {partitioned.inactive.length > 0 && (
                <>
                    {partitioned.active.length > 0 && (
                        <Box
                            flex={false}
                            margin={{ top: 'xsmall' }}
                            pad={{ top: 'xsmall', bottom: '2px' }}
                            border={{ side: 'top', color: 'grey-1' }}
                            data-breakdown-inactive-divider
                        >
                            <Text size="xsmall" color="accent-2" weight={500}>
                                Not active ({partitioned.inactive.length})
                            </Text>
                        </Box>
                    )}
                    {partitioned.inactiveBySystem.map(systemGroup => {
                        if (systemGroup.contributors.length === 1) {
                            const single = systemGroup.contributors[0];
                            return (
                                <ContributorRow
                                    key={single.id}
                                    contributor={single}
                                    layout="ledger"
                                    breakdownFormat={breakdownFormat}
                                    filterMode={filterMode}
                                />
                            );
                        }
                        return (
                            <Box
                                key={systemGroup.systemLabel}
                                flex={false}
                                gap="xxsmall"
                                margin={{ vertical: '2px' }}
                                data-breakdown-system-group={systemGroup.systemLabel}
                            >
                                <Text size="xsmall" color="accent-2" weight={500} style={{ opacity: 0.85 }}>
                                    {systemGroup.systemLabel} ({systemGroup.contributors.length})
                                </Text>
                                <Box
                                    flex={false}
                                    gap="xxsmall"
                                    margin={{ left: 'xxsmall' }}
                                    pad={{ left: 'small' }}
                                    border={{ side: 'left', color: 'grey-1' }}
                                >
                                    {systemGroup.contributors.map(contributor => (
                                        <ContributorRow
                                            key={contributor.id}
                                            contributor={contributor}
                                            layout="ledger"
                                            breakdownFormat={breakdownFormat}
                                            filterMode={filterMode}
                                            labelOverride={stripRedundantSystemPrefix(contributor.label, systemGroup.systemLabel)}
                                        />
                                    ))}
                                </Box>
                            </Box>
                        );
                    })}
                </>
            )}
        </>
    );
}

function BreakdownSections({
    groups,
    extraSections,
    breakdownFormat,
    filterMode,
    searchQuery,
    layout,
}: {
    groups: readonly DisplayBreakdownGroup[];
    extraSections?: readonly BreakdownExtraSection[];
    breakdownFormat: StatBreakdown['format'];
    filterMode: SourceFilterMode;
    searchQuery: string;
    layout: 'compact' | 'ledger';
}) {
    const visibleGroups = groups
        .map(group => ({
            ...group,
            visibleContributors: filterContributors(group.contributors, filterMode, searchQuery),
        }))
        .filter(group => group.visibleContributors.length > 0);

    const visibleExtraSections = (extraSections ?? [])
        .map(section => ({
            ...section,
            visibleContributors: filterContributors(
                flattenTransparentContributors(section.contributors),
                filterMode,
                searchQuery,
            ),
        }))
        .filter(section => section.visibleContributors.length > 0);

    if (visibleGroups.length === 0 && visibleExtraSections.length === 0) {
        return <Text size="xsmall" color="accent-2">No matching sources.</Text>;
    }

    return (
        <Box flex={false} gap={layout === 'ledger' ? 'small' : 'xsmall'}>
            {visibleGroups.map(group => (
                <Box
                    key={group.id}
                    flex={false}
                    gap="xxsmall"
                    pad={layout === 'ledger' ? { bottom: 'xsmall' } : undefined}
                    border={layout === 'ledger' ? { side: 'bottom', color: 'grey-1' } : undefined}
                >
                    {layout === 'ledger' ? (
                        <Box direction="row" justify="between" align="baseline" margin={{ bottom: '2px' }}>
                            <Text size="small" weight="bold">{group.label}</Text>
                            <Text size="xsmall" color="accent-2" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {formatContributorAmount(group.operation, group.combinedValue, breakdownFormat)}
                            </Text>
                        </Box>
                    ) : (
                        <Text size="xsmall" weight="bold">{group.label}</Text>
                    )}
                    <ContributorList
                        contributors={group.visibleContributors}
                        preserveOrder={group.preserveOrder}
                        breakdownFormat={breakdownFormat}
                        filterMode={filterMode}
                        layout={layout}
                    />
                </Box>
            ))}
            {visibleExtraSections.map(section => (
                <Box
                    key={section.heading}
                    flex={false}
                    gap="xxsmall"
                    pad={{ top: 'xsmall', bottom: layout === 'ledger' ? 'xsmall' : undefined }}
                    border={layout === 'compact' ? { side: 'top', color: 'grey-1' } : { side: 'bottom', color: 'grey-1' }}
                >
                    <Text size={layout === 'ledger' ? 'small' : 'xsmall'} weight="bold">{section.heading}</Text>
                    <ContributorList
                        contributors={section.visibleContributors}
                        preserveOrder={section.preserveOrder ?? false}
                        breakdownFormat={breakdownFormat}
                        filterMode={filterMode}
                        layout={layout}
                    />
                </Box>
            ))}
        </Box>
    );
}

function SummaryTooltipBody({
    groups,
    extraSections,
    breakdownFormat,
    visibleDefaultCount,
}: {
    groups: readonly DisplayBreakdownGroup[];
    extraSections?: readonly BreakdownExtraSection[];
    breakdownFormat: StatBreakdown['format'];
    visibleDefaultCount: number;
}) {
    return (
        <Box flex={false} gap="xxsmall">
            {groups.map(group => (
                <Text key={group.id} size="xsmall">
                    <strong>{group.label}</strong> ({group.activeCount} active): {formatContributorAmount(group.operation, group.combinedValue, breakdownFormat)}
                </Text>
            ))}
            {extraSections?.map(section => {
                const flat = flattenTransparentContributors(section.contributors);
                const activeCount = flat.filter(c => c.active).length;
                return (
                    <Text key={section.heading} size="xsmall">
                        <strong>{section.heading}</strong>: {activeCount} active
                    </Text>
                );
            })}
            <Text size="xsmall" style={{ opacity: 0.7, marginTop: '4px' }}>
                Click to inspect all {visibleDefaultCount} sources
            </Text>
        </Box>
    );
}

function FilterPill({
    label,
    active,
    onClick,
}: {
    label: string;
    active: boolean;
    onClick: () => void;
}) {
    return (
        <Button
            plain
            onClick={onClick}
            style={{
                padding: '4px 10px',
                borderRadius: '4px',
                backgroundColor: active ? '#0376E3' : '#1B1D24',
                color: active ? '#efefef' : '#BEC2CC',
                border: active ? '1px solid #0376E3' : '1px solid #30333A',
                fontSize: '12px',
                lineHeight: '16px',
            }}
        >
            {label}
        </Button>
    );
}

export default function BreakdownDisplay({
    breakdown,
    mode = 'auto',
    trigger,
    labelSize = 'xsmall',
    textSize = 'small',
    direction = TipDirection.Down,
    showInactive = true,
    formatDisplayValue,
    extraSections,
}: BreakdownDisplayProps) {
    const displayGroups = useMemo(() => groupBreakdownForDisplay(breakdown), [breakdown]);
    const counts = useMemo(() => summarizeSourceCounts(displayGroups, extraSections), [displayGroups, extraSections]);

    const defaultFilterMode: SourceFilterMode = showInactive && counts.unlockableCount > 0 ? 'unlockable' : 'active';
    const [dialogOpen, setDialogOpen] = useState(false);
    const [filterMode, setFilterMode] = useState<SourceFilterMode>(defaultFilterMode);
    const [searchQuery, setSearchQuery] = useState('');
    const [canScrollDown, setCanScrollDown] = useState(false);
    const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);

    const visibleDefaultCount = defaultFilterMode === 'unlockable'
        ? counts.activeCount + counts.unlockableCount
        : counts.activeCount;

    const visibleDialogRowCount = useMemo(() => {
        let count = 0;
        for (const group of displayGroups) {
            count += filterContributors(group.contributors, filterMode, searchQuery).length;
        }
        if (extraSections) {
            for (const section of extraSections) {
                count += filterContributors(
                    flattenTransparentContributors(section.contributors),
                    filterMode,
                    searchQuery,
                ).length;
            }
        }
        return count;
    }, [displayGroups, extraSections, filterMode, searchQuery]);

    const updateScrollCue = useCallback(() => {
        if (!scrollEl) {
            return;
        }
        const remaining = scrollEl.scrollHeight - scrollEl.clientHeight - scrollEl.scrollTop;
        setCanScrollDown(remaining > 6);
    }, [scrollEl]);

    useEffect(() => {
        if (!dialogOpen || !scrollEl) {
            return;
        }
        const frame = requestAnimationFrame(updateScrollCue);
        if (typeof ResizeObserver === 'undefined') {
            return () => cancelAnimationFrame(frame);
        }
        const observer = new ResizeObserver(updateScrollCue);
        observer.observe(scrollEl);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [dialogOpen, scrollEl, filterMode, searchQuery, visibleDialogRowCount, updateScrollCue]);

    if (mode === 'inline') {
        return (
            <BreakdownSections
                groups={displayGroups}
                extraSections={extraSections}
                breakdownFormat={breakdown.format}
                filterMode={defaultFilterMode}
                searchQuery=""
                layout="ledger"
            />
        );
    }

    const useDialog = mode === 'dialog' || (mode === 'auto' && visibleDefaultCount > COMPACT_TOOLTIP_MAX_ROWS);
    const heading = `${breakdown.name}${breakdown.max !== undefined ? ` (Max: ${breakdown.max}${breakdown.suffix ?? ''})` : ''}`;
    const displayValue = formatDisplayValue ? formatDisplayValue(breakdown) : formatBreakdownValue(breakdown);

    const openDialog = () => {
        setSearchQuery('');
        setFilterMode(defaultFilterMode);
        setDialogOpen(true);
    };

    const onTriggerKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (!useDialog) return;
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openDialog();
        }
    };

    const hasFilterChoices = counts.unlockableCount > 0 || counts.zeroCount > 0;

    const triggerContent = trigger ? (
        useDialog ? (
            <Box
                as="span"
                role="button"
                tabIndex={0}
                onClick={openDialog}
                onKeyDown={onTriggerKeyDown}
                data-breakdown-trigger={breakdown.id}
                style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
            >
                {trigger}
            </Box>
        ) : (
            trigger
        )
    ) : (
        <Text
            tabIndex={0}
            role={useDialog ? 'button' : undefined}
            onClick={useDialog ? openDialog : undefined}
            onKeyDown={onTriggerKeyDown}
            size={textSize}
            data-breakdown-trigger={breakdown.id}
            style={{
                textDecoration: "underline dotted",
                textUnderlineOffset: "4px",
                cursor: useDialog ? "pointer" : "help",
            }}
        >
            {displayValue}
        </Text>
    );

    const tooltip = (
        <>
            <TipDisplay
                heading={heading}
                direction={direction}
                size="small"
                maxWidth={useDialog ? "420px" : "560px"}
                visibility={dialogOpen ? 'none' : 'inherit'}
                body={
                    <Box flex={false} data-breakdown-tooltip={breakdown.id} style={{ overflowWrap: "anywhere" }}>
                        {useDialog ? (
                            <SummaryTooltipBody
                                groups={displayGroups}
                                extraSections={extraSections}
                                breakdownFormat={breakdown.format}
                                visibleDefaultCount={visibleDefaultCount}
                            />
                        ) : (
                            <BreakdownSections
                                groups={displayGroups}
                                extraSections={extraSections}
                                breakdownFormat={breakdown.format}
                                filterMode={defaultFilterMode}
                                searchQuery=""
                                layout="compact"
                            />
                        )}
                    </Box>
                }
            >
                {triggerContent}
            </TipDisplay>
            {useDialog && dialogOpen && (
                <Layer
                    onEsc={() => setDialogOpen(false)}
                    onClickOutside={() => setDialogOpen(false)}
                    background="dark-1"
                >
                    <Box
                        data-breakdown-dialog={breakdown.id}
                        background="dark-1"
                        border={{ color: 'grey-1' }}
                        pad="medium"
                        gap="small"
                        overflow="hidden"
                        width={{ width: '92vw', max: '720px' }}
                        height={{ max: '82vh' }}
                        style={{ display: 'flex', flexDirection: 'column' }}
                    >
                        <Box direction="row" justify="between" align="center" gap="small" flex={false}>
                            <Box gap="xxsmall">
                                <Text size="small" color="accent-2">{heading}</Text>
                                <Text size="large" weight="bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                    {displayValue}
                                </Text>
                            </Box>
                            <Button
                                plain
                                icon={<Close size="small" />}
                                a11yTitle={`Close ${breakdown.name} breakdown`}
                                onClick={() => setDialogOpen(false)}
                            />
                        </Box>

                        {(hasFilterChoices || counts.totalCount > 15) && (
                            <Box
                                direction="row"
                                wrap
                                align="center"
                                justify="between"
                                gap="small"
                                pad={{ vertical: 'xsmall' }}
                                border={{ side: 'horizontal', color: 'grey-1' }}
                                flex={false}
                            >
                                <Box direction="row" wrap align="center" gap="xsmall">
                                    {hasFilterChoices && (
                                        <FilterPill
                                            label={`Active (${counts.activeCount})`}
                                            active={filterMode === 'active'}
                                            onClick={() => setFilterMode('active')}
                                        />
                                    )}
                                    {counts.unlockableCount > 0 && (
                                        <FilterPill
                                            label={`+ Unlockable (${counts.activeCount + counts.unlockableCount})`}
                                            active={filterMode === 'unlockable'}
                                            onClick={() => setFilterMode('unlockable')}
                                        />
                                    )}
                                    {counts.zeroCount > 0 && (
                                        <FilterPill
                                            label={`All (${counts.totalCount})`}
                                            active={filterMode === 'all'}
                                            onClick={() => setFilterMode('all')}
                                        />
                                    )}
                                </Box>
                                {counts.totalCount > 15 && (
                                    <Box width={{ min: '180px', max: '240px' }}>
                                        <TextInput
                                            size="xsmall"
                                            placeholder="Filter sources…"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                        />
                                    </Box>
                                )}
                            </Box>
                        )}

                        <ScrollableLedgerBody
                            ref={setScrollEl}
                            data-breakdown-scroll-body
                            onScroll={updateScrollCue}
                            pad={{ right: 'small', bottom: 'xsmall' }}
                        >
                            <BreakdownSections
                                groups={displayGroups}
                                extraSections={extraSections}
                                breakdownFormat={breakdown.format}
                                filterMode={filterMode}
                                searchQuery={searchQuery}
                                layout="ledger"
                            />
                        </ScrollableLedgerBody>

                        <Box
                            direction="row"
                            justify="between"
                            align="center"
                            pad={{ top: 'xsmall' }}
                            border={{ side: 'top', color: 'grey-1' }}
                            flex={false}
                        >
                            <Text size="xsmall" color="accent-2">
                                Showing {visibleDialogRowCount} of {counts.totalCount} sources · {filterMode === 'active' ? 'Sorted by contribution' : 'Active by contribution, inactive by system'}
                            </Text>
                            {canScrollDown && (
                                <Text size="xsmall" color="brand" data-breakdown-scroll-cue>
                                    Scroll for more ↓
                                </Text>
                            )}
                        </Box>
                    </Box>
                </Layer>
            )}
        </>
    );

    if (trigger) {
        return tooltip;
    }

    return (
        <ComponentAndLabel
            label={breakdown.name}
            labelSize={labelSize}
            component={tooltip}
        />
    );
}
