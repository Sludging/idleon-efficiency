"use client";

import { useCallback, useMemo, useState } from "react";
import { Box, Text } from "grommet";
import IconImage from "../../base/IconImage";
import SmallButton from "../../base/SmallButton";
import {
    EfficiencyAnalysis,
    formatCompactMultiplier,
    type ResourceCostRenderOptions,
} from "../../account/shared/EfficiencyAnalysis";
import type { OptimizationType } from "../../account/shared/EfficiencyControls";
import { Crop, type Farming } from "../../../data/domain/world-6/farming";
import {
    LandRankEfficiencyDomain,
    NightMarketEfficiencyDomain,
    computeLandRankEfficiencyResults,
    computeNightMarketEfficiencyResults,
    type LandRankResourceType,
    type NightMarketResourceType,
} from "../../../data/domain/world-6/farmingEfficiency";
import { commaNotation, nFormatter } from "../../../data/utility";

type FarmingOptimizerSection = "nightMarket" | "landRanks";

interface FarmingOptimizerProps {
    farming: Farming;
    lastUpdated: Date;
    starSignEvoEquipped: boolean;
    starSignOGEquipped: boolean;
    silkRodeChip: boolean;
}

const renderMagicBeansCost = (
    cost: number,
    options: ResourceCostRenderOptions,
) => (
    <Box direction="row" gap="xsmall" align="center" style={{ whiteSpace: "nowrap" }}>
        <IconImage data={Crop.getMagicBeanIconData()} scale={0.75} />
        <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
            {nFormatter(cost, "Smaller")}
        </Text>
    </Box>
);

const renderLandRankPointsCost = (
    cost: number,
    options: ResourceCostRenderOptions,
) => (
    <Text size={options.textSize ?? "xsmall"} color={options.canAfford ? "green-1" : undefined}>
        {`${commaNotation(cost)} ${cost === 1 ? "pt" : "pts"}`}
    </Text>
);

function NightMarketOptimizer({
    farming,
    lastUpdated,
    starSignEvoEquipped,
    silkRodeChip,
}: Omit<FarmingOptimizerProps, "starSignOGEquipped">) {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return computeNightMarketEfficiencyResults(farming, 100, {
            starSignEvoEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, starSignEvoEquipped, silkRodeChip]);

    const getAffordableResults = useCallback(() => {
        void lastUpdated;
        return computeNightMarketEfficiencyResults(farming, 200, {
            onlyAffordable: true,
            starSignEvoEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, starSignEvoEquipped, silkRodeChip]);

    const currentDomain = useMemo(() => {
        void lastUpdated;
        return new NightMarketEfficiencyDomain(farming, {
            starSignEvoEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, starSignEvoEquipped, silkRodeChip]);

    const currentEvo = currentDomain.evaluateEvolutionMultiplier(currentDomain.upgrades);
    const currentGrowth = currentDomain.evaluateGrowthRate(currentDomain.upgrades);
    const currentValue = currentDomain.evaluateCropValue(currentDomain.upgrades);
    const currentExpGmo = currentDomain.evaluateExpGmoMultiplier(currentDomain.upgrades);

    const optimizationTypes: OptimizationType[] = [
        {
            id: "Crop Evolution",
            label: "Crop Evolution",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Account Crop Evolution",
                    value: <Text size="small">{formatCompactMultiplier(currentEvo)}</Text>,
                },
            ],
        },
        {
            id: "Crop Growth Speed",
            label: "Crop Growth Speed",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Crop Growth Speed",
                    value: <Text size="small">{formatCompactMultiplier(currentGrowth)}</Text>,
                },
            ],
        },
        {
            id: "Crop Value",
            label: "Crop Value",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Account Crop Value",
                    value: <Text size="small">{formatCompactMultiplier(currentValue)}</Text>,
                },
            ],
        },
        {
            id: "Farming EXP (GMO)",
            label: "Farming EXP (GMO)",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "EXP GMO Multiplier",
                    value: <Text size="small">{formatCompactMultiplier(currentExpGmo)}</Text>,
                },
            ],
        },
    ];

    const valueConfigs = {
        "Crop Evolution": {
            valueHeader: "Evolution +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No efficient Crop Evolution GMO upgrades available. Unlock Evolution GMO or Super GMO, or build crop stocks to 200+ / 100K+.",
        },
        "Crop Growth Speed": {
            valueHeader: "Growth Speed +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No efficient Growth Speed GMO upgrades available. Unlock Speed GMO or Super GMO, or build crop stocks to 1K+ / 100K+.",
        },
        "Crop Value": {
            valueHeader: "Crop Value +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No efficient Crop Value GMO upgrades available. Either Value GMO is maxed, crop stocks are below 10K, or Account Crop Value is already at its cap.",
        },
        "Farming EXP (GMO)": {
            valueHeader: "EXP Multi +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No efficient Farming EXP GMO upgrades available. Unlock EXP GMO or Super GMO, or build crop stocks to 2.5K+ / 100K+.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            {`Note: Compares GMO upgrades against Super GMO using your owned Magic Beans (${nFormatter(farming.magicBeansOwned, "Smaller")}; +${nFormatter(farming.magicBeansFromDepot, "Smaller")} available from trading crops). One-level unlocks (Overgrowth, Land Rank) and standalone OG Fertilizer are excluded.`}
        </Text>
    );

    return (
        <EfficiencyAnalysis<NightMarketResourceType>
            efficiencyResults={efficiencyResults}
            getAffordableResults={getAffordableResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={() => Crop.getMagicBeanIconData()}
            canAffordResource={(_resourceType, cost) => farming.magicBeansOwned >= cost}
            renderResourceCost={(_resourceType, cost, options) => renderMagicBeansCost(cost, options)}
            valueConfigs={valueConfigs}
            title="Night Market Optimizer"
            notice={notice}
        />
    );
}

function LandRankOptimizer({
    farming,
    lastUpdated,
    starSignEvoEquipped,
    starSignOGEquipped,
    silkRodeChip,
}: FarmingOptimizerProps) {
    const efficiencyResults = useMemo(() => {
        void lastUpdated;
        return computeLandRankEfficiencyResults(farming, 100, {
            starSignEvoEquipped,
            starSignOGEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, starSignEvoEquipped, starSignOGEquipped, silkRodeChip]);

    const getAffordableResults = useCallback(() => {
        void lastUpdated;
        return computeLandRankEfficiencyResults(farming, 200, {
            onlyAffordable: true,
            starSignEvoEquipped,
            starSignOGEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, starSignEvoEquipped, starSignOGEquipped, silkRodeChip]);

    const currentDomain = useMemo(() => {
        void lastUpdated;
        return new LandRankEfficiencyDomain(farming, {
            starSignEvoEquipped,
            starSignOGEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, starSignEvoEquipped, starSignOGEquipped, silkRodeChip]);

    const unspentPoints = Math.max(0, farming.landRankPointsTotal - farming.landRankPointsSpent);
    const currentEvo = currentDomain.evaluateMeanPlotEvolution(currentDomain.upgrades);
    const currentValue = currentDomain.evaluateMeanPlotCropValue(currentDomain.upgrades);
    const currentRankExp = currentDomain.evaluateMeanPlotLandRankExp(currentDomain.upgrades);
    const currentOg = currentDomain.evaluateOgMultiplier(currentDomain.upgrades);
    const currentFarmExp = currentDomain.evaluateFarmingSkillExpMultiplier(currentDomain.upgrades);

    const optimizationTypes: OptimizationType[] = [
        {
            id: "Crop Evolution",
            label: "Crop Evolution",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Avg Plot Evolution",
                    value: <Text size="small">{formatCompactMultiplier(currentEvo)}</Text>,
                },
                {
                    label: "Points Available",
                    value: <Text size="small">{commaNotation(unspentPoints)}</Text>,
                },
            ],
        },
        {
            id: "Crop Value",
            label: "Crop Value",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Avg Plot Crop Value",
                    value: <Text size="small">{formatCompactMultiplier(currentValue)}</Text>,
                },
                {
                    label: "Points Available",
                    value: <Text size="small">{commaNotation(unspentPoints)}</Text>,
                },
            ],
        },
        {
            id: "Land Rank EXP",
            label: "Land Rank EXP",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Avg Plot Rank EXP",
                    value: <Text size="small">{formatCompactMultiplier(currentRankExp)}</Text>,
                },
                {
                    label: "Points Available",
                    value: <Text size="small">{commaNotation(unspentPoints)}</Text>,
                },
            ],
        },
        {
            id: "Overgrowth Chance",
            label: "Overgrowth Chance",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Account OG Chance",
                    value: <Text size="small">{formatCompactMultiplier(currentOg)}</Text>,
                },
                {
                    label: "Points Available",
                    value: <Text size="small">{commaNotation(unspentPoints)}</Text>,
                },
            ],
        },
        {
            id: "Farming Skill EXP",
            label: "Farming Skill EXP",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "Land Rank EXP Multi",
                    value: <Text size="small">{formatCompactMultiplier(currentFarmExp)}</Text>,
                },
                {
                    label: "Points Available",
                    value: <Text size="small">{commaNotation(unspentPoints)}</Text>,
                },
            ],
        },
    ];

    const valueConfigs = {
        "Crop Evolution": {
            valueHeader: "Avg Evolution +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No unlocked Crop Evolution Land Rank upgrades available.",
        },
        "Crop Value": {
            valueHeader: "Avg Value +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No efficient Crop Value Land Rank upgrades available. All active plots may already be at the Crop Value cap.",
        },
        "Land Rank EXP": {
            valueHeader: "Avg Rank EXP +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No unlocked Land Rank EXP upgrades available.",
        },
        "Overgrowth Chance": {
            valueHeader: "OG Multi +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No unlocked Overgrowth Land Rank upgrades available.",
        },
        "Farming Skill EXP": {
            valueHeader: "EXP Multi +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No unlocked Farming Skill EXP Land Rank upgrades available.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            Note: Balances diminishing-return Land Rank upgrades across your active plot ranks. Fifth-column account bonuses (Seed of Stealth, Seed of Loot, Seed of Damage, Seed of Stats) scale linearly to their cap and are excluded.
        </Text>
    );

    return (
        <EfficiencyAnalysis<LandRankResourceType>
            efficiencyResults={efficiencyResults}
            getAffordableResults={getAffordableResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={() => Crop.getMagicBeanIconData()}
            canAffordResource={(_resourceType, cost) => unspentPoints >= cost}
            renderResourceCost={(_resourceType, cost, options) => renderLandRankPointsCost(cost, options)}
            valueConfigs={valueConfigs}
            title="Land Rank Optimizer"
            notice={notice}
        />
    );
}

export const FarmingOptimizer = ({
    farming,
    lastUpdated,
    starSignEvoEquipped,
    starSignOGEquipped,
    silkRodeChip,
}: FarmingOptimizerProps) => {
    const [section, setSection] = useState<FarmingOptimizerSection>("nightMarket");
    const effectiveSection: FarmingOptimizerSection = section === "landRanks" && !farming.canLevelLandRank
        ? "nightMarket"
        : section;

    return (
        <Box gap="small" width="100%" data-farming-optimizer>
            {farming.canLevelLandRank && (
                <Box direction="row" gap="xsmall" align="center">
                    <SmallButton
                        primary={effectiveSection === "nightMarket"}
                        color={effectiveSection === "nightMarket" ? "brand" : "grey-1"}
                        label="Night Market"
                        onClick={() => setSection("nightMarket")}
                        data-farming-optimizer-section="nightMarket"
                    />
                    <SmallButton
                        primary={effectiveSection === "landRanks"}
                        color={effectiveSection === "landRanks" ? "brand" : "grey-1"}
                        label="Land Ranks"
                        onClick={() => setSection("landRanks")}
                        data-farming-optimizer-section="landRanks"
                    />
                </Box>
            )}

            {effectiveSection === "nightMarket" ? (
                <NightMarketOptimizer
                    farming={farming}
                    lastUpdated={lastUpdated}
                    starSignEvoEquipped={starSignEvoEquipped}
                    silkRodeChip={silkRodeChip}
                />
            ) : (
                <LandRankOptimizer
                    farming={farming}
                    lastUpdated={lastUpdated}
                    starSignEvoEquipped={starSignEvoEquipped}
                    starSignOGEquipped={starSignOGEquipped}
                    silkRodeChip={silkRodeChip}
                />
            )}
        </Box>
    );
};
