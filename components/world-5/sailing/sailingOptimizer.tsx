"use client";

import { useMemo, useState } from "react";
import { Box, Button, Select, Text } from "grommet";
import IconImage from "../../base/IconImage";
import ShadowBox from "../../base/ShadowBox";
import SmallButton from "../../base/SmallButton";
import { ComponentAndLabel } from "../../base/TextAndLabel";
import type { Player } from "../../../data/domain/player";
import {
    CaptainTrait,
    IslandStatus,
    Sailing as SailingDomain,
    type Boat,
    type Captain,
    type Island,
} from "../../../data/domain/world-5/sailing/sailing";
import { selectBestArtifactFindPlayer } from "../../../data/domain/world-5/sailing/artifactChance";
import {
    SAILING_SOLVER_ID,
    diffSailingAssignments,
    evaluateSailingMetrics,
    summarizeBoatUpgradePlan,
    type SailingAssignmentLayout,
    type SailingAssignmentMove,
    type SailingBoatEvaluation,
    type SailingBoatUpgradeTarget,
    type SailingObjective,
    type SailingSolverInput,
    type SailingTargetMode,
} from "../../../data/domain/world-5/sailing/sailingSolver";
import { buildSailingSolverInput } from "../../../data/domain/world-5/sailing/sailingSolverInput";
import { commaNotation, nFormatter } from "../../../data/utility";
import { useCombinatorialSolver } from "../../../lib/hooks/useCombinatorialSolver";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useActiveAccountScope } from "../../../lib/providers/userPreferencesStoreProvider";
import { useShallow } from "zustand/react/shallow";

type FleetViewMode = "changed" | "all" | "current";

interface ObjectiveOption {
    readonly value: SailingObjective;
    readonly label: string;
    readonly metricLabel: string;
}

interface TargetSelectOption {
    readonly value: string;
    readonly label: string;
    readonly targetMode: SailingTargetMode;
    readonly islandIndex: number | null;
}

interface BoatUpgradeTargetOption {
    readonly value: SailingBoatUpgradeTarget;
    readonly label: string;
}

const OBJECTIVE_OPTIONS: readonly ObjectiveOption[] = [
    { value: "artifact-find", label: "Artifact Find", metricLabel: "artifacts per hour" },
    { value: "boat-upgrades", label: "Boat Upgrades", metricLabel: "boat upgrade progress" },
    { value: "island-discovery", label: "Island Discovery", metricLabel: "discovery speed" },
    { value: "target-treasure", label: "Farm Specific Island", metricLabel: "loot per hour" },
];

const BOAT_UPGRADE_TARGET_OPTIONS: readonly BoatUpgradeTargetOption[] = [
    { value: "value-breakpoints", label: "Best Stat Boosts" },
    { value: "most-levels", label: "Most Boat Levels" },
    { value: "reach-400", label: "Reach Lv 400 Boats" },
    { value: "push-600", label: "Push Lv 600+ Boats" },
];

const SOLVER_TIME_BUDGET_MS = 5_000;
const OPTIMAL_GAIN_THRESHOLD_PERCENT = 0.01;

function relativeTolerance(a: number, b: number): number {
    return Math.max(Math.abs(a), Math.abs(b)) * 1e-12;
}

function formatCompact(value: number): string {
    if (!Number.isFinite(value)) {
        return "—";
    }
    if (Math.abs(value) >= 1000) {
        return nFormatter(value, "Smaller");
    }
    if (Math.abs(value) >= 10) {
        return value.toFixed(1).replace(/\.0$/, "");
    }
    if (Math.abs(value) >= 0.01 || value === 0) {
        return value.toFixed(2).replace(/\.?0+$/, "");
    }
    return value.toExponential(2);
}

function formatDurationHours(hours: number): string {
    if (!Number.isFinite(hours) || hours <= 0) {
        return "—";
    }
    if (hours < 1 / 60) {
        return "< 1m";
    }
    if (hours < 1) {
        return `${Math.ceil(hours * 60)}m`;
    }
    if (hours < 24) {
        const h = Math.floor(hours);
        const m = Math.round((hours - h) * 60);
        if (m === 60) {
            return h + 1 >= 24 ? "1d" : `${h + 1}h`;
        }
        return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    if (hours < 24 * 365) {
        const d = Math.floor(hours / 24);
        const h = Math.round(hours - d * 24);
        if (h === 24) {
            return d + 1 >= 365 ? "> 1y" : `${d + 1}d`;
        }
        return h > 0 ? `${d}d ${h}h` : `${d}d`;
    }
    return "> 1y";
}

function formatPercentDelta(current: number, recommended: number): string | null {
    const delta = recommended - current;
    if (Math.abs(delta) <= relativeTolerance(current, recommended)) {
        return "0%";
    }
    if (current <= 0) {
        return null;
    }
    const pct = (delta / current) * 100;
    const sign = pct > 0 ? "+" : "";
    return `${sign}${formatCompact(pct)}%`;
}

function formatSignedDelta(delta: number, reference: number = 0): string {
    if (Math.abs(delta) <= relativeTolerance(reference, reference + delta)) {
        return "0";
    }
    const sign = delta > 0 ? "+" : "-";
    return `${sign}${formatCompact(Math.abs(delta))}`;
}

function getCaptainLabel(captainIndex: number | null): string {
    if (captainIndex === null) {
        return "None";
    }
    return `Capt. ${String.fromCharCode(65 + captainIndex)}`;
}

function KpiComparisonCard({
    label,
    currentText,
    recommendedText,
    deltaText,
    deltaColor,
    hasRecommendation,
}: {
    label: string;
    currentText: string;
    recommendedText?: string;
    deltaText?: string;
    deltaColor?: string;
    hasRecommendation: boolean;
}) {
    return (
        <Box gap="xxsmall" style={{ minWidth: "220px", flexShrink: 0 }}>
            <Text size="xsmall" color="accent-2">{label}</Text>
            <Box direction="row" align="baseline" gap="xsmall" style={{ whiteSpace: "nowrap" }}>
                <Text size="large" style={{ whiteSpace: "nowrap" }}>{currentText}</Text>
                {hasRecommendation && recommendedText !== undefined && (
                    <>
                        <Text size="small" color="accent-2">→</Text>
                        <Text size="large" weight="bold" style={{ whiteSpace: "nowrap" }}>{recommendedText}</Text>
                    </>
                )}
            </Box>
            {deltaText !== undefined ? (
                <Text size="xsmall" color={deltaColor ?? "accent-2"}>{deltaText}</Text>
            ) : !hasRecommendation ? (
                <Text size="xsmall" color="accent-2">Current setup</Text>
            ) : null}
        </Box>
    );
}

function CaptainCell({
    captain,
    highlight = false,
}: {
    captain: Captain | undefined;
    highlight?: boolean;
}) {
    if (!captain) {
        return <Text size="xsmall" color="accent-3">Unassigned</Text>;
    }
    return (
        <Box direction="row" align="center" gap="xsmall" wrap>
            <Text size="xsmall" weight="bold" color={highlight ? "status-ok" : undefined}>
                {getCaptainLabel(captain.index)}
            </Text>
            <Box direction="row" align="center" gap="xxsmall" wrap>
                {captain.traits.map((trait, idx) => (
                    <Box
                        key={idx}
                        direction="row"
                        align="center"
                        gap="xxsmall"
                        title={trait.bonus.bonus.replace("{", String(trait.currentBonus))}
                    >
                        <IconImage data={trait.getImageData()} scale={0.5} />
                        <Text size="xsmall" color="accent-2">{`+${formatCompact(trait.currentBonus)}%`}</Text>
                    </Box>
                ))}
            </Box>
        </Box>
    );
}

function IslandCell({
    island,
    evaluation,
    highlight = false,
}: {
    island: Island | undefined;
    evaluation: SailingBoatEvaluation | undefined;
    highlight?: boolean;
}) {
    if (!island) {
        return <Text size="xsmall" color="accent-3">Docked</Text>;
    }
    return (
        <Box direction="row" align="center" gap="xxsmall" wrap>
            <IconImage data={island.getImageData()} scale={0.75} />
            <Text size="xsmall" weight={highlight ? "bold" : undefined} color={highlight ? "status-ok" : undefined}>
                {island.data.name}
            </Text>
            {evaluation && evaluation.tripHours > 0 && (
                <Text size="xsmall" color={evaluation.atMinTravelTime ? "status-ok" : "accent-2"}>
                    {evaluation.atMinTravelTime
                        ? `${formatDurationHours(evaluation.tripHours)} (min)`
                        : formatDurationHours(evaluation.tripHours)}
                </Text>
            )}
        </Box>
    );
}

function getBoatObjectiveRate(objective: SailingObjective, row: SailingBoatEvaluation | undefined): number {
    if (!row) {
        return 0;
    }
    switch (objective) {
        case "island-discovery":
            return row.cloudDiscoverPerHour;
        case "artifact-find":
            return row.expectedArtifactsPerHour;
        case "boat-upgrades":
        case "target-treasure":
            return row.expectedLootPerHour;
    }
}

export default function SailingOptimizer({
    silkRodeChip,
    starSignEquipped,
}: {
    silkRodeChip: boolean;
    starSignEquipped: boolean;
}) {
    const accountScope = useActiveAccountScope();
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated }),
    ));
    const sailing = theData.get("sailing") as SailingDomain | undefined;
    const players = (theData.get("players") as Player[]) ?? [];

    const bestArtifactPlayer = useMemo(
        () => selectBestArtifactFindPlayer(players),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [players, lastUpdated],
    );

    const hiddenIslands = useMemo(
        () => (sailing ? sailing.islands.filter(island => island.status === IslandStatus.Hidden) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [sailing, lastUpdated],
    );

    const discoveredIslands = useMemo(
        () => (sailing ? sailing.islands.filter(island => island.status === IslandStatus.Discoverd) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [sailing, lastUpdated],
    );

    // Pre-build a lightweight artifact-find input to know which islands have eligible unmaxed artifacts.
    const artifactProbeInput = useMemo(() => {
        void lastUpdated;
        if (!sailing) {
            return null;
        }
        return buildSailingSolverInput(theData, bestArtifactPlayer, {
            objective: "artifact-find",
            targetMode: "auto",
            targetIslandIndex: null,
            starSignEquipped,
            silkRodeEquipped: silkRodeChip,
        });
    }, [theData, sailing, bestArtifactPlayer, starSignEquipped, silkRodeChip, lastUpdated]);

    const incompleteArtifactIslands = useMemo(() => {
        if (!artifactProbeInput) {
            return [];
        }
        return artifactProbeInput.islands.filter(
            island => island.discovered && island.eligibleArtifactDenominators.length > 0,
        );
    }, [artifactProbeInput]);

    const defaultObjective: SailingObjective = incompleteArtifactIslands.length > 0
        ? "artifact-find"
        : hiddenIslands.length > 0
            ? "island-discovery"
            : "boat-upgrades";

    const [objective, setObjective] = useState<SailingObjective>(defaultObjective);
    const [targetSelection, setTargetSelection] = useState<string>("auto");
    const [boatUpgradeTarget, setBoatUpgradeTarget] = useState<SailingBoatUpgradeTarget>("value-breakpoints");
    const [viewMode, setViewMode] = useState<FleetViewMode>("changed");

    const targetOptions = useMemo<TargetSelectOption[]>(() => {
        if (objective === "island-discovery") {
            if (hiddenIslands.length === 0) {
                return [{
                    value: "all-discovered",
                    label: "All Islands Unlocked",
                    targetMode: "auto",
                    islandIndex: null,
                }];
            }
            return hiddenIslands.map(island => ({
                value: `island-${island.index}`,
                label: `${island.data.name} (${formatCompact(island.discoverProgress)} / ${formatCompact(island.data.unlockQty)})`,
                targetMode: "single-island",
                islandIndex: island.index,
            }));
        }

        if (objective === "artifact-find") {
            const options: TargetSelectOption[] = [
                {
                    value: "auto",
                    label: "Missing Artifacts (Auto)",
                    targetMode: "auto",
                    islandIndex: null,
                },
                {
                    value: "keep-current",
                    label: "Keep Current Routes",
                    targetMode: "keep-current",
                    islandIndex: null,
                },
            ];
            for (const island of incompleteArtifactIslands) {
                const count = island.eligibleArtifactDenominators.length;
                options.push({
                    value: `island-${island.index}`,
                    label: `${island.name} (${count} ${count === 1 ? "artifact" : "artifacts"} left)`,
                    targetMode: "single-island",
                    islandIndex: island.index,
                });
            }
            return options;
        }

        if (objective === "target-treasure") {
            const options: TargetSelectOption[] = discoveredIslands.map(island => ({
                value: `island-${island.index}`,
                label: island.index === 0 ? `${island.data.name} (Gold Bars)` : island.data.name,
                targetMode: "single-island",
                islandIndex: island.index,
            }));
            options.push({
                value: "keep-current",
                label: "Keep Current Routes",
                targetMode: "keep-current",
                islandIndex: null,
            });
            return options;
        }

        // boat-upgrades
        return [
            {
                value: "auto",
                label: "Best Islands (Auto)",
                targetMode: "auto",
                islandIndex: null,
            },
            {
                value: "keep-current",
                label: "Keep Current Routes",
                targetMode: "keep-current",
                islandIndex: null,
            },
        ];
    }, [objective, hiddenIslands, incompleteArtifactIslands, discoveredIslands]);

    const activeTargetOption = useMemo<TargetSelectOption>(() => {
        return targetOptions.find(opt => opt.value === targetSelection) ?? targetOptions[0];
    }, [targetOptions, targetSelection]);

    const solverInput = useMemo<SailingSolverInput | null>(() => {
        void lastUpdated;
        if (!sailing || sailing.boats.length === 0) {
            return null;
        }
        return buildSailingSolverInput(theData, bestArtifactPlayer, {
            objective,
            targetMode: activeTargetOption.targetMode,
            targetIslandIndex: activeTargetOption.islandIndex,
            boatUpgradeTarget,
            starSignEquipped,
            silkRodeEquipped: silkRodeChip,
        });
    }, [
        theData,
        sailing,
        bestArtifactPlayer,
        objective,
        activeTargetOption,
        boatUpgradeTarget,
        starSignEquipped,
        silkRodeChip,
        lastUpdated,
    ]);

    const solverRunOptions = useMemo(
        () => ({ timeBudgetMs: SOLVER_TIME_BUDGET_MS }),
        [],
    );

    const {
        status,
        progress,
        result,
        error,
        run,
        cancel,
    } = useCombinatorialSolver<SailingSolverInput, SailingAssignmentLayout>(
        SAILING_SOLVER_ID,
        solverInput,
        {
            accountScope,
            runOptions: solverRunOptions,
        },
    );

    const currentEvaluation = useMemo(
        () => (solverInput ? evaluateSailingMetrics(solverInput, solverInput.baselineLayout) : null),
        [solverInput],
    );

    const recommendedLayout = status === "done" && result ? result.solution : null;

    const recommendedEvaluation = useMemo(
        () => (solverInput && recommendedLayout ? evaluateSailingMetrics(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const moves = useMemo<SailingAssignmentMove[]>(
        () => (solverInput && recommendedLayout ? diffSailingAssignments(solverInput.baselineLayout, recommendedLayout) : []),
        [solverInput, recommendedLayout],
    );

    const moveByBoat = useMemo(() => {
        const map = new Map<number, SailingAssignmentMove>();
        for (const move of moves) {
            map.set(move.boatIndex, move);
        }
        return map;
    }, [moves]);

    const boatUpgradePlan = useMemo(() => {
        if (!solverInput || objective !== "boat-upgrades") {
            return null;
        }
        return summarizeBoatUpgradePlan(solverInput, recommendedLayout ?? solverInput.baselineLayout);
    }, [solverInput, objective, recommendedLayout]);

    const captainByIndex = useMemo(() => {
        const map = new Map<number, Captain>();
        if (sailing) {
            for (const captain of sailing.captains) {
                map.set(captain.index, captain);
            }
        }
        return map;
    }, [sailing]);

    const islandByIndex = useMemo(() => {
        const map = new Map<number, Island>();
        if (sailing) {
            for (const island of sailing.islands) {
                map.set(island.index, island);
            }
        }
        return map;
    }, [sailing]);

    const boatByIndex = useMemo(() => {
        const map = new Map<number, Boat>();
        if (sailing) {
            for (const boat of sailing.boats) {
                map.set(boat.index, boat);
            }
        }
        return map;
    }, [sailing]);

    if (!sailing || sailing.boats.length === 0 || !solverInput || !currentEvaluation) {
        return (
            <ShadowBox background="dark-1" pad="medium" gap="small" data-sailing-optimizer-empty>
                <Text size="small" weight="bold">Sailing Optimizer unavailable</Text>
                <Text size="small" color="accent-2">
                    Unlock at least one Boat in Sailing to optimize Captain and Island assignments.
                </Text>
            </ShadowBox>
        );
    }

    const selectedObjectiveOption = OBJECTIVE_OPTIONS.find(opt => opt.value === objective) ?? OBJECTIVE_OPTIONS[0];
    const selectedUpgradeTargetOption = BOAT_UPGRADE_TARGET_OPTIONS.find(opt => opt.value === boatUpgradeTarget)
        ?? BOAT_UPGRADE_TARGET_OPTIONS[0];

    const hasRecommendation = recommendedEvaluation !== null && result !== null;
    const effectiveViewMode: FleetViewMode = !hasRecommendation
        ? "current"
        : (viewMode === "changed" && moves.length === 0 ? "all" : viewMode);
    const isAlreadyOptimal = hasRecommendation && result !== null && result.converged && moves.length === 0;
    const isBreakpointUpgradeMode = objective === "boat-upgrades" && boatUpgradeTarget === "value-breakpoints";
    const objectivePercentLabel = hasRecommendation && result !== null
        ? (objective === "boat-upgrades" && recommendedEvaluation
            ? (isBreakpointUpgradeMode
                ? formatPercentDelta(result.baselineScore, result.score)
                : formatPercentDelta(currentEvaluation.boatLevelsPer24h, recommendedEvaluation.boatLevelsPer24h))
            : formatPercentDelta(result.baselineScore, result.score))
        : null;
    const objectiveSummaryText = hasRecommendation && result !== null
        ? (objective === "boat-upgrades" && recommendedEvaluation
            ? (isBreakpointUpgradeMode
                ? (() => {
                    const jumpCount = recommendedEvaluation.boatBreakpointsPer24h;
                    const jumpWord = jumpCount === 1 ? "big stat jump" : "big stat jumps";
                    if (jumpCount === 0) {
                        return objectivePercentLabel
                            ? `${objectivePercentLabel} faster progress toward your next big stat jump.`
                            : "Faster progress toward your next big stat jump.";
                    }
                    return objectivePercentLabel
                        ? `${objectivePercentLabel} stronger boat upgrades in 24h (${commaNotation(jumpCount)} ${jumpWord}, ${commaNotation(recommendedEvaluation.boatLevelsPer24h)} levels).`
                        : `Stronger boat upgrades in 24h (${commaNotation(jumpCount)} ${jumpWord}, ${commaNotation(recommendedEvaluation.boatLevelsPer24h)} levels).`;
                })()
                : (recommendedEvaluation.boatLevelsPer24h > currentEvaluation.boatLevelsPer24h
                    ? `+${commaNotation(recommendedEvaluation.boatLevelsPer24h - currentEvaluation.boatLevelsPer24h)} more boat levels in 24h${objectivePercentLabel ? ` (${objectivePercentLabel})` : ""}.`
                    : "Faster progress toward your next boat upgrades."))
            : (objectivePercentLabel
                ? `${objectivePercentLabel} ${selectedObjectiveOption.metricLabel}.`
                : `Higher ${selectedObjectiveOption.metricLabel}.`))
        : null;
    const objectiveGainPercent = hasRecommendation && result !== null
        ? (result.baselineScore > 0
            ? ((result.score - result.baselineScore) / result.baselineScore) * 100
            : result.score > 0 ? Infinity : 0)
        : 0;

    const currentByBoat = new Map<number, SailingBoatEvaluation>();
    for (const row of currentEvaluation.perBoat) {
        currentByBoat.set(row.boatIndex, row);
    }
    const recommendedByBoat = new Map<number, SailingBoatEvaluation>();
    if (recommendedEvaluation) {
        for (const row of recommendedEvaluation.perBoat) {
            recommendedByBoat.set(row.boatIndex, row);
        }
    }

    const selectedHiddenIsland = objective === "island-discovery" && activeTargetOption.islandIndex !== null
        ? islandByIndex.get(activeTargetOption.islandIndex)
        : undefined;
    const hiddenRemaining = selectedHiddenIsland
        ? Math.max(0, selectedHiddenIsland.data.unlockQty - Math.max(0, selectedHiddenIsland.discoverProgress))
        : 0;

    const makeDeltaDisplay = (current: number, recommended: number | undefined, unit: string) => {
        if (!hasRecommendation || recommended === undefined) {
            return { text: undefined, color: "accent-2" };
        }
        const delta = recommended - current;
        const tol = relativeTolerance(current, recommended);
        if (Math.abs(delta) <= tol) {
            return { text: "No change", color: "accent-2" };
        }
        const pct = formatPercentDelta(current, recommended);
        return {
            text: `${formatSignedDelta(delta, current)}${unit}${pct ? ` (${pct})` : ""}`,
            color: delta > 0 ? "status-ok" : "status-warning",
        };
    };

    const rateUnitLabel = " / hr";

    return (
        <Box as="section" id="sailing-optimizer" gap="medium" aria-label="Sailing Fleet Optimizer">
            <ShadowBox background="dark-1" pad="medium" gap="medium">
                <Box direction="row" wrap justify="between" align="end" gap="medium">
                    <Box direction="row" wrap align="end" gap="small">
                        <Box width="240px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="sailing-optimizer-objective">
                                        <Text size="xsmall" color="accent-2">Goal</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="sailing-optimizer-objective"
                                        aria-label="Optimization goal"
                                        size="medium"
                                        options={[...OBJECTIVE_OPTIONS]}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={selectedObjectiveOption}
                                        onChange={({ option }) => {
                                            const nextObj = (option as ObjectiveOption).value;
                                            setObjective(nextObj);
                                            setTargetSelection("auto");
                                        }}
                                    />
                                }
                            />
                        </Box>

                        {objective === "boat-upgrades" && (
                            <Box width="240px">
                                <ComponentAndLabel
                                    label={
                                        <label htmlFor="sailing-optimizer-upgrade-goal">
                                            <Text size="xsmall" color="accent-2">Upgrade Priority</Text>
                                        </label>
                                    }
                                    component={
                                        <Select
                                            id="sailing-optimizer-upgrade-goal"
                                            aria-label="Boat upgrade priority"
                                            size="medium"
                                            options={[...BOAT_UPGRADE_TARGET_OPTIONS]}
                                            labelKey="label"
                                            valueKey={{ key: "value", reduce: false }}
                                            value={selectedUpgradeTargetOption}
                                            onChange={({ option }) => setBoatUpgradeTarget((option as BoatUpgradeTargetOption).value)}
                                        />
                                    }
                                />
                            </Box>
                        )}

                        <Box width="290px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="sailing-optimizer-target">
                                        <Text size="xsmall" color="accent-2">Islands</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="sailing-optimizer-target"
                                        aria-label="Islands"
                                        size="medium"
                                        options={targetOptions}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={activeTargetOption}
                                        onChange={({ option }) => setTargetSelection((option as TargetSelectOption).value)}
                                    />
                                }
                            />
                        </Box>

                        {status === "running" ? (
                            <Button
                                label={<Text size="small">Cancel</Text>}
                                onClick={cancel}
                                data-optimizer-cancel
                            />
                        ) : (
                            <Button
                                primary
                                color="brand"
                                label={<Text size="small">Optimize</Text>}
                                onClick={() => run()}
                                data-optimizer-run
                            />
                        )}
                    </Box>

                    <Box direction="row" wrap align="center" gap="small">
                        <Text size="xsmall" color="accent-2">
                            {`${sailing.boats.length} ${sailing.boats.length === 1 ? "Boat" : "Boats"} · ${sailing.captains.length} ${sailing.captains.length === 1 ? "Captain" : "Captains"} · Min Trip ${Math.round(solverInput.minTravelTimeMinutes)}m`}
                        </Text>
                    </Box>
                </Box>

                {(status === "running" || status === "cancelled" || status === "error" || hasRecommendation) && (
                    <Box direction="row" wrap justify="between" align="center" gap="small">
                        {status === "running" && (
                            <Text size="small" color="accent-2" data-optimizer-progress>
                                {progress ? "Checking fleet setups…" : "Finding best fleet…"}
                            </Text>
                        )}
                        {status === "cancelled" && (
                            <Text size="small" color="accent-2">Stopped.</Text>
                        )}
                        {status === "error" && (
                            <Text size="small" color="status-critical">
                                {error ?? "Could not find a fleet setup."}
                            </Text>
                        )}
                        {hasRecommendation && result && (
                            <Box direction="row" wrap align="center" gap="small">
                                {isAlreadyOptimal ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        Your fleet is already set up as well as possible.
                                    </Text>
                                ) : moves.length === 0 ? (
                                    <Text size="small" color="status-warning" data-optimizer-summary>
                                        Your current fleet is already the best option found.
                                    </Text>
                                ) : objectiveGainPercent > 0 && objectiveGainPercent < OPTIMAL_GAIN_THRESHOLD_PERCENT ? (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        Your fleet is almost optimal (less than 0.01% gain available).
                                    </Text>
                                ) : (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        {objectiveSummaryText}
                                    </Text>
                                )}
                                {!result.converged && moves.length > 0 && (
                                    <Text size="xsmall" color="status-warning">
                                        Stopped early at the time limit; showing the best setup found so far.
                                    </Text>
                                )}
                            </Box>
                        )}
                    </Box>
                )}

                {objective === "island-discovery" && hiddenIslands.length === 0 && (
                    <Text size="xsmall" color="accent-2">
                        All islands are already unlocked. Showing how fast your fleet would discover new islands.
                    </Text>
                )}

                {objective !== "island-discovery" && sailing.unendingSearchBonus > 0 && (
                    <Text size="xsmall" color="grey-2" data-sailing-pile-note>
                        {`Tip: Keeping 1 open chest slot (${sailing.maxChests - 1}/${sailing.maxChests}) when multiple boats visit the same island can upgrade incoming chests for extra loot and artifact chance.`}
                    </Text>
                )}

                <Box
                    direction="row"
                    wrap
                    pad={{ top: "small" }}
                    border={{ side: "top", color: "grey-1" }}
                    style={{ columnGap: "40px", rowGap: "16px" }}
                    data-optimizer-kpis
                >
                    {objective === "island-discovery" && (
                        <>
                            {(() => {
                                const delta = makeDeltaDisplay(
                                    currentEvaluation.cloudDiscoverPerHour,
                                    recommendedEvaluation?.cloudDiscoverPerHour,
                                    " / hr",
                                );
                                return (
                                    <KpiComparisonCard
                                        label="Discovery Speed"
                                        currentText={`${formatCompact(currentEvaluation.cloudDiscoverPerHour)} / hr`}
                                        recommendedText={recommendedEvaluation ? `${formatCompact(recommendedEvaluation.cloudDiscoverPerHour)} / hr` : undefined}
                                        deltaText={delta.text}
                                        deltaColor={delta.color}
                                        hasRecommendation={hasRecommendation}
                                    />
                                );
                            })()}
                            {selectedHiddenIsland && hiddenRemaining > 0 && (
                                <KpiComparisonCard
                                    label={`Time to Unlock (${selectedHiddenIsland.data.name})`}
                                    currentText={currentEvaluation.cloudDiscoverPerHour > 0
                                        ? formatDurationHours(hiddenRemaining / currentEvaluation.cloudDiscoverPerHour)
                                        : "—"}
                                    recommendedText={recommendedEvaluation && recommendedEvaluation.cloudDiscoverPerHour > 0
                                        ? formatDurationHours(hiddenRemaining / recommendedEvaluation.cloudDiscoverPerHour)
                                        : undefined}
                                    deltaText={hasRecommendation ? `${formatCompact(hiddenRemaining)} left` : undefined}
                                    deltaColor="accent-2"
                                    hasRecommendation={hasRecommendation}
                                />
                            )}
                        </>
                    )}

                    {objective === "artifact-find" && (
                        <>
                            {(() => {
                                const delta = makeDeltaDisplay(
                                    currentEvaluation.expectedArtifactsPerHour,
                                    recommendedEvaluation?.expectedArtifactsPerHour,
                                    " / hr",
                                );
                                return (
                                    <KpiComparisonCard
                                        label="Artifacts"
                                        currentText={`${formatCompact(currentEvaluation.expectedArtifactsPerHour)} / hr`}
                                        recommendedText={recommendedEvaluation ? `${formatCompact(recommendedEvaluation.expectedArtifactsPerHour)} / hr` : undefined}
                                        deltaText={delta.text}
                                        deltaColor={delta.color}
                                        hasRecommendation={hasRecommendation}
                                    />
                                );
                            })()}
                            <KpiComparisonCard
                                label="Average Time per Artifact"
                                currentText={currentEvaluation.expectedArtifactsPerHour > 0
                                    ? formatDurationHours(1 / currentEvaluation.expectedArtifactsPerHour)
                                    : "—"}
                                recommendedText={recommendedEvaluation && recommendedEvaluation.expectedArtifactsPerHour > 0
                                    ? formatDurationHours(1 / recommendedEvaluation.expectedArtifactsPerHour)
                                    : undefined}
                                deltaText={hasRecommendation ? "Across selected islands" : undefined}
                                deltaColor="accent-2"
                                hasRecommendation={hasRecommendation}
                            />
                            {(() => {
                                const delta = makeDeltaDisplay(
                                    currentEvaluation.expectedLootPerHour,
                                    recommendedEvaluation?.expectedLootPerHour,
                                    " / hr",
                                );
                                return (
                                    <KpiComparisonCard
                                        label="Loot"
                                        currentText={`${formatCompact(currentEvaluation.expectedLootPerHour)} / hr`}
                                        recommendedText={recommendedEvaluation ? `${formatCompact(recommendedEvaluation.expectedLootPerHour)} / hr` : undefined}
                                        deltaText={delta.text}
                                        deltaColor={delta.color}
                                        hasRecommendation={hasRecommendation}
                                    />
                                );
                            })()}
                        </>
                    )}

                    {objective === "boat-upgrades" && (
                        <>
                            {isBreakpointUpgradeMode ? (
                                (() => {
                                    const curJumps = currentEvaluation.boatBreakpointsPer24h;
                                    const recJumps = recommendedEvaluation?.boatBreakpointsPer24h;
                                    const curLevels = currentEvaluation.boatLevelsPer24h;
                                    const recLevels = recommendedEvaluation?.boatLevelsPer24h ?? curLevels;
                                    const statImproved = hasRecommendation && result !== null && result.score > result.baselineScore;

                                    if (hasRecommendation && recJumps !== undefined && recJumps < curJumps && statImproved) {
                                        return (
                                            <KpiComparisonCard
                                                label="Stat Power Gained (24h)"
                                                currentText={objectivePercentLabel ?? "Higher"}
                                                recommendedText={undefined}
                                                deltaText={`${commaNotation(recJumps)} higher-tier ${recJumps === 1 ? "jump" : "jumps"} (${commaNotation(recLevels)} levels)`}
                                                deltaColor="status-ok"
                                                hasRecommendation={false}
                                            />
                                        );
                                    }

                                    const jumpSubtitle = hasRecommendation && recommendedEvaluation
                                        ? (objectivePercentLabel
                                            ? `${objectivePercentLabel} more stat power (${commaNotation(recLevels)} levels)`
                                            : `${commaNotation(recLevels)} levels earned`)
                                        : `Current setup (${commaNotation(curLevels)} levels)`;

                                    return (
                                        <KpiComparisonCard
                                            label="Big Stat Jumps (24h)"
                                            currentText={commaNotation(curJumps)}
                                            recommendedText={recJumps !== undefined ? commaNotation(recJumps) : undefined}
                                            deltaText={jumpSubtitle}
                                            deltaColor={statImproved ? "status-ok" : "accent-2"}
                                            hasRecommendation={hasRecommendation}
                                        />
                                    );
                                })()
                            ) : (
                                (() => {
                                    const delta = makeDeltaDisplay(
                                        currentEvaluation.boatLevelsPer24h,
                                        recommendedEvaluation?.boatLevelsPer24h,
                                        " lv",
                                    );
                                    return (
                                        <KpiComparisonCard
                                            label="Upgrades Earned (24h)"
                                            currentText={`${commaNotation(currentEvaluation.boatLevelsPer24h)} lv`}
                                            recommendedText={recommendedEvaluation ? `${commaNotation(recommendedEvaluation.boatLevelsPer24h)} lv` : undefined}
                                            deltaText={delta.text}
                                            deltaColor={delta.color}
                                            hasRecommendation={hasRecommendation}
                                        />
                                    );
                                })()
                            )}
                            {boatUpgradePlan && (
                                <KpiComparisonCard
                                    label="Ready to Upgrade Now"
                                    currentText={`+${commaNotation(boatUpgradePlan.affordableLevelsNow)} lv`}
                                    recommendedText={undefined}
                                    deltaText={`Across ${boatUpgradePlan.affordableBoatsCount} ${boatUpgradePlan.affordableBoatsCount === 1 ? "boat" : "boats"} with treasures you have`}
                                    deltaColor="accent-2"
                                    hasRecommendation={false}
                                />
                            )}
                            {(() => {
                                const delta = makeDeltaDisplay(
                                    currentEvaluation.expectedLootPerHour,
                                    recommendedEvaluation?.expectedLootPerHour,
                                    " / hr",
                                );
                                return (
                                    <KpiComparisonCard
                                        label="Loot"
                                        currentText={`${formatCompact(currentEvaluation.expectedLootPerHour)} / hr`}
                                        recommendedText={recommendedEvaluation ? `${formatCompact(recommendedEvaluation.expectedLootPerHour)} / hr` : undefined}
                                        deltaText={delta.text}
                                        deltaColor={delta.color}
                                        hasRecommendation={hasRecommendation}
                                    />
                                );
                            })()}
                        </>
                    )}

                    {objective === "target-treasure" && (
                        <>
                            {(() => {
                                const delta = makeDeltaDisplay(
                                    currentEvaluation.expectedLootPerHour,
                                    recommendedEvaluation?.expectedLootPerHour,
                                    " / hr",
                                );
                                return (
                                    <KpiComparisonCard
                                        label="Loot"
                                        currentText={`${formatCompact(currentEvaluation.expectedLootPerHour)} / hr`}
                                        recommendedText={recommendedEvaluation ? `${formatCompact(recommendedEvaluation.expectedLootPerHour)} / hr` : undefined}
                                        deltaText={delta.text}
                                        deltaColor={delta.color}
                                        hasRecommendation={hasRecommendation}
                                    />
                                );
                            })()}
                            {(() => {
                                const curGold = currentEvaluation.expectedLootPerHour * (solverInput.sailingLevel < 5 ? 1 : 0.5);
                                const recGold = recommendedEvaluation
                                    ? recommendedEvaluation.expectedLootPerHour * (solverInput.sailingLevel < 5 ? 1 : 0.5)
                                    : undefined;
                                const delta = makeDeltaDisplay(curGold, recGold, " / hr");
                                return (
                                    <KpiComparisonCard
                                        label="Gold Bars"
                                        currentText={`${formatCompact(curGold)} / hr`}
                                        recommendedText={recGold !== undefined ? `${formatCompact(recGold)} / hr` : undefined}
                                        deltaText={delta.text}
                                        deltaColor={delta.color}
                                        hasRecommendation={hasRecommendation}
                                    />
                                );
                            })()}
                            {(() => {
                                const delta = makeDeltaDisplay(
                                    currentEvaluation.expectedArtifactsPerHour,
                                    recommendedEvaluation?.expectedArtifactsPerHour,
                                    " / hr",
                                );
                                return (
                                    <KpiComparisonCard
                                        label="Artifacts"
                                        currentText={`${formatCompact(currentEvaluation.expectedArtifactsPerHour)} / hr`}
                                        recommendedText={recommendedEvaluation ? `${formatCompact(recommendedEvaluation.expectedArtifactsPerHour)} / hr` : undefined}
                                        deltaText={delta.text}
                                        deltaColor={delta.color}
                                        hasRecommendation={hasRecommendation}
                                    />
                                );
                            })()}
                        </>
                    )}
                </Box>
            </ShadowBox>

            {objective === "boat-upgrades" && boatUpgradePlan && (
                <ShadowBox background="dark-1" pad="medium" gap="small" data-sailing-upgrade-plan>
                    <Box gap="xxsmall">
                        <Text size="small" weight="bold">Suggested Boat Upgrades</Text>
                        {isBreakpointUpgradeMode && (
                            <Text size="xsmall" color="accent-2">
                                Boat Loot jumps sharply every 8 levels and Speed jumps every 7 levels. This focuses on the biggest stat jumps for your treasures, even if it means buying fewer single levels right away.
                            </Text>
                        )}
                        {boatUpgradeTarget === "reach-400" && (
                            <Text size="xsmall" color="accent-2">
                                Focuses on boats below Lv 400 to unlock the Undead Battalion bonus.
                            </Text>
                        )}
                        {boatUpgradeTarget === "push-600" && (
                            <Text size="xsmall" color="accent-2">
                                Focuses on pushing your first 20 boats past Lv 600 for the Nightmariner bonus.
                            </Text>
                        )}
                    </Box>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                            gap: "12px",
                            width: "100%",
                        }}
                    >
                        <Box gap="xsmall" background="dark-2" pad="small" border={{ color: "grey-1", size: "1px" }}>
                            <Text size="xsmall" weight="bold">
                                {`Buy Now (+${commaNotation(boatUpgradePlan.affordableLevelsNow)} levels)`}
                            </Text>
                            {boatUpgradePlan.affordableUpgrades.length === 0 ? (
                                <Text size="xsmall" color="accent-2">
                                    {isBreakpointUpgradeMode
                                        ? "Save your current treasures — none of the highest-value stat jumps are ready to buy yet."
                                        : "No boat upgrades can be bought with your current treasures."}
                                </Text>
                            ) : (
                                <Box gap="xxsmall">
                                    {boatUpgradePlan.affordableUpgrades.slice(0, 10).map((entry) => {
                                        const jumpCount = entry.breakpointsHit ?? 0;
                                        const jumpLabel = jumpCount > 0
                                            ? `, ${jumpCount} stat ${jumpCount === 1 ? "jump" : "jumps"}`
                                            : "";
                                        return (
                                            <Box
                                                key={`${entry.boatIndex}-${entry.upgradeType}`}
                                                direction="row"
                                                justify="between"
                                                align="center"
                                                gap="small"
                                            >
                                                <Text size="xsmall">
                                                    {`Boat ${entry.boatIndex + 1} ${entry.upgradeType === "loot" ? "Loot" : "Speed"}: ${entry.fromLevel} → ${entry.toLevel} (+${entry.toLevel - entry.fromLevel}${jumpLabel})`}
                                                </Text>
                                                <Box direction="row" align="center" gap="xxsmall">
                                                    <IconImage data={SailingDomain.getLootImageData(entry.treasureType)} scale={0.7} />
                                                    <Text size="xsmall" color="green-1">{formatCompact(entry.totalCost)}</Text>
                                                </Box>
                                            </Box>
                                        );
                                    })}
                                    {boatUpgradePlan.affordableUpgrades.length > 10 && (
                                        <Text size="xsmall" color="accent-2">
                                            {`+${boatUpgradePlan.affordableUpgrades.length - 10} more upgrades available`}
                                        </Text>
                                    )}
                                </Box>
                            )}
                        </Box>

                        <Box gap="xsmall" background="dark-2" pad="small" border={{ color: "grey-1", size: "1px" }}>
                            <Text size="xsmall" weight="bold">What to Farm Next</Text>
                            {boatUpgradePlan.bottleneckTreasures.length === 0 ? (
                                <Text size="xsmall" color="accent-2">
                                    All boats already reached this goal.
                                </Text>
                            ) : (
                                <Box gap="xxsmall">
                                    {boatUpgradePlan.bottleneckTreasures.map((entry) => {
                                        const sourceIsland = entry.islandIndex !== null
                                            ? islandByIndex.get(entry.islandIndex)
                                            : undefined;
                                        const needMore = Math.max(0, entry.nextCost - entry.remainingBalance);
                                        const costLabel = entry.isBreakpoint && entry.remainingBalance > 0
                                            ? `Need ${formatCompact(needMore)} more`
                                            : `Cost: ${formatCompact(entry.nextCost)}`;
                                        return (
                                            <Box
                                                key={entry.treasureType}
                                                direction="row"
                                                justify="between"
                                                align="center"
                                                gap="small"
                                            >
                                                <Box direction="row" align="center" gap="xsmall">
                                                    <IconImage data={SailingDomain.getLootImageData(entry.treasureType)} scale={0.75} />
                                                    <Text size="xsmall">
                                                        {entry.isBreakpoint
                                                            ? `Boat ${entry.boatIndex + 1} ${entry.upgradeType === "loot" ? "Loot" : "Speed"} to Lv ${entry.targetLevel}`
                                                            : `Boat ${entry.boatIndex + 1} ${entry.upgradeType === "loot" ? "Loot" : "Speed"}`}
                                                    </Text>
                                                    <Text size="xsmall" color="accent-2">
                                                        {sourceIsland ? `(${sourceIsland.data.name})` : "(Gold Bars · Any island)"}
                                                    </Text>
                                                </Box>
                                                <Text size="xsmall" color="accent-2">
                                                    {costLabel}
                                                </Text>
                                            </Box>
                                        );
                                    })}
                                </Box>
                            )}
                        </Box>
                    </div>
                </ShadowBox>
            )}

            <ShadowBox background="dark-1" pad="medium" gap="small" data-optimizer-moves>
                <Box direction="row" wrap justify="between" align="center" gap="small">
                    <Box gap="xxsmall">
                        <Box direction="row" align="baseline" gap="small" wrap>
                            <Text size="small" weight="bold">Your Fleet</Text>
                            {hasRecommendation && (
                                <Text size="xsmall" color={moves.length > 0 ? "status-ok" : "accent-2"}>
                                    {moves.length === 0
                                        ? "No changes needed"
                                        : `${moves.length} of ${solverInput.boats.length} ${moves.length === 1 ? "boat" : "boats"} to update`}
                                </Text>
                            )}
                        </Box>
                        <Text size="xsmall" color="accent-2">
                            Speed and loot include your Star Sign and Silkrode settings above.
                        </Text>
                    </Box>
                    <Box direction="row" gap="xxsmall" align="center">
                        {(
                            [
                                { value: "changed" as const, label: moves.length > 0 ? `Changed (${moves.length})` : "Changed", disabled: !hasRecommendation || moves.length === 0 },
                                { value: "all" as const, label: "All Boats", disabled: !hasRecommendation },
                                { value: "current" as const, label: "Current", disabled: false },
                            ]
                        ).map((option) => {
                            const active = effectiveViewMode === option.value;
                            return (
                                <SmallButton
                                    key={option.value}
                                    primary={active}
                                    color={active ? "brand" : "grey-1"}
                                    disabled={option.disabled}
                                    label={option.label}
                                    onClick={() => setViewMode(option.value)}
                                    data-optimizer-view={option.value}
                                />
                            );
                        })}
                    </Box>
                </Box>

                <div
                    data-optimizer-fleet
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(265px, 1fr))",
                        gap: "10px",
                        width: "100%",
                    }}
                >
                    {solverInput.boats
                        .filter((boatInput) => effectiveViewMode !== "changed" || moveByBoat.has(boatInput.index))
                        .map((boatInput) => {
                            const boat = boatByIndex.get(boatInput.index);
                            const curRow = currentByBoat.get(boatInput.index);
                            const recRow = recommendedByBoat.get(boatInput.index);
                            const activeRow = effectiveViewMode === "current" ? curRow : (recRow ?? curRow);
                            const move = moveByBoat.get(boatInput.index);
                            const isChanged = effectiveViewMode !== "current" && move !== undefined;

                            const activeCaptain = activeRow && activeRow.captainIndex !== null
                                ? captainByIndex.get(activeRow.captainIndex)
                                : undefined;
                            const activeIsland = activeRow && activeRow.islandIndex !== null
                                ? islandByIndex.get(activeRow.islandIndex)
                                : undefined;
                            const curCaptain = curRow && curRow.captainIndex !== null
                                ? captainByIndex.get(curRow.captainIndex)
                                : undefined;
                            const curIsland = curRow && curRow.islandIndex !== null
                                ? islandByIndex.get(curRow.islandIndex)
                                : undefined;

                            const curRate = getBoatObjectiveRate(objective, curRow);
                            const recRate = getBoatObjectiveRate(objective, recRow);
                            const rateDelta = recRate - curRate;
                            const showRateDiff = effectiveViewMode !== "current" && hasRecommendation && recRow !== undefined;

                            return (
                                <Box
                                    key={boatInput.index}
                                    background="dark-2"
                                    pad="small"
                                    gap="xsmall"
                                    border={{
                                        color: isChanged ? "status-ok" : "grey-1",
                                        size: "1px",
                                    }}
                                    style={{
                                        boxSizing: "border-box",
                                        minWidth: 0,
                                        opacity: effectiveViewMode === "all" && hasRecommendation && !isChanged ? 0.72 : 1,
                                    }}
                                    data-optimizer-boat={boatInput.index}
                                    data-optimizer-changed={String(isChanged)}
                                >
                                    <Box direction="row" justify="between" align="start" gap="xsmall">
                                        <Box gap="xxsmall" style={{ minWidth: 0 }}>
                                            <Box direction="row" align="baseline" gap="xsmall">
                                                <Text size="small" weight="bold">{`Boat ${boatInput.index + 1}`}</Text>
                                                <Text size="xsmall" color="accent-2">
                                                    {`Lv ${boatInput.lootUpgrades + boatInput.speedUpgrades}`}
                                                </Text>
                                            </Box>
                                            {boat && (
                                                <Box direction="row" gap="small" align="center" wrap>
                                                    <Box direction="row" gap="xxsmall" align="center">
                                                        <IconImage data={CaptainTrait.getSpeedImageData()} scale={0.5} />
                                                        <Text size="xsmall" color="accent-2">{formatCompact(boatInput.baseSpeedWithoutCaptain)}</Text>
                                                    </Box>
                                                    <Box direction="row" gap="xxsmall" align="center">
                                                        <IconImage data={CaptainTrait.getLootImageData()} scale={0.5} />
                                                        <Text size="xsmall" color="accent-2">{formatCompact(boatInput.baseLootWithoutCaptain)}</Text>
                                                    </Box>
                                                </Box>
                                            )}
                                        </Box>

                                        <Box align="end" flex={false} style={{ whiteSpace: "nowrap" }}>
                                            <Text size="xsmall" weight="bold">
                                                {`${formatCompact(getBoatObjectiveRate(objective, activeRow))}${rateUnitLabel}`}
                                            </Text>
                                            {showRateDiff && Math.abs(rateDelta) > relativeTolerance(curRate, recRate) && (
                                                <Text size="xsmall" color={rateDelta > 0 ? "status-ok" : "status-warning"}>
                                                    {`${formatSignedDelta(rateDelta, curRate)}${rateUnitLabel}`}
                                                </Text>
                                            )}
                                        </Box>
                                    </Box>

                                    <Box
                                        gap="xsmall"
                                        pad={{ top: "xsmall" }}
                                        border={{ side: "top", color: "grey-1", size: "1px" }}
                                    >
                                        <Box direction="row" align="start" gap="xsmall">
                                            <Text size="xsmall" color="accent-3" style={{ width: "48px", flexShrink: 0 }}>
                                                Captain
                                            </Text>
                                            <Box style={{ minWidth: 0, flex: 1 }}>
                                                {isChanged && move?.captainChanged ? (
                                                    <Box direction="row" align="center" gap="xxsmall" wrap>
                                                        <Text size="xsmall" color="accent-2">{getCaptainLabel(curCaptain?.index ?? null)}</Text>
                                                        <Text size="xsmall" color="accent-2">→</Text>
                                                        <CaptainCell captain={activeCaptain} highlight />
                                                    </Box>
                                                ) : (
                                                    <CaptainCell captain={activeCaptain} />
                                                )}
                                            </Box>
                                        </Box>

                                        <Box direction="row" align="start" gap="xsmall">
                                            <Text size="xsmall" color="accent-3" style={{ width: "48px", flexShrink: 0 }}>
                                                Island
                                            </Text>
                                            <Box style={{ minWidth: 0, flex: 1 }}>
                                                {isChanged && move?.islandChanged ? (
                                                    <Box direction="row" align="center" gap="xxsmall" wrap>
                                                        <Text size="xsmall" color="accent-2">{curIsland?.data.name ?? "Docked"}</Text>
                                                        <Text size="xsmall" color="accent-2">→</Text>
                                                        <IslandCell island={activeIsland} evaluation={activeRow} highlight />
                                                    </Box>
                                                ) : (
                                                    <IslandCell island={activeIsland} evaluation={activeRow} />
                                                )}
                                            </Box>
                                        </Box>
                                    </Box>
                                </Box>
                            );
                        })}
                </div>
            </ShadowBox>
        </Box>
    );
}
