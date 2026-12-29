import { letterToNumber, nFormatter } from "../../utility";
import { SkillsIndex } from "../SkillsIndex";
import { AlchemyConst, CauldronIndex } from "../world-2/alchemy/alchemy";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    sumContributors,
    type ContributionPool,
    type StatBreakdown,
} from "../base/statBreakdown";
import { initJadeUpgradeRepo } from "../data/JadeUpgradeRepo";
import { BaseNinjaItemBase, initNinjaItemRepo } from "../data/NinjaItemRepo";
import { NinjaUpgradeBase, initNinjaUpgradeRepo } from "../data/NinjaUpgradeRepo";
import { initNinjaFloorRepo, NinjaFloorBase } from "../data/NinjaFloorRepo";
import { initRandoListRepo, RandoListBase } from "../data/RandoListRepo";
import { NinjaFloorModel } from "../model/ninjaFloorModel";
import { NinjaItemTypeEnum } from "../enum/ninjaItemTypeEnum";
import { ImageData } from "../imageData";
import { Food, Item, initAllItems } from "../items";
import { JadeUpgradeModel } from "../model/jadeUpgradeModel";
import { NinjaPristineCharmModel } from '../model/ninjaPristineCharmModel';
import { NinjaUpgradeModel } from "../model/ninjaUpgradeModel";
import { NinjaItemModel } from '../model/ninjaItemModel';
import { NinjaWeaponModel } from '../model/ninjaWeaponModel';
import { NinjaTrinketModel } from '../model/ninjaTrinketModel';
import { BaseNinjaItemModel } from "../model/baseNinjaItemModel";
import type { SkillMastery } from "../world-4/rift";
import { getStampBonusForKey, type Stamp } from "../world-1/stamps";
import { CropScientistBonusText } from "./farming";
import { TotalizerBonus } from "../world-3/worship";
import { getCompanionActiveBonus } from "../companions";
import { Player } from "../player";

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        sneaking: Sneaking;
    }
    interface CapabilityMap {
        "sneaking.progression": Sneaking;
        "sneaking.core": Sneaking;
        "sneaking.gemstones": Sneaking;
        "sneaking.ninjas": Sneaking;
        "sneaking.omnijade": Sneaking;
        "sneaking.rates": Sneaking;
    }
}
import { Talent } from "../talents";

export enum SneakingActivity {
    Sneaking = "Sneaking",
    Breaching = "Breaching",
    Untying = "Untying",
    Tied = "Tied",
    KnockedOut = "Knocked Out",
}

export enum SneakinWeaponType {
    Nunchaku = 1,
    Gloves = 0,
    Kunai = 2
}

const sneakingStaticLists = initRandoListRepo().filter(base => base.index == 101 || base.index == 102);

export const TiedPlayersHP = [
    0,
    10,
    60,
    750,
    3000,
    17000,
    80000,
    500000,
    1500000,
    7000000,
    30000000,
    200000000
]


export interface SneakingTie {
    damageDone: number,
    maxHP: number
}

export class SneakingItem {
    constructor(public index: number, public data: BaseNinjaItemModel, public level: number = 0) { }

    getImageData = (): ImageData => {
        return {
            location: `${this.data.internalId}`,
            height: 60,
            width: 60
        }
    }

    getDisplayText = (): string => {
        return "";
    }

    static fromBase(baseItem: BaseNinjaItemBase | undefined, level: number = 0): SneakingItem | undefined {
        if (baseItem) {
            if (baseItem.data.internalId == "Blank") {
                return undefined;
            }
            switch (baseItem.data.itemType) {
                case NinjaItemTypeEnum.Item:
                    return new SneakingHat(baseItem.index, baseItem.data as NinjaItemModel, level);
                case NinjaItemTypeEnum.Weapon:
                    return new SneakingWeapon(baseItem.index, baseItem.data as NinjaWeaponModel, level);
                case NinjaItemTypeEnum.Trinket:
                    return new SneakingTrinket(baseItem.index, baseItem.data as NinjaTrinketModel, level);
                case NinjaItemTypeEnum.PristineCharm:
                    return new SneakingPristineCharm(baseItem.index, baseItem.data as NinjaPristineCharmModel, level);
                case NinjaItemTypeEnum.Gemstone:
                    return SneakingGemstone.fromBase(baseItem);
                default:
                    return undefined;
            }
        } else {
            return undefined;
        }
    }
}

export class SneakingHat extends SneakingItem {
    constructor(public index: number, public data: NinjaItemModel, level: number = 0) {
        super(index, data, level);
    }

    override getDisplayText = (): string => {
        return this.data.desc;
    }
}

export class SneakingWeapon extends SneakingItem {
    constructor(public index: number, public data: NinjaWeaponModel, level: number) {
        super(index, data, level);
    }

    override getDisplayText = (): string => {
        return `Base Damage: ${nFormatter(this.getBaseDamage())}`;
    }

    getBaseDamage = (): number => {
        return this.data.x1 * Math.pow(1.23, this.level) * Math.pow(0.92, Math.max(0, this.level - 80)) * Math.pow(0.94, Math.max(0, this.level - 110));
    }
}

export class SneakingTrinket extends SneakingItem {
    symbolLevel: number = 0;
    // Each symbol slot level adds 50 percentage points to its charm bonus.

    getSymbolMultiplier = (): number => 1 + 50 * this.symbolLevel / 100;
    constructor(public index: number, public data: NinjaTrinketModel, level: number) {
        super(index, data, level);
    }

    override getDisplayText = (): string => {
        if (this.data.bonus.indexOf('{') > -1) {
            return this.data.bonus.replace(/{/, nFormatter(this.getBonus()));
        } else {
            return this.data.bonus.replace(/}/, nFormatter(1 + this.getBonus() / 100));
        }
    }

    getBonus = (): number => {
        const initialBonus = Math.min(this.data.x1 + this.data.x3 * (this.level / (this.level + 50)), this.data.x3);
        const highLevelBonus = Math.min(this.data.x3 * (this.level / (this.level + 900)), this.data.x3);
        return initialBonus + highLevelBonus;
    }
}

export class SneakingPristineCharm extends SneakingItem {
    constructor(public index: number, public data: NinjaPristineCharmModel, level: number = 0) {
        super(index, data, level);
    }

    override getDisplayText = (): string => {
        if (this.data.bonus.indexOf('{') > -1) {
            return this.data.desc.replace("Click it there to see its bonus.", this.data.bonus.replace(/{/, this.data.x1.toString()));
        } else {
            return this.data.desc.replace("Click it there to see its bonus.", this.data.bonus.replace(/}/, (1 + this.data.x1 / 100).toString()));
        }
    }
}

export class SneakingMasteryReward {
    earned: boolean = false;

    constructor(
        public index: number,
        public requiredMastery: number,
        public description: string,
        public bonusDescription: string | undefined
    ) { }

    update(completedMasteries: number): void {
        this.earned = completedMasteries >= this.requiredMastery;
    }

    static fromBase(base: RandoListBase, index: number): SneakingMasteryReward {
        const [description, bonusDescription] = base.data.elements[index].split("{");
        return new SneakingMasteryReward(index, index + 1, description, bonusDescription);
    }
}

export class SneakingGemstone extends SneakingItem {
    quantity: number = 0;
    discovered: boolean = false;
    private moissaniteBonus: number = 0;
    private talentMultiplier: number = 1;
    readonly gemstoneIndex: number;
    readonly description: string;

    constructor(index: number, public data: NinjaTrinketModel) {
        super(index, data);
        this.gemstoneIndex = Number(data.internalId.slice("NjGem".length));
        this.description = sneakingStaticLists.find(base => base.index == 102)!.data.elements[this.gemstoneIndex];
    }

    override getImageData = (): ImageData => ({
        location: this.data.internalId,
        width: 56,
        height: 56
    });

    parse(quantity: number | string | undefined, discoveries: readonly string[]): void {
        this.quantity = Number(quantity ?? 0);
        this.discovered = discoveries.includes(this.data.internalId);
        this.moissaniteBonus = 0;
        this.talentMultiplier = 1;
    }

    update(moissaniteBonus: number, talentEffect: number): void {
        this.moissaniteBonus = moissaniteBonus;
        this.talentMultiplier = Math.max(1, talentEffect);
    }

    private calculateBonus(saturation: number): number {
        const bonus = this.data.x1 + this.data.x3 * saturation;
        if (this.gemstoneIndex == 5) {
            return bonus;
        }
        return bonus * (1 + this.moissaniteBonus / 100) * this.talentMultiplier;
    }

    getBonus = (): number => {
        if (this.quantity <= 0.5) {
            return 0;
        }
        return this.calculateBonus(this.quantity / (1000 + this.quantity));
    }

    // The limit keeps the current Moissanite and talent inputs fixed.
    getBonusLimit = (): number => this.calculateBonus(1);

    private calculateUpgradeDiscountPercent(bonus: number): number {
        return 100 * (1 - 1 / (1 + bonus / 100));
    }

    getUpgradeDiscountPercent = (): number => this.calculateUpgradeDiscountPercent(this.getBonus());

    getUpgradeDiscountLimitPercent = (): number => this.calculateUpgradeDiscountPercent(this.getBonusLimit());

    static fromBase(base: BaseNinjaItemBase): SneakingGemstone {
        return new SneakingGemstone(base.index, base.data as NinjaTrinketModel);
    }
}

export class SneakingFloor {
    damageDone: number = 0;
    maxHP: number = 0;
    remainingHP: number = 0;
    flowerStacks: number = 0;
    detectionThreshold: number = 0;
    jadePerAction: number = 0;
    xpPerAction: number = 0;

    constructor(public index: number, public data: NinjaFloorModel) { }

    parse(damageDone: number | string | undefined, flowerStacks: number | string | undefined): void {
        this.damageDone = Number(damageDone ?? 0);
        this.flowerStacks = Number(flowerStacks ?? 0);
        this.maxHP = 0;
        this.remainingHP = 0;
        this.detectionThreshold = 0;
        this.jadePerAction = 0;
        this.xpPerAction = 0;
    }

    update(maxHP: number, detectionThreshold: number, jadePerAction: number = this.data.baseJadePerAction, xpPerAction: number = this.data.baseXpPerAction): void {
        this.maxHP = maxHP;
        this.remainingHP = Math.max(0, maxHP - this.damageDone);
        this.detectionThreshold = detectionThreshold;
        this.jadePerAction = jadePerAction;
        this.xpPerAction = xpPerAction;
    }

    static fromBase(base: NinjaFloorBase): SneakingFloor {
        return new SneakingFloor(base.data.floorIndex, base.data);
    }
}

export class SneakingDailyCharmRolls {
    readonly pristineRollLimit: number = 120;
    readonly symbolRollLimit: number = 75;
    used: number = 0;
    pristineRemaining: number = this.pristineRollLimit;
    symbolRemaining: number = this.symbolRollLimit;
    symbolsUnlocked: boolean = false;

    parse(used: number | string | undefined): void {
        this.used = Number(used ?? 0);
        this.pristineRemaining = this.pristineRollLimit;
        this.symbolRemaining = this.symbolRollLimit;
        this.symbolsUnlocked = false;
    }

    update(symbolKnowledgeBonus: number): void {
        this.pristineRemaining = Math.max(0, this.pristineRollLimit - this.used);
        this.symbolRemaining = Math.max(0, this.symbolRollLimit - this.used);
        this.symbolsUnlocked = symbolKnowledgeBonus > 0;
    }
}

export class PlayerEquipment {
    constructor(public hat: SneakingItem | undefined, public weapon: SneakingWeapon | undefined, public Trinket1: SneakingTrinket | undefined, public Trinket2: SneakingTrinket | undefined) { }
}

interface SneakingStealthInputs {
    farmingMultiplier: number;
    compassBonus: number;
    gambitBonus: number;
    goldBeadsBonus: number;
    alchemyAndStarSignBonus: number;
    statueBonus: number;
    cardBonus: number;
    achievementBonus: number;
    aquamarineBonus: number;
    ballotBonus: number;
    lampBonus: number;
    wellMultiplier: number;
    wayOfStealthBonus: number;
    funeralFlowerBonus: number;
    fractalStealthUnlocked: boolean;
    emperorBonus: number;
    oreMunch22Bonus: number;
    sushiBonus: number;
    jellyBonus: number;
    sneakierStealthBonus: number;
    companionBonus: number;
}

interface SneakingJadeInputs {
    currencyConduitBonus: number;
    gem10Purchases: number;
    monumentWisdom2: number;
    pristine13Bonus: number;
    nl28Bonus: number;
    goldCoinBonus: number;
    killroy2Bonus: number;
    vialJadeBonus: number;
    mealJadeBonus: number;
    cardW6b4Bonus: number;
    slab4Bonus: number;
    stampJadeBonus: number;
    cropSc2Bonus: number;
    summoningWin1Bonus: number;
    msa7Bonus: number;
    sigil23Bonus: number;
    arcade35Bonus: number;
    vault81Bonus: number;
    starSign75Bonus: number;
    w6Merit3Bonus: number;
    riftSkill16Bonus: number;
    compass41Bonus: number;
    companion163Bonus: number;
    achieve366Bonus: number;
    achieve369Bonus: number;
    achieve367Bonus: number;
    gemstone1Bonus: number;
    meritocracy6Bonus: number;
    exotic58Bonus: number;
    goldEnvelopeBonus: number;
}

interface SneakingExpInputs {
    allSkillXpMulti: number;
    nl2Bonus: number;
    nl19Bonus: number;
    arcade52Bonus: number;
    goldEyeBonus: number;
    compass49Bonus: number;
    gemstone4Bonus: number;
    vialExpBonus: number;
    mealExpBonus: number;
    riftSkill16ExpBonus: number;
    pristine7Bonus: number;
    cardW6a4Bonus: number;
    mainframe16Bonus: number;
    stampExpBonus: number;
    starSign74Bonus: number;
    guild14Bonus: number;
    talent431PrimaryBonus: number;
    achieve370Bonus: number;
    votes25Bonus: number;
    vault82Bonus: number;
    summoningWin6Bonus: number;
    companion163Bonus: number;
    talent431SecondaryBonus: number;
}

export class SneakingPlayer {
    activity: SneakingActivity = SneakingActivity.Tied;
    equipment: PlayerEquipment = new PlayerEquipment(undefined, undefined, undefined, undefined);
    // The action timer is based on this, action time - time past will tell you how long till next action calculation.
    timePast: number = 0;
    stealth: number = 0;
    detectionChance: number = 0;
    jadePerAction: number = 0;
    xpPerAction: number = 0;
    charm1SymbolLevel: number = 0;
    charm2SymbolLevel: number = 0;
    stealthBreakdown: StatBreakdown = createStatBreakdown({
        id: 'sneaking.stealth',
        name: 'Ninja Stealth',
        format: 'number',
        pools: [],
    });
    jadeGainBreakdown: StatBreakdown = createStatBreakdown({
        id: 'sneaking.jadeGain',
        name: 'Jade Per Action',
        format: 'number',
        pools: [],
    });
    sneakingExpBreakdown: StatBreakdown = createStatBreakdown({
        id: 'sneaking.exp',
        name: 'Sneaking EXP Per Action',
        format: 'number',
        pools: [],
    });
    private strangeCombBonus: number = 0;
    private silkVeilBonus: number = 0;
    private meteoriteCount: number = 0;
    private shinySmokeBaseBonus: number = 0;
    private scrollOfPowerBonus: number = 0;
    private blueBeltBaseBonus: number = 0;
    private greenBeltBaseBonus: number = 0;
    private goodieBagBonus: number = 0;
    private rosariesBonus: number = 0;
    private blackBeltBaseBonus: number = 0;
    smokeBombBonus: number = 0;
    lotusFlowerBonus: number = 0;

    tie: SneakingTie = { damageDone: 0, maxHP: 0 };

    floor: number = 9;
    constructor(public index: number, public level: number, activityInfo: number[], equipment: PlayerEquipment) {
        this.timePast = Number(activityInfo[1]);
        this.floor = activityInfo[0];
        // activityInfo[1] can be one of two things:
        // Positive -> Seconds spent actively doing a task (could be sneaking, untying or breaching)
        // Negative -> Seconds spent being down
        this.equipment = equipment;
        this.tie.damageDone = activityInfo[3];
        if (this.index < TiedPlayersHP.length) {
            this.tie.maxHP = TiedPlayersHP[this.index];
        }
    }

    updateCharmBonuses(goldScrollBonus: number): void {
        this.strangeCombBonus = 0;
        this.silkVeilBonus = 0;
        this.meteoriteCount = 0;
        this.shinySmokeBaseBonus = 0;
        this.scrollOfPowerBonus = 0;
        this.smokeBombBonus = 0;
        this.blueBeltBaseBonus = 0;
        this.greenBeltBaseBonus = 0;
        this.goodieBagBonus = 0;
        this.lotusFlowerBonus = 0;
        this.rosariesBonus = 0;
        this.blackBeltBaseBonus = 0;
        for (let slot = 0; slot < 2; slot++) {
            const charm = slot == 0 ? this.equipment.Trinket1 : this.equipment.Trinket2;
            if (!charm) {
                continue;
            }
            const bonus = charm.getBonus() * (1 + goldScrollBonus / 100) * charm.getSymbolMultiplier();
            switch (charm.data.itemId) {
                case 3:
                    this.strangeCombBonus += bonus;
                    break;
                case 4:
                    this.silkVeilBonus += bonus;
                    break;
                case 5:
                    this.meteoriteCount += bonus;
                    break;
                case 6:
                    this.shinySmokeBaseBonus += bonus;
                    break;
                case 7:
                    this.scrollOfPowerBonus += bonus;
                    break;
                case 8:
                    this.smokeBombBonus += bonus;
                    break;
                case 13:
                    this.blueBeltBaseBonus += bonus;
                    break;
                case 14:
                    this.greenBeltBaseBonus += bonus;
                    break;
                case 15:
                    this.goodieBagBonus += bonus;
                    break;
                case 16:
                    this.lotusFlowerBonus += bonus;
                    break;
                case 17:
                    this.rosariesBonus += bonus;
                    break;
                case 19:
                    this.blackBeltBaseBonus += bonus;
                    break;
            }
        }
    }

    updateDetection(inputs: SneakingStealthInputs, floorMateMultiplier: number, flowerStacks: number, difficulty: number): void {
        // Keep native multiplier order. The two floor-mate bonuses add before these factors.
        const stealthCoreSubPools: ContributionPool[] = [
            {
                id: `sneaking.player.${this.index}.stealth.coreBase`,
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor(`sneaking.p${this.index}.stealth.coreOne`, 'Base', 1)],
            },
            {
                id: `sneaking.player.${this.index}.stealth.coreMulti`,
                label: 'Core Multipliers',
                kind: 'multiply',
                displayGroup: { id: 'multipliers', label: 'Multipliers' },
                contributors: [
                    multiplierContributor(`sneaking.p${this.index}.stealth.floorMates`, 'Floor-Mate Smoke & Lotus', floorMateMultiplier, { sourceDomain: 'sneaking' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.farming`, 'Land Rank Stealth', inputs.farmingMultiplier, { sourceDomain: 'farming' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.scrollOfPower`, 'Scroll of Power', 1 + this.scrollOfPowerBonus / 100, { sourceDomain: 'sneaking' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.compass45`, 'Compass Stealth', 1 + inputs.compassBonus / 100, { sourceDomain: 'compass' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.gambit11`, 'Hole Gambit Stealth', 1 + inputs.gambitBonus / 100, { sourceDomain: 'hole' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.silkVeil`, 'Silk Veil', 1 + this.silkVeilBonus / 100, { sourceDomain: 'sneaking' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.rosaries`, 'Rosaries', 1 + this.rosariesBonus / 100, { sourceDomain: 'sneaking' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.goldBeads`, 'Gold Beads', 1 + inputs.goldBeadsBonus / 100, { sourceDomain: 'sneaking' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.alchemyAndSign`, 'Alchemy Bubble & S. Tealio Star Sign', 1 + inputs.alchemyAndStarSignBonus / 100, { sourceDomain: 'alchemy' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.statue26`, 'Stealth Statue', 1 + inputs.statueBonus / 100, { sourceDomain: 'statues' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.cardCrystal5`, 'Crystal Candalight Card', 1 + inputs.cardBonus / 100, { sourceDomain: 'cards' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.achieve368`, 'Achievement — Stealth Bonus', 1 + inputs.achievementBonus / 100, { sourceDomain: 'achievements' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.aquamarine`, 'Aquamarine Gemstone', 1 + inputs.aquamarineBonus / 100, { sourceDomain: 'sneaking' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.ballot25`, 'Weekly Ballot Stealth', 1 + inputs.ballotBonus / 100, { sourceDomain: 'votes' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.lamp21`, 'Hole Lamp Wish', 1 + inputs.lampBonus / 100, { sourceDomain: 'hole' }),
                    multiplierContributor(`sneaking.p${this.index}.stealth.well54`, 'Hole Well Schematic', inputs.wellMultiplier, { sourceDomain: 'hole' }),
                ],
            },
        ];

        this.stealthBreakdown = createStatBreakdown({
            id: `sneaking.player.${this.index}.stealth`,
            name: 'Ninja Stealth',
            format: 'number',
            pools: [
                {
                    id: `sneaking.player.${this.index}.stealth.base`,
                    label: 'Base Stealth',
                    kind: 'base',
                    contributors: [
                        baseContributor(`sneaking.p${this.index}.stealth.base`, 'Base Stealth', 10, { sourceDomain: 'sneaking' }),
                        baseContributor(`sneaking.p${this.index}.stealth.wayOfStealth`, 'Way of Stealth', inputs.wayOfStealthBonus * this.level, { sourceDomain: 'sneaking' }),
                    ],
                },
                {
                    id: `sneaking.player.${this.index}.stealth.coreGroup`,
                    label: 'Core Multipliers',
                    kind: 'multiply',
                    subPools: stealthCoreSubPools,
                    contributors: [],
                },
                {
                    id: `sneaking.player.${this.index}.stealth.lateMulti`,
                    label: 'Late Multipliers',
                    kind: 'multiply',
                    displayGroup: { id: 'multipliers', label: 'Multipliers' },
                    contributors: [
                        multiplierContributor(`sneaking.p${this.index}.stealth.funeralFlowers`, 'Funeral Flowers', 1 + flowerStacks * inputs.funeralFlowerBonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.stealth.fractalIsland`, 'Fractal Island Stealth', 1 + 2 * Number(inputs.fractalStealthUnlocked) * this.level / 100, { sourceDomain: 'islandExpeditions' }),
                        multiplierContributor(`sneaking.p${this.index}.stealth.emperor0`, 'Emperor Stealth', 1 + inputs.emperorBonus / 100, { sourceDomain: 'emperor' }),
                        multiplierContributor(`sneaking.p${this.index}.stealth.oreMunch22`, 'Ore Munchers — Faberge Omelet with Hash Greys', 1 + inputs.oreMunch22Bonus / 100, { sourceDomain: 'oreMunchers' }),
                        multiplierContributor(`sneaking.p${this.index}.stealth.sushi32`, 'Sushi Stealth', 1 + inputs.sushiBonus / 100, { sourceDomain: 'sushi' }),
                        multiplierContributor(`sneaking.p${this.index}.stealth.jelly16`, 'Jelly Operator Stealth', 1 + inputs.jellyBonus / 100, { sourceDomain: 'jellyOperator' }),
                        multiplierContributor(`sneaking.p${this.index}.stealth.sneakierStealth`, 'Sneakier Stealth', 1 + inputs.sneakierStealthBonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.stealth.companion163`, 'Companion — Samurai Guardian', 1 + 39 * inputs.companionBonus, { sourceDomain: 'companions' }),
                    ],
                },
            ],
        });

        this.stealth = this.stealthBreakdown.value;
        this.detectionChance = Math.max(0, Math.min(1, 1 - 1.1 * this.stealth / (this.stealth + difficulty)));
    }

    updateRates(
        baseJadePerAction: number,
        baseXpPerAction: number,
        isSoloOnFloor: boolean,
        jadeInputs: SneakingJadeInputs,
        expInputs: SneakingExpInputs,
    ): void {
        const soloMultiplier = isSoloOnFloor ? 3 : 1;
        const greenBelt = this.greenBeltBaseBonus * soloMultiplier;
        const blueBelt = this.blueBeltBaseBonus * soloMultiplier;
        const blackBelt = this.blackBeltBaseBonus * soloMultiplier;
        const shinySmoke = this.shinySmokeBaseBonus * (this.detectionChance === 0 ? 2 : 1);

        this.jadeGainBreakdown = createStatBreakdown({
            id: `sneaking.player.${this.index}.jadeGain`,
            name: 'Jade Per Action',
            format: 'number',
            pools: [
                {
                    id: `sneaking.p${this.index}.jade.base`,
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor(`sneaking.p${this.index}.jade.floorBase`, `Floor ${this.floor} Base Jade`, baseJadePerAction, { sourceDomain: 'sneaking' }),
                    ],
                },
                {
                    id: `sneaking.p${this.index}.jade.multipliers`,
                    label: 'Jade Multipliers',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(`sneaking.p${this.index}.jade.currencyConduit`, 'Currency Conduit', 1 + jadeInputs.currencyConduitBonus * this.level / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.gem10`, 'Novelty Jade Coins', Math.max(1, Math.pow(2, jadeInputs.gem10Purchases)), { sourceDomain: 'gemShop' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.belts`, 'Green & Black Belts', 1 + (greenBelt + blackBelt) / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.monumentWisdom2`, 'Wisdom Monument', 1 + jadeInputs.monumentWisdom2 / 100, { sourceDomain: 'hole' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.pristine13`, 'Pristine Charm: Treat Sack', 1 + jadeInputs.pristine13Bonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.nl28`, 'Sneaking Upgrade: Jade', 1 + jadeInputs.nl28Bonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.goldCoin`, 'Gold Coin Charm', 1 + jadeInputs.goldCoinBonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.killroy2`, 'Killroy Jade Bonus', Math.max(1, jadeInputs.killroy2Bonus), { sourceDomain: 'killroy' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.vialMealCard`, 'Vial, Meal & Card', 1 + (jadeInputs.vialJadeBonus + jadeInputs.mealJadeBonus + jadeInputs.cardW6b4Bonus) / 100, { sourceDomain: 'alchemy' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.charms`, 'Shiny Smoke, Scroll & Goodie Bag', 1 + (shinySmoke + (this.scrollOfPowerBonus + this.goodieBagBonus)) / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.slabAndStamp`, 'Slab & Jade Coin Stamps', 1 + (jadeInputs.slab4Bonus + jadeInputs.stampJadeBonus) / 100, { sourceDomain: 'slab' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.cropSc2`, 'Crop Scientist Jade', 1 + jadeInputs.cropSc2Bonus / 100, { sourceDomain: 'farming' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.win1`, 'Summoning Winner Bonus', 1 + jadeInputs.summoningWin1Bonus / 100, { sourceDomain: 'summoning' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.msaSigilArcadeVault`, 'Totalizer, Sigil, Arcade & Vault', 1 + (jadeInputs.msa7Bonus + (jadeInputs.sigil23Bonus + (jadeInputs.arcade35Bonus + jadeInputs.vault81Bonus))) / 100, { sourceDomain: 'worship' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.starSign75`, 'Jadaciussi Star Sign', 1 + jadeInputs.starSign75Bonus / 100, { sourceDomain: 'starSigns' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.w6Merit3`, 'World 6 Merit: Jade Gain', 1 + jadeInputs.w6Merit3Bonus / 100, { sourceDomain: 'taskBoard' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.rift16`, 'Skill Mastery: Sneaking', 1 + jadeInputs.riftSkill16Bonus / 100, { sourceDomain: 'rift' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.compass41`, 'Compass Jade Gain', 1 + jadeInputs.compass41Bonus / 100, { sourceDomain: 'compass' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.companion163`, 'Companion — Samurai Guardian', 1 + 99 * jadeInputs.companion163Bonus, { sourceDomain: 'companions' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.achievements`, 'World 6 Achievements', 1 + (jadeInputs.achieve366Bonus + (jadeInputs.achieve369Bonus + jadeInputs.achieve367Bonus)) / 100, { sourceDomain: 'achievements' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.gemstone1`, 'Ruby Gemstone', 1 + jadeInputs.gemstone1Bonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.meritocracy6`, 'Meritocracy Jade Gain', 1 + jadeInputs.meritocracy6Bonus / 100, { sourceDomain: 'meritocraty' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.exotic58`, 'Exotic Market Jade', 1 + jadeInputs.exotic58Bonus / 100, { sourceDomain: 'farming' }),
                        multiplierContributor(`sneaking.p${this.index}.jade.goldEnvelope`, 'Gold Envelope Charm', 1 + (jadeInputs.goldEnvelopeBonus * Math.floor(this.level / 10)) / 100, { sourceDomain: 'sneaking' }),
                    ],
                },
            ],
        });
        this.jadePerAction = this.jadeGainBreakdown.value;

        const expAdditiveContributors = [
            percentContributor(`sneaking.p${this.index}.exp.vial`, 'Alchemy Vial — Sneaking EXP', expInputs.vialExpBonus, { sourceDomain: 'alchemy' }),
            compositeContributor(
                `sneaking.p${this.index}.exp.group.mealRiftPristine`,
                'Meal, Skill Mastery & Pristine Charm',
                'addPercent',
                [
                    percentContributor(`sneaking.p${this.index}.exp.meal`, 'Cooking Meal — Sneaking EXP', expInputs.mealExpBonus, { sourceDomain: 'cooking' }),
                    percentContributor(`sneaking.p${this.index}.exp.rift16`, 'Skill Mastery: Sneaking EXP', expInputs.riftSkill16ExpBonus, { sourceDomain: 'rift' }),
                    percentContributor(`sneaking.p${this.index}.exp.pristine7`, 'Pristine Charm — Sneaking EXP', expInputs.pristine7Bonus, { sourceDomain: 'sneaking' }),
                ],
                sumContributors,
                { transparent: true },
            ),
            percentContributor(`sneaking.p${this.index}.exp.cardW6a4`, 'Card — Sneaking EXP', expInputs.cardW6a4Bonus, { sourceDomain: 'cards' }),
            compositeContributor(
                `sneaking.p${this.index}.exp.group.accountTail`,
                'Account Sneaking EXP Tail',
                'addPercent',
                [
                    percentContributor(`sneaking.p${this.index}.exp.mainframe16`, 'Lab Mainframe — Sneaking EXP', expInputs.mainframe16Bonus, { sourceDomain: 'lab' }),
                    compositeContributor(
                        `sneaking.p${this.index}.exp.group.stampTail`,
                        'Stamp & Star Sign Tail',
                        'addPercent',
                        [
                            percentContributor(`sneaking.p${this.index}.exp.stamp`, 'Stamps — Sneaking EXP', expInputs.stampExpBonus, { sourceDomain: 'stamps' }),
                            compositeContributor(
                                `sneaking.p${this.index}.exp.group.signTail`,
                                'Star Sign, Guild & Talent Tail',
                                'addPercent',
                                [
                                    percentContributor(`sneaking.p${this.index}.exp.starSign74`, 'Star Sign — Sneaking EXP', expInputs.starSign74Bonus, { sourceDomain: 'starSigns' }),
                                    compositeContributor(
                                        `sneaking.p${this.index}.exp.group.guildTalentTail`,
                                        'Guild, Talent & Achievement Tail',
                                        'addPercent',
                                        [
                                            percentContributor(`sneaking.p${this.index}.exp.guild14`, 'Guild — Sneaking EXP', expInputs.guild14Bonus, { sourceDomain: 'guild' }),
                                            percentContributor(`sneaking.p${this.index}.exp.talent431Primary`, 'Talent — Sneaking EXP', expInputs.talent431PrimaryBonus, { sourceDomain: 'talents' }),
                                            compositeContributor(
                                                `sneaking.p${this.index}.exp.group.achVotesVault`,
                                                'Achievement, Ballot & Vault',
                                                'addPercent',
                                                [
                                                    percentContributor(`sneaking.p${this.index}.exp.achieve370`, 'Achievement — Sneaking EXP', expInputs.achieve370Bonus, { sourceDomain: 'achievements' }),
                                                    compositeContributor(
                                                        `sneaking.p${this.index}.exp.group.votesVault`,
                                                        'Ballot & Vault',
                                                        'addPercent',
                                                        [
                                                            percentContributor(`sneaking.p${this.index}.exp.votes25`, 'Weekly Ballot — Sneaking EXP', expInputs.votes25Bonus, { sourceDomain: 'votes' }),
                                                            percentContributor(`sneaking.p${this.index}.exp.vault82`, 'Upgrade Vault — Sneaking EXP', expInputs.vault82Bonus, { sourceDomain: 'upgradeVault' }),
                                                        ],
                                                        sumContributors,
                                                        { transparent: true },
                                                    ),
                                                ],
                                                sumContributors,
                                                { transparent: true },
                                            ),
                                        ],
                                        sumContributors,
                                        { transparent: true },
                                    ),
                                ],
                                sumContributors,
                                { transparent: true },
                            ),
                        ],
                        sumContributors,
                        { transparent: true },
                    ),
                ],
                sumContributors,
                { transparent: true },
            ),
        ];

        const EXP_MULTI_GROUP = { id: 'multipliers', label: 'EXP Multipliers' } as const;
        this.sneakingExpBreakdown = createStatBreakdown({
            id: `sneaking.player.${this.index}.exp`,
            name: 'Sneaking EXP Per Action',
            format: 'number',
            pools: [
                {
                    id: `sneaking.p${this.index}.exp.base`,
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor(`sneaking.p${this.index}.exp.floorBase`, `Floor ${this.floor} Base EXP`, baseXpPerAction, { sourceDomain: 'sneaking' }),
                    ],
                },
                {
                    id: `sneaking.p${this.index}.exp.earlyMultipliers`,
                    label: 'EXP Multipliers',
                    displayGroup: EXP_MULTI_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(`sneaking.p${this.index}.exp.allSkillXp`, 'All Skill EXP Multiplier', expInputs.allSkillXpMulti, { sourceDomain: 'playerStats' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.nl2`, 'Respectful Minded', 1 + expInputs.nl2Bonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.nl19`, 'Admiring the Art', 1 + expInputs.nl19Bonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.arcade52`, 'Arcade Sneaking EXP', 1 + expInputs.arcade52Bonus / 100, { sourceDomain: 'arcade' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.goldEye`, 'Gold Eye Charm', 1 + expInputs.goldEyeBonus / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.compass49`, 'Compass Sneaking EXP', 1 + expInputs.compass49Bonus / 100, { sourceDomain: 'compass' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.gemstone4`, 'Topaz Gemstone', 1 + expInputs.gemstone4Bonus / 100, { sourceDomain: 'sneaking' }),
                    ],
                },
                {
                    id: `sneaking.p${this.index}.exp.additivePool`,
                    label: 'Additive EXP Bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: expAdditiveContributors,
                },
                {
                    id: `sneaking.p${this.index}.exp.lateMultipliers`,
                    label: 'EXP Multipliers',
                    displayGroup: EXP_MULTI_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(`sneaking.p${this.index}.exp.charms`, 'Equipped EXP Charms', 1 + (blueBelt + blackBelt + (this.strangeCombBonus + this.scrollOfPowerBonus)) / 100, { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.meteorite`, 'Meteorite Penalty', Math.max(0, 1 - 100 * this.meteoriteCount), { sourceDomain: 'sneaking' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.win6`, 'Summoning Winner Bonus', 1 + expInputs.summoningWin6Bonus / 100, { sourceDomain: 'summoning' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.companion163`, 'Companion — Samurai Guardian', 1 + 1.5 * expInputs.companion163Bonus, { sourceDomain: 'companions' }),
                        multiplierContributor(`sneaking.p${this.index}.exp.talent431Secondary`, 'Wind Walker EXP Talent', Math.max(1, expInputs.talent431SecondaryBonus), { sourceDomain: 'talents' }),
                    ],
                },
            ],
        });
        this.xpPerAction = this.sneakingExpBreakdown.value;
    }
}

const jadeUpgradeDisplayOrder = [0, 12, 5, 8, 22, 27, 18, 1, 17, 24, 19, 25, 13, 16, 26, 7, 9, 23, 14, 20, 28, 2, 3, 15, 10, 11, 6, 21, 35, 30, 34, 37, 29, 31, 32, 4, 36, 33, 39, 40, 41, 42, 38, 43, 44, 45, 46, 47, 48, 49];

export class JadeUpgrade {
    purchased: boolean = false;
    display: boolean = true;

    // This comes from servervars -> A_empoExpon
    // Setting default value to what it was first time I looked at it :shrug:.
    costExponent: number = 2.52;

    constructor(public index: number, public data: JadeUpgradeModel, public displayOrder: number = 0) { }

    getImageData = (): ImageData => {
        return {
            location: `NjJupg${this.index}`,
            height: 78,
            width: 128
        }
    }

    unlockCost = (): number => {
        return (
            (300 + 500 * this.displayOrder + Math.pow(this.displayOrder, 3))
            * Math.pow(this.costExponent, this.displayOrder)
            * Math.pow(3.07, Math.max(0, this.displayOrder - 28))
        )
    }
}

export interface SneakingOmnijadeAllocation {
    upgradeIndex: number;
    allocated: boolean;
    consumedCount: number;
}

export class SneakingOmnijade {
    allocations: SneakingOmnijadeAllocation[] = [];
    private available = false;
    private knowledge = 0;
    private pipsqueak = 0;

    parse(savedAllocations: (number | string)[] | undefined, available: boolean): void {
        this.available = available;
        this.knowledge = 0;
        this.pipsqueak = 0;
        this.allocations = [];
        if (!available) {
            return;
        }
        this.allocations = Array.from({ length: 17 }, (_, upgradeIndex) => {
            const savedFlag = Number(savedAllocations?.[upgradeIndex] ?? 0);
            return { upgradeIndex, allocated: savedFlag >= 1, consumedCount: Math.min(1, savedFlag) };
        });
    }

    update(knowledgeOmnijade: number, companionBonus: number): void {
        this.knowledge = this.available ? knowledgeOmnijade : 0;
        this.pipsqueak = this.available ? companionBonus : 0;
    }

    getSources(): { knowledge: number; pipsqueak: number } {
        return { knowledge: this.knowledge, pipsqueak: this.pipsqueak };
    }

    getOwnedCount(): number {
        return this.available ? Math.round(this.knowledge + this.pipsqueak) : 0;
    }

    getAllocatedCount(): number {
        return this.allocations.reduce((total, allocation) => total + allocation.consumedCount, 0);
    }

    getAvailableCount(): number {
        let remaining = this.getOwnedCount();
        for (const allocation of this.allocations) {
            remaining -= allocation.consumedCount;
        }
        // Saved allocations remain intact even when they exceed the current sources.
        return Math.round(remaining);
    }

    isAllocated(upgradeIndex: number): boolean {
        return this.allocations.find(allocation => allocation.upgradeIndex == upgradeIndex)?.allocated ?? false;
    }

    getDailyLevelsPerAllocation(): number {
        return this.available ? Math.max(1, Math.min(5, Math.round(1 + Math.ceil(this.pipsqueak / 2)))) : 0;
    }

    getDailyLevels(upgradeIndex: number): number {
        return this.isAllocated(upgradeIndex) ? this.getDailyLevelsPerAllocation() : 0;
    }
}

export class SneakingUpgrade {
    unlocked: boolean = false;
    level: number = 0;
    bonusLevels: number = 0;
    private paidMasteryLevel = 0;
    private selectedMastery = 0;
    private charmCollectorBonus = 0;
    private goldStarBonus = 0;
    bonusPerLvl: number = 0;
    shouldBeDisplayed: boolean = true;
    bubbleDiscount: number = 0;
    itemDiscount: number = 0;

    constructor(public index: number, public data: NinjaUpgradeModel) {
        if (Number.isFinite(data.bonusPerLvl)) {
            // If value is a valid number, use it.
            this.bonusPerLvl = data.bonusPerLvl as number;
        }
        this.shouldBeDisplayed = (data.name != "Name");
    }

    parse(paidLevel: number | string = 0, bonusLevels: number | string = 0): void {
        this.level = Number(paidLevel);
        this.bonusLevels = this.index < 17 ? Number(bonusLevels) : 0;
        this.paidMasteryLevel = 0;
        this.selectedMastery = 0;
        this.charmCollectorBonus = 0;
        this.goldStarBonus = 0;
        this.unlocked = false;
        this.bubbleDiscount = 0;
        this.itemDiscount = 0;
    }

    getEffectiveLevel(paidLevel: number = this.level): number {
        return paidLevel + this.bonusLevels;
    }

    updateMastery(paidMasteryLevel: number, selectedMastery: number): void {
        this.paidMasteryLevel = paidMasteryLevel;
        this.selectedMastery = selectedMastery;
    }

    updateGoldStarBonus(goldStarBonus: number): void {
        this.goldStarBonus = goldStarBonus;
    }

    updateCharmCollector(gemstoneBonus: number, paletteBonus: number, vaultBonus: number, cloudBonus: number): void {
        // Preserve the native grouping before the final Knowledge effect rounds.
        this.charmCollectorBonus = Math.ceil(gemstoneBonus) + Math.floor(paletteBonus + (vaultBonus + cloudBonus));
    }

    nextLevelCost = (): number => {
        if (this.index == 8) {
            return (1 / (1 + this.itemDiscount / 100)) * (1 / (1 + this.bubbleDiscount / 100)) * this.data.costBase * Math.pow(this.data.costExponent, this.level);
        } else {
            return (1 / (1 + this.itemDiscount / 100)) * this.data.costBase * Math.pow(this.data.costExponent, this.level);
        }
    }

    getBonus = (level: number = this.level): number => {
        const baseBonus = this.getEffectiveLevel(level) * this.bonusPerLvl;
        if (this.index == 11) {
            return Math.round(baseBonus + (this.paidMasteryLevel * this.selectedMastery + (this.goldStarBonus + this.charmCollectorBonus)));
        }
        if (this.index == 6 || this.index == 7 || this.index == 10 || this.index == 12) {
            // These effects use this upgrade's free levels, not free mastery levels.
            return baseBonus + (this.paidMasteryLevel + this.bonusLevels) * this.selectedMastery;
        }
        return baseBonus;
    }

    getImageData = (): ImageData => {
        return {
            location: `NjUpgI${this.index}`,
            height: 62,
            width: 62
        }
    }

    getBonusText = (level: number = this.level): string => {
        //This bonus is special so need to do a special treatment
        if (this.index == 14) {
            const bonus = 1 + (this.getBonus(level) / 100);

            return this.data.bonus.replace(/}/, bonus.toString());
        } else {
            return this.data.bonus.replace(/{/, this.getBonus(level).toString());
        }
    }

    static fromBase = (data: NinjaUpgradeBase[]): SneakingUpgrade[] => {
        return data.filter(value => value.data.name != "").map((value) => new SneakingUpgrade(value.index, value.data));
    }
}

export class PristineCharm {
    unlocked: boolean = false;

    constructor(public index: number, public data: NinjaPristineCharmModel, unlocked: boolean = false) {
        this.unlocked = unlocked;
    }

    getImageData = (): ImageData => {
        return {
            location: `NjTrP${this.data.itemId}`,
            height: 56,
            width: 56
        }
    }

    getBonus = (): number => {
        if (this.data.bonus.indexOf('{') > -1) {
            return this.data.x1;
        } else {
            return 1 + this.data.x1 / 100;
        }
    }

    getBonusText = (): string => {
        return this.data.bonus
            // { Means that the bonus is "flat", we don't need to manipulate it
            .replace(/{/, this.getBonus().toString())
            // } Means that to display it we need to calculate the bonus value
            .replace(/}/, (this.getBonus()).toString());
    }
}

export enum BeanstalkingBonusType {
    GoldenPeanut = 0,
    ButterBar = 1,
    GoldenJam = 2,
    GoldenKebabs = 3,
    GoldenMeatPie = 4,
    GoldenNomwitch = 5,
    GoldenHam = 6,
    GoldenBread = 7,
    GoldenRibs = 8,
    GoldenCheese = 9,
    GoldenGrilledCheese = 10,
    GoldenHampter = 11,
    GoldenNigiri = 12,
    GoldenDumpling = 13,
}

export class BeanstalkingBonus {
    constructor(public type: BeanstalkingBonusType, public level: number = 0, public item: Food) { }

    getStackSize = (): number => {
        return this.level == 2 ? 100000 : this.level == 1 ? 10000 : 0;
    }
}

export class Beanstalking {
    bonuses: BeanstalkingBonus[] = [];
    unlocked: boolean = false;
    supersizedUnlocked: boolean = false;

    constructor() { }

    getBonus = (type: BeanstalkingBonusType): number => {
        const bonus = this.bonuses.find(bonus => bonus.type == type);

        if (!bonus || this.unlocked == false) {
            return 0;
        } else {
            return bonus.item.goldFoodBonus(bonus.getStackSize(), 1);
        }
    }

    getBonusText = (type: BeanstalkingBonusType): string => {
        const bonus = this.bonuses.find(bonus => bonus.type == type);

        if (!bonus) {
            return "";
        } else {
            return bonus.item.getBonusText(bonus.getStackSize(), 1);
        }
    }
}

export class Sneaking extends Domain {
    inventory: (SneakingItem | undefined)[] = [];
    players: SneakingPlayer[] = [];
    pristineCharms: PristineCharm[] = [];
    floors: SneakingFloor[] = initNinjaFloorRepo().map(SneakingFloor.fromBase);
    masteryRewards: SneakingMasteryReward[] = [];
    gemstones: SneakingGemstone[] = [];
    dailyCharmRolls: SneakingDailyCharmRolls = new SneakingDailyCharmRolls();
    omnijade: SneakingOmnijade = new SneakingOmnijade();
    jade: number = 0;
    completedMasteries: number = 0;
    selectedMastery: number = 0;
    secondPageUpgradeUnlocks: number = 0;
    beanstalking: Beanstalking = new Beanstalking();

    minibossKills: number[] = [];

    // Store the item source data so we can make decisions based on it.
    baseItems: BaseNinjaItemBase[] = initNinjaItemRepo();
    sneakingUpgrades: SneakingUpgrade[] = SneakingUpgrade.fromBase(initNinjaUpgradeRepo());
    jadeUpgrades: JadeUpgrade[] = initJadeUpgradeRepo()
        .filter(base => !["idk", "Idk yet"].includes(base.data.bonus) && !["UNDER CONSTRUCTION"].includes(base.data.name))
        .map(
            base => new JadeUpgrade(base.index, base.data, jadeUpgradeDisplayOrder.indexOf(base.index))
        );

    // You have loot: Njloot.png

    updateUnlockedUpgrades = () => {
        this.sneakingUpgrades.forEach(upgrade => {
            if (upgrade.index > 16) {
                upgrade.unlocked = this.secondPageUpgradeUnlocks > upgrade.index - 17;
            } else {
                upgrade.unlocked = upgrade.data.unlockId == 0 ? true : (this.sneakingUpgrades.find(value => value.index == upgrade.data.unlockId)?.level?.valueOf() || 0) > 0 || false;
            }
        });
    }

    static getJadeImageData = (): ImageData => {
        return {
            location: "W6item0_x1",
            width: 36,
            height: 36
        }
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Ninja", perPlayer: false, default: [] },
            { key: "OptLacc", perPlayer: false, default: [] },
            { key: "Spelunk", perPlayer: false, default: [] },
            { key: "Menagerie", perPlayer: false, default: [] },
            { key: "Lv0_", perPlayer: true, default: [] },
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.pristineCharms = this.baseItems
            .filter(item => item.data.itemType === NinjaItemTypeEnum.PristineCharm)
            .slice().sort((first, second) => first.data.itemId - second.data.itemId)
            .map(item => new PristineCharm(item.index, item.data as NinjaPristineCharmModel, false));
        const masteryBase = sneakingStaticLists.find(base => base.index == 101)!;
        this.masteryRewards = masteryBase.data.elements.map((_, index) => SneakingMasteryReward.fromBase(masteryBase, index));
        this.gemstones = this.baseItems
            .filter(item => item.data.itemType == NinjaItemTypeEnum.Gemstone)
            .map(SneakingGemstone.fromBase);
        return this;
    }

    parse(data: Map<string, any>): void {
        const sneaking = data.get(this.dataKey) as Sneaking;
        const ninjaData = data.get("Ninja") as any[];
        const serverVars = data.get("servervars");
        const charCount = data.get("charCount") as number;
        const optionList = data.get("OptLacc") as (number | string)[];
        const menagerie = data.get("Menagerie") as (number | string)[][];
        sneaking.omnijade.parse(menagerie?.[6], Boolean(menagerie?.length));
        sneaking.completedMasteries = Number(optionList[232] ?? 0);
        sneaking.selectedMastery = Number(optionList[231] ?? 0);
        sneaking.players = [];
        sneaking.inventory = [];
        sneaking.jade = 0;
        sneaking.minibossKills = [];
        sneaking.beanstalking = new Beanstalking();
        sneaking.sneakingUpgrades.forEach(upgrade => {
            upgrade.parse();
        });
        sneaking.jadeUpgrades.forEach(upgrade => {
            upgrade.purchased = false;
        });
        sneaking.masteryRewards.forEach(reward => {
            reward.earned = false;
        });
        const discoveries = (ninjaData?.[106] ?? []) as string[];
        sneaking.gemstones.forEach(gemstone => gemstone.parse(optionList[233 + gemstone.gemstoneIndex], discoveries));
        const spelunking = data.get("Spelunk") as (number | string)[][];
        sneaking.secondPageUpgradeUnlocks = Number(spelunking?.[13]?.[3] ?? 0);
        sneaking.floors.forEach(floor => floor.parse(ninjaData?.[100]?.[floor.index], spelunking[15]?.[floor.index]));
        sneaking.dailyCharmRolls.parse(optionList[402]);
        sneaking.pristineCharms.forEach(charm => {
            charm.unlocked = false;
        });

        // Old accounts won't have this data, exit early.
        if (!ninjaData || ninjaData.length == 0) {
            return;
        }

        sneaking.jade = ninjaData[102][1];

        ninjaData.slice(0, charCount).forEach((playerInfo: number[], index) => {
            const playerLevel = data.get(`Lv0_${index}`) as number[];
            const sneakingLevel = playerLevel[SkillsIndex.Sneaking];
            // Equipment per player is stored in 4 different indexes, starting from 10.
            // Figure how the starting index of current player.
            const startingIndex = 12 + 4 * index;
            // get 4 indexes from the array starting from starting index.
            const playerEquipment = ninjaData.slice(startingIndex, startingIndex + 4);
            const hat: SneakingHat | undefined = SneakingItem.fromBase(sneaking.baseItems.find(item => item.data.internalId == playerEquipment[0][0]), playerEquipment[0][1]) as SneakingHat | undefined;
            const weapon: SneakingWeapon | undefined = SneakingItem.fromBase(sneaking.baseItems.find(item => item.data.internalId == playerEquipment[1][0]), playerEquipment[1][1]) as SneakingWeapon | undefined;
            const trinket1: SneakingTrinket | undefined = SneakingItem.fromBase(sneaking.baseItems.find(item => item.data.internalId == playerEquipment[2][0]), playerEquipment[2][1]) as SneakingTrinket | undefined;
            const trinket2: SneakingTrinket | undefined = SneakingItem.fromBase(sneaking.baseItems.find(item => item.data.internalId == playerEquipment[3][0]), playerEquipment[3][1]) as SneakingTrinket | undefined;
            const charm1SymbolLevel = Number(spelunking[14]?.[2 * index] ?? 0);
            const charm2SymbolLevel = Number(spelunking[14]?.[2 * index + 1] ?? 0);
            if (trinket1) {
                trinket1.symbolLevel = charm1SymbolLevel;
            }
            if (trinket2) {
                trinket2.symbolLevel = charm2SymbolLevel;
            }

            const sneakingPlayer = new SneakingPlayer(index, sneakingLevel, playerInfo, new PlayerEquipment(hat, weapon, trinket1, trinket2));
            sneakingPlayer.charm1SymbolLevel = charm1SymbolLevel;
            sneakingPlayer.charm2SymbolLevel = charm2SymbolLevel;
            sneaking.players.push(sneakingPlayer);
        })

        sneaking.inventory = [];
        ninjaData.slice(60, 100).forEach((equipment: [name: string, level: number], index: number) => {
            const item = SneakingItem.fromBase(sneaking.baseItems.find(base => base.data.internalId == equipment[0]), equipment[1]);
            if (item instanceof SneakingTrinket) {
                item.symbolLevel = Number(spelunking[14]?.[24 + index] ?? 0);
            }
            sneaking.inventory.push(item);
        });

        const sneakingUpgradesLevels = ninjaData[103] as (number | string)[];
        sneaking.sneakingUpgrades.forEach(upgrade => {
            upgrade.parse(sneakingUpgradesLevels[upgrade.index], menagerie?.[7]?.[upgrade.index]);
        });
        sneaking.updateUnlockedUpgrades();

        const pristineCharmUnlocking: number[] = ninjaData[107];
        sneaking.pristineCharms.forEach(charm => {
            charm.unlocked = pristineCharmUnlocking[charm.data.itemId] == 1;
        });

        // Yes, Lava stores the enabled upgrades as letters in a single string, need to take that and convert to indexes.
        const lettersOfEnabledUpgrades = ninjaData[102][9] ?? "";
        const purchasedUpgrades: number[] = [];
        for (const upgradeLetter of lettersOfEnabledUpgrades) {
            purchasedUpgrades.push(letterToNumber(upgradeLetter));
        }
        sneaking.jadeUpgrades.forEach(upgrade => {
            upgrade.purchased = purchasedUpgrades.includes(upgrade.index);
            upgrade.costExponent = serverVars["A_empoExpon"];
        })


        sneaking.minibossKills = [];
        sneaking.minibossKills = ninjaData[105] as number[];

        sneaking.beanstalking = new Beanstalking();
        const beanStalkingData = ninjaData[104] as number[];
        const allItems = data.get("itemsData") as Item[] | undefined;
        const goldenFoods = (allItems ?? initAllItems()).filter(item => item.type == "Golden Food") as Food[];
        Object.values(BeanstalkingBonusType).forEach((_, index) => {
            if (index < beanStalkingData.length) {
                let item: Food | undefined = undefined;
                switch (index) {
                    case BeanstalkingBonusType.GoldenPeanut:
                        item = goldenFoods.find(food => food.internalName == "PeanutG");
                        break;
                    case BeanstalkingBonusType.ButterBar:
                        item = goldenFoods.find(food => food.internalName == "ButterBar");
                        break;
                    default:
                        item = goldenFoods.find(food => food.internalName == `FoodG${index - 1}`);
                        break;
                }
                if (item) {
                    const level = beanStalkingData[index];

                    sneaking.beanstalking.bonuses.push(new BeanstalkingBonus(index, level, item));
                }
            }
        });
        sneaking.beanstalking.unlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 1)?.purchased ?? false;
        sneaking.beanstalking.supersizedUnlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index == 2)?.purchased ?? false;

    }

    getMasteryAllStatBonus(): number {
        // Completed mastery milestones grant all-stat percentage points.
        return 10 * Math.floor((98 + this.completedMasteries) / 100);
    }

    getMasteryTalentLevels(completedMasteries: number = this.completedMasteries): number {
        // All-talent levels start one completed mastery after the all-stat milestone.
        return 5 * Math.floor((97 + completedMasteries) / 100);
    }

    updateProgression(): void {
        const paidMasteryLevel = this.sneakingUpgrades.find(upgrade => upgrade.index == 3)!.level;
        this.sneakingUpgrades.forEach(upgrade => upgrade.updateMastery(paidMasteryLevel, this.selectedMastery));
        this.masteryRewards.forEach(reward => reward.update(this.completedMasteries));
        this.dailyCharmRolls.update(this.sneakingUpgrades.find(upgrade => upgrade.index == 17)!.getBonus());

        this.floors.forEach(floor => {
            floor.maxHP = floor.data.baseDoorHp;
            floor.detectionThreshold = floor.data.baseDetectionThreshold;
            floor.jadePerAction = floor.data.baseJadePerAction;
            floor.xpPerAction = floor.data.baseXpPerAction;
        });
        if (this.selectedMastery > 0) {
            // Native scaling changes floor 10/11 before the final door reads its factor.
            for (const floor of this.floors) {
                floor.maxHP = 0.01 * floor.maxHP * Math.pow(this.floors[10].maxHP, this.selectedMastery);
            }
            this.floors[0].maxHP = 1;
            for (const floor of this.floors) {
                floor.detectionThreshold = 0.1 * floor.detectionThreshold * Math.pow(this.floors[11].detectionThreshold, this.selectedMastery);
            }
            this.floors[0].detectionThreshold = 0.01;
            const floor11BaseJade = this.floors[11].jadePerAction;
            for (const floor of this.floors) {
                floor.jadePerAction = 0.1 * floor.jadePerAction * Math.pow(floor11BaseJade, this.selectedMastery);
            }
            this.floors[0].jadePerAction = 0;
            const floor11BaseXp = this.floors[11].xpPerAction;
            for (const floor of this.floors) {
                floor.xpPerAction = 0.1 * floor.xpPerAction * Math.pow(floor11BaseXp, this.selectedMastery);
            }
        }
        for (const floor of this.floors) {
            floor.update(
                this.selectedMastery < this.completedMasteries ? 0 : floor.maxHP,
                floor.detectionThreshold,
                floor.jadePerAction,
                floor.xpPerAction,
            );
        }
        this.updatePlayersActivity();
    }

    updateGemstones(talentEffect: number): void {
        const moissanite = this.gemstones.find(gemstone => gemstone.gemstoneIndex == 5)!;
        moissanite.update(0, 1);
        const moissaniteBonus = moissanite.getBonus();
        for (const gemstone of this.gemstones) {
            if (gemstone != moissanite) {
                gemstone.update(moissaniteBonus, talentEffect);
            }
        }
    }

    preparePermanentCharmBonuses(legendCharmBonus: number): {
        goldCoinBonus: number;
        goldEyeBonus: number;
        goldBeadsBonus: number;
        goldScrollBonus: number;
        goldStarBonus: number;
        goldEnvelopeBonus: number;
    } {
        let goldCoinBonus = 0;
        let goldEyeBonus = 0;
        let goldBeadsBonus = 0;
        let goldScrollBonus = 0;
        let goldStarBonus = 0;
        let goldEnvelopeBonus = 0;
        const stariteMultiplier = 1 + this.gemstones.find(gemstone => gemstone.gemstoneIndex == 3)!.getBonus() / 100;
        for (const item of this.inventory) {
            if (!(item instanceof SneakingTrinket)) {
                continue;
            }
            const id = item.data.itemId;
            if (id != 9 && id != 10 && id != 12 && id != 20 && id != 21 && id != 23) {
                continue;
            }
            const rawBonus = item.getBonus();
            const currentBonus = id == 9 ? goldCoinBonus
                : id == 10 ? goldEyeBonus
                : id == 12 ? goldScrollBonus
                : id == 21 ? goldStarBonus
                : id == 23 ? goldEnvelopeBonus
                : goldBeadsBonus;
            if (rawBonus <= currentBonus) {
                continue;
            }
            // Native compares raw strength with the previously stored boosted bonus.
            const bonus = rawBonus * stariteMultiplier * (1 + legendCharmBonus / 100) * item.getSymbolMultiplier();
            if (id == 9) {
                goldCoinBonus = bonus;
            } else if (id == 10) {
                goldEyeBonus = bonus;
            } else if (id == 12) {
                goldScrollBonus = bonus;
            } else if (id == 21) {
                goldStarBonus = bonus;
            } else if (id == 23) {
                goldEnvelopeBonus = bonus;
            } else {
                goldBeadsBonus = bonus;
            }
        }
        return { goldCoinBonus, goldEyeBonus, goldBeadsBonus, goldScrollBonus, goldStarBonus, goldEnvelopeBonus };
    }

    updateNinjas(inputs: SneakingStealthInputs, goldScrollBonus: number): void {
        for (const player of this.players) {
            player.updateCharmBonuses(goldScrollBonus);
        }
        for (const player of this.players) {
            let floorMateMultiplier = 1;
            for (const other of this.players) {
                if (other != player && other.floor == player.floor) {
                    floorMateMultiplier += other.smokeBombBonus / 100;
                    floorMateMultiplier += other.lotusFlowerBonus / 100;
                }
            }
            const floor = this.floors[player.floor];
            player.updateDetection(inputs, floorMateMultiplier, floor.flowerStacks, floor.detectionThreshold);
        }
    }

    getUnlockedFloors = (): number => {
        let floorUnlocked: number = 0;
        let i: number = 0;
        for (i = 0; i < this.floors.length; i++) {
            if (this.floors[i].remainingHP <= 0) {
                floorUnlocked = Math.min(this.floors.length, i + 2);
            }
        }

        return floorUnlocked;
    }

    updatePlayersActivity = () => {
        this.players.forEach((player, _) => {
            const currentFloorDoor = this.floors[player.floor];

            if (player.tie.damageDone < player.tie.maxHP || player.timePast == 0) {
                player.activity = SneakingActivity.Tied
            } else if (player.timePast < 0) {
                player.activity = SneakingActivity.KnockedOut;
            } else if (player.timePast > 0) {
                switch (true) {
                    case currentFloorDoor.remainingHP > 0 && (player.equipment.weapon?.data.itemId ?? -1) == SneakinWeaponType.Nunchaku:
                        player.activity = SneakingActivity.Breaching;
                        break;
                    case this.players.filter(filterPlayer => filterPlayer.floor == player.floor && (filterPlayer.tie.maxHP - filterPlayer.tie.damageDone) > 0).length > 0 && (player.equipment.weapon?.data.itemId ?? -1) == SneakinWeaponType.Kunai:
                        player.activity = SneakingActivity.Untying
                        break;
                    default:
                        player.activity = SneakingActivity.Sneaking;
                        break;
                }
            }
        })
    }
}

export const sneakingProgressionStep = defineStep({
    id: "sneaking.progression",
    owner: "sneaking",
    requires: [],
    run: sneaking => {
        sneaking.updateProgression();
        return sneaking;
    },
});

export const sneakingCoreStep = defineStep({
    id: "sneaking.core",
    owner: "sneaking",
    requires: ["sneaking.progression", "alchemy.tomeBubbles"],
    run: (sneaking, deps) => {
        const alchemy = deps.get("alchemy.tomeBubbles");
        const currencyConduitUpgrade = sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 8);
        if (currencyConduitUpgrade) {
            currencyConduitUpgrade.bubbleDiscount = alchemy.getBonusForBubble(CauldronIndex.Kazam, AlchemyConst.LoCostMoJade);
        }
        return sneaking;
    },
});

export const sneakingGemstonesStep = defineStep({
    id: "sneaking.gemstones",
    owner: "sneaking",
    requires: ["players.talentContexts"],
    run: (sneaking, deps) => {
        const players = deps.get("players.talentContexts");
        let talentEffect = 1;
        for (const player of players) {
            talentEffect = Math.max(talentEffect, Talent.getAccountTalentBonus(players as Player[], 432, player.finalTalentInputs));
        }
        sneaking.updateGemstones(talentEffect);
        return sneaking;
    },
});

export const sneakingNinjasStep = defineStep({
    id: "sneaking.ninjas",
    owner: "sneaking",
    requires: [
        "sneaking.progression",
        "sneaking.gemstones",
        "players.starSignMeritocracy",
        "account.core",
        "alchemy.tomeBubbles",
        "cards.core",
        "achievements.parsed",
        "companions.parsed",
        "compass.parsed",
        "emperor.core",
        "farming.landRanks",
        "hole.core",
        "jellyOperator.core",
        "legendTalents.core",
        "starsigns.labChip",
        "statues.core",
        "sushi.core",
        "votes.core",
        "oreMunchers.parsed",
    ],
    run: (sneaking, deps) => {
        const players = deps.get("players.starSignMeritocracy");
        const account = deps.get("account.core");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const cards = deps.get("cards.core");
        const achievements = deps.get("achievements.parsed");
        const companions = deps.get("companions.parsed");
        const compass = deps.get("compass.parsed");
        const emperor = deps.get("emperor.core");
        const farming = deps.get("farming.landRanks");
        const hole = deps.get("hole.core");
        const jellyOperator = deps.get("jellyOperator.core");
        const legendTalents = deps.get("legendTalents.core");
        const starSigns = deps.get("starsigns.labChip");
        const statues = deps.get("statues.core");
        const sushi = deps.get("sushi.core");
        const votes = deps.get("votes.core");
        const oreMunchers = deps.get("oreMunchers.parsed");

        let statueBonus = 0;
        const infiniteStarBonus = players.length > 0
            ? starSigns.infinityStarSigns.reduce((sum, sign) => sum + sign.getBonus("Ninja Twin Stealth"), 0)
            : 0;
        let starSignBonus = infiniteStarBonus;
        for (const player of players) {
            const playerStatues = statues.find(record => record.playerID == player.playerID)!;
            statueBonus = Math.max(statueBonus, playerStatues.statues.find(statue => statue.index == 26)!.getBonus());
            if (infiniteStarBonus == 0) {
                // Without an Infinite Star, project only the strongest actual aligned sign.
                const equippedStarBonus = player.starSigns.reduce((sum, sign) => sum + sign.getBonus("Ninja Twin Stealth"), 0);
                starSignBonus = Math.max(starSignBonus, equippedStarBonus);
            }
        }

        const landRankBonus = farming.landrankDatabase.getUpgradeBonusByIndex(4);
        const wayOfStealth = sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 13)!;
        const { goldBeadsBonus, goldScrollBonus, goldStarBonus } = sneaking.preparePermanentCharmBonuses(legendTalents.getBonusFromIndex(6));
        sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 11)!.updateGoldStarBonus(goldStarBonus);
        // Shared sign and statue inputs project actual account snapshots, not an inferred active character.
        const inputs: SneakingStealthInputs = {
            farmingMultiplier: 1 + landRankBonus * farming.farmingLevel / 100,
            compassBonus: compass.getUpgradeBonus(45),
            gambitBonus: hole.gambit.getBonus(11),
            goldBeadsBonus,
            alchemyAndStarSignBonus: alchemy.getBubbleBonusForKey("A10AllCharz") + starSignBonus,
            statueBonus,
            cardBonus: 4 * cards.find(card => card.id == "Crystal5")!.getLevels(),
            achievementBonus: 5 * Number(achievements.find(achievement => achievement.index == 368)!.completed),
            aquamarineBonus: sneaking.gemstones.find(gemstone => gemstone.gemstoneIndex == 0)!.getBonus(),
            ballotBonus: votes.getCurrentBonus(25),
            lampBonus: hole.lamp.getBonus(false, 2, 1),
            wellMultiplier: Math.max(1, hole.getSchematicBonus(54)),
            wayOfStealthBonus: wayOfStealth.getBonus(),
            funeralFlowerBonus: sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 21)!.getBonus(),
            fractalStealthUnlocked: account.isFractalStealthUnlocked(),
            emperorBonus: emperor.getEffectiveBonus(0),
            oreMunch22Bonus: oreMunchers.getUpgradeBonus(2, 2),
            sushiBonus: sushi.getBonusFromIndex(32),
            jellyBonus: jellyOperator.getObstructionBonus(16),
            sneakierStealthBonus: sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 23)!.getBonus(),
            companionBonus: getCompanionActiveBonus(companions, 163),
        };
        sneaking.updateNinjas(inputs, goldScrollBonus);
        return sneaking;
    },
});

export const sneakingOmnijadeStep = defineStep({
    id: "sneaking.omnijade",
    owner: "sneaking",
    requires: [
        "sneaking.ninjas",
        "companions.parsed",
        "gaming.core",
        "upgradeVault.parsed",
        "equinox.core",
    ],
    run: (sneaking, deps) => {
        const companions = deps.get("companions.parsed");
        const gaming = deps.get("gaming.core");
        const upgradeVault = deps.get("upgradeVault.parsed");
        const equinox = deps.get("equinox.core");

        sneaking.omnijade.update(
            sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 31)!.getBonus(),
            getCompanionActiveBonus(companions, 173),
        );
        // Gold Star was prepared with the ninja inputs; the remaining providers are now settled.
        sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 11)!.updateCharmCollector(
            sneaking.gemstones.find(gemstone => gemstone.gemstoneIndex == 7)!.getBonus(),
            gaming.getPaletteBonus(30),
            upgradeVault.getBonusForId(88),
            equinox.getChallengeBonus(53),
        );
        return sneaking;
    },
});

export const sneakingRatesStep = defineStep({
    id: "sneaking.rates",
    owner: "sneaking",
    requires: [
        "sneaking.core",
        "sneaking.ninjas",
        "players.starSignMeritocracy",
        "achievements.parsed",
        "alchemy.tomeBubbles",
        "arcade.bonuses",
        "cards.core",
        "companions.parsed",
        "compass.parsed",
        "cooking.core",
        "farming.core",
        "gems.parsed",
        "guild.parsed",
        "hole.core",
        "killroy.core",
        "lab.network",
        "legendTalents.core",
        "meritocraty.core",
        "rift.parsed",
        "sigils.core",
        "skilling.allSkillExperienceMultiplier",
        "slab.core",
        "stamps.settled",
        "starsigns.labChip",
        "summoning.core",
        "taskboard.parsed",
        "upgradeVault.parsed",
        "votes.core",
        "worship.totalizer",
    ],
    run: (sneaking, deps) => {
        const players = deps.get("players.starSignMeritocracy");
        const achievements = deps.get("achievements.parsed");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const arcade = deps.get("arcade.bonuses");
        const cards = deps.get("cards.core");
        const companions = deps.get("companions.parsed");
        const compass = deps.get("compass.parsed");
        const cooking = deps.get("cooking.core");
        const farming = deps.get("farming.core");
        const gemStore = deps.get("gems.parsed");
        const guild = deps.get("guild.parsed");
        const hole = deps.get("hole.core");
        const killroy = deps.get("killroy.core");
        const lab = deps.get("lab.network");
        const legendTalents = deps.get("legendTalents.core");
        const meritocraty = deps.get("meritocraty.core");
        const rift = deps.get("rift.parsed");
        const sigils = deps.get("sigils.core");
        const skilling = deps.get("skilling.allSkillExperienceMultiplier");
        const slab = deps.get("slab.core");
        const stamps = deps.get("stamps.settled");
        const starSigns = deps.get("starsigns.labChip");
        const summoning = deps.get("summoning.core");
        const taskBoard = deps.get("taskboard.parsed");
        const upgradeVault = deps.get("upgradeVault.parsed");
        const votes = deps.get("votes.core");
        const worship = deps.get("worship.totalizer");

        const skillMastery = rift.bonuses.find(bonus => bonus.name == "Skill Mastery") as SkillMastery;
        const { goldCoinBonus, goldEyeBonus, goldEnvelopeBonus } = sneaking.preparePermanentCharmBonuses(legendTalents.getBonusFromIndex(6));

        const resolveAccountStarSign = (bonusText: string): number => {
            const infiniteBonus = players.length > 0
                ? starSigns.infinityStarSigns.reduce((sum, sign) => sum + sign.getBonus(bonusText), 0)
                : 0;
            if (infiniteBonus !== 0) {
                return infiniteBonus;
            }
            let maxEquipped = 0;
            for (const player of players) {
                maxEquipped = Math.max(maxEquipped, player.starSigns.reduce((sum, sign) => sum + sign.getBonus(bonusText), 0));
            }
            return maxEquipped;
        };

        const pristine13 = sneaking.pristineCharms.find(charm => charm.data.itemId == 13)!;
        const pristine7 = sneaking.pristineCharms.find(charm => charm.data.itemId == 7)!;
        const companion163Bonus = getCompanionActiveBonus(companions, 163);
        const emporium17Unlocked = sneaking.jadeUpgrades.find(upgrade => upgrade.index === 17)!.purchased;

        const jadeInputs: SneakingJadeInputs = {
            currencyConduitBonus: sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 8)!.getBonus(),
            gem10Purchases: gemStore.purchases.find(purchase => purchase.no == 10)!.pucrhased,
            monumentWisdom2: hole.getMonumentBonus("Wisdom", 2),
            pristine13Bonus: pristine13.unlocked ? pristine13.data.x1 : 0,
            nl28Bonus: sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 28)!.getBonus(),
            goldCoinBonus,
            killroy2Bonus: killroy.sneakingJadeGainBonus,
            vialJadeBonus: alchemy.getVialBonusForKey("6Jade"),
            mealJadeBonus: cooking.getMealBonusForKey("zJade"),
            cardW6b4Bonus: 4 * cards.find(card => card.id == "w6b4")!.getLevels(),
            slab4Bonus: slab.getJadeCoinsBonus(lab.bonuses[15].getBonus(), emporium17Unlocked),
            stampJadeBonus: getStampBonusForKey(stamps as Stamp[][], "JadeCoin"),
            cropSc2Bonus: farming.cropScientist.getBonus(CropScientistBonusText.JadeCoinGain),
            summoningWin1Bonus: summoning.summonBonuses.find(bonus => bonus.index == 1)!.getBonus(),
            msa7Bonus: worship.totalizer.getBonus(TotalizerBonus.JadeCoin),
            sigil23Bonus: sigils.sigils[23].getBonus() * (1 + meritocraty.getCurrentBonus(21) / 100),
            arcade35Bonus: arcade.getBonus(35),
            vault81Bonus: upgradeVault.getBonusForId(81),
            starSign75Bonus: resolveAccountStarSign("Jade Gain (Multiplicative!)"),
            w6Merit3Bonus: taskBoard.merits.find(merit => merit.index == 43)!.getBonus(),
            riftSkill16Bonus: skillMastery.getSkillBonus(SkillsIndex.Sneaking, 1),
            compass41Bonus: compass.getUpgradeBonus(41),
            companion163Bonus,
            achieve366Bonus: 3 * Number(achievements.find(achievement => achievement.index == 366)!.completed),
            achieve369Bonus: 5 * Number(achievements.find(achievement => achievement.index == 369)!.completed),
            achieve367Bonus: 7 * Number(achievements.find(achievement => achievement.index == 367)!.completed),
            gemstone1Bonus: sneaking.gemstones.find(gemstone => gemstone.gemstoneIndex == 1)!.getBonus(),
            meritocracy6Bonus: meritocraty.getCurrentBonus(6),
            exotic58Bonus: farming.getExoticMarketBonusValue(58),
            goldEnvelopeBonus,
        };

        let talent431PrimaryBonus = 0;
        let talent431SecondaryBonus = 1;
        for (const recipient of players) {
            talent431PrimaryBonus = Math.max(talent431PrimaryBonus, Talent.getAccountTalentBonus(players as Player[], 431, recipient.finalTalentInputs, false));
            talent431SecondaryBonus = Math.max(talent431SecondaryBonus, Talent.getAccountTalentBonus(players as Player[], 431, recipient.finalTalentInputs, true));
        }

        const expInputs: SneakingExpInputs = {
            allSkillXpMulti: skilling.getAllSkillExperienceMultiplier(),
            nl2Bonus: sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 2)!.getBonus(),
            nl19Bonus: sneaking.sneakingUpgrades.find(upgrade => upgrade.index == 19)!.getBonus(),
            arcade52Bonus: arcade.getBonus(52),
            goldEyeBonus,
            compass49Bonus: compass.getUpgradeBonus(49),
            gemstone4Bonus: sneaking.gemstones.find(gemstone => gemstone.gemstoneIndex == 4)!.getBonus(),
            vialExpBonus: alchemy.getVialBonusForKey("6SneakEXP"),
            mealExpBonus: cooking.getMealBonusForKey("zSneakExp"),
            riftSkill16ExpBonus: skillMastery.getSkillBonus(SkillsIndex.Sneaking, 0),
            pristine7Bonus: pristine7.unlocked ? pristine7.data.x1 : 0,
            cardW6a4Bonus: 3 * cards.find(card => card.id == "w6a4")!.getLevels(),
            mainframe16Bonus: lab.bonuses[16].getBonus(),
            stampExpBonus: getStampBonusForKey(stamps as Stamp[][], "SneakExp"),
            starSign74Bonus: resolveAccountStarSign("Sneaking EXP"),
            guild14Bonus: guild.guildBonuses[14].getBonus(),
            talent431PrimaryBonus,
            achieve370Bonus: 10 * Number(achievements.find(achievement => achievement.index == 370)!.completed),
            votes25Bonus: votes.getCurrentBonus(25),
            vault82Bonus: upgradeVault.getBonusForId(82),
            summoningWin6Bonus: summoning.summonBonuses.find(bonus => bonus.index == 6)!.getBonus(),
            companion163Bonus,
            talent431SecondaryBonus,
        };

        for (const ninja of sneaking.players) {
            const floor = sneaking.floors[ninja.floor];
            const isSoloOnFloor = sneaking.players.filter(other => other.floor === ninja.floor).length === 1;
            const player = players.find(candidate => candidate.playerID === ninja.index);
            ninja.updateRates(
                floor?.jadePerAction ?? 0,
                floor?.xpPerAction ?? 0,
                isSoloOnFloor,
                jadeInputs,
                {
                    ...expInputs,
                    allSkillXpMulti: skilling.getAllSkillExperienceMultiplier(player),
                },
            );
        }
        return sneaking;
    },
});
