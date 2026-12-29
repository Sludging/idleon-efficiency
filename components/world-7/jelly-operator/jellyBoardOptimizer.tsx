"use client";

import { useCallback, useMemo, useState } from "react";
import { Box, Button, Select, Text } from "grommet";
import IconImage from "../../base/IconImage";
import ShadowBox from "../../base/ShadowBox";
import SmallButton from "../../base/SmallButton";
import { ComponentAndLabel } from "../../base/TextAndLabel";
import TipDisplay from "../../base/TipDisplay";
import type { JellyOperator } from "../../../data/domain/world-7/jellyOperator";
import {
    JELLY_BOARD_COLS,
    JELLY_BOARD_ROWS,
    JELLY_OBSTRUCTION_SLOTS,
    JELLY_OPERATOR_SOLVER_ID,
    JELLY_PROXIMITY_SLOTS,
    diffJellyBoardLayouts,
    evaluateJellyBoard,
    isJellyBoardLayoutCompatibleWithInput,
    recommendNextJellyPlots,
    type JellyBoardLayout,
    type JellyBoardObjective,
    type JellyOperatorSolverInput,
} from "../../../data/domain/world-7/jellyOperatorSolver";
import { buildJellyOperatorSolverInput } from "../../../data/domain/world-7/jellyOperatorSolverInput";
import { nFormatter } from "../../../data/utility";
import { useCombinatorialSolver } from "../../../lib/hooks/useCombinatorialSolver";
import { usePinnedSolverPlan } from "../../../lib/hooks/usePinnedSolverPlan";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useActiveAccountScope } from "../../../lib/providers/userPreferencesStoreProvider";
import { useShallow } from "zustand/react/shallow";

interface ObjectiveOption {
    readonly value: JellyBoardObjective;
    readonly label: string;
}

const OBJECTIVE_OPTIONS: readonly ObjectiveOption[] = [
    { value: "max-dps", label: "Max Operation Damage" },
    { value: "max-cell-xp", label: "Max Cell XP (Hits / Run)" },
    { value: "survive-critical", label: "Max DPS + Critical Condition" },
];

const CELL_COLORS: readonly string[] = [
    "#22C55E", // 0 Amoeba
    "#38BDF8", // 1 Plasmid
    "#F97316", // 2 Ribosome
    "#A855F7", // 3 Organelle
    "#EAB308", // 4 Immunoid
    "#EF4444", // 5 Virus
    "#EC4899", // 6 Mitochondria
    "#6366F1", // 7 Gigacyst
];

const CELL_SHORT_CODES: readonly string[] = ["Am", "Pl", "Ri", "Or", "Im", "Vi", "Mi", "Gi"];
const OBSTRUCTION_SET = new Set<number>(JELLY_OBSTRUCTION_SLOTS);
const PROXIMITY_SET = new Set<number>(JELLY_PROXIMITY_SLOTS);
const PINNED_PLAN_PREFIX = "ie:jelly-operator-board-plan:v1:";
const SOLVER_TIME_BUDGET_MS = 5_000;

function isValidJellyLayout(value: unknown): value is JellyBoardLayout {
    return Boolean(
        value
        && typeof value === "object"
        && Array.isArray((value as Partial<JellyBoardLayout>).placements),
    );
}

function formatCompact(value: number): string {
    if (!Number.isFinite(value)) return "—";
    if (Math.abs(value) >= 1000) return `${value < 0 ? "-" : ""}${nFormatter(Math.abs(value), "Smaller")}`;
    if (Math.abs(value) >= 10) return value.toFixed(1).replace(/\.0$/, "");
    return value.toFixed(2).replace(/\.?0+$/, "");
}

function formatPercentDelta(current: number, recommended: number): string | null {
    const delta = recommended - current;
    if (Math.abs(delta) <= Math.max(Math.abs(current), Math.abs(recommended)) * 1e-12) return "0%";
    if (current <= 0) return null;
    const pct = (delta / current) * 100;
    return `${pct > 0 ? "+" : ""}${formatCompact(pct)}%`;
}

export function JellyBoardOptimizer({ jelly }: { jelly: JellyOperator }) {
    const accountScope = useActiveAccountScope();
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated }),
    ));

    const [objective, setObjective] = useState<JellyBoardObjective>("max-dps");
    const [boardView, setBoardView] = useState<"recommended" | "current">("recommended");

    const solverInput = useMemo<JellyOperatorSolverInput | null>(() => {
        void lastUpdated;
        return buildJellyOperatorSolverInput(theData, objective);
    }, [theData, objective, lastUpdated]);

    const solverRunOptions = useMemo(() => ({ timeBudgetMs: SOLVER_TIME_BUDGET_MS }), []);
    const planScopeKey = useMemo(
        () => JSON.stringify([accountScope ?? "default", objective]),
        [accountScope, objective],
    );

    const {
        status,
        progress,
        result,
        error,
        executionMode,
        run,
        cancel,
    } = useCombinatorialSolver<JellyOperatorSolverInput, JellyBoardLayout>(
        JELLY_OPERATOR_SOLVER_ID,
        solverInput,
        {
            accountScope,
            runOptions: solverRunOptions,
        },
    );

    const countMoves = useCallback(
        (solution: JellyBoardLayout) =>
            (solverInput ? diffJellyBoardLayouts(solverInput.baselineLayout, solution).length : 0),
        [solverInput],
    );

    const isCompatible = useCallback(
        (solution: JellyBoardLayout) =>
            (solverInput ? isJellyBoardLayoutCompatibleWithInput(solverInput, solution) : false),
        [solverInput],
    );

    const { activePlan, clearPlan } = usePinnedSolverPlan<JellyBoardLayout>({
        storagePrefix: PINNED_PLAN_PREFIX,
        scopeKey: planScopeKey,
        status,
        result,
        executionMode,
        hasInput: solverInput !== null,
        countMoves,
        isCompatible,
        isValidSolution: isValidJellyLayout,
    });

    const currentEvaluation = useMemo(
        () => (solverInput ? evaluateJellyBoard(solverInput, solverInput.baselineLayout) : null),
        [solverInput],
    );

    const recommendedLayout = activePlan ? activePlan.solution : null;
    const recommendedEvaluation = useMemo(
        () => (solverInput && recommendedLayout ? evaluateJellyBoard(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const moves = useMemo(
        () => (solverInput && recommendedLayout
            ? diffJellyBoardLayouts(solverInput.baselineLayout, recommendedLayout)
            : []),
        [solverInput, recommendedLayout],
    );

    const plotRecommendations = useMemo(() => {
        if (!solverInput || !currentEvaluation) return [];
        const refDps = recommendedEvaluation?.averageDps ?? currentEvaluation.averageDps;
        return recommendNextJellyPlots(solverInput, refDps, 4);
    }, [solverInput, currentEvaluation, recommendedEvaluation]);

    if (!solverInput || !currentEvaluation) {
        return (
            <ShadowBox background="dark-1" pad="medium" gap="small" data-jelly-optimizer-empty>
                <Text size="small" weight="bold">Jelly Board Optimizer unavailable</Text>
                <Text size="small" color="accent-2">
                    Unlock at least one Jelly Cell to optimize your board layout.
                </Text>
            </ShadowBox>
        );
    }

    const hasRecommendation = recommendedLayout !== null && recommendedEvaluation !== null && activePlan !== null;
    const effectiveBoardView = hasRecommendation ? boardView : "current";
    const displayedEval = effectiveBoardView === "recommended" && recommendedEvaluation
        ? recommendedEvaluation
        : currentEvaluation;

    const appliedMoveCount = activePlan && activePlan.initialMoveCount > moves.length
        ? activePlan.initialMoveCount - moves.length
        : 0;
    const planCompletedByUser = hasRecommendation && moves.length === 0 && activePlan.initialMoveCount > 0;
    const isAlreadyOptimal = hasRecommendation && activePlan.converged && moves.length === 0 && !planCompletedByUser;

    const unlockedSet = new Set(solverInput.unlockedSlots);
    const tileInfo = new Map<number, { cellIndex: number; isCore: boolean; organelleBoosted: boolean; virusInfected: boolean }>();
    for (const placed of displayedEval.placedCells) {
        for (const tile of placed.occupiedSlots) {
            tileInfo.set(tile, {
                cellIndex: placed.cellIndex,
                isCore: tile === placed.coreSlot,
                organelleBoosted: placed.organelleBoosted,
                virusInfected: placed.virusInfected,
            });
        }
    }

    const topRecommendedPlot = plotRecommendations[0];
    const topPlotSlots = new Set<number>();
    if (topRecommendedPlot) {
        const plotMeta = solverInput.plots.find((p) => p.index === topRecommendedPlot.plotIndex);
        if (plotMeta) {
            const sr = Math.floor(plotMeta.startSlot / JELLY_BOARD_COLS);
            const sc = plotMeta.startSlot % JELLY_BOARD_COLS;
            for (let r = 0; r < plotMeta.height; r++) {
                for (let c = 0; c < plotMeta.width; c++) {
                    topPlotSlots.add((sr + r) * JELLY_BOARD_COLS + (sc + c));
                }
            }
        }
    }

    const selectedObjective = OBJECTIVE_OPTIONS.find((opt) => opt.value === objective) ?? OBJECTIVE_OPTIONS[0];
    const upcomingObstructions = jelly.obstructions
        .filter((o) => !o.completed)
        .slice(0, 4);

    return (
        <Box gap="medium" data-jelly-board-optimizer>
            <ShadowBox background="dark-1" pad="medium" gap="medium">
                <Box direction="row" wrap justify="between" align="end" style={{ columnGap: "16px", rowGap: "12px" }}>
                    <Box direction="row" wrap align="end" style={{ columnGap: "12px", rowGap: "8px" }}>
                        <Box width="310px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="jelly-board-objective">
                                        <Text size="xsmall" color="accent-2">Goal</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="jelly-board-objective"
                                        aria-label="Jelly board optimization goal"
                                        size="medium"
                                        options={[...OBJECTIVE_OPTIONS]}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={selectedObjective}
                                        onChange={({ option }) => setObjective((option as ObjectiveOption).value)}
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
                            <Box direction="row" gap="xsmall" align="center">
                                <Button
                                    primary
                                    color="brand"
                                    label={<Text size="small">Optimize Board</Text>}
                                    onClick={() => run({ bypassCache: true })}
                                    data-optimizer-run
                                />
                                {hasRecommendation && (
                                    <Button
                                        color="grey-1"
                                        label={<Text size="small">Clear</Text>}
                                        onClick={clearPlan}
                                        data-optimizer-clear
                                    />
                                )}
                            </Box>
                        )}
                    </Box>

                    <Text size="xsmall" color="accent-2">
                        {`${solverInput.unlockedSlots.length} Unlocked Tiles · ${solverInput.cells.filter((c) => c.unlocked).length} Cell Types · Max ${solverInput.maxViruses} Virus${solverInput.maxViruses === 1 ? "" : "es"}`}
                    </Text>
                </Box>

                {(status === "running" || status === "cancelled" || status === "error" || hasRecommendation) && (
                    <Box direction="row" wrap align="center" style={{ columnGap: "12px", rowGap: "4px" }}>
                        {status === "running" && (
                            <Text size="small" color="accent-2">
                                {progress ? "Packing Jelly cells…" : "Finding best board layout…"}
                            </Text>
                        )}
                        {status === "cancelled" && <Text size="small" color="accent-2">Stopped.</Text>}
                        {status === "error" && (
                            <Text size="small" color="status-critical">{error ?? "Could not solve board layout."}</Text>
                        )}
                        {hasRecommendation && status !== "running" && (
                            <>
                                {planCompletedByUser ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        All board changes applied — your Jelly board matches this plan.
                                    </Text>
                                ) : isAlreadyOptimal ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        Your Jelly board is already packed as strongly as possible for this goal.
                                    </Text>
                                ) : moves.length === 0 ? (
                                    <Text size="small" color="status-warning" data-optimizer-summary>
                                        No better layout was found in time.
                                    </Text>
                                ) : (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        {objective === "max-cell-xp"
                                            ? `${formatPercentDelta(currentEvaluation.totalHitsPerOperation, recommendedEvaluation.totalHitsPerOperation) ?? "More"} hits per run across ${moves.length} ${moves.length === 1 ? "slot change" : "slot changes"}.`
                                            : `${formatPercentDelta(currentEvaluation.totalOperationDamage, recommendedEvaluation.totalOperationDamage) ?? "Higher"} operation damage across ${moves.length} ${moves.length === 1 ? "slot change" : "slot changes"}.`}
                                    </Text>
                                )}
                                {appliedMoveCount > 0 && moves.length > 0 && (
                                    <Text size="xsmall" color="accent-2">
                                        {`${appliedMoveCount} of ${activePlan.initialMoveCount} changes applied · plan stays pinned across save refreshes`}
                                    </Text>
                                )}
                            </>
                        )}
                    </Box>
                )}

                <Box
                    direction="row"
                    wrap
                    pad={{ top: "small" }}
                    border={{ side: "top", color: "grey-1" }}
                    style={{ columnGap: "36px", rowGap: "12px" }}
                >
                    <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                        <Text size="xsmall" color="accent-2">Average DPS</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.averageDps)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.averageDps)}</Text>
                                </>
                            )}
                        </Box>
                        {hasRecommendation && (
                            <Text size="xsmall" color={recommendedEvaluation.averageDps >= currentEvaluation.averageDps ? "status-ok" : "status-warning"}>
                                {formatPercentDelta(currentEvaluation.averageDps, recommendedEvaluation.averageDps) ?? "Updated"}
                            </Text>
                        )}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "200px" }}>
                        <Text size="xsmall" color="accent-2">{`Operation Damage (${solverInput.timeLimitSeconds}s)`}</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.totalOperationDamage)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalOperationDamage)}</Text>
                                </>
                            )}
                        </Box>
                        <Text size="xsmall" color={(recommendedEvaluation ?? currentEvaluation).clearsCurrentTarget ? "status-ok" : "status-warning"}>
                            {(() => {
                                const activeEv = recommendedEvaluation ?? currentEvaluation;
                                const pct = solverInput.currentTargetHp > 0
                                    ? (activeEv.totalOperationDamage / solverInput.currentTargetHp) * 100
                                    : 0;
                                return activeEv.clearsCurrentTarget
                                    ? `Clears Target HP (${formatCompact(solverInput.currentTargetHp)}) in 1 run`
                                    : `${formatCompact(pct)}% of Target HP (${formatCompact(solverInput.currentTargetHp)})`;
                            })()}
                        </Text>
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                        <Text size="xsmall" color="accent-2">Est. Bloodcells / Run</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.estimatedBloodcells)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.estimatedBloodcells)}</Text>
                                </>
                            )}
                        </Box>
                        {(() => {
                            const activeBlood = (recommendedEvaluation ?? currentEvaluation).estimatedBloodcells;
                            const transfusionPct = jelly.getDailyTransfusionPercentage();
                            if (transfusionPct <= 0) return null;
                            const projectedDaily = Math.max(jelly.bestOperationBloodcells, activeBlood) * (transfusionPct / 100);
                            const currentDaily = jelly.getDailyBloodcells();
                            return (
                                <Text size="xsmall" color={projectedDaily > currentDaily * 1.001 ? "status-ok" : "accent-2"}>
                                    {projectedDaily > currentDaily * 1.001
                                        ? `Daily Transfusion: ${formatCompact(currentDaily)} → ${formatCompact(projectedDaily)}`
                                        : `Daily Transfusion: ${formatCompact(currentDaily)}/day`}
                                </Text>
                            );
                        })()}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "160px" }}>
                        <Text size="xsmall" color="accent-2">Hits / Run (Cell XP)</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.totalHitsPerOperation)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalHitsPerOperation)}</Text>
                                </>
                            )}
                        </Box>
                    </Box>
                </Box>
            </ShadowBox>

            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" wrap justify="between" align="center" style={{ columnGap: "12px", rowGap: "8px" }}>
                    <Box gap="xxsmall">
                        <Text size="small" weight="bold">18×10 Jelly Board</Text>
                        <Text size="xsmall" color="accent-2">
                            {`Bright labels mark each cell's core slot. Green border marks Proximity Stimulus slots${topRecommendedPlot ? `; dashed blue marks Top Next Plot (#${topRecommendedPlot.plotIndex + 1})` : ""}.`}
                        </Text>
                    </Box>
                    <Box direction="row" gap="xxsmall">
                        <SmallButton
                            primary={effectiveBoardView === "recommended"}
                            color={effectiveBoardView === "recommended" ? "brand" : "grey-1"}
                            disabled={!hasRecommendation}
                            label="Recommended"
                            onClick={() => setBoardView("recommended")}
                        />
                        <SmallButton
                            primary={effectiveBoardView === "current"}
                            color={effectiveBoardView === "current" ? "brand" : "grey-1"}
                            label="Current"
                            onClick={() => setBoardView("current")}
                        />
                    </Box>
                </Box>

                <Box style={{ overflowX: "auto" }}>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: `repeat(${JELLY_BOARD_COLS}, minmax(30px, 1fr))`,
                            gap: "3px",
                            minWidth: "600px",
                            maxWidth: "820px",
                        }}
                    >
                        {Array.from({ length: JELLY_BOARD_ROWS * JELLY_BOARD_COLS }, (_, slot) => {
                            const isObstruction = OBSTRUCTION_SET.has(slot);
                            const isUnlocked = unlockedSet.has(slot);
                            const isProx = PROXIMITY_SET.has(slot);
                            const isNextPlot = topPlotSlots.has(slot);
                            const info = tileInfo.get(slot);
                            const cellColor = info ? CELL_COLORS[info.cellIndex % CELL_COLORS.length] : undefined;
                            const cellSpec = info ? solverInput.cells.find((c) => c.index === info.cellIndex) : undefined;

                            return (
                                <TipDisplay
                                    key={slot}
                                    heading={
                                        isObstruction
                                            ? "Obstruction"
                                            : info && cellSpec
                                                ? `${cellSpec.name}${info.isCore ? " (Core)" : ""}`
                                                : isUnlocked
                                                    ? `Unlocked Slot #${slot}`
                                                    : isNextPlot && topRecommendedPlot
                                                        ? `Recommended Plot #${topRecommendedPlot.plotIndex + 1}`
                                                        : `Locked Slot #${slot}`
                                    }
                                    body={
                                        <Box gap="xxsmall">
                                            {isProx && <Text size="xsmall">Adjacent to Obstruction (Proximity Stimulus core bonus)</Text>}
                                            {info?.organelleBoosted && <Text size="xsmall">Boosted by adjacent Organelle speed aura</Text>}
                                            {info?.virusInfected && <Text size="xsmall">Infected by adjacent Virus (+10% All DMG per tile)</Text>}
                                        </Box>
                                    }
                                    size="small"
                                >
                                    <div
                                        style={{
                                            height: "32px",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            borderRadius: "3px",
                                            fontSize: "10px",
                                            fontWeight: info?.isCore ? 700 : 400,
                                            background: isObstruction
                                                ? "#3b2424"
                                                : cellColor
                                                    ? (info?.isCore ? `${cellColor}cc` : `${cellColor}55`)
                                                    : isUnlocked
                                                        ? "#252933"
                                                        : "#14161b",
                                            border: isObstruction
                                                ? "1px solid #7f1d1d"
                                                : isNextPlot
                                                    ? "1px dashed #0376E3"
                                                    : isProx && isUnlocked
                                                        ? "1px solid #22C55E"
                                                        : cellColor
                                                            ? `1px solid ${cellColor}`
                                                            : isUnlocked
                                                                ? "1px solid #3c414e"
                                                                : "1px solid #20232b",
                                            color: info?.isCore ? "#111" : "#e2e8f0",
                                            userSelect: "none",
                                        }}
                                    >
                                        {isObstruction
                                            ? "×"
                                            : info?.isCore
                                                ? CELL_SHORT_CODES[info.cellIndex]
                                                : info
                                                    ? "·"
                                                    : isNextPlot
                                                        ? "+"
                                                        : ""}
                                    </div>
                                </TipDisplay>
                            );
                        })}
                    </div>
                </Box>

                <Box direction="row" wrap style={{ columnGap: "16px", rowGap: "6px" }}>
                    {solverInput.cells.filter((c) => c.unlocked).map((cell) => {
                        const count = displayedEval.cellCounts[cell.index] ?? 0;
                        const jellyCell = jelly.cells.find((jc) => jc.index === cell.index);
                        return (
                            <Box key={cell.index} direction="row" align="center" gap="xxsmall">
                                <div
                                    style={{
                                        width: "12px",
                                        height: "12px",
                                        borderRadius: "2px",
                                        background: CELL_COLORS[cell.index % CELL_COLORS.length],
                                    }}
                                />
                                {jellyCell && <IconImage data={jellyCell.getImageData()} scale={Math.min(0.45, 20 / Math.max(jellyCell.getImageData().width, jellyCell.getImageData().height))} />}
                                <Text size="xsmall" color="accent-2">{`${cell.name}: ${count}`}</Text>
                            </Box>
                        );
                    })}
                </Box>
            </ShadowBox>

            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                    gap: "12px",
                }}
            >
                <ShadowBox background="dark-1" pad="medium" gap="small">
                    <Text size="small" weight="bold">
                        {`Recommended Next Plot Unlocks (${solverInput.plotPurchasesLeft} available)`}
                    </Text>
                    {plotRecommendations.length === 0 ? (
                        <Text size="small" color="accent-2">All board plots are already unlocked.</Text>
                    ) : (
                        <Box gap="xsmall">
                            {plotRecommendations.map((rec, i) => (
                                <Box
                                    key={rec.plotIndex}
                                    background="dark-2"
                                    pad="small"
                                    direction="row"
                                    justify="between"
                                    align="center"
                                    gap="small"
                                    border={{ color: i === 0 ? "brand" : "grey-1", size: "1px" }}
                                >
                                    <Box gap="xxsmall">
                                        <Text size="small" weight="bold">{`#${i + 1} · Plot ${rec.plotIndex + 1}`}</Text>
                                        <Text size="xsmall" color="accent-2">
                                            {`+${rec.tilesAdded} tiles${rec.proximitySlotsAdded > 0 ? ` (${rec.proximitySlotsAdded} next to Obstruction)` : ""}`}
                                        </Text>
                                    </Box>
                                    <Box align="end">
                                        <Text size="small" weight="bold" color="status-ok">
                                            {rec.dpsGain > 0 ? `+${formatCompact(rec.dpsGain)} DPS` : "Extra space"}
                                        </Text>
                                        {rec.dpsGainPercent > 0 && (
                                            <Text size="xsmall" color="accent-2">{`+${formatCompact(rec.dpsGainPercent)}%`}</Text>
                                        )}
                                    </Box>
                                </Box>
                            ))}
                        </Box>
                    )}
                </ShadowBox>

                <ShadowBox background="dark-1" pad="medium" gap="small">
                    <Text size="small" weight="bold">Upcoming Obstruction Clear Forecast</Text>
                    {upcomingObstructions.length === 0 ? (
                        <Text size="small" color="accent-2">All obstructions are already cleared.</Text>
                    ) : (
                        <Box gap="xsmall">
                            {upcomingObstructions.map((obs) => {
                                const hp = jelly.getTargetHPForIndex(obs.index);
                                const timeLim = jelly.getTimeLimitForIndex(obs.index);
                                const projDmg = (recommendedEvaluation ?? currentEvaluation).averageDps * timeLim;
                                const canClear = projDmg >= hp;
                                return (
                                    <Box
                                        key={obs.index}
                                        background="dark-2"
                                        pad="small"
                                        gap="xxsmall"
                                        border={{ color: obs.index === jelly.successfulOperations ? "brand" : "grey-1", size: "1px" }}
                                    >
                                        <Box direction="row" justify="between" align="center" gap="xsmall">
                                            <Box direction="row" align="center" gap="xsmall">
                                                <IconImage data={obs.getImageData()} scale={0.55} />
                                                <Text size="small" weight="bold">{`#${obs.index + 1} ${obs.data.name}`}</Text>
                                            </Box>
                                            <Text size="xsmall" weight="bold" color={canClear ? "status-ok" : "status-warning"}>
                                                {canClear ? "Clearable" : `${formatCompact((projDmg / Math.max(1, hp)) * 100)}% of HP`}
                                            </Text>
                                        </Box>
                                        <Text size="xsmall" color="accent-2">
                                            {`HP: ${formatCompact(hp)} (${timeLim}s) · ${obs.getBonusText().replace(/\n+/g, " ")}`}
                                        </Text>
                                    </Box>
                                );
                            })}
                        </Box>
                    )}
                </ShadowBox>
            </div>
        </Box>
    );
}
