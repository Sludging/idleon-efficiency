"use client";

import { Box, Button, CheckBox, Grid, Select, Text } from "grommet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import IconImage from "../../base/IconImage";
import ShadowBox from "../../base/ShadowBox";
import SmallButton from "../../base/SmallButton";
import { ComponentAndLabel } from "../../base/TextAndLabel";
import TipDisplay from "../../base/TipDisplay";
import type { ImageData } from "../../../data/domain/imageData";
import {
    ResearchLens,
    type Observation,
    type ResearchGrid,
    type ResearchLensKind,
} from "../../../data/domain/world-7/research";
import {
    RESEARCH_LENS_SOLVER_ID,
    buildResearchLensSolverInput,
    diffResearchLensLayouts,
    evaluateResearchInsightBreakEven,
    evaluateResearchLensLayout,
    evaluateResearchLensObservationRates,
    evaluateResearchLensRates,
    isResearchLensLayoutCompatibleWithInput,
    type ObservationLensAssignment,
    type ResearchLensLayout,
    type ResearchLensMove,
    type ResearchLensObjective,
    type ResearchLensObservationRate,
    type ResearchLensSolverInput,
} from "../../../data/domain/world-7/researchLensSolver";
import {
    RESEARCH_SHAPE_SOLVER_ID,
    applyShapeBonusesToLensInput,
    buildResearchShapeSolverInput,
    diffResearchShapeLayouts,
    evaluateResearchShapeLayout,
    isResearchShapeLayoutCompatibleWithInput,
    type ResearchShapeLayout,
    type ResearchShapeSolverInput,
} from "../../../data/domain/world-7/researchShapeSolver";
import { notateNumber } from "../../../data/utility";
import { useCombinatorialSolver } from "../../../lib/hooks/useCombinatorialSolver";
import { usePinnedSolverPlan } from "../../../lib/hooks/usePinnedSolverPlan";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useActiveAccountScope } from "../../../lib/providers/userPreferencesStoreProvider";

const PINNED_LENS_PLAN_PREFIX = "ie:research-lens-plan:v1:";
const PINNED_SHAPE_PLAN_PREFIX = "ie:research-shape-plan:v1:";

function isValidResearchShapeLayout(value: unknown): value is ResearchShapeLayout {
    return Boolean(
        value
        && typeof value === "object"
        && Array.isArray((value as Partial<ResearchShapeLayout>).placements),
    );
}

function isValidResearchLensLayout(value: unknown): value is ResearchLensLayout {
    return Boolean(
        value
        && typeof value === "object"
        && Array.isArray((value as Partial<ResearchLensLayout>).assignments),
    );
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

type GridViewMode = "diff" | "recommended" | "current";

interface ObjectiveOption {
    readonly value: ResearchLensObjective;
    readonly label: string;
    readonly metricLabel: string;
}

const OBJECTIVE_OPTIONS: readonly ObjectiveOption[] = [
    { value: "max-exp", label: "Max Research EXP / hr", metricLabel: "Research EXP / hr" },
    { value: "insight-exp-roi", label: "Best Insight for Future EXP", metricLabel: "future EXP gain rate" },
    { value: "max-insight", label: "Max Insight / hr", metricLabel: "Insight / hr" },
    { value: "fastest-insight-levels", label: "Fastest Next Insight Levels", metricLabel: "Insight levels / hr" },
    { value: "balanced", label: "Balanced EXP & Insight", metricLabel: "Balanced EXP & Insight" },
];

const VIEW_MODE_OPTIONS: readonly { readonly value: GridViewMode; readonly label: string }[] = [
    { value: "diff", label: "Changes" },
    { value: "recommended", label: "New Layout" },
    { value: "current", label: "Current" },
];

const OPTIMAL_GAIN_THRESHOLD_PERCENT = 0.01;
const SOLVER_TIME_BUDGET_MS = 10_000;
const OBSERVATION_GRID_COLUMNS = Array.from({ length: 8 }, () => "minmax(112px, 1fr)");

interface LensVisualMetadata {
    readonly kind: ResearchLensKind;
    readonly name: string;
    readonly pluralName: string;
    readonly image: ImageData;
}

function relativeTolerance(a: number, b: number): number {
    return Math.max(Math.abs(a), Math.abs(b)) * 1e-12;
}

function formatAmount(value: number): string {
    return notateNumber(value, "Smaller");
}

function formatRate(value: number): string {
    return `${formatAmount(value)} / hour`;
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
    return `${sign}${formatAmount(pct)}%`;
}

function formatSignedDelta(delta: number, reference: number = 0): string {
    if (Math.abs(delta) <= relativeTolerance(reference, reference + delta)) {
        return "0";
    }
    const sign = delta > 0 ? "+" : "-";
    return `${sign}${formatAmount(Math.abs(delta))}`;
}

function formatLensBreakdown(glasses: number, monocles: number, kaleidoscopes: number): string {
    return [
        `${glasses} ${glasses === 1 ? "Glass" : "Glasses"}`,
        `${monocles} ${monocles === 1 ? "Monocle" : "Monocles"}`,
        `${kaleidoscopes} ${kaleidoscopes === 1 ? "Kaleidoscope" : "Kaleidoscopes"}`,
    ].join(", ");
}

function buildLensVisuals(research: ResearchGrid): Record<ResearchLensKind, LensVisualMetadata> {
    const definitions = research.lensDefinitions;
    const makeVisual = (
        kindIndex: number,
        kind: ResearchLensKind,
        pluralName: string,
    ): LensVisualMetadata => {
        const existing = research.lenses.find((lens) => lens.kind === kind);
        if (existing) {
            return {
                kind,
                name: existing.data.name,
                pluralName,
                image: existing.getImageData(),
            };
        }
        const definition = definitions.find((entry) => entry.index === kindIndex) ?? definitions[kindIndex];
        const sampleLens = new ResearchLens(kindIndex, kind, definition.data, 0, 0, undefined);
        return {
            kind,
            name: sampleLens.data.name,
            pluralName,
            image: sampleLens.getImageData(),
        };
    };

    return {
        magnifyingGlass: makeVisual(0, "magnifyingGlass", "Magnifying Glasses"),
        opticalMonocle: makeVisual(1, "opticalMonocle", "Optical Monocles"),
        kaleidoscope: makeVisual(2, "kaleidoscope", "Kaleidoscopes"),
    };
}

function indexAssignments(layout: ResearchLensLayout): Map<number, ObservationLensAssignment> {
    const map = new Map<number, ObservationLensAssignment>();
    for (const assignment of layout.assignments) {
        map.set(assignment.observationIndex, assignment);
    }
    return map;
}

function KpiComparisonItem({
    label,
    currentValue,
    recommendedValue,
    hasRecommendation,
    unitSuffix = " / hour",
}: {
    label: string;
    currentValue: number;
    recommendedValue?: number;
    hasRecommendation: boolean;
    unitSuffix?: string;
}) {
    const delta = hasRecommendation && recommendedValue !== undefined ? recommendedValue - currentValue : 0;
    const tol = hasRecommendation && recommendedValue !== undefined ? relativeTolerance(currentValue, recommendedValue) : 0;
    const isPositive = delta > tol;
    const isNegative = delta < -tol;
    const deltaColor = isPositive ? "status-ok" : isNegative ? "status-warning" : "accent-2";
    const percentDelta = hasRecommendation && recommendedValue !== undefined
        ? formatPercentDelta(currentValue, recommendedValue)
        : null;

    return (
        <Box gap="xxsmall" style={{ minWidth: "200px" }}>
            <Text size="xsmall" color="accent-2">{label}</Text>
            <Box direction="row" align="baseline" gap="xsmall" wrap>
                <Text size="large">{`${formatAmount(currentValue)}${unitSuffix}`}</Text>
                {hasRecommendation && recommendedValue !== undefined && (
                    <>
                        <Text size="small" color="accent-2">→</Text>
                        <Text size="large" weight="bold">{`${formatAmount(recommendedValue)}${unitSuffix}`}</Text>
                    </>
                )}
            </Box>
            {hasRecommendation && recommendedValue !== undefined ? (
                <Text size="xsmall" color={deltaColor}>
                    {isPositive || isNegative
                        ? `${formatSignedDelta(delta, currentValue)}${unitSuffix}${percentDelta ? ` (${percentDelta})` : ""}`
                        : "No change"}
                </Text>
            ) : (
                <Text size="xsmall" color="accent-2">Current layout</Text>
            )}
        </Box>
    );
}

function LensBadge({
    visual,
    count,
    delta,
    showDelta,
}: {
    visual: LensVisualMetadata;
    count: number;
    delta: number;
    showDelta: boolean;
}) {
    if (count === 0 && (!showDelta || delta === 0)) {
        return null;
    }

    const deltaColor = delta > 0 ? "status-ok" : "status-warning";
    const deltaText = delta > 0 ? `+${delta}` : String(delta);

    return (
        <Box
            direction="row"
            align="center"
            gap="xxsmall"
            pad={{ horizontal: "xxsmall" }}
            background="dark-1"
            round="xxsmall"
        >
            <IconImage data={visual.image} scale={0.42} />
            <Text size="xsmall" weight={count > 0 ? "bold" : "normal"}>{count}</Text>
            {showDelta && delta !== 0 && (
                <Text size="xsmall" color={deltaColor} weight="bold">{`(${deltaText})`}</Text>
            )}
        </Box>
    );
}

function ObservationGridTile({
    observation,
    lensVisuals,
    viewMode,
    currentRate,
    recommendedRate,
    move,
}: {
    observation: Observation;
    lensVisuals: Record<ResearchLensKind, LensVisualMetadata>;
    viewMode: GridViewMode;
    currentRate: ResearchLensObservationRate | undefined;
    recommendedRate: ResearchLensObservationRate | undefined;
    move: ResearchLensMove | undefined;
}) {
    const activeRate = viewMode === "current" ? currentRate : (recommendedRate ?? currentRate);
    const glasses = activeRate?.magnifyingGlasses ?? 0;
    const monocles = activeRate?.opticalMonocles ?? 0;
    const kaleidoscopes = activeRate?.kaleidoscopes ?? 0;
    const supportCount = activeRate?.supportingKaleidoscopes ?? 0;
    const supportMult = activeRate?.kaleidoscopeMultiplier ?? 1;

    const glassDelta = move?.glassDelta ?? 0;
    const monocleDelta = move?.monocleDelta ?? 0;
    const kaleidoscopeDelta = move?.kaleidoscopeDelta ?? 0;
    const hasChanges = viewMode === "diff" && move !== undefined;
    const isBoosted = supportCount > 0;
    const showDiff = viewMode === "diff" && recommendedRate !== undefined;

    const borderColor = hasChanges
        ? "status-ok"
        : isBoosted
            ? "brand"
            : "grey-1";

    const statusText = observation.study.eligible
        ? `Insight level ${observation.insightLevel}`
        : !observation.found
            ? "Not found"
            : `Study at Research level ${observation.study.requiredResearchLevel}`;

    const remainingInsightExp = Math.max(0, observation.nextInsightRequirement - observation.insightExperience);

    const tooltipBody = (
        <Box gap="xsmall">
            <Text size="xsmall">{`${observation.map.data.map.name} · ${statusText}`}</Text>
            <Box gap="xxsmall">
                <Text size="xsmall" weight="bold">Lenses</Text>
                <Text size="xsmall">
                    {`Current: ${formatLensBreakdown(currentRate?.magnifyingGlasses ?? 0, currentRate?.opticalMonocles ?? 0, currentRate?.kaleidoscopes ?? 0)}`}
                </Text>
                {recommendedRate && (
                    <Text size="xsmall">
                        {`Recommended: ${formatLensBreakdown(recommendedRate.magnifyingGlasses, recommendedRate.opticalMonocles, recommendedRate.kaleidoscopes)}`}
                    </Text>
                )}
            </Box>
            <Box gap="xxsmall">
                <Text size="xsmall" weight="bold">Kaleidoscope support</Text>
                <Text size="xsmall">
                    {recommendedRate
                        ? `×${formatAmount(currentRate?.kaleidoscopeMultiplier ?? 1)} (${currentRate?.supportingKaleidoscopes ?? 0}) → ×${formatAmount(recommendedRate.kaleidoscopeMultiplier)} (${recommendedRate.supportingKaleidoscopes})`
                        : `×${formatAmount(currentRate?.kaleidoscopeMultiplier ?? 1)} (${currentRate?.supportingKaleidoscopes ?? 0} adjacent)`}
                </Text>
            </Box>
            <Box gap="xxsmall">
                <Text size="xsmall" weight="bold">Production</Text>
                <Text size="xsmall">
                    {recommendedRate
                        ? `Research EXP: ${formatRate(currentRate?.expPerHour ?? 0)} → ${formatRate(recommendedRate.expPerHour)}`
                        : `Research EXP: ${formatRate(currentRate?.expPerHour ?? 0)}`}
                </Text>
                <Text size="xsmall">
                    {recommendedRate
                        ? `Insight: ${formatRate(currentRate?.insightAccrualPerHour ?? 0)} → ${formatRate(recommendedRate.insightAccrualPerHour)}`
                        : `Insight: ${formatRate(currentRate?.insightAccrualPerHour ?? 0)}`}
                </Text>
                {observation.found && (
                    <Text size="xsmall">
                        {remainingInsightExp > 0
                            ? `Insight EXP to next level: ${formatAmount(remainingInsightExp)}`
                            : "Insight level ready"}
                    </Text>
                )}
            </Box>
        </Box>
    );

    return (
        <TipDisplay
            heading={`#${observation.index + 1} ${observation.data.name}`}
            body={tooltipBody}
            maxWidth="340px"
            size="small"
        >
            <Box
                fill="horizontal"
                background={isBoosted ? "dark-3" : "dark-2"}
                pad="xsmall"
                gap="xxsmall"
                border={{ color: borderColor, size: "1px" }}
                data-optimizer-slot={observation.index}
                data-optimizer-boosted={String(isBoosted)}
                data-optimizer-changed={String(hasChanges)}
                style={{
                    opacity: observation.study.eligible ? 1 : 0.45,
                    minWidth: 0,
                    minHeight: "88px",
                    cursor: "help",
                }}
            >
                <Box direction="row" justify="between" align="center" gap="xxsmall">
                    <Box direction="row" align="center" gap="xxsmall" style={{ minWidth: 0 }}>
                        <IconImage
                            data={observation.getImageData()}
                            scale={0.7}
                            style={{ filter: observation.getInsightImageFilter() }}
                        />
                        <Box>
                            <Text size="xsmall" color="accent-2">{`#${observation.index + 1}`}</Text>
                            {observation.found && (
                                <Text size="xsmall">{`Lv ${observation.insightLevel}`}</Text>
                            )}
                        </Box>
                    </Box>
                    {isBoosted && (
                        <Box background="brand" pad={{ horizontal: "xxsmall" }} round="xxsmall">
                            <Text size="xsmall">{`×${formatAmount(supportMult)}`}</Text>
                        </Box>
                    )}
                </Box>
                <Text size="xsmall" truncate title={observation.data.name}>
                    {observation.data.name}
                </Text>
                <Box direction="row" wrap gap="xxsmall" align="center" style={{ minHeight: "20px" }}>
                    <LensBadge
                        visual={lensVisuals.magnifyingGlass}
                        count={glasses}
                        delta={glassDelta}
                        showDelta={showDiff}
                    />
                    <LensBadge
                        visual={lensVisuals.opticalMonocle}
                        count={monocles}
                        delta={monocleDelta}
                        showDelta={showDiff}
                    />
                    <LensBadge
                        visual={lensVisuals.kaleidoscope}
                        count={kaleidoscopes}
                        delta={kaleidoscopeDelta}
                        showDelta={showDiff}
                    />
                    {glasses === 0 && monocles === 0 && kaleidoscopes === 0 && (!showDiff || !move) && (
                        <Text size="xsmall" color="accent-3">
                            {observation.study.eligible ? "Empty" : "Locked"}
                        </Text>
                    )}
                </Box>
            </Box>
        </TipDisplay>
    );
}

function MoveDeltaPill({
    visual,
    delta,
}: {
    visual: LensVisualMetadata;
    delta: number;
}) {
    if (delta === 0) {
        return null;
    }

    const isAdd = delta > 0;
    const count = Math.abs(delta);
    const label = `${isAdd ? "Place" : "Remove"} ${count} ${count === 1 ? visual.name : visual.pluralName}`;

    return (
        <Box
            direction="row"
            align="center"
            gap="xxsmall"
            pad={{ horizontal: "xsmall", vertical: "xxsmall" }}
            background="dark-2"
            border={{ color: isAdd ? "status-ok" : "status-warning", size: "1px" }}
        >
            <IconImage data={visual.image} scale={0.45} />
            <Text size="xsmall" color={isAdd ? "status-ok" : "status-warning"}>
                {label}
            </Text>
        </Box>
    );
}

export default function ResearchLensOptimizer({ research }: { research: ResearchGrid }) {
    const accountScope = useActiveAccountScope();
    const lastUpdated = useAppDataStore((state) => state.lastUpdated);

    const [objective, setObjective] = useState<ResearchLensObjective>("max-exp");
    const [viewMode, setViewMode] = useState<GridViewMode>("diff");
    const [includeShapes, setIncludeShapes] = useState<boolean>(false);

    const { lensOwnership, production } = research;
    const totalOwnedLenses = Math.max(0, lensOwnership.magnifyingGlasses)
        + Math.max(0, lensOwnership.opticalMonocles)
        + Math.max(0, lensOwnership.kaleidoscopes);
    const eligibleObservations = useMemo(
        () => research.observations.filter((obs) => obs.study.eligible),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [research, lastUpdated],
    );
    const canOptimize = totalOwnedLenses > 0 && eligibleObservations.length > 0 && lensOwnership.capacityPerObservation > 0;
    const supportsCoupledShapes = research.shapeOwnership.count > 0 && (objective === "max-exp" || objective === "max-insight");
    const effectiveIncludeShapes = supportsCoupledShapes && includeShapes;

    const baseSolverInput = useMemo<ResearchLensSolverInput>(
        () => buildResearchLensSolverInput(research, objective),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [research, objective, lastUpdated],
    );

    const shapeSolverInput = useMemo<ResearchShapeSolverInput | null>(() => {
        if (!effectiveIncludeShapes) {
            return null;
        }
        const shapeObjective = objective === "max-insight" ? "max-insight" : "max-exp";
        return buildResearchShapeSolverInput(
            research,
            shapeObjective,
            baseSolverInput,
            baseSolverInput.baselineLayout,
        );
    }, [effectiveIncludeShapes, objective, research, baseSolverInput]);

    const shapeRunOptions = useMemo(() => ({ timeBudgetMs: 5_000 }), []);
    const shapeScopeKey = useMemo(
        () => JSON.stringify([accountScope ?? "default", objective === "max-insight" ? "max-insight" : "max-exp", null]),
        [accountScope, objective],
    );

    const {
        status: shapeStatus,
        result: shapeResult,
        error: shapeError,
        executionMode: shapeExecutionMode,
        run: runShapeSolver,
        cancel: cancelShapeSolver,
    } = useCombinatorialSolver<ResearchShapeSolverInput, ResearchShapeLayout>(
        RESEARCH_SHAPE_SOLVER_ID,
        shapeSolverInput,
        {
            accountScope,
            runOptions: shapeRunOptions,
        },
    );

    const countShapeMoves = useCallback(
        (solution: ResearchShapeLayout) =>
            (shapeSolverInput ? diffResearchShapeLayouts(shapeSolverInput, solution).length : 0),
        [shapeSolverInput],
    );

    const isShapeCompatible = useCallback(
        (solution: ResearchShapeLayout) =>
            (shapeSolverInput ? isResearchShapeLayoutCompatibleWithInput(shapeSolverInput, solution) : false),
        [shapeSolverInput],
    );

    const { activePlan: activeShapePlan, clearPlan: clearShapePlan } = usePinnedSolverPlan<ResearchShapeLayout>({
        storagePrefix: PINNED_SHAPE_PLAN_PREFIX,
        scopeKey: shapeScopeKey,
        status: shapeStatus,
        result: shapeResult,
        executionMode: shapeExecutionMode,
        hasInput: shapeSolverInput !== null,
        countMoves: countShapeMoves,
        isCompatible: isShapeCompatible,
        isValidSolution: isValidResearchShapeLayout,
    });

    const recommendedShapeEval = useMemo(
        () => (shapeSolverInput && activeShapePlan ? evaluateResearchShapeLayout(shapeSolverInput, activeShapePlan.solution) : null),
        [shapeSolverInput, activeShapePlan],
    );

    const shapeMoves = useMemo(
        () => (shapeSolverInput && activeShapePlan ? diffResearchShapeLayouts(shapeSolverInput, activeShapePlan.solution) : []),
        [shapeSolverInput, activeShapePlan],
    );

    const solverInput = useMemo<ResearchLensSolverInput>(
        () => (effectiveIncludeShapes && recommendedShapeEval
            ? applyShapeBonusesToLensInput(baseSolverInput, recommendedShapeEval.derivedBonuses)
            : baseSolverInput),
        [effectiveIncludeShapes, recommendedShapeEval, baseSolverInput],
    );

    const solverRunOptions = useMemo(
        () => ({ timeBudgetMs: SOLVER_TIME_BUDGET_MS }),
        [],
    );

    const planScopeKey = useMemo(
        () => JSON.stringify([accountScope ?? "default", objective, effectiveIncludeShapes]),
        [accountScope, objective, effectiveIncludeShapes],
    );

    const {
        status,
        progress,
        result,
        error,
        executionMode,
        run,
        cancel,
    } = useCombinatorialSolver<ResearchLensSolverInput, ResearchLensLayout>(
        RESEARCH_LENS_SOLVER_ID,
        canOptimize ? solverInput : null,
        {
            accountScope,
            runOptions: solverRunOptions,
        },
    );

    const pendingChainedLensRunRef = useRef(false);
    useEffect(() => {
        if (
            pendingChainedLensRunRef.current
            && shapeStatus === "done"
            && effectiveIncludeShapes
            && recommendedShapeEval
            && shapeResult
            && activeShapePlan?.solution === shapeResult.solution
        ) {
            pendingChainedLensRunRef.current = false;
            run({ bypassCache: true });
        } else if (shapeStatus === "error" || shapeStatus === "cancelled") {
            pendingChainedLensRunRef.current = false;
        }
    }, [shapeStatus, effectiveIncludeShapes, recommendedShapeEval, shapeResult, activeShapePlan, run]);

    const handleOptimizeClick = useCallback(() => {
        if (effectiveIncludeShapes) {
            pendingChainedLensRunRef.current = true;
            runShapeSolver({ bypassCache: true });
        } else {
            run({ bypassCache: true });
        }
    }, [effectiveIncludeShapes, runShapeSolver, run]);

    const handleCancelClick = useCallback(() => {
        pendingChainedLensRunRef.current = false;
        cancelShapeSolver();
        cancel();
    }, [cancelShapeSolver, cancel]);

    const countLensMoves = useCallback(
        (solution: ResearchLensLayout) => diffResearchLensLayouts(baseSolverInput.baselineLayout, solution).length,
        [baseSolverInput.baselineLayout],
    );

    const isLensCompatible = useCallback(
        (solution: ResearchLensLayout) => isResearchLensLayoutCompatibleWithInput(solverInput, solution),
        [solverInput],
    );

    const { activePlan, clearPlan } = usePinnedSolverPlan<ResearchLensLayout>({
        storagePrefix: PINNED_LENS_PLAN_PREFIX,
        scopeKey: planScopeKey,
        status,
        result,
        executionMode,
        hasInput: canOptimize,
        countMoves: countLensMoves,
        isCompatible: isLensCompatible,
        isValidSolution: isValidResearchLensLayout,
    });

    const handleClearClick = useCallback(() => {
        clearPlan();
        if (effectiveIncludeShapes) {
            clearShapePlan();
        }
    }, [clearPlan, clearShapePlan, effectiveIncludeShapes]);

    const lensVisuals = useMemo(
        () => buildLensVisuals(research),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [research, lastUpdated],
    );

    const currentEvaluation = useMemo(
        () => evaluateResearchLensRates(baseSolverInput, baseSolverInput.baselineLayout),
        [baseSolverInput],
    );

    const recommendedLayout = activePlan ? activePlan.solution : null;

    const recommendedEvaluation = useMemo(
        () => (recommendedLayout ? evaluateResearchLensRates(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const insightBreakEvenRows = useMemo(
        () => evaluateResearchInsightBreakEven(solverInput, recommendedLayout ?? baseSolverInput.baselineLayout),
        [solverInput, recommendedLayout, baseSolverInput.baselineLayout],
    );

    const currentScore = useMemo(
        () => (objective === "balanced" ? (result?.baselineScore ?? 0) : evaluateResearchLensLayout(baseSolverInput, baseSolverInput.baselineLayout).score),
        [objective, result, baseSolverInput],
    );

    const recommendedScore = useMemo(
        () => (recommendedLayout
            ? (objective === "balanced" ? (result?.score ?? 0) : evaluateResearchLensLayout(solverInput, recommendedLayout).score)
            : currentScore),
        [objective, result, solverInput, recommendedLayout, currentScore],
    );

    const currentObservationRates = useMemo(
        () => evaluateResearchLensObservationRates(baseSolverInput, baseSolverInput.baselineLayout),
        [baseSolverInput],
    );

    const isAnyRunning = status === "running" || (effectiveIncludeShapes && shapeStatus === "running");
    const combinedError = error ?? (effectiveIncludeShapes ? shapeError : null);

    const recommendedObservationRates = useMemo(
        () => (recommendedLayout ? evaluateResearchLensObservationRates(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const moves = useMemo(
        () => (recommendedLayout ? diffResearchLensLayouts(solverInput.baselineLayout, recommendedLayout) : []),
        [solverInput.baselineLayout, recommendedLayout],
    );

    const moveByObservation = useMemo(() => {
        const map = new Map<number, ResearchLensMove>();
        for (const move of moves) {
            map.set(move.observationIndex, move);
        }
        return map;
    }, [moves]);

    const currentAssignedByObservation = useMemo(
        () => indexAssignments(solverInput.baselineLayout),
        [solverInput.baselineLayout],
    );

    const revealedObservations = useMemo(() => {
        let highestVisibleIndex = Math.max(0, research.progress.eligibleObservationCount - 1);
        for (const index of currentAssignedByObservation.keys()) {
            if (index > highestVisibleIndex) {
                highestVisibleIndex = index;
            }
        }
        const visibleCount = research.progress.eligibleObservationCount > 0 || currentAssignedByObservation.size > 0
            ? Math.min(research.observations.length, highestVisibleIndex + 1)
            : 0;
        return research.observations.slice(0, visibleCount);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [research, currentAssignedByObservation, lastUpdated]);

    const selectedObjectiveOption = OBJECTIVE_OPTIONS.find((option) => option.value === objective) ?? OBJECTIVE_OPTIONS[0];
    const hasRecommendation = recommendedEvaluation !== null && activePlan !== null;

    const objectiveGainPercent = useMemo(() => {
        if (!hasRecommendation) {
            return 0;
        }
        const delta = recommendedScore - currentScore;
        if (delta <= relativeTolerance(currentScore, recommendedScore)) {
            return 0;
        }
        if (currentScore <= 0) {
            return Infinity;
        }
        return (delta / currentScore) * 100;
    }, [hasRecommendation, currentScore, recommendedScore]);

    const appliedMoveCount = activePlan && activePlan.initialMoveCount > moves.length
        ? activePlan.initialMoveCount - moves.length
        : 0;
    const planCompletedByUser = hasRecommendation && moves.length === 0 && (activePlan?.initialMoveCount ?? 0) > 0;
    const isAlreadyOptimal = hasRecommendation && (activePlan?.converged ?? true) && moves.length === 0 && !planCompletedByUser;
    const objectivePercentLabel = hasRecommendation
        ? formatPercentDelta(currentScore, recommendedScore)
        : null;

    const effectiveViewMode: GridViewMode = hasRecommendation ? viewMode : "current";

    const moveTotals = useMemo(() => {
        let removals = 0;
        let placements = 0;
        for (const move of moves) {
            if (move.glassDelta < 0) removals += -move.glassDelta;
            if (move.glassDelta > 0) placements += move.glassDelta;
            if (move.monocleDelta < 0) removals += -move.monocleDelta;
            if (move.monocleDelta > 0) placements += move.monocleDelta;
            if (move.kaleidoscopeDelta < 0) removals += -move.kaleidoscopeDelta;
            if (move.kaleidoscopeDelta > 0) placements += move.kaleidoscopeDelta;
        }
        return { removals, placements };
    }, [moves]);

    if (!canOptimize) {
        return (
            <ShadowBox background="dark-1" pad="medium" gap="small" data-research-optimizer-empty>
                <Text size="small" weight="bold">Lens placement optimizer unavailable</Text>
                <Text size="small" color="accent-2">
                    {totalOwnedLenses === 0
                        ? "You do not own any Research lenses yet. Unlock lenses to optimize placements."
                        : eligibleObservations.length === 0
                            ? "No Observations are eligible for study yet. Discover an Observation and meet its Research level requirement."
                            : "Observation lens capacity is zero."}
                </Text>
            </ShadowBox>
        );
    }

    return (
        <Box as="section" id="research-optimizer" gap="medium" aria-label="Research Lens Optimizer">
            <ShadowBox background="dark-1" pad="medium" gap="medium">
                <Box direction="row" wrap justify="between" align="end" style={{ columnGap: "16px", rowGap: "12px" }}>
                    <Box direction="row" wrap align="end" style={{ columnGap: "12px", rowGap: "8px" }}>
                        <Box width="300px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="research-optimizer-objective">
                                        <Text size="xsmall" color="accent-2">Goal</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="research-optimizer-objective"
                                        aria-label="Optimization goal"
                                        size="medium"
                                        options={[...OBJECTIVE_OPTIONS]}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={selectedObjectiveOption}
                                        onChange={({ option }) => setObjective((option as ObjectiveOption).value)}
                                    />
                                }
                            />
                        </Box>
                        {supportsCoupledShapes && (
                            <Box pad={{ bottom: "xsmall" }}>
                                <CheckBox
                                    checked={includeShapes}
                                    onChange={(event) => setIncludeShapes(event.target.checked)}
                                    label={<Text size="small">Include 20×12 Grid Shapes</Text>}
                                />
                            </Box>
                        )}
                        {isAnyRunning ? (
                            <Button
                                label={<Text size="small">Cancel</Text>}
                                onClick={handleCancelClick}
                                data-optimizer-cancel
                            />
                        ) : (
                            <Box direction="row" gap="xsmall" align="center">
                                <Button
                                    primary
                                    color="brand"
                                    label={<Text size="small">Optimize</Text>}
                                    onClick={handleOptimizeClick}
                                    data-optimizer-run
                                />
                                {hasRecommendation && (
                                    <Button
                                        color="grey-1"
                                        label={<Text size="small">Clear</Text>}
                                        onClick={handleClearClick}
                                        data-optimizer-clear
                                    />
                                )}
                            </Box>
                        )}
                    </Box>

                    <Box direction="row" wrap align="center" gap="medium">
                        <Box direction="row" align="center" gap="small">
                            <Box direction="row" align="center" gap="xxsmall">
                                <IconImage data={lensVisuals.magnifyingGlass.image} scale={0.55} />
                                <Text size="small">{lensOwnership.magnifyingGlasses}</Text>
                            </Box>
                            <Box direction="row" align="center" gap="xxsmall">
                                <IconImage data={lensVisuals.opticalMonocle.image} scale={0.55} />
                                <Text size="small">{lensOwnership.opticalMonocles}</Text>
                            </Box>
                            <Box direction="row" align="center" gap="xxsmall">
                                <IconImage data={lensVisuals.kaleidoscope.image} scale={0.55} />
                                <Text size="small">{lensOwnership.kaleidoscopes}</Text>
                            </Box>
                            <Text size="xsmall" color="accent-2">
                                {`Max ${lensOwnership.capacityPerObservation} / slot`}
                            </Text>
                        </Box>
                    </Box>
                </Box>

                {(isAnyRunning || status === "cancelled" || Boolean(combinedError) || hasRecommendation) && (
                    <Box direction="row" wrap justify="between" align="center" gap="small">
                        {isAnyRunning && (
                            <Text size="small" color="accent-2" data-optimizer-progress>
                                {effectiveIncludeShapes && shapeStatus === "running"
                                    ? "Finding best Grid Shape placements…"
                                    : progress ? "Checking lens layouts…" : "Finding best layout…"}
                            </Text>
                        )}
                        {!isAnyRunning && status === "cancelled" && (
                            <Text size="small" color="accent-2">Stopped.</Text>
                        )}
                        {!isAnyRunning && combinedError && (
                            <Text size="small" color="status-critical">
                                {combinedError}
                            </Text>
                        )}
                        {hasRecommendation && !isAnyRunning && (
                            <Box direction="row" wrap align="center" style={{ columnGap: "12px", rowGap: "4px" }}>
                                {planCompletedByUser ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        All lens moves applied — your board matches this plan.
                                    </Text>
                                ) : isAlreadyOptimal ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        Your lenses are already placed as well as possible.
                                    </Text>
                                ) : moves.length === 0 ? (
                                    <Text size="small" color="status-warning" data-optimizer-summary>
                                        No better layout was found in time.
                                    </Text>
                                ) : objectiveGainPercent > 0 && objectiveGainPercent < OPTIMAL_GAIN_THRESHOLD_PERCENT ? (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        Your layout is almost optimal (less than 0.01% gain available).
                                    </Text>
                                ) : (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        {objective === "balanced" && !result
                                            ? `Updated ${moves.length} ${moves.length === 1 ? "Observation" : "Observations"} for Balanced EXP & Insight.`
                                            : objectivePercentLabel
                                                ? `${objectivePercentLabel} ${selectedObjectiveOption.metricLabel}.`
                                                : `Higher ${selectedObjectiveOption.metricLabel}.`}
                                    </Text>
                                )}
                                {appliedMoveCount > 0 && moves.length > 0 && activePlan && (
                                    <Text size="xsmall" color="accent-2" data-optimizer-progress-count>
                                        {`${appliedMoveCount} of ${activePlan.initialMoveCount} moves applied · plan stays pinned across save refreshes`}
                                    </Text>
                                )}
                                {!activePlan.converged && moves.length > 0 && (
                                    <Text size="xsmall" color="status-warning">
                                        Stopped early at the time limit; showing the best layout found so far.
                                    </Text>
                                )}
                            </Box>
                        )}
                    </Box>
                )}

                <Box
                    direction="row"
                    wrap
                    pad={{ top: "small" }}
                    border={{ side: "top", color: "grey-1" }}
                    style={{ columnGap: "32px", rowGap: "12px" }}
                    data-optimizer-kpis
                >
                    <KpiComparisonItem
                        label="Research EXP"
                        currentValue={currentEvaluation.expPerHour}
                        recommendedValue={recommendedEvaluation?.expPerHour}
                        hasRecommendation={hasRecommendation}
                    />
                    <KpiComparisonItem
                        label="Insight"
                        currentValue={currentEvaluation.insightAccrualPerHour}
                        recommendedValue={recommendedEvaluation?.insightAccrualPerHour}
                        hasRecommendation={hasRecommendation}
                    />
                    <KpiComparisonItem
                        label="Insight levels"
                        currentValue={currentEvaluation.insightLevelsPerHour}
                        recommendedValue={recommendedEvaluation?.insightLevelsPerHour}
                        hasRecommendation={hasRecommendation}
                    />
                    {(() => {
                        const xpLeft = Math.max(0, research.progress.xpReq - research.progress.currentXP);
                        const curHrs = currentEvaluation.expPerHour > 0 ? xpLeft / currentEvaluation.expPerHour : null;
                        const recHrs = recommendedEvaluation && recommendedEvaluation.expPerHour > 0 ? xpLeft / recommendedEvaluation.expPerHour : null;
                        if (curHrs === null) return null;
                        return (
                            <Box gap="xxsmall" style={{ minWidth: "180px" }}>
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
                                <Text size="xsmall" color="accent-2">
                                    {`${formatAmount(xpLeft)} EXP remaining`}
                                </Text>
                            </Box>
                        );
                    })()}
                </Box>
                {effectiveIncludeShapes && activeShapePlan && shapeMoves.length > 0 && (
                    <Box pad={{ top: "xsmall" }} border={{ side: "top", color: "grey-1" }} gap="xxsmall">
                        <Text size="xsmall" weight="bold" color="status-ok">
                            {`Grid Shapes included: ${shapeMoves.length} ${shapeMoves.length === 1 ? "Shape move" : "Shape moves"} (open the Shape Optimizer tab to view the visual overlay).`}
                        </Text>
                        <Box direction="row" wrap style={{ columnGap: "12px", rowGap: "4px" }}>
                            {shapeMoves.map((move) => {
                                const shape = research.shapes[move.shapeIndex];
                                if (!shape) return null;
                                return (
                                    <Text key={move.shapeIndex} size="xsmall" color="accent-2">
                                        {`${shape.data.name}: (${move.recommendedX}, ${move.recommendedY})${research.shapeOwnership.rotationUnlocked ? ` rotated ${move.recommendedRotationDegrees}°` : ""}`}
                                    </Text>
                                );
                            })}
                        </Box>
                    </Box>
                )}
            </ShadowBox>

            {insightBreakEvenRows.length > 0 && (
                <ShadowBox background="dark-1" pad="medium" gap="small" data-research-insight-breakeven>
                    <Box direction="row" wrap justify="between" align="baseline" style={{ columnGap: "12px", rowGap: "4px" }}>
                        <Text size="small" weight="bold">Monocle Insight Gain & Payback</Text>
                        <Text size="xsmall" color="accent-2">
                            Monocles target Observations that raise permanent Research EXP fastest through your Insight Grid bonuses.
                        </Text>
                    </Box>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                            gap: "10px",
                        }}
                    >
                        {insightBreakEvenRows.slice(0, 8).map((row) => {
                            const obs = research.observations[row.observationIndex];
                            if (!obs) {
                                return null;
                            }
                            return (
                                <Box
                                    key={row.observationIndex}
                                    background="dark-2"
                                    pad="small"
                                    gap="xxsmall"
                                    border={{ color: "grey-1", size: "1px" }}
                                    style={{ minWidth: 0 }}
                                >
                                    <Box direction="row" justify="between" align="center" gap="xsmall">
                                        <Box direction="row" align="center" gap="xsmall" style={{ minWidth: 0 }}>
                                            <IconImage data={obs.getImageData()} scale={0.55} />
                                            <Text size="small" weight="bold" truncate>{`#${obs.index + 1} ${obs.data.name}`}</Text>
                                        </Box>
                                        <Text size="xsmall" color="accent-2" style={{ whiteSpace: "nowrap" }}>
                                            {`Lv ${row.insightLevel} → ${row.insightLevel + 1}`}
                                        </Text>
                                    </Box>
                                    <Box direction="row" wrap justify="between" style={{ columnGap: "12px", rowGap: "2px" }}>
                                        <Text size="xsmall" color="accent-2">
                                            {`Time to level: ${formatDurationHours(row.hoursToNextLevel)}`}
                                        </Text>
                                        <Text size="xsmall" color="status-ok">
                                            {row.totalExpGainPerHour > 0 ? `+${formatAmount(row.totalExpGainPerHour)} EXP/hr` : "No EXP bonus unlocked"}
                                        </Text>
                                    </Box>
                                    <Text size="xsmall" color="accent-2">
                                        {row.zeroExpOpportunityCost
                                            ? "Payback: Free (all Glasses placed)"
                                            : row.recoupHoursIfSwappingGlass > 0 && Number.isFinite(row.recoupHoursIfSwappingGlass)
                                                ? `Pays back in ${formatDurationHours(row.recoupHoursIfSwappingGlass)} after level-up`
                                                : "Payback: —"}
                                    </Text>
                                </Box>
                            );
                        })}
                    </div>
                </ShadowBox>
            )}

            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" wrap justify="between" align="center" gap="small">
                    <Box gap="xxsmall">
                        <Text size="small" weight="bold">Observation Grid</Text>
                        <Text size="xsmall" color="accent-2">
                            {`Kaleidoscopes boost adjacent slots (up, down, left, right) by +${formatAmount(production.kaleidoscopeBoostPercent)}% each. Hover a slot to compare before and after.`}
                        </Text>
                    </Box>
                    <Box direction="row" gap="xxsmall" align="center">
                        {VIEW_MODE_OPTIONS.map((option) => {
                            const disabled = !hasRecommendation && option.value !== "current";
                            const active = effectiveViewMode === option.value;
                            return (
                                <SmallButton
                                    key={option.value}
                                    primary={active}
                                    color={active ? "brand" : "grey-1"}
                                    disabled={disabled}
                                    label={option.label}
                                    onClick={() => setViewMode(option.value)}
                                    data-optimizer-view={option.value}
                                />
                            );
                        })}
                    </Box>
                </Box>

                <Box style={{ overflowX: "auto" }}>
                    <Grid
                        columns={OBSERVATION_GRID_COLUMNS}
                        gap="xsmall"
                        data-optimizer-grid
                    >
                        {revealedObservations.map((observation) => (
                            <ObservationGridTile
                                key={observation.index}
                                observation={observation}
                                lensVisuals={lensVisuals}
                                viewMode={effectiveViewMode}
                                currentRate={currentObservationRates.get(observation.index)}
                                recommendedRate={recommendedObservationRates?.get(observation.index)}
                                move={moveByObservation.get(observation.index)}
                            />
                        ))}
                    </Grid>
                </Box>
            </ShadowBox>

            {hasRecommendation && (
                <ShadowBox background="dark-1" pad="medium" gap="small" data-optimizer-moves>
                    <Box direction="row" wrap justify="between" align="baseline" gap="small">
                        <Text size="small" weight="bold">Changes to Make</Text>
                        {moves.length > 0 && (
                            <Text size="xsmall" color="accent-2">
                                {`Remove ${moveTotals.removals}, then place ${moveTotals.placements} across ${moves.length} ${moves.length === 1 ? "Observation" : "Observations"}.`}
                            </Text>
                        )}
                    </Box>

                    {moves.length === 0 ? (
                        <Text size="small" color="accent-2">
                            No lens moves needed. Your current layout matches the recommended placement.
                        </Text>
                    ) : (
                        <Grid columns={{ count: 2, size: "auto" }} gap="small">
                            {moves.map((move) => {
                                const observation = research.observations[move.observationIndex];
                                if (!observation) {
                                    return null;
                                }
                                return (
                                    <Box
                                        key={move.observationIndex}
                                        background="dark-2"
                                        pad="small"
                                        gap="xsmall"
                                        border={{ color: "grey-1", size: "1px" }}
                                        data-optimizer-move={move.observationIndex}
                                    >
                                        <Box direction="row" align="center" gap="xsmall">
                                            <IconImage
                                                data={observation.getImageData()}
                                                scale={0.65}
                                                style={{ filter: observation.getInsightImageFilter() }}
                                            />
                                            <Text size="small" weight="bold">
                                                {`#${observation.index + 1} ${observation.data.name}`}
                                            </Text>
                                        </Box>
                                        <Box direction="row" wrap gap="xsmall">
                                            {/* List removals before placements so players free lenses first in-game. */}
                                            {move.glassDelta < 0 && (
                                                <MoveDeltaPill visual={lensVisuals.magnifyingGlass} delta={move.glassDelta} />
                                            )}
                                            {move.monocleDelta < 0 && (
                                                <MoveDeltaPill visual={lensVisuals.opticalMonocle} delta={move.monocleDelta} />
                                            )}
                                            {move.kaleidoscopeDelta < 0 && (
                                                <MoveDeltaPill visual={lensVisuals.kaleidoscope} delta={move.kaleidoscopeDelta} />
                                            )}
                                            {move.glassDelta > 0 && (
                                                <MoveDeltaPill visual={lensVisuals.magnifyingGlass} delta={move.glassDelta} />
                                            )}
                                            {move.monocleDelta > 0 && (
                                                <MoveDeltaPill visual={lensVisuals.opticalMonocle} delta={move.monocleDelta} />
                                            )}
                                            {move.kaleidoscopeDelta > 0 && (
                                                <MoveDeltaPill visual={lensVisuals.kaleidoscope} delta={move.kaleidoscopeDelta} />
                                            )}
                                        </Box>
                                    </Box>
                                );
                            })}
                        </Grid>
                    )}
                </ShadowBox>
            )}
        </Box>
    );
}
