import type { Player } from '../player';
import type { Alchemy } from '../world-2/alchemy/alchemy';
import type { LegendTalents } from '../world-7/legendTalents';
import {
    Sneaking,
    SneakingTrinket,
    SneakingWeapon,
    type SneakingPlayer,
} from './sneaking';
import {
    calculateSneakingItemBaseStat,
    type SneakingFloorInput,
    type SneakingFloorMode,
    type SneakingPoolItem,
    type SneakingSetupLayout,
    type SneakingSetupObjective,
    type SneakingSetupSolverInput,
    type SneakingTwinAssignment,
    type SneakingTwinInput,
} from './sneakingSetupSolver';

// Inventory-only Gold passive charms must NEVER be equipped into Twin charm slots.
const GOLD_PASSIVE_CHARM_ITEM_IDS = new Set([9, 10, 11, 12, 18, 20, 21, 22, 23, 24]);

function computePermanentInventoryCharms(
    sneaking: Sneaking,
    legendCharmBonus: number,
): Record<number, number> {
    const bonuses: Record<number, number> = {};
    const stariteMultiplier = 1 + (sneaking.gemstones.find((g) => g.gemstoneIndex === 3)?.getBonus() ?? 0) / 100;

    for (const item of sneaking.inventory) {
        if (!(item instanceof SneakingTrinket)) continue;
        const id = item.data.itemId;
        if (!GOLD_PASSIVE_CHARM_ITEM_IDS.has(id)) continue;
        const raw = item.getBonus();
        if (raw <= (bonuses[id] ?? 0)) continue;
        bonuses[id] = raw * stariteMultiplier * (1 + legendCharmBonus / 100) * item.getSymbolMultiplier();
    }
    return bonuses;
}

/**
 * Builds a plain structured-cloneable input for the W6 Sneaking Ninja Twins Setup Solver
 * with zero formula drift against `SneakingPlayer.updateDetection` and `updateRates`.
 */
export function buildSneakingSetupSolverInput(
    theData: Map<string, unknown>,
    objective: SneakingSetupObjective,
    options?: {
        readonly floorMode?: SneakingFloorMode;
        readonly targetFloorIndex?: number | null;
    },
): SneakingSetupSolverInput | null {
    const sneaking = theData.get('sneaking') as Sneaking | undefined;
    const players = (theData.get('players') as Player[] | undefined) ?? [];
    const alchemy = theData.get('alchemy') as Alchemy | undefined;
    const legendTalents = theData.get('legendTalents') as LegendTalents | undefined;

    if (!sneaking || sneaking.players.length === 0) {
        return null;
    }

    const legendCharmBonus = legendTalents?.getBonusFromIndex(6) ?? 0;
    const goldCharms = computePermanentInventoryCharms(sneaking, legendCharmBonus);
    const goldScrollBonus = goldCharms[12] ?? 0;
    const goldQMarkBonus = goldCharms[24] ?? 0;
    const goldDaggerBonus = goldCharms[18] ?? 0;
    const goldSaiBonus = goldCharms[22] ?? 0;

    const wayOfHasteBonus = sneaking.sneakingUpgrades.find((u) => u.index === 4)?.getBonus() ?? 0;
    const mahjongBonus = sneaking.sneakingUpgrades.find((u) => u.index === 5)?.getBonus() ?? 0;
    const lootingAmbitionBonus = sneaking.sneakingUpgrades.find((u) => u.index === 14)?.getBonus() ?? 0;
    const thickSkinBonus = sneaking.sneakingUpgrades.find((u) => u.index === 15)?.getBonus() ?? 0;
    const funeralFlowerBonus = sneaking.sneakingUpgrades.find((u) => u.index === 21)?.getBonus() ?? 0;
    const trueBatteringBonus = sneaking.sneakingUpgrades.find((u) => u.index === 27)?.getBonus() ?? 0;
    const garnetGemBonus = sneaking.gemstones.find((g) => g.gemstoneIndex === 2)?.getBonus() ?? 0;

    const alchY8Bonus = alchemy?.getBubbleBonusForKey('Y8') ?? 0;
    const alch6UntieBonus = alchemy?.getVialBonusForKey('6Untie') ?? 0;
    const alchY9Active = alchemy?.getBubbleBonusForKey('Y9ACTIVE') ?? 0;
    const alchemyItemFindActiveMultiplier = 1 + Math.max(0, Math.min(100, 100 * (alchY9Active - 1))) / 100;

    const unlockedFloorCount = sneaking.getUnlockedFloors();
    const tiedFloors = new Set<number>();
    for (const p of sneaking.players) {
        if (p.tie.damageDone < p.tie.maxHP) {
            tiedFloors.add(p.floor);
        }
    }

    const floors: SneakingFloorInput[] = sneaking.floors.map((fl) => ({
        index: fl.index,
        unlocked: fl.index < unlockedFloorCount,
        remainingDoorHp: fl.remainingHP,
        maxDoorHp: fl.maxHP,
        detectionThreshold: fl.detectionThreshold,
        flowerStacks: fl.flowerStacks,
        baseJadePerAction: fl.jadePerAction,
        baseXpPerAction: fl.xpPerAction,
        hasTiedTwins: tiedFloors.has(fl.index),
    }));

    const itemPool: SneakingPoolItem[] = [];
    const twins: SneakingTwinInput[] = [];
    const baselineAssignments: SneakingTwinAssignment[] = [];

    const goldScrollFactor = 1 + goldScrollBonus / 100;

    // Collect equipped items and decompose each Twin's exact baseline multipliers.
    for (const ninja of sneaking.players) {
        const playerMeta = players.find((p) => p.playerID === ninja.index);
        const twinName = playerMeta?.playerName ?? `Twin ${ninja.index + 1}`;
        const tied = ninja.tie.damageDone < ninja.tie.maxHP;

        let currentWeaponId: string | null = null;
        if (ninja.equipment.weapon instanceof SneakingWeapon) {
            const w = ninja.equipment.weapon;
            currentWeaponId = `p${ninja.index}:w`;
            itemPool.push({
                instanceId: currentWeaponId,
                category: 'weapon',
                internalId: w.data.internalId,
                name: w.data.name,
                itemId: w.data.itemId,
                level: w.level,
                x1: w.data.x1,
                x3: 0,
                baseStat: calculateSneakingItemBaseStat('weapon', w.data.itemId, w.level, w.data.x1, 0),
                currentTwinIndex: ninja.index,
                currentSlot: 'weapon',
            });
        }

        let currentCharm1Id: string | null = null;
        const charm1SymbolLevel = ninja.charm1SymbolLevel;
        if (ninja.equipment.Trinket1 instanceof SneakingTrinket) {
            const c = ninja.equipment.Trinket1;
            if (!GOLD_PASSIVE_CHARM_ITEM_IDS.has(c.data.itemId)) {
                currentCharm1Id = `p${ninja.index}:c1`;
                itemPool.push({
                    instanceId: currentCharm1Id,
                    category: 'charm',
                    internalId: c.data.internalId,
                    name: c.data.name,
                    itemId: c.data.itemId,
                    level: c.level,
                    x1: c.data.x1,
                    x3: c.data.x3,
                    baseStat: c.getBonus(),
                    currentTwinIndex: ninja.index,
                    currentSlot: 'charm1',
                });
            }
        }

        let currentCharm2Id: string | null = null;
        const charm2SymbolLevel = ninja.charm2SymbolLevel;
        if (ninja.equipment.Trinket2 instanceof SneakingTrinket) {
            const c = ninja.equipment.Trinket2;
            if (!GOLD_PASSIVE_CHARM_ITEM_IDS.has(c.data.itemId)) {
                currentCharm2Id = `p${ninja.index}:c2`;
                itemPool.push({
                    instanceId: currentCharm2Id,
                    category: 'charm',
                    internalId: c.data.internalId,
                    name: c.data.name,
                    itemId: c.data.itemId,
                    level: c.level,
                    x1: c.data.x1,
                    x3: c.data.x3,
                    baseStat: c.getBonus(),
                    currentTwinIndex: ninja.index,
                    currentSlot: 'charm2',
                });
            }
        }

        // Exact decomposition of current stealth, jade, and XP multipliers so baseline evaluation has zero drift.
        const currentFloor = sneaking.floors[ninja.floor];
        const isSoloNow = sneaking.players.filter((o) => o.floor === ninja.floor).length === 1;
        let floorMateMultNow = 1;
        for (const other of sneaking.players) {
            if (other !== ninja && other.floor === ninja.floor) {
                floorMateMultNow += other.smokeBombBonus / 100 + other.lotusFlowerBonus / 100;
            }
        }
        const curCharmTotals = getCurrentCharmBonuses(ninja, goldScrollFactor);
        const curStealthDynamic = floorMateMultNow
            * (1 + curCharmTotals.scrollOfPower / 100)
            * (1 + curCharmTotals.silkVeil / 100)
            * (1 + curCharmTotals.rosaries / 100)
            * (1 + ((currentFloor?.flowerStacks ?? 0) * funeralFlowerBonus) / 100);
        const baseStealthWithoutCharmsOrFloor = curStealthDynamic > 0 ? ninja.stealth / curStealthDynamic : ninja.stealth;

        const soloMultNow = isSoloNow ? 3 : 1;
        const shinySmokeNow = curCharmTotals.shinySmoke * (ninja.detectionChance === 0 ? 2 : 1);
        const curJadeDynamic = (currentFloor?.jadePerAction ?? 0)
            * (1 + ((curCharmTotals.greenBelt + curCharmTotals.blackBelt) * soloMultNow) / 100)
            * (1 + (shinySmokeNow + curCharmTotals.scrollOfPower + curCharmTotals.goodieBag) / 100);
        let baseJadeMultiWithoutCharms = 0;
        if (curJadeDynamic > 0) {
            baseJadeMultiWithoutCharms = ninja.jadePerAction / curJadeDynamic;
        } else {
            // Reconstruct from breakdown pools when Twin is on Floor 0 (where floor.jadePerAction === 0).
            let product = 1;
            for (const pool of ninja.jadeGainBreakdown.pools) {
                if (pool.id.endsWith('.base')) continue;
                const filtered = pool.contributors.filter(
                    (c) => !c.id.endsWith('.belts') && !c.id.endsWith('.charms'),
                );
                if (pool.kind === 'multiply') {
                    for (const c of filtered) product *= c.currentValue;
                } else if (pool.kind === 'addPercent') {
                    const sumPct = filtered.reduce((s, c) => s + c.currentValue, 0);
                    product *= 1 + sumPct / 100;
                }
            }
            baseJadeMultiWithoutCharms = product;
        }

        const curXpCharmFactor = (1 + ((curCharmTotals.blueBelt + curCharmTotals.blackBelt) * soloMultNow + curCharmTotals.strangeComb + curCharmTotals.scrollOfPower) / 100);
        const curMeteoriteFactor = Math.max(0, 1 - 100 * curCharmTotals.meteorite);
        let baseXpMultiWithoutCharms = 0;
        if (currentFloor && currentFloor.xpPerAction > 0 && curXpCharmFactor > 0 && curMeteoriteFactor > 0) {
            baseXpMultiWithoutCharms = ninja.xpPerAction / (currentFloor.xpPerAction * curXpCharmFactor * curMeteoriteFactor);
        } else {
            // Reconstruct from breakdown pools if Meteorite zeroed xpPerAction or floor base XP is 0.
            let product = 1;
            for (const pool of ninja.sneakingExpBreakdown.pools) {
                if (pool.id.endsWith('.base')) continue;
                for (const c of pool.contributors) {
                    if (c.id.endsWith('.charms') || c.id.endsWith('.meteorite')) continue;
                    if (pool.kind === 'multiply') product *= c.currentValue;
                }
                if (pool.kind === 'addPercent') {
                    const sumPct = pool.contributors
                        .filter((c) => !c.id.endsWith('.charms') && !c.id.endsWith('.meteorite'))
                        .reduce((s, c) => s + c.currentValue, 0);
                    product *= 1 + sumPct / 100;
                }
            }
            baseXpMultiWithoutCharms = product;
        }

        const doorDamageMultiplier = (1 + mahjongBonus / 100)
            * (1 + (goldSaiBonus * Math.floor(ninja.level / 10)) / 100)
            * (1 + goldDaggerBonus / 100)
            * (1 + alchY8Bonus / 100)
            * (1 + garnetGemBonus / 100)
            * (1 + trueBatteringBonus / 100);
        const untieMultiplier = (1 + mahjongBonus / 100) * (1 + alch6UntieBonus / 100);

        twins.push({
            index: ninja.index,
            name: twinName,
            sneakingLevel: ninja.level,
            tied,
            currentFloor: ninja.floor,
            currentWeaponId,
            currentCharm1Id,
            currentCharm2Id,
            charm1SymbolLevel,
            charm2SymbolLevel,
            baseStealthWithoutCharmsOrFloor,
            baseJadeMultiWithoutCharms,
            baseXpMultiWithoutCharms,
            doorDamageMultiplier,
            untieMultiplier,
        });

        baselineAssignments.push({
            twinIndex: ninja.index,
            floor: ninja.floor,
            weaponId: currentWeaponId,
            charm1Id: currentCharm1Id,
            charm2Id: currentCharm2Id,
        });
    }

    // Add equippable weapons & non-Gold charms from Sneaking inventory.
    sneaking.inventory.forEach((item, invIdx) => {
        if (item instanceof SneakingWeapon) {
            itemPool.push({
                instanceId: `inv:${invIdx}`,
                category: 'weapon',
                internalId: item.data.internalId,
                name: item.data.name,
                itemId: item.data.itemId,
                level: item.level,
                x1: item.data.x1,
                x3: 0,
                baseStat: calculateSneakingItemBaseStat('weapon', item.data.itemId, item.level, item.data.x1, 0),
                currentTwinIndex: null,
                currentSlot: 'inventory',
            });
        } else if (item instanceof SneakingTrinket && !GOLD_PASSIVE_CHARM_ITEM_IDS.has(item.data.itemId)) {
            itemPool.push({
                instanceId: `inv:${invIdx}`,
                category: 'charm',
                internalId: item.data.internalId,
                name: item.data.name,
                itemId: item.data.itemId,
                level: item.level,
                x1: item.data.x1,
                x3: item.data.x3,
                baseStat: item.getBonus(),
                currentTwinIndex: null,
                currentSlot: 'inventory',
            });
        }
    });

    const baselineLayout: SneakingSetupLayout = { assignments: baselineAssignments };

    return {
        objective,
        floorMode: options?.floorMode ?? 'auto',
        targetFloorIndex: options?.targetFloorIndex ?? null,
        goldScrollBonus,
        goldQMarkBonus,
        wayOfHasteBonus,
        thickSkinBonus,
        funeralFlowerBonus,
        lootingAmbitionBonus,
        alchemyItemFindActiveMultiplier,
        floors,
        twins,
        itemPool,
        baselineLayout,
    };
}

function getCurrentCharmBonuses(ninja: SneakingPlayer, goldScrollFactor: number) {
    const totals = {
        strangeComb: 0,
        silkVeil: 0,
        meteorite: 0,
        shinySmoke: 0,
        scrollOfPower: 0,
        blueBelt: 0,
        greenBelt: 0,
        goodieBag: 0,
        rosaries: 0,
        blackBelt: 0,
    };
    for (const c of [ninja.equipment.Trinket1, ninja.equipment.Trinket2]) {
        if (!c) continue;
        const bonus = c.getBonus() * goldScrollFactor * c.getSymbolMultiplier();
        switch (c.data.itemId) {
            case 3: totals.strangeComb += bonus; break;
            case 4: totals.silkVeil += bonus; break;
            case 5: totals.meteorite += bonus; break;
            case 6: totals.shinySmoke += bonus; break;
            case 7: totals.scrollOfPower += bonus; break;
            case 13: totals.blueBelt += bonus; break;
            case 14: totals.greenBelt += bonus; break;
            case 15: totals.goodieBag += bonus; break;
            case 17: totals.rosaries += bonus; break;
            case 19: totals.blackBelt += bonus; break;
        }
    }
    return totals;
}
