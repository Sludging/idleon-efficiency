"use client";

import { useMemo } from "react";
import { Box, Text } from "grommet";
import IconImage from "../../base/IconImage";
import TipDisplay, { TipDirection } from "../../base/TipDisplay";
import { EfficiencyAnalysis, type ResourceCostRenderOptions } from "../../account/shared/EfficiencyAnalysis";
import type { OptimizationType } from "../../account/shared/EfficiencyControls";
import type { SushiStation } from "../../../data/domain/world-7/sushi";
import type { SushiResourceType } from "../../../data/domain/world-7/sushiUpgrade";
import { commaNotation, notateNumber } from "../../../data/utility";

interface SushiOptimizerProps {
    station: SushiStation;
    lastUpdated: Date;
}

const renderBucksCost = (
    station: SushiStation,
    resourceType: SushiResourceType,
    cost: number,
    options: ResourceCostRenderOptions,
) => {
    const amount = (
        <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
            {notateNumber(cost, "Big")}
        </Text>
    );

    return (
        <Box direction="row" gap="xsmall" align="center" style={{ whiteSpace: "nowrap" }}>
            <IconImage data={station.getResourceImageData(resourceType)} scale={0.6} />
            {options.showTooltip !== false ? (
                <TipDisplay
                    heading="Exact Sushi Bucks Cost"
                    body={<Text size="small">{cost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</Text>}
                    direction={TipDirection.Down}
                >
                    {amount}
                </TipDisplay>
            ) : (
                amount
            )}
        </Box>
    );
};

export const SushiOptimizer = ({ station, lastUpdated }: SushiOptimizerProps) => {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return station.computeEfficiencyResults();
    }, [station, lastUpdated]);

    const totalLevels = station.upgrades.reduce((sum, upgrade) => sum + upgrade.level, 0);

    const optimizationTypes: OptimizationType[] = [
        {
            id: "Bucks / Hour",
            label: "Bucks / Hour",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Bucks / Hour",
                    value: <Text size="small">{notateNumber(station.getBucksPerHour(), "Big")}/hr</Text>,
                },
            ],
        },
        {
            id: "Fuel / Hour",
            label: "Fuel / Hour",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Fuel / Hour",
                    value: <Text size="small">{notateNumber(station.getFuelPerHour(), "Big")}/hr</Text>,
                },
            ],
        },
        {
            id: "Fuel Capacity",
            label: "Fuel Capacity",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Fuel Capacity",
                    value: <Text size="small">{notateNumber(station.getFuelCapacity(), "Big")}</Text>,
                },
            ],
        },
        {
            id: "Knowledge EXP / Cook",
            label: "Knowledge EXP / Cook",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Knowledge EXP / Cook",
                    value: <Text size="small">{notateNumber(station.getKnowledgeExpPerCook(), "Small")}</Text>,
                },
            ],
        },
        {
            id: "Cheapest Levels",
            label: "Cheapest Levels",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Total Upgrade Levels",
                    value: <Text size="small">{commaNotation(totalLevels)}</Text>,
                },
            ],
        },
    ];

    const valueConfigs = {
        "Bucks / Hour": {
            valueHeader: "Bucks / hr +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${notateNumber(value, "Big")}/hr`,
            noResultsText: "No efficient Bucks upgrades available. Place Sushi on the board or unlock more upgrades.",
        },
        "Fuel / Hour": {
            valueHeader: "Fuel / hr +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${notateNumber(value, "Big")}/hr`,
            noResultsText: "No efficient Fuel generation upgrades available.",
        },
        "Fuel Capacity": {
            valueHeader: "Fuel Cap +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${notateNumber(value, "Big")}`,
            noResultsText: "No efficient Fuel Capacity upgrades available.",
        },
        "Knowledge EXP / Cook": {
            valueHeader: "EXP / Cook +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${notateNumber(value, "Small")}`,
            noResultsText: "No efficient Knowledge EXP upgrades available.",
        },
        "Cheapest Levels": {
            valueHeader: "Levels +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${value}`,
            noResultsText: "No Sushi Station upgrades available to level.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            Note: Wholesale Pricing lowers Bucks costs for all upgrades, so it does not appear in stat-gain goals. Check Cheapest Levels or level it alongside these goals.
        </Text>
    );

    return (
        <EfficiencyAnalysis<SushiResourceType>
            efficiencyResults={efficiencyResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={(resourceType) => station.getResourceImageData(resourceType)}
            canAffordResource={(resourceType, cost) => station.getResourceCount(resourceType) >= cost}
            renderResourceCost={(resourceType, cost, options) => renderBucksCost(station, resourceType, cost, options)}
            valueConfigs={valueConfigs}
            title="Sushi Station Optimizer"
            notice={notice}
        />
    );
};
