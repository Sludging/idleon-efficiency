import type {
    CombinatorialSolver,
    SolverContext,
    SolverResult,
} from '../../../lib/efficiencyEngine/combinatorialSolver';
import { registerCombinatorialSolver } from '../../../lib/efficiencyEngine/solverRegistry';

export const SNEAKING_SETUP_SOLVER_ID = 'sneaking-setup';

const SCORE_EPSILON = 1e-12;
const SCROLL_OF_POWER_ITEM_ID = 7;

export type SneakingSetupObjective =
    | 'max-jade'
    | 'max-exp'
    | 'door-break'
    | 'item-find';

export type SneakingFloorMode = 'auto' | 'keep-current' | 'single-floor';

export type SneakingPoolItemCategory = 'weapon' | 'charm';

export interface SneakingPoolItem {
    /** Unique physical instance ID (e.g. "p0:w", "p2:c1", "inv:14"). */
    readonly instanceId: string;
    readonly category: SneakingPoolItemCategory;
    readonly internalId: string;
    readonly name: string;
    /** Weapon type: 0 = Gloves, 1 = Nunchaku, 2 = Kunai. Charm type: 0..24. */
    readonly itemId: number;
    readonly level: number;
    readonly x1: number;
    readonly x3: number;
    /** Precomputed base item stat (Glove SPD, Nunchaku/Kunai base dmg, or raw Charm bonus before Gold Scroll & Symbol). */
    readonly baseStat: number;
    /** Current owner Twin index, or null if in inventory. */
    readonly currentTwinIndex: number | null;
    /** Current slot on owner Twin ('weapon' | 'charm1' | 'charm2' | 'inventory'). */
    readonly currentSlot: 'weapon' | 'charm1' | 'charm2' | 'inventory';
}

export interface SneakingFloorInput {
    readonly index: number;
    readonly unlocked: boolean;
    readonly remainingDoorHp: number;
    readonly maxDoorHp: number;
    readonly detectionThreshold: number;
    readonly flowerStacks: number;
    readonly baseJadePerAction: number;
    readonly baseXpPerAction: number;
    readonly hasTiedTwins: boolean;
}

export interface SneakingTwinInput {
    readonly index: number;
    readonly name: string;
    readonly sneakingLevel: number;
    readonly tied: boolean;
    readonly currentFloor: number;
    readonly currentWeaponId: string | null;
    readonly currentCharm1Id: string | null;
    readonly currentCharm2Id: string | null;
    /** Symbol level of charm slot 1 and charm slot 2 on this Twin (`1 + 0.5 * symLv`). */
    readonly charm1SymbolLevel: number;
    readonly charm2SymbolLevel: number;
    /** Stealth without floor-mate aura, Scroll/Silk/Rosaries charms, or floor Funeral Flowers. */
    readonly baseStealthWithoutCharmsOrFloor: number;
    /** Jade per action multiplier excluding floor base jade and equipped charms (Green/Black/Shiny/Scroll/Goodie). */
    readonly baseJadeMultiWithoutCharms: number;
    /** EXP per action multiplier excluding floor base EXP and equipped charms (Blue/Black/Comb/Scroll/Meteorite). */
    readonly baseXpMultiWithoutCharms: number;
    /** Door damage multiplier excluding weapon base stat. */
    readonly doorDamageMultiplier: number;
    /** Untie rate multiplier excluding weapon base stat. */
    readonly untieMultiplier: number;
}

export interface SneakingTwinAssignment {
    readonly twinIndex: number;
    readonly floor: number;
    readonly weaponId: string | null;
    readonly charm1Id: string | null;
    readonly charm2Id: string | null;
}

export interface SneakingSetupLayout {
    readonly assignments: readonly SneakingTwinAssignment[];
}

export interface SneakingSetupSolverInput {
    readonly objective: SneakingSetupObjective;
    readonly floorMode: SneakingFloorMode;
    readonly targetFloorIndex: number | null;
    readonly goldScrollBonus: number;
    readonly goldQMarkBonus: number;
    readonly wayOfHasteBonus: number;
    readonly thickSkinBonus: number;
    readonly funeralFlowerBonus: number;
    readonly lootingAmbitionBonus: number;
    readonly alchemyItemFindActiveMultiplier: number;
    readonly floors: readonly SneakingFloorInput[];
    readonly twins: readonly SneakingTwinInput[];
    readonly itemPool: readonly SneakingPoolItem[];
    readonly baselineLayout: SneakingSetupLayout;
}

export interface SneakingTwinEvaluation {
    readonly twinIndex: number;
    readonly floor: number;
    readonly isSolo: boolean;
    readonly floorMateMultiplier: number;
    readonly stealth: number;
    readonly detectionChance: number;
    readonly actionSpeed: number;
    readonly koTimeSeconds: number;
    readonly expectedActionsPerHour: number;
    readonly jadePerAction: number;
    readonly jadePerHour: number;
    readonly xpPerAction: number;
    readonly xpPerHour: number;
    readonly doorDamagePerHour: number;
    readonly untiePerHour: number;
    readonly itemFindChancePerAction: number;
    readonly expectedItemsPerHour: number;
}

export interface SneakingSetupEvaluation {
    readonly score: number;
    readonly totalJadePerHour: number;
    readonly totalXpPerHour: number;
    readonly totalDoorDamagePerHour: number;
    readonly totalUntiePerHour: number;
    readonly totalExpectedItemsPerHour: number;
    readonly averageDetectionChance: number;
    readonly perTwin: readonly SneakingTwinEvaluation[];
}

export interface SneakingTwinMove {
    readonly twinIndex: number;
    readonly twinName: string;
    readonly current: SneakingTwinAssignment;
    readonly recommended: SneakingTwinAssignment;
    readonly floorChanged: boolean;
    readonly weaponChanged: boolean;
    readonly charmsChanged: boolean;
}

function nowMs(): number {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
}

/** Exact weapon/charm base stat formula matching `_customBlock_Ninja("ItemStat")` in idleon1.25.txt. */
export function calculateSneakingItemBaseStat(
    category: SneakingPoolItemCategory,
    itemId: number,
    level: number,
    x1: number,
    x3: number,
): number {
    if (category === 'weapon') {
        if (itemId === 0) {
            // Gloves speed bonus.
            return 10 * x1 * ((level + 10) / (level + 40));
        }
        if (level < 111) {
            return x1
                * Math.pow(1.23, level)
                * Math.pow(0.92, Math.max(0, level - 80))
                * Math.pow(0.94, Math.max(0, level - 110));
        }
        return x1
            * Math.pow(1.23, 110)
            * Math.pow(0.92, 30)
            * Math.pow(1.063704, Math.max(0, level - 110));
    }
    const initialBonus = Math.min(x1 + x3 * (level / (level + 50)), x3);
    const highLevelBonus = Math.min(x3 * (level / (level + 900)), x3);
    return initialBonus + highLevelBonus;
}

interface TwinCharmTotals {
    ninjaLog: number;
    tauntingMark: number;
    yellowBelt: number;
    strangeComb: number;
    silkVeil: number;
    meteorite: number;
    shinySmoke: number;
    scrollOfPower: number;
    smokeBomb: number;
    blueBelt: number;
    greenBelt: number;
    goodieBag: number;
    lotusFlower: number;
    rosaries: number;
    blackBelt: number;
}

function computeCharmTotals(
    charm1: SneakingPoolItem | undefined,
    charm2: SneakingPoolItem | undefined,
    sym1: number,
    sym2: number,
    goldScrollFactor: number,
): TwinCharmTotals {
    const totals: TwinCharmTotals = {
        ninjaLog: 0,
        tauntingMark: 0,
        yellowBelt: 0,
        strangeComb: 0,
        silkVeil: 0,
        meteorite: 0,
        shinySmoke: 0,
        scrollOfPower: 0,
        smokeBomb: 0,
        blueBelt: 0,
        greenBelt: 0,
        goodieBag: 0,
        lotusFlower: 0,
        rosaries: 0,
        blackBelt: 0,
    };

    const addCharm = (charm: SneakingPoolItem | undefined, symLv: number): void => {
        if (!charm) return;
        const val = charm.baseStat * goldScrollFactor * (1 + (50 * symLv) / 100);
        switch (charm.itemId) {
            case 0: totals.ninjaLog += val; break;
            case 1: totals.tauntingMark += val; break;
            case 2: totals.yellowBelt += val; break;
            case 3: totals.strangeComb += val; break;
            case 4: totals.silkVeil += val; break;
            case 5: totals.meteorite += val; break;
            case 6: totals.shinySmoke += val; break;
            case 7: totals.scrollOfPower += val; break;
            case 8: totals.smokeBomb += val; break;
            case 13: totals.blueBelt += val; break;
            case 14: totals.greenBelt += val; break;
            case 15: totals.goodieBag += val; break;
            case 16: totals.lotusFlower += val; break;
            case 17: totals.rosaries += val; break;
            case 19: totals.blackBelt += val; break;
        }
    };

    addCharm(charm1, sym1);
    addCharm(charm2, sym2);
    return totals;
}

/** Evaluates a Ninja Twins setup with exact parity against `SneakingPlayer` and `_customBlock_Ninja`. */
export function evaluateSneakingSetup(
    input: SneakingSetupSolverInput,
    layout: SneakingSetupLayout,
): SneakingSetupEvaluation {
    const itemById = new Map<string, SneakingPoolItem>();
    for (const item of input.itemPool) itemById.set(item.instanceId, item);

    const floorByIndex = new Map<number, SneakingFloorInput>();
    for (const fl of input.floors) floorByIndex.set(fl.index, fl);

    const assignByTwin = new Map<number, SneakingTwinAssignment>();
    for (const a of layout.assignments) assignByTwin.set(a.twinIndex, a);

    const goldScrollFactor = 1 + input.goldScrollBonus / 100;

    // Pass 1: Compute per-twin charm totals and floor counts (needed for floor-wide Smoke Bomb / Lotus Flower auras & solo belts).
    const twinTotals: TwinCharmTotals[] = [];
    const twinFloors: number[] = [];
    const floorCounts = new Map<number, number>();
    const floorAuraSums = new Map<number, number>();

    for (let i = 0; i < input.twins.length; i++) {
        const twin = input.twins[i];
        const assign = assignByTwin.get(twin.index);
        const floor = assign?.floor ?? twin.currentFloor;
        const c1 = assign?.charm1Id ? itemById.get(assign.charm1Id) : undefined;
        const c2 = assign?.charm2Id ? itemById.get(assign.charm2Id) : undefined;
        const totals = computeCharmTotals(c1, c2, twin.charm1SymbolLevel, twin.charm2SymbolLevel, goldScrollFactor);

        twinTotals.push(totals);
        twinFloors.push(floor);
        floorCounts.set(floor, (floorCounts.get(floor) ?? 0) + 1);
        floorAuraSums.set(floor, (floorAuraSums.get(floor) ?? 0) + (totals.smokeBomb + totals.lotusFlower) / 100);
    }

    // Pass 2: Evaluate exact per-twin rates.
    const perTwin: SneakingTwinEvaluation[] = [];
    let totalJadePerHour = 0;
    let totalXpPerHour = 0;
    let totalDoorDamagePerHour = 0;
    let totalUntiePerHour = 0;
    let totalExpectedItemsPerHour = 0;
    let activeCount = 0;
    let detectionSum = 0;

    for (let i = 0; i < input.twins.length; i++) {
        const twin = input.twins[i];
        const assign = assignByTwin.get(twin.index);
        const floorIdx = twinFloors[i];
        const floor = floorByIndex.get(floorIdx);
        const totals = twinTotals[i];
        const weapon = assign?.weaponId ? itemById.get(assign.weaponId) : undefined;

        const ownAura = (totals.smokeBomb + totals.lotusFlower) / 100;
        const floorMateMultiplier = 1 + Math.max(0, (floorAuraSums.get(floorIdx) ?? 0) - ownAura);
        const isSolo = (floorCounts.get(floorIdx) ?? 1) === 1;

        const flowerBonusFactor = floor ? 1 + (floor.flowerStacks * input.funeralFlowerBonus) / 100 : 1;
        const stealth = twin.baseStealthWithoutCharmsOrFloor
            * floorMateMultiplier
            * (1 + totals.scrollOfPower / 100)
            * (1 + totals.silkVeil / 100)
            * (1 + totals.rosaries / 100)
            * flowerBonusFactor;

        const difficulty = floor?.detectionThreshold ?? 0.01;
        const detectionChance = Math.max(0, Math.min(1, 1 - (1.1 * stealth) / (stealth + difficulty)));

        const yellowBonus = totals.yellowBelt * (isSolo ? 2 : 1);
        const gloveSpeed = weapon && weapon.itemId === 0 ? weapon.baseStat : 0;
        const actionSpeed = 1 + (input.wayOfHasteBonus + yellowBonus + gloveSpeed + input.goldQMarkBonus) / 100;
        const koTimeSeconds = 7200 / (1 + (input.thickSkinBonus + totals.tauntingMark) / 100);

        let expectedActionsPerHour = 0;
        if (!twin.tied && floorIdx > 0 && detectionChance < 1) {
            const failedAttemptsPerSuccess = 1 / (1 - detectionChance) - 1;
            const koRate = 1 - Math.min(0.9, totals.ninjaLog / 100);
            const avgSecondsPerSuccess =
                (1 + failedAttemptsPerSuccess) * (3600 / actionSpeed)
                + failedAttemptsPerSuccess * koRate * koTimeSeconds;
            expectedActionsPerHour = 3600 / avgSecondsPerSuccess;
        }

        const soloBeltMult = isSolo ? 3 : 1;
        const shinySmoke = totals.shinySmoke * (detectionChance === 0 ? 2 : 1);
        const jadePerAction = floor
            ? floor.baseJadePerAction
                * twin.baseJadeMultiWithoutCharms
                * (1 + ((totals.greenBelt + totals.blackBelt) * soloBeltMult) / 100)
                * (1 + (shinySmoke + totals.scrollOfPower + totals.goodieBag) / 100)
            : 0;
        const xpPerAction = floor
            ? floor.baseXpPerAction
                * twin.baseXpMultiWithoutCharms
                * (1 + ((totals.blueBelt + totals.blackBelt) * soloBeltMult + totals.strangeComb + totals.scrollOfPower) / 100)
                * Math.max(0, 1 - 100 * totals.meteorite)
            : 0;

        const isBreaching = Boolean(floor && floor.remainingDoorHp > 0 && weapon && weapon.itemId === 1);
        const isUntying = Boolean(floor && floor.hasTiedTwins && weapon && weapon.itemId === 2 && !isBreaching);
        const isSneaking = !twin.tied && floorIdx > 0 && !isBreaching && !isUntying;

        const jadePerHour = isSneaking ? expectedActionsPerHour * jadePerAction : 0;
        const xpPerHour = isSneaking ? expectedActionsPerHour * xpPerAction : 0;
        const doorDamagePerHour = isBreaching && weapon
            ? expectedActionsPerHour * weapon.baseStat * twin.doorDamageMultiplier
            : 0;
        const untiePerHour = isUntying && weapon
            ? expectedActionsPerHour * weapon.baseStat * twin.untieMultiplier
            : 0;
        const itemFindChancePerAction = floorIdx > 0
            ? ((3 * floorIdx) / (floorIdx + 50))
                * (1 + (input.lootingAmbitionBonus + totals.meteorite) / 100)
                * input.alchemyItemFindActiveMultiplier
            : 0;
        const expectedItemsPerHour = isSneaking ? expectedActionsPerHour * itemFindChancePerAction : 0;

        if (!twin.tied) {
            activeCount += 1;
            detectionSum += detectionChance;
        }
        totalJadePerHour += jadePerHour;
        totalXpPerHour += xpPerHour;
        totalDoorDamagePerHour += doorDamagePerHour;
        totalUntiePerHour += untiePerHour;
        totalExpectedItemsPerHour += expectedItemsPerHour;

        perTwin.push({
            twinIndex: twin.index,
            floor: floorIdx,
            isSolo,
            floorMateMultiplier,
            stealth,
            detectionChance,
            actionSpeed,
            koTimeSeconds,
            expectedActionsPerHour,
            jadePerAction,
            jadePerHour,
            xpPerAction,
            xpPerHour,
            doorDamagePerHour,
            untiePerHour,
            itemFindChancePerAction,
            expectedItemsPerHour,
        });
    }

    let score = 0;
    switch (input.objective) {
        case 'max-jade':
            score = totalJadePerHour;
            break;
        case 'max-exp':
            score = totalXpPerHour;
            break;
        case 'door-break': {
            const primary = totalUntiePerHour > 0 ? totalUntiePerHour * 1e9 + totalDoorDamagePerHour : totalDoorDamagePerHour;
            // Tiny bounded secondary tie-break so non-breaching Twins keep useful Gloves & charms instead of being stripped to Empty.
            const idleTieBreak = Math.log10(1 + Math.max(0, totalJadePerHour)) * 1e-6
                + Math.log10(1 + Math.max(0, totalXpPerHour)) * 1e-7;
            score = primary + idleTieBreak;
            break;
        }
        case 'item-find':
            score = totalExpectedItemsPerHour;
            break;
    }

    return {
        score,
        totalJadePerHour,
        totalXpPerHour,
        totalDoorDamagePerHour,
        totalUntiePerHour,
        totalExpectedItemsPerHour,
        averageDetectionChance: activeCount > 0 ? detectionSum / activeCount : 0,
        perTwin,
    };
}

export function isSneakingSetupCompatibleWithInput(
    input: SneakingSetupSolverInput,
    layout: SneakingSetupLayout,
): boolean {
    if (!layout || !Array.isArray(layout.assignments)) return false;
    if (layout.assignments.length !== input.twins.length) return false;

    const itemById = new Map<string, SneakingPoolItem>();
    for (const item of input.itemPool) itemById.set(item.instanceId, item);

    const floorByIndex = new Map<number, SneakingFloorInput>();
    for (const fl of input.floors) floorByIndex.set(fl.index, fl);

    const usedItems = new Set<string>();
    let scrollOfPowerCount = 0;

    for (const assign of layout.assignments) {
        const twin = input.twins.find((t) => t.index === assign.twinIndex);
        if (!twin) return false;
        const fl = floorByIndex.get(assign.floor);
        if (!fl || (!twin.tied && assign.floor > 0 && !fl.unlocked)) return false;

        for (const [id, expectedCat] of [
            [assign.weaponId, 'weapon'],
            [assign.charm1Id, 'charm'],
            [assign.charm2Id, 'charm'],
        ] as const) {
            if (id === null) continue;
            const item = itemById.get(id);
            if (!item || item.category !== expectedCat || usedItems.has(id)) return false;
            usedItems.add(id);
            if (item.category === 'charm' && item.itemId === SCROLL_OF_POWER_ITEM_ID) {
                scrollOfPowerCount += 1;
                if (scrollOfPowerCount > 1) return false;
            }
        }
    }
    return true;
}

export function diffSneakingSetups(
    input: SneakingSetupSolverInput,
    current: SneakingSetupLayout,
    recommended: SneakingSetupLayout,
): SneakingTwinMove[] {
    const curByTwin = new Map<number, SneakingTwinAssignment>();
    for (const a of current.assignments) curByTwin.set(a.twinIndex, a);

    const itemById = new Map<string, SneakingPoolItem>();
    for (const item of input.itemPool) itemById.set(item.instanceId, item);

    const sameItemSpec = (idA: string | null, idB: string | null): boolean => {
        if (idA === idB) return true;
        if (!idA || !idB) return false;
        const a = itemById.get(idA);
        const b = itemById.get(idB);
        if (!a || !b) return false;
        return a.category === b.category && a.internalId === b.internalId && a.level === b.level;
    };

    const moves: SneakingTwinMove[] = [];
    for (const rec of recommended.assignments) {
        const cur = curByTwin.get(rec.twinIndex);
        const twin = input.twins.find((t) => t.index === rec.twinIndex);
        if (!cur || !twin || twin.tied) continue;

        const floorChanged = cur.floor !== rec.floor;
        const weaponChanged = !sameItemSpec(cur.weaponId, rec.weaponId);

        // If slot symbol levels are equal, treat (c1, c2) and (c2, c1) as equivalent to prevent charm slot churn.
        const symEqual = twin.charm1SymbolLevel === twin.charm2SymbolLevel;
        const directCharmsMatch = sameItemSpec(cur.charm1Id, rec.charm1Id) && sameItemSpec(cur.charm2Id, rec.charm2Id);
        const swappedCharmsMatch = symEqual && sameItemSpec(cur.charm1Id, rec.charm2Id) && sameItemSpec(cur.charm2Id, rec.charm1Id);
        const charmsChanged = !directCharmsMatch && !swappedCharmsMatch;

        if (floorChanged || weaponChanged || charmsChanged) {
            moves.push({
                twinIndex: twin.index,
                twinName: twin.name,
                current: cur,
                recommended: rec,
                floorChanged,
                weaponChanged,
                charmsChanged,
            });
        }
    }

    return moves;
}

/**
 * Stabilizes item instance IDs so equivalent physical copies (same internalId + level) stay on
 * the Twin & slot that currently owns them, eliminating zero-gain swaps.
 */
function canonicalizeStayPutInstances(
    input: SneakingSetupSolverInput,
    layout: SneakingSetupLayout,
): SneakingSetupLayout {
    const itemById = new Map<string, SneakingPoolItem>();
    for (const item of input.itemPool) itemById.set(item.instanceId, item);

    const specKey = (item: SneakingPoolItem) => `${item.category}:${item.internalId}:${item.level}`;

    // First, within each Twin with equal symbol levels, align charm1/charm2 order to current charms.
    const aligned: { twinIndex: number; floor: number; weaponId: string | null; charm1Id: string | null; charm2Id: string | null }[] =
        layout.assignments.map((a) => ({ ...a }));

    for (const a of aligned) {
        const twin = input.twins.find((t) => t.index === a.twinIndex);
        if (!twin || twin.charm1SymbolLevel !== twin.charm2SymbolLevel) continue;
        const cur1 = twin.currentCharm1Id ? itemById.get(twin.currentCharm1Id) : undefined;
        const cur2 = twin.currentCharm2Id ? itemById.get(twin.currentCharm2Id) : undefined;
        const rec1 = a.charm1Id ? itemById.get(a.charm1Id) : undefined;
        const rec2 = a.charm2Id ? itemById.get(a.charm2Id) : undefined;

        const directHits = (cur1 && rec1 && specKey(cur1) === specKey(rec1) ? 1 : 0)
            + (cur2 && rec2 && specKey(cur2) === specKey(rec2) ? 1 : 0);
        const swapHits = (cur1 && rec2 && specKey(cur1) === specKey(rec2) ? 1 : 0)
            + (cur2 && rec1 && specKey(cur2) === specKey(rec1) ? 1 : 0);
        if (swapHits > directHits) {
            const tmp = a.charm1Id;
            a.charm1Id = a.charm2Id;
            a.charm2Id = tmp;
        }
    }

    // Group pool items by specKey, and assign physical instanceIds back to matching current slots first.
    const availableBySpec = new Map<string, SneakingPoolItem[]>();
    for (const item of input.itemPool) {
        const key = specKey(item);
        const list = availableBySpec.get(key) ?? [];
        list.push(item);
        availableBySpec.set(key, list);
    }

    const usedIds = new Set<string>();
    const claimSlot = (
        desiredId: string | null,
        currentSlotId: string | null,
    ): string | null => {
        if (!desiredId) return null;
        const desired = itemById.get(desiredId);
        if (!desired) return null;
        const key = specKey(desired);
        // Prefer exact current slot item if it has the same spec and isn't claimed yet.
        if (currentSlotId && !usedIds.has(currentSlotId)) {
            const cur = itemById.get(currentSlotId);
            if (cur && specKey(cur) === key) {
                usedIds.add(currentSlotId);
                return currentSlotId;
            }
        }
        return null;
    };

    const finalAssignments = aligned.map((a) => ({ ...a }));
    const pendingRefs: { idx: number; field: 'weaponId' | 'charm1Id' | 'charm2Id'; spec: string }[] = [];

    // Pass 1: Keep already-matching items in place.
    for (let i = 0; i < finalAssignments.length; i++) {
        const a = finalAssignments[i];
        const twin = input.twins.find((t) => t.index === a.twinIndex)!;
        for (const [field, curId] of [
            ['weaponId', twin.currentWeaponId],
            ['charm1Id', twin.currentCharm1Id],
            ['charm2Id', twin.currentCharm2Id],
        ] as const) {
            const desiredId = a[field];
            if (!desiredId) continue;
            const kept = claimSlot(desiredId, curId);
            if (kept) {
                a[field] = kept;
            } else {
                const item = itemById.get(desiredId);
                if (item) {
                    pendingRefs.push({ idx: i, field, spec: specKey(item) });
                }
            }
        }
    }

    // Pass 2: Assign remaining physical instances deterministically.
    for (const ref of pendingRefs) {
        const pool = availableBySpec.get(ref.spec) ?? [];
        const chosen = pool.find((item) => !usedIds.has(item.instanceId));
        if (chosen) {
            usedIds.add(chosen.instanceId);
            finalAssignments[ref.idx][ref.field] = chosen.instanceId;
        }
    }

    return { assignments: finalAssignments };
}

function getEligibleFloors(input: SneakingSetupSolverInput): number[] {
    if (input.floorMode === 'single-floor' && input.targetFloorIndex !== null) {
        const fl = input.floors.find((f) => f.index === input.targetFloorIndex && f.unlocked);
        return fl ? [fl.index] : [];
    }
    return input.floors
        .filter((f) => f.unlocked && f.index > 0)
        .map((f) => f.index)
        .sort((a, b) => b - a);
}

/**
 * Optimizes weapons & charms for a fixed floor assignment using greedy + 2-opt local swaps.
 * Enforces unique physical item ownership and the account-wide 1-Scroll-of-Power limit.
 */
function optimizeEquipmentForFloors(
    input: SneakingSetupSolverInput,
    floorByTwinIndex: ReadonlyMap<number, number>,
    weapons: readonly SneakingPoolItem[],
    charms: readonly SneakingPoolItem[],
): SneakingSetupLayout {
    const activeTwins = input.twins
        .filter((t) => !t.tied)
        .sort((a, b) => b.sneakingLevel - a.sneakingLevel || a.index - b.index);

    const floorByIdx = new Map<number, SneakingFloorInput>();
    for (const fl of input.floors) floorByIdx.set(fl.index, fl);

    // Step 1: Assign best weapons to active Twins canonically.
    const usedWeapons = new Set<string>();
    const weaponByTwin = new Map<number, string | null>();
    const sortedWeapons = [...weapons].sort((a, b) => {
        // Prioritize matching weapon kind for the objective, then descending stat.
        const priority = (w: SneakingPoolItem): number => {
            if (input.objective === 'door-break') {
                return w.itemId === 1 ? 3 : w.itemId === 2 ? 2 : 1;
            }
            return w.itemId === 0 ? 3 : 1;
        };
        const pDiff = priority(b) - priority(a);
        if (pDiff !== 0) return pDiff;
        const statDiff = b.baseStat - a.baseStat;
        return Math.abs(statDiff) > 1e-12 ? statDiff : a.instanceId.localeCompare(b.instanceId);
    });

    for (const twin of activeTwins) {
        const fl = floorByIdx.get(floorByTwinIndex.get(twin.index) ?? twin.currentFloor);
        let picked: SneakingPoolItem | undefined;
        if (input.objective === 'door-break' && fl?.hasTiedTwins) {
            picked = sortedWeapons.find((w) => !usedWeapons.has(w.instanceId) && w.itemId === 2);
        }
        if (!picked && input.objective === 'door-break' && fl && fl.remainingDoorHp > 0) {
            picked = sortedWeapons.find((w) => !usedWeapons.has(w.instanceId) && w.itemId === 1);
        }
        if (!picked) {
            // Fall back to Gloves (itemId === 0) so non-breaching Twins keep farming speed instead of being stripped to Empty.
            picked = sortedWeapons.find((w) => !usedWeapons.has(w.instanceId) && w.itemId === 0);
        }
        if (!picked && input.objective !== 'door-break' && fl && fl.remainingDoorHp <= 0 && !fl.hasTiedTwins) {
            // Safe to leave null when no Gloves remain (weapons other than Gloves give 0 sneaking bonus anyway).
            picked = undefined;
        }
        if (picked) {
            usedWeapons.add(picked.instanceId);
            weaponByTwin.set(twin.index, picked.instanceId);
        } else {
            weaponByTwin.set(twin.index, null);
        }
    }

    // Step 2: Initialize charm slots (empty, then greedy exact marginal gain across all slots).
    const charm1ByTwin = new Map<number, string | null>();
    const charm2ByTwin = new Map<number, string | null>();
    for (const twin of input.twins) {
        if (twin.tied) {
            weaponByTwin.set(twin.index, twin.currentWeaponId);
            charm1ByTwin.set(twin.index, twin.currentCharm1Id);
            charm2ByTwin.set(twin.index, twin.currentCharm2Id);
        } else {
            charm1ByTwin.set(twin.index, null);
            charm2ByTwin.set(twin.index, null);
        }
    }

    const buildLayout = (): SneakingSetupLayout => ({
        assignments: input.twins.map((t) => ({
            twinIndex: t.index,
            floor: t.tied ? t.currentFloor : (floorByTwinIndex.get(t.index) ?? t.currentFloor),
            weaponId: weaponByTwin.get(t.index) ?? null,
            charm1Id: charm1ByTwin.get(t.index) ?? null,
            charm2Id: charm2ByTwin.get(t.index) ?? null,
        })),
    });

    const usedCharms = new Set<string>();
    let scrollUsed = false;
    for (const t of input.twins) {
        if (!t.tied) continue;
        for (const id of [t.currentCharm1Id, t.currentCharm2Id]) {
            if (!id) continue;
            usedCharms.add(id);
            const item = charms.find((c) => c.instanceId === id);
            if (item?.itemId === SCROLL_OF_POWER_ITEM_ID) scrollUsed = true;
        }
    }

    // Deduplicate candidate charms per spec during greedy evaluation so identical charms aren't re-evaluated repeatedly.
    const slots: { twinIndex: number; slot: 1 | 2; symLv: number }[] = [];
    for (const twin of activeTwins) {
        slots.push({ twinIndex: twin.index, slot: 1, symLv: twin.charm1SymbolLevel });
        slots.push({ twinIndex: twin.index, slot: 2, symLv: twin.charm2SymbolLevel });
    }
    // Fill highest-Symbol slots first so the strongest charms land on boosted Symbol slots.
    slots.sort((a, b) => b.symLv - a.symLv || a.twinIndex - b.twinIndex || a.slot - b.slot);

    let currentScore = evaluateSneakingSetup(input, buildLayout()).score;

    // Greedy pass: for each slot, try the best unused copy of each distinct charm type (`itemId`).
    const assignSlot = (twinIndex: number, slot: 1 | 2, id: string | null) => {
        if (slot === 1) charm1ByTwin.set(twinIndex, id);
        else charm2ByTwin.set(twinIndex, id);
    };

    const getBestUnusedPerType = (): SneakingPoolItem[] => {
        const bestByType = new Map<number, SneakingPoolItem>();
        for (const c of charms) {
            if (usedCharms.has(c.instanceId)) continue;
            if (scrollUsed && c.itemId === SCROLL_OF_POWER_ITEM_ID) continue;
            const prev = bestByType.get(c.itemId);
            if (!prev || c.baseStat > prev.baseStat) {
                bestByType.set(c.itemId, c);
            }
        }
        return Array.from(bestByType.values()).sort((a, b) => a.itemId - b.itemId);
    };

    // First seed stealth/aura support if any active twin currently has high detection (> 0),
    // then run greedy + coordinate-ascent replacement passes.
    for (let pass = 0; pass < 3; pass++) {
        let changedInPass = false;
        for (const sl of slots) {
            const prevId = sl.slot === 1 ? (charm1ByTwin.get(sl.twinIndex) ?? null) : (charm2ByTwin.get(sl.twinIndex) ?? null);
            const prevItem = prevId ? charms.find((c) => c.instanceId === prevId) : undefined;

            // Temporarily release current charm in this slot so it can be upgraded or kept.
            if (prevId) usedCharms.delete(prevId);
            if (prevItem?.itemId === SCROLL_OF_POWER_ITEM_ID) scrollUsed = false;

            const candidates = getBestUnusedPerType();
            let bestId: string | null = prevId;
            let bestScore = currentScore;

            // Also test leaving empty (important if a Meteorite was hurting EXP!).
            assignSlot(sl.twinIndex, sl.slot, null);
            const emptyScore = evaluateSneakingSetup(input, buildLayout()).score;
            if (emptyScore > bestScore + Math.max(1, bestScore) * SCORE_EPSILON) {
                bestScore = emptyScore;
                bestId = null;
            }

            for (const cand of candidates) {
                assignSlot(sl.twinIndex, sl.slot, cand.instanceId);
                const ev = evaluateSneakingSetup(input, buildLayout());
                // Tiny tie-breaker favoring lower detection when primary score is 0 (e.g., all twins at 100% detection before enough stealth is stacked).
                const effectiveScore = ev.score > 0
                    ? ev.score
                    : (1 - ev.averageDetectionChance) * 1e-6;
                const refBest = bestScore > 0 ? bestScore : (bestId === null ? 0 : bestScore);
                if (effectiveScore > refBest + Math.max(1, Math.abs(refBest)) * SCORE_EPSILON) {
                    bestScore = effectiveScore;
                    bestId = cand.instanceId;
                }
            }

            assignSlot(sl.twinIndex, sl.slot, bestId);
            if (bestId) {
                usedCharms.add(bestId);
                const chosen = charms.find((c) => c.instanceId === bestId);
                if (chosen?.itemId === SCROLL_OF_POWER_ITEM_ID) scrollUsed = true;
            }
            if (bestId !== prevId) {
                changedInPass = true;
                currentScore = evaluateSneakingSetup(input, buildLayout()).score;
            }
        }
        if (!changedInPass) break;
    }

    // 2-opt swap pass between Twins (captures Scroll of Power / Lotus / Belt swaps across Twins).
    for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) {
            const sA = slots[i];
            const sB = slots[j];
            const idA = sA.slot === 1 ? (charm1ByTwin.get(sA.twinIndex) ?? null) : (charm2ByTwin.get(sA.twinIndex) ?? null);
            const idB = sB.slot === 1 ? (charm1ByTwin.get(sB.twinIndex) ?? null) : (charm2ByTwin.get(sB.twinIndex) ?? null);
            if (idA === idB) continue;

            assignSlot(sA.twinIndex, sA.slot, idB);
            assignSlot(sB.twinIndex, sB.slot, idA);
            const swappedScore = evaluateSneakingSetup(input, buildLayout()).score;
            if (swappedScore > currentScore + Math.max(1, currentScore) * SCORE_EPSILON) {
                currentScore = swappedScore;
            } else {
                assignSlot(sA.twinIndex, sA.slot, idA);
                assignSlot(sB.twinIndex, sB.slot, idB);
            }
        }
    }

    return buildLayout();
}

/**
 * Combinatorial solver for World 6 Sneaking Ninja Twins Floor + Weapon + 2 Charms setup.
 */
export class SneakingSetupSolver implements CombinatorialSolver<SneakingSetupSolverInput, SneakingSetupLayout> {
    readonly id = SNEAKING_SETUP_SOLVER_ID;
    readonly name = 'Sneaking Ninja Twins Setup';

    evaluate(input: SneakingSetupSolverInput, solution: SneakingSetupLayout): number {
        return evaluateSneakingSetup(input, solution).score;
    }

    solve(
        input: SneakingSetupSolverInput,
        context?: SolverContext,
    ): SolverResult<SneakingSetupLayout> {
        const startMs = nowMs();
        const baselineEval = evaluateSneakingSetup(input, input.baselineLayout);

        if (context?.signal?.aborted) {
            return {
                solution: input.baselineLayout,
                score: baselineEval.score,
                baselineScore: baselineEval.score,
                converged: false,
                iterations: 0,
                elapsedMs: Math.max(0, nowMs() - startMs),
                cancelled: true,
            };
        }

        const activeTwins = input.twins.filter((t) => !t.tied);
        const eligibleFloors = getEligibleFloors(input);
        if (activeTwins.length === 0 || eligibleFloors.length === 0) {
            return {
                solution: input.baselineLayout,
                score: baselineEval.score,
                baselineScore: baselineEval.score,
                converged: true,
                iterations: 1,
                elapsedMs: Math.max(0, nowMs() - startMs),
                cancelled: false,
            };
        }

        const weapons = input.itemPool.filter((i) => i.category === 'weapon');
        const charms = input.itemPool.filter((i) => i.category === 'charm');

        // Build canonical floor strategies to test (independent of half-applied current state).
        const floorPlans: Map<number, number>[] = [];
        const addFloorPlan = (map: Map<number, number>) => floorPlans.push(map);

        if (input.floorMode === 'keep-current') {
            const cur = new Map<number, number>();
            for (const t of activeTwins) cur.set(t.index, t.currentFloor);
            addFloorPlan(cur);
        } else if (input.floorMode === 'single-floor' && eligibleFloors.length === 1) {
            const single = new Map<number, number>();
            for (const t of activeTwins) single.set(t.index, eligibleFloors[0]);
            addFloorPlan(single);
        } else if (input.objective === 'door-break') {
            // Focus on first floor with tied twins, else the frontier floor with remaining door HP.
            const tiedFloor = input.floors.find((f) => f.unlocked && f.hasTiedTwins);
            const frontierDoor = input.floors.find((f) => f.unlocked && f.index > 0 && f.remainingDoorHp > 0);
            const targetFl = tiedFloor?.index ?? frontierDoor?.index ?? eligibleFloors[0];
            const plan = new Map<number, number>();
            for (const t of activeTwins) plan.set(t.index, targetFl);
            addFloorPlan(plan);
        } else {
            // Strategy 1: Stack all active Twins on each top unlocked floor (leverages Smoke Bomb + Lotus Flower auras).
            for (const fl of eligibleFloors.slice(0, 6)) {
                const stacked = new Map<number, number>();
                for (const t of activeTwins) stacked.set(t.index, fl);
                addFloorPlan(stacked);
            }

            // Strategy 2: Spread Twins solo across top unlocked floors (leverages 3x Green/Blue/Black Belt & 2x Yellow Belt).
            const sortedByLevel = [...activeTwins].sort((a, b) => b.sneakingLevel - a.sneakingLevel || a.index - b.index);
            const soloSpread = new Map<number, number>();
            for (let i = 0; i < sortedByLevel.length; i++) {
                const fl = eligibleFloors[Math.min(i, eligibleFloors.length - 1)];
                soloSpread.set(sortedByLevel[i].index, fl);
            }
            addFloorPlan(soloSpread);

            // Strategy 3: Split — top 1..3 Twins solo on highest floors, rest stacked on next best floor.
            if (eligibleFloors.length >= 2 && sortedByLevel.length >= 3) {
                for (let soloCount = 1; soloCount <= Math.min(3, eligibleFloors.length - 1, sortedByLevel.length - 1); soloCount++) {
                    const split = new Map<number, number>();
                    for (let i = 0; i < soloCount; i++) {
                        split.set(sortedByLevel[i].index, eligibleFloors[i]);
                    }
                    const stackFl = eligibleFloors[soloCount];
                    for (let i = soloCount; i < sortedByLevel.length; i++) {
                        split.set(sortedByLevel[i].index, stackFl);
                    }
                    addFloorPlan(split);
                }
            }
        }

        let bestLayout: SneakingSetupLayout = input.baselineLayout;
        let bestScore = baselineEval.score;
        let iterations = 0;
        let cancelled = false;
        const timeBudgetMs = context?.timeBudgetMs ?? 5_000;

        for (const plan of floorPlans) {
            if (context?.signal?.aborted) {
                cancelled = true;
                break;
            }
            if (nowMs() - startMs >= timeBudgetMs) {
                break;
            }
            iterations += 1;
            const candidate = optimizeEquipmentForFloors(input, plan, weapons, charms);
            const ev = evaluateSneakingSetup(input, candidate);
            if (ev.score > bestScore + Math.max(1, bestScore) * SCORE_EPSILON) {
                bestScore = ev.score;
                bestLayout = candidate;
            }
            context?.onProgress?.({
                evaluated: iterations,
                bestScore,
                elapsedMs: nowMs() - startMs,
                phase: 'floor-strategies',
            });
        }

        // Single-twin floor polish on the winning layout (in case moving 1 twin up/down a floor gains more).
        if (!cancelled && input.floorMode === 'auto' && input.objective !== 'door-break' && nowMs() - startMs < timeBudgetMs) {
            const bestFloors = new Map<number, number>();
            for (const a of bestLayout.assignments) bestFloors.set(a.twinIndex, a.floor);

            for (const twin of activeTwins) {
                if (context?.signal?.aborted) {
                    cancelled = true;
                    break;
                }
                if (nowMs() - startMs >= timeBudgetMs) break;
                const origFl = bestFloors.get(twin.index)!;
                let bestFl = origFl;
                for (const altFl of eligibleFloors.slice(0, 5)) {
                    if (altFl === origFl) continue;
                    bestFloors.set(twin.index, altFl);
                    iterations += 1;
                    const cand = optimizeEquipmentForFloors(input, bestFloors, weapons, charms);
                    const ev = evaluateSneakingSetup(input, cand);
                    if (ev.score > bestScore + Math.max(1, bestScore) * SCORE_EPSILON) {
                        bestScore = ev.score;
                        bestLayout = cand;
                        bestFl = altFl;
                    }
                }
                bestFloors.set(twin.index, bestFl);
            }
        }

        const stabilized = canonicalizeStayPutInstances(input, bestLayout);
        const finalEval = evaluateSneakingSetup(input, stabilized);

        return {
            solution: stabilized,
            score: finalEval.score,
            baselineScore: baselineEval.score,
            converged: !cancelled,
            iterations,
            elapsedMs: Math.max(0, nowMs() - startMs),
            cancelled,
        };
    }
}

export const sneakingSetupSolver = new SneakingSetupSolver();
registerCombinatorialSolver(sneakingSetupSolver);
