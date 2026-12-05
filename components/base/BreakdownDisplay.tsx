"use client"

import { Box, Button, Layer, Text, TextInput } from "grommet";
import { Close } from "grommet-icons";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import styled from "styled-components";
import {
    countContributorTree,
    filterContributorTree,
    flattenTransparentContributors,
    formatContributorDisplayLabel,
    groupBreakdownForDisplay,
    partitionContributorsForDisplay,
    resolveBreakdownOwningDomain,
    stripRedundantSystemPrefix,
    summarizeBreakdownSources,
    type BreakdownContributor,
    type BreakdownSourceFilterMode,
    type DisplayBreakdownGroup,
    type SourceDomainKey,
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

type SourceFilterMode = BreakdownSourceFilterMode;

const COMPACT_TOOLTIP_MAX_ROWS = 12;

const DialogTriggerWrapper = styled.span`
    display: inline-flex;
    align-items: center;
    cursor: pointer;
    border-radius: 2px;
    transition: color 120ms ease;

    &:hover,
    &:focus-visible {
        color: #63B3ED;
    }

    &:hover *,
    &:focus-visible * {
        text-decoration-style: solid !important;
    }
`;

const HelpTriggerWrapper = styled.span`
    display: inline-flex;
    align-items: center;
    cursor: help;
`;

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
            return `${prefix}${notateNumber(breakdown.value, Math.abs(breakdown.value) >= 1e6 ? "Big" : "MultiplierInfo").replace("#", "")}${suffix || 'x'}`;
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

export function formatBreakdownMax(breakdown: StatBreakdown): string {
    if (breakdown.max === undefined) {
        return '';
    }
    const prefix = breakdown.prefix ?? '';
    const suffix = breakdown.suffix ?? (
        breakdown.format === 'multiplier'
            ? 'x'
            : breakdown.format === 'percent'
                ? '%'
                : breakdown.format === 'ratePerHour'
                    ? '/HR'
                    : ''
    );
    if (breakdown.format === 'inverse') {
        return `${prefix || '1 in '}${commaNotation(breakdown.max)}${suffix}`;
    }
    return `${prefix}${notateNumber(breakdown.max, "Smaller")}${suffix}`;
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

function ContributorRow({
    contributor,
    depth = 0,
    layout = 'compact',
    breakdownFormat,
    owningDomain,
    labelOverride,
    suppressSystemLabel = false,
}: {
    contributor: BreakdownContributor;
    depth?: number;
    layout?: 'compact' | 'ledger';
    breakdownFormat?: StatBreakdown['format'];
    owningDomain?: SourceDomainKey;
    labelOverride?: string;
    suppressSystemLabel?: boolean;
}) {
    const isInactive = !contributor.active;
    const showingCapAsValue = isInactive && contributor.potentialValue === undefined && contributor.cap !== undefined;

    const valueText = isInactive && contributor.potentialValue !== undefined
        ? formatContributorAmount(contributor.operation, contributor.potentialValue, breakdownFormat)
        : showingCapAsValue
            ? `Up to ${formatCapValue(contributor.operation, contributor.cap!)}`
            : formatContributorAmount(contributor.operation, contributor.currentValue, breakdownFormat);

    const displayLabel = labelOverride ?? formatContributorDisplayLabel(contributor, owningDomain, suppressSystemLabel);

    const metaParts: string[] = [];
    if (contributor.note) {
        metaParts.push(contributor.note);
    }
    if (contributor.cap !== undefined && !showingCapAsValue) {
        metaParts.push(`Cap: ${formatCapValue(contributor.operation, contributor.cap)}`);
    }
    if (contributor.gate) {
        metaParts.push(contributor.gate);
    }
    const metaSuffix = metaParts.length > 0 ? ` · ${metaParts.join(' · ')}` : '';

    // Children are already pruned by `filterContributorTree` before rendering.
    const visibleChildren = useMemo(() => {
        if (!contributor.components || contributor.components.length === 0) {
            return [];
        }
        const partitioned = partitionContributorsForDisplay(contributor.components, false);
        return [...partitioned.active, ...partitioned.inactive];
    }, [contributor.components]);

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
                                owningDomain={owningDomain}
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
                            owningDomain={owningDomain}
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
    owningDomain,
    layout,
}: {
    contributors: readonly BreakdownContributor[];
    preserveOrder: boolean;
    breakdownFormat: StatBreakdown['format'];
    owningDomain?: SourceDomainKey;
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
                        owningDomain={owningDomain}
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
                        owningDomain={owningDomain}
                    />
                ))}
                {partitioned.inactive.map(contributor => (
                    <ContributorRow
                        key={contributor.id}
                        contributor={contributor}
                        layout="compact"
                        breakdownFormat={breakdownFormat}
                        owningDomain={owningDomain}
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
                    owningDomain={owningDomain}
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
                                    owningDomain={owningDomain}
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
                                            owningDomain={owningDomain}
                                            labelOverride={stripRedundantSystemPrefix(contributor.label, systemGroup.systemLabel)}
                                            suppressSystemLabel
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
    owningDomain,
    filterMode,
    searchQuery,
    layout,
}: {
    groups: readonly DisplayBreakdownGroup[];
    extraSections?: readonly BreakdownExtraSection[];
    breakdownFormat: StatBreakdown['format'];
    owningDomain?: SourceDomainKey;
    filterMode: SourceFilterMode;
    searchQuery: string;
    layout: 'compact' | 'ledger';
}) {
    const visibleGroups = groups
        .map(group => ({
            ...group,
            visibleContributors: filterContributorTree(group.contributors, filterMode, searchQuery, owningDomain),
        }))
        .filter(group => group.visibleContributors.length > 0);

    const visibleExtraSections = (extraSections ?? [])
        .map(section => ({
            ...section,
            visibleContributors: filterContributorTree(
                section.contributors,
                filterMode,
                searchQuery,
                owningDomain,
            ),
        }))
        .filter(section => section.visibleContributors.length > 0);

    if (visibleGroups.length === 0 && visibleExtraSections.length === 0) {
        return <Text size="xsmall" color="accent-2">No matching sources.</Text>;
    }

    return (
        <Box flex={false} gap={layout === 'ledger' ? 'small' : 'xsmall'}>
            {visibleGroups.map(group => {
                const softcapLine = group.softcapApplied
                    && group.preSoftcapValue !== undefined
                    && group.postSoftcapValue !== undefined
                    ? (
                        <Text
                            size="xsmall"
                            color="accent-2"
                            data-breakdown-softcap={group.id}
                            style={{ fontVariantNumeric: 'tabular-nums' }}
                        >
                            {group.transformLabel ?? 'Diminishing returns'} · Before limit: {notateNumber(group.preSoftcapValue, "Smaller")} · After limit: {notateNumber(group.postSoftcapValue, "Smaller")}
                        </Text>
                    )
                    : null;

                return (
                <Box
                    key={group.id}
                    flex={false}
                    gap="xxsmall"
                    pad={layout === 'ledger' ? { bottom: 'xsmall' } : undefined}
                    border={layout === 'ledger' ? { side: 'bottom', color: 'grey-1' } : undefined}
                >
                    {layout === 'ledger' ? (
                        <Box flex={false} gap="xxsmall" margin={{ bottom: '2px' }}>
                            <Box direction="row" justify="between" align="baseline" gap="small">
                                <Text size="small" weight="bold">{group.label}</Text>
                                {group.combinedValue !== undefined && (
                                    <Text size="xsmall" color="accent-2" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                        {formatContributorAmount(group.operation, group.combinedValue, breakdownFormat)}
                                    </Text>
                                )}
                            </Box>
                            {softcapLine}
                        </Box>
                    ) : (
                        <Box flex={false} gap="xxsmall">
                            <Text size="xsmall" weight="bold">{group.label}</Text>
                            {softcapLine}
                        </Box>
                    )}
                    <ContributorList
                        contributors={group.visibleContributors}
                        preserveOrder={group.preserveOrder}
                        breakdownFormat={breakdownFormat}
                        owningDomain={owningDomain}
                        layout={layout}
                    />
                </Box>
                );
            })}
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
                        owningDomain={owningDomain}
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
    totalCount,
}: {
    groups: readonly DisplayBreakdownGroup[];
    extraSections?: readonly BreakdownExtraSection[];
    breakdownFormat: StatBreakdown['format'];
    totalCount: number;
}) {
    return (
        <Box flex={false} gap="xxsmall">
            {groups.map(group => (
                <Text key={group.id} size="xsmall">
                    <strong>{group.label}</strong> ({group.activeCount} active)
                    {group.combinedValue !== undefined && (
                        `: ${formatContributorAmount(group.operation, group.combinedValue, breakdownFormat)}`
                    )}
                    {group.softcapApplied && group.preSoftcapValue !== undefined && group.postSoftcapValue !== undefined && (
                        ` · ${group.transformLabel ?? 'Limit'}: ${notateNumber(group.preSoftcapValue, "Smaller")} → ${notateNumber(group.postSoftcapValue, "Smaller")}`
                    )}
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
                Click to inspect all {totalCount} sources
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
            aria-pressed={active}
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
    const dialogTitleId = useId();
    const triggerRef = useRef<HTMLElement | null>(null);
    const closeButtonRef = useRef<HTMLElement | null>(null);
    const owningDomain = useMemo(() => resolveBreakdownOwningDomain(breakdown), [breakdown]);
    const displayGroups = useMemo(() => groupBreakdownForDisplay(breakdown), [breakdown]);
    const counts = useMemo(() => summarizeBreakdownSources(displayGroups, extraSections), [displayGroups, extraSections]);

    const defaultFilterMode: SourceFilterMode = showInactive && counts.hasUnlockableOnly ? 'unlockable' : 'active';
    const [dialogOpen, setDialogOpen] = useState(false);
    const [filterMode, setFilterMode] = useState<SourceFilterMode>(defaultFilterMode);
    const [searchQuery, setSearchQuery] = useState('');
    const [canScrollDown, setCanScrollDown] = useState(false);
    const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);

    const visibleDialogRowCount = useMemo(() => {
        let count = 0;
        for (const group of displayGroups) {
            count += countContributorTree(filterContributorTree(group.contributors, filterMode, searchQuery, owningDomain));
        }
        if (extraSections) {
            for (const section of extraSections) {
                count += countContributorTree(filterContributorTree(section.contributors, filterMode, searchQuery, owningDomain));
            }
        }
        return count;
    }, [displayGroups, extraSections, filterMode, searchQuery, owningDomain]);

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

    useEffect(() => {
        if (!dialogOpen) {
            return;
        }
        const frame = requestAnimationFrame(() => {
            closeButtonRef.current?.focus();
        });
        return () => cancelAnimationFrame(frame);
    }, [dialogOpen]);

    const closeDialog = useCallback(() => {
        setDialogOpen(false);
        requestAnimationFrame(() => {
            triggerRef.current?.focus();
        });
    }, []);

    if (mode === 'inline') {
        return (
            <BreakdownSections
                groups={displayGroups}
                extraSections={extraSections}
                breakdownFormat={breakdown.format}
                owningDomain={owningDomain}
                filterMode={defaultFilterMode}
                searchQuery=""
                layout="ledger"
            />
        );
    }

    const useDialog = mode === 'dialog' || (mode === 'auto' && counts.totalCount > COMPACT_TOOLTIP_MAX_ROWS);
    const heading = `${breakdown.name}${breakdown.max !== undefined ? ` (Max: ${formatBreakdownMax(breakdown)})` : ''}`;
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

    const hasLimitApplied = displayGroups.some(group => group.softcapApplied) || breakdown.max !== undefined;
    const hasPreservedOrder = displayGroups.some(group => group.preserveOrder)
        || (extraSections?.some(section => section.preserveOrder) ?? false);
    const orderFootnote = hasPreservedOrder
        ? 'Ordered by section'
        : filterMode === 'active'
            ? 'Sorted by contribution'
            : 'Active by contribution, inactive by system';

    const setTriggerElement = (element: HTMLElement | null) => {
        triggerRef.current = element;
    };

    const setCloseButtonElement = (element: HTMLElement | null) => {
        closeButtonRef.current = element;
    };

    const defaultTriggerText = (
        <Text
            size={textSize}
            style={{
                textDecoration: "underline dotted",
                textUnderlineOffset: "4px",
            }}
        >
            {displayValue}
        </Text>
    );

    const triggerContent = useDialog ? (
        <DialogTriggerWrapper
            ref={setTriggerElement}
            role="button"
            tabIndex={0}
            onClick={openDialog}
            onKeyDown={onTriggerKeyDown}
            data-breakdown-trigger={breakdown.id}
        >
            {trigger ?? defaultTriggerText}
        </DialogTriggerWrapper>
    ) : (
        <HelpTriggerWrapper
            ref={setTriggerElement}
            tabIndex={0}
            data-breakdown-trigger={breakdown.id}
        >
            {trigger ?? defaultTriggerText}
        </HelpTriggerWrapper>
    );

    const tooltip = (
        <>
            <TipDisplay
                inline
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
                                totalCount={counts.totalCount}
                            />
                        ) : (
                            <BreakdownSections
                                groups={displayGroups}
                                extraSections={extraSections}
                                breakdownFormat={breakdown.format}
                                owningDomain={owningDomain}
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
                    modal
                    onEsc={closeDialog}
                    onClickOutside={closeDialog}
                    background="dark-1"
                >
                    <Box
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={dialogTitleId}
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
                                <Text id={dialogTitleId} size="small" color="accent-2">{heading}</Text>
                                <Text size="large" weight="bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                    {displayValue}
                                </Text>
                            </Box>
                            <Button
                                ref={setCloseButtonElement}
                                plain
                                icon={<Close size="small" />}
                                a11yTitle={`Close ${breakdown.name} breakdown`}
                                onClick={closeDialog}
                            />
                        </Box>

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
                                <FilterPill
                                    label={`Active (${counts.activeCount})`}
                                    active={filterMode === 'active'}
                                    onClick={() => setFilterMode('active')}
                                />
                                <FilterPill
                                    label={`Active & unlockable (${counts.unlockableIncludedCount})`}
                                    active={filterMode === 'unlockable'}
                                    onClick={() => setFilterMode('unlockable')}
                                />
                                <FilterPill
                                    label={`All (${counts.totalCount})`}
                                    active={filterMode === 'all'}
                                    onClick={() => setFilterMode('all')}
                                />
                            </Box>
                            <Box width={{ min: '180px', max: '240px' }}>
                                <TextInput
                                    size="xsmall"
                                    aria-label={`Filter ${breakdown.name} sources`}
                                    placeholder="Filter sources…"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </Box>
                        </Box>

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
                                owningDomain={owningDomain}
                                filterMode={filterMode}
                                searchQuery={searchQuery}
                                layout="ledger"
                            />
                        </ScrollableLedgerBody>

                        <Box
                            flex={false}
                            gap="xxsmall"
                            pad={{ top: 'xsmall' }}
                            border={{ side: 'top', color: 'grey-1' }}
                        >
                            {hasLimitApplied && (
                                <Text size="xsmall" color="accent-2" data-breakdown-limit-footnote>
                                    Game limits reduce one or more stages before the final total.
                                </Text>
                            )}
                            <Box direction="row" justify="between" align="center" gap="small">
                                <Text size="xsmall" color="accent-2">
                                    Showing {visibleDialogRowCount} of {counts.totalCount} sources · {orderFootnote}
                                </Text>
                                {canScrollDown && (
                                    <Text size="xsmall" color="brand" data-breakdown-scroll-cue>
                                        Scroll for more ↓
                                    </Text>
                                )}
                            </Box>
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
