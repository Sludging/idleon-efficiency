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
import { notateNumber } from '../../../data/utility';
import { ResourceDisplay } from './ResourceDisplay';

export interface ResourceCostRenderOptions {
    canAfford?: boolean;
    textSize?: string;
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
    showPercentGain?: boolean;
    getResourceRatePerHour?: (resourceType: R) => number;
    getResourceBalance?: (resourceType: R) => number;
    onlyAffordable?: boolean;
    noAffordableResultsText?: string;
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

function formatPercentGain(gain: number, baseline: number): string | null {
    if (!Number.isFinite(gain) || gain <= 0 || !Number.isFinite(baseline) || baseline <= 0) {
        return null;
    }
    const percent = (gain / baseline) * 100;
    if (!Number.isFinite(percent) || percent <= 0) {
        return null;
    }
    if (percent < 0.01) {
        return '<0.01%';
    }
    if (percent < 10) {
        return `${percent.toFixed(2).replace(/\.?0+$/, '')}%`;
    }
    if (percent < 1000) {
        return `${percent.toFixed(1).replace(/\.0$/, '')}%`;
    }
    return `${notateNumber(percent, 'Smaller')}%`;
}

function formatEtaHours(hours: number): string {
    if (!Number.isFinite(hours) || hours < 0) {
        return '—';
    }
    if (hours === 0) {
        return 'Now';
    }
    if (hours < 1 / 60) {
        return '< 1m';
    }
    if (hours < 1) {
        return `${Math.ceil(hours * 60)}m`;
    }
    if (hours < 24) {
        const wholeHours = Math.floor(hours);
        const mins = Math.round((hours - wholeHours) * 60);
        if (mins === 60) {
            return wholeHours + 1 >= 24 ? '1d' : `${wholeHours + 1}h`;
        }
        return mins > 0 ? `${wholeHours}h ${mins}m` : `${wholeHours}h`;
    }
    if (hours < 24 * 365) {
        const wholeDays = Math.floor(hours / 24);
        const remHours = Math.round(hours - wholeDays * 24);
        if (remHours === 24) {
            return wholeDays + 1 >= 365 ? '> 1y' : `${wholeDays + 1}d`;
        }
        return remHours > 0 ? `${wholeDays}d ${remHours}h` : `${wholeDays}d`;
    }
    return '> 1y';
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
    sortByResource = false,
    showPercentGain = true,
    getResourceRatePerHour,
    getResourceBalance,
    onlyAffordable = false,
    noAffordableResultsText = 'No upgrades are affordable right now with your current resources.',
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
            />
        );
    };

    const processedData = React.useMemo(() => {
        if (!consolidateUpgrades) {
            return efficiencyData.pathUpgrades.map(effUpgrade => ({
                upgrade: effUpgrade.upgrade,
                currentLevel: effUpgrade.upgrade.getLevel(),
                targetLevel: effUpgrade.upgrade.getLevel() + 1,
                totalValueIncrease: effUpgrade.valueIncrease,
                totalResourceCost: effUpgrade.resourceCost,
                efficiency: effUpgrade.efficiency,
                individualCosts: [{
                    fromLevel: effUpgrade.upgrade.getLevel(),
                    toLevel: effUpgrade.upgrade.getLevel() + 1,
                    cost: effUpgrade.resourceCost,
                    valueIncrease: effUpgrade.valueIncrease,
                }],
            }));
        }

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
                    valueIncrease: effUpgrade.valueIncrease,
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
                        valueIncrease: effUpgrade.valueIncrease,
                    }],
                });
            }
        });

        const consolidatedArray = Array.from(combinedUpgrades.values()).map(combined => ({
            ...combined,
            efficiency: combined.totalResourceCost === 0
                ? Number.POSITIVE_INFINITY
                : combined.totalValueIncrease / combined.totalResourceCost,
        }));

        if (sortByResource) {
            consolidatedArray.sort((a, b) => compareResourceKeys(a.upgrade.getCostType(), b.upgrade.getCostType()));
        } else {
            consolidatedArray.sort((a, b) => (a.efficiency === b.efficiency ? 0 : b.efficiency - a.efficiency));
        }

        return consolidatedArray;
    }, [efficiencyData, consolidateUpgrades, sortByResource]);

    const totalResourceCosts = React.useMemo(() => {
        const costs = new Map<R, number>();

        processedData.forEach(combinedUpgrade => {
            const resourceType = combinedUpgrade.upgrade.getCostType();
            costs.set(resourceType, (costs.get(resourceType) ?? 0) + combinedUpgrade.totalResourceCost);
        });

        return Array.from(costs.entries()).sort(([left], [right]) => compareResourceKeys(left, right));
    }, [processedData]);

    const totalValueIncrease = React.useMemo(
        () => processedData.reduce((sum, row) => sum + row.totalValueIncrease, 0),
        [processedData],
    );

    const hasEtaRates = Boolean(getResourceRatePerHour && getResourceBalance);

    const totalEtaHours = React.useMemo(() => {
        if (!getResourceRatePerHour || !getResourceBalance || totalResourceCosts.length === 0) {
            return null;
        }
        let maxWaitHours = 0;
        for (const [resourceType, totalCost] of totalResourceCosts) {
            const balance = getResourceBalance(resourceType);
            const shortfall = Math.max(0, totalCost - balance);
            if (shortfall <= 0) {
                continue;
            }
            const rate = getResourceRatePerHour(resourceType);
            if (!Number.isFinite(rate) || rate <= 0) {
                return Number.POSITIVE_INFINITY;
            }
            const waitHours = shortfall / rate;
            if (waitHours > maxWaitHours) {
                maxWaitHours = waitHours;
            }
        }
        return maxWaitHours;
    }, [getResourceRatePerHour, getResourceBalance, totalResourceCosts]);

    const baselineValue = efficiencyData.initialValue ?? 0;
    const canShowPercent = showPercentGain && valueHeader.length > 0 && baselineValue > 0;
    const totalPercentLabel = canShowPercent ? formatPercentGain(totalValueIncrease, baselineValue) : null;

    if (processedData.length === 0) {
        return (
            <Box align="center" pad="medium">
                <Text size="small" color="grey-2">
                    {onlyAffordable ? noAffordableResultsText : noResultsText}
                </Text>
            </Box>
        );
    }

    const columns = [
        {
            property: 'name',
            header: 'Upgrade',
            render: (data: DataTableUpgradeData<R>) => (
                <Box direction="row" gap="small" align="center">
                    <IconImage data={data.upgrade.getImageData()} scale={0.4} />
                    <Text size="xsmall">{data.upgrade.getName()}</Text>
                </Box>
            ),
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
            ),
        },
        {
            property: 'totalValueIncrease',
            header: valueHeader,
            render: (data: DataTableUpgradeData<R>) => {
                const formatted = formatValue(data.totalValueIncrease);
                if (!formatted) {
                    return null;
                }
                const pct = canShowPercent ? formatPercentGain(data.totalValueIncrease, baselineValue) : null;
                return (
                    <Box direction="row" gap="xsmall" align="baseline" wrap>
                        <Text size="xsmall" color={valueColor}>{formatted}</Text>
                        {pct && (
                            <Text size="xsmall" color="accent-2">{`(+${pct})`}</Text>
                        )}
                    </Box>
                );
            },
        },
        {
            property: 'totalCost',
            header: consolidateUpgrades ? 'Total Cost' : 'Cost',
            render: (data: DataTableUpgradeData<R>) => {
                const resourceType = data.upgrade.getCostType();
                const canAfford = canAffordResource(resourceType, data.totalResourceCost);
                return consolidateUpgrades && data.individualCosts.length > 1 ? (
                    <TipDisplay
                        heading="Individual Level Costs"
                        body={
                            <Box gap="xsmall">
                                {data.individualCosts.map((cost, index) => {
                                    const formattedStepGain = formatValue(cost.valueIncrease);
                                    const stepPct = canShowPercent
                                        ? formatPercentGain(cost.valueIncrease, baselineValue)
                                        : null;
                                    return (
                                        <Box key={index} direction="row" justify="between" gap="medium" align="end">
                                            <Text size="xsmall">{`Level ${cost.fromLevel} → ${cost.toLevel}:`}</Text>
                                            <Box direction="row" gap="small" align="center">
                                                {renderCost(resourceType, cost.cost, { textSize: 'xsmall' })}
                                                {formattedStepGain.length > 0 && (
                                                    <Text size="xsmall" color={valueColor}>
                                                        {stepPct
                                                            ? `(${formattedStepGain}, +${stepPct})`
                                                            : `(${formattedStepGain})`}
                                                    </Text>
                                                )}
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Box>
                        }
                        direction={TipDirection.Down}
                    >
                        {renderCost(resourceType, data.totalResourceCost, { canAfford })}
                    </TipDisplay>
                ) : (
                    renderCost(resourceType, data.totalResourceCost, { canAfford })
                );
            },
        },
        ...(hasEtaRates && !onlyAffordable ? [{
            property: 'eta',
            header: 'Est. Time',
            render: (data: DataTableUpgradeData<R>) => {
                const resourceType = data.upgrade.getCostType();
                const balance = getResourceBalance!(resourceType);
                const shortfall = Math.max(0, data.totalResourceCost - balance);
                if (shortfall <= 0) {
                    return <Text size="xsmall" color="green-1">Now</Text>;
                }
                const rate = getResourceRatePerHour!(resourceType);
                const hours = rate > 0 ? shortfall / rate : Number.POSITIVE_INFINITY;
                return <Text size="xsmall" color="accent-2">{formatEtaHours(hours)}</Text>;
            },
        }] : []),
    ];

    const formattedTotalGain = valueHeader.length > 0 && totalValueIncrease > 0
        ? formatValue(totalValueIncrease)
        : '';

    return (
        <Box gap="small">
            <Text size="small" weight="bold">Most Efficient Upgrades</Text>
            <DataTable
                columns={columns}
                data={processedData}
                background={{
                    body: ['dark-1', 'grey-4'],
                }}
            />
            <Box direction="row" justify="between" align="center" pad={{ horizontal: 'small' }} gap="medium" wrap>
                {formattedTotalGain ? (
                    <Box direction="row" gap="xsmall" align="baseline" wrap>
                        <Text size="small" weight="bold">Total Gain:</Text>
                        <Text size="small" color={valueColor}>{formattedTotalGain}</Text>
                        {totalPercentLabel && (
                            <Text size="small" color="accent-2">{`(+${totalPercentLabel})`}</Text>
                        )}
                    </Box>
                ) : <Box />}

                <Box direction="row" gap="medium" align="center" wrap>
                    <Box direction="row" gap="small" align="center" wrap>
                        <Text size="small" weight="bold">Total Cost:</Text>
                        {totalResourceCosts.map(([resourceTypeKey, cost]) => {
                            if (cost === 0) return null;
                            const canAffordThis = canAffordResource(resourceTypeKey, cost);
                            return (
                                <React.Fragment key={String(resourceTypeKey)}>
                                    {renderCost(resourceTypeKey, cost, {
                                        canAfford: canAffordThis,
                                        textSize: 'small',
                                    })}
                                </React.Fragment>
                            );
                        })}
                    </Box>

                    {hasEtaRates && !onlyAffordable && totalEtaHours !== null && (
                        <Box direction="row" gap="xsmall" align="baseline">
                            <Text size="small" weight="bold">Est. Time:</Text>
                            <Text size="small" color={totalEtaHours === 0 ? 'green-1' : 'accent-2'}>
                                {formatEtaHours(totalEtaHours)}
                            </Text>
                        </Box>
                    )}
                </Box>
            </Box>
        </Box>
    );
}
