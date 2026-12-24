"use client";

import { useMemo } from "react";
import { Box, Text } from "grommet";
import styled from "styled-components";
import CoinsDisplay from "../coinsDisplay";
import IconImage from "../base/IconImage";
import TipDisplay, { TipDirection } from "../base/TipDisplay";
import { EfficiencyAnalysis, type ResourceCostRenderOptions } from "./shared/EfficiencyAnalysis";
import type { OptimizationType } from "./shared/EfficiencyControls";
import type { UpgradeVault, UpgradeVaultResourceType } from "../../data/domain/upgradeVault";
import { getCoinsArray, notateNumber } from "../../data/utility";

interface UpgradeVaultOptimizerProps {
    upgradeVault: UpgradeVault;
    lastUpdated: Date;
}

const CompactCoins = styled(Box)`
    span { font-size: 12px; line-height: 18px; }
    > div, > div > div { align-items: center; }
`;

const renderCoinCost = (
    cost: number,
    options: ResourceCostRenderOptions,
) => {
    const coins = (
        <CompactCoins>
            <CoinsDisplay
                coinMap={getCoinsArray(cost)}
                maxCoins={3}
                regularRow
                coinScale={0.85}
                textColor={options.canAfford ? "green-1" : undefined}
            />
        </CompactCoins>
    );

    if (options.showTooltip !== false) {
        return (
            <TipDisplay
                heading="Exact Coin Cost"
                body={<Text size="small">{cost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</Text>}
                direction={TipDirection.Down}
            >
                {coins}
            </TipDisplay>
        );
    }

    return coins;
};

export const UpgradeVaultOptimizer = ({ upgradeVault, lastUpdated }: UpgradeVaultOptimizerProps) => {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return upgradeVault.computeEfficiencyResults();
    }, [upgradeVault, lastUpdated]);

    const nextUnlock = upgradeVault.getNextLockedUpgrade();
    const levelsNeeded = nextUnlock
        ? Math.max(0, nextUnlock.data.unlock_req - upgradeVault.totalVaultLevel)
        : 0;
    const currentDamageMultiplier = upgradeVault.calculateDamageMultiplierWithUpgrades();
    const currentBaseDamage = upgradeVault.calculateBaseDamageWithUpgrades();
    const currentClassExpPercent = upgradeVault.calculateClassExpPercentWithUpgrades();

    const unlockPathOption: OptimizationType = {
        id: "Unlock Path",
        label: "Unlock Path",
        showCountSelector: false,
        showConsolidation: true,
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
                value: <Text size="small">{levelsNeeded} more {levelsNeeded === 1 ? "level" : "levels"} to reach {nextUnlock.data.unlock_req}</Text>,
            },
        ] : undefined,
    };

    const damageMultiplierOption: OptimizationType = {
        id: "Vault Damage Multiplier",
        label: "Vault Damage Multiplier",
        showCountSelector: true,
        showConsolidation: true,
        currentValues: [
            {
                label: "Vault Damage Multiplier",
                value: <Text size="small">{notateNumber(currentDamageMultiplier, "MultiplierInfo")}x</Text>,
            },
        ],
    };

    // Show Unlock Path first while locked rows remain; otherwise lead with Vault Damage Multiplier.
    const optimizationTypes: OptimizationType[] = [
        ...(levelsNeeded > 0 ? [unlockPathOption, damageMultiplierOption] : [damageMultiplierOption, unlockPathOption]),
        {
            id: "Vault Base Damage",
            label: "Vault Base Damage",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Vault Base Damage",
                    value: <Text size="small">{notateNumber(currentBaseDamage)}</Text>,
                },
            ],
        },
        {
            id: "Vault Class EXP Bonus %",
            label: "Vault Class EXP Bonus %",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Vault Class EXP",
                    value: <Text size="small">+{notateNumber(currentClassExpPercent)}%</Text>,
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
                ? "No eligible Upgrade Vault upgrades available."
                : "All Upgrade Vault upgrades are already unlocked.",
        },
        "Vault Damage Multiplier": {
            valueHeader: "Multiplier +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${notateNumber(value, "MultiplierInfo")}x`,
            noResultsText: "No efficient Vault damage multiplier upgrades available.",
        },
        "Vault Base Damage": {
            valueHeader: "Base DMG +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${notateNumber(value)}`,
            noResultsText: "No efficient Vault base damage upgrades available.",
        },
        "Vault Class EXP Bonus %": {
            valueHeader: "Class EXP +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${notateNumber(value)}%`,
            noResultsText: "No efficient Vault Class EXP upgrades available.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            Note: Major Discount lowers coin costs for Blue-band upgrades, so it does not appear in direct stat-gain goals. Level it alongside these goals or via Unlock Path.
        </Text>
    );

    return (
        <EfficiencyAnalysis<UpgradeVaultResourceType>
            efficiencyResults={efficiencyResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={(resourceType) => upgradeVault.getResourceImageData(resourceType)}
            canAffordResource={(resourceType, cost) => upgradeVault.getResourceCount(resourceType) >= cost}
            renderResourceCost={(_resourceType, cost, options) => renderCoinCost(cost, options)}
            valueConfigs={valueConfigs}
            title="Upgrade Vault Optimizer"
            notice={notice}
        />
    );
};
