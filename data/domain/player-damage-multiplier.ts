import type { CrystalSteakArtifact, FunHippoeteArtifact } from './world-5/sailing/artifacts';
import { Card } from './cards';
import { ClassIndex, Talent } from './talents';
import { EquipmentBonus } from './equipment-effects';
import { TotalizerBonus } from './world-3/worship';
import { initRandoList2Repo } from './data/RandoList2Repo';
import { getStatCards } from './player-stats';
import { getSecondCurveTalentBonus } from './player-talent-calculations';
import { getCompanionActiveBonus, type Companion } from './companions';
import { getStampBonusForKey, type Stamp } from './world-1/stamps';
import type { PlayerStatues } from './world-1/statues';
import { CropScientistBonusText } from './world-6/farming';
import { ConstructionMastery, KillroyPrime, Rift, SkillMastery } from './world-4/rift';
import { lavaLog } from '../utility';
import type { Player } from './player';
import type { Account } from './account';
import type { Achievement } from './achievements';
import type { Alchemy } from './world-2/alchemy/alchemy';
import type { Arcade } from './world-2/arcade';
import type { Breeding } from './world-4/breeding';
import type { AtomCollider } from './world-3/construction/atomCollider';
import type { Deathnote } from './world-3/construction/deathnote';
import type { Divinity } from './world-5/divinity';
import type { EquipmentSets } from './misc/equipmentSets';
import type { Equinox } from './world-3/equinox';
import type { Family } from './family';
import type { Farming } from './world-6/farming';
import type { Friends } from './friends';
import type { Gaming } from './world-5/gaming';
import type { Grimoire } from './grimoire';
import type { Hole } from './world-5/hole/hole';
import type { Lab } from './world-4/lab';
import type { Meritocraty } from './world-7/meritocraty';
import type { Minehead } from './world-7/minehead';
import type { Prayer } from './world-3/prayers';
import type { Quests } from './quests';
import type { ResearchGrid } from './world-7/research';
import type { SaltLick } from './world-3/construction/saltLick';
import type { RoyalArmory } from './world-6/royalArmory/royalArmory';
import type { Sailing } from './world-5/sailing/sailing';
import type { Shrine } from './world-3/construction/shrines';
import type { Sneaking } from './world-6/sneaking';
import type { Storage } from './storage';
import type { Summoning } from './world-6/summoning';
import type { SushiStation } from './world-7/sushi';
import type { UpgradeVault } from './upgradeVault';
import type { Compass } from './compass';
import type { Worship } from './world-3/worship';
import type { Cooking } from './world-4/cooking';
import type { Tome } from './world-4/tome';
import type { Votes } from './world-2/votes';
import type { JellyOperator } from './world-7/jellyOperator';
import type { CoralKid } from './world-7/coralKid';
import type { Sigils } from './world-2/alchemy/sigils';
import {
    baseContributor,
    evaluateStatBreakdown,
    multiplierContributor,
    percentContributor,
    type BreakdownContributor,
    type ContributionPool,
    type SoftcapStage,
} from './base/statBreakdown';

const randoList2 = initRandoList2Repo();
const getAchievementBonus = (achievements: Achievement[], index: number): number =>
    Number(achievements[index].completed);
const MULTIPLIER_DAMAGE_SOFTCAP_STAGES: readonly SoftcapStage[] = [
    { mode: 'offset', threshold: 100, exponent: 0.86 },
    { mode: 'ratio', threshold: 20_000_000, exponent: 0.8 },
    { mode: 'ratio', threshold: 500_000_000, exponent: 0.6 },
    { mode: 'ratio', threshold: 2_000_000_000, exponent: 0.45 },
    { mode: 'ratio', threshold: 15_000_000_000, exponent: 0.36 },
    { mode: 'ratio', threshold: 60_000_000_000, exponent: 0.28 },
];

export const getEclecticSigilDamageMultiplier = (sigils: Sigils, researchGrid: ResearchGrid): number => {
    // Boost level 4 is Eclectic. Count higher tiers even without the Research or Spelunking unlock.
    const eclecticCount = sigils.sigils.reduce((count, sigil) => count + Number(sigil.boostLevel >= 4), 0);
    return 1 + Math.min(100, eclecticCount * researchGrid.getBonusForId(127)) / 100;
};

/**
 * Uncapped Crit Damage multiplier matching `_customBlock_CritDamage()`.
 * In patch 1.26, Crit Damage above 5x converts directly into maximum damage.
 */
export const getPlayerCritDamage = (data: Map<string, any>, player: Player, mapId: number = player.currentMapId): number => {
    if (mapId === 43) {
        return 1.65;
    }
    const alchemy = data.get('alchemy') as Alchemy;
    const prayers = data.get('prayers') as Prayer[];
    const stamps = data.get('stamps') as Stamp[][];
    const statues = data.get('statues') as PlayerStatues[];
    const talentInputs = player.finalTalentInputs;

    const strength = player.stats.strength;
    const critDmgStr = strength < 1000
        ? (Math.pow(strength + 1, 0.37) - 1) / 40
        : ((strength - 1000) / (strength + 2500)) * 0.5 + 0.255;

    const talent87 = player.getTalentBonusAtInputs(87, talentInputs);
    const statue5 = statues[player.playerID].statues.find(statue => statue.index === 5)!.getBonus(player);
    const talent447 = getSecondCurveTalentBonus(player, 447);
    const stampCritDmg = getStampBonusForKey(stamps, 'CritDmg', player);
    const bubbleCritDmg = alchemy.getBubbleBonusForKey('critDMG', player);
    const card19 = Card.GetTotalBonusForId(getStatCards(player), 19);
    const prayer11Curse = prayers.find(prayer => prayer.index === 11)!.getCurseForPlayer(player);
    const talent76 = player.getTalentBonusAtInputs(76, talentInputs);
    const gearCritDmg = player.gear.getBonus(EquipmentBonus.CritDamage);

    return 1.2 + (
        talent87
        + statue5
        + talent447
        + stampCritDmg
        + (100 * critDmgStr) / 1.8
        + bubbleCritDmg
        + card19
        - prayer11Curse
        + talent76
        + gearCritDmg
    ) / 100;
};


/** Builds maximum damage multiplier stage pools in exact source order. */
export const buildPlayerDamageMultiplierPools = (data: Map<string, any>, player: Player, mapId: number = player.currentMapId): ContributionPool[] => {
    const players = data.get('players') as Player[];
    const account = data.get('account') as Account;
    const alchemy = data.get('alchemy') as Alchemy;
    const arcade = data.get('arcade') as Arcade;
    const breeding = data.get('breeding') as Breeding;
    const companions = data.get('companions') as Companion[];
    const coralKid = data.get('coralKid') as CoralKid;
    const divinity = data.get('divinity') as Divinity;
    const deathnote = data.get('deathnote') as Deathnote;
    const equinox = data.get('equinox') as Equinox;
    const family = data.get('family') as Family;
    const farming = data.get('farming') as Farming;
    const gaming = data.get('gaming') as Gaming;
    const hole = data.get('hole') as Hole;
    const lab = data.get('lab') as Lab;
    const minehead = data.get('minehead') as Minehead;
    const prayers = data.get('prayers') as Prayer[];
    const royalArmory = data.get('royalArmory') as RoyalArmory;
    const rift = data.get('rift') as Rift;
    const saltLick = data.get('saltLick') as SaltLick;
    const sailing = data.get('sailing') as Sailing;
    const sneaking = data.get('sneaking') as Sneaking;
    const storage = data.get('storage') as Storage;
    const summoning = data.get('summoning') as Summoning;
    const sushi = data.get('sushi') as SushiStation;
    const worship = data.get('worship') as Worship;
    const achievements = data.get('achievements') as Achievement[];
    const friends = data.get('friends') as Friends;
    const equipmentSets = data.get('equipmentSets') as EquipmentSets;
    const collider = data.get('collider') as AtomCollider;
    const tome = data.get('tome') as Tome;
    const upgradeVault = data.get('upgradeVault') as UpgradeVault;
    const compass = data.get('compass') as Compass;
    const shrines = data.get('shrines') as Shrine[];
    const grimoire = data.get('grimoire') as Grimoire;
    const quests = data.get('quests') as Quests;
    const meritocraty = data.get('meritocraty') as Meritocraty;
    const votes = data.get('votes') as Votes;
    const cooking = data.get('cooking') as Cooking;
    const researchGrid = data.get('research') as ResearchGrid;
    const jellyOperator = data.get('jellyOperator') as JellyOperator;
    const sigils = data.get('sigils') as Sigils;
    const constructionMastery = rift.bonuses.find(bonus => bonus.name === 'Construct Mastery') as ConstructionMastery;
    const skillMastery = rift.bonuses.find(bonus => bonus.name === 'Skill Mastery') as SkillMastery;
    const killroy = rift.bonuses.find(bonus => bonus.name === 'Killroy Prime') as KillroyPrime;
    const talentInputs = player.finalTalentInputs;

    const wormholeMulti = 1 + Talent.getAccountTalentBonus(players, 508, talentInputs) * lavaLog(account.wormholeEmperorProgress) / 100;
    const wraithMulti = 1 + Talent.getAccountTalentBonus(players, 208, talentInputs) * lavaLog(account.wraithOverlordProgress) / 100;
    const totalDamageCharm = sneaking.pristineCharms.find(charm => charm.data.itemId === 0)!;

    const prayer = (index: number): Prayer => prayers.find(prayer => prayer.index === index)!;
    const prayerDamage = (index: number): number => prayer(index).getBonusForPlayer(player);
    const prayerCurse = (index: number): number => prayer(index).getCurseForPlayer(player);
    const damageJewel = lab.jewels.find(jewel => jewel.index === 10)!;
    const statCards = getStatCards(player);

    const arenaBonuses = 20 * Number(breeding.hasBonus(2)) + 40 * Number(breeding.hasBonus(15));
    const achievementsBonus = 2 * getAchievementBonus(achievements, 58)
        + 3 * getAchievementBonus(achievements, 59)
        + 5 * getAchievementBonus(achievements, 60)
        + 5 * getAchievementBonus(achievements, 62)
        + 2 * getAchievementBonus(achievements, 119)
        + 3 * getAchievementBonus(achievements, 120)
        + 5 * getAchievementBonus(achievements, 121)
        + 4 * getAchievementBonus(achievements, 189)
        + 2 * getAchievementBonus(achievements, 185)
        + 3 * getAchievementBonus(achievements, 186)
        + 5 * getAchievementBonus(achievements, 187)
        + getAchievementBonus(achievements, 240)
        + getAchievementBonus(achievements, 280)
        + 3 * getAchievementBonus(achievements, 297)
        + 2 * getAchievementBonus(achievements, 303)
        + 2 * getAchievementBonus(achievements, 364)
        + 4 * getAchievementBonus(achievements, 354)
        + 3 * getAchievementBonus(achievements, 375);
    const godBlessing = (godIndex: number): number =>
        divinity.gods.find(god => god.index === godIndex)!.getBlessingBonus(player);

    const penaltyMultiplier = Math.max(
        (1 - player.getTalentBonusAtInputs(24, talentInputs) / 100)
            * (1 - (player.activeBuffs.find(buff => buff.skillIndex === 124)?.getBonus() ?? 0) / 100)
            * Math.max(0.01, 1 - (prayerCurse(6) + prayerCurse(13)) / 100),
        0.05,
    );

    const weaponPower = player.gear.equipment[1]?.getProperty('Weapon_Power');
    const weaponPowerValue = weaponPower ? weaponPower.value + weaponPower.stone : 0;
    const wepPowDamage = minehead.getBonusFromIndex(4) * weaponPowerValue;
    const damageBonusPoints = account.weeklyBoss.getDamageBonusPoints();
    const hasElderlyPeanutPenalty = player.classId === ClassIndex.Journeyman
        && quests.playerData[player.playerID].Cactolyte3 === 0
        && storage.playerStorage[player.playerID].some(item => item.internalName === 'Quest47');

    const preSoftcapLateMultipliers: BreakdownContributor[] = [
        multiplierContributor('damage.multi.penalties', 'Damage Reductions & Curses', penaltyMultiplier, { sourceDomain: 'prayers' }),
        multiplierContributor('damage.multi.minehead0', 'Minehead Base Damage Bonus', 1 + minehead.getBonusFromIndex(0) / 100, { sourceDomain: 'minehead' }),
        multiplierContributor('damage.multi.minehead4', 'Minehead Weapon Power Scaling', 1 + wepPowDamage / 100, { sourceDomain: 'minehead' }),
        multiplierContributor('damage.multi.jelly37', 'Jelly Operator Damage', 1 + jellyOperator.getObstructionBonus(37) / 100, { sourceDomain: 'jellyOperator' }),
        multiplierContributor('damage.multi.royalArmory0', 'Royal Armory Damage Statue', 1 + royalArmory.statues.find(statue => statue.index === 0)!.getBonus() / 100, { sourceDomain: 'royalArmory' }),
        multiplierContributor('damage.multi.coralKid11', 'Coral Kid God Rank Damage', Math.pow(1 + coralKid.getBonusFromIndex(11) / 100, Math.max(0, divinity.godRank - 25)), { sourceDomain: 'coralKid' }),
    ];
    if (damageBonusPoints !== undefined) {
        preSoftcapLateMultipliers.push(
            multiplierContributor('damage.multi.weeklyBoss', 'Weekly Boss Damage', 1 + Math.min(150, damageBonusPoints) / 100, { sourceDomain: 'weeklyBoss' }),
        );
    }
    if (hasElderlyPeanutPenalty) {
        preSoftcapLateMultipliers.push(
            multiplierContributor('damage.multi.elderlyPeanut', 'Elderly Peanut Quest Penalty', 0.5, { sourceDomain: 'quests' }),
        );
    }

    const stickerMultiplier = farming.getStickerDamageMultiplier();
    const killroyDamage = Math.max(0, Math.min(2, killroy.getDamageBonus() / 100));
    const companionDamageMultiplier = Math.max(1,
        (1 + getCompanionActiveBonus(companions, 12))
        * (1 + getCompanionActiveBonus(companions, 33))
        * (1 + 2 * getCompanionActiveBonus(companions, 160))
        * (1 + 0.5 * getCompanionActiveBonus(companions, 168))
        * (1 + getCompanionActiveBonus(companions, 170)));
    const crystal6Card = player.cardInfo!.cards.find(card => card.id === 'Crystal6')!;
    const crystalCardLevel = crystal6Card.getLevels();
    const artifact27 = sailing.artifacts.find(artifact => artifact.index === 27)!;
    const artifact29 = sailing.artifacts.find(artifact => artifact.index === 29)!;
    const holeSchematic84 = hole.schematics.find(schematic => schematic.index === 84)!;
    const companion10 = companions.find(companion => companion.id === 10)!;
    const companion156 = companions.find(companion => companion.id === 156)!;
    const god7 = divinity.gods.find(god => god.index === 7)!;
    const god8 = divinity.gods.find(god => god.index === 8)!;

    const pools: ContributionPool[] = [
        {
            id: 'damage.multi.base',
            label: 'Total Damage Multipliers',
            kind: 'base',
            displayGroup: { id: 'multipliers' },
            contributors: [
                baseContributor('damage.multi.baseOne', 'Base Multiplier', 1, { sourceDomain: 'playerStats' }),
            ],
        },
        {
            id: 'damage.multi.early',
            label: 'Early Multipliers',
            kind: 'multiply',
            displayGroup: { id: 'multipliers' },
            contributors: [
                multiplierContributor('damage.multi.wormhole', 'Wormhole Emperor Talent', wormholeMulti, { sourceDomain: 'talents' }),
                multiplierContributor('damage.multi.wraith', 'Wraith Overlord Talent', wraithMulti, { sourceDomain: 'talents' }),
                multiplierContributor('damage.multi.vial7dmg', 'Damage Vial', 1 + alchemy.getVialBonusForKey('7dmg') / 100, { sourceDomain: 'alchemy' }),
                multiplierContributor('damage.multi.eclipseSkulls', 'Death Note Eclipse Skulls', 1 + deathnote.getEclipseSkullsDamageBonus() / 100, { sourceDomain: 'deathnote' }),
                multiplierContributor('damage.multi.palette34', 'Gaming Palette Damage', 1 + gaming.getPaletteBonus(34) / 100, { sourceDomain: 'gaming' }),
                multiplierContributor('damage.multi.equinox4', 'Equinox Damage', 1 + equinox.upgrades.find(upgrade => upgrade.index === 4)!.level / 10, { sourceDomain: 'equinox' }),
                multiplierContributor('damage.multi.pristine0', 'Sneaking Pristine Charm — Damage', totalDamageCharm.unlocked ? totalDamageCharm.getBonus() : 1, { sourceDomain: 'sneaking' }),
                multiplierContributor('damage.multi.summoning79', 'Summoning Damage Upgrade', 1 + summoning.getUpgradeBonusFromIndex(79) / 100, { sourceDomain: 'summoning' }),
                multiplierContributor('damage.multi.cavernDamage', 'Hole Cavern Damage', 1 + account.cavernDamageUpgradeLevel * Number(randoList2[13].data.elements[19]) / 100, { sourceDomain: 'hole' }),
            ],
        },
        {
            id: 'damage.multi.group1',
            label: 'Star Signs, Friends & Talents',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'multipliers' },
            contributors: [
                percentContributor('damage.multi.buff108', 'No Pain No Gain', player.activeBuffs.find(buff => buff.skillIndex === 108)?.getBonus() ?? 0, { sourceDomain: 'talents' }),
                percentContributor('damage.multi.friends0', 'Friend Bonus', friends.getFriendBonus(0), { sourceDomain: 'friends' }),
                percentContributor('damage.multi.starSigns', 'Total Damage Star Signs', player.starSigns.reduce((sum, sign) => sum + sign.getBonus('Total Damage'), 0), { sourceDomain: 'starSigns' }),
                percentContributor('damage.multi.godRank507', 'Divinity God Rank Talent', divinity.godRank * Talent.getAccountTalentBonus(players, 507, talentInputs), { sourceDomain: 'divinity' }),
                percentContributor('damage.multi.levelTalent50', 'High Level Talent', Math.floor(Math.max(0, player.level - 200) / 50) * Talent.getAccountTalentBonus(players, 50, talentInputs), { sourceDomain: 'talents' }),
            ],
        },
        {
            id: 'damage.multi.group2',
            label: 'Shrine, Monuments, Sailing & Totalizer',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'multipliers' },
            contributors: [
                percentContributor('damage.multi.grimoire35', 'Grimoire Damage', grimoire.getUpgradeBonus(35), { sourceDomain: 'grimoire' }),
                percentContributor('damage.multi.lustreSet', 'Lustre Equipment Set', equipmentSets.getSetBonus('LUSTRE_SET'), { sourceDomain: 'equipmentSets' }),
                percentContributor('damage.multi.shrine0', 'Woodular Shrine', shrines[0].getBonus(mapId), { sourceDomain: 'shrines' }),
                percentContributor('damage.multi.braveryMonument', 'Bravery Monument', hole.getMonumentBonus('Bravery', 6), { sourceDomain: 'hole' }),
                percentContributor('damage.multi.po12c', player.postOffice[12].name, player.getPostOfficeBonus('12c'), { sourceDomain: 'postOffice' }),
                percentContributor('damage.multi.po21c', player.postOffice[21].name, player.getPostOfficeBonus('21c'), { sourceDomain: 'postOffice' }),
                percentContributor('damage.multi.po23c', player.postOffice[23].name, player.getPostOfficeBonus('23c'), { sourceDomain: 'postOffice' }),
                percentContributor('damage.multi.bbFamily', 'Blood Berserker Family', family.getClassBonus(ClassIndex.Blood_Berserker)?.getBonus(player) ?? 0, { sourceDomain: 'family' }),
                percentContributor('damage.multi.crystalSteak', 'Crystal Steak Artifact', (sailing.artifacts.find(artifact => artifact.index === 25)! as CrystalSteakArtifact).getBonusForPlayer(player), { sourceDomain: 'sailing' }),
                percentContributor('damage.multi.atom9', 'Atom Collider Damage', collider.atoms[9].getBonus(), { sourceDomain: 'collider' }),
                percentContributor('damage.multi.shiny5', 'Shiny Pet Damage', breeding.shinyBonuses.find(bonus => bonus.data.index === 5)!.getBonus(), { sourceDomain: 'breeding' }),
                percentContributor('damage.multi.totalizer', 'Worship Totalizer', worship.totalizer.getBonus(TotalizerBonus.Damage), { sourceDomain: 'worship' }),
                percentContributor('damage.multi.shimmer', 'Shimmer Island Damage', account.damageShimmerCount * Math.max(1, Math.min(10, 1 + sailing.artifacts.find(artifact => artifact.index === 31)!.getBonus())), { sourceDomain: 'shimmer' }),
                percentContributor('damage.multi.cropScientist', 'Crop Scientist Damage', farming.cropScientist.getBonus(CropScientistBonusText.TotalDamage), { sourceDomain: 'farming' }),
                percentContributor('damage.multi.vault41', 'Upgrade Vault Damage', upgradeVault.getBonusForId(41) * lavaLog(account.damageVaultProgress), { sourceDomain: 'upgradeVault' }),
            ],
        },
        {
            id: 'damage.multi.group3',
            label: 'Alchemy Bubbles, Tome & Mastery',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'multipliers' },
            contributors: [
                percentContributor('damage.multi.skillMastery4', 'Skill Mastery Damage', skillMastery.getTotalBonusByIndex(4), { sourceDomain: 'rift' }),
                percentContributor('damage.multi.pctDmg1', 'Damage Bubble I', alchemy.getBubbleBonusForKey('pctDmg1', player), { sourceDomain: 'alchemy' }),
                percentContributor('damage.multi.pctDmg2', 'Damage Bubble II', alchemy.getBubbleBonusForKey('pctDmg2', player), { sourceDomain: 'alchemy' }),
                percentContributor('damage.multi.pctDmg3', 'Damage Bubble III', alchemy.getBubbleBonusForKey('pctDmg3', player), { sourceDomain: 'alchemy' }),
                percentContributor('damage.multi.artifact2', 'Sailing Damage Artifact', sailing.artifacts.find(artifact => artifact.index === 2)!.getBonus(), { sourceDomain: 'sailing' }),
                percentContributor('damage.multi.funHippoete', 'Fun Hippoete Artifact', (sailing.artifacts.find(artifact => artifact.index === 8)! as FunHippoeteArtifact).getBonusForPlayer(player, data), { sourceDomain: 'sailing' }),
                percentContributor('damage.multi.bubbleW5', 'STR Damage Bubble', alchemy.getBubbleBonusForKey('W5', player) * Math.floor(Math.max(player.stats.strength, player.stats.luck) / 250), { sourceDomain: 'alchemy' }),
                percentContributor('damage.multi.bubbleA5', 'AGI Damage Bubble', alchemy.getBubbleBonusForKey('A5', player) * Math.floor(player.stats.agility / 250), { sourceDomain: 'alchemy' }),
                percentContributor('damage.multi.bubbleM5', 'WIS Damage Bubble', alchemy.getBubbleBonusForKey('M5', player) * Math.floor(player.stats.wisdom / 250), { sourceDomain: 'alchemy' }),
                percentContributor('damage.multi.constructMastery2', 'Construction Mastery', constructionMastery.getBonusByIndex(2), { sourceDomain: 'rift' }),
                percentContributor('damage.multi.tome0', 'Tome Damage Bonus', tome.getTomeBonus(0, player), { sourceDomain: 'tome' }),
                percentContributor('damage.multi.compass48', 'Compass Damage', compass.getUpgradeBonus(48), { sourceDomain: 'compass' }),
                percentContributor('damage.multi.exotic41', 'Exotic Market Damage', farming.getExoticMarketBonusValue(41), { sourceDomain: 'farming' }),
                percentContributor('damage.multi.accountBonusPts', 'Account Damage Points', account.damageBonusPoints, { sourceDomain: 'account' }),
            ],
        },
        {
            id: 'damage.multi.group4',
            label: 'Equipment, Lab, Sailing & Arcade',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'multipliers' },
            contributors: [
                percentContributor('damage.multi.talent6', 'Sharpened Axe / Talent Damage', player.getTalentBonusAtInputs(6, talentInputs), { sourceDomain: 'talents' }),
                percentContributor('damage.multi.saltLick9', 'Salt Lick Damage', saltLick.getBonus(9), { sourceDomain: 'saltLick' }),
                percentContributor('damage.multi.equipmentTotalDmg', 'Equipment & Obols', player.gear.getBonus(EquipmentBonus.TotalDamage), { sourceDomain: 'equipment' }),
                percentContributor('damage.multi.prayer15', 'Prayer Damage', prayerDamage(15), { sourceDomain: 'prayers' }),
                percentContributor('damage.multi.labBonus0', 'Lab Animal Farm', lab.bonuses.find(bonus => bonus.index === 0)!.getBonus(), { sourceDomain: 'lab' }),
                percentContributor('damage.multi.labBonus11', 'Lab Viral Connection', lab.bonuses.find(bonus => bonus.index === 11)!.getBonus(), { sourceDomain: 'lab' }),
                percentContributor('damage.multi.labJewel10', 'Lab Damage Jewel', damageJewel.getBonus(), { sourceDomain: 'lab' }),
                percentContributor('damage.multi.artifact27', artifact27.data.name, artifact27.getBonus(), { sourceDomain: 'sailing' }),
                percentContributor('damage.multi.artifact29', artifact29.data.name, artifact29.getBonus(), { sourceDomain: 'sailing' }),
                percentContributor('damage.multi.hole84', `Hole Schematic — ${holeSchematic84.data.name}`, hole.getSchematicBonus(84, 100), { sourceDomain: 'hole' }),
                percentContributor('damage.multi.arcade46', 'Arcade Damage', arcade.bonuses[46].getBonus(), { sourceDomain: 'arcade' }),
                percentContributor('damage.multi.accountLatePts', 'Account Late Damage Points', account.lateDamageBonusPoints, { sourceDomain: 'account' }),
            ],
        },
        {
            id: 'damage.multi.group5',
            label: 'Companions & Cards',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'multipliers' },
            contributors: [
                percentContributor('damage.multi.companion10', `Companion — ${companion10.name}`, getCompanionActiveBonus(companions, 10), { sourceDomain: 'companions' }),
                percentContributor('damage.multi.companion156', `Companion — ${companion156.name}`, getCompanionActiveBonus(companions, 156), { sourceDomain: 'companions' }),
                percentContributor('damage.multi.cards42', 'Total Damage Cards', Card.GetTotalBonusForId(statCards, 42), { sourceDomain: 'cards' }),
                percentContributor('damage.multi.cardSet5', 'Card Set Damage', player.cardInfo!.getBonusForId(5), { sourceDomain: 'cards' }),
            ],
        },
        {
            id: 'damage.multi.group6',
            label: 'Arena, Meals, Achievements & Divinity',
            kind: 'addPercent',
            percentMode: 'factor',
            displayGroup: { id: 'multipliers' },
            contributors: [
                percentContributor('damage.multi.arena', 'Pet Arena Bonuses', arenaBonuses, { sourceDomain: 'breeding' }),
                percentContributor('damage.multi.chipDmg', 'Lab Damage Chip', player.getChipBonus('dmg'), { sourceDomain: 'lab' }),
                percentContributor('damage.multi.mealTotDmg', 'Total Damage Meals', cooking.getMealBonusForKey('TotDmg'), { sourceDomain: 'cooking' }),
                percentContributor('damage.multi.achievements', 'Damage Achievements', achievementsBonus, { sourceDomain: 'achievements' }),
                percentContributor('damage.multi.godBlessing7', `${god7.data.name} Blessing`, godBlessing(7), { sourceDomain: 'divinity' }),
                percentContributor('damage.multi.godBlessing8', `${god8.data.name} Blessing`, godBlessing(8), { sourceDomain: 'divinity' }),
            ],
        },
        {
            id: 'damage.multi.preSoftcapLate',
            label: 'Late Pre-Softcap Multipliers',
            kind: 'multiply',
            displayGroup: { id: 'multipliers' },
            contributors: preSoftcapLateMultipliers,
        },
        {
            id: 'damage.multi.softcap',
            label: 'Damage Multiplier Softcap',
            kind: 'softcap',
            stages: MULTIPLIER_DAMAGE_SOFTCAP_STAGES,
            transformLabel: 'Damage Multiplier Diminishing Returns',
            displayGroup: { id: 'multipliers' },
            contributors: [],
        },
        {
            id: 'damage.multi.postSoftcap',
            label: 'Post-Softcap Multipliers',
            kind: 'multiply',
            displayGroup: { id: 'postSoftcap' },
            contributors: [
                multiplierContributor('damage.multi.gearMulti', 'Equipment Damage Multi', 1 + player.gear.getBonus(EquipmentBonus.DamageMulti) / 100, { sourceDomain: 'equipment' }),
                multiplierContributor('damage.multi.gearBonus', 'Equipment Damage Bonus', 1 + player.gear.getBonus(EquipmentBonus.DamageBonus) / 100, { sourceDomain: 'equipment' }),
                multiplierContributor('damage.multi.gearBigger', 'Equipment Bigger Damage', 1 + player.gear.getBonus(EquipmentBonus.BiggerDamage) / 100, { sourceDomain: 'equipment' }),
                multiplierContributor('damage.multi.votes1', 'Weekly Ballot Damage', 1 + votes.getCurrentBonus(1) / 100, { sourceDomain: 'votes' }),
                multiplierContributor('damage.multi.holeFountain', 'Hole Fountain Damage', 1 + hole.getFountainBonus(1, 16) / 100, { sourceDomain: 'hole' }),
                multiplierContributor('damage.multi.critDamageConversion', 'Excess Crit Damage (>5x)', Math.max(1, getPlayerCritDamage(data, player, mapId) / 5), { sourceDomain: 'playerStats' }),
                multiplierContributor('damage.multi.sushi49', 'Sushi Damage', 1 + sushi.getBonusFromIndex(49) / 100, { sourceDomain: 'sushi' }),
                multiplierContributor('damage.multi.superbit64', 'Gaming Superbit Damage', 1 + 0.1 * Number(gaming.isSuperbitPurchased(64)), { sourceDomain: 'gaming' }),
                multiplierContributor('damage.multi.accountFloor', 'Account Milestone Multiplier', 1 + 10 * Math.floor((96 + account.damageMultiplierFloorInput) / 100) / 100, { sourceDomain: 'account' }),
                multiplierContributor('damage.multi.card96', 'Damage Multiplier Cards', 1 + Card.GetTotalBonusForId(statCards, 96) / 100, { sourceDomain: 'cards' }),
                multiplierContributor('damage.multi.stickers', 'Farming Stickers Damage', Math.max(1, stickerMultiplier), { sourceDomain: 'farming' }),
                multiplierContributor('damage.multi.tome6AndAch', 'Tome & Achievements', 1 + (tome.getTomeBonus(6, player) + getAchievementBonus(achievements, 371) + getAchievementBonus(achievements, 384)) / 100, { sourceDomain: 'tome' }),
                multiplierContributor('damage.multi.killroy', 'Killroy Prime Damage', 1 + killroyDamage, { sourceDomain: 'killroy' }),
                multiplierContributor('damage.multi.companionsPost', 'Companion Multipliers', companionDamageMultiplier, { sourceDomain: 'companions' }),
                multiplierContributor('damage.multi.crystal6', `Card — ${crystal6Card.displayName}`, 1 + Math.min(1.5 * crystalCardLevel, 15) / 100, { sourceDomain: 'cards' }),
                multiplierContributor('damage.multi.meritocracy5', 'Meritocracy Damage', 1 + meritocraty.getCurrentBonus(5) / 100, { sourceDomain: 'meritocraty' }),
                multiplierContributor('damage.multi.eclecticSigils', 'Eclectic Sigils (Research)', getEclecticSigilDamageMultiplier(sigils, researchGrid), { sourceDomain: 'research' }),
                multiplierContributor('damage.multi.damageBundle', 'Damage Multiplier Bundle', account.hasDamageMultiplierBundle ? 1.5 : 1, { sourceDomain: 'gemShop' }),
                multiplierContributor('damage.multi.arcaneCultistFamily', 'Arcane Cultist Family', 1 + (family.getClassBonus(ClassIndex.Arcane_Cultist)?.getBonus(player) ?? 0) / 100, { sourceDomain: 'family' }),
            ],
        },
    ];

    const hasReliquarium = storage.playerStorage[player.playerID]
        .some(item => item.internalName === 'Quest105');
    if (hasReliquarium) {
        pools.push({
            id: 'damage.multi.reliquarium',
            label: 'Reliquarium',
            kind: 'power',
            exponent: 4 / (5 + account.damageExponentInput),
            transformLabel: 'Reliquarium',
            displayGroup: { id: 'postSoftcap' },
            contributors: [],
        });
    }

    return pools;
};

/** Calculates the maximum damage multiplier stage in its source order. */
export const getPlayerDamageTotalMultiplier = (data: Map<string, any>, player: Player, mapId: number = player.currentMapId): number =>
    evaluateStatBreakdown(buildPlayerDamageMultiplierPools(data, player, mapId));
