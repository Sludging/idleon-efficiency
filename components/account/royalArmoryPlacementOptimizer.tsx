"use client";

import { useCallback, useMemo, useState } from "react";
import { Box, Button, Select, Text } from "grommet";
import IconImage from "../base/IconImage";
import ShadowBox from "../base/ShadowBox";
import SmallButton from "../base/SmallButton";
import { ComponentAndLabel } from "../base/TextAndLabel";
import { MapInfo } from "../../data/domain/maps";
import { OutpostKind } from "../../data/domain/world-6/royalArmory/outposts";
import type { RoyalArmory } from "../../data/domain/world-6/royalArmory/royalArmory";
import {
    ROYAL_ARMORY_PLACEMENT_SOLVER_ID,
    diffRoyalArmoryPlacements,
    evaluateRoyalArmoryPlacement,
    isRoyalArmoryLayoutCompatibleWithInput,
    type RoyalArmoryOutpostAssignment,
    type RoyalArmoryPlacementLayout,
    type RoyalArmoryPlacementObjective,
    type RoyalArmoryPlacementSolverInput,
} from "../../data/domain/world-6/royalArmory/royalArmoryPlacementSolver";
import { buildRoyalArmoryPlacementSolverInput } from "../../data/domain/world-6/royalArmory/royalArmoryPlacementSolverInput";
import { nFormatter } from "../../data/utility";
import { useCombinatorialSolver } from "../../lib/hooks/useCombinatorialSolver";
import { usePinnedSolverPlan } from "../../lib/hooks/usePinnedSolverPlan";
import { useActiveAccountScope } from "../../lib/providers/userPreferencesStoreProvider";

interface ObjectiveOption {
    readonly value: RoyalArmoryPlacementObjective;
    readonly label: string;
}

const OBJECTIVE_OPTIONS: readonly ObjectiveOption[] = [
    { value: "max-production", label: "Max Resource Production / hr" },
    { value: "max-rank-exp", label: "Max Outpost Rank EXP / hr" },
    { value: "map-clearing", label: "Fastest Map Clearing (Militia)" },
    { value: "node-upgrades", label: "Fastest Node Grade-Ups" },
];

const OUTPOST_KIND_LABELS: Record<OutpostKind, string> = {
    [OutpostKind.ResourceDepot]: "Resource Depot",
    [OutpostKind.SupportCamp]: "Support Camp",
    [OutpostKind.SavageStronghold]: "Savage Stronghold",
};

const PINNED_PLAN_PREFIX = "ie:royal-armory-placement-plan:v1:";
const SOLVER_TIME_BUDGET_MS = 5_000;

function isValidRoyalArmoryLayout(value: unknown): value is RoyalArmoryPlacementLayout {
    if (!value || typeof value !== "object") return false;
    const partial = value as Partial<RoyalArmoryPlacementLayout>;
    return Array.isArray(partial.outposts) && Array.isArray(partial.movableUnits);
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
    if (!Number.isFinite(hours) || hours <= 0) return "—";
    if (hours < 1 / 60) return "< 1m";
    if (hours < 1) return `${Math.ceil(hours * 60)}m`;
    if (hours < 24) return `${hours.toFixed(1).replace(/\.0$/, "")}h`;
    if (hours < 24 * 365) return `${(hours / 24).toFixed(1).replace(/\.0$/, "")}d`;
    return "> 1y";
}

function formatStationarySummary(a: RoyalArmoryOutpostAssignment): string {
    const parts: string[] = [];
    if (a.assignedWorkers > 0) parts.push(`${a.assignedWorkers} Worker${a.assignedWorkers === 1 ? "" : "s"}`);
    if (a.assignedTraders > 0) parts.push(`${a.assignedTraders} Trader${a.assignedTraders === 1 ? "" : "s"}`);
    if (a.assignedGuards > 0) parts.push(`${a.assignedGuards} Guard${a.assignedGuards === 1 ? "" : "s"}`);
    if (a.assignedSurveyors > 0) parts.push(`${a.assignedSurveyors} Surveyor${a.assignedSurveyors === 1 ? "" : "s"}`);
    return parts.length > 0 ? parts.join(", ") : "None";
}

function formatLinkTarget(
    armory: RoyalArmory,
    link: RoyalArmoryOutpostAssignment["links"][number],
): string {
    if (!link) return "No link";
    if (link.kind === "resource") {
        const node = armory.resourceNodes.getNode(link.resourceId);
        return node ? `Node ${node.order + 1} (Grade ${node.grade})` : `Node #${link.resourceId}`;
    }
    return MapInfo[link.mapId]?.data.map.name ?? `Map #${link.mapId}`;
}

export function RoyalArmoryPlacementOptimizer({
    armory,
    lastUpdated,
}: {
    armory: RoyalArmory;
    lastUpdated: Date;
}) {
    const accountScope = useActiveAccountScope();
    const [objective, setObjective] = useState<RoyalArmoryPlacementObjective>("max-production");
    const [worldFilter, setWorldFilter] = useState<number | null>(null);
    const [viewMode, setViewMode] = useState<"changed" | "all">("changed");

    const availableWorlds = useMemo(() => {
        void lastUpdated;
        const set = new Set<number>();
        for (const map of armory.mapStates.values()) {
            if (map.isOutpost()) set.add(map.worldIndex);
        }
        return Array.from(set).sort((a, b) => a - b);
    }, [armory, lastUpdated]);

    const worldOptions = useMemo(() => {
        const opts: { value: number | null; label: string }[] = [{ value: null, label: "All Worlds" }];
        for (const w of availableWorlds) {
            opts.push({ value: w, label: `World ${w + 1}` });
        }
        return opts;
    }, [availableWorlds]);

    const resourceGradesUnlocked = armory.getUpgradeBonus(0) > 0;
    const availableObjectives = useMemo(
        () => OBJECTIVE_OPTIONS.filter((o) => o.value !== "node-upgrades" || resourceGradesUnlocked),
        [resourceGradesUnlocked],
    );
    const effectiveObjective: RoyalArmoryPlacementObjective =
        objective === "node-upgrades" && !resourceGradesUnlocked ? "max-production" : objective;

    const solverInput = useMemo<RoyalArmoryPlacementSolverInput | null>(() => {
        void lastUpdated;
        if (armory.builtOutpostCount === 0 && armory.units.roster.length === 0) {
            return null;
        }
        return buildRoyalArmoryPlacementSolverInput(armory, effectiveObjective, worldFilter);
    }, [armory, effectiveObjective, worldFilter, lastUpdated]);

    const solverRunOptions = useMemo(() => ({ timeBudgetMs: SOLVER_TIME_BUDGET_MS }), []);
    const planScopeKey = useMemo(
        () => JSON.stringify([accountScope ?? "default", effectiveObjective, worldFilter]),
        [accountScope, effectiveObjective, worldFilter],
    );

    const {
        status,
        progress,
        result,
        error,
        executionMode,
        run,
        cancel,
    } = useCombinatorialSolver<RoyalArmoryPlacementSolverInput, RoyalArmoryPlacementLayout>(
        ROYAL_ARMORY_PLACEMENT_SOLVER_ID,
        solverInput,
        {
            accountScope,
            runOptions: solverRunOptions,
        },
    );

    const countMoves = useCallback(
        (solution: RoyalArmoryPlacementLayout) =>
            (solverInput ? diffRoyalArmoryPlacements(solverInput, solverInput.baselineLayout, solution).totalMoves : 0),
        [solverInput],
    );

    const isCompatible = useCallback(
        (solution: RoyalArmoryPlacementLayout) =>
            (solverInput ? isRoyalArmoryLayoutCompatibleWithInput(solverInput, solution) : false),
        [solverInput],
    );

    const { activePlan, clearPlan } = usePinnedSolverPlan<RoyalArmoryPlacementLayout>({
        storagePrefix: PINNED_PLAN_PREFIX,
        scopeKey: planScopeKey,
        status,
        result,
        executionMode,
        hasInput: solverInput !== null,
        countMoves,
        isCompatible,
        isValidSolution: isValidRoyalArmoryLayout,
    });

    const currentEvaluation = useMemo(
        () => (solverInput ? evaluateRoyalArmoryPlacement(solverInput, solverInput.baselineLayout) : null),
        [solverInput],
    );

    const recommendedLayout = activePlan ? activePlan.solution : null;
    const recommendedEvaluation = useMemo(
        () => (solverInput && recommendedLayout ? evaluateRoyalArmoryPlacement(solverInput, recommendedLayout) : null),
        [solverInput, recommendedLayout],
    );

    const moves = useMemo(
        () => (solverInput && recommendedLayout
            ? diffRoyalArmoryPlacements(solverInput, solverInput.baselineLayout, recommendedLayout)
            : { outpostMoves: [], movableMoves: [], totalMoves: 0 }),
        [solverInput, recommendedLayout],
    );

    if (!solverInput || !currentEvaluation) {
        return (
            <ShadowBox background="dark-1" pad="medium" gap="small" data-royal-placement-empty>
                <Text size="small" weight="bold">Outpost & Unit Placement Optimizer unavailable</Text>
                <Text size="small" color="accent-2">
                    Build at least one Outpost or recruit a movable unit in Royal Armory to optimize placements.
                </Text>
            </ShadowBox>
        );
    }

    const hasRecommendation = recommendedLayout !== null && recommendedEvaluation !== null && activePlan !== null;
    const appliedMoveCount = activePlan && activePlan.initialMoveCount > moves.totalMoves
        ? activePlan.initialMoveCount - moves.totalMoves
        : 0;
    const planCompletedByUser = hasRecommendation && moves.totalMoves === 0 && activePlan.initialMoveCount > 0;
    const isAlreadyOptimal = hasRecommendation && activePlan.converged && moves.totalMoves === 0 && !planCompletedByUser;

    const selectedObjective = availableObjectives.find((opt) => opt.value === effectiveObjective) ?? availableObjectives[0];
    const selectedWorld = worldOptions.find((opt) => opt.value === worldFilter) ?? worldOptions[0];

    const displayedOutposts = hasRecommendation && viewMode === "changed"
        ? moves.outpostMoves.map((m) => ({
            mapId: m.mapId,
            mapName: m.mapName,
            world: m.world,
            current: m.current,
            recommended: m.recommended,
            changed: true,
        }))
        : (recommendedLayout ?? solverInput.baselineLayout).outposts
            .filter((o) => {
                const meta = solverInput.outposts.find((m) => m.mapId === o.mapId);
                return meta && (worldFilter === null || meta.world === worldFilter);
            })
            .map((rec) => {
                const meta = solverInput.outposts.find((m) => m.mapId === rec.mapId)!;
                const cur = solverInput.baselineLayout.outposts.find((c) => c.mapId === rec.mapId) ?? rec;
                const changed = moves.outpostMoves.some((m) => m.mapId === rec.mapId);
                return { mapId: rec.mapId, mapName: meta.mapName, world: meta.world, current: cur, recommended: rec, changed };
            });

    return (
        <Box gap="medium" data-royal-armory-placement-optimizer>
            <ShadowBox background="dark-1" pad="medium" gap="medium">
                <Box direction="row" wrap justify="between" align="end" style={{ columnGap: "16px", rowGap: "12px" }}>
                    <Box direction="row" wrap align="end" style={{ columnGap: "12px", rowGap: "8px" }}>
                        <Box width="340px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="royal-placement-objective">
                                        <Text size="xsmall" color="accent-2">Goal</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="royal-placement-objective"
                                        aria-label="Outpost optimization goal"
                                        size="medium"
                                        options={[...availableObjectives]}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={selectedObjective}
                                        onChange={({ option }) => setObjective((option as ObjectiveOption).value)}
                                    />
                                }
                            />
                        </Box>
                        <Box width="160px">
                            <ComponentAndLabel
                                label={
                                    <label htmlFor="royal-placement-world">
                                        <Text size="xsmall" color="accent-2">World</Text>
                                    </label>
                                }
                                component={
                                    <Select
                                        id="royal-placement-world"
                                        aria-label="Filter by World"
                                        size="medium"
                                        options={worldOptions}
                                        labelKey="label"
                                        valueKey={{ key: "value", reduce: false }}
                                        value={selectedWorld}
                                        onChange={({ option }) => setWorldFilter((option as { value: number | null }).value)}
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
                        {`${solverInput.outposts.length} Outposts · ${solverInput.movableUnits.length} Movable Units · Support cap ${solverInput.maxSupportCampsPerWorld}/world · Savage cap ${solverInput.maxSavageStrongholdsPerWorld}/world`}
                    </Text>
                </Box>

                {(status === "running" || status === "cancelled" || status === "error" || hasRecommendation) && (
                    <Box direction="row" wrap align="center" style={{ columnGap: "12px", rowGap: "4px" }}>
                        {status === "running" && (
                            <Text size="small" color="accent-2">
                                {progress ? "Checking outpost & unit layouts…" : "Optimizing outposts…"}
                            </Text>
                        )}
                        {status === "cancelled" && <Text size="small" color="accent-2">Stopped.</Text>}
                        {status === "error" && (
                            <Text size="small" color="status-critical">{error ?? "Could not solve outpost layout."}</Text>
                        )}
                        {hasRecommendation && status !== "running" && (
                            <>
                                {planCompletedByUser ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        All placement changes applied — your Outposts match this plan.
                                    </Text>
                                ) : isAlreadyOptimal ? (
                                    <Text size="small" color="status-ok" data-optimizer-optimal>
                                        Your Outposts and units are already set up as well as possible for this goal.
                                    </Text>
                                ) : moves.totalMoves === 0 ? (
                                    <Text size="small" color="status-warning" data-optimizer-summary>
                                        No better layout was found in time.
                                    </Text>
                                ) : (
                                    <Text size="small" color="status-ok" data-optimizer-summary>
                                        {`${moves.totalMoves} ${moves.totalMoves === 1 ? "change" : "changes"} recommended (${moves.outpostMoves.length} Outpost${moves.outpostMoves.length === 1 ? "" : "s"}, ${moves.movableMoves.length} Movable Unit${moves.movableMoves.length === 1 ? "" : "s"}).`}
                                    </Text>
                                )}
                                {appliedMoveCount > 0 && moves.totalMoves > 0 && (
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
                    <Box gap="xxsmall" style={{ minWidth: "200px" }}>
                        <Text size="xsmall" color="accent-2">Resource Production / hr</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.totalProductionPerHour)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalProductionPerHour)}</Text>
                                </>
                            )}
                        </Box>
                        {hasRecommendation && (
                            <Text size="xsmall" color={recommendedEvaluation.totalProductionPerHour >= currentEvaluation.totalProductionPerHour ? "status-ok" : "status-warning"}>
                                {formatPercentDelta(currentEvaluation.totalProductionPerHour, recommendedEvaluation.totalProductionPerHour) ?? "Updated"}
                            </Text>
                        )}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "200px" }}>
                        <Text size="xsmall" color="accent-2">Outpost Rank EXP / hr</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">{formatCompact(currentEvaluation.totalRankExpPerHour)}</Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.totalRankExpPerHour)}</Text>
                                </>
                            )}
                        </Box>
                        {hasRecommendation && (
                            <Text size="xsmall" color={recommendedEvaluation.totalRankExpPerHour >= currentEvaluation.totalRankExpPerHour ? "status-ok" : "status-warning"}>
                                {formatPercentDelta(currentEvaluation.totalRankExpPerHour, recommendedEvaluation.totalRankExpPerHour) ?? "Updated"}
                            </Text>
                        )}
                    </Box>

                    <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                        <Text size="xsmall" color="accent-2">Militia Map Clearing</Text>
                        <Box direction="row" align="baseline" gap="xsmall">
                            <Text size="large">
                                {currentEvaluation.fastestUnbuiltClearHours !== null
                                    ? formatDurationHours(currentEvaluation.fastestUnbuiltClearHours)
                                    : "—"}
                            </Text>
                            {hasRecommendation && (
                                <>
                                    <Text size="small" color="accent-2">→</Text>
                                    <Text size="large" weight="bold">
                                        {recommendedEvaluation.fastestUnbuiltClearHours !== null
                                            ? formatDurationHours(recommendedEvaluation.fastestUnbuiltClearHours)
                                            : "—"}
                                    </Text>
                                </>
                            )}
                        </Box>
                        <Text size="xsmall" color="accent-2">Fastest next unbuilt map</Text>
                    </Box>

                    {effectiveObjective === "node-upgrades" && (
                        <Box gap="xxsmall" style={{ minWidth: "180px" }}>
                            <Text size="xsmall" color="accent-2">Node Grade-Ups (24h)</Text>
                            <Box direction="row" align="baseline" gap="xsmall">
                                <Text size="large">{formatCompact(currentEvaluation.savageNodeGradesPer24h)}</Text>
                                {hasRecommendation && (
                                    <>
                                        <Text size="small" color="accent-2">→</Text>
                                        <Text size="large" weight="bold">{formatCompact(recommendedEvaluation.savageNodeGradesPer24h)}</Text>
                                    </>
                                )}
                            </Box>
                        </Box>
                    )}
                </Box>

                {effectiveObjective === "max-production" && (() => {
                    const activeProd = (recommendedEvaluation ?? currentEvaluation).productionByResource;
                    const allTypes = Array.from(new Set([
                        ...Object.keys(currentEvaluation.productionByResource),
                        ...Object.keys(activeProd),
                    ])).map(Number).filter((t) => (currentEvaluation.productionByResource[t] ?? 0) > 0 || (activeProd[t] ?? 0) > 0);
                    allTypes.sort((a, b) => (activeProd[b] ?? 0) - (activeProd[a] ?? 0));
                    const topTypes = allTypes.slice(0, 6);
                    if (topTypes.length === 0) return null;
                    return (
                        <Box pad={{ top: "xsmall" }} border={{ side: "top", color: "grey-1" }} gap="xxsmall">
                            <Text size="xsmall" color="accent-2">Top Resource Rates / hr</Text>
                            <Box direction="row" wrap style={{ columnGap: "16px", rowGap: "6px" }}>
                                {topTypes.map((resType) => {
                                    const res = armory.resources.get(resType);
                                    const cur = currentEvaluation.productionByResource[resType] ?? 0;
                                    const rec = activeProd[resType] ?? 0;
                                    return (
                                        <Box key={resType} direction="row" align="center" gap="xsmall">
                                            {res && <IconImage data={res.getImageData()} scale={18 / 28} />}
                                            <Text size="xsmall" color="accent-2">
                                                {formatCompact(cur)}
                                                {hasRecommendation && Math.abs(rec - cur) > Math.max(1, cur) * 1e-4 && (
                                                    <>
                                                        {" → "}
                                                        <Text size="xsmall" weight="bold" color={rec >= cur ? "status-ok" : "status-warning"}>
                                                            {formatCompact(rec)}
                                                        </Text>
                                                    </>
                                                )}
                                                {"/h"}
                                            </Text>
                                        </Box>
                                    );
                                })}
                            </Box>
                        </Box>
                    );
                })()}

                {effectiveObjective === "map-clearing" && (() => {
                    const activeLayout = recommendedLayout ?? solverInput.baselineLayout;
                    const militiaByMap = new Map<number, number>();
                    for (const u of activeLayout.movableUnits) {
                        if (u.role === 4) {
                            militiaByMap.set(u.mapId, (militiaByMap.get(u.mapId) ?? 0) + 1);
                        }
                    }
                    const targets = solverInput.unbuiltMaps
                        .filter((m) => m.remainingKills > 0 && (worldFilter === null || m.world === worldFilter))
                        .sort((a, b) => a.remainingKills - b.remainingKills)
                        .slice(0, 4);
                    if (targets.length === 0) return null;
                    return (
                        <Box pad={{ top: "xsmall" }} border={{ side: "top", color: "grey-1" }} gap="xxsmall">
                            <Text size="xsmall" color="accent-2">
                                Next Unbuilt Outpost Targets (existing Outpost units & links stay untouched)
                            </Text>
                            <Box direction="row" wrap style={{ columnGap: "16px", rowGap: "6px" }}>
                                {targets.map((m) => {
                                    const assigned = militiaByMap.get(m.mapId) ?? 0;
                                    const hours = assigned > 0 && solverInput.militiaClearRatePerHour > 0
                                        ? m.remainingKills / (assigned * solverInput.militiaClearRatePerHour)
                                        : null;
                                    return (
                                        <Text key={m.mapId} size="xsmall" color="accent-2">
                                            <Text size="xsmall" weight="bold">{m.mapName}</Text>
                                            {` (W${m.world + 1}) · ${formatCompact(m.remainingKills)} kills left`}
                                            {hours !== null ? ` · ${assigned} Militia (${formatDurationHours(hours)})` : ""}
                                        </Text>
                                    );
                                })}
                            </Box>
                        </Box>
                    );
                })()}

                {effectiveObjective === "node-upgrades" && (
                    <Text size="xsmall" color="accent-2">
                        Resource Depots grade up nodes when emptied too — Savage Strongholds are only recommended where extra depletion speed empties a node within 24 hours.
                    </Text>
                )}
            </ShadowBox>

            {hasRecommendation && moves.movableMoves.length > 0 && (
                <ShadowBox background="dark-1" pad="medium" gap="small">
                    <Text size="small" weight="bold">
                        {`Movable Unit Reassignments (${moves.movableMoves.length})`}
                    </Text>
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
                            gap: "10px",
                        }}
                    >
                        {moves.movableMoves.map((move) => {
                            const roleDef = armory.units.getRole(move.role);
                            const fromName = MapInfo[move.currentMapId]?.data.map.name ?? `Map ${move.currentMapId}`;
                            const toName = MapInfo[move.recommendedMapId]?.data.map.name ?? `Map ${move.recommendedMapId}`;
                            return (
                                <Box
                                    key={move.unitKey}
                                    background="dark-2"
                                    pad="small"
                                    gap="xxsmall"
                                    border={{ color: "status-ok", size: "1px" }}
                                    style={{ minWidth: 0 }}
                                >
                                    <Box direction="row" align="center" justify="between" gap="xsmall">
                                        <Box direction="row" align="center" gap="xsmall">
                                            <IconImage data={roleDef.getImageData()} scale={1.3} />
                                            <Text size="small" weight="bold">{roleDef.name}</Text>
                                        </Box>
                                        <Text size="xsmall" color="accent-2">{`World ${move.world + 1}`}</Text>
                                    </Box>
                                    <Text size="xsmall" color="accent-2">
                                        {`${fromName} → `}
                                        <Text size="xsmall" weight="bold" color="status-ok">{toName}</Text>
                                    </Text>
                                </Box>
                            );
                        })}
                    </div>
                </ShadowBox>
            )}

            <ShadowBox background="dark-1" pad="medium" gap="small">
                <Box direction="row" wrap justify="between" align="center" style={{ columnGap: "12px", rowGap: "8px" }}>
                    <Text size="small" weight="bold">
                        {hasRecommendation ? `Outpost Assignments (${displayedOutposts.length})` : `Current Outposts (${displayedOutposts.length})`}
                    </Text>
                    {hasRecommendation && (
                        <Box direction="row" gap="xxsmall">
                            <SmallButton
                                primary={viewMode === "changed"}
                                color={viewMode === "changed" ? "brand" : "grey-1"}
                                label={`Changes (${moves.outpostMoves.length})`}
                                onClick={() => setViewMode("changed")}
                            />
                            <SmallButton
                                primary={viewMode === "all"}
                                color={viewMode === "all" ? "brand" : "grey-1"}
                                label="All Outposts"
                                onClick={() => setViewMode("all")}
                            />
                        </Box>
                    )}
                </Box>

                {displayedOutposts.length === 0 ? (
                    <Text size="small" color="accent-2">
                        No Outpost layout changes needed for this filter.
                    </Text>
                ) : (
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
                            gap: "10px",
                        }}
                    >
                        {displayedOutposts.map((entry) => (
                            <Box
                                key={entry.mapId}
                                background="dark-2"
                                pad="small"
                                gap="xxsmall"
                                border={{ color: hasRecommendation && entry.changed ? "status-ok" : "grey-1", size: "1px" }}
                                style={{ minWidth: 0 }}
                            >
                                <Box direction="row" justify="between" align="center" gap="xsmall">
                                    <Text size="small" weight="bold" truncate>{entry.mapName}</Text>
                                    <Text size="xsmall" color="accent-2" style={{ whiteSpace: "nowrap" }}>
                                        {`W${entry.world + 1} · ${OUTPOST_KIND_LABELS[entry.recommended.kind]}`}
                                    </Text>
                                </Box>

                                {hasRecommendation && entry.current.kind !== entry.recommended.kind && (
                                    <Text size="xsmall" color="status-ok">
                                        {`Type: ${OUTPOST_KIND_LABELS[entry.current.kind]} → ${OUTPOST_KIND_LABELS[entry.recommended.kind]}`}
                                    </Text>
                                )}

                                <Text size="xsmall" color="accent-2">
                                    {`Units: ${formatStationarySummary(entry.current)}`}
                                    {hasRecommendation && formatStationarySummary(entry.current) !== formatStationarySummary(entry.recommended) && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">
                                                {formatStationarySummary(entry.recommended)}
                                            </Text>
                                        </>
                                    )}
                                </Text>

                                <Text size="xsmall" color="accent-2">
                                    {`Link 1: ${formatLinkTarget(armory, entry.current.links[0] ?? null)}`}
                                    {hasRecommendation
                                        && formatLinkTarget(armory, entry.current.links[0] ?? null)
                                            !== formatLinkTarget(armory, entry.recommended.links[0] ?? null) && (
                                        <>
                                            {" → "}
                                            <Text size="xsmall" weight="bold" color="status-ok">
                                                {formatLinkTarget(armory, entry.recommended.links[0] ?? null)}
                                            </Text>
                                        </>
                                    )}
                                </Text>
                                {(entry.current.links[1] !== null || entry.recommended.links[1] !== null) && (
                                    <Text size="xsmall" color="accent-2">
                                        {`Link 2: ${formatLinkTarget(armory, entry.current.links[1] ?? null)}`}
                                        {hasRecommendation
                                            && formatLinkTarget(armory, entry.current.links[1] ?? null)
                                                !== formatLinkTarget(armory, entry.recommended.links[1] ?? null) && (
                                            <>
                                                {" → "}
                                                <Text size="xsmall" weight="bold" color="status-ok">
                                                    {formatLinkTarget(armory, entry.recommended.links[1] ?? null)}
                                                </Text>
                                            </>
                                        )}
                                    </Text>
                                )}
                            </Box>
                        ))}
                    </div>
                )}
            </ShadowBox>
        </Box>
    );
}
