"use client";

import { useCallback, useMemo, useState } from "react";
import { Box, Select, Text, TextInput } from "grommet";
import IconImage from "../../base/IconImage";
import ShadowBox from "../../base/ShadowBox";
import SmallButton from "../../base/SmallButton";
import {
    EfficiencyAnalysis,
    formatCompactMultiplier,
    type ResourceCostRenderOptions,
} from "../../account/shared/EfficiencyAnalysis";
import type { OptimizationType } from "../../account/shared/EfficiencyControls";
import { Crop, Farming } from "../../../data/domain/world-6/farming";
import {
    LandRankEfficiencyDomain,
    NightMarketEfficiencyDomain,
    computeLandRankEfficiencyResults,
    computeLandRankFromResetAllocation,
    computeNightMarketEfficiencyResults,
    type LandRankGoalId,
    type LandRankResourceType,
    type NightMarketResourceType,
} from "../../../data/domain/world-6/farmingEfficiency";
import { commaNotation, nFormatter } from "../../../data/utility";

type FarmingOptimizerSection = "nightMarket" | "landRanks";
type LandRankPlannerMode = "nextPoints" | "fromReset";

const LAND_RANK_GOAL_OPTIONS: readonly { readonly id: LandRankGoalId; readonly label: string; readonly statLabel: string }[] = [
    { id: "Crop Evolution", label: "Crop Evolution", statLabel: "Average Plot Evolution" },
    { id: "Crop Value", label: "Crop Value", statLabel: "Average Plot Crop Value" },
    { id: "Land Rank EXP", label: "Land Rank EXP", statLabel: "Average Plot Rank EXP" },
    { id: "Overgrowth Chance", label: "Overgrowth Chance", statLabel: "Overgrowth Chance" },
    { id: "Farming Skill EXP", label: "Farming Skill EXP", statLabel: "Farming EXP Bonus" },
];

const MAX_CUSTOM_LAND_RANK_POINTS = 1_000_000;

function formatPercentChange(current: number, target: number): string | null {
    if (!Number.isFinite(current) || !Number.isFinite(target) || current <= 0) {
        return null;
    }
    const delta = target - current;
    if (Math.abs(delta) <= Math.max(Math.abs(current), Math.abs(target)) * 1e-12) {
        return "0%";
    }
    const pct = (delta / current) * 100;
    const sign = pct > 0 ? "+" : "-";
    const absPct = Math.abs(pct);
    const formatted = absPct >= 1000
        ? nFormatter(absPct, "Smaller")
        : absPct >= 10
            ? absPct.toFixed(1).replace(/\.0$/, "")
            : absPct.toFixed(2).replace(/\.?0+$/, "");
    return `${sign}${formatted}%`;
}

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

function LandRankFromResetPlanner({
    farming,
    lastUpdated,
    starSignEvoEquipped,
    starSignOGEquipped,
    silkRodeChip,
}: FarmingOptimizerProps) {
    const [goal, setGoal] = useState<LandRankGoalId>("Crop Evolution");
    const [customBudgetText, setCustomBudgetText] = useState<string | null>(null);

    const totalPoints = Math.max(0, Math.floor(farming.landRankPointsTotal));
    const parsedBudget = useMemo(() => {
        if (customBudgetText === null) {
            return totalPoints;
        }
        const trimmed = customBudgetText.trim();
        if (trimmed === "") {
            return 0;
        }
        const parsed = Number.parseInt(trimmed, 10);
        if (!Number.isFinite(parsed) || parsed < 0) {
            return 0;
        }
        return Math.min(MAX_CUSTOM_LAND_RANK_POINTS, parsed);
    }, [customBudgetText, totalPoints]);

    const allocation = useMemo(() => {
        void lastUpdated;
        return computeLandRankFromResetAllocation(farming, goal, parsedBudget, {
            starSignEvoEquipped,
            starSignOGEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, goal, parsedBudget, starSignEvoEquipped, starSignOGEquipped, silkRodeChip]);

    const selectedGoalOption = LAND_RANK_GOAL_OPTIONS.find(opt => opt.id === goal) ?? LAND_RANK_GOAL_OPTIONS[0];
    const pctChange = formatPercentChange(allocation.currentValue, allocation.resetValue);
    const statDelta = allocation.resetValue - allocation.currentValue;
    const isUsingCustomBudget = customBudgetText !== null && parsedBudget !== totalPoints;

    return (
        <ShadowBox background="dark-1" pad="medium" gap="medium" data-land-rank-reset-planner>
            <Box direction="row" wrap justify="between" align="start" gap="medium">
                <Box gap="xxsmall">
                    <Text size="medium" weight="bold">Land Rank Reset Planner</Text>
                    <Text size="xsmall" color="grey-2">
                        Shows where to put your Land Rank points after clicking Reset in-game. Lower the point budget if you want to save points for other goals or Seed bonuses.
                    </Text>
                </Box>
                <Box direction="row" wrap gap="large" align="start">
                    <Box gap="xxsmall">
                        <Text size="xsmall" color="accent-2">{selectedGoalOption.statLabel}</Text>
                        <Box direction="row" align="baseline" gap="xsmall" style={{ whiteSpace: "nowrap" }}>
                            <Text size="small">{formatCompactMultiplier(allocation.currentValue)}</Text>
                            <Text size="xsmall" color="accent-2">→</Text>
                            <Text size="small" weight="bold">{formatCompactMultiplier(allocation.resetValue)}</Text>
                        </Box>
                        {pctChange && pctChange !== "0%" ? (
                            <Text size="xsmall" color={statDelta > 0 ? "status-ok" : "status-warning"}>
                                {pctChange}
                            </Text>
                        ) : (
                            <Text size="xsmall" color="accent-2">Same as current</Text>
                        )}
                    </Box>
                    <Box gap="xxsmall">
                        <Text size="xsmall" color="accent-2">Points Used</Text>
                        <Text size="small" weight="bold">
                            {`${commaNotation(allocation.pointsUsed)} / ${commaNotation(allocation.pointBudget)}`}
                        </Text>
                        {allocation.pointsRemaining > 0 && (
                            <Text size="xsmall" color="status-ok">
                                {`${commaNotation(allocation.pointsRemaining)} left for other upgrades`}
                            </Text>
                        )}
                    </Box>
                </Box>
            </Box>

            <Box direction="row" wrap align="center" gap="medium">
                <Box direction="row" gap="small" align="center">
                    <Text size="small">Optimize for:</Text>
                    <Select
                        aria-label="Land Rank reset goal"
                        value={goal}
                        options={[...LAND_RANK_GOAL_OPTIONS]}
                        labelKey="label"
                        valueKey={{ key: "id", reduce: true }}
                        onChange={({ value }) => setGoal(value as LandRankGoalId)}
                    />
                </Box>

                <Box direction="row" gap="small" align="center">
                    <Text size="small">Points to spend:</Text>
                    <Box width="120px">
                        <TextInput
                            aria-label="Points to spend"
                            type="number"
                            min={0}
                            max={MAX_CUSTOM_LAND_RANK_POINTS}
                            value={customBudgetText ?? String(totalPoints)}
                            onChange={(event) => setCustomBudgetText(event.target.value)}
                        />
                    </Box>
                    {isUsingCustomBudget && (
                        <SmallButton
                            color="grey-1"
                            label={`Use all (${commaNotation(totalPoints)})`}
                            onClick={() => setCustomBudgetText(null)}
                        />
                    )}
                </Box>
            </Box>

            <Box gap="xsmall" border={{ side: "top", color: "grey-1" }} pad={{ top: "small" }}>
                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(180px, 2.2fr) repeat(4, minmax(90px, 1fr))",
                        gap: "8px",
                        padding: "4px 8px",
                        alignItems: "center",
                    }}
                >
                    <Text size="xsmall" color="accent-2" weight="bold">Upgrade</Text>
                    <Text size="xsmall" color="accent-2" weight="bold" textAlign="end">Current</Text>
                    <Text size="xsmall" color="accent-2" weight="bold" textAlign="end">After Reset</Text>
                    <Text size="xsmall" color="accent-2" weight="bold" textAlign="end">Change</Text>
                    <Text size="xsmall" color="accent-2" weight="bold" textAlign="end">New Bonus</Text>
                </div>

                {allocation.rows.map((row) => {
                    const deltaLabel = row.levelDelta > 0
                        ? `+${commaNotation(row.levelDelta)}`
                        : row.levelDelta < 0
                            ? `-${commaNotation(Math.abs(row.levelDelta))}`
                            : "No change";
                    const deltaColor = row.levelDelta > 0
                        ? "status-ok"
                        : row.levelDelta < 0
                            ? "status-warning"
                            : "accent-2";
                    const bonusFormatted = row.targetBonus >= 1000
                        ? `+${nFormatter(row.targetBonus, "Smaller")}%`
                        : `+${row.targetBonus.toFixed(1).replace(/\.0$/, "")}%`;

                    return (
                        <div
                            key={row.upgradeId}
                            style={{
                                display: "grid",
                                gridTemplateColumns: "minmax(180px, 2.2fr) repeat(4, minmax(90px, 1fr))",
                                gap: "8px",
                                padding: "8px",
                                alignItems: "center",
                                background: "#1B1D24",
                                border: "1px solid #30333A",
                                opacity: row.unlocked ? 1 : 0.55,
                            }}
                        >
                            <Box direction="row" align="center" gap="xsmall">
                                <IconImage data={Farming.getDayMarketImageData()} scale={0.65} />
                                <Text size="small">
                                    {row.unlocked ? row.name : `${row.name} (Locked)`}
                                </Text>
                            </Box>
                            <Text size="small" color="accent-2" textAlign="end">
                                {`Lv ${commaNotation(row.currentLevel)}`}
                            </Text>
                            <Text size="small" weight="bold" textAlign="end">
                                {`Lv ${commaNotation(row.targetLevel)}`}
                            </Text>
                            <Text size="small" color={deltaColor} textAlign="end">
                                {deltaLabel}
                            </Text>
                            <Text size="small" color="status-ok" textAlign="end">
                                {bonusFormatted}
                            </Text>
                        </div>
                    );
                })}
            </Box>
        </ShadowBox>
    );
}

function LandRankOptimizer({
    farming,
    lastUpdated,
    starSignEvoEquipped,
    starSignOGEquipped,
    silkRodeChip,
}: FarmingOptimizerProps) {
    const [plannerMode, setPlannerMode] = useState<LandRankPlannerMode>("nextPoints");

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
        <Box gap="small" width="100%">
            <Box direction="row" gap="xsmall" align="center">
                <Text size="xsmall" color="accent-2">Mode:</Text>
                <SmallButton
                    primary={plannerMode === "nextPoints"}
                    color={plannerMode === "nextPoints" ? "brand" : "grey-1"}
                    label="Spend Next Points"
                    onClick={() => setPlannerMode("nextPoints")}
                    data-land-rank-mode="nextPoints"
                />
                <SmallButton
                    primary={plannerMode === "fromReset"}
                    color={plannerMode === "fromReset" ? "brand" : "grey-1"}
                    label="From Reset"
                    onClick={() => setPlannerMode("fromReset")}
                    data-land-rank-mode="fromReset"
                />
            </Box>

            {plannerMode === "fromReset" ? (
                <LandRankFromResetPlanner
                    farming={farming}
                    lastUpdated={lastUpdated}
                    starSignEvoEquipped={starSignEvoEquipped}
                    starSignOGEquipped={starSignOGEquipped}
                    silkRodeChip={silkRodeChip}
                />
            ) : (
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
            )}
        </Box>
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
