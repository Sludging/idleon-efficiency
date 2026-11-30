"use client"

import { Box, Text } from "grommet";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import {
    flattenTransparentContributors,
    type BreakdownContributor,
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
    mode?: 'tooltip' | 'inline';
    trigger?: ReactNode;
    labelSize?: string;
    textSize?: string;
    direction?: TipDirection;
    showInactive?: boolean;
    formatDisplayValue?: (breakdown: StatBreakdown) => string;
    extraSections?: readonly BreakdownExtraSection[];
}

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

function formatContributorAmount(operation: BreakdownContributor['operation'], value: number): string {
    switch (operation) {
        case 'multiply':
            return `×${notateNumber(value, "Smaller")}`;
        case 'addPercent':
            return `${value >= 0 ? '+' : ''}${notateNumber(value, "Smaller")}%`;
        case 'addFlat':
            return `${value >= 0 ? '+' : ''}${notateNumber(value, "Smaller")}`;
        case 'base':
            return notateNumber(value, "Smaller");
    }
}

function ContributorRow({
    contributor,
    depth = 0,
}: {
    contributor: BreakdownContributor;
    depth?: number;
}) {
    const isInactive = !contributor.active;
    const valueText = isInactive && contributor.potentialValue !== undefined
        ? `${formatContributorAmount(contributor.operation, contributor.potentialValue)} (inactive)`
        : formatContributorAmount(contributor.operation, contributor.currentValue);

    const capText = contributor.cap !== undefined
        ? ` · Cap: ${contributor.operation === 'multiply' ? `×${notateNumber(contributor.cap, "Smaller")}` : `${notateNumber(contributor.cap, "Smaller")}${contributor.operation === 'addPercent' ? '%' : ''}`}`
        : '';

    const gateText = contributor.gate ? ` · ${contributor.gate}` : '';

    return (
        <Box flex={false} pad={depth > 0 ? { left: 'small' } : undefined} gap="xxsmall">
            <Text
                size="xsmall"
                data-breakdown-contributor={contributor.id}
                style={{ opacity: isInactive ? 0.6 : 1 }}
            >
                {contributor.label}: {valueText}{capText}{gateText}
            </Text>
            {contributor.components && contributor.components.length > 0 && (
                <Box flex={false} gap="xxsmall">
                    {flattenTransparentContributors(contributor.components).map(child => (
                        <ContributorRow key={child.id} contributor={child} depth={depth + 1} />
                    ))}
                </Box>
            )}
        </Box>
    );
}

function BreakdownBody({
    breakdown,
    showInactive,
    extraSections,
}: {
    breakdown: StatBreakdown;
    showInactive: boolean;
    extraSections?: readonly BreakdownExtraSection[];
}) {
    const visiblePools = breakdown.pools
        .map(pool => ({
            ...pool,
            visibleContributors: flattenTransparentContributors(pool.contributors).filter(
                contributor => showInactive || contributor.active || contributor.potentialValue !== undefined,
            ),
        }))
        .filter(pool => pool.visibleContributors.length > 0);

    return (
        <Box flex={false} gap="xsmall">
            {visiblePools.map(pool => (
                <Box key={pool.id} flex={false} gap="xxsmall">
                    <Text size="xsmall" weight="bold">{pool.label}</Text>
                    {pool.visibleContributors.map(contributor => (
                        <ContributorRow key={contributor.id} contributor={contributor} />
                    ))}
                </Box>
            ))}
            {extraSections?.map(section => {
                const items = flattenTransparentContributors(section.contributors).filter(
                    contributor => showInactive || contributor.active || contributor.potentialValue !== undefined,
                );
                if (items.length === 0) {
                    return null;
                }
                return (
                    <Box key={section.heading} flex={false} gap="xxsmall" pad={{ top: 'xsmall' }} border={{ side: 'top', color: 'grey-1' }}>
                        <Text size="xsmall" weight="bold">{section.heading}</Text>
                        {items.map(contributor => (
                            <ContributorRow key={contributor.id} contributor={contributor} />
                        ))}
                    </Box>
                );
            })}
        </Box>
    );
}

export default function BreakdownDisplay({
    breakdown,
    mode = 'tooltip',
    trigger,
    labelSize = 'xsmall',
    textSize = 'small',
    direction = TipDirection.Down,
    showInactive = true,
    formatDisplayValue,
    extraSections,
}: BreakdownDisplayProps) {
    const bodyRef = useRef<HTMLDivElement>(null);

    const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        const body = bodyRef.current;
        if (!body || event.altKey || event.ctrlKey || event.metaKey) return;

        switch (event.key) {
            case "ArrowDown": body.scrollTop += 40; break;
            case "ArrowUp": body.scrollTop -= 40; break;
            case "PageDown": body.scrollTop += body.clientHeight; break;
            case "PageUp": body.scrollTop -= body.clientHeight; break;
            case "Home": body.scrollTop = 0; break;
            case "End": body.scrollTop = body.scrollHeight; break;
            default: return;
        }
        event.preventDefault();
    };

    if (mode === 'inline') {
        return (
            <BreakdownBody
                breakdown={breakdown}
                showInactive={showInactive}
                extraSections={extraSections}
            />
        );
    }

    const heading = `${breakdown.name}${breakdown.max !== undefined ? ` (Max: ${breakdown.max}${breakdown.suffix ?? ''})` : ''}`;
    const displayValue = formatDisplayValue ? formatDisplayValue(breakdown) : formatBreakdownValue(breakdown);

    const tooltip = (
        <TipDisplay
            heading={heading}
            direction={direction}
            size="small"
            maxWidth="620px"
            body={
                <Box
                    ref={bodyRef}
                    tabIndex={0}
                    flex={false}
                    data-breakdown-tooltip={breakdown.id}
                    style={{ maxHeight: "40vh", overflowY: "auto", overflowWrap: "anywhere" }}
                >
                    <BreakdownBody
                        breakdown={breakdown}
                        showInactive={showInactive}
                        extraSections={extraSections}
                    />
                </Box>
            }
        >
            {trigger ?? (
                <Text
                    tabIndex={0}
                    onKeyDown={onKeyDown}
                    size={textSize}
                    data-breakdown-trigger={breakdown.id}
                    style={{ textDecoration: "underline dotted", textUnderlineOffset: "4px", cursor: "help" }}
                >
                    {displayValue}
                </Text>
            )}
        </TipDisplay>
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
