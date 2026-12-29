"use client";

import { useCallback, useMemo } from "react";
import { Box, Text } from "grommet";
import { EfficiencyAnalysis, type ResourceCostRenderOptions } from "../../account/shared/EfficiencyAnalysis";
import type { OptimizationType } from "../../account/shared/EfficiencyControls";
import IconImage from "../../base/IconImage";
import ShadowBox from "../../base/ShadowBox";
import { Sneaking } from "../../../data/domain/world-6/sneaking";
import { computeSneakingEfficiencyResults } from "../../../data/domain/world-6/sneakingEfficiency";
import { nFormatter } from "../../../data/utility";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useShallow } from "zustand/react/shallow";

const renderJadeCost = (
    _resourceType: number,
    cost: number,
    options: ResourceCostRenderOptions,
) => (
    <Box direction="row" gap="xsmall" align="center" style={{ whiteSpace: "nowrap" }}>
        <IconImage data={Sneaking.getJadeImageData()} scale={0.5} />
        <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
            {nFormatter(cost, "Smaller")}
        </Text>
    </Box>
);

export function SneakingUpgradeOptimizer() {
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated }),
    ));
    const sneaking = theData.get("sneaking") as Sneaking | undefined;

    const bundle = useMemo(() => {
        void lastUpdated;
        return computeSneakingEfficiencyResults(theData, 100);
    }, [theData, lastUpdated]);

    const getAffordableResults = useCallback(() => {
        void lastUpdated;
        return computeSneakingEfficiencyResults(theData, 200, { onlyAffordable: true })?.results ?? new Map();
    }, [theData, lastUpdated]);

    if (!sneaking || !bundle) {
        return (
            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Text size="small" weight="bold">Sneaking Upgrade Optimizer unavailable</Text>
                <Text size="small" color="accent-2">
                    Unlock Sneaking and untie at least one Ninja Twin to rank Jade upgrades.
                </Text>
            </ShadowBox>
        );
    }

    const { currentMetrics } = bundle;
    const fleetJadePerHour = currentMetrics.totalJadePerHour;

    const optimizationTypes: OptimizationType[] = [
        {
            id: "Jade / hr",
            label: "Jade / hr",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Fleet Jade / hr",
                    value: <Text size="small">{`${nFormatter(currentMetrics.totalJadePerHour, "Smaller")}/hr`}</Text>,
                },
            ],
        },
        {
            id: "Sneaking EXP / hr",
            label: "Sneaking EXP / hr",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Fleet EXP / hr",
                    value: <Text size="small">{`${nFormatter(currentMetrics.totalXpPerHour, "Smaller")}/hr`}</Text>,
                },
            ],
        },
        {
            id: "Total Stealth",
            label: "Total Stealth",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Total Stealth",
                    value: <Text size="small">{nFormatter(currentMetrics.totalStealth, "Smaller")}</Text>,
                },
            ],
        },
        {
            id: "Action Speed & Item Find",
            label: "Action Speed & Item Find",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Items / hr",
                    value: <Text size="small">{`${nFormatter(currentMetrics.totalExpectedItemsPerHour, "Smaller")}/hr`}</Text>,
                },
            ],
        },
        {
            id: "Door Damage / hr",
            label: "Door Damage / hr",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: currentMetrics.usingProjectedDoorDamage ? "Projected Door DMG / hr" : "Door Damage / hr",
                    value: <Text size="small">{`${nFormatter(currentMetrics.projectedDoorDamagePerHour, "Smaller")}/hr`}</Text>,
                },
                ...(bundle.nextUnbrokenDoor
                    ? [
                        {
                            label: `Floor ${bundle.nextUnbrokenDoor.floorIndex + 1} Door HP`,
                            value: (
                                <Text size="small">
                                    {`${nFormatter(bundle.nextUnbrokenDoor.remainingHp, "Smaller")} / ${nFormatter(bundle.nextUnbrokenDoor.maxHp, "Smaller")}`}
                                </Text>
                            ),
                        },
                    ]
                    : []),
            ],
        },
    ];

    const valueConfigs = {
        "Jade / hr": {
            valueHeader: "Jade / hr +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}/hr`,
            noResultsText: "No Jade/hr upgrades available for your current Ninja Twin floors.",
        },
        "Sneaking EXP / hr": {
            valueHeader: "EXP / hr +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}/hr`,
            noResultsText: "No Sneaking EXP/hr upgrades available for your current Ninja Twin floors.",
        },
        "Total Stealth": {
            valueHeader: "Stealth +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}`,
            noResultsText: "No Stealth upgrades available.",
        },
        "Action Speed & Item Find": {
            valueHeader: "Items / hr +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}/hr`,
            noResultsText: "No Action Speed or Item Find upgrades available.",
        },
        "Door Damage / hr": {
            valueHeader: "Door DMG / hr +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}/hr`,
            noResultsText: "No Door Damage upgrades available.",
        },
    };

    const notice = (
        <Text size="xsmall" color="accent-2">
            Upgrade costs include your Gold Coupon, Way of Bargain, Emerald Gemstone, Centurion Lineage, Wind Walker talent, and Alchemy discounts. Estimated times use your live Ninja Twin Jade/hr.
        </Text>
    );

    return (
        <EfficiencyAnalysis<number>
            efficiencyResults={bundle.results}
            getAffordableResults={getAffordableResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={() => Sneaking.getJadeImageData()}
            canAffordResource={(_type, cost) => sneaking.jade >= cost}
            renderResourceCost={renderJadeCost}
            getResourceRatePerHour={() => fleetJadePerHour}
            getResourceBalance={() => sneaking.jade}
            valueConfigs={valueConfigs}
            title="Sneaking Jade Upgrades Optimizer"
            notice={notice}
        />
    );
}
