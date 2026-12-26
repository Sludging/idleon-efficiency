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
            label: "Farming EXP",
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [
                {
                    label: "EXP GMO Bonus",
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
            noResultsText: "No upgrades found for Crop Evolution. Unlock Evolution GMO or Super GMO and reach at least 200 (or 100K) of a crop.",
        },
        "Crop Growth Speed": {
            valueHeader: "Growth Speed +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No upgrades found for Growth Speed. Unlock Speed GMO or Super GMO and reach at least 1K (or 100K) of a crop.",
        },
        "Crop Value": {
            valueHeader: "Crop Value +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No upgrades found for Crop Value. Value GMO may be maxed, no crops have 10K+ stock yet, or Crop Value is already at its cap.",
        },
        "Farming EXP (GMO)": {
            valueHeader: "EXP Bonus +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No upgrades found for Farming EXP. Unlock EXP GMO or Super GMO and reach at least 2.5K (or 100K) of a crop.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            {`Compares GMO upgrades against Super GMO using the Magic Beans you have (${nFormatter(farming.magicBeansOwned, "Smaller")} on hand, +${nFormatter(farming.magicBeansFromDepot, "Smaller")} from trading crops). One-time unlocks and OG Fertilizer are not included.`}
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
                    label: "Average Plot Evolution",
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
                    label: "Average Plot Crop Value",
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
                    label: "Average Plot Rank EXP",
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
                    label: "Overgrowth Chance",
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
                    label: "Farming EXP Bonus",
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
            valueHeader: "Evolution +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No Crop Evolution upgrades are unlocked yet.",
        },
        "Crop Value": {
            valueHeader: "Crop Value +",
            valueColor: "status-warning",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No Crop Value upgrades help right now — all your active plots may already be at the cap.",
        },
        "Land Rank EXP": {
            valueHeader: "Rank EXP +",
            valueColor: "status-ok",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No Land Rank EXP upgrades are unlocked yet.",
        },
        "Overgrowth Chance": {
            valueHeader: "Overgrowth +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No Overgrowth upgrades are unlocked yet.",
        },
        "Farming Skill EXP": {
            valueHeader: "Farming EXP +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No Farming EXP upgrades are unlocked yet.",
        },
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            Finds the best mix of Land Rank upgrades for your current plots. Account-wide Seed bonuses (Stealth, Loot, Damage, Stats) are not included because every point gives the same flat bonus.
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
