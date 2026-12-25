"use client"

import {
    Box,
    Text,
    Grid,
} from "grommet";
import { useCallback, useMemo, useState } from "react";
import ShadowBox from "../base/ShadowBox";
import TextAndLabel, { ComponentAndLabel } from "../base/TextAndLabel";
import { useAppDataStore } from "../../lib/providers/appDataStoreProvider";
import { useActiveAccountScope, useUserPreferencesStore } from "../../lib/providers/userPreferencesStoreProvider";
import { resolveNumericWeights, toStringKeyWeights } from "../../lib/stores/userPreferencesStore";
import { useShallow } from "zustand/react/shallow";
import IconImage from "../base/IconImage";
import { Compass, CompassUpgrade, DustType } from "../../data/domain/compass";
import { EfficiencyAnalysis, formatCompactMultiplier } from "./shared/EfficiencyAnalysis";
import { ResourceDisplay } from "./shared/ResourceDisplay";
import { EfficiencyUpgradeTable } from "./shared/EfficiencyUpgradeTable";
import { nFormatter } from "../../data/utility";
import ResourceWeightModal from "./shared/ResourceWeightModal";
import SmallButton from "../base/SmallButton";
import { Configure } from "grommet-icons";

// Path Upgrades Section
function PathUpgradesSection({ onOpenWeightModal }: { onOpenWeightModal: () => void }) {
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    const compass = theData.get("compass") as Compass;

    // Extract path-unlocking upgrades (special treatment)
    const pathUpgrades = useMemo(() => {
        if (!compass) return [];

        // Path-unlocking upgrade IDs: Elemental(1), Fighter(13), Survival(27), Nomadic(40)
        const pathUpgradeIds = [1, 13, 27, 40];
        const pathNames = ['Elemental', 'Fighter', 'Survival', 'Nomadic'];

        return pathUpgradeIds.map((id, index) => {
            const upgrade = compass.upgrades.find(u => u.id === id);
            if (!upgrade) return null;

            const pathName = pathNames[index];
            const pathMetadata = compass.upgradeMetadata[pathName];

            // Find the next locked upgrade in this path
            let nextLockedUpgrade = null;
            if (pathMetadata && pathMetadata.pathUpgrades) {
                const nextLockedId = pathMetadata.pathUpgrades.find(upgradeId => {
                    const pathUpgrade = compass.upgrades.find(u => u.id === upgradeId);
                    return pathUpgrade && !pathUpgrade.unlocked;
                });
                if (nextLockedId !== undefined) {
                    nextLockedUpgrade = compass.upgrades.find(u => u.id === nextLockedId);
                }
            }

            return {
                upgrade,
                pathName,
                nextLockedUpgrade,
                pathLevel: pathMetadata?.pathLevel || 0
            };
        }).filter(Boolean);
    }, [compass, lastUpdated]);

    return (
        <Box gap="small">
            <Box justify="between" direction="row">
                <Text size="medium" weight="bold" margin={{ bottom: 'xsmall' }}>Path Upgrades</Text>
                <Box direction="row" gap="small" align="center">
                    <ResourceDisplay
                        cost={compass.availableDust[DustType.Stardust] || 0}
                        resourceImageData={compass.getDustImageData(DustType.Stardust)}
                        textSize="small"
                        showTooltip={true}
                        tooltipHeading="Exact Dust Count"
                    />
                    <ResourceDisplay
                        cost={compass.availableDust[DustType.Moondust] || 0}
                        resourceImageData={compass.getDustImageData(DustType.Moondust)}
                        textSize="small"
                        showTooltip={true}
                        tooltipHeading="Exact Dust Count"
                    />
                    <ResourceDisplay
                        cost={compass.availableDust[DustType.Solardust] || 0}
                        resourceImageData={compass.getDustImageData(DustType.Solardust)}
                        textSize="small"
                        showTooltip={true}
                        tooltipHeading="Exact Dust Count"
                    />
                    <ResourceDisplay
                        cost={compass.availableDust[DustType.Cooldust] || 0}
                        resourceImageData={compass.getDustImageData(DustType.Cooldust)}
                        textSize="small"
                        showTooltip={true}
                        tooltipHeading="Exact Dust Count"
                    />
                    <ResourceDisplay
                        cost={compass.availableDust[DustType.Novadust] || 0}
                        resourceImageData={compass.getDustImageData(DustType.Novadust)}
                        textSize="small"
                        showTooltip={true}
                        tooltipHeading="Exact Dust Count"
                    />
                    <SmallButton 
                        icon={<Configure size="small" />}
                        label="Resource Weights" 
                        secondary
                        size="small"
                        color="accent-3"
                        onClick={onOpenWeightModal}
                    />
                </Box>
            </Box>
            <Grid
                columns={['repeat(auto-fill, minmax(300px, 1fr))']}
                gap="small"
            >
                {pathUpgrades.map((pathData, index) => {
                    if (!pathData) return null;
                    const { upgrade, pathName, nextLockedUpgrade, pathLevel } = pathData;
                    return (
                        <ShadowBox
                            key={index}
                            background="dark-1"
                            pad="medium"
                            height="100%"
                        >
                            <Box gap="small" fill justify="between">
                                <Box gap="small">
                                    <Box direction="row" justify="between" align="center">
                                        <Box direction="row" gap="small" align="center">
                                            <IconImage data={upgrade.getImageData()} scale={0.5} />
                                            <Text size="small" weight="bold">{upgrade.data.name}</Text>
                                        </Box>
                                        <Box direction="row" gap="small">
                                            <Text size="xsmall">{upgrade.level} / {upgrade.data.maxLevel}</Text>
                                        </Box>
                                    </Box>
                                    {nextLockedUpgrade && (
                                        <Box>
                                            <TextAndLabel
                                                label="Next Unlock"
                                                text={`${nextLockedUpgrade.data.name} (${nextLockedUpgrade.data.description}`}
                                                labelSize="xsmall"
                                                textSize="xsmall"
                                                textColor="grey-2"
                                            />
                                        </Box>
                                    )}
                                </Box>
                                <Box gap="small">
                                    <Box>
                                        <ComponentAndLabel
                                            labelSize="xsmall"
                                            label="Next level:"
                                            component={
                                                <ResourceDisplay
                                                    cost={upgrade.cost}
                                                    canAfford={compass.canAffordUpgrade(upgrade)}
                                                    resourceImageData={compass.getDustImageData(upgrade.data.dustType)}
                                                    tooltipHeading="Exact Dust Count"
                                                />
                                            }
                                        />
                                    </Box>
                                </Box>
                            </Box>
                        </ShadowBox>
                    );
                })}
            </Grid>
        </Box>
    );
}

// Efficiency Section with consolidated component
function EfficiencySection({
    weights,
    hasCustomWeights,
}: {
    weights: Record<number, number>;
    hasCustomWeights: boolean;
}) {
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));

    const compass = theData.get("compass") as Compass;

    const efficiencyResults = useMemo(() => {
        if (!compass || compass.currentTempestDamage === 0) {
            return new Map();
        }
        return compass.computeEfficiencyResults(weights);
    }, [compass, lastUpdated, weights]);

    const getAffordableResults = useCallback(() => {
        void lastUpdated;
        if (!compass || compass.currentTempestDamage === 0) {
            return new Map();
        }
        return compass.computeEfficiencyResults(weights, { onlyAffordable: true });
    }, [compass, lastUpdated, weights]);

    // Early return if no compass data
    if (!compass || compass.currentTempestDamage === 0) {
        return null; // No Wind Walker or damage calculation failed
    }

    // Define optimization types
    const optimizationTypes = [
        {
            id: 'Tempest Damage',
            label: 'Tempest Damage',
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [{
                label: "Current Tempest Damage",
                value: nFormatter(compass.currentTempestDamage, "Smaller")
            }]
        },
        {
            id: 'Dust Multiplier',
            label: 'Dust Multiplier',
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [{
                label: "Current Dust Multiplier",
                value: formatCompactMultiplier(compass.currentDustMultiplier)
            }]
        },
        {
            id: 'Tempest Accuracy',
            label: 'Tempest Accuracy',
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [{
                label: "Current Tempest Accuracy",
                value: nFormatter(compass.currentTempestAccuracy, "Smaller")
            }]
        },
        {
            id: 'Tempest Defense',
            label: 'Tempest Defense',
            showCountSelector: true,
            showConsolidation: true,
            currentValues: [{
                label: "Current Tempest Defense",
                value: nFormatter(compass.currentTempestDefense, "Smaller")
            }]
        }
    ];

    // Configuration for value display
    const valueConfigs = {
        'Tempest Damage': {
            valueHeader: "Damage +",
            valueColor: "accent-1",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}`,
            noResultsText: "No efficient damage upgrades available (insufficient dust, all upgrades maxed, or all locked)"
        },
        'Dust Multiplier': {
            valueHeader: "Multiplier +",
            valueColor: "accent-2",
            formatValue: (value: number) => `+${formatCompactMultiplier(value)}`,
            noResultsText: "No efficient dust upgrades available (insufficient dust, all upgrades maxed, or all locked)"
        },
        'Tempest Accuracy': {
            valueHeader: "Accuracy +",
            valueColor: "accent-3",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}`,
            noResultsText: "No efficient accuracy upgrades available (insufficient dust, all upgrades maxed, or all locked)"
        },
        'Tempest Defense': {
            valueHeader: "Defense +",
            valueColor: "accent-4",
            formatValue: (value: number) => `+${nFormatter(value, "Smaller")}`,
            noResultsText: "No efficient defense upgrades available (insufficient dust, all upgrades maxed, or all locked)"
        }
    };

    const notice = (
        <Text size="xsmall" color="grey-2">
            {hasCustomWeights
                ? "Time estimates use your Resource Weights as hourly farming rates. If you entered relative weights or outdated rates, estimates may be inaccurate."
                : "Set your hourly farming rates in Resource Weights to see time estimates."}
        </Text>
    );

    return (
        <EfficiencyAnalysis
            efficiencyResults={efficiencyResults}
            getAffordableResults={getAffordableResults}
            optimizationTypes={optimizationTypes}
            getResourceImageData={(resourceType) => compass.getDustImageData(resourceType as DustType)}
            canAffordResource={(resourceType, cost) => compass.availableDust[resourceType as DustType] >= cost}
            getResourceRatePerHour={hasCustomWeights ? (resourceType) => weights[resourceType] ?? 0 : undefined}
            getResourceBalance={hasCustomWeights ? (resourceType) => compass.availableDust[resourceType as DustType] ?? 0 : undefined}
            valueConfigs={valueConfigs}
            notice={notice}
        />
    );
}

// Main CompassDisplay Component
function CompassDisplay() {
    const { theData, lastUpdated } = useAppDataStore(useShallow(
        (state) => ({ theData: state.data.getData(), lastUpdated: state.lastUpdated })
    ));
    const accountScope = useActiveAccountScope();
    const { savedWeights, setEfficiencyWeights } = useUserPreferencesStore(useShallow((state) => ({
        savedWeights: accountScope ? state.byAccount[accountScope]?.efficiencyWeights.compass : undefined,
        setEfficiencyWeights: state.setEfficiencyWeights,
    })));

    const compass = theData.get("compass") as Compass;
    const [isWeightModalOpen, setIsWeightModalOpen] = useState(false);
    const [ephemeralWeights, setEphemeralWeights] = useState<Record<number, number> | undefined>(undefined);

    const currentWeights = useMemo(
        () => ephemeralWeights ?? resolveNumericWeights(savedWeights, compass.getDefaultResourceWeights()),
        [ephemeralWeights, savedWeights, compass],
    );

    // Prepare data for filtering
    const upgradeData = useMemo(() => {
        if (!compass) return [];

        return compass.upgrades
            .filter(upgrade => upgrade.data.upgradeType !== "Unknown" && upgrade.data.description != "Titan doesnt exist")
            .map(upgrade => {
                // Calculate goal cost (cost to max or 10 levels for unlocked, unlock requirement for locked)
                const goalCost = !upgrade.unlocked
                ? 0 // Locked upgrades don't have a direct cost, they need level requirements
                : (upgrade.data.maxLevel >= 999999 ? upgrade.getCostForNextNLevels(compass.upgrades, 10, compass.upgradeMetadata) : upgrade.costToMax);

                return {
                    name: upgrade.getName(),
                    dustType: DustType[upgrade.data.dustType],
                    level: upgrade.getLevel(),
                    maxLevel: upgrade.getMaxLevel(),
                    bonus: upgrade.getDescription(),
                    nextCost: upgrade.getLevel() === upgrade.getMaxLevel() ? Number.MAX_SAFE_INTEGER : upgrade.cost,
                    goalCost: upgrade.getLevel() === upgrade.getMaxLevel() ? Number.MAX_SAFE_INTEGER : goalCost,
                    type: upgrade.data.upgradeType,
                    maxed: upgrade.getLevel() >= upgrade.getMaxLevel(),
                    locked: !upgrade.isUnlocked(),
                    id: upgrade.getId(),
                    pathIndex: upgrade.indexInPath,
                    upgrade
                };
            });
    }, [compass, lastUpdated]);

    // Get unique values for filters
    const uniquePaths = useMemo(() => {
        if (!compass) return [];
        const paths = [...new Set(compass.upgrades
            .filter(upgrade => upgrade.data.upgradeType !== "Unknown")
            .map(upgrade => upgrade.data.upgradeType))];
        return paths.sort();
    }, [compass]);

    // Get unique values for filters
    const uniqueDustTypes = useMemo(() => {
        const resourceTypes = compass.getResourceTypes();
        return Object.keys(resourceTypes).sort((a, b) => resourceTypes[a] - resourceTypes[b]);
    }, [compass]);

    const hasCustomWeights = ephemeralWeights !== undefined
        || (savedWeights !== undefined && Object.keys(savedWeights).length > 0);

    return (
        <Box gap="medium">
            <PathUpgradesSection onOpenWeightModal={() => setIsWeightModalOpen(true)} />
            <EfficiencySection weights={currentWeights} hasCustomWeights={hasCustomWeights} />
            <EfficiencyUpgradeTable
                upgradeData={upgradeData}
                resourceFilterLabel={compass.getResourceGeneralName()}
                resourceFilterOptions={uniqueDustTypes}
                pathFilterLabel="Path"
                pathFilterOptions={uniquePaths}
                sortOptions={[
                    { label: 'Cost (ascending)', value: 'cost' },
                    { label: 'Path', value: 'path' }
                ]}
                resourceFilterKey="dustType"
                pathFilterKey="type"
                getResourceImageData={(upgrade: CompassUpgrade) => compass.getDustImageData(upgrade.data.dustType)}
                canAffordUpgrade={(upgrade: CompassUpgrade, cost?: number) => compass.canAffordUpgrade(upgrade, cost)}
                getDescription={(upgrade: CompassUpgrade) => upgrade.getDescription()}
                tooltipHeading="Exact Dust Count"
            />

            {isWeightModalOpen && (
                <ResourceWeightModal
                    isOpen={isWeightModalOpen}
                    onClose={() => setIsWeightModalOpen(false)}
                    onRecalculate={(weights) => {
                        if (accountScope) {
                            setEphemeralWeights(undefined);
                            setEfficiencyWeights(accountScope, 'compass', toStringKeyWeights(weights));
                        } else {
                            setEphemeralWeights(weights);
                        }
                    }}
                    currentWeights={currentWeights}
                    domain={compass}
                />
            )}
        </Box>
    );
}

export default CompassDisplay;
