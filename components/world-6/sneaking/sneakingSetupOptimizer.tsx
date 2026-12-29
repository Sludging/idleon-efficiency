"use client";

import { useCallback, useMemo, useState } from "react";
import { Box, Button, Select, Text } from "grommet";
import IconImage from "../../base/IconImage";
import ShadowBox from "../../base/ShadowBox";
import SmallButton from "../../base/SmallButton";
import { ComponentAndLabel } from "../../base/TextAndLabel";
import type { Player } from "../../../data/domain/player";
import { Skilling } from "../../../data/domain/skilling";
import { SkillsIndex } from "../../../data/domain/SkillsIndex";
import type { Sneaking } from "../../../data/domain/world-6/sneaking";
import {
    SNEAKING_SETUP_SOLVER_ID,
    diffSneakingSetups,
    evaluateSneakingSetup,
    isSneakingSetupCompatibleWithInput,
    type SneakingFloorMode,
    type SneakingPoolItem,
    type SneakingSetupLayout,
    type SneakingSetupObjective,
    type SneakingSetupSolverInput,
} from "../../../data/domain/world-6/sneakingSetupSolver";
import { buildSneakingSetupSolverInput } from "../../../data/domain/world-6/sneakingSetupSolverInput";
import { nFormatter } from "../../../data/utility";
import { useCombinatorialSolver } from "../../../lib/hooks/useCombinatorialSolver";
import { usePinnedSolverPlan } from "../../../lib/hooks/usePinnedSolverPlan";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import { useActiveAccountScope } from "../../../lib/providers/userPreferencesStoreProvider";
import { useShallow } from "zustand/react/shallow";

interface ObjectiveOption {
    readonly value: SneakingSetupObjective;
    readonly label: string;
}

const OBJECTIVE_OPTIONS: readonly ObjectiveOption[] = [
    { value: "max-jade", label: "Max Jade / hr" },
    { value: "max-exp", label: "Max Sneaking EXP / hr" },
    { value: "door-break", label: "Door Break / Untie" },
    { value: "item-find", label: "Item & Charm Find" },
];

const PINNED_PLAN_PREFIX = "ie:sneaking-setup-plan:v1:";
const SOLVER_TIME_BUDGET_MS = 5_000;

function isValidSneakingLayout(value: unknown): value is SneakingSetupLayout {
    return Boolean(
        value
        && typeof value === "object"
        && Array.isArray((value as Partial<SneakingSetupLayout>).assignments),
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

function formatDetectionPercent(rate: number): string {
    if (!Number.isFinite(rate) || rate <= 0) return "0%";
    if (rate >= 1) return "100%";
    const pct = rate * 100;
    if (pct >= 99.95) return ">99.9%";
    return `${pct.toFixed(1)}%`;
}

function formatPoolItemLabel(item: SneakingPoolItem | undefined): string {
    if (!item) return "Empty";
    return item.level > 0 ? `${item.name} (+${item.level})` : item.name;
}

export function SneakingSetupOptimizer() {
    const accountScope = useActiveAccountScope();
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated }),
    ));
    const players = (theData.get("players") as Player[] | undefined) ?? [];
    const sneaking = theData.get("sneaking") as Sneaking | undefined;

    const [objective, setObjective] = useState<SneakingSetupObjective>("max-jade");
    const [floorSelection, setFloorSelection] = useState<string>("auto");
    const [viewMode, setViewMode] = useState<"changed" | "all">("changed");

    const probeInput = useMemo(() => {
        void lastUpdated;
        return buildSneakingSetupSolverInput(theData, objective);
    }, [theData, objective, lastUpdated]);

    const floorOptions = useMemo(() => {
        const opts: { value: string; label: string; floorMode: SneakingFloorMode; floorIndex: number | null }[] = [
            { value: "auto", label: "Auto (Best Floors)", floorMode: "auto", floorIndex: null },
            { value: "keep-current", label: "Keep Current Floors", floorMode: "keep-current", floorIndex: null },
        ];
        if (probeInput) {
            for (const fl of probeInput.floors) {
                if (fl.unlocked && fl.index > 0) {
                    opts.push({
                        value: `floor-${fl.index}`,
                        label: `Floor ${fl.index + 1}`,
                        floorMode: "single-floor",
                        floorIndex: fl.index,
                    });
                }
            }
        }
        return opts;
    }, [probeInput]);

    const activeFloorOption = useMemo(
        () => floorOptions.find((o) => o.value === floorSelection) ?? floorOptions[0],
        [floorOptions, floorSelection],
    );

    const solverInput = useMemo<SneakingSetupSolverInput | null>(() => {
        void lastUpdated;
        return buildSneakingSetupSolverInput(theData, objective, {
            floorMode: activeFloorOption.floorMode,
            targetFloorIndex: activeFloorOption.floorIndex,
        });
    }, [theData, objective, activeFloorOption, lastUpdated]);

    const solverRunOptions = useMemo(() => ({ timeBudgetMs: SOLVER_TIME_BUDGET_MS }), []);
    const planScopeKey = useMemo(
        () => JSON.stringify([accountScope ?? "default", objective, activeFloorOption.value]),
        [accountScope, objective, activeFloorOption.value],
    );

    const {
        status,
        progress,
        result,
        error,
        executionMode,
        run,
        cancel,
    } = useCombinatorialSolver<SneakingSetupSolverInput, SneakingSetupLayout>(
        SNEAKING_SETUP_SOLVER_ID,
        solverInput,
        {
            accountScope,
            runOptions: solverRunOptions,
        },
    );

    const countMoves = useCallback(
        (solution: SneakingSetupLayout) =>
            (solverInput ? diffSneakingSetups(solverInput, solverInput.baselineLayout, solution).length : 0),
        [solverInput],
    );

    const isCompatible = useCallback(
        (solution: SneakingSetupLayout) =>
            (solverInput ? isSneakingSetupCompatibleWithInput(solverInput, solution) : false),
        [solverInput],
    );

    const { activePlan, clearPlan } = usePinnedSolverPlan<SneakingSetupLayout>({
        storagePrefix: PINNED_PLAN_PREFIX,
        scopeKey: planScopeKey,
        status,
        result,
        executionMode,
        hasInput: solverInput !== null,
        countMoves,
        isCompatible,
        isValidSolution: isValidSneakingLayout,
    });

    const currentEvaluation = useMemo(
        () => (solverInput ? evaluateSneakingSetup(solverInput, solverInput.baselineLayout) : null),
        [solverInput],
    );

    const recommendedLayout = activePlan ? activePlan.solution : null;
    const recommendedEvaluation = useMemo(
        () => (solverInput && recommendedLayout ? evaluateSneakingSetup(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const moves = useMemo(
        () => (solverInput && recommendedLayout
            ? diffSneakingSetups(solverInput, solverInput.baselineLayout, recommendedLayout)
            : []),
        [solverInput, recommendedLayout],
    );

    const itemById = useMemo(() => {
        const map = new Map<string, SneakingPoolItem>();
        if (solverInput) {
            for (const item of solverInput.itemPool) map.set(item.instanceId, item);
        }
        return map;
    }, [solverInput]);

    if (!solverInput || !currentEvaluation) {
        return (
            <ShadowBox background="dark-1" pad="medium" gap="small" data-sneaking-setup-empty>
                <Text size="small" weight="bold">Ninja Twins Setup Optimizer unavailable</Text>
                <Text size="small" color="accent-2">
                    Unlock Sneaking and untie at least one Ninja Twin to optimize floors and equipment.
                </Text>
            </ShadowBox>
        );
    }

    const hasRecommendation = recommendedLayout !== null && recommendedEvaluation !== null && activePlan !== null;
    const appliedMoveCount = activePlan && activePlan.initialMoveCount > moves.length
        ? activePlan.initialMoveCount - moves.length
        : 0;
    const planCompletedByUser = hasRecommendation && moves.length === 0 && activePlan.initialMoveCount > 0;
    const isAlreadyOptimal = hasRecommendation && activePlan.converged && moves.length === 0 && !planCompletedByUser;

    const selectedObjective = OBJECTIVE_OPTIONS.find((opt) => opt.value === objective) ?? OBJECTIVE_OPTIONS[0];
    const effectiveViewMode = !hasRecommendation ? "all" : (viewMode === "changed" && moves.length === 0 ? "all" : viewMode);

    const activeTwins = (recommendedLayout ?? solverInput.baselineLayout).assignments.filter((a) => {
        const twin = solverInput.twins.find((t) => t.index === a.twinIndex);
        if (!twin || twin.tied) return false;
        if (effectiveViewMode === "changed") {
            return moves.some((m) => m.twinIndex === a.twinIndex);
        }
        return true;
    });

    const curTwinEvalMap = new Map(currentEvaluation.perTwin.map((t) => [t.twinIndex, t]));
    const recTwinEvalMap = new Map((recommendedEvaluation?.perTwin ?? []).map((t) => [t.twinIndex, t]));

    return (
        <Box gap="medium" data-sneaking-setup-optimizer>
            <ShadowBox background="dark-1" pad="medium" gap="medium">
                <Box direction="row" wrap justify="between" align="end" style={{ columnGap: "16px", rowGap: "12px" }}>
                    <Box direction="row" wrap align="end" style={{ columnGap: "12px", rowGap: "8px" }}>
                        <Box width="260px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="sneaking-setup-objective">
                                        <Text size="xsmall" color="accent-2">Goal</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="sneaking-setup-objective"
                                        aria-label="Sneaking optimization goal"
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
                        <Box width="280px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="sneaking-setup-floor">
                                        <Text size="xsmall" color="accent-2">Floors</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="sneaking-setup-floor"
                                        aria-label="Floor scope"
                                        size="medium"
                                        options={floorOptions}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={activeFloorOption}
                                        onChange={({ option }) => setFloorSelection((option as { value: string }).value)}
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
                                    label={<Text size="small">Optimize</Text>}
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
                        {`${solverInput.twins.filter((t) => !t.tied).length} Active Twins · ${solverInput.itemPool.filter((i) => i.category === "weapon").length} Weapons · ${solverInput.itemPool.filter((i) => i.category === "charm").length} Equippable Charms`}
                    </Text>
                </Box>

                <Text size="xsmall" color="accent-2">
                    Hats are cosmetic in Sneaking and are left untouched. Gold charms stay in your inventory for their account bonuses.
                </Text>

                {(status === "running" || status === "cancelled" || status === "error" || hasRecommendation) && (
                    <Box direction="row" wrap align="center" style={{ columnGap: "12px", rowGap: "4px" }}>
                        {status === "running" && (
                            <Text size="small" color="accent-2">
                                {progress ? "Testing Twin floors and charm loadouts…" : "Optimizing Ninja Twins…"}
                            </Text>
                        )}
                        {status === "cancelled" && <Text size="small" color="accent-2">Stopped.</Text>}
                        {status === "error" && (
                            <Text size="small" color="status-critical">{error ?? "Could not solve Sneaking setup."}</Text>
                        )}
                        {hasRecommendation && status !== "running" && (
                            <>
                                {planCompletedByUser ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        All loadout changes applied — your Ninja Twins match this plan.
                                    </Text>
                                ) : isAlreadyOptimal ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        Your Ninja Twins are already set up as well as possible for this goal.
                                    </Text>
                                ) : moves.length === 0 ? (
                                    <Text size="small" color="status-warning" data-optimizer-summary>
                                        No better layout was found in time.
                                    </Text>
                                ) : (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        {`${moves.length} ${moves.length === 1 ? "Twin" : "Twins"} updated for higher ${selectedObjective.label}.`}
                                    </Text>
                                )}
                                {appliedMoveCount > 0 && moves.length > 0 && (
                                    <Text size="xsmall" color="accent-2">
                                        {`${appliedMoveCount} of ${activePlan.initialMoveCount} Twins updated · plan stays pinned across save refreshes`}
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
                    {objective === "door-break" && (() => {
                        const targetDoor = solverInput.floors.find((f) => f.unlocked && f.remainingDoorHp > 0) ?? null;
                        const curDoorHrs = targetDoor && currentEvaluation.totalDoorDamagePerHour > 0
                            ? targetDoor.remainingDoorHp / currentEvaluation.totalDoorDamagePerHour
                            : null;
                        const recDoorHrs = targetDoor && recommendedEvaluation && recommendedEvaluation.totalDoorDamagePerHour > 0
                            ? targetDoor.remainingDoorHp / recommendedEvaluation.totalDoorDamagePerHour
                            : null;
                        return (
                            <>
                                <Box gap="xxsmall" style={{ minWidth: "200px" }}>
                                    <Text size="xsmall" color="accent-2">Door Damage / hr</Text>
                                    <Box direction="row" align="baseline" gap="xsmall">
                                        <Text size="large">{formatCompact(currentEvaluation.totalDoorDamagePerHour)}</Text>
                                        {hasRecommendation && (
                                            <>
                                                <Text size="small" color="accent-2">→</Text>
                                                <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalDoorDamagePerHour)}</Text>
                                            </>
                                        )}
                                    </Box>
                                    {hasRecommendation && (
                                        <Text size="xsmall" color={recommendedEvaluation.totalDoorDamagePerHour >= currentEvaluation.totalDoorDamagePerHour ? "status-ok" : "status-warning"}>
                                            {formatPercentDelta(currentEvaluation.totalDoorDamagePerHour, recommendedEvaluation.totalDoorDamagePerHour) ?? "Breaching active"}
                                        </Text>
                                    )}
                                </Box>

                                <Box gap="xxsmall" style={{ minWidth: "220px" }}>
                                    <Text size="xsmall" color="accent-2">
                                        {targetDoor ? `Est. Time to Break Floor ${targetDoor.index + 1} Door` : "Next Unbroken Door"}
                                    </Text>
                                    <Box direction="row" align="baseline" gap="xsmall">
                                        <Text size="large">{curDoorHrs !== null ? formatDurationHours(curDoorHrs) : "—"}</Text>
                                        {hasRecommendation && (
                                            <>
                                                <Text size="small" color="accent-2">→</Text>
                                                <Text size="large" weight="bold" color="status-ok">
                                                    {recDoorHrs !== null ? formatDurationHours(recDoorHrs) : "—"}
                                                </Text>
                                            </>
                                        )}
                                    </Box>
                                    {targetDoor ? (
                                        <Text size="xsmall" color="accent-2">
                                            {`HP: ${formatCompact(targetDoor.remainingDoorHp)} / ${formatCompact(targetDoor.maxDoorHp)}`}
                                        </Text>
                                    ) : (
                                        <Text size="xsmall" color="status-ok">All unlocked doors broken</Text>
                                    )}
                                </Box>

                                {(currentEvaluation.totalUntiePerHour > 0 || (recommendedEvaluation?.totalUntiePerHour ?? 0) > 0) && (
                                    <Box gap="xxsmall" style={{ minWidth: "170px" }}>
                                        <Text size="xsmall" color="accent-2">Untie Progress / hr</Text>
                                        <Box direction="row" align="baseline" gap="xsmall">
                                            <Text size="large">{formatCompact(currentEvaluation.totalUntiePerHour)}</Text>
                                            {hasRecommendation && (
                                                <>
                                                    <Text size="small" color="accent-2">→</Text>
                                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalUntiePerHour)}</Text>
                                                </>
                                            )}
                                        </Box>
                                    </Box>
                                )}
                            </>
                        );
                    })()}

                    <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                        <Text size="xsmall" color="accent-2">Jade / hr</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.totalJadePerHour)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalJadePerHour)}</Text>
                                </>
                            )}
                        </Box>
                        {hasRecommendation && (
                            <Text size="xsmall" color={recommendedEvaluation.totalJadePerHour >= currentEvaluation.totalJadePerHour ? "status-ok" : "status-warning"}>
                                {formatPercentDelta(currentEvaluation.totalJadePerHour, recommendedEvaluation.totalJadePerHour) ?? "Updated"}
                            </Text>
                        )}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                        <Text size="xsmall" color="accent-2">Sneaking EXP / hr</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.totalXpPerHour)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalXpPerHour)}</Text>
                                </>
                            )}
                        </Box>
                        {hasRecommendation && (
                            <Text size="xsmall" color={recommendedEvaluation.totalXpPerHour >= currentEvaluation.totalXpPerHour ? "status-ok" : "status-warning"}>
                                {formatPercentDelta(currentEvaluation.totalXpPerHour, recommendedEvaluation.totalXpPerHour) ?? "Updated"}
                            </Text>
                        )}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "170px" }}>
                        <Text size="xsmall" color="accent-2">Items Found / hr</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.totalExpectedItemsPerHour)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalExpectedItemsPerHour)}</Text>
                                </>
                            )}
                        </Box>
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "160px" }}>
                        <Text size="xsmall" color="accent-2">Average Detection</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatDetectionPercent(currentEvaluation.averageDetectionChance)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatDetectionPercent(recommendedEvaluation.averageDetectionChance)}</Text>
                                </>
                            )}
                        </Box>
                    </Box>
                </Box>

                {sneaking && (() => {
                    const activeEval = recommendedEvaluation ?? currentEvaluation;
                    if (objective === "max-jade") {
                        const nextEmporium = sneaking.jadeUpgrades
                            .filter((u) => !u.purchased && u.displayOrder >= 0)
                            .sort((a, b) => a.unlockCost() - b.unlockCost())[0];
                        const nextEmporiumCost = nextEmporium ? nextEmporium.unlockCost() : 0;
                        const remainingJade = nextEmporium ? Math.max(0, nextEmporiumCost - sneaking.jade) : 0;
                        const curEta = nextEmporium && currentEvaluation.totalJadePerHour > 0 ? remainingJade / currentEvaluation.totalJadePerHour : null;
                        const recEta = nextEmporium && recommendedEvaluation && recommendedEvaluation.totalJadePerHour > 0 ? remainingJade / recommendedEvaluation.totalJadePerHour : null;
                        return (
                            <Box pad={{ top: "xsmall" }} border={{ side: "top", color: "grey-1" }} direction="row" wrap style={{ columnGap: "24px", rowGap: "6px" }}>
                                <Text size="xsmall" color="accent-2">
                                    {`24h Jade Gain: ${formatCompact(currentEvaluation.totalJadePerHour * 24)}`}
                                    {hasRecommendation && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">{formatCompact(recommendedEvaluation.totalJadePerHour * 24)}</Text>
                                        </>
                                    )}
                                </Text>
                                {nextEmporium && (
                                    <Text size="xsmall" color="accent-2">
                                        {`Next Emporium (${nextEmporium.data.name}, ${formatCompact(nextEmporiumCost)} Jade): `}
                                        {remainingJade <= 0
                                            ? "Affordable now"
                                            : curEta !== null
                                                ? `${formatDurationHours(curEta)}${hasRecommendation && recEta !== null ? ` → ${formatDurationHours(recEta)}` : ""}`
                                                : "—"}
                                    </Text>
                                )}
                            </Box>
                        );
                    }
                    if (objective === "max-exp") {
                        const compute24hLevels = (evalToUse: typeof currentEvaluation) => {
                            let totalLevels = 0;
                            let fastestHours: number | null = null;
                            let fastestTwinName: string | null = null;
                            for (const row of evalToUse.perTwin) {
                                const player = players.find((p) => p.playerID === row.twinIndex);
                                const skill = player?.skills.get(SkillsIndex.Sneaking);
                                if (!skill || row.xpPerHour <= 0) continue;
                                totalLevels += Skilling.estimateSkillLevelUps(
                                    SkillsIndex.Sneaking,
                                    skill.level,
                                    skill.currentXP,
                                    row.xpPerHour * 24,
                                );
                                const xpToNext = Math.max(0, skill.xpReq - skill.currentXP);
                                const hrs = xpToNext / row.xpPerHour;
                                if (fastestHours === null || hrs < fastestHours) {
                                    fastestHours = hrs;
                                    fastestTwinName = player?.playerName ?? `Twin ${row.twinIndex + 1}`;
                                }
                            }
                            return { totalLevels, fastestHours, fastestTwinName };
                        };
                        const curLv = compute24hLevels(currentEvaluation);
                        const recLv = recommendedEvaluation ? compute24hLevels(recommendedEvaluation) : null;
                        return (
                            <Box pad={{ top: "xsmall" }} border={{ side: "top", color: "grey-1" }} direction="row" wrap style={{ columnGap: "24px", rowGap: "6px" }}>
                                <Text size="xsmall" color="accent-2">
                                    {`Est. Twin Level-Ups (24h): +${curLv.totalLevels}`}
                                    {hasRecommendation && recLv && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color={recLv.totalLevels >= curLv.totalLevels ? "status-ok" : "status-warning"}>
                                                {`+${recLv.totalLevels}`}
                                            </Text>
                                        </>
                                    )}
                                    {" across all Twins"}
                                </Text>
                                {(curLv.fastestHours !== null || recLv?.fastestHours !== null) && (
                                    <Text size="xsmall" color="accent-2">
                                        {`Fastest Next Level${(recLv?.fastestTwinName ?? curLv.fastestTwinName) ? ` (${recLv?.fastestTwinName ?? curLv.fastestTwinName})` : ""}: `}
                                        {curLv.fastestHours !== null ? formatDurationHours(curLv.fastestHours) : "—"}
                                        {hasRecommendation && recLv?.fastestHours !== null && recLv && (
                                            <>
                                                {" → "}
                                                <Text size="xsmall" weight="bold" color="status-ok">
                                                    {formatDurationHours(recLv.fastestHours!)}
                                                </Text>
                                            </>
                                        )}
                                    </Text>
                                )}
                                <Text size="xsmall" color="accent-2">
                                    {`24h EXP: ${formatCompact(currentEvaluation.totalXpPerHour * 24)}`}
                                    {hasRecommendation && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">{formatCompact(recommendedEvaluation.totalXpPerHour * 24)}</Text>
                                        </>
                                    )}
                                </Text>
                            </Box>
                        );
                    }
                    if (objective === "item-find") {
                        const rollsLeft = Math.max(
                            sneaking.dailyCharmRolls.pristineRemaining,
                            sneaking.dailyCharmRolls.symbolsUnlocked ? sneaking.dailyCharmRolls.symbolRemaining : 0,
                        );
                        const etaRolls = rollsLeft > 0 && activeEval.totalExpectedItemsPerHour > 0
                            ? rollsLeft / activeEval.totalExpectedItemsPerHour
                            : null;
                        return (
                            <Box pad={{ top: "xsmall" }} border={{ side: "top", color: "grey-1" }} direction="row" wrap style={{ columnGap: "24px", rowGap: "6px" }}>
                                <Text size="xsmall" color="accent-2">
                                    {`Expected Drops / 24h: ${formatCompact(currentEvaluation.totalExpectedItemsPerHour * 24)}`}
                                    {hasRecommendation && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">{formatCompact(recommendedEvaluation.totalExpectedItemsPerHour * 24)}</Text>
                                        </>
                                    )}
                                </Text>
                                {rollsLeft > 0 && (
                                    <Text size="xsmall" color="accent-2">
                                        {`Daily Charm Rolls Remaining: ${rollsLeft}${etaRolls !== null ? ` (~${formatDurationHours(etaRolls)} to use)` : ""}`}
                                    </Text>
                                )}
                            </Box>
                        );
                    }
                    return null;
                })()}
            </ShadowBox>

            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" wrap justify="between" align="center" style={{ columnGap: "12px", rowGap: "8px" }}>
                    <Text size="small" weight="bold">
                        {hasRecommendation ? `Ninja Twin Loadouts (${activeTwins.length})` : `Current Ninja Twins (${activeTwins.length})`}
                    </Text>
                    {hasRecommendation && (
                        <Box direction="row" gap="xxsmall">
                            <SmallButton
                                primary={effectiveViewMode === "changed"}
                                color={effectiveViewMode === "changed" ? "brand" : "grey-1"}
                                label={`Changes (${moves.length})`}
                                onClick={() => setViewMode("changed")}
                            />
                            <SmallButton
                                primary={effectiveViewMode === "all"}
                                color={effectiveViewMode === "all" ? "brand" : "grey-1"}
                                label="All Twins"
                                onClick={() => setViewMode("all")}
                            />
                        </Box>
                    )}
                </Box>

                <div
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                        gap: "10px",
                    }}
                >
                    {activeTwins.map((rec) => {
                        const twin = solverInput.twins.find((t) => t.index === rec.twinIndex)!;
                        const cur = solverInput.baselineLayout.assignments.find((a) => a.twinIndex === rec.twinIndex) ?? rec;
                        const move = moves.find((m) => m.twinIndex === rec.twinIndex);
                        const playerMeta = players.find((p) => p.playerID === twin.index);
                        const curEv = curTwinEvalMap.get(twin.index);
                        const recEv = recTwinEvalMap.get(twin.index) ?? curEv;

                        return (
                            <Box
                                key={twin.index}
                                background="dark-2"
                                pad="small"
                                gap="xsmall"
                                border={{ color: hasRecommendation && move ? "status-ok" : "grey-1", size: "1px" }}
                                style={{ minWidth: 0 }}
                            >
                                <Box direction="row" justify="between" align="center" gap="xsmall">
                                    <Box direction="row" align="center" gap="xsmall" style={{ minWidth: 0 }}>
                                        {playerMeta && <IconImage data={playerMeta.getClassImageData()} scale={0.55} />}
                                        <Text size="small" weight="bold" truncate>{twin.name}</Text>
                                    </Box>
                                    <Text size="xsmall" color="accent-2" style={{ whiteSpace: "nowrap" }}>
                                        {`Lv ${twin.sneakingLevel} · Detection ${formatDetectionPercent(recEv?.detectionChance ?? 0)}`}
                                    </Text>
                                </Box>

                                <Text size="xsmall" color="accent-2">
                                    {`Floor: ${cur.floor + 1}`}
                                    {hasRecommendation && cur.floor !== rec.floor && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">{`Floor ${rec.floor + 1}`}</Text>
                                        </>
                                    )}
                                    {recEv && recEv.floorMateMultiplier > 1 && (
                                        <Text size="xsmall" color="brand">{` (×${formatCompact(recEv.floorMateMultiplier)} team aura)`}</Text>
                                    )}
                                    {recEv && recEv.isSolo && (
                                        <Text size="xsmall" color="accent-2"> (Solo)</Text>
                                    )}
                                </Text>

                                <Text size="xsmall" color="accent-2">
                                    {`Weapon: ${formatPoolItemLabel(cur.weaponId ? itemById.get(cur.weaponId) : undefined)}`}
                                    {hasRecommendation && move?.weaponChanged && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">
                                                {formatPoolItemLabel(rec.weaponId ? itemById.get(rec.weaponId) : undefined)}
                                            </Text>
                                        </>
                                    )}
                                </Text>

                                <Text size="xsmall" color="accent-2">
                                    {`Slot 1${twin.charm1SymbolLevel > 0 ? ` (Symbol +${twin.charm1SymbolLevel})` : ""}: ${formatPoolItemLabel(cur.charm1Id ? itemById.get(cur.charm1Id) : undefined)}`}
                                    {hasRecommendation && move?.charmsChanged && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">
                                                {formatPoolItemLabel(rec.charm1Id ? itemById.get(rec.charm1Id) : undefined)}
                                            </Text>
                                        </>
                                    )}
                                </Text>

                                <Text size="xsmall" color="accent-2">
                                    {`Slot 2${twin.charm2SymbolLevel > 0 ? ` (Symbol +${twin.charm2SymbolLevel})` : ""}: ${formatPoolItemLabel(cur.charm2Id ? itemById.get(cur.charm2Id) : undefined)}`}
                                    {hasRecommendation && move?.charmsChanged && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">
                                                {formatPoolItemLabel(rec.charm2Id ? itemById.get(rec.charm2Id) : undefined)}
                                            </Text>
                                        </>
                                    )}
                                </Text>
                            </Box>
                        );
                    })}
                </div>
            </ShadowBox>
        </Box>
    );
}
