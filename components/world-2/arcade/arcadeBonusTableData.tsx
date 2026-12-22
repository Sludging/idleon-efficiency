import {
    ArcadeBonus,
    ARCADE_COSMIC_LEVEL,
    ARCADE_MAX_LEVEL,
    ARCADE_OMEGA_LEVEL,
} from "../../../data/domain/world-2/arcade";

export type ArcadeCostCurrency = 'gold' | 'cosmic' | 'omega';

export interface ArcadeBonusTableRow {
    id: number;
    bonus: ArcadeBonus;
    isOnRotation: boolean;
    isMaxLevel: boolean;
    nextStepCurrency: ArcadeCostCurrency;
    maxBonus: string;
    levelText: string;
    cost: number;
    costToMax: number;
}

export function buildArcadeBonusTableRows(
    bonuses: ArcadeBonus[],
    goldenBallStampBonus: number,
    activeArcadeBonuses: number[]
): ArcadeBonusTableRow[] {
    const activeBonusSet = activeArcadeBonuses.length === 0 ? null : new Set(activeArcadeBonuses);

    return bonuses.map((bonus) => {
        // Max level is 102: 100 gold ball levels, 1 cosmic ball level (101), and 1 omega ball level (102).
        const isMaxLevel = bonus.level >= ARCADE_OMEGA_LEVEL;
        const hasCosmicStep = bonus.level === ARCADE_MAX_LEVEL;
        const hasOmegaStep = bonus.level === ARCADE_COSMIC_LEVEL;
        const nextStepCurrency: ArcadeCostCurrency = hasOmegaStep || isMaxLevel
            ? 'omega'
            : hasCosmicStep
                ? 'cosmic'
                : 'gold';
        const targetLevel = hasOmegaStep || isMaxLevel
            ? ARCADE_OMEGA_LEVEL
            : hasCosmicStep
                ? ARCADE_COSMIC_LEVEL
                : ARCADE_MAX_LEVEL;

        return {
            id: bonus.index,
            bonus,
            isOnRotation: activeBonusSet ? activeBonusSet.has(bonus.index) : true,
            isMaxLevel,
            nextStepCurrency,
            maxBonus: bonus.getBonus(true, targetLevel).toString(),
            levelText: `${bonus.level} / ${targetLevel}`,
            // Cost is 5 cosmic balls for 100 -> 101 and 2 omega balls for 101 -> 102.
            cost: hasOmegaStep ? 2 : hasCosmicStep ? 5 : bonus.getCost(goldenBallStampBonus),
            costToMax: hasOmegaStep ? 2 : hasCosmicStep ? 5 : bonus.getCostToMax(goldenBallStampBonus)
        };
    });
}
