import { PostOfficeConst } from '../world-2/postoffice';
import { Card } from "../cards";
import { Player } from '../player';
import { range } from '../../utility';
import { AnvilProduceBase, initAnvilRepo } from '../data/AnvilRepo';
import { AnvilProduceModel } from '../model/anvilProduceModel';
import { Item } from '../items';
import { AlchemyConst, CauldronIndex } from '../world-2/alchemy/alchemy';
import { getStampBonusForKey, Stamp } from './stamps';
import { SkillsIndex } from '../SkillsIndex';
import { PlayerStatues, StatueConst } from './statues';
import { Shrine } from '../world-3/construction/shrines';
import { Prayer } from '../world-3/prayers';
import { Achievement } from '../achievements';
import { PassiveType } from '../dungeons';
import { ClassIndex } from '../talents';
import { Divinity } from '../world-5/divinity';
import { SkillMastery } from '../world-4/rift';
import { Breeding } from '../world-4/breeding';
import { Domain, RawData } from '../base/domain';
import { defineStep } from '../base/pipeline';
import { Worship } from '../world-3/worship';
import { Summoning } from '../world-6/summoning';
import { Guild } from '../guild';
import type { GoldenFood } from '../golden-food';
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from '../base/statBreakdown';


// if ("Costs2TypeAnvilPA" == t) {}
export class AnvilProduct {
    displayName: string = ''
    currentAmount: number = 0
    currentXP: number = 0
    currentProgress: number = 0
    totalProduced: number = 0
    hammers: number = 0

    totalSpeed: number = 0;

    // Production math
    futureProduction: number = 0;
    percentOfCap: number = 0
    timeTillCap: number = 0;

    constructor(public index: number, public data: AnvilProduceModel) { }

    static fromBase = (data: AnvilProduceBase[]) => {
        return data.filter(product => product.data.levelReq != 999).map(product => new AnvilProduct(product.index, product.data));
    }
}

export class Anvil {
    // AnvilPAstats - 
    // [0] = Available points I think
    // [1] = coin costs - some crazy math, look at "Costs1"
    // [2] = number of points from monster mats, with logic on how to calculate which monster is next (look for "Costs2TypeAnvilPA")
    // [3] xp bonus = (n = (1 + (3 * (parsenum(n) = b.engine.getGameAttribute("AnvilPAstats")[3])) / 100) * H._customBlock_SkillStats("SmithingEXPmulti")),
    // [4] speed bonus = no math?
    // [5] cap bonus = if ("Cap" == t) return (t = H._customBlock_MaxCapacity("bCraft")), (n = b.engine.getGameAttribute("AnvilPAstats")[5]), Math.round(t * (2 + 0.1 * parsenum(n)));
    // AnvilPA_<x> -  // [0-13] of rawAnvil are each anvil product
    // of each product...
    // 0 = amount to be produced (claimed)
    // 1 = amount of xp gained when claimed
    // 2 = current progress? (idk need more proof but also kinda useless)
    // 3 = total produced
    // _customBlock_AFKcode for return from AFK math.
    availablePoints: number = 0;
    pointsFromCoins: number = 0;
    pointsFromMats: number = 0;
    pointsFromSmithing: number = 0;
    pointsFromAcme: number = 0;
    xpPoints: number = 0;
    speedPoints: number = 0;
    capPoints: number = 0;
    production: AnvilProduct[];
    currentlySelect: number[] = [];

    // Calculated
    costDiscount: number = 0;
    anvilSpeed: number = 0;
    anvilXP: number = 0;
    productCapacity: number = 0;
    anvilSpeedBreakdown: StatBreakdown = createStatBreakdown({
        id: 'anvil.speed',
        name: 'Anvil Production Speed',
        format: 'ratePerHour',
        suffix: '/HR',
        pools: [],
    });
    smithingExpBreakdown: StatBreakdown = createStatBreakdown({
        id: 'anvil.smithingExp',
        name: 'Smithing EXP Multiplier',
        format: 'multiplier',
        suffix: 'x',
        pools: [],
    });

    constructor(public playerID: number) {
        this.production = AnvilProduct.fromBase(initAnvilRepo());
    }

    get totalPoints(): number {
        return this.pointsFromSmithing + this.pointsFromAcme + this.pointsFromCoins + this.pointsFromMats;
    }

    get allocatedPoints(): number {
        return this.totalPoints - this.availablePoints;
    }

    getProductionSpeedPerSecond = (): number => {
        return this.anvilSpeed / 3600;
    };

    getProdExpBonus = (): number => {
        return 1 + this.anvilXP / 100;
    };

    setCapacity = (bagCapacity: number = 0) => {
        this.productCapacity = Math.round(Math.min(2e9, bagCapacity * (2 + 0.1 * this.capPoints)));
    };

    setSpeed = (agility: number = 0, stampBonus: number = 0, poBoxBonus: number = 0, hammerHammerBonus: number = 0, statueBonus: number = 0, starSignTownSpeed: number = 0, talentTownSpeed: number = 0, vaultBonus: number = 0) => {
        const agilityBonus = this.getSpeedBonusFromAgility(agility);
        this.anvilSpeedBreakdown = createStatBreakdown({
            id: 'anvil.speed',
            name: 'Anvil Production Speed',
            format: 'ratePerHour',
            suffix: '/HR',
            pools: [
                {
                    id: 'anvil.speed.base',
                    label: 'Base',
                    displayGroup: { id: 'base' },
                    kind: 'base',
                    contributors: [
                        baseContributor('anvil.speed.baseRate', 'Base Production Rate', 3600, { sourceDomain: 'anvil' }),
                    ],
                },
                {
                    id: 'anvil.speed.stampAndPoints',
                    label: 'Stamp & Anvil Points',
                    displayGroup: { id: 'multipliers' },
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('anvil.speed.stamp', 'Stamps — Anvil Zoomer', stampBonus, { sourceDomain: 'stamps' }),
                        percentContributor('anvil.speed.points', 'Speed Points', 2 * this.speedPoints, { sourceDomain: 'anvil' }),
                    ],
                },
                {
                    id: 'anvil.speed.boxStatueVault',
                    label: 'Post Office, Statue & Vault',
                    displayGroup: { id: 'multipliers' },
                    kind: 'addPercent',
                    percentMode: 'factor',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('anvil.speed.postOffice', 'Post Office — Blacksmith Box', poBoxBonus, { sourceDomain: 'postOffice' }),
                        percentContributor('anvil.speed.statue', 'Statues — Anvil Statue', statueBonus, { sourceDomain: 'statues' }),
                        percentContributor('anvil.speed.vault', 'Upgrade Vault — Anvil Speed', vaultBonus, { sourceDomain: 'upgradeVault' }),
                    ],
                },
                {
                    id: 'anvil.speed.bubble',
                    label: 'Alchemy Bubble',
                    displayGroup: { id: 'multipliers' },
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('anvil.speed.hammerHammer', 'Alchemy — Hammer Hammer', hammerHammerBonus, { sourceDomain: 'alchemy' }),
                    ],
                },
                {
                    id: 'anvil.speed.agility',
                    label: 'Agility Multiplier',
                    displayGroup: { id: 'multipliers' },
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('anvil.speed.agilityMulti', 'Player Stats — AGI', agilityBonus, { sourceDomain: 'playerStats' }),
                    ],
                },
                {
                    id: 'anvil.speed.townSpeed',
                    label: 'Town Skill Speed',
                    displayGroup: { id: 'multipliers' },
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('anvil.speed.starSign', 'Star Signs — Bob Build Guy', starSignTownSpeed, { sourceDomain: 'starSigns' }),
                        percentContributor('anvil.speed.talent269', 'Talents — Broken Time', talentTownSpeed, { sourceDomain: 'talents' }),
                    ],
                },
            ],
        });
        this.anvilSpeed = this.anvilSpeedBreakdown.value;
    };

    getXPMulti = (player: Player, allSkillsXP: number, mmanBonus: number, riftBonus: number, stampBonus: number = 0, cards: Card[] = []) => {
        const focusedSoulBonus = player.getTalentBonusAtInputs(265, player.finalTalentInputs);
        const happyDudeBonus = player.getTalentBonusAtInputs(75, player.finalTalentInputs);
        const forgeACard = cards.find(card => card.id === 'ForgeA')!;
        const forgeBCard = cards.find(card => card.id === 'ForgeB')!;
        const forgeACardBonus = 4 * forgeACard.getLevels();
        const forgeBCardBonus = 7 * forgeBCard.getLevels();
        const blackSmithBox = player.postOffice[PostOfficeConst.BlacksmithBoxIndex];
        const postOfficeBonus = blackSmithBox.level > 0 ? blackSmithBox.bonuses[0].getBonus(blackSmithBox.level, 0) : 0;

        this.smithingExpBreakdown = createStatBreakdown({
            id: 'anvil.smithingExp',
            name: 'Smithing EXP Multiplier',
            format: 'multiplier',
            suffix: 'x',
            pools: [
                {
                    id: 'anvil.smithingExp.base',
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor('anvil.smithingExp.baseValue', 'Base EXP Multiplier', 1, { sourceDomain: 'anvil' }),
                    ],
                },
                {
                    id: 'anvil.smithingExp.talentsAndStamp',
                    label: 'Talents, Stamp & Skill Mastery',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    reductionOrder: 'right',
                    contributors: [
                        percentContributor('anvil.smithingExp.talent265', 'Focused Soul', focusedSoulBonus, { sourceDomain: 'talents' }),
                        percentContributor('anvil.smithingExp.stamp', 'Smithing EXP Stamp', stampBonus, { sourceDomain: 'stamps' }),
                        percentContributor('anvil.smithingExp.talent75', 'Happy Dude', happyDudeBonus, { sourceDomain: 'talents' }),
                        percentContributor('anvil.smithingExp.rift', 'Skill Mastery', riftBonus, { sourceDomain: 'rift' }),
                    ],
                },
                {
                    id: 'anvil.smithingExp.cards',
                    label: 'Smithing Cards',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('anvil.smithingExp.forgeA', `${forgeACard.displayName} Card`, forgeACardBonus, { sourceDomain: 'cards' }),
                        percentContributor('anvil.smithingExp.forgeB', `${forgeBCard.displayName} Card`, forgeBCardBonus, { sourceDomain: 'cards' }),
                    ],
                },
                {
                    id: 'anvil.smithingExp.postOffice',
                    label: 'Post Office',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [
                        percentContributor('anvil.smithingExp.poBox', 'Blacksmith Box', postOfficeBonus, { sourceDomain: 'postOffice' }),
                    ],
                },
                {
                    id: 'anvil.smithingExp.shared',
                    label: 'Shared Skill EXP',
                    kind: 'addPercent',
                    percentMode: 'direct',
                    contributors: [
                        percentContributor('anvil.smithingExp.allSkillXp', 'All Skill EXP', allSkillsXP, { sourceDomain: 'playerStats' }),
                        percentContributor('anvil.smithingExp.leftHand', 'Left Hand of Learning', mmanBonus, { sourceDomain: 'talents' }),
                    ],
                },
                {
                    id: 'anvil.smithingExp.min',
                    label: 'Minimum Multiplier',
                    kind: 'clamp',
                    min: 0.1,
                    contributors: [],
                },
            ],
        });

        return this.smithingExpBreakdown.value;
    };

    setXP = (xpMulti: number) => {
        const baseMultiplier = (1 + 3 * this.xpPoints / 100) * xpMulti;
        const multiplier = baseMultiplier < 20
            ? baseMultiplier
            : Math.min(20 + (baseMultiplier - 20) / (baseMultiplier - 20 + 70) * 50, 75);

        // Store the EXP bonus as a percentage, including below the soft cap.
        this.anvilXP = 100 * (multiplier - 1);
    };

    getSpeedBonusFromAgility = (agility: number = 0): number => {
        let base: number = (Math.pow(agility + 1, 0.37) - 1) / 40;
        if (agility >= 1000) {
            base = ((agility - 1000) / (agility + 2500)) * 0.5 + 0.297;
        }
        return (base * 2) + 1;
    };

    getCoinCost = (pointsBought: number = this.pointsFromCoins) => {
        if (pointsBought >= 600) {
            return 0;
        }
        const baseCost = Math.pow(pointsBought, 3) + 50;
        return Math.round(baseCost * (1 + pointsBought / 100) * Math.max(0.1, 1 - this.costDiscount / 100));
    };

    getCoinCostToMax = (pointsBought: number = this.pointsFromCoins) => {
        return range(pointsBought, 600).reduce((sum, level) => sum += this.getCoinCost(level), 0)
    }

    getMonsterMat = (pointsBought: number = this.pointsFromMats) => {
        switch (true) {
            case pointsBought < 5: return 'Grasslands1';
            case pointsBought < 15: return 'Grasslands2';
            case pointsBought < 25: return 'Grasslands3';
            case pointsBought < 40: return 'Jungle1';
            case pointsBought < 55: return 'Jungle3';
            case pointsBought < 70: return 'Forest1';
            case pointsBought < 85: return 'Forest3';
            case pointsBought < 100: return 'DesertA1';
            case pointsBought < 115: return 'DesertA3';
            case pointsBought < 130: return 'DesertB1';
            case pointsBought < 150: return 'DesertB3';
            case pointsBought < 175: return 'DesertC1';
            case pointsBought < 200: return 'DesertC2';
            case pointsBought < 225: return 'DesertC4';
            case pointsBought < 250: return 'SnowA2';
            case pointsBought < 280: return 'SnowB1';
            case pointsBought < 310: return 'SnowB3';
            case pointsBought < 350: return 'SnowC1';
            case pointsBought < 375: return 'SnowA4';
            case pointsBought < 410: return 'GalaxyA1';
            case pointsBought < 440: return 'GalaxyA3';
            case pointsBought < 470: return 'GalaxyA4';
            case pointsBought < 500: return 'GalaxyB1';
            case pointsBought < 540: return 'GalaxyB3';
            case pointsBought < 600: return 'GalaxyC1';
            case pointsBought < 700: return 'GalaxyC4';
            default: return '';
        }
    }

    getMonsterMatCost = (pointsBought: number = this.pointsFromMats) => {
        return Math.round((Math.pow(pointsBought + 1, 1.5) + pointsBought) * Math.max(0.1, 1 - this.costDiscount / 100));
    };

    getTotalCoinCost = (pointsBought: number = this.pointsFromCoins) => {
        let totalCost = 0;
        range(0, pointsBought).forEach((_, point) => {
            totalCost += this.getCoinCost(point);
        });

        return totalCost;
    };

    // Reconstruct purchased prices with the current discount, not historical discounts.
    getTotalMonsterMatCost = (): Record<string, number> => {
        const costs: Record<string, number> = {};
        for (let point = 0; point < this.pointsFromMats; point++) {
            const material = this.getMonsterMat(point);
            costs[material] = (costs[material] ?? 0) + this.getMonsterMatCost(point);
        }
        return costs;
    };

    getMonsterCostToMax = (pointsBought: number = this.pointsFromMats) => {
        const finalCosts: { [key: string]: number; } = {};
        range(pointsBought, 700).forEach(level => {
            const monsterMat = this.getMonsterMat(level);
            const cost = this.getMonsterMatCost(level);
            if (!finalCosts[monsterMat]) {
                finalCosts[monsterMat] = 0;
            }
            finalCosts[monsterMat] = finalCosts[monsterMat] + cost;
        })
        return finalCosts;
    }
}

export class AnvilWrapper extends Domain {
    getRawKeys(): RawData[] {
        return [
            { key: "AnvilPA_", perPlayer: true, default: [] },
            { key: "AnvilPAstats_", perPlayer: true, default: [] },
            { key: "AnvilPAselect_", perPlayer: true, default: [] },
        ]
    }
    init(_allItems: Item[], charCount: number) {
        this.production = AnvilProduct.fromBase(initAnvilRepo());
        [...Array(charCount)].forEach((_, pIndex) => {
            const playerAnvil = new Anvil(pIndex);
            playerAnvil.playerID = pIndex;
            this.playerAnvils[pIndex] = playerAnvil;
        })

        return this;
    }

    parse(data: Map<string, any>): void {
        const charCount = data.get("charCount") as number;
        const allItems = data.get("itemsData") as Item[];
        const wrapper = data.get(this.getDataKey()) as AnvilWrapper;

        const anvilProduction = [...Array(charCount)].map((_, i) => data.get(`AnvilPA_${i}`)) as number[][][];
        const anvilStats = [...Array(charCount)].map((_, i) => data.get(`AnvilPAstats_${i}`)) as number[][];
        const anvilSelected = [...Array(charCount)].map((_, i) => data.get(`AnvilPAselect_${i}`)) as number[][];

        range(0, charCount).forEach((_, pIndex) => {
            // If this is the first time handling this player, init.
            if (Object.values(wrapper.playerAnvils).length <= pIndex) {
                wrapper.playerAnvils[pIndex] = new Anvil(pIndex);
            }

            const anvil = wrapper.playerAnvils[pIndex];

            anvil.production.forEach((item, index) => {
                item.currentAmount = anvilProduction[pIndex][index][0];
                item.currentXP = anvilProduction[pIndex][index][1];
                item.currentProgress = anvilProduction[pIndex][index][2];
                item.totalProduced = anvilProduction[pIndex][index][3];
                item.hammers = anvilSelected[pIndex].filter(x => x == index).length;
                item.displayName = allItems.find(fullItem => fullItem.internalName == item.data.item)?.displayName ?? "Unknown";
            })

            anvil.availablePoints = anvilStats[pIndex][0];
            anvil.pointsFromCoins = anvilStats[pIndex][1];
            anvil.pointsFromMats = anvilStats[pIndex][2];
            anvil.xpPoints = anvilStats[pIndex][3];
            anvil.speedPoints = anvilStats[pIndex][4];
            anvil.capPoints = anvilStats[pIndex][5];

            anvil.currentlySelect = anvilSelected[pIndex];
        })
    }

    playerAnvils: Record<number, Anvil> = {};
    production: AnvilProduct[] = [];

    constructor(public dataKey: string) {
        super(dataKey)
    }

}

declare module '../pipeline/capabilities' {
    interface DomainRegistry {
        anvil: AnvilWrapper;
    }

    interface CapabilityMap {
        "anvil.core": AnvilWrapper;
    }
}

export const anvilCoreStep = defineStep({
    id: "anvil.core",
    owner: "anvil",
    requires: [
        "alchemy.tomeBubbles",
        "stamps.settled",
        "players.starSignMeritocracy",
        "statues.core",
        "shrines.core",
        "prayers.core",
        "saltLick.parsed",
        "achievements.parsed",
        "dungeons.parsed",
        "divinity.blessings",
        "cards.core",
        "rift.infiniteStars",
        "breeding.shinies",
        "worship.core",
        "summoning.core",
        "guild.parsed",
        "goldenFood.core",
        "upgradeVault.core",
        "skilling.allSkillExperienceBonuses",
        "capacity.core",
    ],
    run: (anvilWrapper, deps) => {
        const alchemy = deps.get("alchemy.tomeBubbles");
        const stampData = deps.get("stamps.settled") as Stamp[][];
        const players = deps.get("players.starSignMeritocracy") as Player[];
        const statues = deps.get("statues.core") as PlayerStatues[];
        const shrines = deps.get("shrines.core") as Shrine[];
        const prayers = deps.get("prayers.core") as Prayer[];
        const saltLick = deps.get("saltLick.parsed");
        const achievementsInfo = deps.get("achievements.parsed") as Achievement[];
        const dungeonsData = deps.get("dungeons.parsed");
        const divinity = deps.get("divinity.blessings") as Divinity;
        const cards = deps.get("cards.core") as Card[];
        const rift = deps.get("rift.infiniteStars");
        const breeding = deps.get("breeding.shinies") as Breeding;
        const worship = deps.get("worship.core") as Worship;
        const summoning = deps.get("summoning.core") as Summoning;
        const guild = deps.get("guild.parsed") as Guild;
        const goldenFood = deps.get("goldenFood.core") as GoldenFood;
        const upgradeVault = deps.get("upgradeVault.core");
        const skilling = deps.get("skilling.allSkillExperienceBonuses");
        const capacity = deps.get("capacity.core");

        const skillMastery = rift.bonuses.find(bonus => bonus.name == "Skill Mastery") as SkillMastery;
        let maestro: Player | undefined;
        // The last Maestro or its advanced class in character order supplies the Left Hand bonus.
        for (const player of players) {
            if (player.classId >= ClassIndex.Maestro && player.classId <= ClassIndex.Infinilyte) {
                maestro = player;
            }
        }
        const leftHand = maestro?.getTalent(42);
        const leftHandBonus = leftHand ? leftHand.getBonusAtLevel(leftHand.pointsSpent) : 0;
        const enhancedLeftHand = players.some(player => player.getTalentBonus(49) >= 25);

        players.forEach(player => {
            const playerAnvil = anvilWrapper.playerAnvils[player.playerID];
            playerAnvil.pointsFromSmithing = player.skills.get(SkillsIndex.Smithing)!.level;
            const acme = player.getTalent(281);
            playerAnvil.pointsFromAcme = (acme?.pointsSpent ?? 0)
                + player.getTalentBonusAtInputs(281, player.finalTalentInputs) * Math.floor(playerAnvil.pointsFromSmithing / 10);

            // Get anvilnomics discount.
            playerAnvil.costDiscount = alchemy.getBonusForPlayer(player, CauldronIndex.Quicc, AlchemyConst.Anvilnomics);

            // Speed math
            const anvilZoomerBonus = stampData[1][2].getBonusForPlayer(player);
            const blackSmithBox = player.postOffice[PostOfficeConst.BlacksmithBoxIndex];
            const postOfficeBonus = blackSmithBox.level > 0 ? blackSmithBox.bonuses[1].getBonus(blackSmithBox.level, 1) : 0;
            const activeHammer = player.activeBubbles.find(bubble => bubble.name == "Hammer Hammer");
            const hammerHammerBonus = activeHammer ? alchemy.getBonusForPlayer(player, CauldronIndex.Quicc, activeHammer.bubbleIndex) : 0;
            const anvilStatueBonus = statues[player.playerID].statues[StatueConst.AnvilIndex].getBonus(player);
            const starSignBonus = player.starSigns.reduce((sum, sign) => sum += sign.getBonus("Speed in Town"), 0);
            const talentTownSpeedBonus = player.talents.find(x => x.skillIndex == 269)?.getBonus() ?? 0;
            playerAnvil.setSpeed(player.stats.agility, anvilZoomerBonus, postOfficeBonus, hammerHammerBonus, anvilStatueBonus, starSignBonus, talentTownSpeedBonus, upgradeVault.getBonusForId(24));

            // XP Math
            const saltLickBonus = saltLick.getBonus(3);
            const dungeonBonus = (dungeonsData.passives.get(PassiveType.Flurbo) ?? [])[2]?.getBonus() ?? 0; // Lava is looking at the wrong bonus.
            const allSkillXP = skilling.getAllSkillXP(player, players, shrines, statues[player.playerID], prayers, saltLickBonus, dungeonBonus, divinity, cards, achievementsInfo, skillMastery, breeding, worship, guild, summoning, goldenFood);
            let mmanBonus = 0;
            if (maestro) {
                if (maestro.playerID === player.playerID) {
                    mmanBonus = enhancedLeftHand ? 2 * leftHandBonus : 0;
                }
                else if (playerAnvil.pointsFromSmithing < maestro.skills.get(SkillsIndex.Smithing)!.level) {
                    // Left Hand compares skill levels and uses only the source's allocated talent points.
                    mmanBonus = leftHandBonus;
                }
            }
            const riftBonus = skillMastery.getSkillBonus(SkillsIndex.Smithing, 0);
            const xpMulti = playerAnvil.getXPMulti(player, allSkillXP, mmanBonus, riftBonus, getStampBonusForKey(stampData, "SmithExp", player), cards);
            playerAnvil.setXP(xpMulti);

            // Capacity
            const playerCapacity = capacity.players[player.playerID];
            playerAnvil.setCapacity(playerCapacity?.bags.find(x => x.name == "bCraft")?.maxCarry ?? 0);

            playerAnvil.production.forEach(anvilProduct => {
                anvilProduct.futureProduction = Math.min(Math.round(anvilProduct.currentAmount + ((anvilProduct.currentProgress + (player.afkFor * playerAnvil.anvilSpeed / 3600)) / anvilProduct.data.time) * (anvilProduct.hammers ?? 0)), playerAnvil.productCapacity);
                anvilProduct.percentOfCap = Math.round(anvilProduct.futureProduction / playerAnvil.productCapacity * 100);
                anvilProduct.timeTillCap = ((playerAnvil.productCapacity - anvilProduct.futureProduction) / (playerAnvil.anvilSpeed / 3600 / anvilProduct.data.time * (anvilProduct.hammers ?? 0)));
            });
        });

        anvilWrapper.production.forEach((anvilProduct, index) => {
            anvilProduct.totalProduced = Object.entries(anvilWrapper.playerAnvils).reduce((sum, [_, anvil]) => sum += anvil.production[index].totalProduced, 0);
            anvilProduct.totalSpeed = Object.entries(anvilWrapper.playerAnvils).reduce((sum, [_, anvil]) =>
                sum += anvil.production[index].hammers > 0 ? anvil.anvilSpeed * anvil.production[index].hammers : 0
                , 0);
        });

        return anvilWrapper;
    },
});
