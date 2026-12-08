import { Domain, type RawData } from './base/domain';
import { defineStep } from './base/pipeline';
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    percentContributor,
    sumContributors,
    type StatBreakdown,
} from './base/statBreakdown';
import type { Item } from './items';
import type { Player } from './player';
import type { Sneaking } from './world-6/sneaking';
import { ClassIndex, Talent } from './talents';
import { getCompanionActiveBonus } from './companions';
import { EquipmentBonus } from './equipment-effects';
import { getStampBonusForKey } from './world-1/stamps';

interface GoldenFoodAccountInputs {
    companion174: number;
    companion48: number;
    companion155: number;
    stamp: number;
    achievement37: number;
    achievement380: number;
    achievement383: number;
    sigil: number;
    meal: number;
    bribe: number;
    pristineCharm: number;
    vote: number;
    legend: number;
    cropFallCardLevel: number;
    anniversaryCardLevel: number;
    vault: number;
    jelly10: number;
    jelly51: number;
}

interface GoldenFoodCharacterInputs {
    secretSetPercent: number;
    family: number;
    equipment: number;
    starSign: number;
    alchemy: number;
    alchemyBeforeHealth: number;
}

export interface GoldenFoodResults {
    effectivity: number;
    effectivityBreakdown: StatBreakdown;
    alchemyEffectivity: number;
    deathBringer: number;
    alchemyDeathBringer: number;
    hp: number;
    alchemyHP: number;
    monsterCash: number;
    skillExp: number;
    allStatPercent: number;
    defencePercent: number;
    baseAccuracy: number;
    dropRatePercent: number;
    baseDamage: number;
    damageMultiplier: number;
    classExperiencePercent: number;
    allAfkPercent: number;
}

export class GoldenFood extends Domain {
    private readonly results = new Map<number, GoldenFoodResults>();

    getRawKeys(): RawData[] {
        return [];
    }

    init(_allItems: Item[], _charCount: number): GoldenFood {
        return this;
    }

    parse(_data: Map<string, any>): void {
        this.results.clear();
    }

    getResults(player: Player): Readonly<GoldenFoodResults> {
        return this.results.get(player.playerID)!;
    }

    getEffectivity(player: Player): number {
        return this.getResults(player).effectivity;
    }

    getEffectivityBreakdown(player: Player): StatBreakdown {
        return this.getResults(player).effectivityBreakdown;
    }

    // MinEff samples golden food before its Alchemy effectiveness bubble exists.
    getAlchemyEffectivity(player: Player): number {
        return this.getResults(player).alchemyEffectivity;
    }

    getDeathBringerBonus(player: Player): number {
        return this.getResults(player).deathBringer;
    }

    getAlchemyDeathBringerBonus(player: Player): number {
        return this.getResults(player).alchemyDeathBringer;
    }

    getHP(player: Player): number {
        return this.getResults(player).hp;
    }

    getAlchemyHP(player: Player): number {
        return this.getResults(player).alchemyHP;
    }

    // Monster Cash and Skill EXP return percentage points, unlike the HP multiplier.
    getMonsterCash(player: Player): number {
        return this.getResults(player).monsterCash;
    }

    getSkillExp(player: Player): number {
        return this.getResults(player).skillExp;
    }

    // All Stat contributes percentage points before the attribute calculation applies its multiplier.
    getAllStatPercent(player: Player): number {
        return this.getResults(player).allStatPercent;
    }

    // Defence contributes raw percentage points to the normal Defence multiplier.
    getDefencePercent(player: Player): number {
        return this.getResults(player).defencePercent;
    }

    // Base Accuracy adds flat points, without a percentage conversion.
    getBaseAccuracy(player: Player): number {
        return this.getResults(player).baseAccuracy;
    }

    // Drop rate contributes percentage points before the character's drop-rate multiplier is composed.
    getDropRatePercent(player: Player): number {
        return this.getResults(player).dropRatePercent;
    }

    getBaseDamage(player: Player): number {
        return this.getResults(player).baseDamage;
    }

    getDamageMultiplier(player: Player): number {
        return this.getResults(player).damageMultiplier;
    }

    getClassExperiencePercent(player: Player): number {
        return this.getResults(player).classExperiencePercent;
    }

    getAllAfkPercent(player: Player): number {
        return this.getResults(player).allAfkPercent;
    }

    private buildEffectivityBreakdown(account: GoldenFoodAccountInputs, character: GoldenFoodCharacterInputs,
        talent99: number, alchemy: number, deathBringer: number): StatBreakdown {
        const cardsAndLateBonuses = compositeContributor(
            'goldenFood.group.cardsAndLate',
            'Cards & Late Bonuses',
            'addPercent',
            [
                percentContributor('goldenFood.cropFallCard', 'Crop Fall Card', Math.min(4 * account.cropFallCardLevel, 50), { sourceDomain: 'cards', cap: 50 }),
                percentContributor('goldenFood.anniversaryCard', 'Anniversary Card', Math.min(5 * account.anniversaryCardLevel, 50), { sourceDomain: 'cards', cap: 50 }),
                compositeContributor(
                    'goldenFood.group.lateAdd',
                    'Companions, Vault & Jelly',
                    'addPercent',
                    [
                        percentContributor('goldenFood.companion155', 'Companion Bonus', account.companion155, { sourceDomain: 'companions' }),
                        percentContributor('goldenFood.companion174Add', 'Companion Effectiveness Bonus', 1e4 * account.companion174, { sourceDomain: 'companions' }),
                        compositeContributor(
                            'goldenFood.group.vaultJelly',
                            'Vault & Jelly',
                            'addPercent',
                            [
                                percentContributor('goldenFood.vault', 'Upgrade Vault', account.vault, { sourceDomain: 'upgradeVault' }),
                                compositeContributor(
                                    'goldenFood.group.jelly',
                                    'Jelly Operator',
                                    'addPercent',
                                    [
                                        percentContributor('goldenFood.jelly10', 'Jelly Operator Bonus I', account.jelly10, { sourceDomain: 'jellyOperator' }),
                                        percentContributor('goldenFood.jelly51', 'Jelly Operator Bonus II', account.jelly51, { sourceDomain: 'jellyOperator' }),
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
        );

        const accountBonuses = compositeContributor(
            'goldenFood.group.account',
            'Account Bonuses',
            'addPercent',
            [
                percentContributor('goldenFood.achieve380', 'World 6 Achievement I', 2 * account.achievement380, { sourceDomain: 'achievements', cap: 2 }),
                percentContributor('goldenFood.achieve383', 'World 6 Achievement II', 3 * account.achievement383, { sourceDomain: 'achievements', cap: 3 }),
                compositeContributor(
                    'goldenFood.group.voteToLate',
                    'Ballot, Death Bringer, Legend & Late',
                    'addPercent',
                    [
                        percentContributor('goldenFood.vote', 'Weekly Ballot', account.vote, { sourceDomain: 'votes' }),
                        percentContributor('goldenFood.deathBringer', 'Death Bringer Talent', deathBringer, { sourceDomain: 'talents' }),
                        percentContributor('goldenFood.companion48', 'Companion Bonus', account.companion48, { sourceDomain: 'companions' }),
                        percentContributor('goldenFood.legend', 'Legend Talent', account.legend, { sourceDomain: 'legendTalents' }),
                        cardsAndLateBonuses,
                    ],
                    (components) => sumContributors(components, 'right'),
                    { transparent: true },
                ),
            ],
            sumContributors,
            { transparent: true },
        );

        return createStatBreakdown({
            id: 'player.goldenFoodEffectivity',
            name: 'Golden Food Multiplier',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'goldenFood.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('goldenFood.shamanFamily', 'Shaman Family Base', Math.max(character.family, 1), { sourceDomain: 'family' }),
                    ],
                },
                {
                    id: 'goldenFood.additive',
                    label: 'Additive Bonuses',
                    kind: 'addPercent',
                    percentMode: 'direct',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('goldenFood.equipment', 'Equipment & Obols', character.equipment, { sourceDomain: 'equipment' }),
                        percentContributor('goldenFood.talent99', 'Golden Food Talent', talent99, { sourceDomain: 'talents' }),
                        percentContributor('goldenFood.stamp', 'Golden Food Stamps', account.stamp, { sourceDomain: 'stamps' }),
                        percentContributor('goldenFood.achieve37', 'World 1 Achievement', account.achievement37, { sourceDomain: 'achievements' }),
                        percentContributor('goldenFood.alchemy', 'Alchemy Bubble', alchemy, { sourceDomain: 'alchemy' }),
                        percentContributor('goldenFood.sigil', 'Alchemy Sigil', account.sigil, { sourceDomain: 'sigils' }),
                        percentContributor('goldenFood.meal', 'Cooking Meal', account.meal, { sourceDomain: 'cooking' }),
                        percentContributor('goldenFood.starSign', 'Beanbie Major Star Sign', character.starSign, { sourceDomain: 'starSigns' }),
                        percentContributor('goldenFood.bribe', 'Bribe', account.bribe, { sourceDomain: 'bribes' }),
                        percentContributor('goldenFood.pristineCharm', 'Pristine Charm', account.pristineCharm, { sourceDomain: 'sneaking' }),
                        accountBonuses,
                    ],
                },
                {
                    id: 'goldenFood.secretSetMulti',
                    label: 'Secret Set & Companion Multiplier',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('goldenFood.secretSet', 'Secret Equipment Set', character.secretSetPercent, { sourceDomain: 'equipmentSets' }),
                        percentContributor('goldenFood.companion174Multi', 'Companion Set Multiplier', 50 * account.companion174, { sourceDomain: 'companions' }),
                    ],
                },
            ],
        });
    }

    private calculateEffectivity(account: GoldenFoodAccountInputs, character: GoldenFoodCharacterInputs,
        talent99: number, alchemy: number, deathBringer: number): number {
        return this.buildEffectivityBreakdown(account, character, talent99, alchemy, deathBringer).value;
    }

    private calculateEffect(player: Player, sneaking: Sneaking, effect: string, multiplier: number): number {
        let bonus = 0;
        for (let slot = 0; slot < player.foodSlotsOwned; slot++) {
            const food = player.gear.food[slot];
            if (food && food.goldenFood && food.effect === effect) {
                // Equipped matches replace the previous match. Do not round the actual effect.
                bonus = food.goldFoodBonusUnrounded(food.count, multiplier);
            }
        }
        if (sneaking.beanstalking.unlocked) {
            for (const food of sneaking.beanstalking.bonuses) {
                if (food.item.effect === effect) {
                    if (food.level > 0) {
                        bonus += food.item.goldFoodBonusUnrounded(1e3 * Math.pow(10, food.level), multiplier);
                    }
                    // Only the first matching Beanstalk food counts, even when it is not deposited.
                    break;
                }
            }
        }
        return bonus;
    }

    getSkillEfficiencyMultiplier(player: Player, sneaking: Sneaking, effect: 'MiningEff' | 'FishingEff'): number {
        return 1 + this.calculateEffect(player, sneaking, effect, this.getEffectivity(player)) / 100;
    }


    updatePlayer(player: Player, sneaking: Sneaking, account: GoldenFoodAccountInputs,
        character: GoldenFoodCharacterInputs, talent99: number, alchemyTalent99: number,
        deathBringer: number, alchemyDeathBringer: number): void {
        const effectivityBreakdown = this.buildEffectivityBreakdown(account, character, talent99, character.alchemy, deathBringer);
        const effectivity = effectivityBreakdown.value;
        const alchemyEffectivity = this.calculateEffectivity(account, character, alchemyTalent99,
            character.alchemyBeforeHealth, alchemyDeathBringer);
        this.results.set(player.playerID, {
            effectivity,
            effectivityBreakdown,
            alchemyEffectivity,
            deathBringer,
            alchemyDeathBringer,
            hp: 1 + this.calculateEffect(player, sneaking, 'MaxHPpct', effectivity) / 100,
            alchemyHP: 1 + this.calculateEffect(player, sneaking, 'MaxHPpct', alchemyEffectivity) / 100,
            monsterCash: this.calculateEffect(player, sneaking, 'MonsterCash', effectivity),
            skillExp: this.calculateEffect(player, sneaking, 'SkillExp', effectivity),
            allStatPercent: this.calculateEffect(player, sneaking, 'AllStatz', effectivity),
            defencePercent: this.calculateEffect(player, sneaking, 'Defence', effectivity),
            baseAccuracy: this.calculateEffect(player, sneaking, 'BaseAcc', effectivity),
            dropRatePercent: this.calculateEffect(player, sneaking, 'DropRatez', effectivity),
            baseDamage: this.calculateEffect(player, sneaking, 'BaseDamage', effectivity),
            damageMultiplier: 1 + this.calculateEffect(player, sneaking, 'Damage', effectivity) / 100,
            classExperiencePercent: this.calculateEffect(player, sneaking, 'ClassEXPz', effectivity),
            allAfkPercent: this.calculateEffect(player, sneaking, 'AllAFK', effectivity),
        });
    }

    reset(): void {
        this.results.clear();
    }
}

declare module './pipeline/capabilities' {
    interface DomainRegistry {
        goldenFood: GoldenFood;
    }

    interface CapabilityMap {
        "goldenFood.core": GoldenFood;
    }
}

export const goldenFoodCoreStep = defineStep({
    id: "goldenFood.core",
    owner: "goldenFood",
    requires: [
        "players.talentContexts",
        "companions.parsed",
        "achievements.parsed",
        "cards.core",
        "family.core",
        "equipmentSets.core",
        "stamps.settled",
        "bribes.parsed",
        "alchemy.tomeBubbles",
        "sigils.core",
        "votes.core",
        "cooking.core",
        "sneaking.parsed",
        "legendTalents.core",
        "upgradeVault.core",
        "jellyOperator.core",
    ],
    run: (goldenFood, deps) => {
        const players = deps.get("players.talentContexts");
        const companions = deps.get("companions.parsed");
        const achievements = deps.get("achievements.parsed");
        const cards = deps.get("cards.core");
        const family = deps.get("family.core");
        const equipmentSets = deps.get("equipmentSets.core");
        const stamps = deps.get("stamps.settled");
        const bribes = deps.get("bribes.parsed");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const sigils = deps.get("sigils.core");
        const votes = deps.get("votes.core");
        const cooking = deps.get("cooking.core");
        const sneaking = deps.get("sneaking.parsed");
        const legendTalents = deps.get("legendTalents.core");
        const upgradeVault = deps.get("upgradeVault.core");
        const jelly = deps.get("jellyOperator.core");
        const pristineCharm = sneaking.pristineCharms.find(charm => charm.data.itemId === 14)!;
        const accountInputs: GoldenFoodAccountInputs = {
            companion174: getCompanionActiveBonus(companions, 174),
            companion48: getCompanionActiveBonus(companions, 48),
            companion155: getCompanionActiveBonus(companions, 155),
            stamp: getStampBonusForKey(stamps, 'GFood'),
            // Nutty Crafter gives five effectiveness points. The later achievements provide completion flags.
            achievement37: achievements[37].completed ? 5 : 0,
            achievement380: achievements[380].completed ? 1 : 0,
            achievement383: achievements[383].completed ? 1 : 0,
            sigil: sigils.sigils[14].getBonus(),
            meal: cooking.getMealBonusForKey('zGoldFood'),
            bribe: bribes.find(bribe => bribe.bribeIndex === 36)!.getBonus(),
            pristineCharm: pristineCharm.unlocked ? pristineCharm.data.x1 : 0,
            vote: votes.getCurrentBonus(26),
            legend: legendTalents.getBonusFromIndex(25),
            cropFallCardLevel: cards.find(card => card.id === 'cropfallEvent1')!.getLevels(),
            anniversaryCardLevel: cards.find(card => card.id === 'anni5Event1')!.getLevels(),
            vault: upgradeVault.getBonusForId(86),
            // Jelly obstruction rewards use the successful-operation unlock gate.
            jelly10: jelly.getObstructionBonus(10),
            jelly51: jelly.getObstructionBonus(51),
        };
        // The greatest-index Death Bringer supplies maps, independently of the best account talent candidate.
        let mapOwner: Player | undefined;
        for (const player of players) {
            if (player.classId === ClassIndex.Death_Bringer
                && (!mapOwner || player.playerID > mapOwner.playerID)) {
                mapOwner = player;
            }
        }
        let billionKillMaps = 0;
        if (mapOwner) {
            // Deathnote records fighting maps only, matching this talent's eligible maps.
            for (const kills of mapOwner.killInfo.values()) {
                if (kills >= 1e9) {
                    billionKillMaps++;
                }
            }
        }
        goldenFood.reset();
        for (const player of players) {
            let alchemyBeforeHealth = 0;
            // MinEff reads only the bubble prefix already built when Alchemy samples health.
            healthPrefix: for (const cauldron of alchemy.cauldrons) {
                for (const bubble of cauldron.bubbles) {
                    if (bubble.data.bonusKey === 'MinEff') {
                        break healthPrefix;
                    }
                    if (bubble.data.bonusKey === 'GFoodz') {
                        alchemyBeforeHealth += alchemy.getBonusForPlayer(player, bubble.cauldronIndex, bubble.bubbleIndex);
                    }
                }
            }
            const finalInputs = player.finalTalentInputs;
            const beforeActiveBubbleMultiplierInputs = player.beforeActiveBubbleMultiplierTalentInputs;
            // Account candidates retain owner allocation and preset membership, but use the recipient's modifiers.
            const deathBringer = Talent.getAccountTalentBonus(players, 209, finalInputs) * billionKillMaps;
            const alchemyDeathBringer = Talent.getAccountTalentBonus(players, 209, beforeActiveBubbleMultiplierInputs)
                * billionKillMaps;
            goldenFood.updatePlayer(player, sneaking as Sneaking, accountInputs, {
                secretSetPercent: equipmentSets.getSetBonus('SECRET_SET', true),
                family: family.getClassBonus(ClassIndex.Shaman)!.getBonus(player),
                equipment: player.gear.getBonus(EquipmentBonus.GoldFoodEffect),
                starSign: player.starSigns.find(sign => sign.name === 'Beanbie Major')?.getBonus('Golden Food') ?? 0,
                alchemy: alchemy.getBubbleBonusForKey('GFoodz', player),
                alchemyBeforeHealth,
            }, player.getTalentBonusAtInputs(99, finalInputs),
                player.getTalentBonusAtInputs(99, beforeActiveBubbleMultiplierInputs), deathBringer, alchemyDeathBringer);
        }
        return goldenFood;
    },
});
