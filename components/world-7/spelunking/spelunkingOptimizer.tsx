"use client";

import { useCallback, useMemo } from "react";
import { Box, Text } from "grommet";
import IconImage from "../../base/IconImage";
import { EfficiencyAnalysis, type ResourceCostRenderOptions } from "../../account/shared/EfficiencyAnalysis";
import type { OptimizationType } from "../../account/shared/EfficiencyControls";
import type { Spelunking, SpelunkingResourceType } from "../../../data/domain/world-7/spelunking";
import { commaNotation, notateNumber } from "../../../data/utility";

interface SpelunkingOptimizerProps {
    spelunking: Spelunking;
    lastUpdated: Date;
}

const formatStamina = (value: number): string => (
    Math.abs(value) >= 10000 ? notateNumber(value, "Smaller") : commaNotation(value)
);

const formatRechargeRate = (value: number): string => (
    Math.abs(value) >= 1000 ? `${notateNumber(value, "Smaller")}/hr` : `${value.toFixed(2)}/hr`
);

const formatGrandChance = (chance: number): string => {
    if (chance <= 0) {
        return "Unavailable";
    }
    if (chance >= 1) {
        return "Guaranteed";
    }
    const denominator = 1 / chance;
    const decimals = denominator < 10 ? 6 : denominator < 100 ? 2 : 0;
    const scale = 10 ** decimals;
    const roundedUp = Math.ceil(denominator * scale) / scale;
    if (roundedUp <= 1) {
        return "1 in >1";
    }
    return `1 in ≈${roundedUp.toLocaleString("en-US", { maximumFractionDigits: decimals })}`;
};

const formatGrandChanceGain = (value: number): string => {
    const percent = value * 100;
    if (percent >= 0.01) {
        return `+${notateNumber(percent, "Smaller")}%`;
    }
    if (percent >= 0.0001) {
        return `+${percent.toFixed(4)}%`;
    }
    return `+${percent.toExponential(2)}%`;
};

const renderAmberCost = (
    spelunking: Spelunking,
    resourceType: SpelunkingResourceType,
    cost: number,
    options: ResourceCostRenderOptions,
) => {
    const denomination = spelunking.currentAmberDenomination;
    return (
        <Box direction="row" gap="xxsmall" align="center" style={{ whiteSpace: "nowrap" }}>
            <IconImage data={spelunking.getResourceImageData(resourceType)} scale={0.42} />
            <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
                {denomination.formatAmount(cost)}
            </Text>
        </Box>
    );
};

export const SpelunkingOptimizer = ({ spelunking, lastUpdated }: SpelunkingOptimizerProps) => {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return spelunking.computeEfficiencyResults();
    }, [spelunking, lastUpdated]);

    const getAffordableResults = useCallback(() => {
        void lastUpdated;
        return spelunking.computeEfficiencyResults(200, { onlyAffordable: true });
    }, [spelunking, lastUpdated]);

    const currentMaxStamina = spelunking.calculateMaxStaminaWithUpgrades();
    const currentGrandChance = spelunking.calculateGrandDiscoveryChanceWithUpgrades();

    const optimizationTypes: OptimizationType[] = [
        {
            id: "Persistent POW",
            label: "POW",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "POW",
                    value: <Text size="small">{notateNumber(spelunking.persistentPower, "Smaller")}</Text>,
                },
            ],
        },
        {
            id: "Saved Amber Gain",
            label: "Amber Gain",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Amber Multiplier",
                    value: <Text size="small">{`${notateNumber(spelunking.savedAmberGainMultiplier, "Smaller")}x`}</Text>,
                },
            ],
        },
        {
            id: "Max Stamina",
            label: "Max Stamina",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Max Stamina",
                    value: <Text size="small">{formatStamina(currentMaxStamina)}</Text>,
                },
            ],
        },
        {
            id: "Stamina Recharge / Hour",
            label: "Stamina Recharge / Hour",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Stamina Recharge",
                    value: <Text size="small">{formatRechargeRate(spelunking.hourlyRecharge)}</Text>,
                },
            ],
        },
        {
            id: "Grand Discovery Chance",
            label: "Grand Discovery Chance",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Grand Discovery Chance",
                    value: <Text size="small">{formatGrandChance(currentGrandChance)}</Text>,
                },
            ],
        },
    ];

    const valueConfigs = {
        "Persistent POW": {
            valueHeader: "POW +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${notateNumber(value, "Smaller")}`,
            noResultsText: "No efficient POW upgrades available.",
        },
        "Saved Amber Gain": {
            valueHeader: "Amber Multi +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${notateNumber(value, "Smaller")}x`,
            noResultsText: "No efficient Amber Gain upgrades available.",
        },
        "Max Stamina": {
            valueHeader: "Max Stamina +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatStamina(value)}`,
            noResultsText: "No efficient Max Stamina upgrades available.",
        },
        "Stamina Recharge / Hour": {
            valueHeader: "Recharge +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatRechargeRate(value)}`,
            noResultsText: "No Stamina Recharge shop upgrades available to level.",
        },
        "Grand Discovery Chance": {
            valueHeader: "Chance +",
            valueColor: "accent-2",
            formatValue: formatGrandChanceGain,
            noResultsText: "No eligible Grand Discovery upgrades available. Unlock Grand Discoveries and find a tunnel's final object first.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            Note: Amber Supply Swap is excluded from Amber Gain because it reduces drop frequency while increasing Amber value.
        </Text>
    );

    return (
        <EfficiencyAnalysis<SpelunkingResourceType>
            efficiencyResults={efficiencyResults}
            getAffordableResults={getAffordableResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={(resourceType) => spelunking.getResourceImageData(resourceType)}
            canAffordResource={(resourceType, cost) => spelunking.getResourceCount(resourceType) >= cost}
            renderResourceCost={(resourceType, cost, options) => renderAmberCost(spelunking, resourceType, cost, options)}
            valueConfigs={valueConfigs}
            title="Spelunking Shop Optimizer"
            notice={notice}
        />
    );
};
