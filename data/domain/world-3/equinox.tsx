import { nFormatter } from "../../utility";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
  baseContributor,
  createStatBreakdown,
  multiplierContributor,
  percentContributor,
  type StatBreakdown,
} from "../base/statBreakdown";
import { initDreamChallengeRepo } from "../data/DreamChallengeRepo";
import { initDreamUpgradeRepo } from "../data/DreamUpgradeRepo";
import { Item } from "../items";
import { DreamChallengeModel } from "../model/dreamChallengeModel";
import { DreamUpgradeModel } from "../model/dreamUpgradeModel";
import { ImageData } from "../imageData";
import { getCompanionActiveBonus } from "../companions";

class Challenge {
  complete: boolean = false;
  progress: number = 0;
  constructor(
    public index: number,
    public data: DreamChallengeModel,
  ) {}

  getValue = (): number => {
    return this.complete ? 1 : 0;
  };

  getBonus = (): number => {
    if (!this.complete || this.data.bonusValue == undefined) {
      return 0;
    }

    return this.data.bonusValue;
  };
}

class Upgrade {
  unlocked: boolean = false;
  level: number = 0;
  maxLevel: number = 0;
  bonusLevelFromSummoningWinner24: number = 0;
  bonusLevelFromSuperBit35: number = 0;

  constructor(
    public index: number,
    public data: DreamUpgradeModel,
  ) {}

  setMaxLevel = (challanges: Challenge[]): void => {
    switch (this.index) {
      case 3: {
        this.maxLevel = Math.round(
          this.data.x1 + 3 * challanges[6].getValue() + 4 * challanges[15].getValue(),
        );
        break;
      }
      case 4: {
        this.maxLevel = Math.round(
          this.data.x1 +
            this.bonusLevelFromSummoningWinner24 +
            this.bonusLevelFromSuperBit35 +
            5 * challanges[12].getValue() +
            10 * challanges[18].getValue() +
            10 * (challanges[34]?.getValue() ?? 0),
        );
        break;
      }
      case 5: {
        this.maxLevel = Math.round(
          this.data.x1 +
            this.bonusLevelFromSummoningWinner24 +
            this.bonusLevelFromSuperBit35 +
            5 * (challanges[32]?.getValue() ?? 0),
        );
        break;
      }
      case 7: {
        this.maxLevel = Math.round(
          this.data.x1 + this.bonusLevelFromSummoningWinner24 + this.bonusLevelFromSuperBit35,
        );
        break;
      }
      case 8: {
        this.maxLevel = Math.round(
          this.data.x1 +
            this.bonusLevelFromSummoningWinner24 +
            this.bonusLevelFromSuperBit35 +
            5 * challanges[21].getValue() +
            10 * challanges[26].getValue(),
        );
        break;
      }
      case 9: {
        this.maxLevel = Math.round(
          this.data.x1 +
            this.bonusLevelFromSummoningWinner24 +
            this.bonusLevelFromSuperBit35 +
            4 * challanges[25].getValue(),
        );
        break;
      }
      case 10: {
        this.maxLevel = Math.round(
          this.data.x1 +
            this.bonusLevelFromSummoningWinner24 +
            this.bonusLevelFromSuperBit35 +
            4 * (challanges[30]?.getValue() ?? 0),
        );
        break;
      }
      case 11: {
        this.maxLevel = Math.round(
          this.data.x1 +
            this.bonusLevelFromSummoningWinner24 +
            this.bonusLevelFromSuperBit35 +
            15 * (challanges[35]?.getValue() ?? 0),
        );
        break;
      }
      default: {
        this.maxLevel = Math.round(this.data.x1);
        break;
      }
    }
  };

  getDescription = () => {
    return this.data.upgrade.split("@")[0];
  };

  getBonusText = () => {
    const bonusValue = this.getBonus();
    // If it's a bonus we don't care about, just empty string is fine.
    if (bonusValue == -1) {
      return "";
    }

    const descSplit = this.data.upgrade.split("@   @ ");
    // This shouldn't happen but might as well be safe.
    if (descSplit.length < 2) {
      return "";
    }

    const bonusText = descSplit[1];
    // Handle this case by case, it's easier to read then finding a complicated catch-all.
    // Food Lust is unique as always, so has it's own override in the class below.
    if (bonusText.includes("Total Bonus:  ")) {
      // note the double space
      return bonusText.replace("Total Bonus:  ", `Total Bonus: ${bonusValue} `);
    }

    if (bonusText.includes("Total Bonus: %")) {
      return bonusText.replace("Total Bonus: %", `Total Bonus: ${bonusValue}%`);
    }

    // again a safety fallback.
    return "";
  };

  getBonus = () => this.getBonusAtLevel(this.level);

  getBonusAtLevel = (level: number) => {
    // This is pretty ugly as a hardcoded list but there's not much I can do if the source data is bad.
    // Also I rather put all the "math" here instead of splattered across the repo.
    switch (this.index) {
      case 0:
      case 1:
      case 2:
        return -1;
      case 3:
        return 9 * level; // Reinvested liquid
      case 4:
        return 10 * level; // dmg
      case 5:
        return 1 * level; // tower dmg every second
      case 6:
        return 1 * level; // lab px
      case 7:
        return 1 * level; // nugget size
      case 8:
        return 5 * level; // drop rate
      // case 9: This one is a special one, so has it's own class
      case 10:
        return 1 * level; // talent levels
      case 11:
        return 1 * level; // Votes bonuses boost
      case 12:
        return this.data.x2 * level;
      default:
        return -1;
    }
  };
}

export const isFoodLust = (x: Upgrade): x is FoodLust => "bossesKilled" in x;

export class FoodLust extends Upgrade {
  bossesKilled: number = 0; // Stored at optionslist [193]
  challange33completed: boolean = false;

  override getBonus = () => {
    if (this.level == 0 || this.bossesKilled == 0) {
      return 1;
    }
    return Math.max(
      0.01,
      Math.pow(this.challange33completed ? 0.58 : 0.8, Math.min(this.bossesKilled, this.level)),
    );
  };

  isCapped = () => {
    if (this.level == 0 || this.bossesKilled == 0) {
      return false;
    }

    return this.bossesKilled >= this.level;
  };

  override getDescription = () => {
    return this.data.upgrade
      .split("@")[0]
      .replace("Stacks up to  times", `Stacks up to ${this.level} times`)
      .replace("-20%", this.challange33completed ? "-42%" : "-20%");
  };

  override getBonusText = () => {
    const bonusValue = this.getBonus();
    const extraText = this.isCapped() ? `Max discount` : `${this.bossesKilled} bosses killed`;
    return `Meal Cost: ${nFormatter(bonusValue * 100)}% (${extraText})`;
  };
}

export const isMetalDetector = (x: Upgrade): x is MetalDetector => "nuggetsDugSinceBestNugget" in x;

export class MetalDetector extends Upgrade {
  nuggetsDugSinceBestNugget: number = 0; // Stored at optionslist [192]

  getTotalBonus = () => {
    return 1 + (this.getBonus() * this.nuggetsDugSinceBestNugget) / 100;
  };

  override getBonusText = () => {
    const bonusValue = this.getBonus();
    const totaBonusValue = this.getTotalBonus();
    return `Total Bonus: x${nFormatter(totaBonusValue)} Nug Size (${bonusValue}% per small nug)`;
  };
}

export interface Bar {
  current: number;
  max: number;
  rate: number;
  rateBreakdown: StatBreakdown;
  percentageOfCap: number;
  timeToFull: number;
}

const createEmptyEquinoxBarRateBreakdown = (): StatBreakdown => createStatBreakdown({
  id: "equinox.barRate",
  name: "Equinox Fill Rate",
  format: "ratePerHour",
  suffix: " / hr",
  pools: [],
});

export class Equinox extends Domain {
  challenges: Challenge[] = [];
  upgrades: Upgrade[] = [];
  bar: Bar = {
    current: 0,
    max: 0,
    percentageOfCap: 0,
    rate: 0,
    rateBreakdown: createEmptyEquinoxBarRateBreakdown(),
    timeToFull: 0,
  };

  numberOfActiveChallenges: number = 0;
  activeChallenges: Challenge[] = [];

  getResearchExpBonus = (): number => {
    return this.upgrades.find(upgrade => upgrade.index === 12)!.getBonus();
  };

  getRawKeys(): RawData[] {
    return [
      { key: "WeeklyBoss", perPlayer: false, default: {} },
      { key: "Dream", perPlayer: false, default: [] },
    ];
  }

  init(_allItems: Item[], _charCount: number) {
    this.challenges = initDreamChallengeRepo().map(
      (challenge) => new Challenge(challenge.index, challenge.data),
    );
    this.upgrades = initDreamUpgradeRepo().map((upgrade) => {
      switch (upgrade.index) {
        case 9:
          return new FoodLust(upgrade.index, upgrade.data);
        case 7:
          return new MetalDetector(upgrade.index, upgrade.data);
        default:
          return new Upgrade(upgrade.index, upgrade.data);
      }
    });
    this.upgrades = this.upgrades.filter((upgrade) => upgrade.data.upgrade != "Huh...");
    return this;
  }

  parse(data: Map<string, any>): void {
    const equinox = data.get(this.getDataKey()) as Equinox;
    const weeklyBoss = data.get("WeeklyBoss") as Record<string, number>;
    const dreamData = data.get("Dream") as number[];
    const optionList = data.get("OptLacc") as number[];

    // Old accounts won't have these keys, so exit early.
    if (!weeklyBoss || !dreamData) {
      return;
    }

    equinox.challenges.forEach((challenge) => {
      const savedProgress = weeklyBoss[`d_${challenge.index}`] ?? 0;
      challenge.complete = savedProgress == -1;
      challenge.progress = challenge.complete ? 0 : savedProgress;
    });

    const upgradesUnlocked = [0, 2, 5, 7, 10, 13, 17, 20, 23, 28, 31].reduce(
      (sum, challengeIndex) => {
        return (sum += (equinox.challenges[challengeIndex]?.complete ?? false) ? 1 : 0);
      },
      1,
    );

    equinox.upgrades.forEach((upgrade) => {
      upgrade.unlocked = upgrade.index < upgradesUnlocked;
      upgrade.level = Number(dreamData[upgrade.index + 2] ?? 0);
      upgrade.setMaxLevel(equinox.challenges);
    });

    equinox.bar.current = dreamData[0];

    const totalUpgradeLevels = equinox.upgrades.reduce((sum, upgrade) => (sum += upgrade.level), 0);
    equinox.bar.max = Math.round(
      (120 + 40 * totalUpgradeLevels) * Math.pow(1.02, totalUpgradeLevels),
    );

    equinox.numberOfActiveChallenges = Math.round(Math.min(5, dreamData[2]));
    equinox.activeChallenges = equinox.challenges
      .filter((challenge) => !challenge.complete)
      .slice(0, this.numberOfActiveChallenges);

    (equinox.upgrades[9] as FoodLust).bossesKilled = optionList[193];
    (equinox.upgrades[9] as FoodLust).challange33completed =
      equinox.challenges[30]?.complete ?? false;
    (equinox.upgrades[7] as MetalDetector).nuggetsDugSinceBestNugget = optionList[192];
  }

  getChallengeBonus = (index: number): number => {
    return this.challenges.find((challenge) => challenge.index === index)?.getBonus() ?? 0;
  };

  static cloudImageData = (): ImageData => {
    return {
      location: "Dream_Cloud",
      height: 125,
      width: 205,
    };
  };
}

declare module "../pipeline/capabilities" {
  interface DomainRegistry {
    equinox: Equinox;
  }

  interface CapabilityMap {
    "equinox.core": Equinox;
  }
}

export const equinoxCoreStep = defineStep({
  id: "equinox.core",
  owner: "equinox",
  requires: [
    "gaming.core",
    "summoning.core",
    "account.parsed",
    "alchemy.tomeBubbles",
    "votes.core",
    "companions.parsed",
    "hole.core",
    "arcade.bonuses",
    "emperor.core",
    "tesseract.core",
    "research.core",
    "tome.bonuses",
    "eventShop.parsed",
    "legendTalents.core",
    "royalArmory.parsed",
    "oreMunchers.parsed",
  ],
  run: (equinox, deps, context) => {
    const alchemy = deps.get("alchemy.tomeBubbles");
    const votes = deps.get("votes.core");
    const companions = deps.get("companions.parsed");
    const hole = deps.get("hole.core");
    const optionList = context.optionListAccount;
    const arcade = deps.get("arcade.bonuses");
    const emperor = deps.get("emperor.core");
    const tesseract = deps.get("tesseract.core");
    const researchGrid = deps.get("research.core");
    const tome = deps.get("tome.bonuses");
    const eventShop = deps.get("eventShop.parsed");
    const legendTalents = deps.get("legendTalents.core");
    const royalArmory = deps.get("royalArmory.parsed");
    const oreMunchers = deps.get("oreMunchers.parsed");
    const gaming = deps.get("gaming.core");
    const summoning = deps.get("summoning.core");
    const account = deps.get("account.parsed");

    // Apply Superbit 35 and Summoning winner bonus 24 to upgrade max levels.
    const superbit35MaxLevelBoost = gaming.isSuperbitPurchased(35) ? 10 : 0;
    const summoningWinner24MaxLevelBoost = summoning.getSummoningWinnerBonusFromIndex(24);
    equinox.upgrades.forEach((upgrade) => {
      upgrade.bonusLevelFromSuperBit35 = superbit35MaxLevelBoost;
      upgrade.bonusLevelFromSummoningWinner24 = summoningWinner24MaxLevelBoost;
      upgrade.setMaxLevel(equinox.challenges);
    });

    const hasBundle = account.hasEquinoxBundle;
    const baseMultiplier = hasBundle ? 90 : 60;
    const vialBonus = alchemy.getVialBonusForKey("EqBar");
    const vote32Bonus = votes.getCurrentBonus(32);
    const companion15Bonus = getCompanionActiveBonus(companions, 15);
    const cosmo26Bonus =
      hole.majiks.IdleonUpgrades.find((upgrade) => upgrade.index == 26)!.getBonus();
    const eventShop3Bonus = eventShop.isBonusOwned(3) ? 1 : 0;
    const legendTalent35Bonus = legendTalents.getBonusFromIndex(35);
    const option320Bonus = Number(optionList[320] ?? 0);
    const arcade41Bonus = arcade.getBonus(41);
    const emperor5Bonus = emperor.getEffectiveBonus(5);
    const tesseract37Bonus = tesseract.getUpgradeBonus(37);
    const researchGrid86Bonus = researchGrid.getBonusForId(86);
    const royalArmory76Bonus = royalArmory.getUpgradeBonus(76);
    const oreMunch03Bonus = oreMunchers.getUpgradeBonus(0, 3);

    const multiplicativeCloudChallengeIndexes = [45, 49, 52, 59, 67];
    const additiveCloudChallengeIndexes = [
      3, 9, 14, 19, 22, 24, 29, 38, 40, 44, 46, 48, 51, 54, 56, 57, 60, 62, 63, 65, 68, 74,
    ];
    const companion15 = companions.find((c) => c.id === 15)!;
    const MULTI = { id: "multipliers", label: "Multipliers" } as const;

    equinox.bar.rateBreakdown = createStatBreakdown({
      id: "equinox.barRate",
      name: "Equinox Fill Rate",
      format: "ratePerHour",
      suffix: " / hr",
      pools: [
        {
          id: "equinox.base",
          label: "Base",
          kind: "base",
          contributors: [
            baseContributor("equinox.baseRate", hasBundle ? "Base Rate (Equinox Bundle)" : "Base Rate", baseMultiplier, {
              sourceDomain: hasBundle ? "bundles" : "equinox",
              maxed: hasBundle,
            }),
          ],
        },
        {
          id: "equinox.multipliers",
          label: "Multipliers",
          displayGroup: MULTI,
          kind: "multiply",
          contributors: [
            multiplierContributor("equinox.votes32", "Weekly Ballot — Equinox Fill Rate", 1 + vote32Bonus / 100, { sourceDomain: "votes" }),
            multiplierContributor("equinox.research86", "Research Grid — Equinox Fill Rate", 1 + researchGrid86Bonus / 100, { sourceDomain: "research" }),
            multiplierContributor("equinox.tomeEpilogue8", "Tome Epilogue — Equinox Fill Rate", 1 + tome.getEpilogueBonus(8) / 100, { sourceDomain: "tome" }),
            multiplierContributor("equinox.companion15", `Companion — ${companion15.name}`, 1 + companion15Bonus, { sourceDomain: "companions" }),
            multiplierContributor("equinox.cosmo26", "Hole Majik — Equinox Fill Rate", 1 + cosmo26Bonus / 100, { sourceDomain: "hole" }),
            multiplierContributor("equinox.eventShop3", "Event Shop — Equinox Fill Rate", 1 + 0.5 * eventShop3Bonus, { sourceDomain: "eventShop" }),
            multiplierContributor("equinox.legend35", "Legend Talent — Equinox Fill Rate", 1 + legendTalent35Bonus / 100, { sourceDomain: "legendTalents" }),
            multiplierContributor("equinox.dreamBoost", "Equinox — Dream Fill Boost", 1 + option320Bonus / 10, { sourceDomain: "equinox" }),
            multiplierContributor("equinox.tesseract37", "Tesseract — Equinox Fill Rate", 1 + tesseract37Bonus / 100, { sourceDomain: "tesseract" }),
            multiplierContributor("equinox.royalArmory76", "Royal Armory — Equinox Fill Rate", 1 + royalArmory76Bonus / 100, { sourceDomain: "royalArmory" }),
            multiplierContributor("equinox.oreMunch03", `Ore Munchers — ${oreMunchers.munchers[0].upgrades[3].data.name}`, 1 + oreMunch03Bonus / 100, { sourceDomain: "oreMunchers" }),
          ],
        },
        {
          id: "equinox.cloudMultipliers",
          label: "Dream Cloud Multipliers",
          displayGroup: MULTI,
          kind: "multiply",
          subPools: [
            {
              id: "equinox.cloudMultiBase",
              label: "Base",
              kind: "base",
              contributors: [baseContributor("equinox.cloudMultiBase1", "Base", 1)],
            },
            {
              id: "equinox.cloudMultiFactors",
              label: "Dream Clouds",
              displayGroup: MULTI,
              kind: "multiply",
              contributors: multiplicativeCloudChallengeIndexes.map((challengeIndex) => {
                const challenge = equinox.challenges.find((c) => c.index === challengeIndex)!;
                return multiplierContributor(
                  `equinox.cloudMulti.${challengeIndex}`,
                  `Dream Cloud ${challengeIndex + 1} — ${challenge.data.challenge}`,
                  1 + equinox.getChallengeBonus(challengeIndex) / 100,
                  { sourceDomain: "equinox" },
                );
              }),
            },
          ],
          contributors: [],
        },
        {
          id: "equinox.additive",
          label: "Additive Bonuses",
          kind: "addPercent",
          percentMode: "factor",
          contributors: [
            percentContributor("equinox.vial", "Alchemy Vial — Equinox Fill Rate", vialBonus, { sourceDomain: "alchemy" }),
            ...additiveCloudChallengeIndexes.map((challengeIndex) => {
              const challenge = equinox.challenges.find((c) => c.index === challengeIndex)!;
              return percentContributor(
                `equinox.cloudAdd.${challengeIndex}`,
                `Dream Cloud ${challengeIndex + 1} — ${challenge.data.challenge}`,
                equinox.getChallengeBonus(challengeIndex),
                { sourceDomain: "equinox" },
              );
            }),
            percentContributor("equinox.arcade41", "Arcade — Equinox Fill Rate", arcade41Bonus, { sourceDomain: "arcade" }),
            percentContributor("equinox.emperor5", "Emperor Showdown — Equinox Fill Rate", emperor5Bonus, { sourceDomain: "emperor" }),
          ],
        },
      ],
    });
    equinox.bar.rate = equinox.bar.rateBreakdown.value;

    const hoursSinceUpdate = Math.max(0, context.nowMs - context.lastUpdatedMs) / 1000 / 3600;
    // calculate how much bar would have filled based on last updated time.
    const futureFilled = hoursSinceUpdate * equinox.bar.rate;
    equinox.bar.current = Math.min(equinox.bar.max, equinox.bar.current + futureFilled);
    equinox.bar.percentageOfCap = Math.round((equinox.bar.current * 100) / equinox.bar.max);
    equinox.bar.timeToFull = (equinox.bar.max - equinox.bar.current) / (equinox.bar.rate / 3600);

    return equinox;
  },
});
