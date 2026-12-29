"use client";

import { useContext, useMemo, useState } from "react";
import { Box, CheckBox, ResponsiveContext, Select, Text, TextInput } from "grommet";
import { useShallow } from "zustand/react/shallow";
import { Farming } from "../../../data/domain/world-6/farming";
import {
    LAND_RANK_PRESETS,
    computeLandRankDistribution,
    getRecommendedLandRankPreset,
    type LandRankCategoryId,
    type LandRankCategoryRatios,
    type LandRankPresetId,
} from "../../../data/domain/world-6/farmingEfficiency";
import { commaNotation } from "../../../data/utility";
import { useAppDataStore } from "../../../lib/providers/appDataStoreProvider";
import BreakdownDisplay from "../../base/BreakdownDisplay";
import ShadowBox from "../../base/ShadowBox";
import SmallButton from "../../base/SmallButton";
import TextAndLabel, { ComponentAndLabel } from "../../base/TextAndLabel";
import { formatCompactMultiplier } from "../../account/shared/EfficiencyAnalysis";

type LandRankViewMode = "current" | "optimize";

interface PresetSelectOption {
    readonly value: LandRankPresetId;
    readonly label: string;
}

const PRESET_OPTIONS: readonly PresetSelectOption[] = [
    ...LAND_RANK_PRESETS.map(p => ({ value: p.id as LandRankPresetId, label: p.label })),
    { value: "custom", label: "Custom" },
];

export interface LandRankDisplayProps {
    readonly starSignEvoEquipped?: boolean;
    readonly starSignOGEquipped?: boolean;
    readonly silkRodeChip?: boolean;
}

function parsePercentInput(raw: string): number {
    const trimmed = raw.trim();
    if (trimmed === "") {
        return 0;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
        return 0;
    }
    return Math.min(100, Math.round(parsed));
}

export const LandRankDisplay = ({
    starSignEvoEquipped,
    starSignOGEquipped,
    silkRodeChip,
}: LandRankDisplayProps = {}) => {
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated }),
    ));
    const farming = theData.get("farming") as Farming | undefined;
    const size = useContext(ResponsiveContext);

    const [viewMode, setViewMode] = useState<LandRankViewMode>("current");
    const [selectedPreset, setSelectedPreset] = useState<LandRankPresetId | null>(null);
    const [customRatios, setCustomRatios] = useState<LandRankCategoryRatios | null>(null);
    const [unspentOnly, setUnspentOnly] = useState<boolean>(false);
    const [keepSeedBonuses, setKeepSeedBonuses] = useState<boolean>(true);

    const defaultPreset = useMemo<Exclude<LandRankPresetId, "custom">>(() => {
        void lastUpdated;
        if (!farming || viewMode !== "optimize") {
            return "evo-required";
        }
        return getRecommendedLandRankPreset(farming, {
            starSignEvoEquipped,
            starSignOGEquipped,
            silkRodeChip,
        });
    }, [farming, lastUpdated, viewMode, starSignEvoEquipped, starSignOGEquipped, silkRodeChip]);

    const activePreset: LandRankPresetId = selectedPreset ?? defaultPreset;

    const activeRatios: LandRankCategoryRatios = useMemo(() => {
        if (activePreset === "custom" && customRatios) {
            return customRatios;
        }
        const presetDef = LAND_RANK_PRESETS.find(p => p.id === activePreset) ?? LAND_RANK_PRESETS[1];
        return presetDef.ratios;
    }, [activePreset, customRatios]);

    const distribution = useMemo(() => {
        void lastUpdated;
        if (!farming || viewMode !== "optimize") {
            return null;
        }
        return computeLandRankDistribution(farming, {
            ratios: activeRatios,
            mode: unspentOnly ? "unspent-only" : "from-reset",
            keepSeedBonuses,
            starSignEvoEquipped,
            starSignOGEquipped,
            silkRodeChip,
        });
    }, [
        farming,
        lastUpdated,
        viewMode,
        activeRatios,
        unspentOnly,
        keepSeedBonuses,
        starSignEvoEquipped,
        starSignOGEquipped,
        silkRodeChip,
    ]);

    if (!farming) {
        return null;
    }

    const landRankExpBreakdown = farming.getLandRankExpBreakdown();
    const activePresetOption = PRESET_OPTIONS.find(opt => opt.value === activePreset) ?? PRESET_OPTIONS[1];
    const activePresetDef = LAND_RANK_PRESETS.find(p => p.id === activePreset);

    const handleRatioChange = (categoryId: LandRankCategoryId, nextValue: number | "max") => {
        const nextRatios: LandRankCategoryRatios = {
            ...activeRatios,
            [categoryId]: nextValue,
        };
        setCustomRatios(nextRatios);
        setSelectedPreset("custom");
    };

    const nonMaxRatioSum = (activeRatios.production === "max" ? 0 : activeRatios.production)
        + activeRatios.soilExp
        + activeRatios.overgrowth
        + activeRatios.farmingExp
        + activeRatios.evolution;

    const rowById = new Map(
        (distribution?.upgrades ?? []).map(row => [row.upgradeId, row]),
    );

    return (
        <Box gap="medium" width="100%" data-landrank-section>
            <ShadowBox pad="small" gap="small">
                <Box direction="row" justify="between" align="center" wrap style={{ columnGap: "16px", rowGap: "8px" }}>
                    <Box direction="row" wrap style={{ columnGap: "24px", rowGap: "8px" }}>
                        <TextAndLabel label="Total Land Ranks :" text={commaNotation(farming.landRankPointsTotal)} />
                        <TextAndLabel
                            label="Points Left to Spend :"
                            text={commaNotation(Math.max(0, farming.landRankPointsTotal - farming.landRankPointsSpent))}
                        />
                        <ComponentAndLabel
                            label="Global Rank EXP Multiplier :"
                            component={
                                <BreakdownDisplay
                                    breakdown={landRankExpBreakdown}
                                    trigger={
                                        <Text size="small" style={{ textDecoration: "underline dotted", textUnderlineOffset: "4px" }}>
                                            {`${landRankExpBreakdown.value.toFixed(2)}x`}
                                        </Text>
                                    }
                                />
                            }
                        />
                    </Box>

                    <Box direction="row" gap="xxsmall" align="center">
                        {(
                            [
                                { value: "current" as const, label: "Current" },
                                { value: "optimize" as const, label: "Optimize" },
                            ]
                        ).map(option => {
                            const active = viewMode === option.value;
                            return (
                                <SmallButton
                                    key={option.value}
                                    primary={active}
                                    color={active ? "brand" : "grey-1"}
                                    label={option.label}
                                    onClick={() => setViewMode(option.value)}
                                    data-landrank-view={option.value}
                                />
                            );
                        })}
                    </Box>
                </Box>

                {viewMode === "optimize" && distribution && (
                    <Box
                        gap="small"
                        pad="small"
                        background="dark-1"
                        border={{ color: "grey-1", size: "1px" }}
                        data-landrank-optimizer
                    >
                        <Box direction="row" wrap justify="between" align="end" style={{ columnGap: "24px", rowGap: "10px" }}>
                            <Box direction="row" wrap align="end" style={{ columnGap: "20px", rowGap: "10px" }}>
                                <Box width="220px">
                                    <ComponentAndLabel
                                        label={
                                            <label htmlFor="landrank-preset-select">
                                                <Text size="xsmall" color="accent-2">Preset</Text>
                                            </label>
                                        }
                                        component={
                                            <Select
                                                id="landrank-preset-select"
                                                aria-label="Land Rank preset"
                                                size="small"
                                                options={[...PRESET_OPTIONS]}
                                                labelKey="label"
                                                valueKey={{ key: "value", reduce: false }}
                                                value={activePresetOption}
                                                onChange={({ option }) => {
                                                    const nextId = (option as PresetSelectOption).value;
                                                    setSelectedPreset(nextId);
                                                    if (nextId !== "custom") {
                                                        const def = LAND_RANK_PRESETS.find(p => p.id === nextId);
                                                        if (def) {
                                                            setCustomRatios(def.ratios);
                                                        }
                                                    } else if (!customRatios) {
                                                        setCustomRatios(activeRatios);
                                                    }
                                                }}
                                            />
                                        }
                                    />
                                </Box>

                                <Box pad={{ bottom: "xsmall" }}>
                                    <CheckBox
                                        checked={unspentOnly}
                                        label={<Text size="xsmall">Spend unspent points only</Text>}
                                        onChange={(event) => setUnspentOnly(event.target.checked)}
                                        data-landrank-unspent-only
                                    />
                                </Box>

                                {!unspentOnly && (
                                    <Box pad={{ bottom: "xsmall" }}>
                                        <CheckBox
                                            checked={keepSeedBonuses}
                                            label={<Text size="xsmall">Keep Seed bonuses</Text>}
                                            onChange={(event) => setKeepSeedBonuses(event.target.checked)}
                                            data-landrank-keep-seeds
                                        />
                                    </Box>
                                )}
                            </Box>

                            <Text size="xsmall" color="accent-2">
                                {`Allocating ${commaNotation(distribution.pointsAllocated)} of ${commaNotation(distribution.pointsTotal)} points`}
                            </Text>
                        </Box>

                        {activePresetDef && (
                            <Text size="xsmall" color="accent-2">{activePresetDef.description}</Text>
                        )}

                        <div
                            data-landrank-categories
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                                gap: "8px",
                                width: "100%",
                            }}
                        >
                            {distribution.categories.map((cat) => {
                                const isProd = cat.id === "production";
                                const isLocked = cat.unlockedCount === 0;
                                const isProdMax = isProd && activeRatios.production === "max";
                                const numericRatio = isProd
                                    ? (activeRatios.production === "max" ? 0 : activeRatios.production)
                                    : activeRatios[cat.id];
                                const valueImproved = cat.targetValue > cat.currentValue + 1e-6;
                                const valueLowered = cat.targetValue < cat.currentValue - 1e-6;

                                return (
                                    <Box
                                        key={cat.id}
                                        background="dark-2"
                                        pad="small"
                                        gap="xsmall"
                                        border={{ color: "grey-1", size: "1px" }}
                                        style={{ boxSizing: "border-box", minWidth: 0, opacity: isLocked ? 0.55 : 1 }}
                                        data-landrank-category={cat.id}
                                    >
                                        <Box direction="row" justify="between" align="center" gap="xsmall">
                                            <Text size="xsmall" weight="bold">{cat.label}</Text>
                                            {isLocked ? (
                                                <Text size="xsmall" color="accent-2">(Locked)</Text>
                                            ) : isProd ? (
                                                <Box direction="row" align="center" gap="xsmall">
                                                    <CheckBox
                                                        checked={isProdMax}
                                                        label={<Text size="xsmall">Cap</Text>}
                                                        onChange={(event) =>
                                                            handleRatioChange("production", event.target.checked ? "max" : 10)
                                                        }
                                                    />
                                                    {!isProdMax && (
                                                        <Box direction="row" align="center" gap="xxsmall">
                                                            <Box width="52px">
                                                                <TextInput
                                                                    size="xsmall"
                                                                    aria-label="Production weight percent"
                                                                    value={String(numericRatio)}
                                                                    onChange={(event) =>
                                                                        handleRatioChange("production", parsePercentInput(event.target.value))
                                                                    }
                                                                />
                                                            </Box>
                                                            <Text size="xsmall" color="accent-2">%</Text>
                                                        </Box>
                                                    )}
                                                </Box>
                                            ) : (
                                                <Box direction="row" align="center" gap="xxsmall">
                                                    <Box width="54px">
                                                        <TextInput
                                                            size="xsmall"
                                                            aria-label={`${cat.label} weight percent`}
                                                            value={String(numericRatio)}
                                                            onChange={(event) =>
                                                                handleRatioChange(cat.id, parsePercentInput(event.target.value))
                                                            }
                                                        />
                                                    </Box>
                                                    <Text size="xsmall" color="accent-2">%</Text>
                                                </Box>
                                            )}
                                        </Box>

                                        <Box direction="row" align="baseline" wrap style={{ columnGap: "6px", rowGap: "2px" }}>
                                            <Text size="xsmall" color="accent-2">
                                                {`${commaNotation(cat.currentPoints)} →`}
                                            </Text>
                                            <Text size="small" weight="bold">
                                                {`${commaNotation(cat.targetPoints)} pts`}
                                            </Text>
                                            {cat.pointsDelta !== 0 && (
                                                <Text
                                                    size="xsmall"
                                                    color={cat.pointsDelta > 0 ? "status-ok" : "status-warning"}
                                                >
                                                    {`(${cat.pointsDelta > 0 ? "+" : "-"}${commaNotation(Math.abs(cat.pointsDelta))})`}
                                                </Text>
                                            )}
                                        </Box>

                                        <Box direction="row" align="baseline" wrap style={{ columnGap: "6px", rowGap: "2px" }}>
                                            <Text size="xsmall" color="accent-2">
                                                {`${formatCompactMultiplier(cat.currentValue)} →`}
                                            </Text>
                                            <Text
                                                size="xsmall"
                                                weight="bold"
                                                color={valueImproved ? "status-ok" : valueLowered ? "status-warning" : undefined}
                                            >
                                                {formatCompactMultiplier(cat.targetValue)}
                                            </Text>
                                            {cat.capped && (
                                                <Text size="xsmall" color="status-ok">(Capped)</Text>
                                            )}
                                        </Box>
                                    </Box>
                                );
                            })}
                        </div>

                        {nonMaxRatioSum > 0 && nonMaxRatioSum !== 100 && (
                            <Text size="xsmall" color="accent-2">
                                {`Weights total ${nonMaxRatioSum}% — points are split proportionally across non-zero goals.`}
                            </Text>
                        )}

                        {distribution.productionCapped && distribution.productionCapSavedPoints > 0 && (
                            <Text size="xsmall" color="status-ok" data-landrank-cap-note>
                                {distribution.productionPointsTarget === 0
                                    ? `Crop Value already hits its ${formatCompactMultiplier(distribution.cropValueCap)} cap with 0 Production points — resetting frees up ${commaNotation(distribution.productionCapSavedPoints)} points for other upgrades.`
                                    : `Crop Value hits its ${formatCompactMultiplier(distribution.cropValueCap)} cap with ${commaNotation(distribution.productionPointsTarget)} points — resetting frees up ${commaNotation(distribution.productionCapSavedPoints)} points for other upgrades.`}
                            </Text>
                        )}

                        {unspentOnly && distribution.pointsUnspentCurrent === 0 ? (
                            <Text size="xsmall" color="accent-2">
                                You have 0 unspent points. Uncheck &ldquo;Spend unspent points only&rdquo; to see a full reset layout.
                            </Text>
                        ) : unspentOnly && distribution.changedUpgradeCount === 0 ? (
                            <Text size="xsmall" color="accent-2">
                                {`No selected upgrades can use your ${commaNotation(distribution.pointsUnspentCurrent)} unspent points — adjust the weights above or uncheck "Spend unspent points only".`}
                            </Text>
                        ) : distribution.changedUpgradeCount === 0 ? (
                            <Text size="xsmall" color="status-ok">
                                Your current Land Ranks already match this split.
                            </Text>
                        ) : (
                            <Text size="xsmall" color="accent-2">
                                {unspentOnly
                                    ? `Spend your ${commaNotation(distribution.pointsUnspentCurrent)} unspent points on the highlighted upgrades below.`
                                    : `Reset your Land Ranks in-game, then set your upgrades to the target levels below (${distribution.changedUpgradeCount} changed).`}
                            </Text>
                        )}
                    </Box>
                )}

                <div
                    data-landrank-grid
                    style={{
                        display: "grid",
                        gridTemplateColumns: size === "small" ? "repeat(2, minmax(0, 1fr))" : "repeat(5, minmax(0, 1fr))",
                        gap: "8px",
                        width: "100%",
                    }}
                >
                    {farming.landrankDatabase.upgrades.map((upgrade, index) => {
                        let lockedLabel = "";
                        if (!upgrade.unlocked) {
                            lockedLabel = `Get ${upgrade.unlockThreshold - farming.landRankPointsTotal} more land ranks to unlock this`;
                        }

                        if (viewMode === "optimize" && distribution) {
                            const row = rowById.get(upgrade.index);
                            const changed = row !== undefined && row.levelDelta !== 0;
                            const deltaPositive = row !== undefined && row.levelDelta > 0;
                            const borderColor = changed
                                ? (deltaPositive ? "status-ok" : "status-warning")
                                : "grey-1";
                            const cardOpacity = !upgrade.unlocked
                                ? 0.45
                                : changed
                                    ? 1
                                    : 0.78;

                            return (
                                <ShadowBox
                                    key={index}
                                    background="dark-1"
                                    pad="medium"
                                    gap="small"
                                    border={{ color: borderColor, size: "1px" }}
                                    style={{ boxSizing: "border-box", minWidth: 0, opacity: cardOpacity }}
                                    data-landrank-tile={upgrade.index}
                                    data-landrank-changed={String(changed)}
                                >
                                    <Box gap="xsmall" justify="between" fill>
                                        <Box gap="xxsmall">
                                            <Text size="small" weight="bold">{upgrade.name}</Text>
                                            {upgrade.unlocked && row ? (
                                                <Box direction="row" align="baseline" wrap style={{ columnGap: "6px", rowGap: "2px" }}>
                                                    {changed ? (
                                                        <>
                                                            <Text size="xsmall" color="accent-2">{`Lv. ${commaNotation(row.currentLevel)} →`}</Text>
                                                            <Text size="small" weight="bold">{`Lv. ${commaNotation(row.targetLevel)}`}</Text>
                                                            <Text
                                                                size="xsmall"
                                                                weight="bold"
                                                                color={deltaPositive ? "status-ok" : "status-warning"}
                                                            >
                                                                {`(${deltaPositive ? "+" : "-"}${commaNotation(Math.abs(row.levelDelta))})`}
                                                            </Text>
                                                        </>
                                                    ) : (
                                                        <Text size="xsmall" color="accent-2">
                                                            {`Lv. ${commaNotation(row.targetLevel)}${upgrade.fifthColumnBonus ? `/${upgrade.maxLevel}` : ""} (unchanged)`}
                                                        </Text>
                                                    )}
                                                </Box>
                                            ) : null}
                                            <Text size="xsmall" color="accent-2">
                                                {row ? row.targetBonusText : upgrade.getUpgradeBonusText()}
                                            </Text>
                                        </Box>
                                        <Text color="accent-2" size="xsmall">
                                            {upgrade.fifthColumnBonus && (row?.targetLevel ?? upgrade.level) >= upgrade.maxLevel
                                                ? "MAXED"
                                                : lockedLabel}
                                        </Text>
                                    </Box>
                                </ShadowBox>
                            );
                        }

                        return (
                            <ShadowBox
                                key={index}
                                background="dark-1"
                                pad="medium"
                                gap="medium"
                                style={{ boxSizing: "border-box", minWidth: 0 }}
                                data-landrank-tile={upgrade.index}
                            >
                                <Box gap="small" justify="between" fill>
                                    <Box style={{ opacity: upgrade.level > 0 ? 1 : 0.6 }}>
                                        <TextAndLabel
                                            textSize="xsmall"
                                            text={upgrade.getUpgradeBonusText()}
                                            label={`${upgrade.name} ${upgrade.level > 0 ? `(Lv. ${upgrade.level}${upgrade.fifthColumnBonus ? `/${upgrade.maxLevel}` : ""})` : ""}`}
                                        />
                                    </Box>
                                    <Text color="accent-2" size="small">
                                        {upgrade.fifthColumnBonus && upgrade.level >= upgrade.maxLevel ? "MAXED" : lockedLabel}
                                    </Text>
                                </Box>
                            </ShadowBox>
                        );
                    })}
                </div>
            </ShadowBox>
        </Box>
    );
};
