import React, { useMemo, useState } from 'react';
import { Box, Text } from 'grommet';
import { EfficiencyControls, OptimizationType } from './EfficiencyControls';
import { EfficiencyDisplay, ResourceCostRenderOptions } from './EfficiencyDisplay';
import { EfficiencyPathInfo, ResourceKey } from '../../../lib/efficiencyEngine/efficiencyEngine';
import { ImageData } from '../../../data/domain/imageData';
import { nFormatter } from '../../../data/utility';
import ShadowBox from '../../base/ShadowBox';
import { ComponentAndLabel } from '../../base/TextAndLabel';

export type { ResourceCostRenderOptions };

/** Formats a multiplier cleanly as 2-decimal `Nx` below 1,000 and compact `K/M/B/T/Q/E` notation above. */
export function formatCompactMultiplier(value: number): string {
    return Math.abs(value) >= 1000 ? `${nFormatter(value, 'Smaller')}x` : `${value.toFixed(2)}x`;
}

export interface EfficiencyValueConfig {
    valueHeader: string;
    valueColor: string;
    formatValue: (value: number) => string;
    noResultsText: string;
    /** Whether to append (% of current value) beside each gain. Defaults to true when valueHeader is non-empty. */
    showPercentGain?: boolean;
}

export interface EfficiencyAnalysisProps<R extends ResourceKey = number> {
    efficiencyResults: Map<string, EfficiencyPathInfo<R>>;
    /** Optional lazy computation for simulated-wallet "Affordable only" mode. */
    getAffordableResults?: () => Map<string, EfficiencyPathInfo<R>>;
    optimizationTypes: OptimizationType[];
    getResourceImageData: (resourceType: R) => ImageData;
    canAffordResource: (resourceType: R, cost: number) => boolean;
    renderResourceCost?: (
        resourceType: R,
        cost: number,
        options: ResourceCostRenderOptions,
    ) => React.ReactNode;
    /** Optional passive hourly income per resource, enabling Est. Time column and footer ETA. */
    getResourceRatePerHour?: (resourceType: R) => number;
    /** Optional current wallet balance per resource, paired with getResourceRatePerHour. */
    getResourceBalance?: (resourceType: R) => number;
    valueConfigs: Record<string, EfficiencyValueConfig>;
    title?: string;
    notice?: React.ReactNode;
}

export function EfficiencyAnalysis<R extends ResourceKey = number>({
    efficiencyResults,
    getAffordableResults,
    optimizationTypes,
    getResourceImageData,
    canAffordResource,
    renderResourceCost,
    getResourceRatePerHour,
    getResourceBalance,
    valueConfigs,
    title = 'Upgrade Efficiency Analysis',
    notice,
}: EfficiencyAnalysisProps<R>) {
    const [selectedOptimization, setSelectedOptimization] = useState(optimizationTypes[0].id);
    const [upgradeCount, setUpgradeCount] = useState(50);
    const [consolidateUpgrades, setConsolidateUpgrades] = useState(true);
    const [onlyAffordable, setOnlyAffordable] = useState(false);

    const currentOptimization = optimizationTypes.find(opt => opt.id === selectedOptimization);
    const supportsAffordableOnly = Boolean(getAffordableResults);
    const effectiveOnlyAffordable = Boolean(
        onlyAffordable && supportsAffordableOnly && currentOptimization?.showCountSelector,
    );

    const affordableResults = useMemo(() => {
        if (!effectiveOnlyAffordable || !getAffordableResults) {
            return null;
        }
        return getAffordableResults();
    }, [effectiveOnlyAffordable, getAffordableResults]);

    const activeResults = effectiveOnlyAffordable && affordableResults ? affordableResults : efficiencyResults;
    const currentEfficiencyData = activeResults.get(selectedOptimization);
    const currentValueConfig = valueConfigs[selectedOptimization];
    const sortByResource = Boolean(currentOptimization?.sortByResource);

    if (!currentEfficiencyData || !currentValueConfig) {
        return null;
    }

    const limitedEfficiencyData = {
        ...currentEfficiencyData,
        pathUpgrades: !effectiveOnlyAffordable && currentOptimization?.showCountSelector
            ? currentEfficiencyData.pathUpgrades.slice(0, upgradeCount)
            : currentEfficiencyData.pathUpgrades,
    };

    return (
        <ShadowBox background="dark-1" pad="medium">
            <Box gap="medium">
                <Box gap="small">
                    <Box direction="row" gap="medium" justify="between" align="center" wrap>
                        <Text size="medium" weight="bold">{title}</Text>
                        {currentOptimization?.currentValues && (
                            <Box direction="row" gap="medium" align="start" wrap>
                                {currentOptimization.currentValues.map((currentValue, index) => (
                                    <ComponentAndLabel
                                        key={index}
                                        label={currentValue.label}
                                        labelSize="small"
                                        component={currentValue.value}
                                    />
                                ))}
                            </Box>
                        )}
                    </Box>

                    <EfficiencyControls
                        optimizationTypes={optimizationTypes}
                        selectedOptimization={selectedOptimization}
                        onOptimizationChange={setSelectedOptimization}
                        showCountSelector={true}
                        showConsolidation={true}
                        showAffordableOnly={supportsAffordableOnly}
                        upgradeCount={upgradeCount}
                        consolidateUpgrades={consolidateUpgrades}
                        onlyAffordable={effectiveOnlyAffordable}
                        onCountChange={setUpgradeCount}
                        onConsolidationChange={setConsolidateUpgrades}
                        onOnlyAffordableChange={setOnlyAffordable}
                    />

                    {notice}
                </Box>

                <EfficiencyDisplay
                    efficiencyData={limitedEfficiencyData}
                    getResourceImageData={getResourceImageData}
                    canAffordResource={canAffordResource}
                    renderResourceCost={renderResourceCost}
                    valueHeader={currentValueConfig.valueHeader}
                    valueColor={currentValueConfig.valueColor}
                    formatValue={currentValueConfig.formatValue}
                    noResultsText={currentValueConfig.noResultsText}
                    consolidateUpgrades={consolidateUpgrades}
                    sortByResource={sortByResource}
                    showPercentGain={currentValueConfig.showPercentGain}
                    getResourceRatePerHour={getResourceRatePerHour}
                    getResourceBalance={getResourceBalance}
                    onlyAffordable={effectiveOnlyAffordable}
                />
            </Box>
        </ShadowBox>
    );
}
