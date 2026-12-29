import type { Gaming } from '../world-5/gaming';
import type { Sailing } from '../world-5/sailing/sailing';
import type { JellyOperator } from './jellyOperator';
import type { LegendTalents } from './legendTalents';
import type { ResearchGrid } from './research';
import type { SushiStation } from './sushi';
import {
    JELLY_BOARD_COLS,
    JELLY_BOARD_SIZE,
    JELLY_OBSTRUCTION_SLOTS,
    type JellyBoardLayout,
    type JellyBoardObjective,
    type JellyCellPlacement,
    type JellyCellSpecInput,
    type JellyOperatorSolverInput,
    type JellyPlotSpecInput,
} from './jellyOperatorSolver';

const BLOCKED_SET = new Set<number>(JELLY_OBSTRUCTION_SLOTS);

/**
 * Builds a plain structured-cloneable input for the W7 Jelly Operator Board & Plot Solver
 * using exact combat multipliers from idleon1.25.txt.
 */
export function buildJellyOperatorSolverInput(
    theData: Map<string, unknown>,
    objective: JellyBoardObjective,
): JellyOperatorSolverInput | null {
    const jelly = theData.get('jellyOperator') as JellyOperator | undefined;
    if (!jelly) return null;

    const gaming = theData.get('gaming') as Gaming | undefined;
    const legendTalents = theData.get('legendTalents') as LegendTalents | undefined;
    const sailing = theData.get('sailing') as Sailing | undefined;
    const research = theData.get('research') as ResearchGrid | undefined;
    const sushi = theData.get('sushi') as SushiStation | undefined;

    const board = jelly.getBoardMetadata();
    const purchasedSet = new Set<number>(jelly.purchasedPlotIndices);

    const unlockedSet = new Set<number>();
    for (const s of board.initialSlots) {
        if (!BLOCKED_SET.has(s)) unlockedSet.add(s);
    }
    for (const grant of board.obstructionSlotGrants) {
        if (jelly.successfulOperations > grant.obstructionIndex) {
            for (const s of grant.slots) {
                if (!BLOCKED_SET.has(s)) unlockedSet.add(s);
            }
        }
    }
    for (const plot of board.plots) {
        if (!purchasedSet.has(plot.index)) continue;
        const startRow = Math.floor(plot.startSlot / JELLY_BOARD_COLS);
        const startCol = plot.startSlot % JELLY_BOARD_COLS;
        for (let r = 0; r < plot.height; r++) {
            for (let c = 0; c < plot.width; c++) {
                const s = (startRow + r) * JELLY_BOARD_COLS + (startCol + c);
                if (s >= 0 && s < JELLY_BOARD_SIZE && !BLOCKED_SET.has(s)) {
                    unlockedSet.add(s);
                }
            }
        }
    }

    const cells: JellyCellSpecInput[] = jelly.cells
        .filter((cell) => cell.index >= 0 && cell.index < 8)
        .map((cell) => ({
            index: cell.index,
            name: cell.data.name,
            unlocked: cell.unlocked,
            level: cell.level,
            tileCount: cell.data.tileCount,
            footprintOffsets: [...cell.data.footprintOffsets],
            damageCoefficient: cell.data.damageCoefficient,
            attackCooldownCoefficient: cell.data.attackCooldownCoefficient,
        }));

    const plots: JellyPlotSpecInput[] = board.plots.map((plot) => ({
        index: plot.index,
        startSlot: plot.startSlot,
        width: plot.width,
        height: plot.height,
        purchased: purchasedSet.has(plot.index),
    }));

    const baselinePlacements: JellyCellPlacement[] = [];
    for (let slot = 0; slot < jelly.boardSlots.length; slot++) {
        const cellIndex = jelly.boardSlots[slot];
        if (cellIndex >= 0 && cellIndex < 8) {
            baselinePlacements.push({ coreSlot: slot, cellIndex });
        }
    }
    const baselineLayout: JellyBoardLayout = { placements: baselinePlacements };

    // Exact CellDMG and CellSPD from idleon1.25.txt (`_customBlock_JellyOperation`).
    const feverUnlocked = jelly.getUpgradeQuantity(16) >= 1;
    const feverIdx = feverUnlocked ? jelly.selectedFeverIndex : -1;
    const timeLimitSeconds = jelly.getCurrentTimeLimit();
    const fever0Avg = feverIdx === 0 ? timeLimitSeconds * 0.5 : 0;
    const fever1 = feverIdx === 1 ? 100 : 0;
    const fever4Dmg = feverIdx === 4 ? 50 : 0;
    const fever4Spd = feverIdx === 4 ? 25 : 0;
    const fever5Spd = feverIdx === 5 ? 40 : 0;

    const palette1 = gaming?.getPaletteBonus(1) ?? 0;
    const legend41 = legendTalents?.getBonusFromIndex(41) ?? 0;
    const sailingArtifact40 = sailing?.artifacts.find((a) => a.index === 40)?.status ?? 0;
    const grid185 = research?.getBonusForId(185, 0) ?? 0;
    const sushi63 = sushi?.getBonusFromIndex(63) ?? 0;
    const totalCellLevels = jelly.getTotalCellLevels();

    const baseCellDamageMultiplier =
        (1 + (jelly.getUpgradeQuantity(18) + jelly.getUpgradeQuantity(19) + jelly.getUpgradeQuantity(20) + palette1) / 100)
        * (1 + legend41 / 100)
        * (1 + (10 * Math.round(sailingArtifact40)) / 100)
        * (1 + jelly.getUpgradeQuantity(21) / 100)
        * (1 + jelly.getUpgradeQuantity(22) / 100)
        * (1 + grid185 / 100)
        * (1 + (jelly.getUpgradeQuantity(32) * Math.floor(totalCellLevels / 100)) / 100)
        * (1 + (fever0Avg + fever1 + fever4Dmg) / 100);

    const baseCellSpeedMultiplier = 1 + (fever4Spd + fever5Spd) / 100;

    const upg29 = jelly.getUpgradeQuantity(29);
    const steroidMultiplier = upg29 > 0 ? 1 + (50 + upg29) / 100 : 1;

    return {
        objective,
        unlockedSlots: Array.from(unlockedSet).sort((a, b) => a - b),
        cells,
        plots,
        plotPurchasesLeft: jelly.plotPurchasesLeft,
        maxViruses: Math.max(1, Math.round(1 + jelly.getUpgradeQuantity(15))),
        cellsOfThreeUnlocked: jelly.getUpgradeQuantity(14) >= 1,
        proximityStimulusPercent: jelly.getUpgradeQuantity(13),
        cellMutilationPercent: jelly.getUpgradeQuantity(17),
        immunoWeakeningUnlocked: jelly.getUpgradeQuantity(28) >= 1,
        criticalConditionUnlocked: jelly.getUpgradeQuantity(36) >= 1,
        steroidMultiplier,
        organelleSpeedMultiplier: 1.5 + Math.min(0.25, Math.max(0, sushi63 / 100)),
        baseCellDamageMultiplier,
        baseCellSpeedMultiplier,
        timeLimitSeconds,
        currentTargetHp: jelly.getCurrentTargetHP(),
        bloodcellGainPerDamage: jelly.bloodcellGainPerDamage,
        xpPerHit: jelly.xpPerHit,
        baselineLayout,
    };
}
