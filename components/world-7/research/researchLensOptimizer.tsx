"use client";

import { Box, Button, Grid, Select, Text } from "grommet";
import { useMemo, useState } from "react";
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
    evaluateResearchLensObservationRates,
    evaluateResearchLensRates,
    type ObservationLensAssignment,
    type ResearchLensLayout,
    type ResearchLensMove,
    type ResearchLensObjective,
    type ResearchLensObservationRate,
    type ResearchLensSolverInput,
} from "../../../data/domain/world-7/researchLensSolver";
import { commaNotation, notateNumber } from "../../../data/utility";
import { useCombinatorialSolver } from "../../../lib/hooks/useCombinatorialSolver";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useActiveAccountScope } from "../../../lib/providers/userPreferencesStoreProvider";

type GridViewMode = "diff" | "recommended" | "current";

interface ObjectiveOption {
    readonly value: ResearchLensObjective;
    readonly label: string;
    readonly metricLabel: string;
}

const OBJECTIVE_OPTIONS: readonly ObjectiveOption[] = [
    { value: "max-exp", label: "Max Research EXP/hr", metricLabel: "Research EXP/hr" },
    { value: "max-insight", label: "Max Insight/hr", metricLabel: "Insight/hr" },
    { value: "fastest-insight-levels", label: "Fastest Next Insight Levels", metricLabel: "Insight levels/hr" },
    { value: "balanced", label: "Balanced EXP & Insight", metricLabel: "Balanced EXP & Insight" },
];

const VIEW_MODE_OPTIONS: readonly { readonly value: GridViewMode; readonly label: string }[] = [
    { value: "diff", label: "Diff" },
    { value: "recommended", label: "Recommended" },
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

    const solverInput = useMemo<ResearchLensSolverInput>(
        () => buildResearchLensSolverInput(research, objective),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [research, objective, lastUpdated],
    );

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
    } = useCombinatorialSolver<ResearchLensSolverInput, ResearchLensLayout>(
        RESEARCH_LENS_SOLVER_ID,
        canOptimize ? solverInput : null,
        {
            accountScope,
            runOptions: solverRunOptions,
        },
    );

    const lensVisuals = useMemo(
        () => buildLensVisuals(research),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [research, lastUpdated],
    );

    const currentEvaluation = useMemo(
        () => evaluateResearchLensRates(solverInput, solverInput.baselineLayout),
        [solverInput],
    );

    const recommendedLayout = status === "done" && result ? result.solution : null;

    const recommendedEvaluation = useMemo(
        () => (recommendedLayout ? evaluateResearchLensRates(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const currentObservationRates = useMemo(
        () => evaluateResearchLensObservationRates(solverInput, solverInput.baselineLayout),
        [solverInput],
    );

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
    const hasRecommendation = recommendedEvaluation !== null && result !== null;

    const objectiveGainPercent = useMemo(() => {
        if (!hasRecommendation || !result) {
            return 0;
        }
        const delta = result.score - result.baselineScore;
        if (delta <= relativeTolerance(result.baselineScore, result.score)) {
            return 0;
        }
        if (result.baselineScore <= 0) {
            return Infinity;
        }
        return (delta / result.baselineScore) * 100;
    }, [hasRecommendation, result]);

    const isAlreadyOptimal = hasRecommendation && result !== null && result.converged && moves.length === 0;
    const objectivePercentLabel = hasRecommendation && result !== null
        ? formatPercentDelta(result.baselineScore, result.score)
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
                <Box direction="row" wrap justify="between" align="end" gap="medium">
                    <Box direction="row" wrap align="end" gap="small">
                        <Box width="300px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="research-optimizer-objective">
                                        <Text size="xsmall" color="accent-2">Objective</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="research-optimizer-objective"
                                        aria-label="Optimization objective"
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

                {(status === "running" || status === "cancelled" || status === "error" || hasRecommendation) && (
                    <Box direction="row" wrap justify="between" align="center" gap="small">
                        {status === "running" && (
                            <Text size="small" color="accent-2" data-optimizer-progress>
                                {progress
                                    ? `Evaluated ${commaNotation(progress.evaluated)} layouts…`
                                    : "Starting optimization…"}
                            </Text>
                        )}
                        {status === "cancelled" && (
                            <Text size="small" color="accent-2">Optimization cancelled.</Text>
                        )}
                        {status === "error" && (
                            <Text size="small" color="status-critical">
                                {error ?? "Optimization failed."}
                            </Text>
                        )}
                        {hasRecommendation && result && (
                            <Box direction="row" wrap align="center" gap="small">
                                {isAlreadyOptimal ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        Current layout is already optimal.
                                    </Text>
                                ) : moves.length === 0 ? (
                                    <Text size="small" color="status-warning" data-optimizer-summary>
                                        No better layout found within the time limit.
                                    </Text>
                                ) : objectiveGainPercent < OPTIMAL_GAIN_THRESHOLD_PERCENT ? (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        Minor optimization available (under 0.01% objective gain).
                                    </Text>
                                ) : (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        {objectivePercentLabel
                                            ? `${objectivePercentLabel} ${selectedObjectiveOption.metricLabel}.`
                                            : `Improved ${selectedObjectiveOption.metricLabel}.`}
                                    </Text>
                                )}
                                {!result.converged && moves.length > 0 && (
                                    <Text size="xsmall" color="status-warning">
                                        Reached time limit; showing best layout found.
                                    </Text>
                                )}
                            </Box>
                        )}
                    </Box>
                )}

                <Box
                    direction="row"
                    wrap
                    gap="large"
                    pad={{ top: "small" }}
                    border={{ side: "top", color: "grey-1" }}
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
                </Box>
            </ShadowBox>

            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" wrap justify="between" align="center" gap="small">
                    <Box gap="xxsmall">
                        <Text size="small" weight="bold">Observation Grid</Text>
                        <Text size="xsmall" color="accent-2">
                            {`Kaleidoscopes boost orthogonal neighbors by +${formatAmount(production.kaleidoscopeBoostPercent)}% each. Hover a slot for before and after rates.`}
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
                        <Text size="small" weight="bold">Move Checklist</Text>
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
