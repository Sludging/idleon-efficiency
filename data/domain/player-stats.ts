import { Card } from './cards';
import { EquipmentBonus, type PrimaryAttribute } from './equipment-effects';
import { SkillsIndex } from './SkillsIndex';
import { PassiveType, type Dungeons } from './dungeons';
import { Food } from './items';
import type { PlayerStatues } from './world-1/statues';
import type { Player } from './player';
import { ClassIndex, Talent } from './talents';
import { getCompanionActiveBonus, isCompanionLevelTwo, type Companion } from './companions';
import { getStampBonusForKey, type Stamp } from './world-1/stamps';
import type { Achievement } from './achievements';
import type { Family } from './family';
import type { GoldenFood } from './golden-food';
import type { Guild } from './guild';
import type { Quests } from './quests';
import type { Orion } from './world-1/orion';
import type { Alchemy } from './world-2/alchemy/alchemy';
import type { Sigils } from './world-2/alchemy/sigils';
import type { Arcade } from './world-2/arcade';
import type { IslandExpeditions } from './world-2/islandExpedition';
import type { Votes } from './world-2/votes';
import type { Breeding } from './world-4/breeding';
import type { Cooking } from './world-4/cooking';
import type { Lab } from './world-4/lab';
import type { Hole } from './world-5/hole/hole';
import type { Sailing } from './world-5/sailing/sailing';
import type { Farming } from './world-6/farming';
import type { Sneaking } from './world-6/sneaking';
import type { Summoning } from './world-6/summoning';
import type { EquipmentSets } from './misc/equipmentSets';
import type { UpgradeVault } from './upgradeVault';
import type { Bribe } from './world-1/bribes';
import type { Poppy } from './world-2/poppy';
import { ShrineConstants, type Shrine } from './world-3/construction/shrines';
import type { Prayer } from './world-3/prayers';
import { defineStep } from './base/pipeline';
import { updatePlayerEquipmentProperties } from './equipment';
import { updatePlayerHealth } from './player-health';
import { BeginnerBestClassTalent, updateRightHandOfActionBonuses, WillOfTheEldestTalent } from './talents';
import type { DivinityLinksOutput } from './world-5/divinity';
import type { Account } from './account';
import type { Grimoire } from './grimoire';
import type { Friends } from './friends';
import type { Equinox } from './world-3/equinox';
import type { Tome } from './world-4/tome';
import { CropScientistBonusText } from './world-6/farming';
import type { Emperor } from './world-6/emperor';
import type { RoyalArmoryEarlyOutput } from './world-6/royalArmory/royalArmory';
import type { ResearchCoreOutput } from './world-7/research';
import type { MineheadCombatOutput } from './world-7/minehead';
import type { LegendTalents } from './world-7/legendTalents';
import type { Spelunking } from './world-7/spelunking';
import type { SushiStation } from './world-7/sushi';
import type { JellyOperatorCoreOutput } from './world-7/jellyOperator';
import type { MenageriePreparedOutput } from './menagerie';
import type { Deathnote } from './world-3/construction/deathnote';
import type { SaltLick } from './world-3/construction/saltLick';
import { createEmptyPlayerAfkGainsBreakdowns, type AfkActivity, type PlayerAfkGainsBreakdowns } from './player-afk-gains';
import { createEmptyBaseMultikillBreakdown, createEmptyMultikillPerTierBreakdown } from './player-multikill';
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    evaluateStatBreakdown,
    flatContributor,
    flattenTransparentContributors,
    multiplierContributor,
    percentContributor,
    sumContributors,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from './base/statBreakdown';

interface AttributeSources {
    readonly alchemy: Readonly<Alchemy>;
    readonly stamps: readonly (readonly Stamp[])[];
    readonly family: Readonly<Family>;
    readonly sigils: Readonly<Sigils>;
    readonly breeding: Readonly<Breeding>;
    readonly arcade: Readonly<Arcade>;
    readonly islandExpeditions: Readonly<IslandExpeditions>;
    readonly orion: Readonly<Orion>;
    readonly companions: readonly Companion[];
    readonly sneaking: Readonly<Sneaking>;
    readonly cooking: Readonly<Cooking>;
    readonly guild: Readonly<Guild>;
    readonly hole: Readonly<Hole>;
    readonly lab: Readonly<Lab>;
    readonly summoning: Readonly<Summoning>;
    readonly sailing: Readonly<Sailing>;
    readonly goldenFood: Readonly<GoldenFood>;
    readonly achievements: readonly Achievement[];
    readonly farming: Readonly<Farming>;
    readonly votes: Readonly<Votes>;
    readonly equipmentSets: Readonly<EquipmentSets>;
    readonly quests: Readonly<Quests>;
}

export type SkillPowerSkill =
    | SkillsIndex.Mining
    | SkillsIndex.Chopping
    | SkillsIndex.Fishing
    | SkillsIndex.Catching
    | SkillsIndex.Trapping
    | SkillsIndex.Worship;

export type SkillStatsDNSkill =
    | SkillsIndex.Mining
    | SkillsIndex.Chopping
    | SkillsIndex.Fishing
    | SkillsIndex.Catching;

export type SkillStatsDN = Record<SkillStatsDNSkill, number>;

export interface SkillStatsDNInputs {
    toolW: number;
    toolM: number;
    toolA: number;
    fishingHighscore: number;
    totalMiningPower: number;
    totalChoppingPower: number;
    totalFishingPower: number;
    totalCatchingPower: number;
}

function equippedToolWeaponPower(player: Player, slot: number): number {
    const tool = player.gear.tools[slot];
    if (!tool || tool.internalName === 'Blank') return 0;

    const weaponPower = tool.getProperty('Weapon_Power');
    return weaponPower ? weaponPower.value + weaponPower.stone : 0;
}

function prepareSkillStatsDN(player: Player, inputs: SkillStatsDNInputs): SkillStatsDN {
    const miningLevel = player.skills.get(SkillsIndex.Mining)!.level;
    const mining = equippedToolWeaponPower(player, 0) *
        (1 + player.getTalentBonus(103) * miningLevel / 10 / 100) *
        (1 + inputs.toolW / 100) + 4 + inputs.totalMiningPower;
    const chopping = equippedToolWeaponPower(player, 1) *
        (1 + inputs.toolM / 100) + 4 + inputs.totalChoppingPower;

    const fishing = equippedToolWeaponPower(player, 2) *
        (1 + inputs.toolW / 100) +
        (3 + player.fishingToolkitPower) +
        (inputs.totalFishingPower +
            Math.min(inputs.fishingHighscore, player.getTalentBonus(116)));

    const catching = equippedToolWeaponPower(player, 3) *
        (1 + inputs.toolA / 100) + 3 + inputs.totalCatchingPower;

    return {
        [SkillsIndex.Mining]: mining,
        [SkillsIndex.Chopping]: chopping,
        [SkillsIndex.Fishing]: fishing,
        [SkillsIndex.Catching]: catching,
    };
}


interface PowerSources {
    readonly alchemy: Readonly<Alchemy>;
    readonly family: Readonly<Family>;
    readonly sigils: Readonly<Sigils>;
    readonly arcade: Readonly<Arcade>;
    readonly guild: Readonly<Guild>;
    readonly dungeons: Readonly<Dungeons>;
    readonly breeding: Readonly<Breeding>;
    readonly statues: readonly PlayerStatues[];
    readonly boostFoodStamp: number;
}

interface SecondaryStatSources {
    readonly account: Readonly<Account>;
    readonly alchemy: Readonly<Alchemy>;
    readonly stamps: readonly (readonly Stamp[])[];
    readonly sigils: Readonly<Sigils>;
    readonly saltLick: Readonly<SaltLick>;
    readonly arcade: Readonly<Arcade>;
    readonly statues: readonly PlayerStatues[];
    readonly upgradeVault: Readonly<UpgradeVault>;
    readonly companions: readonly Companion[];
    readonly cooking: Readonly<Cooking>;
    readonly shrines: readonly Shrine[];
    readonly bribes: readonly Bribe[];
    readonly prayers: readonly Prayer[];
    readonly goldenFood: Readonly<GoldenFood>;
    readonly dungeons: Readonly<Dungeons>;
    readonly equipmentSets: Readonly<EquipmentSets>;
    readonly divinity: Readonly<DivinityLinksOutput>;
    readonly votes: Readonly<Votes>;
    readonly poppy: Readonly<Poppy>;
}

interface DropRateSources {
    readonly account: Readonly<Account>;
    readonly alchemy: Readonly<Alchemy>;
    readonly stamps: readonly (readonly Stamp[])[];
    readonly family: Readonly<Family>;
    readonly sigils: Readonly<Sigils>;
    readonly breeding: Readonly<Breeding>;
    readonly arcade: Readonly<Arcade>;
    readonly guild: Readonly<Guild>;
    readonly hole: Readonly<Hole>;
    readonly shrines: readonly Shrine[];
    readonly prayers: readonly Prayer[];
    readonly goldenFood: Readonly<GoldenFood>;
    readonly equipmentSets: Readonly<EquipmentSets>;
    readonly votes: Readonly<Votes>;
    readonly orion: Readonly<Orion>;
    readonly companions: readonly Companion[];
    readonly sneaking: Readonly<Sneaking>;
    readonly summoning: Readonly<Summoning>;
    readonly achievements: readonly Achievement[];
    readonly farming: Readonly<Farming>;
    readonly grimoire: Readonly<Grimoire>;
    readonly upgradeVault: Readonly<UpgradeVault>;
    readonly emperor: Readonly<Emperor>;
    readonly friends: Readonly<Friends>;
    readonly legendTalents: Readonly<LegendTalents>;
    readonly spelunking: Readonly<Spelunking>;
    readonly royalArmory: Readonly<RoyalArmoryEarlyOutput>;
    readonly tome: Readonly<Tome>;
    readonly research: Readonly<ResearchCoreOutput>;
    readonly minehead: Readonly<MineheadCombatOutput>;
    readonly equinox: Readonly<Equinox>;
    readonly sushi: Readonly<SushiStation>;
    readonly jellyOperator: Readonly<JellyOperatorCoreOutput>;
    readonly menagerie: Readonly<MenageriePreparedOutput>;
    readonly deathnote: Readonly<Deathnote>;
}

export function getStatCards(player: Player): Card[] {
    // Equipped passive cards must not contribute twice. Reuse prepared card objects without a set or map.
    const cards: Card[] = [];
    for (const card of player.cardInfo!.equippedCards) {
        if (!cards.includes(card)) cards.push(card);
    }
    for (const card of player.cardInfo!.cards) {
        if (card.passive && !cards.includes(card)) cards.push(card);
    }
    return cards;
}

function secondTalentBonus(player: Player, index: number): number {
    const talent = player.getTalent(index);
    // Unallocated class talents contribute zero, including their second curve.
    return talent && talent.pointsSpent > 0.5 ? talent.getBonus(false, true) : 0;
}

function signBonus(player: Player, attribute: PrimaryAttribute, percent: boolean): number {
    let total = 0;
    // All Stat signs enter each attribute. Flat and percentage channels stay separate.
    for (const sign of player.starSigns) {
        let subtotal = 0;
        for (const bonus of sign.bonuses) {
            if (bonus.percent === percent && (bonus.text === attribute || bonus.text.startsWith('All Stat'))) {
                subtotal += sign.getBonus(bonus.text);
            }
        }
        total += subtotal;
    }
    return total;
}


function pristineBonus(sneaking: Sneaking, itemId: number): number {
    const charm = sneaking.pristineCharms.find(charm => charm.data.itemId === itemId)!;
    return charm.unlocked ? charm.getBonus() : 0;
}

function createEmptyBreakdown(id: string, name: string, format: StatBreakdown['format'] = 'number', suffix?: string): StatBreakdown {
    return createStatBreakdown({
        id,
        name,
        format,
        suffix,
        pools: [],
    });
}

function createEmptyDropRateBreakdown(): StatBreakdown {
    return createStatBreakdown({
        id: 'player.dropRate',
        name: 'Drop rate',
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: 'base',
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor('dropRate.base', 'Base', 1)],
            },
        ],
    });
}

const sumLeft = (items: readonly BreakdownContributor[]): number => sumContributors(items, 'left');
const sumRight = (items: readonly BreakdownContributor[]): number => sumContributors(items, 'right');

export class PlayerStats {
    strength: number = 0;
    agility: number = 0;
    wisdom: number = 0;
    luck: number = 0;
    private preparedStrengthBreakdown: StatBreakdown = createEmptyBreakdown('player.strength', 'STR');
    private preparedAgilityBreakdown: StatBreakdown = createEmptyBreakdown('player.agility', 'AGI');
    private preparedWisdomBreakdown: StatBreakdown = createEmptyBreakdown('player.wisdom', 'WIS');
    private preparedLuckBreakdown: StatBreakdown = createEmptyBreakdown('player.luck', 'LUK');
    private preparedWeaponPower: number = 0;
    private preparedWeaponPowerBreakdown: StatBreakdown = createEmptyBreakdown('player.weaponPower', 'Weapon Power');
    private skillPowers: Record<SkillPowerSkill, number> = {
        [SkillsIndex.Mining]: 0,
        [SkillsIndex.Chopping]: 0,
        [SkillsIndex.Fishing]: 0,
        [SkillsIndex.Catching]: 0,
        [SkillsIndex.Trapping]: 0,
        [SkillsIndex.Worship]: 0,
    };
    private preparedDefence: number = 0;
    private preparedDefenceBreakdown: StatBreakdown = createEmptyBreakdown('player.defence', 'Defence');
    private preparedBaseAccuracy: number = 0;
    private preparedBaseAccuracyBreakdown: StatBreakdown = createEmptyBreakdown('player.baseAccuracy', 'Base Accuracy');
    private preparedAccuracy: number = 0;
    private preparedAccuracyBreakdown: StatBreakdown = createEmptyBreakdown('player.accuracy', 'Accuracy');
    private preparedDropRateMultiplier: number = 1;
    private preparedDropRateBreakdown: StatBreakdown = createEmptyDropRateBreakdown();
    private preparedMaxDamageBreakdown: StatBreakdown = createEmptyBreakdown('player.maxDamage', 'Maximum Damage');
    private preparedClassExpBreakdown: StatBreakdown = createEmptyBreakdown('player.classExp', 'Class EXP Multiplier', 'multiplier', 'x');
    private preparedBaseMultikillBreakdown: StatBreakdown = createEmptyBaseMultikillBreakdown();
    private preparedMultikillPerTierBreakdown: StatBreakdown = createEmptyMultikillPerTierBreakdown();
    private preparedAfkGains: PlayerAfkGainsBreakdowns = createEmptyPlayerAfkGainsBreakdowns();
    private preparedMovementSpeed: number = 1;
    private preparedMovementSpeedBreakdown: StatBreakdown = createEmptyBreakdown('player.movementSpeed', 'Movement Speed', 'multiplier', 'x');
    private preparedSkillStatsDN: SkillStatsDN = {
        [SkillsIndex.Mining]: 0,
        [SkillsIndex.Chopping]: 0,
        [SkillsIndex.Fishing]: 0,
        [SkillsIndex.Catching]: 0,
    };

    get strengthBreakdown(): StatBreakdown {
        return this.preparedStrengthBreakdown;
    }

    get agilityBreakdown(): StatBreakdown {
        return this.preparedAgilityBreakdown;
    }

    get wisdomBreakdown(): StatBreakdown {
        return this.preparedWisdomBreakdown;
    }

    get luckBreakdown(): StatBreakdown {
        return this.preparedLuckBreakdown;
    }

    get weaponPowerBreakdown(): StatBreakdown {
        return this.preparedWeaponPowerBreakdown;
    }

    get defence(): number {
        return this.preparedDefence;
    }

    get defenceBreakdown(): StatBreakdown {
        return this.preparedDefenceBreakdown;
    }

    get baseAccuracy(): number {
        return this.preparedBaseAccuracy;
    }

    get baseAccuracyBreakdown(): StatBreakdown {
        return this.preparedBaseAccuracyBreakdown;
    }

    get accuracy(): number {
        return this.preparedAccuracy;
    }

    get accuracyBreakdown(): StatBreakdown {
        return this.preparedAccuracyBreakdown;
    }

    get movementSpeed(): number {
        return this.preparedMovementSpeed;
    }

    get movementSpeedBreakdown(): StatBreakdown {
        return this.preparedMovementSpeedBreakdown;
    }

    get dropRateMultiplier(): number {
        return this.preparedDropRateMultiplier;
    }

    get dropRateBreakdown(): StatBreakdown {
        return this.preparedDropRateBreakdown;
    }

    get maxDamageBreakdown(): StatBreakdown {
        return this.preparedMaxDamageBreakdown;
    }

    get maxDamage(): number {
        return this.preparedMaxDamageBreakdown.value;
    }

    get classExpBreakdown(): StatBreakdown {
        return this.preparedClassExpBreakdown;
    }

    get classExpMultiplier(): number {
        return this.preparedClassExpBreakdown.value;
    }

    get baseMultikillBreakdown(): StatBreakdown {
        return this.preparedBaseMultikillBreakdown;
    }

    get baseMultikillPercent(): number {
        return this.preparedBaseMultikillBreakdown.value;
    }

    get multikillPerTierBreakdown(): StatBreakdown {
        return this.preparedMultikillPerTierBreakdown;
    }

    get multikillPerTierPercent(): number {
        return this.preparedMultikillPerTierBreakdown.value;
    }

    get afkGains(): Readonly<PlayerAfkGainsBreakdowns> {
        return this.preparedAfkGains;
    }

    getAfkGainsBreakdown(activity: AfkActivity): StatBreakdown {
        return this.preparedAfkGains[activity];
    }

    getAfkGainsFraction(activity: AfkActivity): number {
        return this.preparedAfkGains[activity].value / 100;
    }

    setCombatBreakdowns(breakdowns: {
        maxDamage: StatBreakdown;
        classExp: StatBreakdown;
        baseMultikill: StatBreakdown;
        multikillPerTier: StatBreakdown;
        afkGains: PlayerAfkGainsBreakdowns;
    }): void {
        this.preparedMaxDamageBreakdown = breakdowns.maxDamage;
        this.preparedClassExpBreakdown = breakdowns.classExp;
        this.preparedBaseMultikillBreakdown = breakdowns.baseMultikill;
        this.preparedMultikillPerTierBreakdown = breakdowns.multikillPerTier;
        this.preparedAfkGains = breakdowns.afkGains;
    }

    get weaponPower(): number {
        return this.preparedWeaponPower;
    }

    getSkillPower(skill: SkillPowerSkill): number {
        return this.skillPowers[skill];
    }

    getSkillStatsDN(skill: SkillStatsDNSkill): number {
        return this.preparedSkillStatsDN[skill];
    }

    prepareSkillStatsDN(player: Player, inputs: SkillStatsDNInputs): void {
        this.preparedSkillStatsDN = prepareSkillStatsDN(player, inputs);
    }

    updatePowers(player: Player, sources: PowerSources): void {
        const { alchemy, family, sigils, arcade, guild, dungeons, breeding, statues, boostFoodStamp } = sources;
        const playerStatues = statues[player.playerID].statues;
        const foodWeapon = Food.getWeaponPowerContribution(player, {
            boostFoodStamp,
            foodStatue: playerStatues.find(statue => statue.index === 3)!.getBonus(player),
        }, player.finalTalentInputs);
        const card18 = Card.GetTotalBonusForId(player.cardInfo!.equippedCards, 18);
        const w5b2Card = player.cardInfo!.cards.find(card => card.id === 'w5b2')!;
        const cardLevel = w5b2Card.getLevels();
        let signWeapon = 0;
        for (const sign of player.starSigns) {
            signWeapon += sign.getBonus('Weapon Power');
        }
        const skillWeapon = Talent.getSkillWeaponPowerBonus(player);
        const petWeapon = Talent.getPetWeaponPowerBonus(player, breeding.firstStoredPetPower);
        const warriorWeapon = alchemy.getBubbleBonusForKey('W1', player);
        const archerWeapon = alchemy.getBubbleBonusForKey('A1', player);
        const mageWeapon = alchemy.getBubbleBonusForKey('M1', player);

        // Family entries exist only for owned classes and their ancestors.
        // Chips and weapon bubbles scale only gear. Flat bonuses remain outside this multiplier.
        const cardGuildSigilGroup = compositeContributor(
            'weaponPower.cardGuildSigil',
            'Cards, Guild & Sigils',
            'addFlat',
            [
                flatContributor('weaponPower.cards.18', 'Cards — Weapon Power', card18, { sourceDomain: 'cards' }),
                flatContributor('weaponPower.cards.w5b2', `Card — ${w5b2Card.displayName}`, cardLevel, { sourceDomain: 'cards' }),
                compositeContributor(
                    'weaponPower.guildAndSigil',
                    'Guild & Sigil',
                    'addFlat',
                    [
                        flatContributor('weaponPower.guild', `Guild — ${guild.guildBonuses[3].name}`, guild.guildBonuses[3].getBonus(), { sourceDomain: 'guild' }),
                        flatContributor('weaponPower.sigil', `Alchemy Sigil — ${sigils.sigils[17].data.name}`, sigils.sigils[17].getBonus(), { sourceDomain: 'sigils' }),
                    ],
                    sumLeft,
                    { transparent: true },
                ),
            ],
            sumLeft,
            { transparent: true },
        );
        const scaledGearWeaponPower = compositeContributor(
            'weaponPower.gearScaled',
            'Equipment Weapon Power (Scaled)',
            'addFlat',
            [
                flatContributor('weaponPower.gear', 'Equipment — Base Weapon Power', player.gear.getProperty('Weapon_Power'), { sourceDomain: 'equipment' }),
                percentContributor('weaponPower.chip', 'Lab Chip — Weapon Power', player.getChipBonus('weppow'), { sourceDomain: 'lab' }),
                percentContributor('weaponPower.bubbleW1', 'Alchemy Bubble — Warrior Weapon Power', warriorWeapon, { sourceDomain: 'alchemy' }),
                percentContributor('weaponPower.bubbleA1', 'Alchemy Bubble — Archer Weapon Power', archerWeapon, { sourceDomain: 'alchemy' }),
                percentContributor('weaponPower.bubbleM1', 'Alchemy Bubble — Mage Weapon Power', mageWeapon, { sourceDomain: 'alchemy' }),
            ],
            items => items[0].currentValue * (1 + (items[1].currentValue + (items[2].currentValue + (items[3].currentValue + items[4].currentValue))) / 100),
            { sourceDomain: 'equipment' },
        );
        const weaponPowerTail = compositeContributor(
            'weaponPower.tail',
            'Vial, Family, Signs & Talents',
            'addFlat',
            [
                flatContributor('weaponPower.vial', 'Alchemy Vial — Weapon Power', alchemy.getVialBonusForKey('WeaponPOW'), { sourceDomain: 'alchemy' }),
                flatContributor('weaponPower.family', 'Family — Barbarian', family.getClassBonus(ClassIndex.Barbarian)?.getBonus(player) ?? 0, { sourceDomain: 'family' }),
                flatContributor('weaponPower.starSigns', 'Star Signs — Weapon Power', signWeapon, { sourceDomain: 'starSigns' }),
                flatContributor('weaponPower.arcade', 'Arcade — Weapon Power', arcade.bonuses[17].getBonus(), { sourceDomain: 'arcade' }),
                flatContributor('weaponPower.talentProgression', 'Talent — Skill Progression Weapon Power', skillWeapon.progression, { sourceDomain: 'talents' }),
                flatContributor('weaponPower.talentPet', 'Talent — Breeding Pet Weapon Power', petWeapon, { sourceDomain: 'talents' }),
                flatContributor('weaponPower.talentIntellect', 'Talent — Intellect Weapon Power', skillWeapon.intellect, { sourceDomain: 'talents' }),
            ],
            sumRight,
            { transparent: true },
        );
        const gearAndTailGroup = compositeContributor(
            'weaponPower.gearAndTail',
            'Gear & Account Weapon Power',
            'addFlat',
            [
                scaledGearWeaponPower,
                flatContributor('weaponPower.talentBeginner', 'Talent — Beginner Best Class', Talent.getBeginnerWeaponPowerBonus(player), { sourceDomain: 'talents' }),
                weaponPowerTail,
            ],
            sumLeft,
            { transparent: true },
        );
        this.preparedWeaponPowerBreakdown = createStatBreakdown({
            id: `player.${player.playerID}.weaponPower`,
            name: 'Weapon Power',
            format: 'number',
            pools: [
                {
                    id: 'weaponPowerBase',
                    label: 'Flat Weapon Power',
                    kind: 'base',
                    contributors: [
                        baseContributor('weaponPower.base', 'Base Weapon Power', 5),
                        flatContributor('weaponPower.postOffice', 'Post Office — Weapon Power', player.getPostOfficeBonus('12a'), { sourceDomain: 'postOffice' }),
                        flatContributor('weaponPower.flurbo', 'Dungeon Flurbo — Weapon Power', dungeons.passives.get(PassiveType.Flurbo)![0].getBonus(), { sourceDomain: 'dungeons' }),
                        flatContributor('weaponPower.food', 'Food — Weapon Power', foodWeapon, { sourceDomain: 'food' }),
                        cardGuildSigilGroup,
                        gearAndTailGroup,
                    ],
                },
            ],
        });
        this.preparedWeaponPower = this.preparedWeaponPowerBreakdown.value;

        const warriorPower = alchemy.getBubbleBonusForKey('W2', player);
        const warriorToolPower = alchemy.getBubbleBonusForKey('W7', player);
        const magePower = alchemy.getBubbleBonusForKey('M2', player);
        const mageToolPower = alchemy.getBubbleBonusForKey('M7', player);
        const archerPower = alchemy.getBubbleBonusForKey('A2', player);
        const archerToolPower = alchemy.getBubbleBonusForKey('A8', player);

        // Only Mining, Chopping, Fishing, and Catching add statues. Trapping and Worship use gear and bubbles.
        this.skillPowers = {
            [SkillsIndex.Mining]: player.gear.getProperty('Mining_Power')
                + (playerStatues.find(statue => statue.index === 2)!.getBonus(player) + (warriorPower + warriorToolPower)),
            [SkillsIndex.Chopping]: player.gear.getProperty('Choppin_Power')
                + (playerStatues.find(statue => statue.index === 6)!.getBonus(player) + (magePower + mageToolPower)),
            [SkillsIndex.Fishing]: player.gear.getProperty('Fishing_Power')
                + (playerStatues.find(statue => statue.index === 8)!.getBonus(player) + (warriorPower + warriorToolPower)),
            [SkillsIndex.Catching]: player.gear.getProperty('Catching_Power')
                + (playerStatues.find(statue => statue.index === 9)!.getBonus(player) + (archerPower + archerToolPower)),
            [SkillsIndex.Trapping]: player.gear.getProperty('Trapping_Power') + (archerPower + archerToolPower),
            [SkillsIndex.Worship]: player.gear.getProperty('Worship_Power') + (magePower + mageToolPower),
        };
    }

    updateSecondaryStats(player: Player, sources: SecondaryStatSources): void {
        const { account, alchemy, stamps, sigils, saltLick, arcade, statues, upgradeVault,
            companions, cooking, shrines, bribes, prayers, goldenFood, dungeons, equipmentSets,
            divinity, votes, poppy } = sources;
        const cards = getStatCards(player);
        const alchemyDefPct = alchemy.getBubbleBonusForKey('DefPct', player);
        const card26 = Card.GetTotalBonusForId(cards, 26);
        const card15 = Card.GetTotalBonusForId(cards, 15);
        const cardLevelW6A2 = player.cardInfo!.cards.find(card => card.id === 'w6a2')!.getLevels();
        const stampBaseDef = getStampBonusForKey(stamps, 'BaseDef');
        const equipmentBaseDef = player.gear.getBonus(EquipmentBonus.BaseDefence);
        const arcade1 = arcade.bonuses[1].getBonus();
        const statue7 = statues[player.playerID].statues.find(statue => statue.index === 7)!.getBonus(player);
        const vault46 = upgradeVault.getBonusForId(46);
        const companion21 = getCompanionActiveBonus(companions, 21);
        const mealDef = cooking.getMealBonusForKey('Def');
        const secondTalent122 = secondTalentBonus(player, 122);
        // The Shrine owner excludes local and same-world activation from this permanent bonus.
        const mapIndependentShrine = shrines[ShrineConstants.HpDefShrine].getMapIndependentBonus();
        const bribe22 = bribes.find(bribe => bribe.bribeIndex === 22)!.getBonus();
        const prayer15Curse = player.activePrayers.includes(15) ? prayers.find(prayer => prayer.index === 15)!.getCurse() : 0;
        const prayer16Curse = player.activePrayers.includes(16) ? prayers.find(prayer => prayer.index === 16)!.getCurse() : 0;
        let signDefence = 0;
        for (const sign of player.starSigns) {
            signDefence += sign.getBonus('Defence');
        }
        const selectedBuff124 = player.activeBuffs.find(talent => talent.skillIndex === 124)?.getBonus() ?? 0;
        const cardSet4 = player.cardInfo!.getBonusForId(4);
        const flurbo6 = dungeons.passives.get(PassiveType.Flurbo)![6].getBonus();
        const chipDefence = player.getChipBonus('def');
        const amarokSetPercent = equipmentSets.getSetBonus('AMAROK_SET', true);
        const recipientSnehebatuMinor = divinity.getGodMinorLinkBonus(0, player);

        // Only gear receives this inner percentage. Floor the additive base before later multipliers.
        const DEF_BASE_GROUP = { id: 'base' } as const;
        const DEF_MULTI_GROUP = { id: 'multipliers' } as const;
        const DEF_FLAT_GROUP = { id: 'flat' } as const;
        const statue7Obj = statues[player.playerID].statues.find(statue => statue.index === 7)!;
        const scaledGearDefence = compositeContributor(
            'defence.gearScaled',
            'Equipment — Total Defence',
            'addFlat',
            [
                flatContributor('defence.gear', 'Equipment — Base Defence', player.gear.getProperty('Defence'), { sourceDomain: 'equipment' }),
                percentContributor('defence.gearBubble', 'Alchemy Bubble — FMJ', alchemyDefPct, { sourceDomain: 'alchemy' }),
                percentContributor('defence.gearVault', 'Upgrade Vault — Gear Defence', vault46, { sourceDomain: 'upgradeVault' }),
                percentContributor('defence.gearCards', 'Cards — Gear Defence', card15, { sourceDomain: 'cards' }),
                percentContributor('defence.gearCompanion', 'Companion — Gear Defence', companion21, { sourceDomain: 'companions' }),
                percentContributor('defence.gearCardW6A2', `Card — ${player.cardInfo!.cards.find(card => card.id === 'w6a2')!.displayName}`, 3 * cardLevelW6A2, { sourceDomain: 'cards' }),
            ],
            items => items[0].currentValue * (1 + (items[1].currentValue + items[2].currentValue + (items[3].currentValue + items[4].currentValue + items[5].currentValue)) / 100),
            { sourceDomain: 'equipment' },
        );
        const defenceBaseSubPools: ContributionPool[] = [
            {
                id: 'defenceBaseFlat',
                label: 'Base Defence',
                displayGroup: DEF_BASE_GROUP,
                kind: 'base',
                contributors: [
                    flatContributor('defence.postOffice', 'Post Office — Defence', player.getPostOfficeBonus('def'), { sourceDomain: 'postOffice' }),
                    flatContributor('defence.cards.26', 'Cards — Base Defence', card26, { sourceDomain: 'cards' }),
                    flatContributor('defence.bubbleFlat', 'Alchemy Bubble — FMJ Flat', Math.min(player.level, alchemyDefPct), { sourceDomain: 'alchemy', cap: player.level }),
                    compositeContributor(
                        'defence.baseFlatGroup',
                        'Stamps, Gear, Arcade & Statue',
                        'addFlat',
                        [
                            flatContributor('defence.stamps', 'Stamps — Base Defence', stampBaseDef, { sourceDomain: 'stamps' }),
                            flatContributor('defence.gearBase', 'Equipment — Flat Defence', equipmentBaseDef, { sourceDomain: 'equipment' }),
                            flatContributor('defence.arcade', 'Arcade — Defence', arcade1, { sourceDomain: 'arcade' }),
                            flatContributor('defence.statue', `Statue — ${statue7Obj.displayName}`, statue7, { sourceDomain: 'statues' }),
                        ],
                        sumLeft,
                        { transparent: true },
                    ),
                    compositeContributor(
                        'defence.gearAndMealGroup',
                        'Scaled Gear, Meal & Talent',
                        'addFlat',
                        [
                            scaledGearDefence,
                            compositeContributor(
                                'defence.mealAndTalent',
                                'Meal & Talent',
                                'addFlat',
                                [
                                    flatContributor('defence.meal', 'Cooking Meal — Defence', mealDef, { sourceDomain: 'cooking' }),
                                    flatContributor('defence.talent122', 'Talent — Flat Defence', secondTalent122, { sourceDomain: 'talents' }),
                                ],
                                sumLeft,
                                { transparent: true },
                            ),
                        ],
                        sumLeft,
                        { transparent: true },
                    ),
                ],
            },
            {
                id: 'defenceBaseFloor',
                label: 'Floor',
                kind: 'floor',
                contributors: [],
            },
        ];
        // Combine selected prayer curses before applying the shared lower clamp.
        const prayerFactor = Math.max(0.05, 1 - (prayer15Curse + prayer16Curse) / 100);
        const defenceMainPctTail = compositeContributor(
            'defence.pctTail',
            'Equipment, Signs & Account % Defence',
            'addPercent',
            [
                percentContributor('defence.gearPct', 'Equipment — Defence %', player.gear.getBonus(EquipmentBonus.Defence), { sourceDomain: 'equipment' }),
                percentContributor('defence.starSigns', 'Star Signs — Defence %', signDefence, { sourceDomain: 'starSigns' }),
                percentContributor('defence.buff124', 'Active Buff — Defence %', selectedBuff124, { sourceDomain: 'talents' }),
                percentContributor('defence.cardSet4', 'Card Set — Defence %', cardSet4, { sourceDomain: 'cards' }),
                percentContributor('defence.flurbo6', 'Dungeon Flurbo — Defence %', flurbo6, { sourceDomain: 'dungeons' }),
                percentContributor('defence.chip', 'Lab Chip — Defence %', chipDefence, { sourceDomain: 'lab' }),
                percentContributor('defence.amarokSet', 'Equipment Set — Amarok Set', amarokSetPercent, { sourceDomain: 'equipmentSets' }),
            ],
            sumRight,
            { transparent: true },
        );
        // Poppy and Vault flat Defence remain outside the floor and all percentage multipliers.
        this.preparedDefenceBreakdown = createStatBreakdown({
            id: `player.${player.playerID}.defence`,
            name: 'Defence',
            format: 'number',
            pools: [
                {
                    id: 'defenceBase',
                    label: 'Base Defence',
                    kind: 'base',
                    subPools: defenceBaseSubPools,
                    contributors: [],
                },
                {
                    id: 'defenceShrineBribe',
                    label: 'Shrine & Bribe Multipliers',
                    displayGroup: DEF_MULTI_GROUP,
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('defence.shrine', `Shrine — ${shrines[ShrineConstants.HpDefShrine].name}`, mapIndependentShrine, { sourceDomain: 'shrines' }),
                        percentContributor('defence.bribe22', 'Bribe — Defence %', bribe22, { sourceDomain: 'bribes' }),
                    ],
                },
                {
                    id: 'defencePrayer',
                    label: 'Prayer Curse',
                    displayGroup: DEF_MULTI_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('defence.prayers', 'Prayers — Defence Curse', prayerFactor, { sourceDomain: 'prayers' }),
                    ],
                },
                {
                    id: 'defenceMainPercent',
                    label: 'Defence % Multipliers',
                    displayGroup: DEF_MULTI_GROUP,
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('defence.goldenFood', 'Golden Food — Defence %', goldenFood.getDefencePercent(player), { sourceDomain: 'goldenFood' }),
                        percentContributor('defence.talent9', 'Talent — Bucklered Up', player.getTalentBonusAtInputs(9, player.finalTalentInputs), { sourceDomain: 'talents' }),
                        defenceMainPctTail,
                    ],
                },
                {
                    id: 'defenceDivinityVotes',
                    label: 'Divinity & Ballot Multipliers',
                    displayGroup: DEF_MULTI_GROUP,
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('defence.divinity', 'Divinity — Snehebatu Minor Link', recipientSnehebatuMinor, { sourceDomain: 'divinity' }),
                        percentContributor('defence.votes3', 'Weekly Ballot — Defence %', votes.getCurrentBonus(3), { sourceDomain: 'votes' }),
                    ],
                },
                {
                    id: 'defencePostFlat',
                    label: 'Post-Multiplier Flat',
                    displayGroup: DEF_FLAT_GROUP,
                    kind: 'addFlat',
                    contributors: [
                        compositeContributor(
                            'defence.poppyAndVault',
                            'Poppy & Upgrade Vault',
                            'addFlat',
                            [
                                flatContributor('defence.poppy', 'Poppy Kangaroo — Defence', poppy.getGlobalBonus(1), { sourceDomain: 'poppy' }),
                                flatContributor('defence.vault5', 'Upgrade Vault — Flat Defence', upgradeVault.getBonusForId(5), { sourceDomain: 'upgradeVault' }),
                            ],
                            sumLeft,
                            { transparent: true },
                        ),
                    ],
                },
            ],
        });
        this.preparedDefence = this.preparedDefenceBreakdown.value;

        this.preparedBaseAccuracyBreakdown = createStatBreakdown({
            id: `player.${player.playerID}.baseAccuracy`,
            name: 'Base Accuracy',
            format: 'number',
            pools: [
                {
                    id: 'baseAccuracyBase',
                    label: 'Base Accuracy',
                    kind: 'base',
                    contributors: [
                        baseContributor('baseAccuracy.base', 'Base', 2),
                        flatContributor('baseAccuracy.vial', 'Alchemy Vial — Base Accuracy', alchemy.getVialBonusForKey('baseACC'), { sourceDomain: 'alchemy' }),
                        compositeContributor(
                            'baseAccuracy.middle',
                            'Post Office, Cards, Gear, Stamps & Vault',
                            'addFlat',
                            [
                                flatContributor('baseAccuracy.postOffice', 'Post Office — Accuracy', player.getPostOfficeBonus('acc'), { sourceDomain: 'postOffice' }),
                                compositeContributor(
                                    'baseAccuracy.cardsGearFood',
                                    'Cards, Equipment & Golden Food',
                                    'addFlat',
                                    [
                                        flatContributor('baseAccuracy.cards', 'Cards — Base Accuracy', Card.GetTotalBonusForId(cards, 23), { sourceDomain: 'cards' }),
                                        flatContributor('baseAccuracy.gearBonus', 'Equipment — Accuracy Bonus', player.gear.getBonus(EquipmentBonus.Accuracy), { sourceDomain: 'equipment' }),
                                        flatContributor('baseAccuracy.goldenFood', 'Golden Food — Base Accuracy', goldenFood.getBaseAccuracy(player), { sourceDomain: 'goldenFood' }),
                                    ],
                                    sumLeft,
                                    { transparent: true },
                                ),
                                compositeContributor(
                                    'baseAccuracy.stampsVault',
                                    'Stamps & Upgrade Vault',
                                    'addFlat',
                                    [
                                        flatContributor('baseAccuracy.stamps', 'Stamps — Base Accuracy', getStampBonusForKey(stamps, 'BaseAcc'), { sourceDomain: 'stamps' }),
                                        flatContributor('baseAccuracy.vault4', 'Upgrade Vault — Base Accuracy', upgradeVault.getBonusForId(4), { sourceDomain: 'upgradeVault' }),
                                    ],
                                    sumLeft,
                                    { transparent: true },
                                ),
                            ],
                            sumLeft,
                            { transparent: true },
                        ),
                        flatContributor('baseAccuracy.gearProp', 'Equipment — Base Accuracy', player.gear.getProperty('Accuracy'), { sourceDomain: 'equipment' }),
                    ],
                },
            ],
        });
        this.preparedBaseAccuracy = this.preparedBaseAccuracyBreakdown.value;

        let selectedClassStat: number;
        let selectedClassStatLabel: string;
        switch (player.getBaseClass()) {
            // Accuracy scales from each base class's secondary attribute: WIS, STR, AGI, then LUK.
            case ClassIndex.Warrior:
                selectedClassStat = this.wisdom;
                selectedClassStatLabel = 'WIS';
                break;
            case ClassIndex.Archer:
                selectedClassStat = this.strength;
                selectedClassStatLabel = 'STR';
                break;
            case ClassIndex.Mage:
                selectedClassStat = this.agility;
                selectedClassStatLabel = 'AGI';
                break;
            default:
                selectedClassStat = this.luck;
                selectedClassStatLabel = 'LUK';
        }
        const accountBuff273 = player.activeBuffs.find(talent => talent.skillIndex === 273)?.getBonus() ?? 0;
        const foodMovementSpeed = Food.getMovementSpeedContribution(player, {
            boostFoodStamp: getStampBonusForKey(stamps, 'BFood'),
            foodStatue: statues[player.playerID].statues.find(statue => statue.index === 3)!.getBonus(player),
        }, player.finalTalentInputs);
        const agilitySpeed = this.agility < 1000
            ? (Math.pow(this.agility + 1, 0.4) - 1) / 40
            : (this.agility - 1000) / (this.agility + 2500) * 0.5 + 0.371;
        const speedStatue = statues[player.playerID].statues.find(statue => statue.index === 1)!;
        const movementBasePools: ContributionPool[] = [
            {
                id: 'movementPercent',
                label: 'Additive Movement Speed',
                displayGroup: { id: 'additive', label: 'Movement Speed Bonuses' },
                kind: 'addPercent',
                percentMode: 'direct',
                contributors: [
                    compositeContributor(
                        'movement.flatSources',
                        'Food, Talents, Stamps & Account',
                        'addPercent',
                        [
                            percentContributor('movement.food', 'Food — Movement Speed', foodMovementSpeed, { sourceDomain: 'food' }),
                            percentContributor('movement.talent266', 'Talent — Featherweight', player.getTalentBonusAtInputs(266, player.finalTalentInputs), { sourceDomain: 'talents' }),
                            percentContributor('movement.stamps', 'Stamps — Movement Speed', getStampBonusForKey(stamps, 'PctMoveSpd'), { sourceDomain: 'stamps' }),
                            percentContributor('movement.buff273', 'Active Buff — Movement Speed', accountBuff273, { sourceDomain: 'talents' }),
                            percentContributor('movement.account', 'Account — Movement Speed', account.movementSpeedBonusPercent, { sourceDomain: 'account' }),
                        ],
                        sumRight,
                        { transparent: true },
                    ),
                    compositeContributor(
                        'movement.otherSources',
                        'Statue, Signs, Gear, Cards & Talent',
                        'addPercent',
                        [
                            percentContributor('movement.statue', `Statue — ${speedStatue.displayName}`, speedStatue.getBonus(player), { sourceDomain: 'statues' }),
                            percentContributor('movement.starSigns', 'Star Signs — Movement Speed', player.starSigns.reduce((sum, sign) => sum + sign.getBonus('Movement Speed'), 0), { sourceDomain: 'starSigns' }),
                            percentContributor('movement.gear', 'Equipment — Movement Speed', player.gear.getBonus(EquipmentBonus.MovementSpeed), { sourceDomain: 'equipment' }),
                            percentContributor('movement.cards', 'Cards — Movement Speed', Card.GetTotalBonusForId(cards, 6), { sourceDomain: 'cards' }),
                            percentContributor('movement.talent77', 'Talent — Movement Speed', player.getTalentBonusAtInputs(77, player.finalTalentInputs), { sourceDomain: 'talents' }),
                        ],
                        sumRight,
                        { transparent: true },
                    ),
                ],
            },
            {
                id: 'movementAgility',
                label: 'AGI Speed',
                displayGroup: { id: 'base' },
                kind: 'addFlat',
                contributors: [
                    flatContributor('movement.agility', 'AGI Bonus', agilitySpeed / 2.2, { sourceDomain: 'playerStats' }),
                ],
            },
            {
                id: 'movementBaseOne',
                label: 'Base',
                displayGroup: { id: 'base' },
                kind: 'addFlat',
                contributors: [
                    flatContributor('movement.base', 'Base Movement Speed', 1, { maxed: true }),
                ],
            },
        ];
        const preCapMovementSpeed = evaluateStatBreakdown(movementBasePools);
        const movementTalent641 = player.getTalentBonusAtInputs(641, player.finalTalentInputs);
        const movementPools: ContributionPool[] = [...movementBasePools];
        // Native leaves values above 2 unchanged; remaining values use strict >1.75 and low branches.
        if (preCapMovementSpeed <= 2) {
            if (preCapMovementSpeed > 1.75) {
                movementPools.push(
                    {
                        id: 'movementCap200',
                        label: 'Capped Bonuses (Up to 200%)',
                        displayGroup: { id: 'capped', label: 'Capped Bonuses' },
                        kind: 'addPercent',
                        percentMode: 'direct',
                        contributors: [
                            percentContributor('movement.talent641', 'Star Talent — Capped Movement Speed', movementTalent641, { sourceDomain: 'talents', gate: 'Up to 200% speed' }),
                        ],
                    },
                    { id: 'movementCapFloor', label: 'Floor', kind: 'floor', precision: 100, contributors: [] },
                    { id: 'movementCapClamp', label: 'Cap', kind: 'clamp', max: 2, contributors: [] },
                );
            } else {
                movementPools.push(
                    {
                        id: 'movementCap175',
                        label: 'Capped Bonuses (Up to 175%)',
                        displayGroup: { id: 'capped', label: 'Capped Bonuses' },
                        kind: 'addPercent',
                        percentMode: 'direct',
                        contributors: [
                            percentContributor('movement.saltLick', 'Salt Lick — Movement Speed', saltLick.getBonus(7), { sourceDomain: 'saltLick', gate: 'Up to 175% speed' }),
                            percentContributor('movement.chip', 'Lab Chip — Movement Speed', player.getChipBonus('move'), { sourceDomain: 'lab', gate: 'Up to 175% speed' }),
                            compositeContributor(
                                'movement.talentAndSigil',
                                'Talent & Sigil',
                                'addPercent',
                                [
                                    percentContributor('movement.talent641', 'Star Talent — Capped Movement Speed', movementTalent641, { sourceDomain: 'talents', gate: 'Up to 175% speed' }),
                                    percentContributor('movement.sigil13', `Alchemy Sigil — ${sigils.sigils[13].data.name}`, sigils.sigils[13].getBonus(), { sourceDomain: 'sigils', gate: 'Up to 175% speed' }),
                                ],
                                sumLeft,
                                { transparent: true },
                            ),
                        ],
                    },
                    { id: 'movementCapFloor', label: 'Floor', kind: 'floor', precision: 100, contributors: [] },
                    { id: 'movementCapClamp', label: 'Cap', kind: 'clamp', max: 1.75, contributors: [] },
                );
            }
        }
        movementPools.push({ id: 'movementFinalFloor', label: 'Floor', kind: 'floor', precision: 100, contributors: [] });
        this.preparedMovementSpeedBreakdown = createStatBreakdown({
            id: `player.${player.playerID}.movementSpeed`,
            name: 'Movement Speed',
            format: 'multiplier',
            suffix: 'x',
            pools: movementPools,
        });
        this.preparedMovementSpeed = this.preparedMovementSpeedBreakdown.value;

        const selectedBuff288 = player.activeBuffs.find(talent => talent.skillIndex === 288);
        const cardAccuracy = Card.GetTotalBonusForId(cards, 17);
        const signAccuracy = player.starSigns.reduce((sum, sign) => sum + sign.getBonus('Accuracy'), 0);
        const statueAccuracyObj = statues[player.playerID].statues.find(statue => statue.index === 14)!;
        const statueAccuracy = statueAccuracyObj.getBonus(player);
        const arcadeAccuracy = arcade.bonuses[2].getBonus();
        const flurboAccuracy = dungeons.passives.get(PassiveType.Flurbo)![5].getBonus();
        const bribeAccuracy = bribes.find(bribe => bribe.bribeIndex === 21)!.getBonus();
        const companionAccuracy = getCompanionActiveBonus(companions, 23);
        const accBubblePct = alchemy.getBubbleBonusForKey('AccPct', player);
        const buff288Val = selectedBuff288 && selectedBuff288.pointsSpent > 0.5 ? selectedBuff288.getBonus(false, true) : 0;
        const speedAccTalent = this.preparedMovementSpeed > 1.99 ? secondTalentBonus(player, 641) : 0;
        // Apply native Accuracy order: alchemy percentage, remaining percentage, speed talent, then power curve.
        const accuracyStatPools: ContributionPool[] = [
            {
                id: 'accStatBase',
                label: 'Secondary Stat',
                kind: 'base',
                contributors: [baseContributor('accuracy.classStat', `Player Stat — ${selectedClassStatLabel}`, selectedClassStat, { sourceDomain: 'playerStats' })],
            },
            {
                id: 'accStatBubble',
                label: 'Alchemy Accuracy %',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [percentContributor('accuracy.bubblePct', 'Alchemy Bubble — Shaquracy', accBubblePct, { sourceDomain: 'alchemy' })],
            },
            {
                id: 'accStatOtherPct',
                label: 'Stat Accuracy %',
                kind: 'addPercent',
                percentMode: 'factor',
                reductionOrder: 'right',
                contributors: [
                    percentContributor('accuracy.buff288', 'Active Buff — Accuracy %', buff288Val, { sourceDomain: 'talents' }),
                    percentContributor('accuracy.cards17', 'Cards — Accuracy %', cardAccuracy, { sourceDomain: 'cards' }),
                    percentContributor('accuracy.starSigns', 'Star Signs — Accuracy %', signAccuracy, { sourceDomain: 'starSigns' }),
                    percentContributor('accuracy.buff124', 'Active Buff — Warrior Accuracy %', selectedBuff124, { sourceDomain: 'talents' }),
                    percentContributor('accuracy.statue14', `Statue — ${statueAccuracyObj.displayName}`, statueAccuracy, { sourceDomain: 'statues' }),
                    percentContributor('accuracy.arcade2', 'Arcade — Accuracy %', arcadeAccuracy, { sourceDomain: 'arcade' }),
                    percentContributor('accuracy.flurbo5', 'Dungeon Flurbo — Accuracy %', flurboAccuracy, { sourceDomain: 'dungeons' }),
                    percentContributor('accuracy.bribe21', 'Bribe — Accuracy %', bribeAccuracy, { sourceDomain: 'bribes' }),
                    percentContributor('accuracy.companion23', 'Companion — Accuracy %', companionAccuracy, { sourceDomain: 'companions' }),
                ],
            },
            {
                id: 'accStatSpeedTalent',
                label: 'Speed Talent Bonus',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('accuracy.talent641Speed', 'Star Talent — Speed Accuracy', speedAccTalent, {
                        sourceDomain: 'talents',
                        gate: this.preparedMovementSpeed > 1.99 ? undefined : 'Requires > 199% Movement Speed',
                    }),
                ],
            },
        ];
        const accuracyStat = evaluateStatBreakdown(accuracyStatPools);
        const accuracyStatSources = accuracyStatPools.flatMap(pool => pool.contributors);
        const cardSetAccuracy = player.cardInfo!.getBonusForId(4);
        const prayer6 = player.activePrayers.includes(6) ? prayers.find(prayer => prayer.index === 6)!.getBonus() : 0;
        const prayer15 = player.activePrayers.includes(15) ? prayers.find(prayer => prayer.index === 15)!.getCurse() : 0;
        const prayer16 = player.activePrayers.includes(16) ? prayers.find(prayer => prayer.index === 16)!.getCurse() : 0;
        const accuracyPrayerFactor = Math.max(0.1, 1 + (prayer6 - prayer15 - prayer16) / 100);
        const accuracyChip = player.getChipBonus('acc');
        const accuracyMeal = cooking.getMealBonusForKey('TotAcc');
        const ACC_MULTI_GROUP = { id: 'multipliers' } as const;
        const accuracyBaseComponents = flattenTransparentContributors(this.preparedBaseAccuracyBreakdown.pools[0].contributors);
        const accuracyStatBonus = compositeContributor(
            'accuracy.statBonus',
            `${selectedClassStatLabel} Bonus`,
            'base',
            accuracyStatSources,
            () => Math.pow(accuracyStat / 4, 1.4) + accuracyStat,
            { sourceDomain: 'playerStats' },
        );
        const accuracyBaseSummary = compositeContributor(
            'accuracy.baseAccuracy',
            'Base Accuracy',
            'addFlat',
            accuracyBaseComponents,
            () => this.preparedBaseAccuracy,
            { sourceDomain: 'playerStats' },
        );
        const accuracyBaseRoot = compositeContributor(
            'accuracy.baseRoot',
            'Base',
            'base',
            [accuracyStatBonus, accuracyBaseSummary],
            () => Math.pow(accuracyStat / 4, 1.4) + (accuracyStat + this.preparedBaseAccuracy),
            { transparent: true },
        );
        const accuracyStatAndCardSetComponents = cardSetAccuracy > 0
            ? [
                percentContributor('accuracy.cardSet', 'Card Set — Accuracy', cardSetAccuracy, { sourceDomain: 'cards' }),
            ]
            : undefined;
        this.preparedAccuracyBreakdown = createStatBreakdown({
            id: `player.${player.playerID}.accuracy`,
            name: 'Accuracy',
            format: 'number',
            pools: [
                {
                    id: 'accuracyBase',
                    label: 'Base',
                    displayGroup: { id: 'base' },
                    kind: 'base',
                    contributors: [accuracyBaseRoot],
                },
                {
                    id: 'accuracyStatAndCardSetMulti',
                    label: 'Multipliers',
                    displayGroup: ACC_MULTI_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(
                            'accuracy.statAndCardSet',
                            cardSetAccuracy > 0 ? `${selectedClassStatLabel} & Card Set Bonus` : `${selectedClassStatLabel} Bonus`,
                            1 + (accuracyStat + 2 * cardSetAccuracy) / 200,
                            {
                                sourceDomain: cardSetAccuracy > 0 ? 'cards' : 'playerStats',
                                components: accuracyStatAndCardSetComponents,
                            },
                        ),
                        multiplierContributor('accuracy.prayers', 'Prayers — Accuracy', accuracyPrayerFactor, { sourceDomain: 'prayers' }),
                    ],
                },
                {
                    id: 'accuracyTotalPercent',
                    label: 'Total Accuracy %',
                    displayGroup: ACC_MULTI_GROUP,
                    kind: 'addPercent',
                    percentMode: 'factor',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('accuracy.chip', 'Lab Chip — Total Accuracy', accuracyChip, { sourceDomain: 'lab' }),
                        percentContributor('accuracy.meal', 'Cooking Meal — Total Accuracy', accuracyMeal, { sourceDomain: 'cooking' }),
                        percentContributor('accuracy.poppy3', 'Poppy Kangaroo — Accuracy', poppy.getGlobalBonus(3), { sourceDomain: 'poppy' }),
                        percentContributor('accuracy.votes3', 'Weekly Ballot — Accuracy', votes.getCurrentBonus(3), { sourceDomain: 'votes' }),
                        percentContributor('accuracy.amarokSet', 'Equipment Set — Amarok Set', amarokSetPercent, { sourceDomain: 'equipmentSets' }),
                    ],
                },
                {
                    id: 'accuracyDivinity',
                    label: 'Divinity Multiplier',
                    displayGroup: ACC_MULTI_GROUP,
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('accuracy.divinity', 'Divinity — Snehebatu Minor Link', recipientSnehebatuMinor, { sourceDomain: 'divinity' }),
                    ],
                },
            ],
        });
        this.preparedAccuracy = this.preparedAccuracyBreakdown.value;
    }

    updateDropRate(player: Player, players: readonly Player[], sources: DropRateSources): void {
        const { account, alchemy, stamps, family, sigils, breeding, arcade, guild, hole, shrines,
            prayers, goldenFood, equipmentSets, votes, orion, companions, sneaking, summoning,
            achievements, farming, grimoire, upgradeVault, emperor, friends, legendTalents,
            spelunking, royalArmory, tome, research, minehead, equinox, sushi, jellyOperator, menagerie } = sources;
        const cards = getStatCards(player);
        const talentInputs = player.finalTalentInputs;
        const miniBossCard = player.cardInfo!.cards.find(card => card.id === 'mini5a')!;
        const caveCCard = player.cardInfo!.cards.find(card => card.id === 'caveC')!;
        const caveDCard = player.cardInfo!.cards.find(card => card.id === 'caveD')!;
        const anniversaryCard = player.cardInfo!.cards.find(card => card.id === 'anni4Event1')!;
        const luckEventCard = player.cardInfo!.cards.find(card => card.id === 'luckEvent1')!;
        const miniBossCardLevel = miniBossCard.getLevels();
        const caveCCardLevel = caveCCard.getLevels();
        const caveDCardLevel = caveDCard.getLevels();
        const anniversaryCardLevel = anniversaryCard.getLevels();
        const luckEventCardLevel = luckEventCard.getLevels();
        const companion132 = getCompanionActiveBonus(companions, 132);
        const companion50 = getCompanionActiveBonus(companions, 50);
        let signDropPercent = 0;
        for (const sign of player.starSigns) {
            signDropPercent += sign.getBonus('Drop Rate') + sign.getBonus('Drop Rarity');
        }
        const midasPrayer = prayers.find(prayer => prayer.index === 7)!;
        const prayerPercent = midasPrayer.getBonusForPlayer(player);
        const cloverShrine = shrines[ShrineConstants.DropRateShrine];
        const cloverShrinePercent = cloverShrine.getMapIndependentBonus();
        const shinyDropPercent = breeding.shinyBonuses.find(bonus => bonus.data.index === 0)?.getBonus() ?? 0;
        const wisdomMonumentPercent = hole.monuments.monuments.Wisdom.bonuses.find(bonus => bonus.index === 6)!.getBonus();
        const dreamDropUpgrade = equinox.upgrades.find(upgrade => upgrade.index === 8)!;
        const dreamDropLevel = dreamDropUpgrade.level;
        const cloudDropChallenge = equinox.challenges.find(challenge => challenge.index === 69)!;
        const cloudDropCompleted = Number(cloudDropChallenge.complete);

        const getCompanion = (id: number) => companions.find(c => c.id === id)!;
        const companionLabel = (id: number, channel?: string) => {
            const name = getCompanion(id).name;
            return channel ? `Companion — ${name} (${channel})` : `Companion — ${name}`;
        };
        const companionUnlockValue = (id: number): number | undefined => {
            const bonus = getCompanion(id).data.bonus;
            return bonus > 0 ? bonus : undefined;
        };
        const talentLabel = (skillIndex: number, fallback: string) => {
            const name = player.getTalent(skillIndex)?.name || fallback;
            return skillIndex >= 615 ? `Star Talent — ${name}` : `Talent — ${name}`;
        };

        const schematic82 = hole.schematics.find(schematic => schematic.index === 82)!;
        const schematic46 = hole.schematics.find(schematic => schematic.index === 46)!;
        const measurement15 = hole.measurements.find(measurement => measurement.index === 15)!;
        const efauntSet = equipmentSets.equipmentSets.find(set => set.data.name === 'EFAUNT_SET')!;
        const exotic59 = farming.exoticMarketUpgrades[59];
        const legendTalent1 = legendTalents.talents.find(t => t.index === 1)!;
        const spelunking50 = spelunking.upgrades.find(u => u.index === 50)!;
        const landRank9 = farming.landrankDatabase.upgrades[9];
        const grimoire44 = grimoire.upgrades[44];
        const vault18 = upgradeVault.bonuses.find(b => b.id === 18)!;
        const research173 = research.bonuses.find(b => b.index === 173)!;
        const sigil11 = sigils.sigils[11];
        const guild10 = guild.guildBonuses[10];
        const dropRateBubble = alchemy.cauldrons.flatMap(c => c.bubbles).find(b => b.data.bonusKey === 'DropRate')!;
        const postOfficeBox = player.postOffice.find(box => box.bonuses.some(b => b.data.bonusKey === 'DropRate'));
        const royalStatue1 = royalArmory.statues.find(statue => statue.index === 1)!;
        const sushi48 = sushi.sushi.find(entry => entry.index === 48);
        const jelly14 = jellyOperator.obstructions.find(entry => entry.index === 14);
        const minehead0 = minehead.opponents.find(entry => entry.index === 0)!;
        const vial7drMulto = alchemy.vials.find(vial => vial.data.bonusKey === '7drMulto')!;

        // Luck changes curves at 1,000. Neither branch rounds its contribution.
        const luckFraction = this.luck < 1000
            ? (Math.pow(this.luck + 1, 0.37) - 1) / 40
            : ((this.luck - 1000) / (this.luck + 2500)) * 0.5 + 0.297;

        // Preserve exact native expression grouping via transparent composites so IEEE-754 parity holds at tolerance 0.
        const progressionDropGroup = compositeContributor(
            'dropRate.additive.progressionGroup',
            'Progression Drop Rate',
            'addPercent',
            [
                percentContributor('dropRate.hole.schematic82', `Hole Schematic — ${schematic82.data.name}`, schematic82.getBonus(20), { sourceDomain: 'hole' }),
                percentContributor('dropRate.hole.wisdomMonument', 'Hole Monument — Wisdom', wisdomMonumentPercent, { sourceDomain: 'hole' }),
                percentContributor('dropRate.emperor.bonus11', 'Emperor Showdown — Drop Rate', emperor.getEffectiveBonus(11), { sourceDomain: 'emperor' }),
                percentContributor('dropRate.equipmentSets.efaunt', 'Equipment Set — Efaunt', equipmentSets.getSetBonus('EFAUNT_SET', true), {
                    sourceDomain: 'equipmentSets',
                    potentialValue: efauntSet.getBonus(true),
                    active: efauntSet.unlocked,
                    maxed: efauntSet.unlocked,
                }),
                percentContributor('dropRate.farming.exotic59', `Farming Exotic Market — ${exotic59.data.name}`, farming.getExoticMarketBonusValue(59), { sourceDomain: 'farming' }),
                percentContributor('dropRate.friends.bonus3', 'Friends — Drop Rate', friends.getFriendBonus(3), { sourceDomain: 'friends' }),
                percentContributor('dropRate.legendTalents.1', `Legend Talent — ${legendTalent1.data.name}`, legendTalents.getBonusFromIndex(1), { sourceDomain: 'legendTalents' }),
                percentContributor('dropRate.spelunking.upgrade50', `Spelunking Shop — ${spelunking50.data.name}`, spelunking.getUpgradeBonus(50), { sourceDomain: 'spelunking' }),
                percentContributor('dropRate.companions.111', companionLabel(111), getCompanionActiveBonus(companions, 111), {
                    sourceDomain: 'companions',
                    potentialValue: companionUnlockValue(111),
                }),
                percentContributor('dropRate.talents.239', talentLabel(239, 'Royal Armory Resource'), player.getTalentBonusAtInputs(239, talentInputs) * (royalArmory.totalResourceGrade / 1), { sourceDomain: 'talents' }),
            ],
            sumRight,
            { transparent: true },
        );

        const eventCardsPair = compositeContributor(
            'dropRate.additive.eventCardsPair',
            'Event Cards',
            'addPercent',
            [
                percentContributor('dropRate.cards.anniversary', `Card — ${anniversaryCard.displayName}`, Math.min(2 * anniversaryCardLevel, 20), { sourceDomain: 'cards', cap: 20, maxed: 2 * anniversaryCardLevel >= 20 }),
                percentContributor('dropRate.cards.luckEvent', `Card — ${luckEventCard.displayName}`, Math.min(3 * luckEventCardLevel, 25), { sourceDomain: 'cards', cap: 25, maxed: 3 * luckEventCardLevel >= 25 }),
            ],
            sumLeft,
            { transparent: true },
        );

        const caveCardsComposite = compositeContributor(
            'dropRate.cards.caveCD',
            `Cards — ${caveCCard.displayName} & ${caveDCard.displayName}`,
            'addPercent',
            [
                percentContributor('dropRate.cards.caveC', caveCCard.displayName, 4 * caveCCardLevel, { sourceDomain: 'cards' }),
                percentContributor('dropRate.cards.caveD', caveDCard.displayName, 6 * caveDCardLevel, { sourceDomain: 'cards' }),
            ],
            items => Math.min(items[0].currentValue + items[1].currentValue, 100),
            { sourceDomain: 'cards', cap: 100, maxed: 4 * caveCCardLevel + 6 * caveDCardLevel >= 100 },
        );

        const caveAndEventCards = compositeContributor(
            'dropRate.additive.caveAndEventCards',
            'Cave & Event Cards',
            'addPercent',
            [caveCardsComposite, eventCardsPair],
            sumLeft,
            { transparent: true },
        );

        const achievementDropPair = compositeContributor(
            'dropRate.additive.achievementsPair',
            'Achievements',
            'addPercent',
            [
                percentContributor('dropRate.achievements.377', `Achievement — ${achievements[377].data.name}`, 6 * Number(achievements[377].completed), {
                    sourceDomain: 'achievements',
                    potentialValue: 6,
                    active: achievements[377].completed,
                    maxed: achievements[377].completed,
                }),
                percentContributor('dropRate.achievements.381', `Achievement — ${achievements[381].data.name}`, 4 * Number(achievements[381].completed), {
                    sourceDomain: 'achievements',
                    potentialValue: 4,
                    active: achievements[381].completed,
                    maxed: achievements[381].completed,
                }),
            ],
            sumLeft,
            { transparent: true },
        );

        const companions22And158AndProgression = compositeContributor(
            'dropRate.additive.companionsAndProgression',
            'Companions & Progression',
            'addPercent',
            [
                percentContributor('dropRate.companions.22', companionLabel(22), getCompanionActiveBonus(companions, 22), {
                    sourceDomain: 'companions',
                    potentialValue: companionUnlockValue(22),
                }),
                percentContributor('dropRate.companions.158', companionLabel(158), getCompanionActiveBonus(companions, 158), {
                    sourceDomain: 'companions',
                    potentialValue: companionUnlockValue(158),
                }),
                progressionDropGroup,
            ],
            sumLeft,
            { transparent: true },
        );

        const accountProgressionTail = compositeContributor(
            'dropRate.additive.accountProgressionTail',
            'Account Progression Drop Rate',
            'addPercent',
            [
                percentContributor('dropRate.goldenFood', 'Golden Food — Drop Rate', goldenFood.getDropRatePercent(player), { sourceDomain: 'goldenFood' }),
                compositeContributor(
                    'dropRate.additive.achievementsAndMore',
                    'Achievements & Account Sources',
                    'addPercent',
                    [
                        achievementDropPair,
                        percentContributor('dropRate.orion.4', 'Orion Owl — Drop Rate', orion.getGlobalBonus(4), { sourceDomain: 'orion' }),
                        percentContributor('dropRate.farming.landRank9', `Farming Land Rank — ${landRank9.name}`, farming.landrankDatabase.getUpgradeBonusForPlayer(9, player), { sourceDomain: 'farming' }),
                        percentContributor('dropRate.votes.27', 'Weekly Ballot — Drop Rate', votes.getCurrentBonus(27), { sourceDomain: 'votes' }),
                        percentContributor('dropRate.hole.schematic46', `Hole Schematic — ${schematic46.data.name}`, schematic46.getBonus(), { sourceDomain: 'hole' }),
                        percentContributor('dropRate.farming.cropScientist', 'Farming — Crop Scientist', farming.cropScientist.getBonus(CropScientistBonusText.DropRate), { sourceDomain: 'farming' }),
                        percentContributor('dropRate.grimoire.44', `Grimoire — ${grimoire44.data.name}`, grimoire.getUpgradeBonus(44), { sourceDomain: 'grimoire' }),
                        percentContributor('dropRate.upgradeVault.18', `Upgrade Vault — ${vault18.data.name}`, upgradeVault.getBonusForId(18), { sourceDomain: 'upgradeVault' }),
                        percentContributor('dropRate.hole.measurement15', `Hole Measurement — ${measurement15.data.measurementType.name}`, measurement15.getBonus(), { sourceDomain: 'hole' }),
                        companions22And158AndProgression,
                    ],
                    sumRight,
                    { transparent: true },
                ),
            ],
            sumLeft,
            { transparent: true },
        );

        const firstAdditiveGroup = compositeContributor(
            'dropRate.additive.firstGroup',
            'Account & Card Cap Sources',
            'addPercent',
            [
                percentContributor('dropRate.cards.miniBoss', `Card — ${miniBossCard.displayName}`, Math.min(1.5 * miniBossCardLevel, 10), {
                    sourceDomain: 'cards',
                    cap: 10,
                    maxed: 1.5 * miniBossCardLevel >= 10,
                }),
                caveAndEventCards,
                accountProgressionTail,
            ],
            sumLeft,
            { transparent: true },
        );

        // Boss Battle Spillover uses this week's high-water count, not the selected boss difficulty.
        const laterAdditiveGroup = compositeContributor(
            'dropRate.additive.laterGroup',
            'Stamps, Weekly Boss & Progression',
            'addPercent',
            [
                percentContributor('dropRate.stamps', 'Stamps — Drop Rate', getStampBonusForKey(stamps, 'DropRate'), { sourceDomain: 'stamps' }),
                percentContributor('dropRate.talents.655', talentLabel(655, 'Boss Battle Spillover'), player.getTalentBonusAtInputs(655, talentInputs) * account.weeklyBoss.defeatedDifficultiesThisWeek, { sourceDomain: 'talents' }),
                percentContributor('dropRate.equinox.dreamDrop', `Equinox Dream — ${dreamDropUpgrade.data.name}`, 5 * dreamDropLevel, { sourceDomain: 'equinox' }),
                percentContributor('dropRate.summoning.winner9', 'Summoning Winner — Drop Rate', summoning.getSummoningWinnerBonusFromIndex(9), { sourceDomain: 'summoning' }),
                percentContributor('dropRate.tome.bonus2', 'Tome — Drop Rate', tome.getTomeBonus(2, player), { sourceDomain: 'tome' }),
                firstAdditiveGroup,
                percentContributor('dropRate.research.173', `Research Grid — ${research173.data.name}`, research.getBonusForId(173, 0), { sourceDomain: 'research' }),
                percentContributor('dropRate.companions.132Additive', companionLabel(132, 'Additive'), companion132, {
                    sourceDomain: 'companions',
                    potentialValue: companionUnlockValue(132),
                }),
            ],
            sumRight,
            { transparent: true },
        );

        const companions3And50AndLater = compositeContributor(
            'dropRate.additive.companionsAndLater',
            'Companions & Later Additive',
            'addPercent',
            [
                percentContributor('dropRate.companions.3', companionLabel(3), getCompanionActiveBonus(companions, 3), {
                    sourceDomain: 'companions',
                    potentialValue: companionUnlockValue(3),
                }),
                percentContributor('dropRate.companions.50Additive', companionLabel(50, 'Additive'), companion50, {
                    sourceDomain: 'companions',
                    potentialValue: companionUnlockValue(50),
                }),
                laterAdditiveGroup,
            ],
            sumLeft,
            { transparent: true },
        );

        const prayerAndAccountGroup = compositeContributor(
            'dropRate.additive.prayerAndAccount',
            'Prayer & Account Additive',
            'addPercent',
            [
                percentContributor('dropRate.prayers.7', `Prayer — ${midasPrayer.data.name}`, prayerPercent, {
                    sourceDomain: 'prayers',
                    potentialValue: prayerPercent === 0 && midasPrayer.level > 0 ? midasPrayer.getBonus() : undefined,
                }),
                percentContributor('dropRate.sigils.11', `Alchemy Sigil — ${sigil11.data.name}`, sigil11.getBonus(), {
                    sourceDomain: 'sigils',
                    potentialValue: sigil11.getBonus() === 0 ? sigil11.data.unlockBonus : undefined,
                }),
                percentContributor('dropRate.breeding.shiny0', 'Breeding Shiny — Drop Rate', shinyDropPercent, { sourceDomain: 'breeding' }),
                percentContributor('dropRate.arcade.27', 'Arcade — Drop Rate', arcade.bonuses[27].getBonus(), { sourceDomain: 'arcade' }),
                companions3And50AndLater,
            ],
            sumRight,
            { transparent: true },
        );

        const signAndSetGroup = compositeContributor(
            'dropRate.additive.signAndSet',
            'Star Signs, Guild & Card Sets',
            'addPercent',
            [
                percentContributor('dropRate.starSigns', 'Star Signs — Drop Rate', signDropPercent, { sourceDomain: 'starSigns' }),
                percentContributor('dropRate.guild.10', `Guild — ${guild10.name}`, guild10.getBonus(), { sourceDomain: 'guild' }),
                percentContributor('dropRate.cardSets.5', 'Card Set — Bosses n Nightmares', player.cardInfo!.getBonusForId(5), { sourceDomain: 'cards' }),
                percentContributor('dropRate.cardSets.6', 'Card Set — Events', player.cardInfo!.getBonusForId(6), { sourceDomain: 'cards' }),
                percentContributor('dropRate.shrines.clover', `Shrine — ${cloverShrine.name}`, cloverShrinePercent, { sourceDomain: 'shrines' }),
                prayerAndAccountGroup,
            ],
            sumRight,
            { transparent: true },
        );

        const equipmentAdditiveTail = compositeContributor(
            'dropRate.additive.equipmentTail',
            'Equipment & Core Additive',
            'addPercent',
            [
                percentContributor('dropRate.gear.dropRate', 'Equipment — Drop Rate', player.gear.getBonus(EquipmentBonus.DropRate), { sourceDomain: 'equipment' }),
                percentContributor('dropRate.gear.dropChance', 'Equipment — Drop Chance', player.gear.getBonus(EquipmentBonus.DropChance), { sourceDomain: 'equipment' }),
                compositeContributor(
                    'dropRate.additive.bubbleCardsTalent',
                    'Bubble, Cards & Talent',
                    'addPercent',
                    [
                        percentContributor('dropRate.alchemy.bubble', `Alchemy Bubble — ${dropRateBubble.name}`, alchemy.getBubbleBonusForKey('DropRate', player), { sourceDomain: 'alchemy' }),
                        percentContributor('dropRate.cards.equipped10', 'Cards — Equipped Drop Rate', Card.GetTotalBonusForId(cards, 10), { sourceDomain: 'cards' }),
                        percentContributor('dropRate.talents.24', talentLabel(24, 'Curse of Mr Looty Booty'), player.getTalentBonusAtInputs(24, talentInputs), { sourceDomain: 'talents' }),
                        signAndSetGroup,
                    ],
                    sumRight,
                    { transparent: true },
                ),
            ],
            sumLeft,
            { transparent: true },
        );

        // This pristine charm already exposes a complete multiplier, unlike the percentage owner inputs.
        const pristineCharm = sneaking.pristineCharms.find(charm => charm.data.itemId === 3)!;
        const pristineCharmPotential = pristineCharm.getBonus();
        const sushiBonus48 = sushi.getBonusFromIndex(48);
        const jellyBonus14 = jellyOperator.getObstructionBonus(14);
        const companion26Bonus = getCompanionActiveBonus(companions, 26);
        const companion160Bonus = getCompanionActiveBonus(companions, 160);
        const companion168Unlock = companionUnlockValue(168);
        const companion132Unlock = companionUnlockValue(132);
        const companion26Unlock = companionUnlockValue(26);
        const companion160Unlock = companionUnlockValue(160);
        const companion50Unlock = companionUnlockValue(50);

        const BASE_GROUP = { id: 'base', label: 'Base' } as const;
        const ADDITIVE_GROUP = { id: 'additive', label: 'Additive bonuses' } as const;
        const FLAT_GROUP = { id: 'flat', label: 'Flat bonuses' } as const;
        const MULTIPLIER_GROUP = { id: 'multipliers', label: 'Multipliers' } as const;

        const sushi48Contributor = percentContributor(
            'dropRate.sushi.48',
            `Sushi — ${sushi48?.data.name ?? 'Drop Rate'}`,
            sushiBonus48,
            {
                sourceDomain: 'sushi',
                potentialValue: sushi48?.getBaseBonus(),
                active: sushi48?.unlocked ?? sushiBonus48 > 0,
            },
        );
        const jelly14Contributor = percentContributor(
            'dropRate.jellyOperator.14',
            `Jelly Operator — ${jelly14?.data.name ?? 'Drop Rate'}`,
            jellyBonus14,
            {
                sourceDomain: 'jellyOperator',
                potentialValue: jelly14?.getBaseBonus(),
                active: jelly14?.completed ?? jellyBonus14 > 0,
            },
        );
        const sushiJellyPotentialPercent = (sushi48Contributor.potentialValue ?? 0) + (jelly14Contributor.potentialValue ?? 0);

        const companion26Contributor = multiplierContributor(
            'dropRate.companions.26',
            companionLabel(26),
            Math.min(1.3, 1 + companion26Bonus),
            {
                sourceDomain: 'companions',
                cap: 1.3,
                potentialValue: companion26Unlock !== undefined ? Math.min(1.3, 1 + companion26Unlock) : undefined,
            },
        );
        const companion160Contributor = multiplierContributor(
            'dropRate.companions.160',
            companionLabel(160),
            1 + 0.5 * companion160Bonus,
            {
                sourceDomain: 'companions',
                potentialValue: companion160Unlock !== undefined ? 1 + 0.5 * companion160Unlock : undefined,
            },
        );
        const companions26And160Potential = (companion26Contributor.potentialValue ?? 1) * (companion160Contributor.potentialValue ?? 1);

        this.preparedDropRateBreakdown = createStatBreakdown({
            id: 'player.dropRate',
            name: 'Drop rate',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                // Only percentage points divide by 100. Luck and the base +1 stay outside that division
                // in exact ((1.4 * luckFraction) + (additivePercent / 100)) + 1 evaluation order.
                {
                    id: 'luckBase',
                    label: 'Luck',
                    displayGroup: BASE_GROUP,
                    kind: 'base',
                    contributors: [
                        baseContributor('dropRate.luck', 'Player Stat — Luck', 1.4 * luckFraction, { sourceDomain: 'playerStats' }),
                    ],
                },
                {
                    id: 'additivePercent',
                    label: 'Additive bonuses',
                    displayGroup: ADDITIVE_GROUP,
                    kind: 'addPercent',
                    percentMode: 'direct',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('dropRate.talents.279', talentLabel(279, 'Robbinghood'), player.getTalentBonusAtInputs(279, talentInputs), { sourceDomain: 'talents' }),
                        percentContributor('dropRate.postOffice', `Post Office — ${postOfficeBox?.name ?? 'Non Predatory Loot Box'}`, player.getPostOfficeBonus('DropRate'), { sourceDomain: 'postOffice' }),
                        equipmentAdditiveTail,
                    ],
                },
                {
                    id: 'baseOne',
                    label: 'Base',
                    displayGroup: BASE_GROUP,
                    kind: 'addFlat',
                    contributors: [
                        flatContributor('dropRate.base', 'Base drop rate', 1, { maxed: true }),
                    ],
                },
                {
                    id: 'chipCap',
                    label: 'Lab Chip',
                    displayGroup: BASE_GROUP,
                    kind: 'cappedAddFlat',
                    ceiling: 5,
                    contributors: [
                        flatContributor('dropRate.lab.chip', 'Lab Chip — Grounded Processor', player.getChipBonus('dr') / 100, {
                            sourceDomain: 'lab',
                            gate: 'Up to 5x base',
                        }),
                    ],
                },
                // Flat bundle and mastery additions occur on opposite sides of Archlord of the Pirates.
                {
                    id: 'prePirateFlat',
                    label: 'Pre-multiplier flat bonuses',
                    displayGroup: FLAT_GROUP,
                    kind: 'addFlat',
                    contributors: [
                        flatContributor('dropRate.bundle.deathBringer', 'Gem Shop — Death Bringer Bundle', account.hasDeathBringerBundle ? 2 : 0, {
                            sourceDomain: 'gemShop',
                            potentialValue: 2,
                            active: account.hasDeathBringerBundle,
                            maxed: account.hasDeathBringerBundle,
                        }),
                    ],
                },
                {
                    id: 'pirateMultiplier',
                    label: 'Pirate talent multiplier',
                    displayGroup: MULTIPLIER_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor(
                            'dropRate.talents.archlordOfThePirates',
                            'Talent — Archlord of the Pirates',
                            Talent.getArchlordOfThePiratesMultiplier(players, talentInputs, account.plunderousMobKills),
                            { sourceDomain: 'talents' },
                        ),
                    ],
                },
                {
                    id: 'postPirateFlat',
                    label: 'Post-multiplier flat bonuses',
                    displayGroup: FLAT_GROUP,
                    kind: 'addFlat',
                    contributors: [
                        flatContributor('dropRate.sneaking.mastery1', 'Sneaking — Mastery 1', sneaking.completedMasteries >= 1 ? 0.3 : 0, {
                            sourceDomain: 'sneaking',
                            potentialValue: 0.3,
                            active: sneaking.completedMasteries >= 1,
                            maxed: sneaking.completedMasteries >= 1,
                        }),
                    ],
                },
                {
                    id: 'multipliers',
                    label: 'Multipliers',
                    displayGroup: MULTIPLIER_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('dropRate.bundle.explorer', 'Gem Shop — Explorer Bundle', account.hasExplorerBundle ? 1.2 : 1, {
                            sourceDomain: 'gemShop',
                            potentialValue: 1.2,
                            active: account.hasExplorerBundle,
                            maxed: account.hasExplorerBundle,
                        }),
                        // Map multipliers stay excluded. Minehead's two rewards are permanent account progression.
                        multiplierContributor('dropRate.royalArmory.statue1', 'Royal Armory — Drop Rate Statue', 1 + royalStatue1.getBonus() / 100, {
                            sourceDomain: 'royalArmory',
                            potentialValue: royalStatue1.level === 0 ? 1 + royalStatue1.getBonus(1) / 100 : undefined,
                        }),
                        multiplierContributor('dropRate.menagerie.24', 'Menagerie — Drop Rate', menagerie.getBonusMultiplier(24), { sourceDomain: 'menagerie' }),
                        multiplierContributor('dropRate.deathnote.celestialSkulls1', 'Death Note — Celestial Skulls Drop Rate', sources.deathnote.celestialSkulls.getBonus(1), { sourceDomain: 'deathnote' }),
                        multiplierContributor('dropRate.cards.101', 'Cards — Drop Rate Multiplier', 1 + Card.GetTotalBonusForId(cards, 101) / 100, { sourceDomain: 'cards' }),
                        multiplierContributor('dropRate.family.royalGuardian', 'Family — Royal Guardian', 1 + (family.getClassBonus(ClassIndex.Royal_Guardian)?.getBonus(player) ?? 0) / 100, { sourceDomain: 'family' }),
                        multiplierContributor('dropRate.companions.168', companionLabel(168), 1 + 0.3 * getCompanionActiveBonus(companions, 168), {
                            sourceDomain: 'companions',
                            potentialValue: companion168Unlock !== undefined ? 1 + 0.3 * companion168Unlock : undefined,
                        }),
                        multiplierContributor('dropRate.companions.132Multi', companionLabel(132, 'Multiplier'), 1 + (Math.min(0.5, companion132) + 0.2 * isCompanionLevelTwo(companions, 132)), {
                            sourceDomain: 'companions',
                            potentialValue: companion132Unlock !== undefined ? 1 + Math.min(0.5, companion132Unlock) : undefined,
                        }),
                        compositeContributor(
                            'dropRate.sushiAndJelly',
                            'Sushi & Jelly Operator',
                            'multiply',
                            [sushi48Contributor, jelly14Contributor],
                            items => 1 + (items[0].currentValue + items[1].currentValue) / 100,
                            {
                                sourceDomain: 'sushi',
                                potentialValue: sushiJellyPotentialPercent > 0 ? 1 + sushiJellyPotentialPercent / 100 : undefined,
                            },
                        ),
                        multiplierContributor('dropRate.minehead.trade', 'Minehead — Trade Drop Rate', Math.max(1, minehead.getTradeDropRateMultiplier()), { sourceDomain: 'minehead' }),
                        multiplierContributor('dropRate.tome.bonus7', 'Tome Epilogue — Drop Rate', 1 + tome.getTomeBonus(7, player) / 100, { sourceDomain: 'tome' }),
                        multiplierContributor('dropRate.gear.bonusDropRate', 'Equipment — Bonus Drop Rate', 1 + player.gear.getBonus(EquipmentBonus.BonusDropRate) / 100, { sourceDomain: 'equipment' }),
                        multiplierContributor('dropRate.minehead.bonus0', `Minehead — ${minehead0.data.name}`, 1 + minehead.getBonusFromIndex(0) / 100, {
                            sourceDomain: 'minehead',
                            potentialValue: 1 + minehead0.getBaseBonus() / 100,
                            active: minehead0.defeated,
                        }),
                        multiplierContributor('dropRate.equinox.cloud69', `Equinox Challenge — ${cloudDropChallenge.data.challenge}`, 1 + 5 * cloudDropCompleted / 100, {
                            sourceDomain: 'equinox',
                            potentialValue: 1.05,
                            active: cloudDropCompleted === 1,
                            maxed: cloudDropCompleted === 1,
                        }),
                        multiplierContributor('dropRate.sneaking.pristineCharm3', `Sneaking Pristine Charm — ${pristineCharm.data.name}`, pristineCharm.unlocked ? pristineCharmPotential : 1, {
                            sourceDomain: 'sneaking',
                            potentialValue: pristineCharmPotential,
                            active: pristineCharm.unlocked,
                            maxed: pristineCharm.unlocked,
                        }),
                        multiplierContributor('dropRate.gear.dropRateMulti', 'Equipment — Drop Rate Multiplier', 1 + player.gear.getBonus(EquipmentBonus.DropRateMulti) / 100, { sourceDomain: 'equipment' }),
                        multiplierContributor('dropRate.alchemy.vial7drMulto', `Alchemy Vial — ${vial7drMulto.name}`, 1 + alchemy.getVialBonusForKey('7drMulto') / 100, { sourceDomain: 'alchemy' }),
                        compositeContributor(
                            'dropRate.companions.26And160',
                            `Companions — ${getCompanion(26).name} & ${getCompanion(160).name}`,
                            'multiply',
                            [companion26Contributor, companion160Contributor],
                            items => Math.max(1, items[0].currentValue * items[1].currentValue),
                            {
                                sourceDomain: 'companions',
                                potentialValue: companions26And160Potential > 1 ? companions26And160Potential : undefined,
                            },
                        ),
                        multiplierContributor('dropRate.companions.50Multi', companionLabel(50, 'Multiplier'), Math.max(1, Math.min(1.01, 1 + companion50 / 2500)), {
                            sourceDomain: 'companions',
                            cap: 1.01,
                            potentialValue: companion50Unlock !== undefined ? Math.max(1, Math.min(1.01, 1 + companion50Unlock / 2500)) : undefined,
                        }),
                    ],
                },
            ],
        });
        this.preparedDropRateMultiplier = this.preparedDropRateBreakdown.value;
    }

    update(player: Player, players: readonly Player[], sources: AttributeSources): void {
        const { alchemy, stamps, family, sigils, breeding, arcade, islandExpeditions, orion, companions,
            sneaking, cooking, guild, hole, lab, summoning, sailing, goldenFood, achievements,
            farming, votes, equipmentSets, quests } = sources;
        const cards = getStatCards(player);
        const will = Talent.getClassLevelAttributeBonus(player);
        const baseAllStat = getStampBonusForKey(stamps, 'BaseAllStat');
        const orionAllStat = orion.getGlobalBonus(5);
        const allStatEquipmentPercent = player.gear.getBonus(EquipmentBonus.AllStats);
        const companionFlat = getCompanionActiveBonus(companions, 8);
        const talentFlat = player.getTalentBonusAtInputs(652, player.finalTalentInputs);
        const archerFlatBubble = alchemy.getBubbleBonusForKey('A4', player);
        // Flat All Stat rounds once after Post Office, meals, and Guild. Source 1.22: AllStat, lines 95873–95876.
        const allStatFlat = Math.floor(player.getPostOfficeBonus('20a') + cooking.getMealBonusForKey('Stat')
            + guild.guildBonuses[1].getBonus());
        // Keep the nested percentage sum and its single tenth-point floor. Dummy Target remains fractional here.
        // Source 1.22: AllStatPCT, lines 95877–95896.
        const allStatPercent = 0.1 * Math.floor(10 * (
            alchemy.getVialBonusForKey('AllStatPCT') + (
                15 * getCompanionActiveBonus(companions, 0) * hole.majiks.IdleonUpgrades.find(upgrade => upgrade.index === 21)!.getBonus()
                + lab.jewels[4].getBonus() + getStampBonusForKey(stamps, 'AllStatPct') + (
                    Card.GetTotalBonusForId(cards, 82) + summoning.summonBonuses.find(bonus => bonus.data.bonusId === 19)!.getBonus() + (
                        (family.getClassBonus(ClassIndex.Bubonic_Conjuror)?.getBonus(player) ?? 0) + (sailing.artifacts[28].getBonus() + (goldenFood.getAllStatPercent(player) + (
                            Number(achievements[309].completed) + (Talent.getDummyTargetAllStatBonus(player, islandExpeditions.dummyTargetBestDPS) + (
                                Number(achievements[362].completed) + sneaking.getMasteryAllStatBonus() + (farming.landrankDatabase.getUpgradeBonusForPlayer(19, player) + (
                                    votes.getCurrentBonus(2) + equipmentSets.getSetBonus('MARBIGLASS_SET')
                                ))
                            ))
                        )))
                    )
                )
            )
        ));

        // Total attribute bubbles, the shared talent, and Companion 8 stay outside each percentage multiplier.
        // Preserve each distinct addition tree and final floor. Source: TotalStats.1.22.js:354–486.
        const buildPostMultiFlat = (prefix: string, totalBubbleKey: string, totalBubbleLabel: string): BreakdownContributor =>
            compositeContributor(
                `${prefix}.postMultiFlat`,
                'Unscaled Flat Bonuses',
                'addFlat',
                [
                    flatContributor(`${prefix}.totalBubble`, `Alchemy Bubble — ${totalBubbleLabel}`, alchemy.getBubbleBonusForKey(totalBubbleKey, player), { sourceDomain: 'alchemy' }),
                    compositeContributor(
                        `${prefix}.talentAndCompanion`,
                        'Talent & Companion',
                        'addFlat',
                        [
                            flatContributor(`${prefix}.talent652`, 'Star Talent — All Stat', talentFlat, { sourceDomain: 'talents' }),
                            flatContributor(`${prefix}.companion8`, 'Companion — All Stat', companionFlat, { sourceDomain: 'companions' }),
                        ],
                        sumLeft,
                        { transparent: true },
                    ),
                ],
                sumLeft,
                { transparent: true },
            );

        const buildPrimaryStatBreakdown = (
            key: string,
            name: string,
            flatContributors: readonly BreakdownContributor[],
            pctContributors: readonly BreakdownContributor[],
            totalBubbleKey: string,
            totalBubbleLabel: string,
        ): StatBreakdown => createStatBreakdown({
            id: `player.${player.playerID}.${key}`,
            name,
            format: 'number',
            pools: [
                {
                    id: `${key}.scaled`,
                    label: `Scaled ${name}`,
                    kind: 'base',
                    subPools: [
                        {
                            id: `${key}.flat`,
                            label: `Flat ${name}`,
                            displayGroup: { id: 'base' },
                            kind: 'base',
                            contributors: flatContributors,
                        },
                        {
                            id: `${key}.percent`,
                            label: `% ${name}`,
                            displayGroup: { id: 'additive' },
                            kind: 'addPercent',
                            percentMode: 'factor',
                            contributors: pctContributors,
                        },
                    ],
                    contributors: [],
                },
                {
                    id: `${key}.postMultiFlat`,
                    label: `Unscaled ${name}`,
                    displayGroup: { id: 'flat' },
                    kind: 'addFlat',
                    contributors: [buildPostMultiFlat(key, totalBubbleKey, totalBubbleLabel)],
                },
                {
                    id: `${key}.floor`,
                    label: 'Floor',
                    kind: 'floor',
                    contributors: [],
                },
            ],
        });

        this.preparedStrengthBreakdown = buildPrimaryStatBreakdown(
            'strength',
            'STR',
            [
                flatContributor('strength.gear', 'Equipment — STR', player.gear.getProperty('STR'), { sourceDomain: 'equipment' }),
                compositeContributor('strength.earlyFlat', 'Talents, Stamps & Gear Flat', 'addFlat', [
                    flatContributor('strength.talent10', 'Talent — Fist of Rage', player.getTalentBonusAtInputs(10, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('strength.talent51', 'Talent — Account STR', Talent.getAccountTalentBonus(players, 51, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    compositeContributor('strength.stampAndGearFlat', 'Stamp & Equipment Flat', 'addFlat', [
                        flatContributor('strength.stamps', 'Stamps — Base STR', getStampBonusForKey(stamps, 'BaseSTR'), { sourceDomain: 'stamps' }),
                        flatContributor('strength.gearFlat', 'Equipment — Flat STR', player.gear.getBonus(EquipmentBonus.StrengthFlat), { sourceDomain: 'equipment' }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
                compositeContributor('strength.classFlat', 'Class Talents, Buff & Shimmer', 'addFlat', [
                    flatContributor('strength.talent98', 'Talent — Strength in Numbers', player.getTalentBonusAtInputs(98, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('strength.talent203', 'Talent — Class STR', player.getTalentBonusAtInputs(203, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    compositeContributor('strength.buffAndShimmer', 'Buff, Talent & Shimmer', 'addFlat', [
                        flatContributor('strength.buff94', 'Active Buff — STR', player.activeBuffs.find(talent => talent.skillIndex === 94)?.getBonus() ?? 0, { sourceDomain: 'talents' }),
                        compositeContributor('strength.t142AndShimmer', 'Talent & Shimmer', 'addFlat', [
                            flatContributor('strength.talent142', 'Talent — Secondary STR', secondTalentBonus(player, 142), { sourceDomain: 'talents' }),
                            flatContributor('strength.shimmer', 'Shimmer Island — STR', islandExpeditions.getShimmerBonus(0), { sourceDomain: 'shimmer' }),
                        ], sumLeft, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
                compositeContributor('strength.accountFlat', 'Account Flat STR', 'addFlat', [
                    flatContributor('strength.family', 'Family — Warrior', family.getClassBonus(ClassIndex.Warrior)?.getBonus(player) ?? 0, { sourceDomain: 'family' }),
                    compositeContributor('strength.signPoTail', 'Signs, Post Office & Account', 'addFlat', [
                        flatContributor('strength.starSigns', 'Star Signs — Flat STR', signBonus(player, 'STR', false), { sourceDomain: 'starSigns' }),
                        flatContributor('strength.postOffice', 'Post Office — STR', player.getPostOfficeBonus('23b'), { sourceDomain: 'postOffice' }),
                        compositeContributor('strength.rightTail', 'Account Sources', 'addFlat', [
                            flatContributor('strength.will', 'Star Talent — Will of the Eldest', will, { sourceDomain: 'talents' }),
                            flatContributor('strength.cards', 'Cards — Base STR', Card.GetTotalBonusForId(cards, 9), { sourceDomain: 'cards' }),
                            flatContributor('strength.baseAllStat', 'Stamps — Base All Stat', baseAllStat, { sourceDomain: 'stamps' }),
                            flatContributor('strength.allStatFlat', 'All Stat Flat (Post Office, Meal, Guild)', allStatFlat, { sourceDomain: 'account' }),
                            flatContributor('strength.sigil', `Alchemy Sigil — ${sigils.sigils[0].data.name}`, sigils.sigils[0].getBonus(), { sourceDomain: 'sigils' }),
                            flatContributor('strength.bubbleW4', 'Alchemy Bubble — Warrior Flat STR', alchemy.getBubbleBonusForKey('W4', player), { sourceDomain: 'alchemy' }),
                            flatContributor('strength.shiny', 'Breeding Shiny Pet — STR', breeding.shinyBonuses.find(bonus => bonus.data.index === 6)!.getBonus(), { sourceDomain: 'breeding' }),
                            flatContributor('strength.arcade', 'Arcade — Base STR', arcade.bonuses[19].getBonus(), { sourceDomain: 'arcade' }),
                            flatContributor('strength.orion', 'Orion Owl — All Stat', orionAllStat, { sourceDomain: 'orion' }),
                        ], sumRight, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
            ],
            [
                percentContributor('strength.talent143', 'Talent — STR %', player.getTalentBonusAtInputs(143, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('strength.gearPct', 'Equipment — STR %', player.gear.getBonus(EquipmentBonus.Strength), { sourceDomain: 'equipment' }),
                compositeContributor('strength.pctGroup', 'All Stat & STR %', 'addPercent', [
                    percentContributor('strength.gearAllStat', 'Equipment — All Stat %', allStatEquipmentPercent, { sourceDomain: 'equipment' }),
                    compositeContributor('strength.allStatAndPristine', 'All Stat & Pristine Charm', 'addPercent', [
                        percentContributor('strength.allStatPct', 'Account — All Stat %', allStatPercent, { sourceDomain: 'account' }),
                        percentContributor('strength.pristine', 'Sneaking Pristine Charm — STR %', pristineBonus(sneaking, 4), { sourceDomain: 'sneaking' }),
                    ], sumLeft, { transparent: true }),
                    compositeContributor('strength.signAndBubblePct', 'Star Signs & Alchemy %', 'addPercent', [
                        percentContributor('strength.starSignsPct', 'Star Signs — STR %', signBonus(player, 'STR', true), { sourceDomain: 'starSigns' }),
                        percentContributor('strength.bubbleW8', 'Alchemy Bubble — Warrior STR %', alchemy.getBubbleBonusForKey('W8', player), { sourceDomain: 'alchemy' }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
            ],
            'TotalSTR',
            'Total STR',
        );
        this.strength = this.preparedStrengthBreakdown.value;

        this.preparedAgilityBreakdown = buildPrimaryStatBreakdown(
            'agility',
            'AGI',
            [
                flatContributor('agility.gear', 'Equipment — AGI', player.gear.getProperty('AGI'), { sourceDomain: 'equipment' }),
                compositeContributor('agility.earlyFlat', 'Talents, Stamps & Gear Flat', 'addFlat', [
                    flatContributor('agility.talent11', 'Talent — Quickness Boots', player.getTalentBonusAtInputs(11, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('agility.talent52', 'Talent — Account AGI', Talent.getAccountTalentBonus(players, 52, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    compositeContributor('agility.stampAndGearFlat', 'Stamp & Equipment Flat', 'addFlat', [
                        flatContributor('agility.stamps', 'Stamps — Base AGI', getStampBonusForKey(stamps, 'BaseAGI'), { sourceDomain: 'stamps' }),
                        flatContributor('agility.gearFlat', 'Equipment — Flat AGI', player.gear.getBonus(EquipmentBonus.AgilityFlat), { sourceDomain: 'equipment' }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
                compositeContributor('agility.classFlat', 'Class Talents & Shimmer', 'addFlat', [
                    flatContributor('agility.talent278', 'Talent — Class AGI', player.getTalentBonusAtInputs(278, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('agility.talent428', 'Talent — Elite Class AGI', player.getTalentBonusAtInputs(428, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('agility.shimmer', 'Shimmer Island — AGI', islandExpeditions.getShimmerBonus(1), { sourceDomain: 'shimmer' }),
                ], sumLeft, { transparent: true }),
                compositeContributor('agility.accountFlat', 'Account Flat AGI', 'addFlat', [
                    flatContributor('agility.family', 'Family — Archer', family.getClassBonus(ClassIndex.Archer)?.getBonus(player) ?? 0, { sourceDomain: 'family' }),
                    compositeContributor('agility.signPoTail', 'Signs, Post Office & Account', 'addFlat', [
                        flatContributor('agility.starSigns', 'Star Signs — Flat AGI', signBonus(player, 'AGI', false), { sourceDomain: 'starSigns' }),
                        flatContributor('agility.postOffice', 'Post Office — AGI', player.getPostOfficeBonus('21b'), { sourceDomain: 'postOffice' }),
                        compositeContributor('agility.rightTail', 'Account Sources', 'addFlat', [
                            flatContributor('agility.will', 'Star Talent — Will of the Eldest', will, { sourceDomain: 'talents' }),
                            flatContributor('agility.cards', 'Cards — Base AGI', Card.GetTotalBonusForId(cards, 7), { sourceDomain: 'cards' }),
                            flatContributor('agility.baseAllStat', 'Stamps — Base All Stat', baseAllStat, { sourceDomain: 'stamps' }),
                            flatContributor('agility.allStatFlat', 'All Stat Flat (Post Office, Meal, Guild)', allStatFlat, { sourceDomain: 'account' }),
                            flatContributor('agility.sigil', `Alchemy Sigil — ${sigils.sigils[1].data.name}`, sigils.sigils[1].getBonus(), { sourceDomain: 'sigils' }),
                            flatContributor('agility.talent367', 'Talent — Secondary AGI', secondTalentBonus(player, 367), { sourceDomain: 'talents' }),
                            flatContributor('agility.bubbleA4', 'Alchemy Bubble — Archer Flat AGI', archerFlatBubble, { sourceDomain: 'alchemy' }),
                            flatContributor('agility.shiny', 'Breeding Shiny Pet — AGI', breeding.shinyBonuses.find(bonus => bonus.data.index === 7)!.getBonus(), { sourceDomain: 'breeding' }),
                            flatContributor('agility.arcade', 'Arcade — Base AGI', arcade.bonuses[20].getBonus(), { sourceDomain: 'arcade' }),
                            flatContributor('agility.orion', 'Orion Owl — All Stat', orionAllStat, { sourceDomain: 'orion' }),
                        ], sumRight, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
            ],
            [
                percentContributor('agility.talent368', 'Talent — AGI %', player.getTalentBonusAtInputs(368, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('agility.gearPct', 'Equipment — AGI %', player.gear.getBonus(EquipmentBonus.Agility), { sourceDomain: 'equipment' }),
                compositeContributor('agility.pctGroup', 'All Stat & AGI %', 'addPercent', [
                    percentContributor('agility.gearAllStat', 'Equipment — All Stat %', allStatEquipmentPercent, { sourceDomain: 'equipment' }),
                    compositeContributor('agility.allStatAndPristine', 'All Stat & Pristine Charm', 'addPercent', [
                        percentContributor('agility.allStatPct', 'Account — All Stat %', allStatPercent, { sourceDomain: 'account' }),
                        percentContributor('agility.pristine', 'Sneaking Pristine Charm — AGI %', pristineBonus(sneaking, 1), { sourceDomain: 'sneaking' }),
                    ], sumLeft, { transparent: true }),
                    compositeContributor('agility.signAndBubblePct', 'Star Signs & Alchemy %', 'addPercent', [
                        percentContributor('agility.starSignsPct', 'Star Signs — AGI %', signBonus(player, 'AGI', true), { sourceDomain: 'starSigns' }),
                        percentContributor('agility.bubbleA9', 'Alchemy Bubble — Archer AGI %', alchemy.getBubbleBonusForKey('A9', player), { sourceDomain: 'alchemy' }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
            ],
            'TotalAGI',
            'Total AGI',
        );
        this.agility = this.preparedAgilityBreakdown.value;

        this.preparedWisdomBreakdown = buildPrimaryStatBreakdown(
            'wisdom',
            'WIS',
            [
                flatContributor('wisdom.gear', 'Equipment — WIS', player.gear.getProperty('WIS'), { sourceDomain: 'equipment' }),
                compositeContributor('wisdom.earlyFlat', 'Talents, Stamps & Gear Flat', 'addFlat', [
                    flatContributor('wisdom.talent12', 'Talent — Book of the Wise', player.getTalentBonusAtInputs(12, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('wisdom.talent53', 'Talent — Account WIS', Talent.getAccountTalentBonus(players, 53, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    compositeContributor('wisdom.stampAndGearFlat', 'Stamp & Equipment Flat', 'addFlat', [
                        flatContributor('wisdom.stamps', 'Stamps — Base WIS', getStampBonusForKey(stamps, 'BaseWIS'), { sourceDomain: 'stamps' }),
                        flatContributor('wisdom.gearFlat', 'Equipment — Flat WIS', player.gear.getBonus(EquipmentBonus.WisdomFlat), { sourceDomain: 'equipment' }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
                compositeContributor('wisdom.classAndShimmer', 'Class Talent & Shimmer', 'addFlat', [
                    flatContributor('wisdom.talent459', 'Talent — Class WIS', player.getTalentBonusAtInputs(459, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('wisdom.shimmer', 'Shimmer Island — WIS', islandExpeditions.getShimmerBonus(2), { sourceDomain: 'shimmer' }),
                ], sumLeft, { transparent: true }),
                flatContributor('wisdom.family', 'Family — Mage', family.getClassBonus(ClassIndex.Mage)?.getBonus(player) ?? 0, { sourceDomain: 'family' }),
                compositeContributor('wisdom.signPoTail', 'Signs, Post Office & Account', 'addFlat', [
                    flatContributor('wisdom.starSigns', 'Star Signs — Flat WIS', signBonus(player, 'WIS', false), { sourceDomain: 'starSigns' }),
                    flatContributor('wisdom.postOffice', 'Post Office — WIS', player.getPostOfficeBonus('22b'), { sourceDomain: 'postOffice' }),
                    compositeContributor('wisdom.t593WillTail', 'Talents & Account', 'addFlat', [
                        flatContributor('wisdom.talent593', 'Talent — Elite Class WIS', player.getTalentBonusAtInputs(593, player.finalTalentInputs), { sourceDomain: 'talents' }),
                        flatContributor('wisdom.will', 'Star Talent — Will of the Eldest', will, { sourceDomain: 'talents' }),
                        compositeContributor('wisdom.rightTail', 'Account Sources', 'addFlat', [
                            flatContributor('wisdom.cards', 'Cards — Base WIS', Card.GetTotalBonusForId(cards, 5), { sourceDomain: 'cards' }),
                            flatContributor('wisdom.baseAllStat', 'Stamps — Base All Stat', baseAllStat, { sourceDomain: 'stamps' }),
                            flatContributor('wisdom.allStatFlat', 'All Stat Flat (Post Office, Meal, Guild)', allStatFlat, { sourceDomain: 'account' }),
                            flatContributor('wisdom.sigil', `Alchemy Sigil — ${sigils.sigils[2].data.name}`, sigils.sigils[2].getBonus(), { sourceDomain: 'sigils' }),
                            flatContributor('wisdom.talent532', 'Talent — Secondary WIS', secondTalentBonus(player, 532), { sourceDomain: 'talents' }),
                            flatContributor('wisdom.bubbleM4', 'Alchemy Bubble — Mage Flat WIS', alchemy.getBubbleBonusForKey('M4', player), { sourceDomain: 'alchemy' }),
                            flatContributor('wisdom.shiny', 'Breeding Shiny Pet — WIS', breeding.shinyBonuses.find(bonus => bonus.data.index === 8)!.getBonus(), { sourceDomain: 'breeding' }),
                            flatContributor('wisdom.arcade', 'Arcade — Base WIS', arcade.bonuses[21].getBonus(), { sourceDomain: 'arcade' }),
                            flatContributor('wisdom.orion', 'Orion Owl — All Stat', orionAllStat, { sourceDomain: 'orion' }),
                        ], sumRight, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
            ],
            [
                percentContributor('wisdom.talent533', 'Talent — WIS %', player.getTalentBonusAtInputs(533, player.finalTalentInputs), { sourceDomain: 'talents' }),
                percentContributor('wisdom.gearPct', 'Equipment — WIS %', player.gear.getBonus(EquipmentBonus.Wisdom), { sourceDomain: 'equipment' }),
                compositeContributor('wisdom.pctGroup', 'All Stat & WIS %', 'addPercent', [
                    percentContributor('wisdom.gearAllStat', 'Equipment — All Stat %', allStatEquipmentPercent, { sourceDomain: 'equipment' }),
                    compositeContributor('wisdom.allStatAndPristine', 'All Stat & Pristine Charm', 'addPercent', [
                        percentContributor('wisdom.allStatPct', 'Account — All Stat %', allStatPercent, { sourceDomain: 'account' }),
                        percentContributor('wisdom.pristine', 'Sneaking Pristine Charm — WIS %', pristineBonus(sneaking, 10), { sourceDomain: 'sneaking' }),
                    ], sumLeft, { transparent: true }),
                    compositeContributor('wisdom.signAndBubblePct', 'Star Signs & Alchemy %', 'addPercent', [
                        percentContributor('wisdom.starSignsPct', 'Star Signs — WIS %', signBonus(player, 'WIS', true), { sourceDomain: 'starSigns' }),
                        percentContributor('wisdom.bubbleM9', 'Alchemy Bubble — Mage WIS %', alchemy.getBubbleBonusForKey('M9', player), { sourceDomain: 'alchemy' }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
            ],
            'TotalWIS',
            'Total WIS',
        );
        this.wisdom = this.preparedWisdomBreakdown.value;

        // Quest Chungus cannot exceed its talent bonus. Luck also uses the Archer flat bubble, not a Luck Tome bubble.
        const questChungusCap = player.getTalentBonusAtInputs(618, player.finalTalentInputs);
        const questChungus = Math.min(quests.getTotalQuestsComplete(), questChungusCap);
        this.preparedLuckBreakdown = buildPrimaryStatBreakdown(
            'luck',
            'LUK',
            [
                flatContributor('luck.gear', 'Equipment — LUK', player.gear.getProperty('LUK'), { sourceDomain: 'equipment' }),
                compositeContributor('luck.earlyFlat', 'Talents, Stamps, Post Office & Gear Flat', 'addFlat', [
                    flatContributor('luck.talent13', 'Talent — Lucky Clover', player.getTalentBonusAtInputs(13, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    flatContributor('luck.talent54', 'Talent — Account LUK', Talent.getAccountTalentBonus(players, 54, player.finalTalentInputs), { sourceDomain: 'talents' }),
                    compositeContributor('luck.stampPoGearShimmer', 'Stamp, Post Office, Gear & Shimmer', 'addFlat', [
                        flatContributor('luck.stamps', 'Stamps — Base LUK', getStampBonusForKey(stamps, 'BaseLUK'), { sourceDomain: 'stamps' }),
                        flatContributor('luck.postOffice15c', 'Post Office — LUK (Box 15)', player.getPostOfficeBonus('15c'), { sourceDomain: 'postOffice' }),
                        compositeContributor('luck.gearAndShimmer', 'Gear Flat & Shimmer', 'addFlat', [
                            flatContributor('luck.gearFlat', 'Equipment — Flat LUK', player.gear.getBonus(EquipmentBonus.LuckFlat), { sourceDomain: 'equipment' }),
                            flatContributor('luck.shimmer', 'Shimmer Island — LUK', islandExpeditions.getShimmerBonus(3), { sourceDomain: 'shimmer' }),
                        ], sumLeft, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
                compositeContributor('luck.accountFlat', 'Post Office, Family, Signs & Account', 'addFlat', [
                    flatContributor('luck.postOfficeLuk', 'Post Office — LUK', player.getPostOfficeBonus('LUK'), { sourceDomain: 'postOffice' }),
                    compositeContributor('luck.familySignTail', 'Family, Signs & Account', 'addFlat', [
                        flatContributor('luck.family', 'Family — Journeyman', family.getClassBonus(ClassIndex.Journeyman)?.getBonus(player) ?? 0, { sourceDomain: 'family' }),
                        flatContributor('luck.starSigns', 'Star Signs — Flat LUK', signBonus(player, 'LUK', false), { sourceDomain: 'starSigns' }),
                        compositeContributor('luck.rightTail', 'Account Sources', 'addFlat', [
                            flatContributor('luck.questChungus', 'Star Talent — Quest Chungus', questChungus, { sourceDomain: 'talents', cap: questChungusCap }),
                            flatContributor('luck.will', 'Star Talent — Will of the Eldest', will, { sourceDomain: 'talents' }),
                            flatContributor('luck.cards', 'Cards — Base LUK', Card.GetTotalBonusForId(cards, 2), { sourceDomain: 'cards' }),
                            flatContributor('luck.talent23', 'Talent — LUK Bonus', player.getTalentBonusAtInputs(23, player.finalTalentInputs), { sourceDomain: 'talents' }),
                            flatContributor('luck.baseAllStat', 'Stamps — Base All Stat', baseAllStat, { sourceDomain: 'stamps' }),
                            flatContributor('luck.allStatFlat', 'All Stat Flat (Post Office, Meal, Guild)', allStatFlat, { sourceDomain: 'account' }),
                            flatContributor('luck.sigil', `Alchemy Sigil — ${sigils.sigils[3].data.name}`, sigils.sigils[3].getBonus(), { sourceDomain: 'sigils' }),
                            flatContributor('luck.bubbleA4', 'Alchemy Bubble — Archer Flat Stat', archerFlatBubble, { sourceDomain: 'alchemy' }),
                            flatContributor('luck.shiny', 'Breeding Shiny Pet — LUK', breeding.shinyBonuses.find(bonus => bonus.data.index === 9)!.getBonus(), { sourceDomain: 'breeding' }),
                            flatContributor('luck.arcade', 'Arcade — Base LUK', arcade.bonuses[22].getBonus(), { sourceDomain: 'arcade' }),
                            flatContributor('luck.orion', 'Orion Owl — All Stat', orionAllStat, { sourceDomain: 'orion' }),
                        ], sumRight, { transparent: true }),
                    ], sumLeft, { transparent: true }),
                ], sumLeft, { transparent: true }),
            ],
            [
                percentContributor('luck.gearPct', 'Equipment — LUK %', player.gear.getBonus(EquipmentBonus.Luck), { sourceDomain: 'equipment' }),
                compositeContributor('luck.pctGroup', 'All Stat & LUK %', 'addPercent', [
                    percentContributor('luck.gearAllStat', 'Equipment — All Stat %', allStatEquipmentPercent, { sourceDomain: 'equipment' }),
                    compositeContributor('luck.allStatAndPristine', 'All Stat & Pristine Charm', 'addPercent', [
                        percentContributor('luck.allStatPct', 'Account — All Stat %', allStatPercent, { sourceDomain: 'account' }),
                        percentContributor('luck.pristine', 'Sneaking Pristine Charm — LUK %', pristineBonus(sneaking, 5), { sourceDomain: 'sneaking' }),
                    ], sumLeft, { transparent: true }),
                    percentContributor('luck.starSignsPct', 'Star Signs — LUK %', signBonus(player, 'LUK', true), { sourceDomain: 'starSigns' }),
                ], sumLeft, { transparent: true }),
            ],
            'TotalLUK',
            'Total LUK',
        );
        this.luck = this.preparedLuckBreakdown.value;
    }
}

export const updatePlayerStats = (accountData: Map<string, any>): void => {
    const players = accountData.get('players') as Player[];
    const sources: AttributeSources = {
        alchemy: accountData.get('alchemy') as Alchemy,
        stamps: accountData.get('stamps') as Stamp[][],
        family: accountData.get('family') as Family,
        sigils: accountData.get('sigils') as Sigils,
        breeding: accountData.get('breeding') as Breeding,
        arcade: accountData.get('arcade') as Arcade,
        islandExpeditions: accountData.get('islandExpeditions') as IslandExpeditions,
        orion: accountData.get('orion') as Orion,
        companions: accountData.get('companions') as Companion[],
        sneaking: accountData.get('sneaking') as Sneaking,
        cooking: accountData.get('cooking') as Cooking,
        guild: accountData.get('guild') as Guild,
        hole: accountData.get('hole') as Hole,
        lab: accountData.get('lab') as Lab,
        summoning: accountData.get('summoning') as Summoning,
        sailing: accountData.get('sailing') as Sailing,
        goldenFood: accountData.get('goldenFood') as GoldenFood,
        achievements: accountData.get('achievements') as Achievement[],
        farming: accountData.get('farming') as Farming,
        votes: accountData.get('votes') as Votes,
        equipmentSets: accountData.get('equipmentSets') as EquipmentSets,
        quests: accountData.get('quests') as Quests,
    };
    for (const player of players) {
        player.stats.update(player, players, sources);
    }
};

export const updatePlayerPowers = (accountData: Map<string, any>): void => {
    const players = accountData.get('players') as Player[];
    const sources: PowerSources = {
        alchemy: accountData.get('alchemy') as Alchemy,
        family: accountData.get('family') as Family,
        sigils: accountData.get('sigils') as Sigils,
        arcade: accountData.get('arcade') as Arcade,
        guild: accountData.get('guild') as Guild,
        dungeons: accountData.get('dungeons') as Dungeons,
        breeding: accountData.get('breeding') as Breeding,
        statues: accountData.get('statues') as PlayerStatues[],
        boostFoodStamp: getStampBonusForKey(accountData.get('stamps') as Stamp[][], 'BFood'),
    };
    for (const player of players) {
        player.stats.updatePowers(player, sources);
    }
};

export const updatePlayerSecondaryStats = (accountData: Map<string, any>): void => {
    const players = accountData.get('players') as Player[];
    const sources: SecondaryStatSources = {
        account: accountData.get('account') as Account,
        alchemy: accountData.get('alchemy') as Alchemy,
        stamps: accountData.get('stamps') as Stamp[][],
        sigils: accountData.get('sigils') as Sigils,
        saltLick: accountData.get('saltLick') as SaltLick,
        arcade: accountData.get('arcade') as Arcade,
        statues: accountData.get('statues') as PlayerStatues[],
        upgradeVault: accountData.get('upgradeVault') as UpgradeVault,
        companions: accountData.get('companions') as Companion[],
        cooking: accountData.get('cooking') as Cooking,
        shrines: accountData.get('shrines') as Shrine[],
        bribes: accountData.get('bribes') as Bribe[],
        prayers: accountData.get('prayers') as Prayer[],
        goldenFood: accountData.get('goldenFood') as GoldenFood,
        dungeons: accountData.get('dungeons') as Dungeons,
        equipmentSets: accountData.get('equipmentSets') as EquipmentSets,
        divinity: accountData.get('divinity') as DivinityLinksOutput,
        votes: accountData.get('votes') as Votes,
        poppy: accountData.get('poppy') as Poppy,
    };
    for (const player of players) {
        player.stats.updateSecondaryStats(player, sources);
    }
};

export const buildDropRateSources = (accountData: Map<string, any>): DropRateSources => ({
    account: accountData.get('account') as Account,
    alchemy: accountData.get('alchemy') as Alchemy,
    stamps: accountData.get('stamps') as Stamp[][],
    family: accountData.get('family') as Family,
    sigils: accountData.get('sigils') as Sigils,
    breeding: accountData.get('breeding') as Breeding,
    arcade: accountData.get('arcade') as Arcade,
    guild: accountData.get('guild') as Guild,
    hole: accountData.get('hole') as Hole,
    shrines: accountData.get('shrines') as Shrine[],
    prayers: accountData.get('prayers') as Prayer[],
    goldenFood: accountData.get('goldenFood') as GoldenFood,
    equipmentSets: accountData.get('equipmentSets') as EquipmentSets,
    votes: accountData.get('votes') as Votes,
    orion: accountData.get('orion') as Orion,
    companions: accountData.get('companions') as Companion[],
    sneaking: accountData.get('sneaking') as Sneaking,
    summoning: accountData.get('summoning') as Summoning,
    achievements: accountData.get('achievements') as Achievement[],
    farming: accountData.get('farming') as Farming,
    grimoire: accountData.get('grimoire') as Grimoire,
    upgradeVault: accountData.get('upgradeVault') as UpgradeVault,
    emperor: accountData.get('emperor') as Emperor,
    friends: accountData.get('friends') as Friends,
    legendTalents: accountData.get('legendTalents') as LegendTalents,
    spelunking: accountData.get('spelunking') as Spelunking,
    royalArmory: accountData.get('royalArmory') as RoyalArmoryEarlyOutput,
    tome: accountData.get('tome') as Tome,
    research: accountData.get('research') as ResearchCoreOutput,
    minehead: accountData.get('minehead') as MineheadCombatOutput,
    equinox: accountData.get('equinox') as Equinox,
    sushi: accountData.get('sushi') as SushiStation,
    jellyOperator: accountData.get('jellyOperator') as JellyOperatorCoreOutput,
    menagerie: accountData.get('menagerie') as MenageriePreparedOutput,
    deathnote: accountData.get('deathnote') as Deathnote,
});

export const updatePlayerDropRates = (accountData: Map<string, any>): void => {
    const players = accountData.get('players') as Player[];
    const sources = buildDropRateSources(accountData);
    for (const player of players) {
        player.stats.updateDropRate(player, players, sources);
    }
};

export const playersEquipmentPropertiesStep = defineStep({
    id: "players.equipmentProperties",
    owner: "players",
    requires: [
        "players.speedrunTalentPoints",
        "obols.properties",
        "gallery.core",
        "hatRack.core",
        "capeVine.core",
        "stamps.settled",
    ],
    run: (players, deps) => {
        WillOfTheEldestTalent.prepareAttributeBonuses(players);
        BeginnerBestClassTalent.preparePowerBonuses(players);
        updatePlayerEquipmentProperties(
            players,
            deps.get("gallery.core"),
            deps.get("hatRack.core"),
            deps.get("capeVine.core"),
            deps.get("obols.properties"),
            deps.get("stamps.settled"),
        );
        return players;
    },
});

export const playersFinalStep = defineStep({
    id: "players.final",
    owner: "players",
    requires: [
        "players.equipmentProperties",
        "goldenFood.core",
        "alchemy.tomeBubbles",
        "stamps.settled",
        "family.core",
        "sigils.core",
        "breeding.shinies",
        "arcade.rates",
        "islandExpeditions.core",
        "orion.core",
        "companions.parsed",
        "sneaking.core",
        "sneaking.gemstones",
        "cooking.core",
        "guild.parsed",
        "hole.core",
        "lab.network",
        "summoning.core",
        "sailing.artifactSlabBoost",
        "achievements.parsed",
        "farming.landRanks",
        "votes.core",
        "equipmentSets.core",
        "quests.parsed",
        "statues.core",
        "shrines.core",
        "storage.core",
        "dungeons.parsed",
        "account.parsed",
        "saltLick.parsed",
        "upgradeVault.core",
        "bribes.parsed",
        "prayers.core",
        "divinity.links",
        "poppy.fishPerCatch",
        "grimoire.core",
        "emperor.core",
        "friends.core",
        "legendTalents.core",
        "spelunking.parsed",
        "royalArmory.early",
        "tome.bonuses",
        "research.core",
        "minehead.combat",
        "equinox.core",
        "sushi.core",
        "jellyOperator.core",
        "menagerie.prepared",
        "deathnote.core",
    ],
    run: (players, deps) => {
        const account = deps.get("account.parsed");
        const achievements = deps.get("achievements.parsed");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const arcade = deps.get("arcade.rates");
        const breeding = deps.get("breeding.shinies");
        const bribes = deps.get("bribes.parsed");
        const companions = deps.get("companions.parsed");
        const cooking = deps.get("cooking.core");
        const deathnote = deps.get("deathnote.core");
        const divinity = deps.get("divinity.links");
        const dungeons = deps.get("dungeons.parsed");
        const emperor = deps.get("emperor.core");
        const equipmentSets = deps.get("equipmentSets.core");
        const equinox = deps.get("equinox.core");
        const family = deps.get("family.core");
        const farming = deps.get("farming.landRanks");
        const friends = deps.get("friends.core");
        const goldenFood = deps.get("goldenFood.core");
        const grimoire = deps.get("grimoire.core");
        const guild = deps.get("guild.parsed");
        const hole = deps.get("hole.core");
        const islandExpeditions = deps.get("islandExpeditions.core");
        const jellyOperator = deps.get("jellyOperator.core");
        const lab = deps.get("lab.network");
        const legendTalents = deps.get("legendTalents.core");
        const menagerie = deps.get("menagerie.prepared");
        const minehead = deps.get("minehead.combat");
        const orion = deps.get("orion.core");
        const poppy = deps.get("poppy.fishPerCatch");
        const prayers = deps.get("prayers.core");
        const quests = deps.get("quests.parsed");
        const research = deps.get("research.core");
        const royalArmory = deps.get("royalArmory.early");
        const sailing = deps.get("sailing.artifactSlabBoost");
        const saltLick = deps.get("saltLick.parsed");
        const shrines = deps.get("shrines.core");
        const sigils = deps.get("sigils.core");
        const sneaking = deps.get("sneaking.core");
        const spelunking = deps.get("spelunking.parsed");
        const stamps = deps.get("stamps.settled");
        const statues = deps.get("statues.core");
        const storage = deps.get("storage.core");
        const summoning = deps.get("summoning.core");
        const sushi = deps.get("sushi.core");
        const tome = deps.get("tome.bonuses");
        const upgradeVault = deps.get("upgradeVault.core");
        const votes = deps.get("votes.core");

        const attributeSources: AttributeSources = {
            alchemy, stamps, family, sigils, breeding, arcade, islandExpeditions, orion,
            companions, sneaking, cooking, guild, hole, lab, summoning, sailing, goldenFood,
            achievements, farming, votes, equipmentSets, quests,
        };
        for (const player of players) {
            player.stats.update(player, players, attributeSources);
        }

        updatePlayerHealth(players, {
            alchemy, stamps, family, statues, shrines, quests, storage, goldenFood,
        });

        const powerSources: PowerSources = {
            alchemy, family, sigils, arcade, guild, dungeons, breeding, statues,
            boostFoodStamp: getStampBonusForKey(stamps, 'BFood'),
        };
        for (const player of players) {
            player.stats.updatePowers(player, powerSources);
        }

        const secondarySources: SecondaryStatSources = {
            account, alchemy, stamps, sigils, saltLick, arcade, statues, upgradeVault,
            companions, cooking, shrines, bribes, prayers, goldenFood, dungeons,
            equipmentSets, divinity, votes, poppy,
        };
        for (const player of players) {
            player.stats.updateSecondaryStats(player, secondarySources);
        }

        const dropRateSources: DropRateSources = {
            account, alchemy, stamps, family, sigils, breeding, arcade, guild, hole,
            shrines, prayers, goldenFood, equipmentSets, votes, orion, companions,
            sneaking, summoning, achievements, farming, grimoire, upgradeVault, emperor,
            friends, legendTalents, spelunking, royalArmory, tome, research, minehead,
            equinox, sushi, jellyOperator, menagerie, deathnote,
        };
        for (const player of players) {
            player.stats.updateDropRate(player, players, dropRateSources);
        }

        return players;
    },
});

export const playersSkillStatsDNStep = defineStep({
    id: "players.skillStatsDN",
    owner: "players",
    requires: ["players.final", "alchemy.tomeBubbles", "account.parsed"],
    run: (players, deps) => {
        const alchemy = deps.get("alchemy.tomeBubbles");
        const account = deps.get("account.parsed");

        for (const player of players) {
            player.stats.prepareSkillStatsDN(player, {
                toolW: alchemy.getBubbleBonusForKey('ToolW', player),
                toolM: alchemy.getBubbleBonusForKey('ToolM', player),
                toolA: alchemy.getBubbleBonusForKey('ToolA', player),
                fishingHighscore: account.minigameHighscores[1],
                totalMiningPower: player.stats.getSkillPower(SkillsIndex.Mining),
                totalChoppingPower: player.stats.getSkillPower(SkillsIndex.Chopping),
                totalFishingPower: player.stats.getSkillPower(SkillsIndex.Fishing),
                totalCatchingPower: player.stats.getSkillPower(SkillsIndex.Catching),
            });
        }
        updateRightHandOfActionBonuses(players);
        return players;
    },
});
