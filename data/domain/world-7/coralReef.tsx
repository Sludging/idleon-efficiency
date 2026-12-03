import { Alchemy } from "../world-2/alchemy/alchemy";
import { Arcade } from "../world-2/arcade";
import { Domain, RawData } from "../base/domain";
import type { ImageData } from "../imageData";
import { Card } from "../cards";
import { Companion, getCompanionActiveBonus } from "../companions";
import { CoralReefUpgradeBase, initCoralReefUpgradeRepo } from "../data/CoralReefUpgradeRepo";
import { EventShop } from "../eventShop";
import { GemStore } from "../gemPurchases";
import { Item } from "../items";
import { CoralReefUpgradeModel } from "../model/coralReefUpgradeModel";
import { number2letter } from "../../utility";
import { PlayerStatues } from "../world-1/statues";
import { getStampBonusForKey, Stamp } from "../world-1/stamps";
import { KillRoy } from "../world-2/killroy";
import { Sneaking } from "../world-6/sneaking";
import { Clamworks } from "./clamworks";
import { CoralKid } from "./coralKid";
import { DancingCoral } from "./dancingCoral";
import { Menagerie } from "../menagerie";
import { LegendTalents } from "./legendTalents";
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "../base/statBreakdown";

export class CoralReefUpgrade {
    level: number = 0;
    unlocked: boolean = false;
    private maximumLevelBonus: number = 0;

    constructor(public index: number, public data: CoralReefUpgradeModel) { }

    static fromBase(data: CoralReefUpgradeBase[]) {
        return data.map(d => new CoralReefUpgrade(d.index, d.data));
    }

    getUpgradeCost(): number {
        return this.data.x1 * Math.pow(this.data.x2, this.level);
    }

    updateMaximumLevelBonus(pillarCoralUnlockOwned: boolean): void {
        // The Pillar Coral Reef gains three maximum levels from its Menagerie unlock.
        // The game applies this increase only when its base maximum is 12.
        this.maximumLevelBonus = this.index === 3 && this.data.x0 === 12 && pillarCoralUnlockOwned ? 3 : 0;
    }

    getMaxLevel(): number {
        return this.data.x0 + this.maximumLevelBonus;
    }

    isMaxed(): boolean {
        const maxLevel = this.getMaxLevel();
        return maxLevel !== undefined && this.level >= maxLevel;
    }

    getNextLevelCost(): number {
        if (this.level >= this.getMaxLevel()) {
            return 0;
        }

        return Math.ceil(this.getUpgradeCost());
    }

    getImageData = (): ImageData => ({
        location: `Reef${number2letter(this.index + 26)}${this.level > 0 ? '1' : '0'}`,
        width: 37,
        height: 65,
    })

    getBonusText(): string {
        switch (this.index) {
            case 0:
                return this.data.desc.replace("{", (this.level * 10).toString());
            case 4:
                return this.data.desc.replace("{", (this.level * 3).toString()).replace("}", (this.level * 10).toString());
            default:
                return this.data.desc;
        }
    }
}

export class CoralReef extends Domain {
    upgrades: CoralReefUpgrade[] = [];
    dailyCoralGains: number = 0;
    dailyCoralGainBreakdown: StatBreakdown = createStatBreakdown({
        id: 'coralReef.dailyGain',
        name: 'Daily Reef Coral',
        format: 'number',
        suffix: ' / day',
        pools: [],
    });
    ownedCoral: number = 0;
    static getCoralImageData = (): ImageData => ({
        location: "Coral0_x1",
        width: 36,
        height: 36,
    })

    getRawKeys(): RawData[] {
        return [
            { key: "Spelunk", perPlayer: false, default: [] }
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.upgrades = CoralReefUpgrade.fromBase(initCoralReefUpgradeRepo());
        return this;
    }

    parse(data: Map<string, any>): void {
        const coralReef = data.get(this.getDataKey()) as CoralReef;
        const spelunkingData = data.get("Spelunk") as any[][];

        const coralReefUnlocked = (spelunkingData[12] || []) as number[];
        const coralReefLevels = (spelunkingData[13] || []) as number[];

        coralReef.upgrades.forEach(upgrade => {
            upgrade.level = coralReefLevels[upgrade.index] || 0;
            upgrade.unlocked = (coralReefUnlocked[upgrade.index] || 0) == 1;
        });

        const spelunkCurrencies = spelunkingData[4] as number[];

        coralReef.ownedCoral = spelunkCurrencies[5];
    }
    updateMaximumLevels(pillarCoralUnlockOwned: boolean): void {
        this.upgrades.forEach(upgrade => upgrade.updateMaximumLevelBonus(pillarCoralUnlockOwned));
    }

    getTotalUpgradeLevels(): number {
        return this.upgrades.reduce((total, upgrade) => total + upgrade.level, 0);
    }

    canAffordUpgrade(index: number): boolean {
        const upgrade = this.upgrades.find(upgrade => upgrade.index === index);

        if (!upgrade || !upgrade.unlocked || upgrade.isMaxed()) {
            return false;
        }

        const nextLevelCost = upgrade.getNextLevelCost();

        return (nextLevelCost == 0 || this.ownedCoral >= nextLevelCost)
    }

    getDaysUntilNextLevel(index: number): number | undefined {
        const upgrade = this.upgrades.find(upgrade => upgrade.index === index);
        if (!upgrade || !upgrade.unlocked || upgrade.isMaxed() || this.dailyCoralGains <= 0) {
            return undefined;
        }

        const nextLevelCost = upgrade.getNextLevelCost();
        return Math.ceil(Math.max(0, nextLevelCost - this.ownedCoral) / this.dailyCoralGains);
    }

    getBonusTextFromIndex(index: number): string {
        return this.upgrades.find(upgrade => upgrade.index == index)?.getBonusText() || "";
    }

    getBonusNextlevelCost(index: number): number {
        return this.upgrades.find(upgrade => upgrade.index == index)?.getUpgradeCost() || 0;
    }
}

export const updateCoralReefMaximumLevels = (data: Map<string, any>): void => {
    const coralReef = data.get("coralReef") as CoralReef;
    const menagerie = data.get("menagerie") as Menagerie;

    coralReef.updateMaximumLevels(menagerie.getUnlocks()[9].owned);
};

export const updateCoralReefDailyGain = (data: Map<string, any>) => {
    const coralReef = data.get("coralReef") as CoralReef;
    const companions = data.get("companions") as Companion[];
    const eventShop = data.get("eventShop") as EventShop;
    const gemStore = data.get("gems") as GemStore;
    const coralKid = data.get("coralKid") as CoralKid;
    const dancingCoral = data.get("dancingCoral") as DancingCoral;
    const clamworks = data.get("clamworks") as Clamworks;
    const killRoy = data.get("killroy") as KillRoy;
    const stamps = data.get("stamps") as Stamp[][];
    const alchemy = data.get("alchemy") as Alchemy;
    const legendTalents = data.get("legendTalents") as LegendTalents;
    const arcade = data.get("arcade") as Arcade;
    const sneaking = data.get("sneaking") as Sneaking;
    const cards = data.get("cards") as Card[];
    const statues = data.get("statues") as PlayerStatues[];

    // Multiplicative bonuses
    const companion40 = companions.find(c => c.id === 40)!;
    const companionBonus40 = 1 + getCompanionActiveBonus(companions, 40);
    const eventShop25 = eventShop.bonuses.find(b => b.index === 25)!;
    const eventShopBonus25 = 1 + (eventShop.isBonusOwned(25) ? 0.3 : 0);
    const gemPurchase41 = gemStore.purchases.find(purchase => purchase.no == 41)!;
    const gemShopBonus41 = 1 + 20 * gemPurchase41.pucrhased / 100;

    const dancingCoral0 = dancingCoral.bonuses.find(u => u.index === 0)!;
    const legendTalent0 = legendTalents.talents.find(t => t.index === 0)!;
    const jadeUpgrade43 = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 43)!;
    const demonblubCard = cards.find(card => card.id == "w7a9")!;
    const statue31 = statues[0].statues[31];

    coralReef.dailyCoralGainBreakdown = createStatBreakdown({
        id: 'coralReef.dailyGain',
        name: 'Daily Reef Coral',
        format: 'number',
        suffix: ' / day',
        pools: [
            {
                id: 'coralReef.base',
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor('coralReef.base10', 'Base Daily Coral', 10, { maxed: true })],
            },
            {
                id: 'coralReef.multipliers',
                label: 'Multipliers',
                kind: 'multiply',
                contributors: [
                    multiplierContributor('coralReef.companion40', `Companion — ${companion40.name}`, companionBonus40, { sourceDomain: 'companions' }),
                    multiplierContributor('coralReef.eventShop25', `Event Shop — ${eventShop25.data.name}`, eventShopBonus25, { sourceDomain: 'eventShop' }),
                    multiplierContributor('coralReef.gemShop41', `Gem Shop — ${gemPurchase41.mtxName}`, gemShopBonus41, { sourceDomain: 'gemShop' }),
                ],
            },
            {
                id: 'coralReef.additive',
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'factor',
                reductionOrder: 'right',
                contributors: [
                    percentContributor('coralReef.coralKid5', 'Coral Kid — Daily Reef Coral', coralKid.getBonusFromIndex(5), { sourceDomain: 'coralKid' }),
                    percentContributor('coralReef.dancingCoral0', `Dancing Coral — ${dancingCoral0.data.name}`, dancingCoral.getBonusFromIndex(0), { sourceDomain: 'dancingCoral' }),
                    percentContributor('coralReef.clamworks5', 'Clamworks — Daily Reef Coral', clamworks.isBonusUnlocked(5) ? 20 : 0, { sourceDomain: 'clamworks' }),
                    percentContributor('coralReef.killroy', 'Killroy — Daily Reef Coral', killRoy.dailyCoralReefGains, { sourceDomain: 'killroy' }),
                    percentContributor('coralReef.stamp', 'Stamp — Corale Stamp', getStampBonusForKey(stamps, "corale"), { sourceDomain: 'stamps' }),
                    percentContributor('coralReef.vial', 'Alchemy Vial — Reef Coral', alchemy.getVialBonusForKey("7corale"), { sourceDomain: 'alchemy' }),
                    percentContributor('coralReef.legendTalent0', `Legend Talent — ${legendTalent0.data.name}`, legendTalents.getBonusFromIndex(0), { sourceDomain: 'legendTalents' }),
                    percentContributor('coralReef.arcade57', 'Arcade — Daily Reef Coral', arcade.bonuses.find(bonus => bonus.index == 57)!.getBonus(), { sourceDomain: 'arcade' }),
                    percentContributor('coralReef.jade43', `Sneaking Emporium — ${jadeUpgrade43.data.name}`, jadeUpgrade43.purchased ? 20 : 0, { sourceDomain: 'sneaking' }),
                    percentContributor('coralReef.card', `Card — ${demonblubCard.displayName}`, Math.min(15, demonblubCard.getBonus()), { sourceDomain: 'cards', cap: 15 }),
                    percentContributor('coralReef.statue31', `Statue — ${statue31.displayName}`, statue31.getBonus(), { sourceDomain: 'statues' }),
                ],
            },
        ],
    });
    coralReef.dailyCoralGains = coralReef.dailyCoralGainBreakdown.value;

    return coralReef;
}