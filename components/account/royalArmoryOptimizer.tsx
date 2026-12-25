"use client";

import { useCallback, useMemo } from "react";
import { Box, Text } from "grommet";
import IconImage from "../base/IconImage";
import { EfficiencyAnalysis, type ResourceCostRenderOptions } from "./shared/EfficiencyAnalysis";
import type { OptimizationType } from "./shared/EfficiencyControls";
import type { RoyalArmory } from "../../data/domain/world-6/royalArmory/royalArmory";
import { notateNumber } from "../../data/utility";

interface RoyalArmoryOptimizerProps {
    armory: RoyalArmory;
    lastUpdated: Date;
}

const renderMaterialCost = (
    armory: RoyalArmory,
    resourceType: number,
    cost: number,
    options: ResourceCostRenderOptions,
) => (
    <Box direction="row" gap="xsmall" align="center" style={{ whiteSpace: "nowrap" }}>
        <IconImage data={armory.getResourceImageData(resourceType)} scale={0.65} />
        <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
            {notateNumber(cost)}
        </Text>
    </Box>
);

export const RoyalArmoryOptimizer = ({ armory, lastUpdated }: RoyalArmoryOptimizerProps) => {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return armory.computeEfficiencyResults();
    }, [armory, lastUpdated]);

    const getAffordableResults = useCallback(() => {
        void lastUpdated;
        return armory.computeEfficiencyResults(200, { onlyAffordable: true });
    }, [armory, lastUpdated]);

    const nextUnlock = armory.getNextLockedUpgrade();
    const levelsNeeded = nextUnlock?.data.requiredUpgrades !== undefined
        ? Math.max(0, nextUnlock.data.requiredUpgrades - armory.getTotalUpgradeLevels())
        : 0;
    const totalProduction = armory.getTotalOutpostProduction();
    const totalRankExp = armory.getTotalOutpostRankExpPerHour();
    const castleMaxDamage = armory.getRoyalCastleMaximumDamage();

    const optimizationTypes: OptimizationType[] = [
        {
            id: "Unlock Path",
            label: "Unlock Path",
            showCountSelector: false,
            showConsolidation: true,
            sortByResource: true,
            currentValues: nextUnlock && levelsNeeded > 0 ? [
                {
                    label: "Next Unlock",
                    value: (
                        <Box direction="row" gap="small" align="center">
                            <IconImage data={nextUnlock.getImageData()} scale={0.4} />
                            <Text size="small">{nextUnlock.getName()}</Text>
                        </Box>
                    ),
                },
                {
                    label: "Levels Needed",
                    value: <Text size="small">{levelsNeeded} more {levelsNeeded === 1 ? "level" : "levels"} to reach {nextUnlock.data.requiredUpgrades}</Text>,
                },
            ] : undefined,
        },
        {
            id: "Outpost Resource Rate",
            label: "Outpost Production / hr",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Outpost Production",
                    value: <Text size="small">{notateNumber(totalProduction, "Smaller")}/hr</Text>,
                },
            ],
        },
        {
            id: "Outpost Rank EXP / Hour",
            label: "Outpost Rank EXP / hr",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Rank EXP / hr",
                    value: <Text size="small">{notateNumber(totalRankExp, "Smaller")}/hr</Text>,
                },
            ],
        },
        {
            id: "Royal Castle Max Damage",
            label: "Castle Damage",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Castle Damage",
                    value: <Text size="small">{notateNumber(castleMaxDamage)}</Text>,
                },
            ],
        },
    ];

    const valueConfigs = {
        "Unlock Path": {
            valueHeader: "",
            valueColor: "accent-2",
            formatValue: (_value: number) => "",
            noResultsText: nextUnlock
                ? "No eligible upgrades found with active Outpost production or enough stored materials."
                : "All Royal Armory upgrades are already unlocked.",
            showPercentGain: false,
        },
        "Outpost Resource Rate": {
            valueHeader: "Production / hr +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${notateNumber(value, "Smaller")}/hr`,
            noResultsText: armory.selectedRoyalGuardian
                ? "No efficient Outpost production upgrades available."
                : "Unlock a Royal Guardian character to calculate Outpost production.",
        },
        "Outpost Rank EXP / Hour": {
            valueHeader: "Rank EXP / hr +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${notateNumber(value, "Smaller")}/hr`,
            noResultsText: "No efficient Outpost Rank EXP upgrades available.",
        },
        "Royal Castle Max Damage": {
            valueHeader: "Castle DMG +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${notateNumber(value)}`,
            noResultsText: "No efficient Castle damage upgrades available.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            Costs are weighted automatically by your live Outpost production per hour. Upgrades for materials with 0/hr production are hidden unless you can already afford them.
        </Text>
    );

    return (
        <EfficiencyAnalysis<number>
            efficiencyResults={efficiencyResults}
            getAffordableResults={getAffordableResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={(resourceType) => armory.getResourceImageData(resourceType)}
            canAffordResource={(resourceType, cost) => (armory.getResource(resourceType)?.quantity ?? 0) >= cost}
            renderResourceCost={(resourceType, cost, options) => renderMaterialCost(armory, resourceType, cost, options)}
            getResourceRatePerHour={(resourceType) => armory.totalResourceProduction.get(resourceType) ?? 0}
            getResourceBalance={(resourceType) => armory.getResource(resourceType)?.quantity ?? 0}
            valueConfigs={valueConfigs}
            title="Royal Armory Optimizer"
            notice={notice}
        />
    );
};
