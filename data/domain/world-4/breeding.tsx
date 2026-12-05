import { Achievement } from "../achievements";
import { Alchemy } from "../world-2/alchemy/alchemy";
import { Cooking } from "./cooking";
import { initPetGeneRepo, PetGeneBase } from "../data/PetGeneRepo";
import { initPetUpgradeRepo, PetUpgradeBase } from "../data/PetUpgradeRepo";
import { initTerritoryFightRepo, TerritoryFightBase } from "../data/TerritoryFightRepo";
import { ImageData } from "../imageData";
import { Lab } from "./lab";
import { PetUpgradeModel } from "../model/petUpgradeModel";
import { TerritoryFightModel } from "../model/territoryFightModel";
import { PetGeneModel } from '../model/petGeneModel';
import { Player } from "../player";
import { SkillsIndex } from "../SkillsIndex";
import { AbilityTypeEnum } from "../enum/abilityTypeEnum";
import { initPetStatRepo, PetStatBase } from "../data/PetStatRepo";
import { PetStatModel } from "../model/petStatModel";
import { initRandoListRepo } from "../data/RandoListRepo";
import { GroupByFunction } from "../../utility";
import { InfiniteStarsBonus, Rift, SkillMastery } from "./rift";
import { Refinery } from "../world-3/construction/refinery";
import { Sailing } from "../world-5/sailing/sailing";
import { GemStore } from "../gemPurchases";
import { TaskBoard } from "../tasks";
import { Domain, RawData } from "../base/domain";
import { Item } from "../items";
import { StarSigns } from "../starsigns";
import { CropScientistBonusText, Farming } from "../world-6/farming";
import { Summoning } from "../world-6/summoning";
import type { Menagerie } from "../menagerie";
import type { Hole } from "../world-5/hole/hole";
import type { Gaming } from "../world-5/gaming";
import type { SushiStation } from "../world-7/sushi";
import type { Arcade } from "../world-2/arcade";
import type { UpgradeVault } from "../upgradeVault";
import type { Votes } from "../world-2/votes";
import { Talent, TalentConst } from "../talents";
import {
    baseContributor,
    createStatBreakdown,
    percentContributor,
    type StatBreakdown,
} from "../base/statBreakdown";

export const waveReqs = "2 5 8 12 15 20 25 35 50 65 80 100 125 150 175 200".split(" ").map(value => parseInt(value));

export const territoryNiceNames = [
    "Grasslands",
    "Jungle",
    "Encroaching Forest",
    "Tree Interior",
    "Stinky Sewers",
    "Desert Oasis",
    "Beach Docks",
    "Coarse Mountains",
    "Twilight Desert",
    "The Crypt",
    "Frosty Peaks",
    "Tundra Outback",
    "Crystal Caverns",
    "Pristalle Lake",
    "Arena",
    "Nebulon Mantle",
    "Starfield Skies",
    "Shores Of Eternity",
    "Molten Bay",
    "Smokey Lake",
    "Wurm Catacombs",
    "Spirit Fields",
    "Bamboo Forest",
    "Lullaby Airways",
    "Dharma Mesa",
    "Shallow Shoals",
]


export class PetGene {
    constructor(public index: number, public data: PetGeneModel) { }

    static fromBase(data: PetGeneBase[]): PetGene[] {
        return data.map(gene => new PetGene(gene.index, gene.data));
    }

    getImageData = (): ImageData => {
        return {
            location: `GeneReady${this.index}`,
            height: 44,
            width: 44
        }
    }
    // Image for the gene background -> Development\idleon-efficiency\data\icons\assets\graphics\1x\font-551.png
}

export class PetUpgrade {
    level: number = 0;
    gildedShellsAchiv: boolean = false;

    constructor(public index: number, public data: PetUpgradeModel) { }

    getImageData = (): ImageData => {
        if (this.index == 0) {
            return {
                height: 96,
                location: "Blank",
                width: 133
            };
        }
        return {
            location: `PetUpg${this.index - 1}`,
            height: 96,
            width: 133
        }
    }

    getBonus = () => {
        switch (this.index) {
            case 0:
            case 2:
            case 4:
                return this.level;
            case 1:
                return this.level * 4;
            case 3:
                return this.level * 25;
            case 5:
                return (this.level * 0.25 + 1) * Math.min(2, Math.max(1, 1 + .1 * (this.gildedShellsAchiv ? 1 : 0)));
            case 6:
                return this.level * 6;
            case 7:
                return this.level * 0.15 + 1;
            case 8:
                return this.level * 2 + 1;
            case 9:
                return this.level * 0.02 + 1;
            case 10:
                return this.level * 10;
            case 11:
                return Math.ceil(Math.pow(this.level, 0.698) * 12);
            case 12:
                return this.data.bonusQty * this.level;
            default: return 0;
        }
    }

    getCost = (matIndex: number) => {
        const baseCost = matIndex == 0 ? this.data.baseMatCost : this.data.baseCost;
        const costScale = matIndex == 0 ? this.data.costMatScale : this.data.costScale;

        return baseCost * (1 + this.level) * Math.pow(costScale, this.level);
    }

    getBonusText = () => {
        return this.data.boostEffect.replace(/}/g, this.getBonus().toString());
    }

    static fromBase(data: PetUpgradeBase[]): PetUpgrade[] {
        return data.map(upgrade => new PetUpgrade(upgrade.index, upgrade.data));
    }
}

interface ShinyBonusData {
    index: number
    text: string
    bonusPerLevel: number
}

export class Pet {
    shinyProgress: number = 0;
    shinyLevel: number = 0;
    private shinyLevelCap: number = 20;
    geneLevel: number = 0;
    breedingProgress: number = 0;
    breedingLevel: number = 0;

    geneUpgradeCostReduction: number = 0;

    // The index of the pet within their own world (it's not stored anywhere else)
    indexInWorld: number = 0;

    shinySpeed: number = 0;
    breedingSpeed: number = 0;

    constructor(public index: number, public data: PetStatModel, public gene: PetGene, public shinyBonus: ShinyBonusData, public power: number = 0) { }

    getTrekSpeed = (territoryIndex: number, sameTerritory: Pet[], territoryBefore: Pet[]) => {
        if (this.gene.data.abilityType === AbilityTypeEnum.Green) {
            switch (this.gene.data.name) {
                case 'Forager':
                    return this.power * 2;
                case 'Targeter':
                    // If we have pets in the territory before and the pet above is a targeter, multiply power by 5.
                    if (territoryBefore.length > territoryIndex && territoryBefore[territoryIndex].gene.data.name == "Targeter") {
                        return this.power * 5;
                    }
                    break;
                case 'Opticular':
                    // If has more power then every other pet in the territory, multiply power by 3.
                    if (sameTerritory.every(comparePet => comparePet.power <= this.power)) {
                        return this.power * 3;
                    }
                    break;
                case 'Borger':
                    // If the territory before has at least one Forager, multiply power by 10.
                    if (territoryBefore.some(pet => pet.gene.data.name === 'Forager')) {
                        return this.power * 10;
                    }
                    break;
            }
            return this.power;
        }
        return 0;
    }

    getFightPower = () => {
        if (this.gene.data.abilityType === AbilityTypeEnum.Red) {
            switch (this.gene.data.name) {
                case "Mercenary":
                    return this.power * 2;
            }
            return this.power;
        }
        return 0;
    }

    getGeneNextLevelCost = (currentLevel: number = this.geneLevel) => {
        return (10 + (5 + this.indexInWorld + currentLevel) + Math.pow(Math.max(this.indexInWorld - 3, 1), 1.7)) * Math.pow(Math.max(this.indexInWorld + 1 - 6, 1), 1.12) * Math.pow(1.052 + .01 * Math.floor(currentLevel / 10), currentLevel) * Math.max(0.01, 1 - this.geneUpgradeCostReduction / 100);
    }

    getBackgroundImageData = (): ImageData => {
        let cardNumber: number = 4;
        switch (this.gene.data.abilityType) {
            case AbilityTypeEnum.Green:
                cardNumber = 1;
                break;
            case AbilityTypeEnum.Red:
                cardNumber = 0;
                break;
            case AbilityTypeEnum.Special:
                cardNumber = 3;
                break;
        }

        return {
            location: `PetBackcard${cardNumber}`,
            height: 67,
            width: 67
        }
    }

    prepareShinyLevel(extendedShinyLevelsUnlocked: boolean): void {
        this.shinyLevelCap = extendedShinyLevelsUnlocked ? 30 : 20;
        this.shinyLevel = this.calculateShinyLevel();
    }

    calculateShinyLevel = () => {
        if (this.shinyProgress == 0) {
            return 0;
        }

        for (let shinyLevel = 0; shinyLevel < this.shinyLevelCap - 1; shinyLevel++) {
            const levelReq = Math.floor((1 + Math.pow(shinyLevel + 1, 1.6)) * Math.pow(1.7, shinyLevel + 1));
            // Shiny pets advance only after their progress exceeds the level requirement.
            if (this.shinyProgress <= levelReq) {
                return shinyLevel + 1;
            }
        }

        return this.shinyLevelCap;
    }

    calculateBreedingLevel = () => {
        return Math.min(9, Math.floor(Math.pow(this.getBreedabilityBonus() - 1, .8)) + 1);
    }

    getBreedabilityBonus = () => {
        return 1 + Math.log(Math.max(1, Math.pow(this.breedingProgress + 1, .725)));
    }

    getNextBreedingGoal = () => {
        // Breeding can't exceed lv.10 for now
        if (this.breedingLevel >= 10) return 0;
        return Math.pow(Math.pow(Math.E, Math.pow(this.breedingLevel, 1.25)), 1 / 0.725) - 1;
    }

    getShinyBonus = () => {
        return this.shinyBonus.bonusPerLevel * this.shinyLevel;
    }

    getShinyText = () => {
        return this.shinyBonus.text.replace(/{/g, this.getShinyBonus().toString());
    }

    getNextShinyGoal = () => {
        if (this.shinyLevel == 0) return 0;
        return Math.floor((1 + Math.pow(this.shinyLevel, 1.6)) * Math.pow(1.7, this.shinyLevel));
    }

    static fromBase(data: PetStatBase[], genes: PetGene[]): Pet[] {
        const randoList = initRandoListRepo();
        const allPets = data.map(pet => {
            const petGeneIndex = parseInt(randoList[55].data.elements[pet.data.unlockOrder - 1]);
            const shinyIndex = parseInt(randoList[90].data.elements[pet.data.unlockOrder]);
            return new Pet(pet.index, pet.data, genes[petGeneIndex], {
                bonusPerLevel: parseInt(randoList[92].data.elements[shinyIndex]),
                index: shinyIndex,
                text: randoList[91].data.elements[shinyIndex].replace(/_/g, " ")
            }, 0);
        });
        allPets.forEach(pet => {
            const sameWorldPets = allPets.filter(findPet => findPet.data.world == pet.data.world).slice().sort((pet1, pet2) => pet1.data.unlockOrder > pet2.data.unlockOrder ? 1 : -1);
            pet.indexInWorld = sameWorldPets.findIndex(findPet => findPet.index == pet.index);
        });
        return allPets;
    }
}

export interface Spice {
    type: string
    count: number
}

export class Territory {
    currentForagingRound: number = 0;
    currentProgress: number = 0;
    spiceRewards: Spice[] = [];
    pets: Pet[] = [];

    unlocked: boolean = false;

    // Trekking info
    trekkingFightPower = 0;
    trekkingSpeedHr = 0;

    constructor(public index: number, public data: TerritoryFightModel) { }

    getTrekReq = () => {
        const monolithicPets = this.pets.filter(pet => pet.gene.data.name === 'Monolithic').length;
        const baseMath = 1 + 0.02 / (monolithicPets / 5 + 1);
        return (this.data.trekReq + this.currentForagingRound) * Math.pow(baseMath, this.currentForagingRound);
    }

    setTrekInfo = (territoryBefore: Pet[], territoryAfter: Pet[], bloomingAxeBonus: number) => {
        // Nothing to set for a lock territory, skip.
        if (!this.unlocked) {
            return;
        }

        const baseForagingPower = this.pets.reduce((sum, pet, petIndex) => sum += pet.getTrekSpeed(petIndex, this.pets, territoryBefore), 0);
        const baseFightPower = this.pets.reduce((sum, pet) => sum += pet.getFightPower(), 0);

        const hasCombatPets = this.pets.some(pet => pet.gene.data.abilityType === AbilityTypeEnum.Red);
        const fleetersCount = this.pets.filter(pet => pet.gene.data.name === 'Fleeter').length;
        const flashyCount = hasCombatPets ? 0 : this.pets.filter(pet => pet.gene.data.name === 'Flashy').length;
        const fastidiousCount = !hasCombatPets ? 0 : this.pets.filter(pet => pet.gene.data.name === 'Fastidious').length;

        const miasmaBonus = (
            this.pets.some(pet => pet.gene.data.name === 'Miasma') // has Miasma pet
            // check that pet genes do not repeat
            && this.pets.map(pet => pet.gene.data.name).every((item, index, genes) => genes.indexOf(item) === index)
        ) ? 4 : 1;

        const territoryWithNeighbours = [...this.pets, ...territoryBefore, ...territoryAfter];

        const whalesCount = territoryWithNeighbours.filter(pet => pet.gene.data.name === 'Badumdum').length;
        const poopsCount = territoryWithNeighbours.filter(pet => pet.gene.data.name === 'Tsar').length;

        const totalForagingSpeed = baseForagingPower
            * Math.pow(1.3, fleetersCount)
            * Math.pow(1.2, whalesCount)
            * Math.pow(1.5, flashyCount)
            * Math.pow(1.5, fastidiousCount)
            * miasmaBonus; // x4 or x1 if conditions not met

        this.trekkingFightPower = (baseFightPower + baseForagingPower * bloomingAxeBonus)
            * Math.pow(1.5, poopsCount);

        this.trekkingSpeedHr = this.trekkingFightPower < this.data.fightPower ? 0 : totalForagingSpeed;
    }

    static fromBase = (data: TerritoryFightBase[]) => {
        return data.filter(territory => territory.data.battleName != "Filler Filler").map(territory => {
            const toReturn = new Territory(territory.index, { ...territory.data });
            // If index is over 14 (after arena territory index), the territory req is the one from the index before.
            if (toReturn.index > 14) {
                toReturn.data.trekReq = data[toReturn.index - 1].data.trekReq;
            }
            return toReturn;
        });
    }
}

export class Egg {
    constructor(public rarity: number) { }

    getImageData = (): ImageData => {
        return {
            location: `PetEgg${this.rarity}`,
            height: 43,
            width: 38
        }
    }
}

export class ShinyBonus {
    constructor(public data: ShinyBonusData, public totalLevels: number, public pets: Pet[]) { }

    updateTotalLevels = () => {
        this.totalLevels = this.pets.reduce((sum, pet) => sum + pet.shinyLevel, 0);
    }

    getBonus = () => {
        // Potentially add a switch case based on index.
        return this.data.bonusPerLevel * this.totalLevels;
    }
}

export class Breeding extends Domain {
    arenaWave: number = 0;
    private savedCrucibleWave = 0;
    private crucibleArenaLevel = 0;
    private crucibleThresholds: string[] = [];
    private totalShinyOverlevels = 0;
    territory: Territory[] = [];
    upgrade: PetUpgrade[] = [];
    genes: PetGene[] = [];
    eggs: Egg[] = [];
    eggCapacity: number = 0;
    eggsUnclaimed: number = 0;
    timeTillEgg: number = 0;
    totalEggTime: number = 0;

    basePets: Pet[] = [];
    fenceyardPets: Pet[] = [];
    storedPets: Pet[] = [];
    firstStoredPetPower: number = 0;
    shinyBonuses: ShinyBonus[] = [];

    speciesUnlocks: number[] = [];
    petWorldCount: number = 3;
    skillLevel: number = 0;
    deadCells: number = 0;
    greyDnaFromHole: number = 0;

    worldGenes: number[] = [];

    starSignUnlocked: boolean = false;
    starSignInfinity: boolean = false;

    shinySpeedMulti: number = 0;
    shinySpeedMultiWithSilkrode: number = 0;
    shinySpeedMultiWithoutStarSign: number = 0;
    shinySpeedBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.shinySpeed',
        name: 'Shiny Pet Level Speed',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    shinySpeedWithSilkrodeBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.shinySpeedWithSilkrode',
        name: 'Shiny Pet Level Speed (Silkrode)',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    shinySpeedWithoutStarSignBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.shinySpeedWithoutStarSign',
        name: 'Shiny Pet Level Speed (No Star Sign)',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });

    breedingSpeedMulti: number = 0;
    breedingSpeedMultiWithSilkrode: number = 0;
    breedingSpeedMultiWithoutStarSign: number = 0;
    breedabilitySpeedBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.breedabilitySpeed',
        name: 'Breedability Speed',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    breedabilitySpeedWithSilkrodeBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.breedabilitySpeedWithSilkrode',
        name: 'Breedability Speed (Silkrode)',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    breedabilitySpeedWithoutStarSignBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.breedabilitySpeedWithoutStarSign',
        name: 'Breedability Speed (No Star Sign)',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    eggIncubationSpeedBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.eggIncubationSpeed',
        name: 'Egg Incubation Speed',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    petDamageBreakdown: StatBreakdown = createStatBreakdown({
        id: 'breeding.petDamage',
        name: 'Pet Damage Multiplier',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });

    // Calculated
    petPowerFromTalent: number = 1;
    petDamageFromPalette: number = 0;
    petDamageFromSushi: number = 0;
    petDamageAdditiveBonus: number = 0;

    hasBonus = (bonusNumber: number) => {
        if (bonusNumber > waveReqs.length) {
            return false;
        }
        return this.arenaWave >= waveReqs[bonusNumber];
    }

    prepareCrucibleArenaLevel(crucibleUnlocked: boolean): void {
        let crucibleArenaLevel = 0;
        if (crucibleUnlocked) {
            while (crucibleArenaLevel < 16 && this.savedCrucibleWave >= Number(this.crucibleThresholds[crucibleArenaLevel])) {
                crucibleArenaLevel++;
            }
        }
        this.crucibleArenaLevel = crucibleArenaLevel;
    }

    prepareShinyLevels(extendedShinyLevelsUnlocked: boolean): void {
        this.totalShinyOverlevels = 0;
        this.basePets.forEach(pet => {
            pet.prepareShinyLevel(extendedShinyLevelsUnlocked);
            // Shiny overlevels count levels above 20 in the first four pet worlds.
            if (pet.data.world >= 0 && pet.data.world < 4) {
                this.totalShinyOverlevels += Math.max(0, pet.shinyLevel - 20);
            }
        });
        this.shinyBonuses.forEach(bonus => bonus.updateTotalLevels());
    }

    getTotalShinyOverlevels(): number {
        return this.totalShinyOverlevels;
    }

    getPetDamageMultiplier(): number {
        if (this.petDamageBreakdown.pools.length > 0) {
            return this.petDamageBreakdown.value;
        }
        // Shiny overlevels multiply pet combat damage separately from the shared percentage bonuses.
        return (1 + this.upgrade[6].getBonus() / 100)
            * (1 + this.petDamageFromPalette / 100)
            * (1 + 10 * this.totalShinyOverlevels / 100)
            * (1 + this.petDamageFromSushi / 100)
            * (1 + this.petDamageAdditiveBonus / 100);
    }

    getCrucibleBonus(index: number): number {
        return Number(this.crucibleArenaLevel > index);
    }

    getEstimatedGreyDnaPerTrash(): number {
        const crucibleMultiplier = 1 + (this.getCrucibleBonus(0) + this.getCrucibleBonus(6)
            + this.getCrucibleBonus(11) + this.getCrucibleBonus(13)) / 4;

        // Independent uniform rolls model the base reward on [3, 6).
        // Add the Hole reward before multiplying, then average the native final floor.
        const intervalStart = crucibleMultiplier * (3 + this.greyDnaFromHole);
        const intervalWidth = 3 * crucibleMultiplier;
        const wholeStart = Math.floor(intervalStart);
        const shiftedEnd = intervalStart - wholeStart + intervalWidth;
        const wholeEnd = Math.floor(shiftedEnd);

        return wholeStart + (wholeEnd * (wholeEnd - 1) / 2
            + wholeEnd * (shiftedEnd - wholeEnd)) / intervalWidth;
    }

    setTimeForEgg = (labBonus: number, mealBonus: number, alchemyBonus: number, achivementBonus: number, skillMasteryBonus: number, votingBonus: number = 0, achievementName: string = 'World 4 Achievement') => {
        this.eggIncubationSpeedBreakdown = createStatBreakdown({
            id: 'breeding.eggIncubationSpeed',
            name: 'Egg Incubation Speed',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'breeding.eggIncubationSpeed.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('breeding.eggIncubationSpeed.baseValue', 'Base Speed (7,200s per Egg)', 1, { sourceDomain: 'breeding' }),
                    ],
                },
                {
                    id: 'breeding.eggIncubationSpeed.bonuses',
                    label: 'Speed Bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('breeding.eggIncubationSpeed.labJewel11', 'Emerald Rhinestone Jewel', labBonus, { sourceDomain: 'lab' }),
                        percentContributor('breeding.eggIncubationSpeed.meal', 'Egg Incubation Meals', mealBonus, { sourceDomain: 'cooking' }),
                        percentContributor('breeding.eggIncubationSpeed.bubble', 'Egg Ink Bubble', alchemyBonus, { sourceDomain: 'alchemy' }),
                        percentContributor('breeding.eggIncubationSpeed.achieve220', achievementName, achivementBonus, { sourceDomain: 'achievements', cap: 10 }),
                        percentContributor('breeding.eggIncubationSpeed.rift', 'Skill Mastery: Breeding', skillMasteryBonus, { sourceDomain: 'rift', cap: 15 }),
                        percentContributor('breeding.eggIncubationSpeed.votes16', 'Weekly Ballot: Egg Incubation', votingBonus, { sourceDomain: 'votes' }),
                    ],
                },
            ],
        });
        this.totalEggTime = 7200 / this.eggIncubationSpeedBreakdown.value;
    }

    getShinySpeed = (starSignEquipped: boolean, silkrodeEquipped: boolean) => {
        return starSignEquipped ? (silkrodeEquipped ? this.shinySpeedMultiWithSilkrode : this.shinySpeedMulti) : this.shinySpeedMultiWithoutStarSign;
    }

    getShinySpeedBreakdown = (starSignEquipped: boolean, silkrodeEquipped: boolean): StatBreakdown => {
        return starSignEquipped
            ? (silkrodeEquipped ? this.shinySpeedWithSilkrodeBreakdown : this.shinySpeedBreakdown)
            : this.shinySpeedWithoutStarSignBreakdown;
    }

    getBreedingSpeed = (starSignEquipped: boolean, silkrodeEquipped: boolean) => {
        return starSignEquipped ? (silkrodeEquipped ? this.breedingSpeedMultiWithSilkrode : this.breedingSpeedMulti) : this.breedingSpeedMultiWithoutStarSign;
    }

    getBreedingSpeedBreakdown = (starSignEquipped: boolean, silkrodeEquipped: boolean): StatBreakdown => {
        return starSignEquipped
            ? (silkrodeEquipped ? this.breedabilitySpeedWithSilkrodeBreakdown : this.breedabilitySpeedBreakdown)
            : this.breedabilitySpeedWithoutStarSignBreakdown;
    }

    getStatRange = () => {
        if (this.skillLevel == 0) {
            return [0, 0];
        }

        let baseMath = Math.pow(4 * this.skillLevel + Math.pow(this.skillLevel / 2, 3), 0.85);
        const eggRarity = Math.min(1, Math.max(...this.eggs.map(egg => egg.rarity)));
        baseMath *= Math.min(2.1, Math.max(1, this.petPowerFromTalent)) * (1 + eggRarity / 8);

        const maxStat = baseMath * (Math.min(1.2 + this.skillLevel / 12, 4) * Math.pow(2.71828, -10 * 0) + 1);

        const maxRange = Math.max(0.1, 1 - ((eggRarity + 4) / 12) * 0.9);
        const minStat = baseMath * (Math.min(1.2 + this.skillLevel / 12, 4) * Math.pow(2.71828, -10 * maxRange) + 1);
        return [minStat, maxStat];
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Territory", perPlayer: false, default: [] },
            { key: "Breeding", perPlayer: false, default: [] },
            { key: "Pets", perPlayer: false, default: [] },
            { key: "PetsStored", perPlayer: false, default: [] },
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.territory = Territory.fromBase(initTerritoryFightRepo());
        this.upgrade = PetUpgrade.fromBase(initPetUpgradeRepo());
        this.genes = PetGene.fromBase(initPetGeneRepo());
        this.basePets = Pet.fromBase(initPetStatRepo(), this.genes);
        this.crucibleThresholds = initRandoListRepo()[115].data.elements;

        const worldCount = new Set(this.basePets.map(pet => pet.data.world)).size;
        // Gene and species wallets exist before save parsing so consumers can read every catalog world.
        this.worldGenes = Array(worldCount).fill(0);
        this.speciesUnlocks = Array(worldCount).fill(0);
        this.petWorldCount = 3;

        this.eggs = [];
        this.eggCapacity = 0;
        this.eggsUnclaimed = 0;
        this.timeTillEgg = 0;
        this.setTimeForEgg(0, 0, 0, 0, 0);
        this.fenceyardPets = [];
        this.storedPets = [];
        this.firstStoredPetPower = 0;
        this.skillLevel = 0;
        this.deadCells = 0;
        this.greyDnaFromHole = 0;
        this.arenaWave = 0;
        this.savedCrucibleWave = 0;
        this.crucibleArenaLevel = 0;
        this.totalShinyOverlevels = 0;
        this.starSignUnlocked = false;
        this.starSignInfinity = false;
        this.shinySpeedMulti = 1;
        this.shinySpeedMultiWithSilkrode = 1;
        this.shinySpeedMultiWithoutStarSign = 1;
        this.breedingSpeedMulti = 1;
        this.breedingSpeedMultiWithSilkrode = 1;
        this.breedingSpeedMultiWithoutStarSign = 1;
        this.petPowerFromTalent = 1;
        this.petDamageFromPalette = 0;
        this.petDamageFromSushi = 0;
        this.petDamageAdditiveBonus = 0;

        this.shinyBonuses = Array.from(
            GroupByFunction(this.basePets, (pet: Pet) => pet.shinyBonus.index),
            ([, pets]) => new ShinyBonus(pets[0].shinyBonus, 0, pets)
        );
        this.shinyBonuses.forEach(bonus => bonus.updateTotalLevels());

        return this;
    }

    parse(data: Map<string, any>): void {
        const breeding = data.get(this.getDataKey()) as Breeding;
        const optionList = data.get("OptLacc") as number[];
        breeding.savedCrucibleWave = Number(optionList[628] ?? 0);
        breeding.crucibleArenaLevel = 0;
        breeding.totalShinyOverlevels = 0;
        breeding.greyDnaFromHole = 0;
        breeding.petDamageFromPalette = 0;
        breeding.petDamageFromSushi = 0;
        breeding.petDamageAdditiveBonus = 0;

        const petsStored = (data.get("PetsStored") ?? []) as [string, number | string, number, number][];
        // Animalistic Ferocity uses the first raw slot, even when its species is filtered from the display list.
        // Empty storage starts with zero-power slots in the game. Replace this input before any parse early return.
        breeding.firstStoredPetPower = petsStored.length === 0 ? 0 : petsStored[0][2];
        breeding.petWorldCount = Math.max(3, optionList[117] ?? 0);
        const pets = data.get("Pets") as any[][];
        const territory = data.get("Territory") as any[][];
        const breedingData = data.get("Breeding") as number[][];

        if (petsStored.length == 0 || pets.length == 0 || territory.length == 0 || breedingData.length == 0) {
            return;
        }

        // Some breeding data has no "persistence", so we reset the previous data.
        breeding.eggs = [];
        breeding.territory.forEach(territory => territory.pets = []);
        breeding.fenceyardPets = [];
        breeding.storedPets = [];

        breeding.timeTillEgg = optionList[87];
        breeding.arenaWave = optionList[89];

        breedingData[0].forEach(egg => {
            breeding.eggs.push(new Egg(egg));
        });

        breeding.speciesUnlocks = breedingData[1];

        breedingData[2].forEach((upgrade, index) => {
            breeding.upgrade[index].level = upgrade;
        });

        const fencePets = pets.slice(0, 27);

        fencePets.forEach(pet => {
            if (pet[0] == "none") {
                return;
            }
            // If getting unknown gene, just default to the first gene as a fallback.
            const petGene = breeding.genes[pet[1] as number] ?? breeding.genes[0];
            const basePet = breeding.basePets.find(basePet => basePet.data.petId == pet[0] as string);
            if (basePet) {
                breeding.fenceyardPets.push(new Pet(basePet.index, basePet.data, petGene, basePet.shinyBonus, pet[2] as number));
            } else {
                console.log("Failed to find base pet", pet[0] as string)
            }
        });

        petsStored.forEach(pet => {
            if (pet[0] == "none") {
                return;
            }
            // If getting unknown gene, just default to the first gene as a fallback.
            const petGene = breeding.genes[pet[1] as number] ?? breeding.genes[0];
            const basePet = breeding.basePets.find(basePet => basePet.data.petId == pet[0] as string);
            if (basePet) {
                breeding.storedPets.push(new Pet(basePet.index, basePet.data, petGene, basePet.shinyBonus, pet[2] as number));
            } else {
                console.log("Failed to find base pet", pet[0] as string)
            }
        });

        const territoryFightsWon = optionList[85];

        territory.forEach((territory, index) => {
            // Lava does some weird math to skip territory 14 in some scenarios.
            const tIndex = Math.round(index + Math.floor((index + 86.1) / 100))
            if (tIndex < breeding.territory.length) {
                breeding.territory[tIndex].unlocked = index < territoryFightsWon;
                breeding.territory[tIndex].currentProgress = territory[0];
                breeding.territory[tIndex].currentForagingRound = territory[1]; // number of foraging rounds passed

                // Check index 3, 5, and 7. If not blank,
                // then get the name from that index and the current spice count from the next index.
                breeding.territory[tIndex].spiceRewards = [3, 5, 7]
                    .filter(i => territory[i] && territory[i] != 'Blank')
                    .map(i => ({ type: territory[i], count: territory[i + 1] }));

                const territoryPets = pets.slice(27 + (4 * index), 27 + (4 * index) + 4);

                territoryPets.forEach(pet => {
                    if (pet[0] == "none") {
                        return;
                    }
                    // If getting unknown gene, just default to the first gene as a fallback.
                    const petGene = breeding.genes[pet[1] as number] ?? breeding.genes[0];
                    const basePet = breeding.basePets.find(basePet => basePet.data.petId == pet[0] as string);
                    if (basePet) {
                        breeding.territory[tIndex].pets.push(new Pet(basePet.index, basePet.data, petGene, basePet.shinyBonus, pet[2] as number));
                    } else {
                        console.log("Failed to find base pet", pet[0] as string)
                    }
                });
            }
        });

        breeding.worldGenes = breedingData[3];
        breeding.deadCells = breeding.worldGenes[breeding.worldGenes.length - 1];

        // Calculate pet shiny levels, breeding level, and gene level
        GroupByFunction(breeding.basePets, (pet: Pet) => pet.data.world).forEach((worldPets, _) => {
            worldPets.forEach((pet, pIndex) => {
                pet.shinyProgress = breedingData[22 + pet.data.world][pIndex];
                pet.shinyLevel = pet.calculateShinyLevel();
                pet.breedingProgress = breedingData[13 + pet.data.world][pIndex];
                pet.breedingLevel = pet.calculateBreedingLevel();
                pet.geneLevel = breedingData[4 + pet.data.world][pIndex];

                pet.geneUpgradeCostReduction = breeding.upgrade[1].getBonus();
            });
        });

        // Recompute levels on the catalog records after pet progress is parsed.
        breeding.shinyBonuses.forEach(bonus => bonus.updateTotalLevels());
    }

    getTotalPetsFound(): number {
        let totalPetsFound = 0;
        for (let world = 0; world < this.petWorldCount; world++) {
            totalPetsFound += this.speciesUnlocks[world] ?? 0;
        }
        return totalPetsFound;
    }
}

export const petArenaBonuses = [
    { "desc": "Unlocks 3Rd Pet Battle Slot" },
    { "desc": "+25% Library Vip Membership" },
    { "desc": "1.20X Total Damage" },
    { "desc": "New Post Office Upgrade Crate" },
    { "desc": "Unlocks 4Th Pet Battle Slot" },
    { "desc": "1.5X Monster Cash" },
    { "desc": "New Post Office Upgrade Crate" },
    { "desc": "-50% Kitchen Upgrade Costs" },
    { "desc": "Unlocks 5Th Pet Battle Slot" },
    { "desc": "New Post Office Upgrade Crate" },
    { "desc": "+60% Library Vip Membership" },
    { "desc": "Can Equip 3Rd Large Bubble" },
    { "desc": "Unlocks 6Th Pet Battle Slot" },
    { "desc": "+20% Line Width For All Players" },
    { "desc": "2X Monster Cash" },
    { "desc": "1.40X Total Damage" }
]

// "Breeding":
// [
//     [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], // EGGS
//     [10,3,0,0,0,0,0,0],
//     [5,4,1,0,0,0,0,0,0,0,0,0,0], // UPGRADES
//     [129.02025711903048,139.839716262204,0,0,0,0,0,0,223.07304319999994],
//     [0,0,0,0,0,20,20,10,20,13,0,0,0,0,0,0,0],
//     [0,0,24,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0],
//     [0],
//     [0],
//     [0],
//     [0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0],
//     [0],
//     [0],
//     [0],
//     [0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
//     [0],
//     [0],
//     [0],
//     [0],
//     [0]
// ]

export const updateBreeding = (data: Map<string, any>) => {
    const breeding = data.get("breeding") as Breeding;
    const alchemy = data.get("alchemy") as Alchemy;
    const lab = data.get("lab") as Lab;
    const cooking = data.get("cooking") as Cooking;
    const players = data.get("players") as Player[];
    const achievements = data.get("achievements") as Achievement[];
    const rift = data.get("rift") as Rift;
    const gemStore = data.get("gems") as GemStore;
    const taskBoard = data.get("taskboard") as TaskBoard;

    const skillMastery = rift.bonuses.find(bonus => bonus.name == "Skill Mastery") as SkillMastery;

    const alchemyEggTimeBonus = alchemy.getBubbleBonusForKey("EggInc");
    const mealEggTimeBonus = cooking.meals.filter(meal => meal.bonusKey == "TimeEgg").reduce((sum, meal) => sum += meal.getBonus(), 0);
    const mainframeBonus = lab.jewels.find(jewel => jewel.active && jewel.data.description == "Reduces egg incubation time")?.getBonus() ?? 0;
    const achivementEggBonus = achievements[220].completed ? 10 : 0;
    const skillMasteryEggBonus = skillMastery.getSkillBonus(SkillsIndex.Breeding, 1);
    breeding.setTimeForEgg(mainframeBonus, mealEggTimeBonus, alchemyEggTimeBonus, achivementEggBonus, skillMasteryEggBonus);

    // Breeding level is universal, so just get it from the first player.
    breeding.skillLevel = players[0].skills.get(SkillsIndex.Breeding)?.level ?? 0;

    // Update Rarity of the Egg to know about Gilded Shells achievement.
    breeding.upgrade[5].gildedShellsAchiv = achievements[221].completed;

    // We don't actually need to do this inside the "update" function, but feels more right.
    breeding.territory.filter(territory => territory.index != 14).forEach((territory, index) => {
        // Lava does some weird math to skip territory 14 in some scenarios.
        const tIndex = Math.round(index + Math.floor((index + 86.1) / 100))
        const beforeIndex = index == 14 ? 13 : tIndex - 1;
        const afterIndex = index == 13 ? 15 : tIndex + 1;
        territory.setTrekInfo(
            breeding.territory[beforeIndex] ? breeding.territory[beforeIndex].pets : [],
            breeding.territory[afterIndex] ? breeding.territory[afterIndex].pets : [],
            breeding.upgrade[6].getBonus() / 100
        )
    })

    const eggCapacityUpgrade = gemStore.purchases.find(purchase => purchase.no == 119)?.pucrhased ?? 0;
    const breedingUpgradeLevel = breeding?.upgrade.find(upgrade => upgrade.data.upgradeName == "Egg Capacity")?.level ?? 0;
    const eggMerit = taskBoard.merits.find(merit => merit.descLine1.includes("egg capacity in the Nest"));
    breeding.eggCapacity = 3 + eggCapacityUpgrade + breedingUpgradeLevel + (eggMerit ? eggMerit.level * eggMerit.bonusPerLevel : 0);
    breeding.eggsUnclaimed = breeding.eggs.filter(egg => egg.rarity > 0).length;

    return breeding;
}
export const prepareBreedingCrucibleLevel = (data: Map<string, any>) => {
    const breeding = data.get("breeding") as Breeding;
    const menagerie = data.get("menagerie") as Menagerie;

    breeding.prepareCrucibleArenaLevel(menagerie.getUnlocks()[8].owned);

    return breeding;
};

export const prepareBreedingShinyLevels = (data: Map<string, unknown>): Breeding => {
    const breeding = data.get("breeding") as Breeding;
    const menagerie = data.get("menagerie") as Menagerie;

    breeding.prepareShinyLevels(menagerie.getUnlocks()[11].owned);

    return breeding;
};

export const updateAllShinyEffects = (data: Map<string, any>) => {
    const breeding = data.get("breeding") as Breeding;

    // Infinite Star Signs.
    const rift = data.get("rift") as Rift;
    const infiniteBonus = rift.bonuses.find(bonus => bonus.name == "Infinite Stars") as InfiniteStarsBonus;
    infiniteBonus.shinyBonus = breeding.shinyBonuses.find(bonus => bonus.data.index == 3)?.getBonus() ?? 0;

    // Faster Refinery
    const refinery = data.get("refinery") as Refinery;
    refinery.shinyBonusSpeed = breeding.shinyBonuses.find(bonus => bonus.data.index == 15)?.getBonus() ?? 0;

    // Minimum Travel time
    const sailing = data.get("sailing") as Sailing;
    sailing.shinyMinSpeedBonus = breeding.shinyBonuses.find(bonus => bonus.data.index == 18)?.getBonus() ?? 0;

    // Line width is handled inside lab since it already had breeding there, might refactor at some point.

    // All Meal bonuses
    const cooking = data.get("cooking") as Cooking;
    cooking.meals.forEach(meal => {
        meal.shinyBonus = breeding.shinyBonuses.find(bonus => bonus.data.index == 20)?.getBonus() ?? 0;;
    });
}

export const updateBreedingDisplayData = (data: Map<string, any>) => {
    const breeding = data.get("breeding") as Breeding;
    const starSigns = data.get("starsigns") as StarSigns;
    const mainframe = data.get("lab") as Lab;
    const farming = data.get("farming") as Farming;
    const summoning = data.get("summoning") as Summoning;
    const cooking = data.get("cooking") as Cooking;
    const achievements = data.get("achievements") as Achievement[];
    const hole = data.get("hole") as Hole;
    const gaming = data.get("gaming") as Gaming;
    const sushi = data.get("sushi") as SushiStation;
    const alchemy = data.get("alchemy") as Alchemy;
    const arcade = data.get("arcade") as Arcade;
    const upgradeVault = data.get("upgradeVault") as UpgradeVault;
    const players = data.get("players") as Player[];
    const votes = data.get("votes") as Votes;
    const rift = data.get("rift") as Rift;

    let arenaSpiritBonus = 0;
    for (const recipient of players) {
        // Use the best account recipient context and Arena Spirit's passive curve.
        arenaSpiritBonus = Math.max(arenaSpiritBonus,
            Talent.getAccountTalentBonus(players, TalentConst.ArenaSpiritIndex, recipient.finalTalentInputs, true));
    }

    const achievementPetDamage = achievements[222].completed ? 5 : 0;
    const starSignPetDamage = starSigns.infinityStarSigns.find(sign => sign.name === "Power Bowower")
        ?.getBonus("Pet DMG for Breeding Skill") ?? 0;
    const petDamageVial = alchemy.getVialBonusForKey("PetDmg");
    const petDamageMeal = cooking.getMealBonusForKey("PetDmg");
    const petDamageArcade = arcade.bonuses[30].getBonus();
    const petDamageVault = upgradeVault.getBonusForId(58);
    breeding.petDamageFromPalette = gaming.getPaletteBonus(26);
    breeding.petDamageFromSushi = sushi.getBonusFromIndex(10);
    // Arena Spirit joins the common percentage subtotal; it is not a separate multiplier.
    breeding.petDamageAdditiveBonus = petDamageVial
        + (achievementPetDamage + petDamageMeal + arenaSpiritBonus)
        + (starSignPetDamage + (petDamageArcade + petDamageVault));
    breeding.petDamageBreakdown = createStatBreakdown({
        id: 'breeding.petDamage',
        name: 'Pet Damage Multiplier',
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: 'breeding.petDamage.base',
                label: 'Base',
                kind: 'base',
                contributors: [
                    baseContributor('breeding.petDamage.baseValue', 'Base Multiplier', 1, { sourceDomain: 'breeding' }),
                ],
            },
            {
                id: 'breeding.petDamage.upgrade',
                label: 'Breeding Upgrade',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('breeding.petDamage.upgrade6', breeding.upgrade[6].data.upgradeName, breeding.upgrade[6].getBonus(), { sourceDomain: 'breeding' }),
                ],
            },
            {
                id: 'breeding.petDamage.palette',
                label: 'Gaming Palette',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('breeding.petDamage.palette26', 'Gaming Palette: Pet Damage', breeding.petDamageFromPalette, { sourceDomain: 'gaming' }),
                ],
            },
            {
                id: 'breeding.petDamage.overlevel',
                label: 'Shiny Overlevels',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('breeding.petDamage.overlevel', 'Shiny Overlevels', 10 * breeding.getTotalShinyOverlevels(), {
                        sourceDomain: 'breeding',
                        note: `${breeding.getTotalShinyOverlevels()} overlevels`,
                    }),
                ],
            },
            {
                id: 'breeding.petDamage.sushi',
                label: 'Sushi Station',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('breeding.petDamage.sushi10', 'Sushi Station: Pet Damage', breeding.petDamageFromSushi, { sourceDomain: 'sushi' }),
                ],
            },
            {
                id: 'breeding.petDamage.additive',
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('breeding.petDamage.vial', 'Alchemy Vial: Pet Damage', petDamageVial, { sourceDomain: 'alchemy' }),
                    percentContributor('breeding.petDamage.achievement222', achievements[222].data.name, achievementPetDamage, { sourceDomain: 'achievements' }),
                    percentContributor('breeding.petDamage.meal', 'Cooking Meals: Pet Damage', petDamageMeal, { sourceDomain: 'cooking' }),
                    percentContributor('breeding.petDamage.arenaSpirit', 'Arena Spirit Talent', arenaSpiritBonus, { sourceDomain: 'talents' }),
                    percentContributor('breeding.petDamage.starSign', 'Power Bowower Star Sign', starSignPetDamage, { sourceDomain: 'starSigns' }),
                    percentContributor('breeding.petDamage.arcade30', 'Arcade: Pet Damage', petDamageArcade, { sourceDomain: 'arcade' }),
                    percentContributor('breeding.petDamage.vault58', 'Upgrade Vault: Pet Damage', petDamageVault, { sourceDomain: 'upgradeVault' }),
                ],
            },
        ],
    });

    breeding.greyDnaFromHole = hole.getSchematicBonus(52) / 100;

    // Calculate Shiny speed multiplier
    const labEmeraldUlthuriteBonus = mainframe.jewels[15].getBonus();
    const shinyBonusSpeedFromShiny = breeding.shinyBonuses.find(bonus => bonus.data.index == 16)!.getBonus();
    const cropScientistBonus = farming.cropScientist.getBonus(CropScientistBonusText.ShinyPetLvlUpRate);
    const winnerBonus = summoning.summonBonuses.find(bonus => bonus.data.bonusId == 18)!.getBonus();
    const starsign57b = starSigns.unlockedStarSigns.find(sign => sign.name == "Breedabilli")?.getBonus("Shiny Pet LV spd") ?? 0;
    const shinyUpgradeBonus = breeding.upgrade[12].getBonus();
    const overlevelBonus = 10 * breeding.getTotalShinyOverlevels();
    const lampBonus = hole.lamp.getBonus(false, 0, 1);
    const buildShinySpeedBreakdown = (id: string, name: string, starSignValue: number): StatBreakdown => createStatBreakdown({
        id,
        name,
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: `${id}.base`,
                label: 'Base',
                kind: 'base',
                contributors: [
                    baseContributor(`${id}.baseValue`, 'Base Speed', 1, { sourceDomain: 'breeding' }),
                ],
            },
            {
                id: `${id}.additive`,
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'factor',
                reductionOrder: 'right',
                contributors: [
                    percentContributor(`${id}.labJewel`, mainframe.jewels[15].data.name, labEmeraldUlthuriteBonus, { sourceDomain: 'lab' }),
                    percentContributor(`${id}.shinyBonus`, 'Shiny Pet Passive Bonus', shinyBonusSpeedFromShiny, { sourceDomain: 'breeding' }),
                    percentContributor(`${id}.cropScientist`, 'Crop Scientist', cropScientistBonus, { sourceDomain: 'farming' }),
                    percentContributor(`${id}.starSign`, 'Breedabilli Star Sign', starSignValue, { sourceDomain: 'starSigns' }),
                    percentContributor(`${id}.upgrade12`, breeding.upgrade[12].data.upgradeName, shinyUpgradeBonus, { sourceDomain: 'breeding' }),
                ],
            },
            {
                id: `${id}.summoning`,
                label: 'Summoning',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${id}.winnerBonus`, 'Summoning Winner Bonus', winnerBonus, { sourceDomain: 'summoning' }),
                ],
            },
            {
                id: `${id}.overlevel`,
                label: 'Shiny Overlevels',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${id}.overlevelBonus`, 'Shiny Overlevels', overlevelBonus, {
                        sourceDomain: 'breeding',
                        note: `${breeding.getTotalShinyOverlevels()} overlevels`,
                    }),
                ],
            },
            {
                id: `${id}.lamp`,
                label: 'The Hole Lamp',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${id}.lampBonus`, 'Hole Lamp — Shiny Speed', lampBonus, { sourceDomain: 'hole' }),
                ],
            },
        ],
    });
    // Upgrade speed joins the additive bonuses; Shiny overlevels and Lamp each multiply the result.
    breeding.shinySpeedBreakdown = buildShinySpeedBreakdown('breeding.shinySpeed', 'Shiny Pet Level Speed', starsign57b);
    breeding.shinySpeedWithSilkrodeBreakdown = buildShinySpeedBreakdown('breeding.shinySpeedWithSilkrode', 'Shiny Pet Level Speed (Silkrode)', starsign57b * 2);
    breeding.shinySpeedWithoutStarSignBreakdown = buildShinySpeedBreakdown('breeding.shinySpeedWithoutStarSign', 'Shiny Pet Level Speed (No Star Sign)', 0);
    breeding.shinySpeedMulti = breeding.shinySpeedBreakdown.value;
    breeding.shinySpeedMultiWithSilkrode = breeding.shinySpeedWithSilkrodeBreakdown.value;
    breeding.shinySpeedMultiWithoutStarSign = breeding.shinySpeedWithoutStarSignBreakdown.value;

    // Calculate Breeding speed multiplier
    const starsign57a = starSigns.unlockedStarSigns.find(sign => sign.name == "Breedabilli")?.getBonus("Breedable Spd") ?? 0;
    const breedingUpgradeBonus = breeding.upgrade[3].getBonus();
    const mealBreedBonus = cooking.meals.filter(meal => meal.bonusKey == "Breed").reduce((sum, meal) => sum += meal.getBonus(), 0);
    const achievement218 = achievements[218].completed ? 20 : 0;
    const holeLamp01Bonus = hole.lamp.getBonus(false, 0, 1);
    const arcade49Bonus = arcade.bonuses[49].getBonus();

    const buildBreedabilitySpeedBreakdown = (id: string, name: string, starSignValue: number): StatBreakdown => createStatBreakdown({
        id,
        name,
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: `${id}.base`,
                label: 'Base',
                kind: 'base',
                contributors: [
                    baseContributor(`${id}.baseValue`, 'Base Speed', 1, { sourceDomain: 'breeding' }),
                ],
            },
            {
                id: `${id}.additive`,
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'factor',
                reductionOrder: 'right',
                contributors: [
                    percentContributor(`${id}.upgrade3`, breeding.upgrade[3].data.upgradeName, breedingUpgradeBonus, { sourceDomain: 'breeding' }),
                    percentContributor(`${id}.meal`, 'Eggplant Meal', mealBreedBonus, { sourceDomain: 'cooking' }),
                    percentContributor(`${id}.achieve218`, achievements[218].data.name, achievement218, { sourceDomain: 'achievements', cap: 20 }),
                    percentContributor(`${id}.starSign57a`, 'Breedabilli Star Sign', starSignValue, { sourceDomain: 'starSigns' }),
                ],
            },
            {
                id: `${id}.cropScientist`,
                label: 'Crop Scientist',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${id}.cropSc5`, 'Crop Scientist Bonus', cropScientistBonus, { sourceDomain: 'farming' }),
                ],
            },
            {
                id: `${id}.lamp`,
                label: 'Hole Lamp',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${id}.holeLamp01`, 'Hole Lamp Wish', holeLamp01Bonus, { sourceDomain: 'hole' }),
                ],
            },
            {
                id: `${id}.arcade`,
                label: 'Arcade',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor(`${id}.arcade49`, 'Breedability Rate', arcade49Bonus, { sourceDomain: 'arcade' }),
                ],
            },
        ],
    });
    breeding.breedabilitySpeedBreakdown = buildBreedabilitySpeedBreakdown('breeding.breedabilitySpeed', 'Breedability Speed', starsign57a);
    breeding.breedabilitySpeedWithSilkrodeBreakdown = buildBreedabilitySpeedBreakdown('breeding.breedabilitySpeedWithSilkrode', 'Breedability Speed (Silkrode)', starsign57a * 2);
    breeding.breedabilitySpeedWithoutStarSignBreakdown = buildBreedabilitySpeedBreakdown('breeding.breedabilitySpeedWithoutStarSign', 'Breedability Speed (No Star Sign)', 0);
    breeding.breedingSpeedMulti = breeding.breedabilitySpeedBreakdown.value;
    breeding.breedingSpeedMultiWithSilkrode = breeding.breedabilitySpeedWithSilkrodeBreakdown.value;
    breeding.breedingSpeedMultiWithoutStarSign = breeding.breedabilitySpeedWithoutStarSignBreakdown.value;

    // Refresh Egg Incubation Time now that Weekly Ballot (votes) is settled.
    const skillMastery = rift.bonuses.find(bonus => bonus.name == "Skill Mastery") as SkillMastery;
    const eggLabBonus = mainframe.jewels[11].getBonus();
    const eggMealBonus = cooking.getMealBonusForKey("TimeEgg");
    const eggBubbleBonus = alchemy.getBubbleBonusForKey("EggInc");
    const eggAchieveBonus = achievements[220].completed ? 10 : 0;
    const eggSkillMasteryBonus = skillMastery.getSkillBonus(SkillsIndex.Breeding, 1);
    const eggVoteBonus = votes.getCurrentBonus(16);
    breeding.setTimeForEgg(eggLabBonus, eggMealBonus, eggBubbleBonus, eggAchieveBonus, eggSkillMasteryBonus, eggVoteBonus, achievements[220].data.name);

    // Nice info to have for the UI
    breeding.starSignUnlocked = starSigns.isStarSignUnlocked("Breedabilli");
    breeding.starSignInfinity = (starSigns.infinityStarSigns.find(sign => sign.name == "Breedabilli") != undefined);

    return breeding;
}

// This is UI only so sticking it in the end in case we get more crazy level impacts in the future.
export const updateBeastMasterImpact = (data: Map<string, any>) => {
    const breeding = data.get("breeding") as Breeding;
    const players = data.get("players") as Player[];

    const bestBeastmaster = players.reduce((final, player) => final = (player.talents.find(talent => talent.skillIndex == 373)?.level ?? 0) > 0 && player.playerID > final.playerID ? player : final, players[0]);
    const curvitureTalent = bestBeastmaster.talents.find(talent => talent.skillIndex == 373)?.getBonus() ?? 0;

    breeding.petPowerFromTalent = curvitureTalent;
}
