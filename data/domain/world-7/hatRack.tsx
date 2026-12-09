import { getCompanionActiveBonus } from "../companions";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import type { EventShop } from "../eventShop";
import type { Item } from "../items";
import type { Player } from "../player";
import type { Companion } from "../companions";
import type { MineheadCoreOutput } from "./minehead";
import type { SushiStation } from "./sushi";
import { TypeGenEnum } from "../enum/typeGenEnum";
import type { ArmourItemModel } from "../model/armourItemModel";
import type { ItemProperty } from "../equipment-effects";

export type HatRackItemBonus = { readonly effect: string; readonly value: number };

const emptyHatItemBonuses: readonly HatRackItemBonus[] = [];

export class HatRackHat {
    stored: boolean = false;

    constructor(public internalName: string, public name: string, public item: Item) {}
}

export interface HatRackContributionInputs {
    readonly companions: readonly Companion[];
    readonly eventShop: Readonly<EventShop>;
    readonly minehead: Readonly<MineheadCoreOutput>;
    readonly sushi: Readonly<SushiStation>;
}

export class HatRack extends Domain {
    hats: HatRackHat[] = [];
    private depositedHats: string[] = [];
    private unlockKillsLeft: (number | undefined)[] = [];
    private itemEffects = new Map<string, HatRackItemBonus[]>();
    private hatItemBonuses = new Map<string, readonly HatRackItemBonus[]>();
    private bonusMultiplier: number = 1;
    private calculatedBonuses = new Map<string, number>();

    getRawKeys(): RawData[] {
        return [
            { key: "Spelunk", perPlayer: false, default: [] },
            { key: "KLA_", perPlayer: true, default: [] },
        ];
    }

    init(allItems: Item[], _charCount: number) {
        this.hats = [];
        this.calculatedBonuses = new Map();
        this.itemEffects.clear();
        this.hatItemBonuses.clear();
        this.bonusMultiplier = 1;
        for (const item of allItems) {
            // Catalog eligibility uses the definition sentinel, not the recipe-derived Item level.
            if (item.type === "Premium Helmet" && item.typeGen === TypeGenEnum.aHelmetMTX
                && (item.data.item as ArmourItemModel).lvReqToCraft !== 69420) {
                this.hats.push(new HatRackHat(item.internalName, item.displayName, item));
            }
            const effects: HatRackItemBonus[] = [];
            for (const stoneName of ["UQ1val", "UQ2val"]) {
                const stat = item.itemStats.find(stat => stat.stoneName === stoneName);
                if (stat?.extra && stat.extra !== "0") {
                    // Preserve the definition label exactly, apart from the game's uppercase convention.
                    effects.push({ effect: stat.extra.toUpperCase(), value: stat.getValue() });
                }
            }
            effects.push(
                { effect: "Weapon Power", value: item.weaponPower },
                { effect: "STR", value: item.str },
                { effect: "AGI", value: item.agi },
                { effect: "WIS", value: item.wis },
                { effect: "LUK", value: item.luk },
                { effect: "Defence", value: item.defence },
            );
            this.itemEffects.set(item.internalName, effects);
        }
        return this;
    }

    parse(data: Map<string, any>): void {
        const hatRack = data.get(this.getDataKey()) as HatRack;
        const spelunk = data.get("Spelunk") as unknown[][];
        const depositedHats = spelunk[46];
        hatRack.depositedHats = Array.isArray(depositedHats) ? [...depositedHats] as string[] : [];
        const storedNames = new Set(hatRack.depositedHats);
        // Reset every catalog entry without sorting or deduplicating the bonus calculation's saved sequence.
        for (const hat of hatRack.hats) {
            hat.stored = storedNames.has(hat.internalName);
        }

        const charCount = Math.max(0, Math.trunc(Number(data.get("charCount")) || 0));
        hatRack.unlockKillsLeft = Array.from({ length: charCount }, (_, index) =>
            (data.get(`KLA_${index}`) as number[][])[50]?.[0]
        );
        // Parsed saves invalidate totals from the previous account state.
        hatRack.calculatedBonuses = new Map();
        hatRack.hatItemBonuses.clear();
        hatRack.bonusMultiplier = 1;
    }

    getDepositedHatCount(): number {
        return this.depositedHats.length;
    }

    getBonusMultiplier(): number {
        return this.bonusMultiplier;
    }

    getAccountBonuses(): ReadonlyMap<string, number> {
        return this.calculatedBonuses;
    }

    getHatItemBonuses(hat: HatRackHat): readonly HatRackItemBonus[] {
        return this.hatItemBonuses.get(hat.internalName) ?? emptyHatItemBonuses;
    }

    isUnlocked(player: Player): boolean {
        // This gate also controls replacement of the equipped premium hat.
        const killsLeft = this.unlockKillsLeft[player.playerID];
        return killsLeft !== undefined && killsLeft <= 0;
    }

    getBonus(effect: string, player: Player): number {
        if (!this.isUnlocked(player)) return 0;
        return this.calculatedBonuses.get(effect) ?? 0;
    }
    getProperty(property: ItemProperty, player: Player): number {
        // Keep the existing display key for the prepared weapon-power channel.
        return this.getBonus(property === "Weapon_Power" ? "Weapon Power" : property, player);
    }


    updateContributions(inputs: HatRackContributionInputs): void {
        const { companions, eventShop, minehead, sushi } = inputs;

        const multiplier = 1 + (
            this.depositedHats.length + (
                getCompanionActiveBonus(companions, 31) + 10 * Number(eventShop.isBonusOwned(30)) + (
                    minehead.getBonusFromIndex(21) + sushi.getBonusFromIndex(36)
                )
            )
        ) / 100;
        this.calculate(multiplier);
    }

    private calculate(multiplier: number): void {
        this.bonusMultiplier = multiplier;
        this.hatItemBonuses.clear();
        const bonuses = new Map<string, number>();
        // Match the game's per-hat, per-channel multiplication order for precision.
        for (const name of this.depositedHats) {
            let hatBonuses = this.hatItemBonuses.get(name);
            if (!hatBonuses) {
                const effects = this.itemEffects.get(name);
                if (!effects) {
                    console.log('Missing Hat Rack item definition', name);
                    continue;
                }
                hatBonuses = effects.map(({ effect, value }) => ({ effect, value: multiplier * value }));
                this.hatItemBonuses.set(name, hatBonuses);
            }
            for (const { effect, value } of hatBonuses) {
                bonuses.set(effect, (bonuses.get(effect) ?? 0) + value);
            }
        }
        this.calculatedBonuses = bonuses;
    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        hatRack: HatRack;
    }

    interface CapabilityMap {
        "hatRack.core": HatRack;
    }
}

export const hatRackCoreStep = defineStep({
    id: "hatRack.core",
    owner: "hatRack",
    requires: ["companions.parsed", "eventShop.parsed", "minehead.core", "sushi.core"],
    run: (hatRack, deps) => {
        hatRack.updateContributions({
            companions: deps.get("companions.parsed"),
            eventShop: deps.get("eventShop.parsed"),
            minehead: deps.get("minehead.core"),
            sushi: deps.get("sushi.core"),
        });
        return hatRack;
    },
});
