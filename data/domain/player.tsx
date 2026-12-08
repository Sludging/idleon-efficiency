import { StarSignMap, StarSign } from './starsigns';
import { Box, initPostOffice, PostOfficeConst } from './world-2/postoffice';
import { ClassIndex, Talent, ClassTalentMap, GetTalentArray, TalentConst, ApocalypseChowTalent, EnhancedTalent, BloodMarrowTalent } from './talents';
import type { BeginnerBestClassTalent, TalentLevelInputs, WillOfTheEldestTalent } from './talents';
import { Card, CardInfo } from "./cards";
import { Item } from "./items";
import { EquipmentBonus } from './equipment-effects';
import { PlayerEquipment } from './equipment';
import type { GoldenFood } from './golden-food';
import { lavaLog, notUndefined } from '../utility';
import { Cloudsave, safeJsonParse } from "./cloudsave";
import { EnemyData, EnemyInfo } from "./enemies";
import { MapInfo } from "./maps";
import { Chip, chipSlotReq } from "./world-4/lab";
import { Bubble, CauldronIndex } from "./world-2/alchemy/alchemy";
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "./base/statBreakdown";
import { Prayer } from "./world-3/prayers";
import { PassiveType } from "./dungeons";
import { StampConsts, StampTab } from "./world-1/stamps";
import { Achievement } from "./achievements";
import { ImageData } from "./imageData";
import { SkillsIndex } from './SkillsIndex';
import { AFKTypeEnum } from './enum/aFKTypeEnum';
import { Shrine, ShrineConstants } from './world-3/construction/shrines';
import { Domain, RawData } from './base/domain';
import { defineStep } from './base/pipeline';

/** Read-only active bubble summary published by players.activeBubbles. */
export interface PlayerActiveBubblesOutput {
    readonly sheepOwned: boolean;
}

declare module './pipeline/capabilities' {
    interface DomainRegistry {
        players: Player[];
    }
    interface CapabilityMap {
        "players.activeBubbles": PlayerActiveBubblesOutput;
        "players.deathnote": Player[];
        "players.specialTalents": Player[];
        "players.talentLevelPreES": Player[];
        "players.talentLevelES": Player[];
        "players.starSigns": Player[];
        "players.cards": Player[];
        "players.labChips": Player[];
        "players.labNetwork": Player[];
        "players.talentPoints": Player[];
        "players.equipmentUniqueEffects": Player[];
        "players.talentContexts": Player[];
        "players.speedrunTalentPoints": Player[];
        "players.equipmentProperties": Player[];
        "players.final": Player[];
        "players.skillStatsDN": Player[];
        "players.starSignMeritocracy": Player[];
        "players.extraMaths": Player[];
        "players.libraryBookLevels": Player[];
        "players.talentPresentation": Player[];
        "players.combatBreakdowns": Player[];
    }
}
import { Equinox } from './world-3/equinox';
import { Sneaking } from './world-6/sneaking';
import { Grimoire } from './grimoire';
import { Tesseract } from './tesseract';
import { EquipmentSets } from './misc/equipmentSets';
import { Companion, getCompanionBonus, getCompanionActiveBonus } from './companions';
import { ConstructionMastery } from './world-4/rift';
import { Gaming } from './world-5/gaming';
import type { Gallery } from './world-7/gallery';
import type { HatRack } from './world-7/hatRack';
import type { CapeVine } from './world-4/capeVine';
import { PlayerHealth } from './player-health';
import { PlayerStats } from './player-stats';
import { initFishingToolkitRepo } from './data/FishingToolkitRepo';
import type { Speedrun } from './speedrun';
import type { TalentSourceGroups } from './talentSources';
import type { Library } from './world-3/construction/construction';
export type { TalentLevelInputs } from './talents';
const fishingToolkitRepo = initFishingToolkitRepo();

const SUPER_TALENT_SLOT_LIMIT = 20;
const SUPER_TALENT_CLASS_LEVEL_OFFSET = 400;
const SUPER_TALENT_CLASS_LEVELS_PER_POINT = 100;
const SUPER_TALENT_POINT_LIMIT = 20;
export const LUNARHEIM_TUNNEL_INDEX = 5;
export const LUNARHEIM_SUPER_TALENT_POINTS = 1;
export const MAROON_WARSHIP_TALENT_LEVELS = 1;



export class SkillData {
    constructor(public level: number, public currentXP: number, public xpReq: number) { }
}

export class ChipSlot {
    constructor(public chip: Chip | undefined, public lvlReq: number) { }
}

export enum Activity {
    Skilling = "Skilling",
    Fighting = "Fighting",
    Lab = "Lab",
    Divinity = "Divinity",
    Unknown = "Unknown",
}

interface LabInfo {
    lineWidth: number
    supped: boolean
    chips: ChipSlot[]
}

export enum TalentTab {
    FirstTab = "Basics",
    SecondTab = "Class",
    ThirdTab = "Subclass",
    FourthTab = "Elite Class",
    FifthTab = "",
    SpecialTab = "Star Talents"
}

interface TalentPoints {
    tab: TalentTab
    spent: number
    totalOwned: number
}

interface TalentPresentation {
    sources: TalentSourceGroups;
    bonusLevels: number;
    superTalentLevels: number;
    checkoutSummary: { requiredCheckouts: number; vipTalentsToBook: number };
}

export class Player {
    playerID: number;
    playerName: string;
    gear: PlayerEquipment = new PlayerEquipment();
    foodSlotsOwned: number = 0;
    stats: PlayerStats = new PlayerStats();
    fishingToolkitPower: number = 0;
    readonly health: PlayerHealth = new PlayerHealth();
    level: number = 0; // combine to one "class" class
    class: string = "Blank"; // combine to one "class" class
    classId: ClassIndex = ClassIndex.Beginner; // combine to one "class" class
    classExp: number = 0;
    classExpReq: number = 0;
    currentMonster: EnemyData | undefined; // TODO: Do BETTER!
    currentMap: string = "Blank";
    currentMapId: number = 0;
    starSigns: StarSign[] = [];
    money: number = 0;
    skills: Map<SkillsIndex, SkillData>;
    skillsRank: Map<SkillsIndex, number>;
    talents: Talent[] = [];
    activeSuperTalentIndexes: Set<number> = new Set();
    allPresetSuperTalentIndexes: Set<number> = new Set();
    finalTalentInputs!: TalentLevelInputs;
    beforeActiveBubbleMultiplierTalentInputs!: TalentLevelInputs;
    private appliedTalentInputs!: TalentLevelInputs;
    superTalentPoints: { total: number; spent: number; remaining: number } = { total: 0, spent: 0, remaining: 0 };
    talentPoints: TalentPoints[] = [];
    talentPresentation: TalentPresentation = {
        sources: { points: [], superLevels: [], ordinaryLevels: [] },
        bonusLevels: 0,
        superTalentLevels: 0,
        checkoutSummary: { requiredCheckouts: 0, vipTalentsToBook: 0 },
    };
    postOffice: Box[] = initPostOffice();
    activeBubblesString: string[] = [];
    activeBubbles: Bubble[] = [];
    afkFor: number = 0;
    currentCharge: number = 0;
    cardInfo: CardInfo | undefined = undefined; // TODO: Do BETTER!
    activeBuffs: Talent[] = [];
    activePrayers: number[] = [];
    savedPrayerSlotCount: number = 0;
    cooldown: Map<Talent, number> = new Map();
    invBagsUsed: Record<string, number> = {};
    labInfo: LabInfo = {
        lineWidth: 0,
        supped: false,
        chips: [...Array(chipSlotReq.length)].map((_, index) => new ChipSlot(undefined, chipSlotReq[index])),
    };
    killInfo: Map<number, number> = new Map();
    // Stats
    doubleClaimChance: StatBreakdown = createStatBreakdown({
        id: 'player.doubleClaimChance',
        name: 'Double XP Chance',
        format: 'percent',
        suffix: '%',
        max: 75,
        pools: [],
    });
    monsterCash: StatBreakdown = createStatBreakdown({
        id: 'player.monsterCash',
        name: 'Monster Cash',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });
    crystalChance: StatBreakdown = createStatBreakdown({
        id: 'player.crystalChance',
        name: 'Crystal Spawn Chance',
        format: 'inverse',
        prefix: '1 in ',
        pools: [],
    });
    buildSpeed: StatBreakdown = createStatBreakdown({
        id: 'player.buildSpeed',
        name: 'Build Speed',
        format: 'ratePerHour',
        suffix: '/HR',
        pools: [],
    });

    // Misc
    extraLevelsFromTalent: number = 0;
    extraLevelsFromBear: number = 0;
    extraLevelsFromES: number = 0;
    extraLevelsFromEquinox: number = 0;
    extraLevelsFromNinjaMastery: number = 0;
    extraLevelsFromAchievements: number = 0;
    extraLevelsFromKattlekrukSet: number = 0;
    extraLevelsFromGrimoire: number = 0;
    extraLevelsFromTesseract: number = 0;
    extraLevelsFromSuperBit: number = 0;
    royalGuardianAllTalentCap: number = 0;

    constructor(playerID: number, playerName: string) {
        this.playerID = playerID;
        this.playerName = playerName;
        this.skills = new Map<SkillsIndex, SkillData>();
        this.skillsRank = new Map<SkillsIndex, number>();
    }

    setActiveSuperTalentSlots(slots: readonly number[]): void {
        this.activeSuperTalentIndexes = new Set(slots);
        let spent = 0;
        for (let index = 0; index < Math.min(slots.length, SUPER_TALENT_SLOT_LIMIT); index++) {
            if (slots[index] !== -1) spent++;
        }
        this.superTalentPoints = { total: 0, spent, remaining: 0 };
    }

    getSuperTalentPointsFromClassLevel(classLevel: number = this.level): number {
        return Math.floor(Math.max(0, classLevel - SUPER_TALENT_CLASS_LEVEL_OFFSET) / SUPER_TALENT_CLASS_LEVELS_PER_POINT);
    }

    updateSuperTalentPoints(lunarheimLoreCompleted: boolean): void {
        const levelPoints = this.getSuperTalentPointsFromClassLevel();
        const total = Math.min(SUPER_TALENT_POINT_LIMIT, levelPoints + (lunarheimLoreCompleted ? LUNARHEIM_SUPER_TALENT_POINTS : 0));
        const spent = this.superTalentPoints.spent;
        this.superTalentPoints = { total, spent, remaining: Math.max(0, total - spent) };
    }

    getTalentPageProgress(talents: readonly Talent[]): { pointsRequiredToMax: number; isMaxed: boolean } {
        let pointsRequiredToMax = 0;
        let isMaxed = true;
        for (const talent of talents) {
            if (talent.bookMaxLevel > 0) {
                pointsRequiredToMax += talent.bookMaxLevel;
                if (talent.pointsSpent < talent.bookMaxLevel) isMaxed = false;
            }
        }
        return { pointsRequiredToMax, isMaxed };
    }

    prepareTalentPresentation(sources: TalentSourceGroups, library: Library): void {
        const pages = [...ClassTalentMap[this.classId], ...Array.from({ length: 5 }, (_, index) => `Special Talent ${index + 1}`)];
        const talentByIndex = new Map(this.talents.map(talent => [talent.skillIndex, talent]));
        const displayedTalents: Talent[] = [];
        for (const page of pages) {
            for (const original of GetTalentArray(page)) {
                const talent = talentByIndex.get(original.skillIndex);
                if (talent) {
                    displayedTalents.push(talent);
                }
            }
        }

        const inputs = this.currentTalentInputs;
        const ordinaryTalent = displayedTalents.find(talent => talent.skillIndex >= 0 && talent.skillIndex < 49);
        this.talentPresentation = {
            sources,
            bonusLevels: ordinaryTalent?.getExtraLevels(inputs, false) ?? 0,
            superTalentLevels: inputs.superTalentLevels,
            checkoutSummary: library.getBookCheckoutSummary(displayedTalents),
        };
    }

    getBaseClass = (): ClassIndex => {
        switch (this.classId) {
            case ClassIndex.Journeyman:
            case ClassIndex.Maestro:
            case ClassIndex.Voidwalker:
            case ClassIndex.Infinilyte:
                return ClassIndex.Journeyman;
            case ClassIndex.Warrior:
            case ClassIndex.Barbarian:
            case ClassIndex.Squire:
            case ClassIndex.Blood_Berserker:
            case ClassIndex.Death_Bringer:
            case ClassIndex.Divine_Knight:
            case ClassIndex.Royal_Guardian:
                return ClassIndex.Warrior;
            case ClassIndex.Archer:
            case ClassIndex.Bowman:
            case ClassIndex.Hunter:
            case ClassIndex.Siege_Breaker:
            case ClassIndex.Mayheim:
            case ClassIndex.Wind_Walker:
            case ClassIndex.Beast_Master:
                return ClassIndex.Archer;
            case ClassIndex.Mage:
            case ClassIndex.Wizard:
            case ClassIndex.Shaman:
            case ClassIndex.Elemental_Sorcerer:
            case ClassIndex.Spiritual_Monk:
            case ClassIndex.Bubonic_Conjuror:
            case ClassIndex.Arcane_Cultist:
                return ClassIndex.Mage;
            default: return ClassIndex.Beginner; // Is this really the best default?
        }
    }

    getSubClass = (): ClassIndex => {
        switch (this.classId) {
            case ClassIndex.Maestro:
            case ClassIndex.Voidwalker:
            case ClassIndex.Infinilyte:
                return ClassIndex.Maestro;
            case ClassIndex.Barbarian:
            case ClassIndex.Blood_Berserker:
            case ClassIndex.Death_Bringer:
                return ClassIndex.Barbarian;
            case ClassIndex.Squire:
            case ClassIndex.Divine_Knight:
            case ClassIndex.Royal_Guardian:
                return ClassIndex.Squire;
            case ClassIndex.Bowman:
            case ClassIndex.Siege_Breaker:
            case ClassIndex.Mayheim:
                return ClassIndex.Bowman;
            case ClassIndex.Hunter:
            case ClassIndex.Beast_Master:
            case ClassIndex.Wind_Walker:
                return ClassIndex.Hunter;
            case ClassIndex.Wizard:
            case ClassIndex.Elemental_Sorcerer:
            case ClassIndex.Spiritual_Monk:
                return ClassIndex.Wizard;
            case ClassIndex.Shaman:
            case ClassIndex.Bubonic_Conjuror:
            case ClassIndex.Arcane_Cultist:
                return ClassIndex.Shaman;
            default: return ClassIndex.None;
        }
    }

    getEliteClass = (): ClassIndex => {
        switch (this.classId) {
            case ClassIndex.Voidwalker:
            case ClassIndex.Infinilyte:
                return ClassIndex.Voidwalker;
            case ClassIndex.Blood_Berserker:
            case ClassIndex.Death_Bringer:
                return ClassIndex.Blood_Berserker;
            case ClassIndex.Divine_Knight:
            case ClassIndex.Royal_Guardian:
                return ClassIndex.Divine_Knight;
            case ClassIndex.Siege_Breaker:
            case ClassIndex.Mayheim:
                return ClassIndex.Siege_Breaker;
            case ClassIndex.Beast_Master:
            case ClassIndex.Wind_Walker:
                return ClassIndex.Beast_Master;
            case ClassIndex.Elemental_Sorcerer:
            case ClassIndex.Spiritual_Monk:
                return ClassIndex.Elemental_Sorcerer;
            case ClassIndex.Bubonic_Conjuror:
            case ClassIndex.Arcane_Cultist:
                return ClassIndex.Bubonic_Conjuror;
            default: return ClassIndex.None;
        }
    }

    getPlayerLetter = () => {
        switch (this.playerID) {
            case 0: return "_";
            case 1: return "a";
            case 2: return "b";
            case 3: return "c";
            case 4: return "d";
            case 5: return "e";
            case 6: return "f";
            case 7: return "g";
            case 8: return "h";
            case 9: return "i";
            default: return '';
        }
    }

    getClassImageData = (): ImageData => {
        return {
            location: `ClassIcons${this.classId.valueOf()}`,
            height: 36,
            width: 38
        }
    }

    // Return normal-character health, not temporary dungeon, Wraith, or Tempest health.
    getMaxHP(): number {
        return this.health.getMaxHP();
    }

    // Return persistent normal-character mana, not temporary dungeon mana.
    getMaxMP(): number {
        return this.health.getMaxMP();
    }

    getPostOfficeBonus(bonusKey: string): number {
        let total = 0;
        for (const box of this.postOffice) {
            for (let index = 0; index < box.bonuses.length; index++) {
                const bonus = box.bonuses[index];
                if (bonus.data.bonusKey === bonusKey) {
                    total += bonus.getBonus(box.level, index);
                }
            }
        }
        return total;
    }

    getTalentBonus = (skillIndex: number) => {
        return this.talents.find(talent => talent.skillIndex == skillIndex)?.getBonus() ?? 0;
    }

    // parseTalents creates these subclasses through Talent.fromBase.
    getTalent(skillIndex: 616): BeginnerBestClassTalent | undefined;
    getTalent(skillIndex: 620): WillOfTheEldestTalent | undefined;
    getTalent(skillIndex: number): Talent | undefined;
    getTalent(skillIndex: number): Talent | undefined {
        return this.talents.find(talent => talent.skillIndex == skillIndex);
    }


    getTalentBonusAtInputs(skillIndex: number, inputs: Readonly<TalentLevelInputs>, yBonus: boolean = false): number {
        const talent = this.getTalent(skillIndex);
        if (!talent || talent.pointsSpent <= 0.5) {
            return 0;
        }
        const extraLevels = talent.getExtraLevels(inputs,
            this.activeSuperTalentIndexes.has(skillIndex));
        return talent.getBonusAtLevel(talent.pointsSpent + extraLevels, false, yBonus);
    }

    get currentTalentInputs(): Readonly<TalentLevelInputs> {
        return this.appliedTalentInputs;
    }

    applyTalentLevelInputs(inputs: TalentLevelInputs): void {
        this.appliedTalentInputs = inputs;
        for (const talent of this.talents) {
            const extraLevels = talent.getExtraLevels(inputs, this.activeSuperTalentIndexes.has(talent.skillIndex));
            talent.level = talent.pointsSpent + (talent.pointsSpent > 0.5 ? extraLevels : 0);
            talent.maxLevel = talent.bookMaxLevel + extraLevels;
        }
    }


    markTalentAsEnhanced = (skillIndex: number) => {
        const talent = this.talents.find(talent => talent.skillIndex == skillIndex);
        if (talent && talent instanceof EnhancedTalent) {
            talent.isEnhanced = true;
        }
    }

    getTalentEnhancedBonus = (skillIndex: number) => {
        return this.talents.find(talent => talent.skillIndex == skillIndex)?.getEnhancedBonus() ?? 0;
    }

    getTalentMaxLevel = (skillIndex: number) => {
        return this.talents.find(talent => talent.skillIndex == skillIndex)?.maxLevel ?? 0;
    }

    getCurrentCooldown = (skillIndex: number) => {
        const skillCooldown = [...this.cooldown.entries()].filter(([talent, _]) => talent.skillIndex == skillIndex).pop()
        if (skillCooldown) {
            return Math.max(0, skillCooldown[1] - this.afkFor);
        }
        return 0;
    }


    getChipBonus = (stat: string): number => {
        let bonus = 0;
        for (const slot of this.labInfo.chips) {
            if (slot.chip?.data.stat == stat) {
                bonus += slot.chip.getBonus();
            }
        }
        return bonus;
    }




    setMonsterCash = (
        strBubbleBonus: number,
        wisBubbleBonus: number,
        agiBubbleBonus: number,
        mealBonus: number,
        petArenaBonus1: number,
        petArenaBonus2: number,
        labBonus: number,
        pristineBonus: number,
        vialBonus: number,
        dungeonBonus: number,
        guildBonus: number,
        prayers: Prayer[],
        arcadeBonus: number,
        goldenFood: GoldenFood,
        meta?: {
            labBonusName?: string;
            labBonusPotential?: number;
            pristineCharmName?: string;
            pristineCharmPotential?: number;
            guildBonusName?: string;
        },
    ) => {
        const gearBonus = this.gear.getBonus(EquipmentBonus.Money);
        const goldenFoodBonus = goldenFood.getMonsterCash(this);
        const cardBonus = Card.GetTotalBonusForId(this.cardInfo?.equippedCards ?? [], 11);
        const poBox = this.postOffice.find(box => box.index == 13);
        const boxBonus = poBox?.bonuses[2].getBonus(poBox.level, 2) ?? 0;
        const cashPrayer = prayers.find(actual => actual.index == 8);
        const prayerBonus = this.activePrayers.includes(8) ? (cashPrayer?.getBonus() ?? 0) : 0;

        const bubbleAtrributeMath = (strBubbleBonus * Math.floor(this.stats.strength / 250))
            + (agiBubbleBonus * Math.floor(this.stats.agility / 250))
            + (wisBubbleBonus * Math.floor(this.stats.wisdom / 250));
        const talent22 = this.talents.find(talent => talent.skillIndex == 22);
        const talent643 = this.talents.find(talent => talent.skillIndex == 643);
        const talent644 = this.talents.find(talent => talent.skillIndex == 644);
        const americaTipper = (talent644?.getBonus() ?? 0) * ((this.skills.get(SkillsIndex.Cooking)?.level ?? 0) / 10);
        const currentWorldBonus = 1 + Math.floor(this.currentMapId / 50);
        const talent22Bonus = talent22?.getBonus() ?? 0;
        const talent643Bonus = talent643?.getBonus() ?? 0;

        this.monsterCash = createStatBreakdown({
            id: 'player.monsterCash',
            name: 'Monster Cash',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [baseContributor('monsterCash.base', 'Base', 1, { maxed: true })],
                },
                {
                    id: 'multipliers',
                    label: 'Multipliers',
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('monsterCash.alchemy.bubbles', 'Alchemy Bubbles — STR / AGI / WIS Cash', 1 + bubbleAtrributeMath / 100, { sourceDomain: 'alchemy' }),
                        multiplierContributor('monsterCash.cooking.meals', 'Cooking Meals — Monster Cash', 1 + mealBonus / 100, { sourceDomain: 'cooking' }),
                        multiplierContributor('monsterCash.breeding.petArena', 'Breeding — Pet Arena (Waves 50 & 150)', 1 + (petArenaBonus1 * 0.5) + petArenaBonus2, {
                            sourceDomain: 'breeding',
                            potentialValue: 2.5,
                        }),
                        multiplierContributor('monsterCash.lab', `Lab — ${meta?.labBonusName ?? 'Fungi Finger Pocketer'}`, 1 + labBonus / 100, {
                            sourceDomain: 'lab',
                            potentialValue: meta?.labBonusPotential !== undefined && meta.labBonusPotential > 0 ? 1 + meta.labBonusPotential / 100 : undefined,
                        }),
                        multiplierContributor('monsterCash.sneaking.pristine', `Sneaking Pristine Charm — ${meta?.pristineCharmName ?? 'Monster Cash'}`, 1 + pristineBonus / 100, {
                            sourceDomain: 'sneaking',
                            potentialValue: meta?.pristineCharmPotential !== undefined && meta.pristineCharmPotential > 0 ? 1 + meta.pristineCharmPotential / 100 : undefined,
                        }),
                        multiplierContributor('monsterCash.prayers', `Prayer — ${cashPrayer?.data.name ?? 'Jawbreaker'}`, 1 + prayerBonus / 100, {
                            sourceDomain: 'prayers',
                            potentialValue: prayerBonus === 0 && cashPrayer && cashPrayer.level > 0 ? 1 + cashPrayer.getBonus() / 100 : undefined,
                        }),
                    ],
                },
                {
                    id: 'additivePercent',
                    label: 'Additive bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('monsterCash.alchemy.vial', 'Alchemy Vial — Dieter Drink', vialBonus, { sourceDomain: 'alchemy' }),
                        percentContributor('monsterCash.equipment', 'Equipment — Monster Cash', gearBonus, { sourceDomain: 'equipment' }),
                        percentContributor('monsterCash.cards', 'Cards — Monster Cash', cardBonus, { sourceDomain: 'cards' }),
                        percentContributor('monsterCash.talents.22', `Talent — ${talent22?.name ?? 'Chaching!'}`, talent22Bonus, { sourceDomain: 'talents' }),
                        percentContributor('monsterCash.dungeons', 'Dungeons Flurbo — Monster Cash', dungeonBonus, { sourceDomain: 'dungeons' }),
                        percentContributor('monsterCash.arcade', 'Arcade — Monster Cash', arcadeBonus, { sourceDomain: 'arcade' }),
                        percentContributor('monsterCash.postOffice', `Post Office — ${poBox?.name ?? 'Box of Unwanted Stats'}`, boxBonus, { sourceDomain: 'postOffice' }),
                        percentContributor('monsterCash.guild', `Guild — ${meta?.guildBonusName ?? 'Coin Supercharger'}`, guildBonus * currentWorldBonus, { sourceDomain: 'guild' }),
                        percentContributor('monsterCash.talents.643', `Star Talent — ${talent643?.name ?? 'Stonks!'}`, talent643Bonus, { sourceDomain: 'talents' }),
                        percentContributor('monsterCash.talents.americaTipper', `Star Talent — ${talent644?.name ?? 'American Tipper'}`, americaTipper, { sourceDomain: 'talents' }),
                        percentContributor('monsterCash.goldenFood', 'Golden Food — Monster Cash', goldenFoodBonus, { sourceDomain: 'goldenFood' }),
                    ],
                },
            ],
        });
    }

    setDoubleClaimChance = (
        bubbleBonus: number,
        bribeBonus: number,
        guildBonus: number,
        meta?: {
            bubbleName?: string;
            bribeName?: string;
            bribePotential?: number;
        },
    ) => {
        const cardBonus = Card.GetTotalBonusForId(this.cardInfo?.equippedCards ?? [], 47);
        const lazyCrateBox = this.postOffice.find(box => box.name == "Lazzzy Lootcrate");
        const boxBonus = lazyCrateBox?.bonuses[0].getBonus(lazyCrateBox.level, 0) ?? 0;

        this.doubleClaimChance = createStatBreakdown({
            id: 'player.doubleClaimChance',
            name: 'Double XP Chance',
            format: 'percent',
            suffix: '%',
            max: 75,
            pools: [
                {
                    id: 'additivePercent',
                    label: 'Additive bonuses',
                    kind: 'addPercent',
                    percentMode: 'raw',
                    contributors: [
                        percentContributor('doubleClaim.alchemy.bubble', `Alchemy Bubble — ${meta?.bubbleName ?? 'Unmade Darjeeling'}`, bubbleBonus, { sourceDomain: 'alchemy' }),
                        percentContributor('doubleClaim.bribes', `Bribe — ${meta?.bribeName ?? 'Double Exp Scheme'}`, bribeBonus, {
                            sourceDomain: 'bribes',
                            potentialValue: meta?.bribePotential,
                        }),
                        percentContributor('doubleClaim.guild', 'Guild — Anotha One', guildBonus, { sourceDomain: 'guild' }),
                        percentContributor('doubleClaim.cards', 'Cards — Double AFK Chance', Math.min(cardBonus, 20), { sourceDomain: 'cards', cap: 20, maxed: cardBonus >= 20 }),
                        percentContributor('doubleClaim.postOffice', 'Post Office — Lazzzy Lootcrate', boxBonus, { sourceDomain: 'postOffice' }),
                    ],
                },
                {
                    id: 'cap',
                    label: 'Cap',
                    kind: 'clamp',
                    max: 75,
                    contributors: [],
                },
            ],
        });
    }


    setCrystalChance = (crystalSpawnStamp: number, crystalShrine: Shrine) => {
        const shrineBonus = crystalShrine.getBonus(this.currentMapId);
        const cardBonus = this.cardInfo?.equippedCards.filter((card) => card.data.effect.includes("Crystal Mob Spawn Chance")).reduce((sum, card) => sum += card.getBonus(), 0) ?? 0;
        const crystalSpawnTalent = this.talents.find(x => x.skillIndex == TalentConst.CrystalSpawnIndex);
        const crystalForDaysTalent = this.talents.find(x => x.skillIndex == TalentConst.CrystalForDaysIndex);
        const crystalSpawnTalentBonus = crystalSpawnTalent?.getBonus() ?? 0;
        const crystalForDaysTalentBonus = crystalForDaysTalent?.getBonus() ?? 0;

        let postOfficeBonus = 0;
        let postOfficeBoxName = 'Non Predatory Loot Box';
        if (this.postOffice) {
            const nonPredatoryBox = this.postOffice[PostOfficeConst.NonPredatoryBoxIndex];
            if (nonPredatoryBox) {
                postOfficeBoxName = nonPredatoryBox.name;
                postOfficeBonus = nonPredatoryBox.level > 0 ? nonPredatoryBox.bonuses[2].getBonus(nonPredatoryBox.level, 2) : 0;
            }
        }

        const MULTIPLIER_GROUP = { id: 'multipliers', label: 'Multipliers' } as const;

        this.crystalChance = createStatBreakdown({
            id: 'player.crystalChance',
            name: 'Crystal Spawn Chance',
            format: 'inverse',
            prefix: '1 in ',
            pools: [
                {
                    id: 'base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [baseContributor('crystalChance.base', 'Base spawn rate', 5e-4, { maxed: true })],
                },
                {
                    id: 'talentSpawn',
                    label: 'Multipliers',
                    displayGroup: MULTIPLIER_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('crystalChance.talents.spawn', `Talent — ${crystalSpawnTalent?.name ?? 'Cmon Out Crystals'}`, 1 + crystalSpawnTalentBonus / 100, { sourceDomain: 'talents' }),
                    ],
                },
                {
                    id: 'postOfficeAndShrine',
                    label: 'Additive bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('crystalChance.postOffice', `Post Office — ${postOfficeBoxName}`, postOfficeBonus, { sourceDomain: 'postOffice' }),
                        percentContributor('crystalChance.shrines', `Shrine — ${crystalShrine.name}`, shrineBonus, { sourceDomain: 'shrines' }),
                    ],
                },
                {
                    id: 'multipliers',
                    label: 'Multipliers',
                    displayGroup: MULTIPLIER_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('crystalChance.talents.forDays', `Star Talent — ${crystalForDaysTalent?.name ?? 'Crystals 4 Dayys'}`, 1 + crystalForDaysTalentBonus / 100, { sourceDomain: 'talents' }),
                        multiplierContributor('crystalChance.stamps', 'Stamp — Crystallin', 1 + crystalSpawnStamp / 100, { sourceDomain: 'stamps' }),
                        multiplierContributor('crystalChance.cards', 'Cards — Crystal Mob Spawn Chance', 1 + cardBonus / 100, { sourceDomain: 'cards' }),
                    ],
                },
                {
                    id: 'inverse',
                    label: '1-in-N Odds',
                    kind: 'inverseFloor',
                    contributors: [],
                },
            ],
        });
    }

    setBuildSpeed = (
        stampsBonusBuildProd: number,
        constructionBubbleBonus: number,
        guildBonus5: number,
        gearBonus: number,
        achievement153: number,
        constructionMasteryBonus: number,
        vialBonusContspd: number,
        turtleVialBonus: number,
        arcadeBonus44: number,
        votingBonus18: number,
        vaultUpgrade48: number,
        sheepiesKilled: number,
        bubbaBonus1: number,
        atomCollider1: number,
        redoxSaltInStorage: number,
        winnerBonus13: number,
        paletteBonus25: number,
        meta?: {
            stampName?: string;
            bubbleName?: string;
            guildBonusName?: string;
            achievement153Name?: string;
            vaultUpgradeName?: string;
            palette25Name?: string;
        },
    ) => {
        const constructionLevel = this.skills.get(SkillsIndex.Construction)?.level || 0;
        const redoxSaltTalent = this.talents.find(x => x.skillIndex == 131);
        const redoxSaltTalentBonus = redoxSaltTalent?.getBonus() ?? 0;
        let postOfficeBonus = 0;
        if (this.postOffice) {
            const constructionBox = this.postOffice.find(box => box.name == "Construction Container");
            if (constructionBox) {
                postOfficeBonus = constructionBox.level > 0 ? constructionBox.bonuses[0].getBonus(constructionBox.level, 0) : 0;
            }
        }

        const baseSpeed = 3 * Math.pow(constructionLevel / 2 + .7, 1.6);
        const bubbleBonus = 1 + constructionLevel * constructionBubbleBonus / 100;
        const talentBonus = 1 + redoxSaltTalentBonus * (atomCollider1 + lavaLog(redoxSaltInStorage)) / 100;
        const winnerBonus = 1 + winnerBonus13 / 100;
        const paletteBonus = 1 + paletteBonus25 / 100;
        const vialTurtleBonus = 1 + turtleVialBonus / 100;
        const vaultBonus = vaultUpgrade48 * Math.floor(lavaLog(sheepiesKilled));

        const MULTIPLIER_GROUP = { id: 'multipliers', label: 'Multipliers' } as const;

        this.buildSpeed = createStatBreakdown({
            id: 'player.buildSpeed',
            name: 'Build Speed',
            format: 'ratePerHour',
            suffix: '/HR',
            pools: [
                {
                    id: 'base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('buildSpeed.base', 'Construction — Skill Level', baseSpeed, { sourceDomain: 'construction' }),
                    ],
                },
                {
                    id: 'bubble',
                    label: 'Multipliers',
                    displayGroup: MULTIPLIER_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('buildSpeed.alchemy.carpenter', `Alchemy Bubble — ${meta?.bubbleName ?? 'Carpenter'}`, bubbleBonus, { sourceDomain: 'alchemy' }),
                    ],
                },
                {
                    id: 'additivePercent',
                    label: 'Additive bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('buildSpeed.stamps', `Stamp — ${meta?.stampName ?? 'Build Speed'}`, stampsBonusBuildProd, { sourceDomain: 'stamps' }),
                        percentContributor('buildSpeed.postOffice', 'Post Office — Construction Container', postOfficeBonus, { sourceDomain: 'postOffice' }),
                        percentContributor('buildSpeed.guild', `Guild — ${meta?.guildBonusName ?? 'Make or Break'}`, guildBonus5, { sourceDomain: 'guild' }),
                        percentContributor('buildSpeed.equipment', 'Equipment — Build Speed', gearBonus, { sourceDomain: 'equipment' }),
                        percentContributor('buildSpeed.achievements.153', `Achievement — ${meta?.achievement153Name ?? 'Cog in the System'}`, achievement153, {
                            sourceDomain: 'achievements',
                            potentialValue: 5,
                            active: achievement153 > 0,
                            maxed: achievement153 > 0,
                        }),
                        percentContributor('buildSpeed.construction.mastery', 'Rift — Construction Mastery', constructionMasteryBonus, { sourceDomain: 'rift' }),
                        percentContributor('buildSpeed.alchemy.vialEquinoxFish', 'Alchemy Vial — Shinyfin Stew', vialBonusContspd, { sourceDomain: 'alchemy' }),
                        percentContributor('buildSpeed.arcade', 'Arcade — Build Speed', arcadeBonus44, { sourceDomain: 'arcade' }),
                        percentContributor('buildSpeed.votes', 'Weekly Ballot — Build Speed', votingBonus18, { sourceDomain: 'votes' }),
                        percentContributor('buildSpeed.upgradeVault', `Upgrade Vault — ${meta?.vaultUpgradeName ?? 'Buildie Sheepie'}`, vaultBonus, { sourceDomain: 'upgradeVault' }),
                        percentContributor('buildSpeed.bubba', 'Bubba — Build Speed', bubbaBonus1, { sourceDomain: 'bubba' }),
                    ],
                },
                {
                    id: 'multipliers',
                    label: 'Multipliers',
                    displayGroup: MULTIPLIER_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('buildSpeed.summoning.winner13', 'Summoning Winner — Build Speed', winnerBonus, { sourceDomain: 'summoning' }),
                        multiplierContributor('buildSpeed.gaming.palette25', `Gaming Palette — ${meta?.palette25Name ?? 'Peachy Pink'}`, paletteBonus, { sourceDomain: 'gaming' }),
                        multiplierContributor('buildSpeed.alchemy.vialTurtle', 'Alchemy Vial — Turtle Tisane', vialTurtleBonus, { sourceDomain: 'alchemy' }),
                        multiplierContributor('buildSpeed.talents.redoxSalt', `Talent — ${redoxSaltTalent?.name ?? 'Refinery Throttle'}`, talentBonus, { sourceDomain: 'talents' }),
                    ],
                },
            ],
        });
    }

    getActivityType = (): Activity => {
        if (this.currentMonster && this.currentMonster.details) {
            switch (this.currentMonster.details.AFKtype) {
                case AFKTypeEnum.Catching:
                case AFKTypeEnum.Choppin:
                case AFKTypeEnum.Cooking:
                case AFKTypeEnum.Fishing:
                case AFKTypeEnum.Mining:
                case AFKTypeEnum.Spelunking:
                    return Activity.Skilling;
                case AFKTypeEnum.Divinity:
                    return Activity.Divinity;
                case AFKTypeEnum.Fighting:
                    return Activity.Fighting;
                case AFKTypeEnum.Laboratory:
                    return Activity.Lab;
                default:
                    return Activity.Unknown
            }
        }
        else {
            return Activity.Unknown;
        }
    }

    static getActivityIcon = (afkType?: AFKTypeEnum): ImageData => {
        let imageLocation: string;
        switch (afkType) {
            case AFKTypeEnum.Catching:
                imageLocation = "ClassIcons47";
                break;
            case AFKTypeEnum.Choppin:
                imageLocation = "ClassIcons44";
                break;
            case AFKTypeEnum.Cooking:
                imageLocation = "ClassIcons51";
                break;
            case AFKTypeEnum.Fishing:
                imageLocation = "ClassIcons45";
                break;
            case AFKTypeEnum.Mining:
                imageLocation = "ClassIconsM";
                break;
            case AFKTypeEnum.Divinity:
                imageLocation = "ClassIcons55";
                break;
            case AFKTypeEnum.Fighting:
                imageLocation = "ClassIconsF";
                break;
            case AFKTypeEnum.Laboratory:
                imageLocation = "ClassIcons53";
                break;
            case AFKTypeEnum.PayingRespect:
                imageLocation = "ClassIconsFc";
                break;
            case AFKTypeEnum.Nothing:
                imageLocation = "ClassIconsNA1";
                break;
            case AFKTypeEnum.PayingRespect:
                imageLocation = "ClassIconsFc";
                break;
            case AFKTypeEnum.Spelunking:
                imageLocation = "ClassIcons60";
                break;
            default:
                imageLocation = "ClassIconsNA2";
                break;
        }

        return {
            location: imageLocation,
            height: 38,
            width: 36
        }
    }
}

const keyFunctionMap: Record<string, Function> = {
    "equipment": (doc: Cloudsave, player: Player, allItems: Item[]) => {
        player.gear = PlayerEquipment.parse(doc.get(`EquipOrder_${player.playerID}`), doc.get(`EquipQTY_${player.playerID}`), JSON.parse(doc.get(`EMm0_${player.playerID}`)), JSON.parse(doc.get(`EMm1_${player.playerID}`)), allItems);
    },
    "classProgress": (doc: Cloudsave, player: Player) => parseClassProgress(doc.get(`Lv0_${player.playerID}`), doc.get(`Exp0_${player.playerID}`), doc.get(`ExpReq0_${player.playerID}`), player),
    "class": (doc: Cloudsave, player: Player) => {
        player.class = ClassIndex[doc.get(`CharacterClass_${player.playerID}`)]?.replace(/_/g, " ") || "New Class?";
        player.classId = doc.get(`CharacterClass_${player.playerID}`) as ClassIndex;
    },
    "monster": (doc: Cloudsave, player: Player) => { player.currentMonster = EnemyInfo.find(enemy => enemy.id == doc.get(`AFKtarget_${player.playerID}`)) || doc.get(`AFKtarget_${player.playerID}`); },
    "map": (doc: Cloudsave, player: Player) => parseMap(doc.get(`CurrentMap_${player.playerID}`), player),
    "starsigns": (doc: Cloudsave, player: Player) => parseStarSigns(doc.get(`PVtStarSign_${player.playerID}`), player),
    "money": (doc: Cloudsave, player: Player) => { player.money = doc.get(`Money_${player.playerID}`) },
    "foodSlots": (doc: Cloudsave, player: Player) => { player.foodSlotsOwned = doc.get(`FoodSlO_${player.playerID}`); },
    "skills": (doc: Cloudsave, player: Player) => parseSkills(doc.get(`Lv0_${player.playerID}`), doc.get(`Exp0_${player.playerID}`), doc.get(`ExpReq0_${player.playerID}`), player),
    "fishingToolkit": (doc: Cloudsave, player: Player) => parseFishingToolkit(doc.get(`PVFishingToolkit_${player.playerID}`), player),
    "talents": (doc: Cloudsave, player: Player) => parseTalents(
        doc.get(`SL_${player.playerID}`),
        doc.get(`SM_${player.playerID}`),
        safeJsonParse(doc, "Spelunk", []) as number[][],
        safeJsonParse(doc, `PlayerStuff_${player.playerID}`, [0, 0])[1] ?? 0,
        player
    ),
    "postoffice": (doc: Cloudsave, player: Player) => parsePostOffice(doc.get(`POu_${player.playerID}`), player),
    "activeBubbles": (doc: Cloudsave, player: Player) => { player.activeBubblesString = (JSON.parse(doc.get('CauldronBubbles')) as string[][])[player.playerID] },
    "timeaway": (doc: Cloudsave, player: Player) => {
        const timeAway = JSON.parse(doc.get('TimeAway'));
        const time = new Date()
        const gapFromLastSave = (time.getTime() / 1000) - timeAway['Player'];
        // If less than 5 mintues from last time save was updated, just rely on save data
        if (gapFromLastSave < 60 * 5) {
            player.afkFor = timeAway['Player'] - (doc.get(`PTimeAway_${player.playerID}`) * 1000);
        }
        else {
            // otherwise try and guess the AFK time based by adding the time gap from now and last save time;
            player.afkFor = (timeAway['Player'] - (doc.get(`PTimeAway_${player.playerID}`) * 1000)) + gapFromLastSave;
        }

    },
    "playerstuff": (doc: Cloudsave, player: Player) => {
        const jsonStuff = safeJsonParse(doc, `PlayerStuff_${player.playerID}`, []);
        if (jsonStuff.length > 0) {
            player.currentCharge = jsonStuff[0];
        }
    },
    "cards": (doc: Cloudsave, player: Player) => {
        const currentCardSet = safeJsonParse(doc, `CSetEq_${player.playerID}`, new Map());
        const equippedCards = doc.get(`CardEquip_${player.playerID}`) as string[];
        const cards = safeJsonParse(doc, 'Cards0', {});
        player.cardInfo = new CardInfo(cards, currentCardSet, equippedCards);
    },
    "activebuffs": (doc: Cloudsave, player: Player) => {
        const activeBuffs = doc.get(`BuffsActive_${player.playerID}`) as Record<number, number>[];
        player.activeBuffs = activeBuffs.map((buff) => {
            return player.talents.find(x => x.skillIndex == buff[0]);
        }).filter(notUndefined)
    },
    "activePrayers": (doc: Cloudsave, player: Player) => {
        const activePrayers = safeJsonParse(doc, `Prayers_${player.playerID}`, []) as number[];
        player.savedPrayerSlotCount = activePrayers.length;
        player.activePrayers = activePrayers.filter((prayer) => prayer != -1);
    },
    "cooldowns": (doc: Cloudsave, player: Player) => {
        const talentCooldowns = safeJsonParse(doc, `AtkCD_${player.playerID}`, {}) as Record<string, number>;
        Object.entries(talentCooldowns).forEach(([talentId, cooldown]) => {
            const talent = player.talents.find((talent) => talent.skillIndex == parseInt(talentId));
            if (talent) {
                player.cooldown.set(talent, cooldown);
            }
        });
    },
    "invBagsUsed": (doc: Cloudsave, player: Player) => {
        const bagsUsed = JSON.parse(doc.get(`InvBagsUsed_${player.playerID}`)) as Record<string, number>;
        player.invBagsUsed = bagsUsed;
    },
};

const parsePostOffice = (postOffice: string, player: Player) => {
    const jsonPostOffice = JSON.parse(postOffice);
    player.postOffice.forEach((box, index) => {
        box.level = jsonPostOffice[index];
    });
}

const parseTalents = (talentLevels: string, talentMaxLevels: string, spelunkData: number[][], activePreset: number, player: Player) => {
    const jsonTalents = JSON.parse(talentLevels);
    const jsonMaxTalents = JSON.parse(talentMaxLevels);

    if (player.talents.length == 0) {
        const talentPageNames: string[] = ClassTalentMap[player.classId].concat(Array(5).fill("Blank").map((_, i) => `Special Talent ${i + 1}`))
        talentPageNames.forEach((page: string) => {
            player.talents = player.talents.concat(GetTalentArray(page));
        })
    }

    player.allPresetSuperTalentIndexes = new Set([
        ...(spelunkData[20 + player.playerID] ?? []),
        ...(spelunkData[32 + player.playerID] ?? []),
    ]);
    // Ordinary talent projection uses the active preset; account talent maxima use both presets.
    player.setActiveSuperTalentSlots(spelunkData[Math.round(20 + player.playerID + 12 * activePreset)] ?? []);
    player.talents.forEach((talent) => {
        talent.resetAccountBonusInputs();
        talent.libraryMaxLevel = undefined;
        talent.level = jsonTalents[talent.skillIndex] ?? 0;
        talent.pointsSpent = jsonTalents[talent.skillIndex] ?? 0;
        talent.maxLevel = jsonMaxTalents[talent.skillIndex] ?? 0;
        talent.bookMaxLevel = jsonMaxTalents[talent.skillIndex] ?? 0;
        talent.isSupered = player.activeSuperTalentIndexes.has(talent.skillIndex);
    })
    player.extraLevelsFromBear = 0;
    player.extraLevelsFromES = 0;
    player.extraLevelsFromTalent = 0;
    player.royalGuardianAllTalentCap = 0;

    // Update players talents levels due to elite class level increase talents.
    const extraLevels = Math.floor(player.talents.filter(talent => [149, 374, 539].includes(talent.skillIndex)).reduce((sum, value) => sum += value.getBonus(), 0))
    // Only update if different.
    if (player.extraLevelsFromTalent == 0 || player.extraLevelsFromTalent != extraLevels) {
        player.talents.filter(talent => ![149, 374, 539, 505].includes(talent.skillIndex) && talent.skillIndex <= 614 && !(49 <= talent.skillIndex && 59 >= talent.skillIndex))
            .forEach(talent => {
                talent.level += talent.level > 0 ? extraLevels : 0;
                talent.maxLevel += extraLevels;
            });
        player.extraLevelsFromTalent = extraLevels;
    }
}


const parseSkills = (skills: Array<number>, skillXP: Array<number>, skillXPReqs: Array<number>, player: Player) => {
    skills.forEach((skillLevel, skillIndex) => {
        // Only get the indexes we care about
        if (skillIndex in SkillsIndex) {
            // update the player skill level
            player.skills.set(skillIndex as SkillsIndex, new SkillData(skillLevel, skillXP[skillIndex], skillXPReqs[skillIndex]));
        }
    })
}

const parseFishingToolkit = (savedSelections: unknown, player: Player): void => {
    if (savedSelections === undefined) {
        player.fishingToolkitPower = 0;
        return;
    }

    const selections = typeof savedSelections === 'string'
        ? JSON.parse(savedSelections) as number[]
        : savedSelections as number[];
    const [weightIndex, lineIndex] = selections;
    const weight = fishingToolkitRepo.find(toolkit => toolkit.id === `Weight${weightIndex}`)!;
    const line = fishingToolkitRepo.find(toolkit => toolkit.id === `Line${lineIndex}`)!;
    player.fishingToolkitPower = weight.data.fishingPower + line.data.fishingPower;
};

const parseStarSigns = (starSigns: string, player: Player) => {
    if (starSigns == undefined) {
        return;
    }
    player.starSigns = starSigns.split(',').map((sign) => {
        if (sign && Object.keys(StarSignMap).includes(sign)) {
            const matchingSign = StarSignMap[Number(sign)].duplicate();
            matchingSign.aligned = true;
            return matchingSign;
        }
    }).filter(notUndefined);
}

const parseMap = (currentMap: number, player: Player) => {
    player.currentMapId = currentMap;
    if (currentMap < MapInfo.length) {
        player.currentMap = MapInfo[currentMap].data.map.name;
    }
}

const parseClassProgress = (lvZero: number[], skillXP: Array<number>, skillXPReqs: Array<number>, player: Player) => {
    player.level = lvZero[0];
    player.classExp = skillXP[0];
    player.classExpReq = skillXPReqs[0];
}


export class Players extends Domain {
    getRawKeys(): RawData[] {
        // Update this to cover all the sub-functions.
        return [];
    }
    init(_allItems: Item[], charCount: number) {
        return [...Array(charCount)].map((_, pIndex) => new Player(pIndex, `Player_${pIndex}`));
    }
    parse(data: Map<string, any>): void {
        const playerNames = data.get("playerNames") as string[];
        const charCount = data.get("charCount") as number;
        const allItems = data.get("itemsData") as Item[];

        const players = data.get(this.getDataKey()) as Player[];

        // Rebuild the roster cleanly so stale characters never survive across parses.
        players.length = 0;
        for (let playerIndex = 0; playerIndex < charCount; playerIndex++) {
            players.push(new Player(playerIndex, playerNames[playerIndex]));
        }

        // Prefer the direct Cloudsave instance when provided by buildSnapshot to avoid a JSON round-trip.
        const raw = (data.get("cloudsave") as Cloudsave | undefined) ?? Cloudsave.fromJSON(data.get("rawData"));

        players.map(player => {
            Object.entries(keyFunctionMap).forEach(([key, toExecute]) => {
                try {
                    if (key == "equipment") {
                        toExecute(raw, player, allItems);
                    }
                    else {
                        toExecute(raw, player);
                    }
                }
                catch (e) {
                    console.log(`Something went wrong parsing ${key}`);
                    console.debug(e);
                }
            });
        });

        // identify player ranking in each skill
        const allSkillsMap: Map<SkillsIndex, Array<number>> = new Map<SkillsIndex, Array<number>>();

        // record skill levels across all players in a map
        players.forEach((player) => {
            player.skills.forEach((skill, skillIndex) => {
                if (!allSkillsMap.has(skillIndex)) {
                    allSkillsMap.set(skillIndex, []);
                }
                allSkillsMap.get(skillIndex)?.push(skill.level);
            });
        });

        players.forEach((player) => {
            if (player) {
                for (const [skillIndex, skill] of player.skills) {
                    const sortedList = allSkillsMap.get(skillIndex)?.sort((a, b) => b - a);
                    if (sortedList) {
                        const skillRank = sortedList.indexOf(skill.level);
                        player.skillsRank.set(skillIndex, skillRank);
                    }
                }
            }
        })
    }
}

const getVoidwalkerFourthTabPointsOwned = (
    player: Player,
    speedrun: Readonly<Speedrun>,
    companions: readonly Companion[],
): number => {
    return Math.floor(Math.max(0, 1 + getCompanionActiveBonus(companions, 20)
        + player.getTalentBonusAtInputs(34, player.currentTalentInputs)
        + speedrun.getTalentPointEntitlement(player, player.currentTalentInputs)));
};

export const playersSpeedrunTalentPointsStep = defineStep({
    id: "players.speedrunTalentPoints",
    owner: "players",
    requires: ["players.talentContexts", "speedrun.core", "companions.parsed"],
    run: (players, deps) => {
        const speedrun = deps.get("speedrun.core");
        const companions = deps.get("companions.parsed");
        // Final talent inputs can change One Step Ahead after the general point update.
        for (const player of players) {
            if (player.classId === ClassIndex.Voidwalker) {
                player.talentPoints.find(points => points.tab === TalentTab.FourthTab)!.totalOwned =
                    getVoidwalkerFourthTabPointsOwned(player, speedrun, companions);
            }
        }
        return players;
    },
});

export const playersTalentPointsStep = defineStep({
    id: "players.talentPoints",
    owner: "players",
    requires: [
        "players.labNetwork",
        "account.parsed",
        "alchemy.core",
        "guild.parsed",
        "bribes.parsed",
        "islandExpeditions.core",
        "family.core",
        "stamps.parsed",
        "cards.core",
        "taskboard.parsed",
        "achievements.parsed",
        "speedrun.parsed",
        "sigils.core",
        "dungeons.parsed",
        "breeding.shinies",
        "arcade.bonuses",
        "companions.parsed",
        "upgradeVault.parsed",
        "spelunking.parsed",
    ],
    run: (players, deps) => {
        const account = deps.get("account.parsed");
        const alchemy = deps.get("alchemy.core");
        const guild = deps.get("guild.parsed");
        const bribes = deps.get("bribes.parsed");
        const islandExpeditions = deps.get("islandExpeditions.core");
        const family = deps.get("family.core");
        const stamps = deps.get("stamps.parsed");
        const cards = deps.get("cards.core");
        const taskBoard = deps.get("taskboard.parsed");
        const achievements = deps.get("achievements.parsed");
        const speedrun = deps.get("speedrun.parsed");
        const sigils = deps.get("sigils.core");
        const dungeonsData = deps.get("dungeons.parsed");
        const breeding = deps.get("breeding.shinies");
        const arcade = deps.get("arcade.bonuses");
        const companions = deps.get("companions.parsed");
        const upgradeVault = deps.get("upgradeVault.parsed");
        const spelunking = deps.get("spelunking.parsed");

    players.forEach(player => {
        player.updateSuperTalentPoints(spelunking.tunnels[LUNARHEIM_TUNNEL_INDEX].loreCompleted);
        player.talentPoints = [];
        const talentDL: number[] = [];
        const talentDLbonus: number[] = [];
        let talentDN4 = -3

        const skillsToUseForTalentPoints = [SkillsIndex.Mining, SkillsIndex.Smithing, SkillsIndex.Chopping,
        SkillsIndex.Fishing, SkillsIndex.Alchemy, SkillsIndex.Catching,
        SkillsIndex.Trapping, SkillsIndex.Construction, SkillsIndex.Worship];


        // Base talent points
        skillsToUseForTalentPoints.forEach(skillIndex => {
            talentDN4 += player.skills.get(skillIndex)?.level ?? 0;
        });
        talentDN4 += Math.round(player.getTalentBonus(275));
        talentDL.push(talentDN4);

        talentDN4 = 0;
        skillsToUseForTalentPoints.forEach(skillIndex => {
            talentDN4 += Math.floor((player.skills.get(skillIndex)?.level ?? 0) / 2);
        });
        talentDL.push(talentDN4);

        talentDN4 = 0;
        skillsToUseForTalentPoints.forEach(skillIndex => {
            talentDN4 += Math.floor((player.skills.get(skillIndex)?.level ?? 0) / 5);
        });
        talentDL.push(talentDN4);

        // Bonus talent points
        talentDLbonus.push(account.talentPointsOwned[0] ?? 0);
        talentDLbonus.push(account.talentPointsOwned[1] ?? 0);
        talentDLbonus.push(account.talentPointsOwned[2] ?? 0);
        talentDLbonus.push(account.talentPointsOwned[3] ?? 0);
        talentDLbonus.push(account.talentPointsOwned[4] ?? 0);
        talentDLbonus.push(account.talentPointsOwned[5] ?? 0);

        let bubbleBonus = 0;
        switch (true) {
            case player.getBaseClass() == ClassIndex.Archer:
            case player.getBaseClass() == ClassIndex.Beginner:
                const bubbleArcherIndex = alchemy.cauldrons[CauldronIndex.Quicc].bubbles.findIndex(bubble => bubble.data.bonusKey == "TalArchers");
                if (bubbleArcherIndex > -1) {
                    bubbleBonus = alchemy.getBonusForPlayer(player, 1, bubbleArcherIndex);
                }
                break;
            case player.getBaseClass() == ClassIndex.Warrior:
                const bubbleWarriorIndex = alchemy.cauldrons[CauldronIndex.Power].bubbles.findIndex(bubble => bubble.data.bonusKey == "TalWarrior");
                if (bubbleWarriorIndex > -1) {
                    bubbleBonus = alchemy.getBonusForPlayer(player, 0, bubbleWarriorIndex);
                }
                break;
            case player.getBaseClass() == ClassIndex.Mage:
                const bubbleMageIndex = alchemy.cauldrons[CauldronIndex.HighIQ].bubbles.findIndex(bubble => bubble.data.bonusKey == "TalWiz");
                if (bubbleMageIndex > -1) {
                    bubbleBonus = alchemy.getBonusForPlayer(player, 2, bubbleMageIndex);
                }
                break;
        }

        for (let f = 0; 4 > f; f++) {
            talentDLbonus[f] += bubbleBonus;
        }

        // Sum of all sources for talent points
        // First tab
        let firstTabPoints = 0;
        firstTabPoints = Math.floor((3 * (player.level - 1)) + talentDL[0] + talentDLbonus[0] +
            alchemy.getVialBonusForKey("Tab1Pts") +
            player.starSigns.reduce((sum, sign) => sum + sign.getBonus("Talent Points"), 0) +
            stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "Talent1" ? stamp.getBonus() : 0), 0) +
            (dungeonsData.passives.get(PassiveType.Flurbo)?.find(passive => passive.index == 1)?.getBonus() ?? 0) +
            (arcade.bonuses.find(bonus => bonus.index == 16)?.getBonus() ?? 0) +
            (achievements[54].completed ? 5 : 0) +
            (achievements[216].completed ? 6 : 0) +
            (breeding.shinyBonuses.find(bonus => bonus.data.index == 10)?.getBonus() ?? 0));
        player.talentPoints.push({ tab: TalentTab.FirstTab, spent: 0, totalOwned: firstTabPoints });

        // Second tab
        let secondTabPoints = 0;
        secondTabPoints = Math.floor((3 * (player.level - 9)) + talentDL[1] + talentDLbonus[1] +
            alchemy.getVialBonusForKey("Tab2Pts") +
            player.getTalentBonus(119) +
            player.getTalentBonus(299) +
            player.getTalentBonus(494) +
            player.getTalentBonus(44) +
            stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "Talent2" ? stamp.getBonus() : 0), 0) +
            (achievements[76].completed ? 2 : 0) +
            (achievements[78].completed ? 3 : 0) +
            (achievements[230].completed ? 8 : 0) +
            (dungeonsData.passives.get(PassiveType.Flurbo)?.find(passive => passive.index == 1)?.getBonus() ?? 0) +
            (breeding.shinyBonuses.find(bonus => bonus.data.index == 11)?.getBonus() ?? 0));
        player.talentPoints.push({ tab: TalentTab.SecondTab, spent: 0, totalOwned: secondTabPoints });

        // Third tab
        let thirdTabPoints = 0;
        thirdTabPoints = Math.floor((3 * (player.level - 29)) + talentDL[1] + talentDLbonus[2] +
            alchemy.getVialBonusForKey("Tab3Pts") +
            stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "Talent3" ? stamp.getBonus() : 0), 0) +
            (achievements[166].completed ? 5 : 0) +
            (achievements[170].completed ? 10 : 0) +
            (achievements[219].completed ? 8 : 0) +
            (dungeonsData.passives.get(PassiveType.Flurbo)?.find(passive => passive.index == 1)?.getBonus() ?? 0) +
            (breeding.shinyBonuses.find(bonus => bonus.data.index == 12)?.getBonus() ?? 0));
        player.talentPoints.push({ tab: TalentTab.ThirdTab, spent: 0, totalOwned: thirdTabPoints });

        // Fourth tab
        let fourthTabPoints = 0;
        if (player.classId === ClassIndex.Voidwalker) {
            fourthTabPoints = getVoidwalkerFourthTabPointsOwned(player, speedrun, companions);
        } else {
            fourthTabPoints = Math.floor(Math.max(0,
                3 * Math.min(player.level - 89, 100) +
                Math.max(0, 2 * (player.level - 189)) + talentDL[2] + talentDLbonus[3] +
                stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "Talent4" ? stamp.getBonus() : 0), 0) +
                (dungeonsData.passives.get(PassiveType.Flurbo)?.find(passive => passive.index == 1)?.getBonus() ?? 0) +
                Math.floor((player.skills.get(SkillsIndex.Divinity)?.level ?? 0) / 2) +
                alchemy.getVialBonusForKey("Tab4Pts") +
                (taskBoard.merits.find(merit => merit.index == 32)?.getBonus() ?? 0) +
                (achievements[292].completed ? 10 : 0) +
                (achievements[295].completed ? 10 : 0) +
                (achievements[239].completed ? 10 : 0) +
                (achievements[240].completed ? 15 : 0) +
                (achievements[241].completed ? 12 : 0) +
                (breeding.shinyBonuses.find(bonus => bonus.data.index == 13)?.getBonus() ?? 0)));
        }
        player.talentPoints.push({ tab: TalentTab.FourthTab, spent: 0, totalOwned: fourthTabPoints });

        // Fifth tab
        let fifthTabPoints = 0;
        fifthTabPoints = Math.floor(Math.max(0, 3 * (player.level - 149) + talentDL[2] + talentDLbonus[4] +
            stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "Talent5" ? stamp.getBonus() : 0), 0) +
            (dungeonsData.passives.get(PassiveType.Flurbo)?.find(passive => passive.index == 1)?.getBonus() ?? 0) +
            (taskBoard.merits.find(merit => merit.index == 40)?.getBonus() ?? 0)));
        player.talentPoints.push({ tab: TalentTab.FifthTab, spent: 0, totalOwned: fifthTabPoints });

        // Star talents
        let specialTabPoints = 0;
        specialTabPoints = Math.floor(player.level - 1 + talentDL[0] + talentDLbonus[5] +
            player.getTalentBonus(8) +
            player.getTalentBonus(622) +
            player.getTalentBonus(17) +
            (family.classBonus.get(ClassIndex.Wizard)?.getBonus(player) ?? 0) +
            stamps.flatMap(tab => tab).reduce((sum, stamp) => sum + (stamp.data.effect == "TalentS" ? stamp.getBonus() : 0), 0) +
            Math.floor(guild.guildBonuses.find(bonus => bonus.index == 11)?.getBonus() ?? 0) +
            (dungeonsData.passives.get(PassiveType.Flurbo)?.find(passive => passive.index == 1)?.getBonus() ?? 0) +
            Math.min(cards.find(card => card.id == "w4b2")?.getBonus() ?? 0, 50) +
            Math.min(cards.find(card => card.id == "Boss2C")?.getBonus() ?? 0, 100) +
            Math.min(cards.find(card => card.id == "fallEvent1")?.getBonus() ?? 0, 100) +
            (sigils.sigils.find(sigil => sigil.index == 9)?.getBonus() ?? 0) +
            (achievements[212].completed ? 10 : 0) +
            (achievements[289].completed ? 20 : 0) +
            (achievements[305].completed ? 20 : 0) +
            (breeding.shinyBonuses.find(bonus => bonus.data.index == 14)?.getBonus() ?? 0) +
            (bribes.find(bribe => bribe.bribeIndex == 32)?.getBonus() ?? 0) +
            upgradeVault.getBonusForId(53) +
            getCompanionBonus(companions, 20) +
            islandExpeditions.bonusStarTalentPoints);
        player.talentPoints.push({ tab: TalentTab.SpecialTab, spent: 0, totalOwned: specialTabPoints });

        // Calculate the points spent for each tab
        ClassTalentMap[ClassIndex[player.class.replace(/ /g, "_") as keyof typeof ClassIndex]].concat(["Special Talent 1", "Special Talent 2", "Special Talent 3", "Special Talent 4"]).forEach((talentPage, pageIndex) => {
            // special talents all share the same points value
            const pointsArrayIndex = talentPage.indexOf("Special Talent") == -1 ? pageIndex : player.talentPoints.length - 1;
            GetTalentArray(talentPage).forEach((originalTalent, _) => {
                const talent = player.talents.find(x => x.skillIndex == originalTalent.skillIndex);
                if (talent && pointsArrayIndex < player.talentPoints.length) {
                    player.talentPoints[pointsArrayIndex].spent += talent.pointsSpent;
                }
            });
        });
        });
        return players;
    },
});

export const playersStarSignsStep = defineStep({
    id: "players.starSigns",
    owner: "players",
    requires: ["players.talentLevelES", "starsigns.infinity"],
    run: (players, deps) => {
        const starSigns = deps.get("starsigns.infinity");

        // Apply Seraph Bonus to manually equipped star signs as the ones in InfinityStarSigns already have it
        const seraphCosmosBonus = starSigns.getSeraphCosmosBonus();
        players.forEach(player => {
            player.starSigns.filter(sign => !["Chronus Cosmos", "Hydron Cosmos", "Seraph Cosmos"].includes(sign.name)).forEach(sign => {
                if (sign.seraphCosmosBonus != seraphCosmosBonus) {
                    sign.seraphCosmosBonus = seraphCosmosBonus;
                }
            });
        });

        // Add Star signs impacted by infinity shiny pet bonus to star signs of the player
        starSigns.infinityStarSigns.forEach(starSign => {
            players.forEach(player => {
                // If player isn't manually aligned to this sign, add it
                if (!player.starSigns.find(sign => sign.name == starSign.name)) {
                    player.starSigns.push(starSign.duplicate(true));
                }
            });
        });
        return players;
    },
});

export const playersCardsStep = defineStep({
    id: "players.cards",
    owner: "players",
    requires: ["players.starSigns", "cards.core", "legendTalents.core"],
    run: (players, deps) => {
        const cards = deps.get("cards.core");
        const bonusEffectFromLegendTalents = deps.get("legendTalents.core").getBonusFromIndex(21);
        const cardsById = new Map(cards.map(card => [card.id, card]));
        // Update existing player objects so equipped references and slot-chip boosts remain intact.
        players.forEach(player => player.cardInfo?.cards.forEach(card => {
            const accountCard = cardsById.get(card.id)!;
            card.count = accountCard.count;
            card.gameThresholdCount = accountCard.gameThresholdCount;
            card.cardifiedLevel = accountCard.cardifiedLevel;
            card.passive = accountCard.passive;
            card.legendTalentBoost = bonusEffectFromLegendTalents;
        }));
        return players;
    },
});

export const playersDeathnoteStep = defineStep({
    id: "players.deathnote",
    owner: "players",
    requires: ["players.activeBubbles", "deathnote.core"],
    run: (players, deps) => {
        const deathnote = deps.get("deathnote.core");
        // Track player deathnote data on the player object as well.
        players.forEach(player => {
            player.killInfo = deathnote.playerKillsByMap.get(player.playerID)!;
        });
        return players;
    },
});

interface TalentLevelInputSources {
    readonly achievements: readonly Achievement[];
    readonly companions: readonly Companion[];
    readonly equinox: Readonly<Equinox>;
    readonly grimoire: Readonly<Grimoire>;
    readonly equipmentSets: Readonly<EquipmentSets>;
    readonly tesseract: Readonly<Tesseract>;
    readonly gaming: Readonly<Gaming>;
    readonly sneaking: Readonly<Sneaking>;
}

const getPlayerTalentLevelInputs = (
    sources: TalentLevelInputSources, player: Player, familyTalentLevels: number,
    minorLinkTalentLevels: number, superTalentLevels: number, allTalentCap: number,
): TalentLevelInputs => ({
    eliteTalentLevels: player.talents
        .filter(talent => [149, 374, 539].includes(talent.skillIndex) && talent.pointsSpent > 0)
        .reduce((sum, talent) => sum + talent.getBonus(), 0),
    achievementTalentLevels: sources.achievements[291].completed ? MAROON_WARSHIP_TALENT_LEVELS : 0,
    familyTalentLevels,
    companionTalentLevels: getCompanionActiveBonus(sources.companions, 1),
    minorLinkTalentLevels,
    equinoxTalentLevels: sources.equinox.upgrades[10].getBonus(),
    ninjaMasteryTalentLevels: sources.sneaking.getMasteryTalentLevels(),
    grimoireTalentLevels: sources.grimoire.getUpgradeBonus(39),
    equipmentTalentLevels: sources.equipmentSets.getSetBonus("KATTLEKRUK_SET"),
    tesseractTalentLevels: sources.tesseract.getUpgradeBonus(57),
    gamingTalentLevels: sources.gaming.isSuperbitPurchased(47) ? sources.gaming.getSuperbitTalentLevelsAtClassLevel(player.level) : 0,
    superTalentLevels,
    allTalentCap,
});

// Prepare inputs without Elemental Sorcerer levels. Family calculates its bonuses in game order.
export const playersTalentLevelPreESStep = defineStep({
    id: "players.talentLevelPreES",
    owner: "players",
    requires: [
        "players.specialTalents",
        "divinity.links",
        "legendTalents.core",
        "achievements.parsed",
        "companions.parsed",
        "equinox.parsed",
        "grimoire.core",
        "equipmentSets.parsed",
        "tesseract.core",
        "gaming.core",
        "sneaking.progression",
    ],
    run: (players, deps) => {
        const divinity = deps.get("divinity.links");
        const legendTalents = deps.get("legendTalents.core");
        const sources: TalentLevelInputSources = {
            achievements: deps.get("achievements.parsed"),
            companions: deps.get("companions.parsed"),
            equinox: deps.get("equinox.parsed"),
            grimoire: deps.get("grimoire.core"),
            equipmentSets: deps.get("equipmentSets.parsed"),
            tesseract: deps.get("tesseract.core"),
            gaming: deps.get("gaming.core"),
            sneaking: deps.get("sneaking.progression"),
        };
        for (const player of players) {
            const inputs = getPlayerTalentLevelInputs(sources, player, 0, divinity.getGodMinorLinkBonus(1, player), legendTalents.superTalentBonusLevels, 9999);
            player.extraLevelsFromTalent = Math.floor(inputs.eliteTalentLevels);
            player.extraLevelsFromAchievements = inputs.achievementTalentLevels;
            player.extraLevelsFromBear = Math.ceil(inputs.minorLinkTalentLevels);
            player.extraLevelsFromEquinox = inputs.equinoxTalentLevels;
            player.extraLevelsFromNinjaMastery = inputs.ninjaMasteryTalentLevels;
            player.extraLevelsFromGrimoire = inputs.grimoireTalentLevels;
            player.extraLevelsFromKattlekrukSet = inputs.equipmentTalentLevels;
            player.extraLevelsFromTesseract = inputs.tesseractTalentLevels;
            player.extraLevelsFromSuperBit = inputs.gamingTalentLevels;
            player.applyTalentLevelInputs(inputs);
        }
        return players;
    },
});

// Use the recipient's Family result without changing the inputs used to calculate it.
export const playersTalentLevelESStep = defineStep({
    id: "players.talentLevelES",
    owner: "players",
    requires: [
        "players.talentLevelPreES",
        "family.core",
        "divinity.links",
        "legendTalents.core",
        "royalArmory.early",
        "achievements.parsed",
        "companions.parsed",
        "equinox.parsed",
        "grimoire.core",
        "equipmentSets.parsed",
        "tesseract.core",
        "gaming.core",
        "sneaking.progression",
    ],
    run: (players, deps) => {
        const family = deps.get("family.core");
        const divinity = deps.get("divinity.links");
        const legendTalents = deps.get("legendTalents.core");
        const royalArmory = deps.get("royalArmory.early");
        const sources: TalentLevelInputSources = {
            achievements: deps.get("achievements.parsed"),
            companions: deps.get("companions.parsed"),
            equinox: deps.get("equinox.parsed"),
            grimoire: deps.get("grimoire.core"),
            equipmentSets: deps.get("equipmentSets.parsed"),
            tesseract: deps.get("tesseract.core"),
            gaming: deps.get("gaming.core"),
            sneaking: deps.get("sneaking.progression"),
        };
        for (const player of players) {
            const familyLevels = family.getClassBonus(ClassIndex.Elemental_Sorcerer)?.getBonus(player) ?? 0;
            const inputs = getPlayerTalentLevelInputs(sources, player, familyLevels, divinity.getGodMinorLinkBonus(1, player),
                legendTalents.superTalentBonusLevels, royalArmory.allTalentCapBonus);
            player.extraLevelsFromES = Math.floor(familyLevels);
            player.royalGuardianAllTalentCap = inputs.allTalentCap;
            player.finalTalentInputs = inputs;
            player.applyTalentLevelInputs(inputs);
        }
        return players;
    },
});

// Run after the shared producers and equipment bindings, before health and golden-food consumers.
export const playersTalentContextsStep = defineStep({
    id: "players.talentContexts",
    owner: "players",
    requires: [
        "players.equipmentUniqueEffects",
        "family.core",
        "divinity.links",
        "coralKid.core",
        "legendTalents.core",
        "royalArmory.early",
        "achievements.parsed",
        "companions.parsed",
        "equinox.parsed",
        "grimoire.core",
        "equipmentSets.parsed",
        "tesseract.core",
        "gaming.core",
        "sneaking.progression",
    ],
    run: (players, deps) => {
        const family = deps.get("family.core");
        const divinity = deps.get("divinity.links");
        const coralKid = deps.get("coralKid.core");
        const legendTalents = deps.get("legendTalents.core");
        const royalArmory = deps.get("royalArmory.early");
        const sources: TalentLevelInputSources = {
            achievements: deps.get("achievements.parsed"),
            companions: deps.get("companions.parsed"),
            equinox: deps.get("equinox.parsed"),
            grimoire: deps.get("grimoire.core"),
            equipmentSets: deps.get("equipmentSets.parsed"),
            tesseract: deps.get("tesseract.core"),
            gaming: deps.get("gaming.core"),
            sneaking: deps.get("sneaking.progression"),
        };
        const bearLinkedIds = new Set(divinity.getGodLinkedPlayerIds(1));
        const bearPassiveMax = divinity.getGodPassiveMax(1);
        for (const player of players) {
            const finalInputs = getPlayerTalentLevelInputs(sources, player,
                family.getClassBonus(ClassIndex.Elemental_Sorcerer)?.getBonus(player) ?? 0,
                divinity.getGodMinorLinkBonus(1, player), legendTalents.superTalentBonusLevels, royalArmory.allTalentCapBonus);
            const divinityLevel = player.skills.get(SkillsIndex.Divinity)!.level;
            // Both health and mana sample the same talent state before the active Divinity bubble exists.
            const earlyMinorLink = bearLinkedIds.has(player.playerID)
                ? ((1 + coralKid.getBonusFromIndex(3) / 100) * divinityLevel / (60 + divinityLevel)) * bearPassiveMax
                : 0;
            player.finalTalentInputs = finalInputs;
            player.beforeActiveBubbleMultiplierTalentInputs = { ...finalInputs, minorLinkTalentLevels: earlyMinorLink };
            player.applyTalentLevelInputs(finalInputs);
        }
        return players;
    },
});

// Handles enhanced talents and talents such as blood marrow.
// This is not the same as "Special Talents" page.
export const playersSpecialTalentsStep = defineStep({
    id: "players.specialTalents",
    owner: "players",
    requires: ["players.deathnote", "cooking.parsed"],
    run: (players, deps) => {
        const cooking = deps.get("cooking.parsed");

    // Find the highest level of the voidwalker "Enhancement Eclipse" talent.
    const enhancementLevel = Math.max(...players.flatMap(player => (player.talents.find(talent => talent.skillIndex == 49)?.level ?? 0)));
    switch (true) {
        case enhancementLevel >= 25:
            // Left Hand of Learning - Enhanced bonus is double xp for mman only.
            players.forEach(player => {
                player.markTalentAsEnhanced(42);
            });
        case enhancementLevel >= 50:
        // Pirate Flag - Gameplay only, I don't care.
        case enhancementLevel >= 75:
        // Radiant Chainbolt - Gameplay only, I don't care.
        case enhancementLevel >= 100:
            // Sleepin' On The Job - Enhanced bonus is skilling afk for mman.
            players.forEach(player => {
                player.markTalentAsEnhanced(79);
            });
        case enhancementLevel >= 125:
            // Apocalypse Chow
            players.forEach(player => {
                const apocalypseChow = player.getTalent(146) as ApocalypseChowTalent;
                if (apocalypseChow) {
                    apocalypseChow.killsOver100M = Array.from(player.killInfo.entries()).reduce((sum, [_, value]) => sum += value >= 1e8 ? 1 : 0, 0);
                    apocalypseChow.killsOver1M = Array.from(player.killInfo.entries()).reduce((sum, [_, value]) => sum += value >= 1e6 ? 1 : 0, 0);
                    player.markTalentAsEnhanced(146);
                }
            });
        case enhancementLevel >= 150:
        // Whale Wallop - Gameplay only, I don't care.
        case enhancementLevel >= 200:
            // Green Tube - All Skill Exp for everyone.
            players.forEach(player => {
                player.markTalentAsEnhanced(536);
            });
        case enhancementLevel >= 225:
        // Knightly Disciple - Gameplay only, I don't care.
        case enhancementLevel >= 250:
            // Lucky Charm - Skill exp on top of class exp.
            players.forEach(player => {
                player.markTalentAsEnhanced(35);
            });
            break;
    }

    // Update blood marrow talent total meals.
    const totalMeals = cooking.meals.reduce((sum, meal) => sum += meal.level, 0)
    players.flatMap(player => player.talents).filter(talent => talent.skillIndex == 59).forEach(talent => {
        const bloodMarrow = talent as BloodMarrowTalent;
        bloodMarrow.totalMeals = totalMeals;
    });
    return players;
    },
});


export const playersActiveBubblesStep = defineStep({
    id: "players.activeBubbles",
    owner: "players",
    requires: ["companions.parsed", "alchemy.parsed"],
    run: (players, deps) => {
        const companions = deps.get("companions.parsed");
        const alchemy = deps.get("alchemy.parsed");
        const sheepOwned = companions.some(companion => companion.id === 4 && companion.owned);

        if (sheepOwned) {
            const allBigBubbles = alchemy.cauldrons
                .flatMap(cauldron => cauldron.bubbles)
                .filter(bubble => bubble.data.bonusKey.includes("ACTIVE"));
            for (const player of players) {
                player.activeBubbles = [...allBigBubbles];
            }
            return { sheepOwned };
        }

        for (const player of players) {
            if (player.activeBubblesString.length > 0) {
                player.activeBubbles = player.activeBubblesString
                    .map(bubbleString => alchemy.getActiveBubble(bubbleString))
                    .filter(notUndefined);
            }
        }
        return { sheepOwned };
    },
    fallback: () => ({ sheepOwned: false }),
});

export const playersLabChipsStep = defineStep({
    id: "players.labChips",
    owner: "players",
    requires: ["lab.loadouts", "players.cards"],
    run: (players, deps) => {
        const lab = deps.get("lab.loadouts");

        // Reset chip state before applying the current per-player Lab loadouts.
        players.forEach(player => player.starSigns.forEach(sign => sign.hasChip = false));

        Object.entries(lab.playerChips).forEach(([playerIndex, chips]) => {
            const index = parseInt(playerIndex);
            chips.forEach((chip, chipIndex) => {
                players[index].labInfo.chips[chipIndex].chip = chip;
            });
            if (chips.some(chip => chip.data.name == "Omega Nanochip") && players[index].cardInfo) {
                players[index].cardInfo.equippedCards[0].chipBoost = 2;
            }
            if (chips.some(chip => chip.data.name == "Omega Motherboard") && players[index].cardInfo) {
                players[index].cardInfo.equippedCards[7].chipBoost = 2;
            }
            const hasSilkrode = chips.some(chip => chip.data.name == "Silkrode Nanochip");
            players[index].starSigns.forEach(sign => sign.hasChip = hasSilkrode);
        });

        return players;
    },
});

export const playersLabNetworkStep = defineStep({
    id: "players.labNetwork",
    owner: "players",
    requires: ["lab.network", "players.labChips"],
    run: (players, deps) => {
        const lab = deps.get("lab.network");
        for (const player of players) {
            player.labInfo.lineWidth = lab.getPlayerLineWidth(player.playerID);
            player.labInfo.supped = lab.isPlayerSupped(player.playerID);
        }
        return players;
    },
});

export const playersLibraryBookLevelsStep = defineStep({
    id: "players.libraryBookLevels",
    owner: "players",
    requires: ["players.extraMaths", "construction.libraryBookLevels"],
    run: (players, deps) => {
        const library = deps.get("construction.libraryBookLevels").library;
        for (const player of players) {
            const eligibleSkills = library.getEligibleTalentSkills(player.classId);
            for (const talent of player.talents) {
                talent.libraryMaxLevel = library.getTalentLibraryMaxLevel(eligibleSkills, talent.skillIndex);
            }
        }
        return players;
    },
});

export const playersEquipmentUniqueEffectsStep = defineStep({
    id: "players.equipmentUniqueEffects",
    owner: "players",
    requires: [
        "players.talentPoints",
        "obols.combinedStats",
        "gallery.core",
        "hatRack.core",
        "capeVine.core",
        "research.core",
    ],
    run: (players, deps) => {
        const obols = deps.get("obols.combinedStats");
        const gallery = deps.get("gallery.core") as Gallery;
        const hatRack = deps.get("hatRack.core") as HatRack;
        const capeVine = deps.get("capeVine.core") as CapeVine;
        const finalSlotResearchPercent = deps.get("research.core").getBonusForId(172);
        for (const player of players) {
            player.gear.updateUniqueEffects(player, { gallery, hatRack, capeVine, obols: obols.getStats(player.playerID) }, {
                pendantChip: player.getChipBonus("pend"),
                upperKeychainChip: player.getChipBonus("key1"),
                trophyChip: player.getChipBonus("troph"),
                finalSlotResearchPercent,
            });
        }
        return players;
    },
});

export const playersStarSignMeritocracyStep = defineStep({
    id: "players.starSignMeritocracy",
    owner: "players",
    requires: ["players.skillStatsDN", "skilling.skillEfficiencies", "starsigns.labChip", "meritocraty.core"],
    run: (players, deps) => {
        const starSigns = deps.get("starsigns.labChip");
        const currentBonus = deps.get("meritocraty.core").getCurrentBonus(22);
        const meritocratyBonus = starSigns.isStarSignUnlocked("Seraph Cosmos") ? currentBonus : 0;

        for (const player of players) {
            for (const sign of player.starSigns) {
                sign.meritocratyBonus = meritocratyBonus;
            }
        }
        return players;
    },
});

export const playersExtraMathsStep = defineStep({
    id: "players.extraMaths",
    owner: "players",
    requires: [
        "players.starSignMeritocracy",
        "alchemy.tomeBubbles",
        "guild.parsed",
        "bribes.parsed",
        "cooking.core",
        "breeding.core",
        "lab.network",
        "dungeons.parsed",
        "stamps.settled",
        "achievements.parsed",
        "arcade.rates",
        "shrines.core",
        "sneaking.core",
        "prayers.core",
        "goldenFood.core",
        "votes.core",
        "deathnote.core",
        "storage.core",
        "rift.infiniteStars",
        "upgradeVault.core",
        "bubba.core",
        "collider.core",
        "summoning.core",
        "gaming.core",
    ],
    run: (players, deps) => {
        const alchemy = deps.get("alchemy.tomeBubbles");
        const guild = deps.get("guild.parsed");
        const bribes = deps.get("bribes.parsed");
        const cooking = deps.get("cooking.core");
        const breeding = deps.get("breeding.core");
        const lab = deps.get("lab.network");
        const dungeons = deps.get("dungeons.parsed");
        const stamps = deps.get("stamps.settled");
        const achievementsInfo = deps.get("achievements.parsed");
        const arcade = deps.get("arcade.rates");
        const shrines = deps.get("shrines.core");
        const sneaking = deps.get("sneaking.core");
        const prayers = deps.get("prayers.core") as Prayer[];
        const goldenFood = deps.get("goldenFood.core") as GoldenFood;
        const votes = deps.get("votes.core");
        const deathnote = deps.get("deathnote.core");
        const storage = deps.get("storage.core");
        const rift = deps.get("rift.infiniteStars");
        const upgradeVault = deps.get("upgradeVault.core");
        const bubba = deps.get("bubba.core");
        const atomCollider = deps.get("collider.core");
        const summoning = deps.get("summoning.core");
        const gaming = deps.get("gaming.core");

    const skillMastery = rift.bonuses.find(bonus => bonus.name == "Construct Mastery") as ConstructionMastery;

    // Double claim chance.
    const doubleChanceGuildBonus = guild.guildBonuses.find(bonus => bonus.name == "Anotha One")?.getBonus() ?? 0;
    const doubleChanceBribe = bribes.find(bribe => bribe.bonus == "AfkDoubleEXP");
    const doubleChanceBribeBonus = doubleChanceBribe?.value ?? 0;
    const doubleChanceBubbleName = alchemy.cauldrons[CauldronIndex.Quicc]?.bubbles[19]?.name;

    // Monster Cash.
    const mealBonus = cooking.meals.filter(meal => meal.bonusKey == "Cash").reduce((sum, meal) => sum += meal.getBonus() ?? 0, 0);
    const petArenaBonus1 = breeding.hasBonus(5) ? 1 : 0;
    const petArenaBonus2 = breeding.hasBonus(14) ? 1 : 0;
    const labBonus9 = lab.bonuses.find(bonus => bonus.index == 9);
    const labBonus = labBonus9?.active ? labBonus9.getBonus() : 0;
    const vialBonus = alchemy.vials.find(vial => vial.name == "Dieter Drink")?.getBonus() ?? 0;
    const dungeonBonus = dungeons.passives.get(PassiveType.Flurbo)?.find(bonus => bonus.effect == "Monster Cash")?.getBonus() ?? 0;
    const guildBonus8Obj = guild.guildBonuses.find(bonus => bonus.index == 8);
    const guildBonus8 = guildBonus8Obj?.getBonus() ?? 0;
    const arcadeBonus = arcade.bonuses.filter(bonus => [10, 11].includes(bonus.index)).reduce((sum, bonus) => sum += bonus.getBonus(), 0);
    const pristineCharm16 = sneaking.pristineCharms.find(charm => charm.data.itemId == 16);

    // Crystal Spawn Chance
    const crystalSpawnStamp = stamps[StampTab.Misc][StampConsts.CrystallinIndex].getBonus();
    const crysalShrine = shrines[ShrineConstants.CrystalShrine];

    // Build Speed
    const buildSpeedStamp = stamps.flatMap(stamp => stamp).find(stamp => stamp.raw_name == "BuildProd");
    const buildSpeedStampBonus = buildSpeedStamp?.getBonus() || 0;
    const guildBonus5Obj = guild.guildBonuses.find(bonus => bonus.index == 5);
    const guildBonus5 = guildBonus5Obj?.getBonus() || 0;
    const achievement153 = achievementsInfo[153].completed ? 5 : 0;
    const constructionMasteryBonus = skillMastery.getBonusByIndex(4);
    const vialEquinoxFishBonus = alchemy.vials.find(vial => vial.name == "Shinyfin Stew")?.getBonus() || 0;
    const vialTurtleBonus = alchemy.vials.find(vial => vial.name == "Turtle Tisane")?.getBonus() || 0;
    const arcadeBonus44 = arcade.bonuses.find(bonus => bonus.index == 44)?.getBonus() || 0;
    const votingBonus18 = votes.getCurrentBonus(18);
    const vaultUpgrade48Obj = upgradeVault.bonuses.find(b => b.id == 48);
    const vaultUpgrade48 = upgradeVault.getBonusForId(48);
    const sheepiesKilled = deathnote.mobKillCount.get("sheep")?.reduce((sum, killCount) => sum += Math.round(killCount), 0) ?? 0;
    const bubbaBonus1 = bubba.getGlobalBonus(1);
    const atomCollider1 = atomCollider.atoms.find(atom => atom.index == 1)?.getBonus() || 0;
    const redoxSaltsOwned = storage.amountInStorage("Refinery1");
    const winnerBonus13 = summoning.summonBonuses.find(bonus => bonus.index == 13)?.getBonus() || 0;
    const palette25 = gaming.paletteColors.find(color => color.index === 25);
    const paletteBonus25 = gaming.getPaletteBonus(25);
    const carpenterBubbleName = alchemy.cauldrons[CauldronIndex.Power]?.bubbles[12]?.name;

    // Apply everything to players
    players.forEach(player => {
        // Double claim chance
        const doubleChanceBubbleBonus = alchemy.getBonusForPlayer(player, CauldronIndex.Quicc, 19);
        player.setDoubleClaimChance(doubleChanceBubbleBonus, doubleChanceBribeBonus, doubleChanceGuildBonus, {
            bubbleName: doubleChanceBubbleName,
            bribeName: doubleChanceBribe?.name,
            bribePotential: doubleChanceBribe?.value,
        });

        // monster cash
        const strBubbleBonus = alchemy.getBonusForPlayer(player, CauldronIndex.Power, 15);
        const wisBubbleBonus = alchemy.getBonusForPlayer(player, CauldronIndex.HighIQ, 15);
        const agiBubbleBonus = alchemy.getBonusForPlayer(player, CauldronIndex.Quicc, 15);

        player.setMonsterCash(strBubbleBonus, wisBubbleBonus, agiBubbleBonus, mealBonus,
            petArenaBonus1, petArenaBonus2, labBonus, ((pristineCharm16 && pristineCharm16.unlocked) ? pristineCharm16.data.x1 : 0), vialBonus,
            dungeonBonus, guildBonus8, prayers, arcadeBonus, goldenFood, {
                labBonusName: labBonus9?.name,
                labBonusPotential: labBonus9 && !labBonus9.active ? labBonus9.getBonus() : undefined,
                pristineCharmName: pristineCharm16?.data.name,
                pristineCharmPotential: pristineCharm16?.data.x1,
                guildBonusName: guildBonus8Obj?.name,
            });

        // Crystal spawn chance
        player.setCrystalChance(crystalSpawnStamp, crysalShrine);

        // Build Speed
        const constructionBubbleBonus = alchemy.getBonusForPlayer(player, CauldronIndex.Power, 12);
        player.setBuildSpeed(buildSpeedStampBonus, constructionBubbleBonus, guildBonus5, player.gear.getBonus(EquipmentBonus.BuildSpeed), achievement153, constructionMasteryBonus, vialEquinoxFishBonus, vialTurtleBonus,
            arcadeBonus44, votingBonus18, vaultUpgrade48, sheepiesKilled, bubbaBonus1, atomCollider1, redoxSaltsOwned, winnerBonus13, paletteBonus25, {
                stampName: buildSpeedStamp?.name,
                bubbleName: carpenterBubbleName,
                guildBonusName: guildBonus5Obj?.name,
                achievement153Name: achievementsInfo[153].data.name,
                vaultUpgradeName: vaultUpgrade48Obj?.data.name?.replace(/\s*製\s*$/, ''),
                palette25Name: palette25?.name,
            });
    });
    return players;
    },
});


// if ("FoodNOTconsume" == n) {
//     var Ki = 90 + 5 * w._customBlock_MainframeBonus(108),
//         $i = b.engine.getGameAttribute("DNSM"),
//         eo = null != d.AlchBubbles ? $i.getReserved("AlchBubbles") : $i.h.AlchBubbles,
//         to = null != d.nonFoodACTIVE ? eo.getReserved("nonFoodACTIVE") : eo.h.nonFoodACTIVE,
//         no = Math.min(Ki, 98 + Math.min(parsenum(to), 1)),
//         so = Math.max(1, w._customBlock_MainframeBonus(108)),
//         ao = t._customBlock_GetTalentNumber(1, 458),
//         Ao = b.engine.getGameAttribute("DNSM"),
//         ro = null != d.BoxRewards ? Ao.getReserved("BoxRewards") : Ao.h.BoxRewards,
//         lo = null != d.NonConsume ? ro.getReserved("NonConsume") : ro.h.NonConsume,
//         io = parsenum(lo),
//         oo = N._customBlock_CardBonusREAL(16),
//         uo = b.engine.getGameAttribute("DNSM"),
//         go = null != d.StarSigns ? uo.getReserved("StarSigns") : uo.h.StarSigns,
//         mo = null != d.NoConsumeFood ? go.getReserved("NoConsumeFood") : go.h.NoConsumeFood,
//         co = parsenum(mo),
//         po = b.engine.getGameAttribute("DNSM"),
//         ho = null != d.AlchBubbles ? po.getReserved("AlchBubbles") : po.h.AlchBubbles,
//         bo = null != d.nonFoodACTIVE ? ho.getReserved("nonFoodACTIVE") : ho.h.nonFoodACTIVE;
//     return Math.min(no, so * (ao + (io + (oo + co + parsenum(bo)))));
// }
// if ("MonsterCash" == n) {
//     var fo = b.engine.getGameAttribute("DNSM"),
//         yo = null != d.AlchBubbles ? fo.getReserved("AlchBubbles") : fo.h.AlchBubbles,
//         Ro = null != d.CashSTR ? yo.getReserved("CashSTR") : yo.h.CashSTR,
//         vo = parsenum(Ro) * Math.floor(H._customBlock_TotalStats("STR") / 250),
//         Fo = b.engine.getGameAttribute("DNSM"),
//         No = null != d.AlchBubbles ? Fo.getReserved("AlchBubbles") : Fo.h.AlchBubbles,
//         Io = null != d.CashAGI ? No.getReserved("CashAGI") : No.h.CashAGI,
//         Do = parsenum(Io) * Math.floor(H._customBlock_TotalStats("AGI") / 250),
//         Eo = b.engine.getGameAttribute("DNSM"),
//         So = null != d.AlchBubbles ? Eo.getReserved("AlchBubbles") : Eo.h.AlchBubbles,
//         Go = null != d.CashWIS ? So.getReserved("CashWIS") : So.h.CashWIS,
//         To =
//             (1 + (vo + (Do + parsenum(Go) * Math.floor(H._customBlock_TotalStats("WIS") / 250))) / 100) *
//             (1 + C._customBlock_MealBonus("Cash") / 100) *
//             (1 + (0.5 * w._customBlock_Breeding("PetArenaBonus", "0", 5, 0) + w._customBlock_Breeding("PetArenaBonus", "0", 14, 0))) *
//             (1 + w._customBlock_MainframeBonus(9) / 100) *
//             (1 + w._customBlock_prayersReal(8, 0) / 100),
//         Uo = b.engine.getGameAttribute("DNSM"),
//         _o = null != d.AlchVials ? Uo.getReserved("AlchVials") : Uo.h.AlchVials,
//         Mo = null != d.MonsterCash ? _o.getReserved("MonsterCash") : _o.h.MonsterCash,
//         Vo = parsenum(Mo),
//         Co = N._customBlock_EtcBonuses("3"),
//         Po = N._customBlock_CardBonusREAL(11),
//         Bo = t._customBlock_GetTalentNumber(1, 22),
//         Oo = w._customBlock_FlurboShop(4),
//         xo = b.engine.getGameAttribute("DNSM"),
//         ko = null != d.BoxRewards ? xo.getReserved("BoxRewards") : xo.h.BoxRewards,
//         wo = null != d["13c"] ? ko.getReserved("13c") : ko.h["13c"];
//     return (
//         To *
//         (1 +
//             (Vo +
//                 (Co +
//                     (Po +
//                         (Bo +
//                             (Oo +
//                                 (parsenum(wo) +
//                                     (w._customBlock_GuildBonuses(8) * (1 + Math.floor(b.engine.getGameAttribute("CurrentMap") / 50)) +
//                                         (t._customBlock_TalentCalc(643) + (t._customBlock_TalentCalc(644) + C._customBlock_GoldFoodBonuses("MonsterCash")))))))))) /
//                 100)
//     );
// }
// if ("KillPerKill" == n) {
//     if (1 == H._customBlock_RunCodeOfTypeXforThingY("OverkillStuffs", "3")) {
//         var Xo = Math.max(1, w._customBlock_MainframeBonus(4)),
//             zo = t._customBlock_GetTalentNumber(1, 109),
//             Lo = w._customBlock_WorkbenchStuff("MultiKillTOTAL", 0, 0),
//             Qo = b.engine.getGameAttribute("DNSM"),
//             Wo = null != d.AlchBubbles ? Qo.getReserved("AlchBubbles") : Qo.h.AlchBubbles,
//             Yo = null != d.kpkACTIVE ? Wo.getReserved("kpkACTIVE") : Wo.h.kpkACTIVE;
//         return Xo * (1 + (zo + (Lo + (parsenum(Yo) + w._customBlock_prayersReal(13, 0)))) / 100);
//     }
//     var Zo = Math.max(1, w._customBlock_MainframeBonus(4)),
//         Ho = t._customBlock_GetTalentNumber(1, 109),
//         Jo = b.engine.getGameAttribute("DNSM"),
//         jo = null != d.AlchBubbles ? Jo.getReserved("AlchBubbles") : Jo.h.AlchBubbles,
//         qo = null != d.kpkACTIVE ? jo.getReserved("kpkACTIVE") : jo.h.kpkACTIVE;
//     return Zo * (1 + (Ho + (parsenum(qo) + w._customBlock_prayersReal(13, 0))) / 100);
// }
// if ("CrystalSpawn" == n) {
//     var Ko = 1 + t._customBlock_GetTalentNumber(1, 26) / 100,
//         $o = b.engine.getGameAttribute("DNSM"),
//         eu = null != d.BoxRewards ? $o.getReserved("BoxRewards") : $o.h.BoxRewards,
//         tu = null != d.CrystalSpawn ? eu.getReserved("CrystalSpawn") : eu.h.CrystalSpawn;
//     return (
//         5e-4 *
//         Ko *
//         (1 + (parsenum(tu) + w._customBlock_Shrine(6)) / 100) *
//         (1 + t._customBlock_GetTalentNumber(1, 619) / 100) *
//         (1 + t._customBlock_StampBonusOfTypeX("CrySpawn") / 100) *
//         (1 + N._customBlock_CardBonusREAL(14) / 100)
//     );
// }
// if ("GiantMob" == n) {
//     if (5 < w._customBlock_prayersReal(5, 0)) {
//         var nu = b.engine.getGameAttribute("OptionsListAccount")[57];
//         if (5 > parsenum(nu)) {
//             var su = b.engine.getGameAttribute("OptionsListAccount")[57],
//                 au = 1 / ((100 + 50 * Math.pow(parsenum(su) + 1, 2)) * (1 + w._customBlock_prayersReal(18, 1) / 100)),
//                 Au = w._customBlock_Shrine(6),
//                 ru = b.engine.getGameAttribute("DNSM"),
//                 lu = null != d.AlchVials ? ru.getReserved("AlchVials") : ru.h.AlchVials,
//                 iu = null != d.GiantMob ? lu.getReserved("GiantMob") : lu.h.GiantMob;
//             return au * (1 + (Au + parsenum(iu)) / 100);
//         }
//         var ou = b.engine.getGameAttribute("OptionsListAccount")[57],
//             uu = 2 * Math.pow(parsenum(ou) + 1, 1.95) * (1 + w._customBlock_prayersReal(18, 1) / 100),
//             gu = b.engine.getGameAttribute("OptionsListAccount")[57],
//             mu = parsenum(gu),
//             du = b.engine.getGameAttribute("OptionsListAccount")[57],
//             cu = 1 / (uu * Math.pow(mu + 1, 1.5 + parsenum(du) / 15)),
//             pu = w._customBlock_Shrine(6),
//             hu = b.engine.getGameAttribute("DNSM"),
//             bu = null != d.AlchVials ? hu.getReserved("AlchVials") : hu.h.AlchVials,
//             fu = null != d.GiantMob ? bu.getReserved("GiantMob") : bu.h.GiantMob;
//         return cu * (1 + (pu + parsenum(fu)) / 100);
//     }
//     return 0;
// }
// if ("CardChanceMulti" == n) {
//     var rm = C._customBlock_GetBribeBonus("10"),
//         lm = b.engine.getGameAttribute("DNSM"),
//         im = null != d.StarSigns ? lm.getReserved("StarSigns") : lm.h.StarSigns,
//         om = null != d.pctCardDrop ? im.getReserved("pctCardDrop") : im.h.pctCardDrop,
//         um = parsenum(om) + N._customBlock_CardBonusREAL(12),
//         gm = b.engine.getGameAttribute("DNSM"),
//         mm = null != d.AlchVials ? gm.getReserved("AlchVials") : gm.h.AlchVials,
//         dm = null != d.CardDrop ? mm.getReserved("CardDrop") : mm.h.CardDrop,
//         cm = parsenum(dm),
//         pm = t._customBlock_StampBonusOfTypeX("CardDrop"),
//         hm = t._customBlock_GetTalentNumber(1, 28),
//         bm = w._customBlock_GuildBonuses(12),
//         fm = N._customBlock_EtcBonuses("26"),
//         ym = b.engine.getGameAttribute("DNSM"),
//         Rm = null != d.AlchBubbles ? ym.getReserved("AlchBubbles") : ym.h.AlchBubbles,
//         vm = null != d.CardDropz ? Rm.getReserved("CardDropz") : Rm.h.CardDropz;
//     return 1.2 + ((rm + (um + cm + (pm + (hm + (bm + (fm + parsenum(vm))))))) / 100) * (1 + t._customBlock_GetTalentNumber(1, 628) / 100);
// }
