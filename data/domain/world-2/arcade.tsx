import { lavaFunc, nFormatter, range } from "../../utility"
import { Achievement } from "../achievements";
import { Alchemy } from "./alchemy/alchemy";
import { Domain, RawData } from "../base/domain";
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "../base/statBreakdown";
import { Bribe } from "../world-1/bribes";
import { initArcadeBonusRepo } from "../data/ArcadeBonusRepo";
import { ImageData } from "../imageData";
import { Item } from "../items";
import { ArcadeBonusModel } from "../model/arcadeBonusModel";
import { Stamp, getStampBonusForKey } from "../world-1/stamps";
import { TaskBoard } from "../tasks";
import { type Companion, getCompanionActiveBonus } from "../companions";
import type { Tesseract } from "../tesseract";
import type { Gaming } from "../world-5/gaming";
import type { Farming } from "../world-6/farming";
import type { CoralKid } from "../world-7/coralKid";

export const ARCADE_MAX_LEVEL: number = 100
const achivementsWithBallBonus: number[][] = [
    [40, 3],
    [46, 1],
    [47, 1],
    [49, 1],
    [54, 1],
    [76, 2],
    [77, 1],
    [80, 3],
    [83, 2],
    [98, 2],
    [103, 2],
    [115, 3],
    [116, 1],
    [140, 1],
    [146, 2],
    [151, 2],
    [154, 1],
    [160, 3],
    [171, 4],
    [213, 3],
    [227, 2],
    [229, 2],
    [232, 2],
    [234, 2]
]

export class ArcadeBonus {
    effect: string
    x1: number
    x2: number
    func: string
    type: string
    lvlUpText: string

    level: number = 0;
    companion27Bonus: number = 0;

    constructor(public index: number, data: ArcadeBonusModel) {
        this.effect = data.effect;
        this.x1 = data.x1;
        this.x2 = data.x2;
        this.func = data.func;
        this.type = data.type;
        this.lvlUpText = data.lvlUpText;
    }

    getBonus = (round: boolean = false, level: number = this.level) => {
        let multiplier = 1;

        if (level === 101) {
            multiplier *= 2;
        } else if (level === 102) {
            multiplier *= 6;
        }

        // The game requires an active bonus exactly equal to 1; evolved 1.5 is deliberately excluded.
        if (this.companion27Bonus === 1) {
            multiplier *= 2;
        }

        const baseBonus = lavaFunc(this.func, level, this.x1, this.x2, false);
        const finalBonus = baseBonus * multiplier;
        return round ? parseFloat(nFormatter(finalBonus)) : finalBonus;
    }

    getBonusText = (_: boolean = true) => {
        return this.effect.replace(/{/, this.getBonus(true, this.level).toString());
    }

    getImageData = (): ImageData => {
        return {
            location: `PachiShopICON${this.index}`,
            width: 62,
            height: 62
        }
    }

    getCost = (stampBonus: number = 0, level: number = this.level) => {
        const stampMath = Math.max(0.6, 1 - stampBonus / 100);
        return Math.round(stampMath * (5 + (3 * level + Math.pow(level, 1.3))));
    }

    getCostToMax = (stampBonus: number = 0) => {
        let totalCost = 0;
        range((this.level ?? 0), ARCADE_MAX_LEVEL).forEach((level, _) => {
            totalCost += this.getCost(stampBonus, level);
        });

        return totalCost;
    }
}

export interface ArcadeGoldBallGainSources {
    goldenYellowPercent: number;
    arcadeShopPercent: number;
    spheresOfGoldPercent: number;
    goldFigleafPercent: number;
    ballthezarPercent: number;
    hedgehogPercent: number;
    eventMultiplier: number;
}

export class Arcade extends Domain {
    bonuses: ArcadeBonus[] = [];
    balls: number = 0;
    goldBalls: number = 0;
    cosmicBalls: number = 0;

    // Computed

    secondsPerBall: number = 0;
    maxClaimTime: number = 0;
    ballsToClaim: number = 0;
    maxBalls: number = 0;
    private goldBallGainSources: ArcadeGoldBallGainSources = {
        goldenYellowPercent: 0,
        arcadeShopPercent: 0,
        spheresOfGoldPercent: 0,
        goldFigleafPercent: 0,
        ballthezarPercent: 0,
        hedgehogPercent: 0,
        eventMultiplier: 1,
    };

    updateGoldBallGainInputs(
        goldenYellowBonus: number,
        spheresOfGoldBonus: number,
        goldFigleafBonus: number,
        coralKidFirstUpgradeLevel: number,
        activeKingDootBonus: number,
        hedgehogBonus: number,
        eventBonusPercent: number,
    ): void {
        this.goldBallGainSources = {
            goldenYellowPercent: goldenYellowBonus,
            arcadeShopPercent: this.bonuses[39].getBonus(),
            spheresOfGoldPercent: spheresOfGoldBonus,
            goldFigleafPercent: goldFigleafBonus,
            ballthezarPercent: 50 * Math.min(1, coralKidFirstUpgradeLevel * activeKingDootBonus),
            hedgehogPercent: hedgehogBonus,
            eventMultiplier: 1 + eventBonusPercent / 100,
        };
    }

    /** Account contributions use percentage points. The event uses a separate factor. */
    getGoldBallGainSources(): Readonly<ArcadeGoldBallGainSources> {
        return this.goldBallGainSources;
    }

    /** Builds the verified Arcade Gold Ball multiplier breakdown. */
    getGoldBallGainBreakdown(): StatBreakdown {
        const sources = this.goldBallGainSources;
        return createStatBreakdown({
            id: "arcade.goldBallGain",
            name: "Arcade Gold Ball Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: [
                {
                    id: "arcade.gold.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("arcade.gold.base1", "Base", 1, { maxed: true })],
                },
                {
                    id: "arcade.gold.additive",
                    label: "Additive Bonuses",
                    kind: "addPercent",
                    percentMode: "factor",
                    reductionOrder: "right",
                    contributors: [
                        percentContributor("arcade.gold.goldenYellow", "Gaming Palette — Golden Yellow", sources.goldenYellowPercent, { sourceDomain: "gaming" }),
                        percentContributor("arcade.gold.arcadeShop", "Arcade Shop — Gold Ball Bonus", sources.arcadeShopPercent, { sourceDomain: "arcade" }),
                        percentContributor("arcade.gold.spheresOfGold", "Tesseract — Spheres of Gold", sources.spheresOfGoldPercent, { sourceDomain: "tesseract" }),
                        percentContributor("arcade.gold.goldFigleaf", "Farming Exotic Market — Gold Figleaf", sources.goldFigleafPercent, { sourceDomain: "farming" }),
                        percentContributor("arcade.gold.ballthezar", "Coral Kid & King Doot — Ballthezar", sources.ballthezarPercent, { sourceDomain: "coralKid" }),
                        percentContributor("arcade.gold.hedgehog", "Companion — Hedgehog", sources.hedgehogPercent, { sourceDomain: "companions" }),
                    ],
                },
                {
                    id: "arcade.gold.event",
                    label: "Event Multiplier",
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("arcade.gold.event", "Server Event — Gold Ball Boost", sources.eventMultiplier, { sourceDomain: "account" }),
                    ],
                },
            ],
        });
    }

    /** Return the ordinary reward multiplier. The event does not apply to jackpots. */
    getGoldBallGainMultiplier(): number {
        return this.getGoldBallGainBreakdown().value;
    }

    setMaxClaimTime = (stampBonus: number = 0) => {
        this.maxClaimTime = Math.ceil(3600 * (48 + Math.min(10, stampBonus)));
    }

    getBallBonus = (achivements: Achievement[], ballVialBonus: number = 0, meritLevel: number = 0, stampBonus: number = 0) => {
        let totalBonus = 0;
        achivementsWithBallBonus.forEach(achi => {
            if (achi[0] < achivements.length) {
                if (achivements[achi[0]].completed) {
                    totalBonus += achi[1];
                }
            }
        });

        return totalBonus + ballVialBonus + (5 * meritLevel + Math.min(50, stampBonus));
    }

    setSecondsPerBall = (achivements: Achievement[], ballVialBonus: number = 0, meritLevel: number = 0, stampBonus: number = 0, bribeBonus: number = 0) => {
        this.secondsPerBall = Math.max(
            4000 / (1 + (this.getBallBonus(achivements, ballVialBonus, meritLevel, stampBonus) + bribeBonus) / 100),
            1800);
    }

    static silverBallImageData = (): ImageData => {
        return {
            location: 'PachAcc',
            width: 36,
            height: 36
        }
    }

    getRawKeys(): RawData[] {
        return [
            { key: "ArcadeUpg", perPlayer: false, default: [] }
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        const bonusRepo = initArcadeBonusRepo();
        this.bonuses = bonusRepo.map((bonus => new ArcadeBonus(bonus.index, bonus.data)))
        return this;
    }

    parse(data: Map<string, any>): void {
        const arcade = data.get(this.getDataKey()) as Arcade;
        const bonusArray = data.get("ArcadeUpg") as number[];
        const optionList = data.get("OptLacc") as number[];

        arcade.goldBallGainSources = {
            goldenYellowPercent: 0,
            arcadeShopPercent: 0,
            spheresOfGoldPercent: 0,
            goldFigleafPercent: 0,
            ballthezarPercent: 0,
            hedgehogPercent: 0,
            eventMultiplier: 1,
        };

        bonusArray.forEach((level, index) => {
            if (index < arcade.bonuses.length) {
                arcade.bonuses[index].level = level;
            }
        });

        arcade.balls = optionList[74] as number || 0;
        arcade.goldBalls = optionList[75] as number || 0;
        arcade.cosmicBalls = optionList[324] as number || 0;
    }
}

export const updateArcade = (data: Map<string, any>) => {
    const arcade = data.get("arcade") as Arcade;
    const timeAway = data.get("timeAway") as { [k: string]: number };
    const alchemyData = data.get("alchemy") as Alchemy;
    const stampData = data.get("stamps") as Stamp[][];
    const achievementData = data.get("achievements") as Achievement[];
    const taskboardData = data.get("taskboard") as TaskBoard;
    const bribeData = data.get("bribes") as Bribe[];
    const gaming = data.get("gaming") as Gaming;
    const tesseract = data.get("tesseract") as Tesseract;
    const farming = data.get("farming") as Farming;
    const coralKid = data.get("coralKid") as CoralKid;
    const companions = data.get("companions") as Companion[];
    const serverVars = data.get("servervars") as Record<string, unknown>;

    arcade.updateGoldBallGainInputs(
        gaming.getPaletteBonus(15),
        tesseract.upgrades[16].getBonus(tesseract.upgrades),
        farming.getExoticMarketBonusValue(57),
        coralKid.coralKidBonuses[0].level,
        getCompanionActiveBonus(companions, 0),
        getCompanionActiveBonus(companions, 36),
        Number(serverVars.ArcGballPCT ?? 0),
    );

    // Balls per Second
    const ballVialBonus = alchemyData?.vials.find(vial => vial.name == "Ball Pickle Jar")?.getBonus() ?? 0;
    const ballMeritLevel = taskboardData?.merits.find(merit => merit.descLine1.includes("arcade ball gain rate"))?.level ?? 0;
    const stampBonus = stampData.flatMap(stamp => stamp).find(stamp => stamp.raw_name == "StampC4")?.getBonus() ?? 0;
    const bribeBonus = bribeData[14].getBonus();
    arcade.setSecondsPerBall(achievementData, ballVialBonus, ballMeritLevel, stampBonus, bribeBonus);

    // Max Claim time
    const claimStampBonus = getStampBonusForKey(stampData, "ArcadeTimeMax");
    arcade.setMaxClaimTime(claimStampBonus);

    // Balls available to claim.
    if (timeAway["Arcade"]) { // confirm 'arcade' timer exists
        const time = new Date()
        const gapFromLastSave = (time.getTime() / 1000) - timeAway['GlobalTime'];

        let timeSinceLastClaim = timeAway["GlobalTime"] - timeAway["Arcade"];
        if (gapFromLastSave > 60 * 5) {
            timeSinceLastClaim += gapFromLastSave;
        }

        if (timeSinceLastClaim) {
            arcade.ballsToClaim = Math.floor(Math.min(timeSinceLastClaim, arcade.maxClaimTime) / Math.max(arcade.secondsPerBall, 1800));
        }
    }

    // Max balls
    arcade.maxBalls = Math.floor(arcade.maxClaimTime / arcade.secondsPerBall);
    return arcade;
}
