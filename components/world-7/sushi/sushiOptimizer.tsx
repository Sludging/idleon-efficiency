"use client";

import { useCallback, useMemo } from "react";
import { Box, Text } from "grommet";
import IconImage from "../../base/IconImage";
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
) => (
    <Box direction="row" gap="xsmall" align="center" style={{ whiteSpace: "nowrap" }}>
        <IconImage data={station.getResourceImageData(resourceType)} scale={0.6} />
        <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
            {notateNumber(cost, "Big")}
        </Text>
    </Box>
);

export const SushiOptimizer = ({ station, lastUpdated }: SushiOptimizerProps) => {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return station.computeEfficiencyResults();
    }, [station, lastUpdated]);

    const getAffordableResults = useCallback(() => {
        void lastUpdated;
        return station.computeEfficiencyResults(200, { onlyAffordable: true });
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
            noResultsText: "No Bucks upgrades available. Place Sushi on the board or unlock more upgrades first.",
        },
        "Fuel / Hour": {
            valueHeader: "Fuel / hr +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${notateNumber(value, "Big")}/hr`,
            noResultsText: "No Fuel generation upgrades available.",
        },
        "Fuel Capacity": {
            valueHeader: "Fuel Cap +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${notateNumber(value, "Big")}`,
            noResultsText: "No Fuel Capacity upgrades available.",
        },
        "Knowledge EXP / Cook": {
            valueHeader: "EXP / Cook +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${notateNumber(value, "Small")}`,
            noResultsText: "No Knowledge EXP upgrades available.",
        },
        "Cheapest Levels": {
            valueHeader: "Levels +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${value}`,
            noResultsText: "No Sushi Station upgrades available to level.",
            showPercentGain: false,
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            Wholesale Pricing lowers Bucks costs instead of raising stats directly, so it only appears in Cheapest Levels.
        </Text>
    );

    return (
        <EfficiencyAnalysis<SushiResourceType>
            efficiencyResults={efficiencyResults}
            getAffordableResults={getAffordableResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={(resourceType) => station.getResourceImageData(resourceType)}
            canAffordResource={(resourceType, cost) => station.getResourceCount(resourceType) >= cost}
            renderResourceCost={(resourceType, cost, options) => renderBucksCost(station, resourceType, cost, options)}
            getResourceRatePerHour={() => station.getBucksPerHour()}
            getResourceBalance={(resourceType) => station.getResourceCount(resourceType)}
            valueConfigs={valueConfigs}
            title="Sushi Station Optimizer"
            notice={notice}
        />
    );
};
