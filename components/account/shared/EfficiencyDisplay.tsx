import React from 'react';
import { Box, Text, DataTable } from 'grommet';
import IconImage from '../../base/IconImage';
import TipDisplay, { TipDirection } from '../../base/TipDisplay';
import {
    compareResourceKeys,
    EfficiencyPathInfo,
    EfficiencyUpgrade,
    ResourceKey,
} from '../../../lib/efficiencyEngine/efficiencyEngine';
import { ImageData } from '../../../data/domain/imageData';
import { ResourceDisplay } from './ResourceDisplay';

export interface ResourceCostRenderOptions {
    canAfford?: boolean;
    textSize?: string;
    showTooltip?: boolean;
}

export interface EfficiencyDisplayProps<R extends ResourceKey = number> {
    efficiencyData: EfficiencyPathInfo<R>;
    getResourceImageData: (resourceType: R) => ImageData;
    canAffordResource: (resourceType: R, cost: number) => boolean;
    renderResourceCost?: (
        resourceType: R,
        cost: number,
        options: ResourceCostRenderOptions,
    ) => React.ReactNode;
    valueHeader: string;
    valueColor: string;
    formatValue: (value: number) => string;
    noResultsText: string;
    consolidateUpgrades?: boolean;
    sortByResource: boolean;
}

interface DataTableUpgradeData<R extends ResourceKey = number> {
    upgrade: EfficiencyUpgrade<R>;
    currentLevel: number;
    targetLevel: number;
    totalValueIncrease: number;
    totalResourceCost: number;
    individualCosts: {
        fromLevel: number;
        toLevel: number;
        cost: number;
        valueIncrease: number;
    }[];
    efficiency?: number;
}

export function EfficiencyDisplay<R extends ResourceKey = number>({
    efficiencyData,
    getResourceImageData,
    canAffordResource,
    renderResourceCost,
    valueHeader,
    valueColor,
    formatValue,
    noResultsText,
    consolidateUpgrades = true,
    sortByResource = false
}: EfficiencyDisplayProps<R>) {
    const renderCost = (
        resourceType: R,
        cost: number,
        options: ResourceCostRenderOptions = {},
    ) => {
        if (renderResourceCost) {
            return renderResourceCost(resourceType, cost, options);
        }

        return (
            <ResourceDisplay
                cost={cost}
                canAfford={options.canAfford}
                resourceImageData={getResourceImageData(resourceType)}
                textSize={options.textSize}
                showTooltip={options.showTooltip}
            />
        );
    };
    // Process the efficiency data based on consolidation setting
    const processedData = React.useMemo(() => {
        if (!consolidateUpgrades) {
            // Return individual upgrades with efficiency calculation
            return efficiencyData.pathUpgrades.map(effUpgrade => ({
                upgrade: effUpgrade.upgrade,
                currentLevel: effUpgrade.upgrade.getLevel(),
                targetLevel: effUpgrade.upgrade.getLevel() + 1, // Show the level after purchase
                totalValueIncrease: effUpgrade.valueIncrease,
                totalResourceCost: effUpgrade.resourceCost,
                efficiency: effUpgrade.efficiency,
                individualCosts: [{
                    fromLevel: effUpgrade.upgrade.getLevel(),
                    toLevel: effUpgrade.upgrade.getLevel() + 1,
                    cost: effUpgrade.resourceCost,
                    valueIncrease: effUpgrade.valueIncrease
                }]
            }));
        }

        // Combine duplicate upgrades into single entries with target levels
        const combinedUpgrades = new Map<number, DataTableUpgradeData<R>>();

        efficiencyData.pathUpgrades.forEach(effUpgrade => {
            const upgradeId = effUpgrade.upgrade.getId();

            if (combinedUpgrades.has(upgradeId)) {
                const existing = combinedUpgrades.get(upgradeId);
                if (!existing) {
                    return;
                }
                existing.targetLevel = effUpgrade.upgrade.getLevel() + 1;
                existing.totalValueIncrease += effUpgrade.valueIncrease;
                existing.totalResourceCost += effUpgrade.resourceCost;
                existing.individualCosts.push({
                    fromLevel: effUpgrade.upgrade.getLevel(),
                    toLevel: effUpgrade.upgrade.getLevel() + 1,
                    cost: effUpgrade.resourceCost,
                    valueIncrease: effUpgrade.valueIncrease
                });
            } else {
                combinedUpgrades.set(upgradeId, {
                    upgrade: effUpgrade.upgrade,
                    currentLevel: effUpgrade.upgrade.getLevel(),
                    targetLevel: effUpgrade.upgrade.getLevel() + 1,
                    totalValueIncrease: effUpgrade.valueIncrease,
                    totalResourceCost: effUpgrade.resourceCost,
                    individualCosts: [{
                        fromLevel: effUpgrade.upgrade.getLevel(),
                        toLevel: effUpgrade.upgrade.getLevel() + 1,
                        cost: effUpgrade.resourceCost,
                        valueIncrease: effUpgrade.valueIncrease
                    }]
                });
            }
        });

        // Calculate average efficiency for each consolidated upgrade and sort
        const consolidatedArray = Array.from(combinedUpgrades.values()).map(combined => ({
            ...combined,
            efficiency: combined.totalResourceCost === 0
                ? Number.POSITIVE_INFINITY
                : combined.totalValueIncrease / combined.totalResourceCost,
        }));

        // Sort by resource type or efficiency
        if (sortByResource) {
            consolidatedArray.sort((a, b) => compareResourceKeys(a.upgrade.getCostType(), b.upgrade.getCostType()));
        } else {
            consolidatedArray.sort((a, b) => (a.efficiency === b.efficiency ? 0 : b.efficiency - a.efficiency));
        }

        return consolidatedArray;
    }, [efficiencyData, consolidateUpgrades, sortByResource]);

    // Calculate total resource costs for all combined upgrades without coercing ResourceKey through strings
    const totalResourceCosts = React.useMemo(() => {
        const costs = new Map<R, number>();

        processedData.forEach(combinedUpgrade => {
            const resourceType = combinedUpgrade.upgrade.getCostType();
            costs.set(resourceType, (costs.get(resourceType) ?? 0) + combinedUpgrade.totalResourceCost);
        });

        return Array.from(costs.entries()).sort(([left], [right]) => compareResourceKeys(left, right));
    }, [processedData]);

    if (processedData.length === 0) {
        return (
            <Box align="center" pad="medium">
                <Text size="small" color="grey-2">
                    {noResultsText}
                </Text>
            </Box>
        );
    }

    return (
        <Box gap="small">
            <Text size="small" weight="bold">Most Efficient Upgrades</Text>
            <DataTable
                columns={[
                    {
                        property: 'name',
                        header: 'Upgrade',
                        render: (data: DataTableUpgradeData<R>) => (
                            <Box direction="row" gap="small" align="center">
                                <IconImage data={data.upgrade.getImageData()} scale={0.4} />
                                <Text size="xsmall">{data.upgrade.getName()}</Text>
                            </Box>
                        )
                    },
                    {
                        property: 'targetLevel',
                        header: consolidateUpgrades ? 'Target Level' : 'Level',
                        render: (data: DataTableUpgradeData<R>) => (
                            consolidateUpgrades ? (
                                <Box direction="row" gap="xsmall">
                                    <Text size="xsmall">+{data.targetLevel - data.currentLevel}</Text>
                                    <Text size="xsmall">({data.currentLevel} → {data.targetLevel})</Text>
                                </Box>
                            ) : (
                                <Text size="xsmall">{data.currentLevel} → {data.targetLevel}</Text>
                            )
                        )
                    },
                    {
                        property: 'totalValueIncrease',
                        header: valueHeader,
                        render: (data: DataTableUpgradeData<R>) => (
                            <Text size="xsmall" color={valueColor}>
                                {formatValue(data.totalValueIncrease)}
                            </Text>
                        )
                    },
                    {
                        property: 'totalCost',
                        header: consolidateUpgrades ? 'Total Cost' : 'Cost',
                        render: (data: DataTableUpgradeData<R>) => {
                            const resourceType = data.upgrade.getCostType();
                            const canAfford = canAffordResource(resourceType, data.totalResourceCost);
                            return consolidateUpgrades ? (
                                <TipDisplay
                                    heading="Individual Level Costs"
                                    body={
                                        <Box gap="xsmall">
                                            {data.individualCosts.map((cost, index) => (
                                                <Box key={index} direction="row" justify="between" gap="medium" align="end">
                                                    <Text size="xsmall">{`Level ${cost.fromLevel} → ${cost.toLevel}:`}</Text>
                                                    <Box direction="row" gap="small" align="center">
                                                        {renderCost(resourceType, cost.cost, {
                                                            textSize: "xsmall",
                                                            showTooltip: false,
                                                        })}
                                                        { formatValue(cost.valueIncrease).length > 0 && (
                                                            <Text size="xsmall" color={valueColor}>
                                                                ({formatValue(cost.valueIncrease)})
                                                            </Text>
                                                        )}
                                                    </Box>
                                                </Box>
                                            ))}
                                        </Box>
                                    }
                                    direction={TipDirection.Down}
                                >
                                    {renderCost(resourceType, data.totalResourceCost, { canAfford, showTooltip: false })}
                                </TipDisplay>
                            ) : (
                                renderCost(resourceType, data.totalResourceCost, { canAfford })
                            );
                        }
                    }
                ]}
                data={processedData}
                background={{
                    body: ["dark-1", "grey-4"]
                }}
            />
            <Box direction="row" justify="between" align="center" pad={{ horizontal: 'small' }}>
                <Box direction="row" gap="medium" align="center" justify="end" fill>
                    <Text size="small" weight="bold">Total Cost:</Text>
                    <Box direction="row" gap="small">
                        {totalResourceCosts.map(([resourceTypeKey, cost]) => {
                            if (cost === 0) return null;
                            const canAffordThis = canAffordResource(resourceTypeKey, cost);
                            return (
                                <React.Fragment key={String(resourceTypeKey)}>
                                    {renderCost(resourceTypeKey, cost, {
                                        canAfford: canAffordThis,
                                        textSize: "small",
                                    })}
                                </React.Fragment>
                            );
                        })}
                    </Box>
                </Box>
            </Box>
        </Box>
    );
} 
