import React from 'react';
import { Box, Text, Select, CheckBox } from 'grommet';
import { CircleInformation } from 'grommet-icons';
import TipDisplay, { TipDirection } from '../../base/TipDisplay';

export interface OptimizationType {
    id: string;
    label: string;
    showCountSelector: boolean;
    showConsolidation: boolean;
    /** Sort consolidated results by resource key instead of average efficiency. */
    sortByResource?: boolean;
    currentValues?: {
        label: string;
        value: React.ReactNode;
    }[];
}

interface EfficiencyControlsProps {
    optimizationTypes: OptimizationType[];
    selectedOptimization: string;
    onOptimizationChange: (type: string) => void;
    showCountSelector?: boolean;
    showConsolidation?: boolean;
    showAffordableOnly?: boolean;
    upgradeCount?: number;
    consolidateUpgrades?: boolean;
    onlyAffordable?: boolean;
    onCountChange?: (count: number) => void;
    onConsolidationChange?: (consolidate: boolean) => void;
    onOnlyAffordableChange?: (onlyAffordable: boolean) => void;
}

export function EfficiencyControls({
    optimizationTypes,
    selectedOptimization,
    onOptimizationChange,
    showCountSelector = false,
    showConsolidation = false,
    showAffordableOnly = false,
    upgradeCount = 50,
    consolidateUpgrades = true,
    onlyAffordable = false,
    onCountChange,
    onConsolidationChange,
    onOnlyAffordableChange,
}: EfficiencyControlsProps) {
    const selectedType = optimizationTypes.find(type => type.id === selectedOptimization);
    const shouldShowAffordableOnly = showAffordableOnly && Boolean(selectedType?.showCountSelector);
    const shouldShowCountSelector = showCountSelector && Boolean(selectedType?.showCountSelector) && !onlyAffordable;
    const shouldShowConsolidation = showConsolidation && Boolean(selectedType?.showConsolidation);

    return (
        <Box direction="row" gap="medium" align="center" wrap>
            <Box direction="row" gap="small" align="center">
                <Text size="small">Optimize for:</Text>
                <Select
                    value={selectedOptimization}
                    options={optimizationTypes}
                    labelKey="label"
                    valueKey={{ key: 'id', reduce: true }}
                    onChange={({ value }) => onOptimizationChange(value)}
                />
            </Box>

            {shouldShowCountSelector && (
                <Box direction="row" gap="small" align="center">
                    <Text size="small">Show top:</Text>
                    <Select
                        value={upgradeCount}
                        options={[10, 25, 50, 100]}
                        onChange={({ option }) => onCountChange?.(option)}
                    />
                </Box>
            )}

            {shouldShowAffordableOnly && (
                <CheckBox
                    checked={onlyAffordable}
                    label="Affordable only"
                    onChange={(event) => onOnlyAffordableChange?.(event.target.checked)}
                />
            )}

            {shouldShowConsolidation && (
                <Box direction="row" gap="xsmall" align="center">
                    <CheckBox
                        checked={consolidateUpgrades}
                        label="Consolidate upgrades"
                        onChange={(event) => onConsolidationChange?.(event.target.checked)}
                    />
                    <TipDisplay
                        heading="Consolidation Mode"
                        body={
                            <Box gap="small">
                                <Text size="small" weight="bold">Consolidated (Checked):</Text>
                                <Text size="small">Groups multiple levels of the same upgrade together, sorted by average efficiency. Better for bulk upgrading and seeing total costs.</Text>
                                <Text size="small" weight="bold">Individual (Unchecked):</Text>
                                <Text size="small">Shows each upgrade level separately in exact efficiency order. Better for precise optimization and upgrading one level at a time.</Text>
                            </Box>
                        }
                        direction={TipDirection.Down}
                    >
                        <CircleInformation size="small" />
                    </TipDisplay>
                </Box>
            )}
        </Box>
    );
}
