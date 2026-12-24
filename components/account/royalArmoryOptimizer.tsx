"use client";

import { useMemo } from "react";
import { Box, Text } from "grommet";
import IconImage from "../base/IconImage";
import TipDisplay, { TipDirection } from "../base/TipDisplay";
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
) => {
    const amount = (
        <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
            {notateNumber(cost)}
        </Text>
    );

    return (
        <Box direction="row" gap="xsmall" align="center" style={{ whiteSpace: "nowrap" }}>
            <IconImage data={armory.getResourceImageData(resourceType)} scale={0.65} />
            {options.showTooltip !== false ? (
                <TipDisplay
                    heading="Exact Material Cost"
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

export const RoyalArmoryOptimizer = ({ armory, lastUpdated }: RoyalArmoryOptimizerProps) => {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return armory.computeEfficiencyResults();
    }, [armory, lastUpdated]);

    const nextUnlock = armory.getNextLockedUpgrade();
    const levelsNeeded = nextUnlock?.data.requiredUpgrades !== undefined
        ? Math.max(0, nextUnlock.data.requiredUpgrades - armory.getTotalUpgradeLevels())
        : 0;
    const totalProduction = armory.getTotalOutpostProduction();
    const totalRankExp = armory.getTotalOutpostRankExpPerHour();
    const castleMaxDamage = armory.getRoyalCastleMaximumDamage();
    const skippedUnminedCount = armory.getSkippedUnminedUpgradeCount();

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
            label: "Outpost Resource Rate",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Total Outpost Production",
                    value: <Text size="small">{notateNumber(totalProduction, "Smaller")}/hr</Text>,
                },
            ],
        },
        {
            id: "Outpost Rank EXP / Hour",
            label: "Outpost Rank EXP / Hour",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Total Rank EXP / Hour",
                    value: <Text size="small">{notateNumber(totalRankExp, "Smaller")}/hr</Text>,
                },
            ],
        },
        {
            id: "Royal Castle Max Damage",
            label: "Royal Castle Max Damage",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Castle Max Damage",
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
                ? "No eligible upgrades found with active Outpost production or enough stockpile."
                : "All Royal Armory upgrades are already unlocked.",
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
            noResultsText: "No efficient Royal Castle damage upgrades available.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            {skippedUnminedCount > 0
                ? `Costs are weighted automatically by live Outpost production per hour. Resources with no active Outpost production are excluded unless you can already afford them (${skippedUnminedCount} unlocked ${skippedUnminedCount === 1 ? "upgrade" : "upgrades"} skipped).`
                : "Costs are weighted automatically by live Outpost production per hour."}
        </Text>
    );

    return (
        <EfficiencyAnalysis<number>
            efficiencyResults={efficiencyResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={(resourceType) => armory.getResourceImageData(resourceType)}
            canAffordResource={(resourceType, cost) => (armory.getResource(resourceType)?.quantity ?? 0) >= cost}
            renderResourceCost={(resourceType, cost, options) => renderMaterialCost(armory, resourceType, cost, options)}
            valueConfigs={valueConfigs}
            title="Royal Armory Optimizer"
            notice={notice}
        />
    );
};
