"use client";

import { useCallback, useMemo, useState } from "react";
import { Box, Button, Select, Text } from "grommet";
import IconImage from "../../base/IconImage";
import ShadowBox from "../../base/ShadowBox";
import SmallButton from "../../base/SmallButton";
import { ComponentAndLabel } from "../../base/TextAndLabel";
import TipDisplay from "../../base/TipDisplay";
import type { ResearchGrid, ResearchGridBonus } from "../../../data/domain/world-7/research";
import { buildResearchLensSolverInput } from "../../../data/domain/world-7/researchLensSolver";
import {
    RESEARCH_GRID_CANVAS_HEIGHT,
    RESEARCH_GRID_CANVAS_WIDTH,
    RESEARCH_GRID_CELL_SIZE,
    RESEARCH_GRID_COLS,
    RESEARCH_GRID_ORIGIN_X,
    RESEARCH_GRID_ORIGIN_Y,
    RESEARCH_GRID_ROWS,
    RESEARCH_SHAPE_SOLVER_ID,
    buildResearchShapeSolverInput,
    computeRotatedShapeVertices,
    diffResearchShapeLayouts,
    evaluateResearchShapeLayout,
    isResearchShapeLayoutCompatibleWithInput,
    type ResearchShapeLayout,
    type ResearchShapeObjective,
    type ResearchShapeSolverInput,
} from "../../../data/domain/world-7/researchShapeSolver";
import { commaNotation, nFormatter } from "../../../data/utility";
import { useCombinatorialSolver } from "../../../lib/hooks/useCombinatorialSolver";
import { usePinnedSolverPlan } from "../../../lib/hooks/usePinnedSolverPlan";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useActiveAccountScope } from "../../../lib/providers/userPreferencesStoreProvider";

type BoardOverlayMode = "recommended" | "current";

interface ShapeObjectiveOption {
    readonly value: ResearchShapeObjective;
    readonly label: string;
}

const SHAPE_OBJECTIVE_OPTIONS: readonly ShapeObjectiveOption[] = [
    { value: "max-exp", label: "Max Research EXP / hr" },
    { value: "max-insight", label: "Max Insight / hr" },
    { value: "custom-pick", label: "Custom Pick (Click Squares)" },
];

const SHAPE_COLORS: readonly string[] = [
    "#A855F7", // 0 Purple Diamond
    "#3B82F6", // 1 Blue Circle
    "#22C55E", // 2 Green Microsquare
    "#06B6D4", // 3 Cyan Hexagon
    "#EAB308", // 4 Golden Rectangle
    "#F97316", // 5 Orange Star
    "#EF4444", // 6 Maroon Triangle
    "#E2E8F0", // 7 White Moon
    "#EC4899", // 8 Pink Heart
    "#818CF8", // 9 Bat Symbol
];

const PINNED_PLAN_STORAGE_PREFIX = "ie:research-shape-plan:v1:";
const SOLVER_TIME_BUDGET_MS = 5_000;

function isValidShapeLayout(value: unknown): value is ResearchShapeLayout {
    return Boolean(
        value
        && typeof value === "object"
        && Array.isArray((value as Partial<ResearchShapeLayout>).placements),
    );
}

function formatCompact(value: number): string {
    if (!Number.isFinite(value)) {
        return "—";
    }
    if (Math.abs(value) >= 1000) {
        return `${value < 0 ? "-" : ""}${nFormatter(Math.abs(value), "Smaller")}`;
    }
    if (Math.abs(value) >= 10) {
        return value.toFixed(1).replace(/\.0$/, "");
    }
    return value.toFixed(2).replace(/\.?0+$/, "");
}

function formatDurationHours(hours: number): string {
    if (!Number.isFinite(hours) || hours <= 0) return "Now";
    if (hours >= 24 * 365) return "> 1y";
    if (hours >= 48) {
        const days = Math.floor(hours / 24);
        const remH = Math.round(hours - days * 24);
        return remH > 0 ? `${days}d ${remH}h` : `${days}d`;
    }
    if (hours >= 1) {
        const h = Math.floor(hours);
        const m = Math.round((hours - h) * 60);
        return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    const mins = Math.max(1, Math.round(hours * 60));
    return `${mins}m`;
}

function formatPercentDelta(current: number, recommended: number): string | null {
    const delta = recommended - current;
    if (Math.abs(delta) <= Math.max(Math.abs(current), Math.abs(recommended)) * 1e-12) {
        return "0%";
    }
    if (current <= 0) {
        return null;
    }
    const pct = (delta / current) * 100;
    return `${pct > 0 ? "+" : ""}${formatCompact(pct)}%`;
}

function formatSquareDescription(upgrade: ResearchGridBonus): string {
    return upgrade.getDescription().replace(/_/g, " ").replace(/\s*@\s*/g, " ").trim();
}

export default function ResearchShapeOptimizer({ research }: { research: ResearchGrid }) {
    const accountScope = useActiveAccountScope();
    const lastUpdated = useAppDataStore((state) => state.lastUpdated);

    const [objective, setObjective] = useState<ResearchShapeObjective>("max-exp");
    const [overlayMode, setOverlayMode] = useState<BoardOverlayMode>("recommended");
    const [selectedSquares, setSelectedSquares] = useState<number[]>(() => {
        // Pre-populate Custom Pick with currently covered leveled squares if any exist.
        return research.upgrades
            .filter((u) => u.activeOwner !== undefined && u.getLevel() > 0)
            .map((u) => u.index)
            .slice(0, 12);
    });
    const [hoveredSquareIndex, setHoveredSquareIndex] = useState<number | null>(null);

    const ownedShapeCount = research.shapeOwnership.count;

    const solverInput = useMemo<ResearchShapeSolverInput | null>(() => {
        void lastUpdated;
        if (ownedShapeCount <= 0) {
            return null;
        }
        const lensObjective = objective === "max-insight" ? "max-insight" : "max-exp";
        const lensInput = buildResearchLensSolverInput(research, lensObjective);
        return buildResearchShapeSolverInput(
            research,
            objective,
            lensInput,
            lensInput.baselineLayout,
            selectedSquares,
        );
    }, [research, objective, selectedSquares, ownedShapeCount, lastUpdated]);

    const solverRunOptions = useMemo(() => ({ timeBudgetMs: SOLVER_TIME_BUDGET_MS }), []);

    const planScopeKey = useMemo(
        () => JSON.stringify([
            accountScope ?? "default",
            objective,
            objective === "custom-pick" ? [...selectedSquares].sort((a, b) => a - b) : null,
        ]),
        [accountScope, objective, selectedSquares],
    );

    const {
        status,
        progress,
        result,
        error,
        executionMode,
        run,
        cancel,
    } = useCombinatorialSolver<ResearchShapeSolverInput, ResearchShapeLayout>(
        RESEARCH_SHAPE_SOLVER_ID,
        solverInput,
        {
            accountScope,
            runOptions: solverRunOptions,
        },
    );

    const countShapeMoves = useCallback(
        (solution: ResearchShapeLayout) =>
            (solverInput ? diffResearchShapeLayouts(solverInput, solution).length : 0),
        [solverInput],
    );

    const isShapeCompatible = useCallback(
        (solution: ResearchShapeLayout) =>
            (solverInput ? isResearchShapeLayoutCompatibleWithInput(solverInput, solution) : false),
        [solverInput],
    );

    const { activePlan, clearPlan } = usePinnedSolverPlan<ResearchShapeLayout>({
        storagePrefix: PINNED_PLAN_STORAGE_PREFIX,
        scopeKey: planScopeKey,
        status,
        result,
        executionMode,
        hasInput: solverInput !== null,
        countMoves: countShapeMoves,
        isCompatible: isShapeCompatible,
        isValidSolution: isValidShapeLayout,
    });

    const currentEvaluation = useMemo(
        () => (solverInput ? evaluateResearchShapeLayout(solverInput, solverInput.baselineLayout) : null),
        [solverInput],
    );

    const recommendedLayout = activePlan ? activePlan.solution : null;
    const recommendedEvaluation = useMemo(
        () => (solverInput && recommendedLayout ? evaluateResearchShapeLayout(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const moves = useMemo(
        () => (solverInput && recommendedLayout ? diffResearchShapeLayouts(solverInput, recommendedLayout) : []),
        [solverInput, recommendedLayout],
    );

    const moveByShape = useMemo(() => {
        const map = new Map<number, (typeof moves)[number]>();
        for (const m of moves) {
            map.set(m.shapeIndex, m);
        }
        return map;
    }, [moves]);

    const bonusByIndex = useMemo(() => {
        const map = new Map<number, ResearchGridBonus>();
        for (const bonus of research.bonuses) {
            map.set(bonus.index, bonus);
        }
        return map;
    }, [research.bonuses]);

    const toggleSquareSelection = useCallback((sqIndex: number) => {
        setSelectedSquares((prev) => {
            if (prev.includes(sqIndex)) {
                return prev.filter((id) => id !== sqIndex);
            }
            return [...prev, sqIndex].sort((a, b) => a - b);
        });
    }, []);

    const selectPreset = useCallback((matcher: (bonus: ResearchGridBonus, desc: string) => boolean) => {
        const matched = research.upgrades
            .filter((u) => u.getLevel() > 0 && matcher(u, formatSquareDescription(u).toLowerCase()))
            .map((u) => u.index)
            .sort((a, b) => a - b);
        setObjective("custom-pick");
        setSelectedSquares(matched);
    }, [research.upgrades]);

    if (ownedShapeCount <= 0 || !solverInput || !currentEvaluation) {
        return (
            <ShadowBox background="dark-1" pad="medium" gap="small" data-research-shape-optimizer-empty>
                <Text size="small" weight="bold">Grid Shape Optimizer unavailable</Text>
                <Text size="small" color="accent-2">
                    Unlock at least one Research Shape (Research Level 20) to optimize 20×12 Grid placements.
                </Text>
            </ShadowBox>
        );
    }

    const hasRecommendation = recommendedLayout !== null && recommendedEvaluation !== null && activePlan !== null;
    const effectiveOverlayMode: BoardOverlayMode = hasRecommendation ? overlayMode : "current";
    const displayedLayout = effectiveOverlayMode === "recommended" && recommendedLayout
        ? recommendedLayout
        : solverInput.baselineLayout;
    const displayedEval = effectiveOverlayMode === "recommended" && recommendedEvaluation
        ? recommendedEvaluation
        : currentEvaluation;
    const selectedSet = new Set(selectedSquares);

    const appliedMoveCount = activePlan && activePlan.initialMoveCount > moves.length
        ? activePlan.initialMoveCount - moves.length
        : 0;
    const planCompletedByUser = hasRecommendation && moves.length === 0 && activePlan.initialMoveCount > 0;
    const isAlreadyOptimal = hasRecommendation && activePlan.converged && moves.length === 0 && !planCompletedByUser;

    const selectedObjectiveOption = SHAPE_OBJECTIVE_OPTIONS.find((opt) => opt.value === objective) ?? SHAPE_OBJECTIVE_OPTIONS[0];
    const hoveredBonus = hoveredSquareIndex !== null ? bonusByIndex.get(hoveredSquareIndex) : undefined;
    const hoveredOwner = hoveredSquareIndex !== null ? displayedEval.ownerBySquare[hoveredSquareIndex] : null;
    const hoveredShape = hoveredOwner !== null && hoveredOwner !== undefined ? research.shapes[hoveredOwner] : undefined;

    const canRun = objective !== "custom-pick" || selectedSquares.length > 0;

    return (
        <Box gap="medium" data-research-shape-optimizer>
            <ShadowBox background="dark-1" pad="medium" gap="medium">
                <Box direction="row" wrap justify="between" align="end" style={{ columnGap: "16px", rowGap: "12px" }}>
                    <Box direction="row" wrap align="end" style={{ columnGap: "12px", rowGap: "8px" }}>
                        <Box width="300px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="research-shape-objective">
                                        <Text size="xsmall" color="accent-2">Shape Goal</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="research-shape-objective"
                                        aria-label="Shape optimization goal"
                                        size="medium"
                                        options={[...SHAPE_OBJECTIVE_OPTIONS]}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={selectedObjectiveOption}
                                        onChange={({ option }) => setObjective((option as ShapeObjectiveOption).value)}
                                    />
                                }
                            />
                        </Box>
                        {status === "running" ? (
                            <Button
                                label={<Text size="small">Cancel</Text>}
                                onClick={cancel}
                                data-shape-optimizer-cancel
                            />
                        ) : (
                            <Box direction="row" gap="xsmall" align="center">
                                <Button
                                    primary
                                    color="brand"
                                    disabled={!canRun}
                                    label={<Text size="small">Optimize Shapes</Text>}
                                    onClick={() => run({ bypassCache: true })}
                                    data-shape-optimizer-run
                                />
                                {hasRecommendation && (
                                    <Button
                                        color="grey-1"
                                        label={<Text size="small">Clear</Text>}
                                        onClick={clearPlan}
                                        data-shape-optimizer-clear
                                    />
                                )}
                            </Box>
                        )}
                    </Box>

                    <Text size="xsmall" color="accent-2">
                        {`${ownedShapeCount} Shapes owned · Rotation ${research.shapeOwnership.rotationUnlocked ? `unlocked (${research.shapeOwnership.rotationStepDegrees}° steps)` : `locked (Research Lv ${research.shapeOwnership.rotationRequiredLevel})`}`}
                    </Text>
                </Box>

                {objective === "custom-pick" && (
                    <Box direction="row" wrap align="center" style={{ columnGap: "8px", rowGap: "6px" }}>
                        <Text size="xsmall" color="accent-2">
                            {`${selectedSquares.length} squares selected — click any leveled square on the grid below, or pick a preset:`}
                        </Text>
                        <SmallButton
                            label="Drop Rate"
                            onClick={() => selectPreset((_b, d) => d.includes("drop rate"))}
                        />
                        <SmallButton
                            label="Damage"
                            onClick={() => selectPreset((_b, d) => d.includes("damage") || d.includes("dmg"))}
                        />
                        <SmallButton
                            label="Sailing"
                            onClick={() => selectPreset((_b, d) => d.includes("sailing") || d.includes("artifact") || d.includes("boat"))}
                        />
                        <SmallButton
                            label="Farming"
                            onClick={() => selectPreset((_b, d) => d.includes("farming") || d.includes("crop") || d.includes("land rank"))}
                        />
                        {selectedSquares.length > 0 && (
                            <SmallButton label="Clear Picks" onClick={() => setSelectedSquares([])} />
                        )}
                    </Box>
                )}

                {(status === "running" || status === "cancelled" || status === "error" || hasRecommendation) && (
                    <Box direction="row" wrap align="center" style={{ columnGap: "12px", rowGap: "4px" }}>
                        {status === "running" && (
                            <Text size="small" color="accent-2">
                                {progress ? "Testing shape placements…" : "Searching best shape layout…"}
                            </Text>
                        )}
                        {status === "cancelled" && <Text size="small" color="accent-2">Stopped.</Text>}
                        {status === "error" && (
                            <Text size="small" color="status-critical">{error ?? "Could not solve shape layout."}</Text>
                        )}
                        {hasRecommendation && status !== "running" && (
                            <>
                                {planCompletedByUser ? (
                                    <Text size="small" color="status-ok" data-shape-optimizer-optimal>
                                        All shape moves applied — your Grid matches this plan.
                                    </Text>
                                ) : isAlreadyOptimal ? (
                                    <Text size="small" color="status-ok" data-shape-optimizer-optimal>
                                        Your Shapes already give the best coverage found for this goal.
                                    </Text>
                                ) : moves.length === 0 ? (
                                    <Text size="small" color="status-warning">
                                        No stronger Shape placement was found.
                                    </Text>
                                ) : (
                                    <Text size="small" color="status-ok" data-shape-optimizer-summary>
                                        {objective === "custom-pick"
                                            ? `Covers ${recommendedEvaluation.coveredSelectedCount} of ${recommendedEvaluation.totalSelectedCount} selected squares (avg ×${formatCompact(recommendedEvaluation.averageSelectedMultiplier)}).`
                                            : objective === "max-exp"
                                                ? `${formatPercentDelta(currentEvaluation.expPerHour, recommendedEvaluation.expPerHour) ?? "Higher"} Research EXP/hr from moving ${moves.length} ${moves.length === 1 ? "Shape" : "Shapes"}.`
                                                : `${formatPercentDelta(currentEvaluation.insightAccrualPerHour, recommendedEvaluation.insightAccrualPerHour) ?? "Higher"} Insight/hr from moving ${moves.length} ${moves.length === 1 ? "Shape" : "Shapes"}.`}
                                    </Text>
                                )}
                                {appliedMoveCount > 0 && moves.length > 0 && (
                                    <Text size="xsmall" color="accent-2">
                                        {`${appliedMoveCount} of ${activePlan.initialMoveCount} moves applied · plan stays pinned across save refreshes`}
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
                        <Text size="xsmall" color="accent-2">Research EXP / hr</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.expPerHour)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.expPerHour)}</Text>
                                </>
                            )}
                        </Box>
                        {hasRecommendation && (
                            <Text size="xsmall" color={recommendedEvaluation.expPerHour >= currentEvaluation.expPerHour ? "status-ok" : "status-warning"}>
                                {formatPercentDelta(currentEvaluation.expPerHour, recommendedEvaluation.expPerHour) ?? "Updated"}
                            </Text>
                        )}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                        <Text size="xsmall" color="accent-2">Insight / hr</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.insightAccrualPerHour)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.insightAccrualPerHour)}</Text>
                                </>
                            )}
                        </Box>
                        {hasRecommendation && (
                            <Text size="xsmall" color={recommendedEvaluation.insightAccrualPerHour >= currentEvaluation.insightAccrualPerHour ? "status-ok" : "status-warning"}>
                                {formatPercentDelta(currentEvaluation.insightAccrualPerHour, recommendedEvaluation.insightAccrualPerHour) ?? "Updated"}
                            </Text>
                        )}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "160px" }}>
                        <Text size="xsmall" color="accent-2">Kaleidoscope Boost</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{`+${formatCompact(currentEvaluation.derivedBonuses.kaleidoscopeBoostPercent)}%`}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{`+${formatCompact(recommendedEvaluation.derivedBonuses.kaleidoscopeBoostPercent)}%`}</Text>
                                </>
                            )}
                        </Box>
                    </Box>

                    {objective === "custom-pick" && (
                        <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                            <Text size="xsmall" color="accent-2">Selected Coverage</Text>
                            <Box direction="row" align="baseline" gap="xsmall">
                                <Text size="large">{`${currentEvaluation.coveredSelectedCount}/${currentEvaluation.totalSelectedCount}`}</Text>
                                {hasRecommendation && (
                                    <>
                                        <Text size="small" color="accent-2">→</Text>
                                        <Text size="large" weight="bold">{`${recommendedEvaluation.coveredSelectedCount}/${recommendedEvaluation.totalSelectedCount}`}</Text>
                                    </>
                                )}
                            </Box>
                        </Box>
                    )}

                    {(() => {
                        const xpLeft = Math.max(0, research.progress.xpReq - research.progress.currentXP);
                        const curHrs = currentEvaluation.expPerHour > 0 ? xpLeft / currentEvaluation.expPerHour : null;
                        const recHrs = recommendedEvaluation && recommendedEvaluation.expPerHour > 0 ? xpLeft / recommendedEvaluation.expPerHour : null;
                        if (curHrs === null) return null;
                        return (
                            <Box gap="xxsmall" style={{ minWidth: "170px" }}>
                                <Text size="xsmall" color="accent-2">{`Next Research Lv (${research.progress.highestLevel + 1})`}</Text>
                                <Box direction="row" align="baseline" gap="xsmall">
                                    <Text size="large">{formatDurationHours(curHrs)}</Text>
                                    {hasRecommendation && recHrs !== null && (
                                        <>
                                            <Text size="small" color="accent-2">→</Text>
                                            <Text size="large" weight="bold" color={recHrs <= curHrs ? "status-ok" : "status-warning"}>
                                                {formatDurationHours(recHrs)}
                                            </Text>
                                        </>
                                    )}
                                </Box>
                            </Box>
                        );
                    })()}
                </Box>

                {hasRecommendation && (() => {
                    const changedNodes: { name: string; curMult: number; recMult: number }[] = [];
                    for (const sq of solverInput.squares) {
                        if (sq.level <= 0 || sq.name === "Name") continue;
                        const curOwner = currentEvaluation.ownerBySquare[sq.index];
                        const recOwner = recommendedEvaluation.ownerBySquare[sq.index];
                        const curMult = curOwner !== null && curOwner !== undefined ? (research.shapes[curOwner]?.bonusMultiplier ?? 1) : 1;
                        const recMult = recOwner !== null && recOwner !== undefined ? (research.shapes[recOwner]?.bonusMultiplier ?? 1) : 1;
                        if (Math.abs(recMult - curMult) > 1e-4) {
                            changedNodes.push({ name: sq.name, curMult, recMult });
                        }
                    }
                    changedNodes.sort((a, b) => (b.recMult - b.curMult) - (a.recMult - a.curMult));
                    if (changedNodes.length === 0) return null;
                    return (
                        <Box pad={{ top: "xsmall" }} border={{ side: "top", color: "grey-1" }} gap="xxsmall">
                            <Text size="xsmall" color="accent-2">Grid Bonus Multiplier Changes</Text>
                            <Box direction="row" wrap style={{ columnGap: "14px", rowGap: "4px" }}>
                                {changedNodes.slice(0, 8).map((n) => (
                                    <Text key={n.name} size="xsmall" color="accent-2">
                                        {`${n.name}: ×${formatCompact(n.curMult)} → `}
                                        <Text size="xsmall" weight="bold" color={n.recMult > n.curMult ? "status-ok" : "status-warning"}>
                                            {`×${formatCompact(n.recMult)}`}
                                        </Text>
                                    </Text>
                                ))}
                            </Box>
                        </Box>
                    );
                })()}
            </ShadowBox>

            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" wrap justify="between" align="center" style={{ columnGap: "12px", rowGap: "8px" }}>
                    <Box gap="xxsmall">
                        <Text size="small" weight="bold">20×12 Research Grid & Shape Overlay</Text>
                        <Text size="xsmall" color="accent-2">
                            {objective === "custom-pick"
                                ? "Click any leveled square to include or exclude it from Custom Pick. Hover any square to inspect its bonus."
                                : "Hover any square to inspect its upgrade and active Shape multiplier. Place highest-bonus Shapes first so they hold contested squares."}
                        </Text>
                    </Box>
                    <Box direction="row" gap="xxsmall" align="center">
                        <SmallButton
                            primary={effectiveOverlayMode === "recommended"}
                            color={effectiveOverlayMode === "recommended" ? "brand" : "grey-1"}
                            disabled={!hasRecommendation}
                            label="Recommended"
                            onClick={() => setOverlayMode("recommended")}
                        />
                        <SmallButton
                            primary={effectiveOverlayMode === "current"}
                            color={effectiveOverlayMode === "current" ? "brand" : "grey-1"}
                            label="Current"
                            onClick={() => setOverlayMode("current")}
                        />
                    </Box>
                </Box>

                <Box style={{ width: "100%", maxWidth: "940px" }}>
                    <svg
                        viewBox={`0 0 ${RESEARCH_GRID_CANVAS_WIDTH} ${RESEARCH_GRID_CANVAS_HEIGHT}`}
                        style={{
                            width: "100%",
                            height: "auto",
                            display: "block",
                            background: "#15171d",
                            border: "1px solid #30333A",
                            borderRadius: "4px",
                        }}
                        aria-label="20 by 12 Research Grid with Shape overlays"
                    >
                        {Array.from({ length: RESEARCH_GRID_ROWS * RESEARCH_GRID_COLS }, (_, sqIdx) => {
                            const col = sqIdx % RESEARCH_GRID_COLS;
                            const row = Math.floor(sqIdx / RESEARCH_GRID_COLS);
                            const x = RESEARCH_GRID_ORIGIN_X + col * RESEARCH_GRID_CELL_SIZE;
                            const y = RESEARCH_GRID_ORIGIN_Y + row * RESEARCH_GRID_CELL_SIZE;
                            const bonus = bonusByIndex.get(sqIdx);
                            const isReal = bonus !== undefined && bonus.data.name !== "Name";
                            const leveled = isReal && bonus.getLevel() > 0;
                            const owner = displayedEval.ownerBySquare[sqIdx];
                            const ownerColor = owner !== null && owner !== undefined
                                ? SHAPE_COLORS[owner % SHAPE_COLORS.length]
                                : undefined;
                            const isSelected = objective === "custom-pick" && selectedSet.has(sqIdx);
                            const isHovered = hoveredSquareIndex === sqIdx;

                            return (
                                <g
                                    key={sqIdx}
                                    onMouseEnter={() => setHoveredSquareIndex(sqIdx)}
                                    onMouseLeave={() => setHoveredSquareIndex((cur) => (cur === sqIdx ? null : cur))}
                                    onClick={() => {
                                        if (objective === "custom-pick" && isReal && (leveled || bonus.reachable)) {
                                            toggleSquareSelection(sqIdx);
                                        }
                                    }}
                                    style={{
                                        cursor: objective === "custom-pick" && isReal && (leveled || bonus.reachable)
                                            ? "pointer"
                                            : "default",
                                    }}
                                >
                                    <rect
                                        x={x + 1}
                                        y={y + 1}
                                        width={RESEARCH_GRID_CELL_SIZE - 2}
                                        height={RESEARCH_GRID_CELL_SIZE - 2}
                                        rx={2}
                                        fill={
                                            !isReal
                                                ? "#121419"
                                                : ownerColor
                                                    ? `${ownerColor}38`
                                                    : leveled
                                                        ? "#252933"
                                                        : "#1a1d24"
                                        }
                                        stroke={
                                            isSelected
                                                ? "#0376E3"
                                                : isHovered
                                                    ? "#efefef"
                                                    : ownerColor ?? (leveled ? "#444956" : "#242730")
                                        }
                                        strokeWidth={isSelected || isHovered ? 2 : 1}
                                    />
                                    {isReal && (
                                        <text
                                            x={x + RESEARCH_GRID_CELL_SIZE / 2}
                                            y={y + RESEARCH_GRID_CELL_SIZE / 2 + 3}
                                            textAnchor="middle"
                                            fontSize="8"
                                            fill={leveled ? "#efefef" : "#6B747F"}
                                            style={{ pointerEvents: "none", userSelect: "none" }}
                                        >
                                            {leveled ? `${bonus.getLevel()}` : "·"}
                                        </text>
                                    )}
                                </g>
                            );
                        })}

                        {/* Render Shape polygons in reverse priority order so highest-bonus shapes sit cleanly on top. */}
                        {[...displayedLayout.placements].reverse().map((placement) => {
                            const shapeInput = solverInput.shapes.find((s) => s.index === placement.shapeIndex);
                            if (!shapeInput) {
                                return null;
                            }
                            const verts = computeRotatedShapeVertices(
                                shapeInput,
                                placement.x,
                                placement.y,
                                placement.rotationDegrees,
                            );
                            const pointsAttr = verts.map((v) => `${v.x},${v.y}`).join(" ");
                            const color = SHAPE_COLORS[placement.shapeIndex % SHAPE_COLORS.length];
                            const cx = placement.x + shapeInput.width / 2;
                            const cy = placement.y + shapeInput.height / 2;
                            return (
                                <g key={placement.shapeIndex} style={{ pointerEvents: "none" }}>
                                    <polygon
                                        points={pointsAttr}
                                        fill={`${color}26`}
                                        stroke={color}
                                        strokeWidth={2}
                                    />
                                    <circle cx={cx} cy={cy} r={8} fill="#15171d" stroke={color} strokeWidth={1.5} />
                                    <text
                                        x={cx}
                                        y={cy + 3}
                                        textAnchor="middle"
                                        fontSize="8"
                                        fontWeight="bold"
                                        fill={color}
                                    >
                                        {placement.shapeIndex + 1}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </Box>

                <Box background="dark-2" pad="small" style={{ minHeight: "48px" }}>
                    {hoveredBonus && hoveredBonus.data.name !== "Name" ? (
                        <Box gap="xxsmall">
                            <Box direction="row" wrap align="center" style={{ columnGap: "10px", rowGap: "4px" }}>
                                <Text size="small" weight="bold">{`#${hoveredBonus.index} ${hoveredBonus.data.name}`}</Text>
                                <Text size="xsmall" color="accent-2">
                                    {`Lv ${commaNotation(hoveredBonus.getLevel())}/${commaNotation(hoveredBonus.maxLevel)}`}
                                </Text>
                                {hoveredShape && (
                                    <Text size="xsmall" color="status-ok">
                                        {`Covered by #${hoveredShape.index + 1} ${hoveredShape.data.name} (×${formatCompact(hoveredShape.bonusMultiplier)})`}
                                    </Text>
                                )}
                            </Box>
                            <Text size="xsmall" color="accent-2">{formatSquareDescription(hoveredBonus)}</Text>
                        </Box>
                    ) : (
                        <Text size="xsmall" color="accent-2">
                            Hover over any square on the 20×12 Grid to see its name, level, effect, and covering Shape.
                        </Text>
                    )}
                </Box>
            </ShadowBox>

            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" wrap justify="between" align="baseline" style={{ columnGap: "12px", rowGap: "4px" }}>
                    <Text size="small" weight="bold">Shape Placement Order</Text>
                    <Text size="xsmall" color="accent-2">
                        Place strongest Shapes first so earlier Shapes keep contested squares.
                    </Text>
                </Box>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                        gap: "12px",
                    }}
                >
                    {displayedLayout.placements.map((placement, priorityIdx) => {
                        const shape = research.shapes[placement.shapeIndex];
                        if (!shape) {
                            return null;
                        }
                        const move = moveByShape.get(placement.shapeIndex);
                        const color = SHAPE_COLORS[placement.shapeIndex % SHAPE_COLORS.length];
                        const img = shape.getImageData();
                        const ownedSquares: number[] = [];
                        for (let sq = 0; sq < displayedEval.ownerBySquare.length; sq++) {
                            if (displayedEval.ownerBySquare[sq] === placement.shapeIndex) {
                                ownedSquares.push(sq);
                            }
                        }
                        const coveredNames = ownedSquares
                            .map((sq) => bonusByIndex.get(sq))
                            .filter((b): b is ResearchGridBonus => b !== undefined && b.data.name !== "Name" && b.getLevel() > 0)
                            .map((b) => b.data.name);

                        return (
                            <Box
                                key={placement.shapeIndex}
                                background="dark-2"
                                pad="small"
                                gap="xsmall"
                                border={{
                                    color: hasRecommendation && move ? "status-ok" : "grey-1",
                                    size: "1px",
                                }}
                                style={{ minWidth: 0 }}
                            >
                                <Box direction="row" justify="between" align="center" gap="xsmall">
                                    <Box direction="row" align="center" gap="xsmall" style={{ minWidth: 0 }}>
                                        <Box
                                            width="20px"
                                            height="20px"
                                            align="center"
                                            justify="center"
                                            round="full"
                                            style={{ background: color, flexShrink: 0 }}
                                        >
                                            <Text size="xsmall" weight="bold" color="#111">{placement.shapeIndex + 1}</Text>
                                        </Box>
                                        <IconImage data={img} scale={Math.min(0.45, 28 / Math.max(img.width, img.height))} />
                                        <Text size="small" weight="bold" truncate>{shape.data.name}</Text>
                                    </Box>
                                    <Text size="xsmall" weight="bold" style={{ color, whiteSpace: "nowrap" }}>
                                        {`×${formatCompact(shape.bonusMultiplier)}`}
                                    </Text>
                                </Box>

                                <Box direction="row" wrap align="center" style={{ columnGap: "10px", rowGap: "4px" }}>
                                    <Text size="xsmall" color="accent-2">
                                        {`Step ${priorityIdx + 1} · Place at (${placement.x}, ${placement.y})${research.shapeOwnership.rotationUnlocked ? ` · Rotate ${placement.rotationDegrees}°` : ""}`}
                                    </Text>
                                    {hasRecommendation && (
                                        <Text size="xsmall" color={move ? "status-ok" : "accent-2"}>
                                            {move ? "Move needed" : "Already matched"}
                                        </Text>
                                    )}
                                </Box>

                                <TipDisplay
                                    heading={`${shape.data.name} Covered Squares`}
                                    body={
                                        <Box gap="xxsmall">
                                            {coveredNames.length > 0 ? coveredNames.map((name, i) => (
                                                <Text key={i} size="xsmall">{name}</Text>
                                            )) : (
                                                <Text size="xsmall">No leveled squares covered.</Text>
                                            )}
                                        </Box>
                                    }
                                    size="small"
                                >
                                    <Text size="xsmall" color="accent-2" truncate style={{ cursor: "help" }}>
                                        {coveredNames.length > 0
                                            ? `Covers: ${coveredNames.join(", ")}`
                                            : "No leveled squares covered"}
                                    </Text>
                                </TipDisplay>
                            </Box>
                        );
                    })}
                </div>
            </ShadowBox>
        </Box>
    );
}
