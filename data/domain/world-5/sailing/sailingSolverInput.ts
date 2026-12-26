import type { Player } from '../../player';
import {
    getArtifactNextTierDenominator,
    getSharedArtifactFindTotals,
} from './artifactChance';
import { IslandStatus, type Sailing } from './sailing';
import type {
    SailingAssignmentLayout,
    SailingBoatUpgradeTarget,
    SailingObjective,
    SailingSolverBoatInput,
    SailingSolverCaptainInput,
    SailingSolverInput,
    SailingSolverIslandInput,
    SailingTargetMode,
} from './sailingSolver';

const MAX_BOAT_UPGRADE_TREASURE_INDEX = 30;

/**
 * Builds a pure structured-cloneable solver input from live Sailing domain data.
 * Kept separate from `sailingSolver.ts` so the isolated Web Worker bundle does not import domain repositories.
 */
export function buildSailingSolverInput(
    data: Map<string, any>,
    bestArtifactPlayer: Player | undefined,
    options: {
        readonly objective: SailingObjective;
        readonly targetMode: SailingTargetMode;
        readonly targetIslandIndex: number | null;
        readonly boatUpgradeTarget?: SailingBoatUpgradeTarget;
        readonly starSignEquipped: boolean;
        readonly silkRodeEquipped: boolean;
    },
): SailingSolverInput {
    const sailing = data.get('sailing') as Sailing;
    const sharedArtifact = bestArtifactPlayer
        ? getSharedArtifactFindTotals(data, bestArtifactPlayer)
        : { sharedAdditiveTotal: 0, sharedMultiplierTotal: 1 };

    const boats: SailingSolverBoatInput[] = sailing.boats.map(boat => ({
        index: boat.index,
        baseSpeedWithoutCaptain: boat.getSpeedValue({
            starSignEquipped: options.starSignEquipped,
            silkRodeEquipped: options.silkRodeEquipped,
            includeCaptain: false,
            islandBound: false,
        }),
        baseLootWithoutCaptain: boat.getLootValue({ includeCaptain: false }),
        daveyJonesResearchBonus: boat.daveyJonesResearchBonus,
        lootUpgrades: boat.lootUpgrades,
        speedUpgrades: boat.speedUpgrades,
        lootUpgradeTreasureType: boat.getLootUpgradeType(),
        speedUpgradeTreasureType: boat.getSpeedUpgradeType(),
        currentCaptainIndex: boat.captain?.index ?? null,
        currentIslandIndex: boat.assignIsland?.index ?? null,
    }));

    const captains: SailingSolverCaptainInput[] = sailing.captains.map(captain => ({
        index: captain.index,
        label: String.fromCharCode(65 + captain.index),
        level: captain.level,
        tier: captain.tier,
        speedBonus: captain.getTraitBonus(0),
        lootBonus: captain.getTraitBonus(1),
        cloudBonus: captain.getTraitBonus(2),
        artifactBonus: captain.getTraitBonus(3),
        rareChestBonus: captain.getTraitBonus(4),
    }));

    const islands: SailingSolverIslandInput[] = sailing.islands.map(island => {
        const denominators: number[] = [];
        if (island.status === IslandStatus.Discoverd) {
            for (const artifact of island.artifacts) {
                const denom = getArtifactNextTierDenominator(sailing, island.index, artifact);
                if (denom !== null && denom > 0) {
                    denominators.push(denom);
                }
            }
        }
        return {
            index: island.index,
            name: island.data.name,
            distance: island.data.distance,
            discovered: island.status === IslandStatus.Discoverd,
            discoverProgress: island.discoverProgress,
            unlockQty: island.data.unlockQty,
            eligibleArtifactDenominators: denominators,
        };
    });

    const baselineLayout: SailingAssignmentLayout = {
        assignments: boats.map(boat => ({
            boatIndex: boat.index,
            captainIndex: boat.currentCaptainIndex,
            islandIndex: boat.currentIslandIndex,
        })),
    };

    const treasureBalances = Array.from(
        { length: MAX_BOAT_UPGRADE_TREASURE_INDEX + 1 },
        (_, idx) => Math.max(0, sailing.loot[idx] ?? 0),
    );

    return {
        objective: options.objective,
        targetMode: options.targetMode,
        targetIslandIndex: options.targetIslandIndex,
        boatUpgradeTarget: options.boatUpgradeTarget ?? 'value-breakpoints',
        minTravelTimeMinutes: sailing.boats.length > 0 ? sailing.boats[0].minTravelTime : 120,
        arrowheadTierBonus: sailing.arrowheadTierBonus,
        extraChestStacks: sailing.achievement300Completed ? 1 : 0,
        sailingLevel: sailing.highestSailingLevel,
        sharedArtifactAdditive: sharedArtifact.sharedAdditiveTotal,
        sharedArtifactMultiplier: sharedArtifact.sharedMultiplierTotal,
        treasureBalances,
        boats,
        captains,
        islands,
        baselineLayout,
    };
}
