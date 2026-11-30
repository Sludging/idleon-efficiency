"use client"

import { Box, Button, CheckBox, Layer, Text, TextInput } from "grommet";
import { Close } from "grommet-icons";
import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import {
    flattenTransparentContributors,
    groupBreakdownForDisplay,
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

const COMPACT_TOOLTIP_MAX_ROWS = 12;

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

function isZeroWithoutPotential(contributor: BreakdownContributor): boolean {
    return !contributor.active && !hasActionableInactiveValue(contributor);
}

function filterContributors(
    contributors: readonly BreakdownContributor[],
    showInactive: boolean,
    includeZeroScaling: boolean,
    searchQuery: string,
): BreakdownContributor[] {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    const matchesSearch = (contributor: BreakdownContributor): boolean => {
        if (!normalizedQuery) return true;
        if (contributor.label.toLowerCase().includes(normalizedQuery)) return true;
        if (contributor.gate?.toLowerCase().includes(normalizedQuery)) return true;
        if (contributor.components && contributor.components.length > 0) {
            return flattenTransparentContributors(contributor.components).some(matchesSearch);
        }
        return false;
    };

    const visible = contributors.filter(contributor => {
        if (!matchesSearch(contributor)) return false;
        if (contributor.active) return true;
        if (!showInactive) return false;
        if (hasActionableInactiveValue(contributor)) return true;
        return includeZeroScaling;
    });

    // Present active contributors first, then dimmed unlockable/capped sources, then 0/1x sources.
    return [...visible].sort((left, right) => {
        const rank = (item: BreakdownContributor) => {
            if (item.active) return 0;
            if (hasActionableInactiveValue(item)) return 1;
            return 2;
        };
        return rank(left) - rank(right);
    });
}

function countHiddenZeroScaling(
    groups: readonly DisplayBreakdownGroup[],
    extraSections?: readonly BreakdownExtraSection[],
): number {
    let count = 0;
    for (const group of groups) {
        for (const contributor of group.contributors) {
            if (isZeroWithoutPotential(contributor)) {
                count += 1;
            }
        }
    }
    if (extraSections) {
        for (const section of extraSections) {
            for (const contributor of flattenTransparentContributors(section.contributors)) {
                if (isZeroWithoutPotential(contributor)) {
                    count += 1;
                }
            }
        }
    }
    return count;
}

function ContributorRow({
    contributor,
    depth = 0,
    layout = 'compact',
    breakdownFormat,
    showInactive = true,
    includeZeroScaling = false,
}: {
    contributor: BreakdownContributor;
    depth?: number;
    layout?: 'compact' | 'ledger';
    breakdownFormat?: StatBreakdown['format'];
    showInactive?: boolean;
    includeZeroScaling?: boolean;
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

    const visibleChildren = contributor.components && contributor.components.length > 0
        ? filterContributors(flattenTransparentContributors(contributor.components), showInactive, includeZeroScaling, '')
        : [];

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
                        {contributor.label}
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
                                showInactive={showInactive}
                                includeZeroScaling={includeZeroScaling}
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
                {contributor.label}: {valueText}{metaSuffix}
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
                            showInactive={showInactive}
                            includeZeroScaling={includeZeroScaling}
                        />
                    ))}
                </Box>
            )}
        </Box>
    );
}

function BreakdownSections({
    groups,
    extraSections,
    breakdownFormat,
    showInactive,
    includeZeroScaling,
    searchQuery,
    layout,
}: {
    groups: readonly DisplayBreakdownGroup[];
    extraSections?: readonly BreakdownExtraSection[];
    breakdownFormat: StatBreakdown['format'];
    showInactive: boolean;
    includeZeroScaling: boolean;
    searchQuery: string;
    layout: 'compact' | 'ledger';
}) {
    const visibleGroups = groups
        .map(group => ({
            ...group,
            visibleContributors: filterContributors(group.contributors, showInactive, includeZeroScaling, searchQuery),
        }))
        .filter(group => group.visibleContributors.length > 0);

    const visibleExtraSections = (extraSections ?? [])
        .map(section => ({
            ...section,
            visibleContributors: filterContributors(
                flattenTransparentContributors(section.contributors),
                showInactive,
                includeZeroScaling,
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
                    {group.visibleContributors.map(contributor => (
                        <ContributorRow
                            key={contributor.id}
                            contributor={contributor}
                            layout={layout}
                            breakdownFormat={breakdownFormat}
                            showInactive={showInactive}
                            includeZeroScaling={includeZeroScaling}
                        />
                    ))}
                </Box>
            ))}
            {visibleExtraSections.map(section => (
                <Box
                    key={section.heading}
                    flex={false}
                    gap="xxsmall"
                    pad={{ top: 'xsmall' }}
                    border={layout === 'compact' ? { side: 'top', color: 'grey-1' } : undefined}
                >
                    <Text size={layout === 'ledger' ? 'small' : 'xsmall'} weight="bold">{section.heading}</Text>
                    {section.visibleContributors.map(contributor => (
                        <ContributorRow
                            key={contributor.id}
                            contributor={contributor}
                            layout={layout}
                            breakdownFormat={breakdownFormat}
                            showInactive={showInactive}
                            includeZeroScaling={includeZeroScaling}
                        />
                    ))}
                </Box>
            ))}
        </Box>
    );
}

function SummaryTooltipBody({
    groups,
    extraSections,
    breakdownFormat,
    meaningfulRowCount,
}: {
    groups: readonly DisplayBreakdownGroup[];
    extraSections?: readonly BreakdownExtraSection[];
    breakdownFormat: StatBreakdown['format'];
    meaningfulRowCount: number;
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
                Click to inspect all {meaningfulRowCount} sources
            </Text>
        </Box>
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
    const [dialogOpen, setDialogOpen] = useState(false);
    const [dialogShowInactive, setDialogShowInactive] = useState(showInactive);
    const [includeZeroScaling, setIncludeZeroScaling] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const displayGroups = useMemo(() => groupBreakdownForDisplay(breakdown), [breakdown]);

    const meaningfulRowCount = useMemo(() => {
        let count = 0;
        for (const group of displayGroups) {
            count += filterContributors(group.contributors, showInactive, false, '').length;
        }
        if (extraSections) {
            for (const section of extraSections) {
                count += filterContributors(flattenTransparentContributors(section.contributors), showInactive, false, '').length;
            }
        }
        return count;
    }, [displayGroups, extraSections, showInactive]);

    const hiddenZeroCount = useMemo(
        () => countHiddenZeroScaling(displayGroups, extraSections),
        [displayGroups, extraSections],
    );

    const totalContributorCount = useMemo(() => {
        let count = 0;
        for (const group of displayGroups) count += group.contributors.length;
        if (extraSections) {
            for (const section of extraSections) count += flattenTransparentContributors(section.contributors).length;
        }
        return count;
    }, [displayGroups, extraSections]);

    if (mode === 'inline') {
        return (
            <BreakdownSections
                groups={displayGroups}
                extraSections={extraSections}
                breakdownFormat={breakdown.format}
                showInactive={showInactive}
                includeZeroScaling={false}
                searchQuery=""
                layout="ledger"
            />
        );
    }

    const useDialog = mode === 'dialog' || (mode === 'auto' && meaningfulRowCount > COMPACT_TOOLTIP_MAX_ROWS);
    const heading = `${breakdown.name}${breakdown.max !== undefined ? ` (Max: ${breakdown.max}${breakdown.suffix ?? ''})` : ''}`;
    const displayValue = formatDisplayValue ? formatDisplayValue(breakdown) : formatBreakdownValue(breakdown);

    const openDialog = () => {
        setSearchQuery('');
        setDialogOpen(true);
    };

    const onTriggerKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (!useDialog) return;
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openDialog();
        }
    };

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
                                meaningfulRowCount={meaningfulRowCount}
                            />
                        ) : (
                            <BreakdownSections
                                groups={displayGroups}
                                extraSections={extraSections}
                                breakdownFormat={breakdown.format}
                                showInactive={showInactive}
                                includeZeroScaling={false}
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
                            <Box direction="row" wrap align="center" gap="medium">
                                <CheckBox
                                    checked={dialogShowInactive}
                                    onChange={(e) => setDialogShowInactive(e.target.checked)}
                                    label={<Text size="xsmall">Show unobtained</Text>}
                                />
                                {dialogShowInactive && hiddenZeroCount > 0 && (
                                    <CheckBox
                                        checked={includeZeroScaling}
                                        onChange={(e) => setIncludeZeroScaling(e.target.checked)}
                                        label={<Text size="xsmall">Show 0 / ×1 scaling ({hiddenZeroCount})</Text>}
                                    />
                                )}
                            </Box>
                            {totalContributorCount > 15 && (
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

                        <Box
                            pad={{ right: 'xsmall' }}
                            flex="grow"
                            style={{ minHeight: 0, overflowY: 'auto' }}
                        >
                            <BreakdownSections
                                groups={displayGroups}
                                extraSections={extraSections}
                                breakdownFormat={breakdown.format}
                                showInactive={dialogShowInactive}
                                includeZeroScaling={includeZeroScaling}
                                searchQuery={searchQuery}
                                layout="ledger"
                            />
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
