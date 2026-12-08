import { Domain, RawData } from "../../base/domain";
import { defineStep } from "../../base/pipeline";
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    sumContributors,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../../base/statBreakdown";
import { initRefineryCostRepo } from "../../data/RefineryCostRepo";
import { Item } from "../../items";
import { ComponentModel } from "../../model/componentModel";
import { ConstructionMastery } from "../../world-4/rift";
import { getStampBonusForKey, type Stamp } from "../../world-1/stamps";
import { ClassIndex } from "../../talents";
import { getCompanionActiveBonus } from "../../companions";
import type { Printer } from "./printer";
import { ImageData } from "../../imageData";
import type { Storage } from "../../storage";

// Cap power per cycle before rounding down.
const MAX_POWER_PER_CYCLE = 250000;

const RankToPowerCap = "50 50 200 800 3000 8000 14000 20000 30000 40000 50000 65000 80000 100000 200000 300000 400000 500000 600000 700000 800000 900000 1000000 1000000 1000000 1000000".split(" ");

// if ("CapMulti" == t) return Math.ceil(Math.pow(4, n - 1));
// if ("CycleInitialTime" == t)
// return (
//     (n = 900 * Math.pow(4, Math.floor(n))),
//     (t = b.engine.getGameAttribute("DNSM")),
//     (t = null != d.AlchVials ? t.getReserved("AlchVials") : t.h.AlchVials),
//     (t = null != d.RefSpd ? t.getReserved("RefSpd") : t.h.RefSpd),
//     Math.ceil(n / (1 + (parsenum(t) + C._customBlock_SaltLick(2)) / 100))
// );
// if ("FuelCalc" == t) {
// for (
//     t = b.engine.getGameAttribute("DNSM"),
//         null != d.RefineDN0 ? t.setReserved("RefineDN0", 0) : (t.h.RefineDN0 = 0),
//         t = b.engine.getGameAttribute("DNSM"),
//         null != d.RefineDN1 ? t.setReserved("RefineDN1", 0) : (t.h.RefineDN1 = 0),
//         t = 0;
//     6 > t;

// ) {
//     s = t++;
//     var a = b.engine.getGameAttribute("CustomLists");
//     if ("Blank" != (null != d.RefineryInfo ? a.getReserved("RefineryInfo") : a.h.RefineryInfo)[0 | n][s]) {
//         if (((a = b.engine.getGameAttribute("CustomLists")), -1 != ("" + g.string((null != d.RefineryInfo ? a.getReserved("RefineryInfo") : a.h.RefineryInfo)[0 | n][s])).indexOf("Refinery"))) {
//             a = b.engine.gameAttributes;
//             var A = "SaltySpitoon_" + Math.round(n);
//             null != d.DummyText2 ? a.setReserved("DummyText2", A) : (a.h.DummyText2 = A);
//         }
//         (a = b.engine.getGameAttribute("DNSM")), (A = b.engine.getGameAttribute("PixelHelperActor")[5].getValue("ActorEvents_232", "_JustStorageOWNED"));
//         var r = b.engine.getGameAttribute("CustomLists");
//         (r = "" + g.string((null != d.RefineryInfo ? r.getReserved("RefineryInfo") : r.h.RefineryInfo)[0 | n][s])),
//             (A = parsenum(A) = null != d[r] ? A.getReserved(r) : A.h[r]),
//             (r = b.engine.getGameAttribute("Refinery")[(3 + n) | 0][1]),
//             (r = C._customBlock_Refinery("CostsMulti", parsenum(r)));
//         var i = b.engine.getGameAttribute("CustomLists");
//         (i = (null != d.RefineryInfo ? i.getReserved("RefineryInfo") : i.h.RefineryInfo)[0 | n][s + 6]),
//             (A = Math.floor(A / Math.max(0, r * parsenum(i)))),
//             null != d.RefineDN1 ? a.setReserved("RefineDN1", A) : (a.h.RefineDN1 = A),
//             (a = b.engine.gameAttributes),
//             null != d.DummyText2 ? a.setReserved("DummyText2", "no") : (a.h.DummyText2 = "no"),
//             (a = b.engine.getGameAttribute("DNSM")),
//             (a = parsenum(a) = null != d.RefineDN1 ? a.getReserved("RefineDN1") : a.h.RefineDN1),
//             (A = b.engine.getGameAttribute("DNSM")),
//             (a < (parsenum(A) = null != d.RefineDN0 ? A.getReserved("RefineDN0") : A.h.RefineDN0) || 0 == s) &&
//                 ((a = b.engine.getGameAttribute("DNSM")),
//                 (s = b.engine.getGameAttribute("DNSM")),
//                 (s = null != d.RefineDN1 ? s.getReserved("RefineDN1") : s.h.RefineDN1),
//                 null != d.RefineDN0 ? a.setReserved("RefineDN0", s) : (a.h.RefineDN0 = s));
//     }
// }
// return (t = b.engine.getGameAttribute("DNSM")), (parsenum(t) = null != d.RefineDN0 ? t.getReserved("RefineDN0") : t.h.RefineDN0) * C._customBlock_Refinery("CycleInitialTime", Math.floor(n / 3));
// }

export interface RefineryFuelInput {
    item: string;
    displayName: string;
    imageData: ImageData;
    isSalt: boolean;
    stored: number;
    costPerHour: number;
    costToRankUp: number;
    printedPerHour: number;
    netUsePerHour: number;
}

export class SaltStatus {
    rank: number = 0
    unlocked: boolean = false
    progress: number = 0
    autoRefineEnabled: boolean = false
    active: boolean = false
    baseCost: ComponentModel[] = []
    outputPerHour: number = 0
    consumedPerHour: number = 0
    balancePerHour: number = 0
    maxSafeRank: number | null = null
    fuelTimeSeconds: number | null = null
    storedFuelInsufficient: boolean = false
    nextCycleFuelInsufficient: boolean = false
    storedSaltQuantity: number = 0
    fuelInputs: RefineryFuelInput[] = []
    private powerBonus: number = 0;


    updateSustainability(
        cycleTime: number,
        previous: SaltStatus | undefined,
        previousName: string | undefined,
        previousCycleTime: number,
        next: SaltStatus | undefined,
        name: string,
        nextCycleTime: number,
        saltMeritLevel: number,
        index: number,
        powerBonus: number,
        printer: Printer,
    ) {
        this.powerBonus = powerBonus;
        const power = (salt: SaltStatus) =>
            Math.floor(Math.min(MAX_POWER_PER_CYCLE, Math.pow(salt.rank, 1.3) * (1 + powerBonus)));
        const maxRank = (allowance: number, quantity: number, exponent: number) => {
            let lower = 0;
            let upper = 1;
            while (Math.floor(Math.pow(upper, exponent)) * quantity <= allowance + 1e-9) {
                lower = upper;
                upper *= 2;
            }
            while (lower + 1 < upper) {
                const candidate = Math.floor((lower + upper) / 2);
                if (Math.floor(Math.pow(candidate, exponent)) * quantity <= allowance + 1e-9) {
                    lower = candidate;
                } else {
                    upper = candidate;
                }
            }
            return lower;
        };

        this.outputPerHour = this.unlocked && this.active ? power(this) * 3600 / cycleTime : 0;
        const nextCost = next?.baseCost.find(cost => cost.item === name);
        this.consumedPerHour = this.unlocked && next?.unlocked && next.active && nextCost
            ? Math.floor(Math.pow(next.rank, index + 1 <= saltMeritLevel ? 1.3 : 1.5)) * nextCost.quantity * 3600 / nextCycleTime
            : 0;
        this.balancePerHour = this.outputPerHour - this.consumedPerHour;
        this.maxSafeRank = null;
        if (!this.unlocked) return;

        // The previous salt is assumed active, even when it is currently switched off.
        const previousCost = this.baseCost.find(cost => cost.item === previousName);
        const allowance = previous?.unlocked ? power(previous) * cycleTime / previousCycleTime : 0;
        if (previousCost) {
            this.maxSafeRank = maxRank(allowance, previousCost.quantity, index <= saltMeritLevel ? 1.3 : 1.5);
        }
        for (const cost of this.baseCost) {
            if (cost.item.includes("Refinery")) continue;
            const printed = printer.GetTotalActive(cost.item);
            if (printed > 0) {
                const printerLimit = maxRank(printed * cycleTime / 3600, cost.quantity, 1.5);
                this.maxSafeRank = this.maxSafeRank === null ? printerLimit : Math.min(this.maxSafeRank, printerLimit);
            }
        }
    }

    getCap = () => {
        // The math.max(x,25) is taken from Lava's code, guess he got lazy to add more values after 25.
        return parseInt(RankToPowerCap[Math.min(this.rank, 25)]);
    }

    getPowerPerCycle = () => {
        return Math.floor(Math.min(MAX_POWER_PER_CYCLE, Math.pow(this.rank, 1.3) * (1 + this.powerBonus)));
    }

    getTimeToNextRank = (cycleTime: number) => {
        return this.getCyclesTillNextRank() * cycleTime;
    }

    getCyclesTillNextRank = () => {
        // Round the remaining cycle count to the nearest whole cycle.
        // The Refinery screen fills the final progress without consuming fuel.
        const remainingProgress = Math.max(0, this.getCap() - this.progress);
        return Math.round(remainingProgress / Math.max(this.getPowerPerCycle(), 1));
    }

    prepareFuel(
        name: string,
        quantity: (item: string) => number,
        items: Item[],
        printer: Printer,
        cycleTime: number,
        saltMeritApplies: boolean,
    ) {
        const cycles = this.getCyclesTillNextRank();
        this.storedSaltQuantity = quantity(name);
        this.storedFuelInsufficient = this.unlocked && this.baseCost.some(cost =>
            quantity(cost.item) < cost.quantity * this.getCostMulti(cost.item.includes("Refinery"), saltMeritApplies) * cycles
        );
        this.nextCycleFuelInsufficient = this.unlocked && cycles > 0 && this.baseCost.some(cost =>
            quantity(cost.item) < cost.quantity * this.getCostMulti(cost.item.includes("Refinery"), saltMeritApplies)
        );
        this.fuelTimeSeconds = null;
        const netUse = new Map<string, number>();
        for (const item of new Set(this.baseCost.map(cost => cost.item))) {
            const isSalt = item.includes("Refinery");
            const perCycle = this.baseCost.filter(cost => cost.item === item)
                .reduce((total, cost) => total + cost.quantity * this.getCostMulti(isSalt, saltMeritApplies), 0);
            const netConsumption = perCycle * 3600 / cycleTime - (isSalt ? 0 : printer.GetTotalActive(item));
            netUse.set(item, netConsumption);
            if (netConsumption <= 0) continue;
            const time = quantity(item) * 3600 / netConsumption;
            this.fuelTimeSeconds = this.fuelTimeSeconds === null ? time : Math.min(this.fuelTimeSeconds, time);
        }
        this.fuelInputs = this.baseCost.flatMap(cost => {
            const item = items.find(candidate => candidate.internalName === cost.item);
            if (!item) return [];
            const isSalt = cost.item.includes("Refinery");
            const perCycle = cost.quantity * this.getCostMulti(isSalt, saltMeritApplies);
            return [{
                item: cost.item,
                displayName: item.displayName,
                imageData: item.getImageData(),
                isSalt,
                stored: quantity(cost.item),
                costPerHour: perCycle * 3600 / cycleTime,
                costToRankUp: perCycle * cycles,
                printedPerHour: printer.GetTotalActive(cost.item),
                netUsePerHour: Math.max(0, netUse.get(cost.item)!),
            }];
        });
    }


    getCostMulti = (salt: boolean, taskBought: boolean = false) => {
        if (salt && taskBought) {
            return Math.floor(Math.pow(this.rank, 1.3));
        }
        return Math.floor(Math.pow(this.rank, 1.5));
    }
}

export class RefineryStorage {
    constructor(public name: string, public quantity: number) { }
}

export class CycleInfo {
    constructor(public name: string, public cycleTime: number, public timePast: number) { }
}

export class Refinery extends Domain {
    salts: Record<string, SaltStatus> = {}
    storage: RefineryStorage[] = []
    cycleInfo: Record<string, CycleInfo> = {}
    private allItems: Item[] = [];

    updateSustainability(printer: Readonly<Printer>, saltMeritLevel: number, powerBonus: number) {
        const salts = Object.entries(this.salts);
        const cycles = [this.cycleInfo["Combustion"], this.cycleInfo["Synthesis"], this.cycleInfo["Polymerization"]];
        salts.forEach(([name, salt], index) => {
            const previous = salts[index - 1];
            const next = salts[index + 1];
            salt.updateSustainability(
                cycles[Math.floor(index / 3)].cycleTime,
                previous?.[1], previous?.[0], previous ? cycles[Math.floor((index - 1) / 3)].cycleTime : 0,
                next?.[1], name, next ? cycles[Math.floor((index + 1) / 3)].cycleTime : 0,
                saltMeritLevel, index, powerBonus, printer as Printer,
            );
        });
    }

    prepareFuel(storage: Readonly<Storage>, items: readonly Item[], printer: Readonly<Printer>, saltMeritLevel: number) {
        const quantity = (name: string) =>
            (this.storage.find(item => item.name === name)?.quantity ?? 0)
            + storage.chest.filter(item => item.internalName === name).reduce((sum, item) => sum + item.count, 0);
        const cycles = [this.cycleInfo["Combustion"], this.cycleInfo["Synthesis"], this.cycleInfo["Polymerization"]];
        Object.entries(this.salts).forEach(([name, salt], index) => {
            salt.prepareFuel(name, quantity, items as Item[], printer as Printer, cycles[Math.floor(index / 3)].cycleTime, index <= saltMeritLevel);
        });
    }

    getItems(): readonly Item[] {
        return this.allItems;
    }

    shinyBonusSpeed: number = 0;
    speedBreakdown: StatBreakdown = createStatBreakdown({
        id: "refinery.speed",
        name: "Refinery Speed Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [{ id: "base", label: "Base", kind: "base", contributors: [baseContributor("base", "Base", 1)] }],
    });
    polymerizationSpeedBreakdown: StatBreakdown = createStatBreakdown({
        id: "refinery.polymerizationSpeed",
        name: "Polymerization Speed Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [{ id: "base", label: "Base", kind: "base", contributors: [baseContributor("base", "Base", 1)] }],
    });

    getRawKeys(): RawData[] {
        return [
            { key: "Refinery", perPlayer: false, default: [] }
        ]
    }

    init(allItems: Item[], _charCount: number) {
        this.allItems = allItems;
        const costRepo = initRefineryCostRepo();

        costRepo.forEach((salt, index) => {
            // Init cycle time as max time (900), will be updated in post processing to match reduced values.
            this.cycleInfo["Combustion"] = new CycleInfo("Combustion", 900, 0);
            this.cycleInfo["Synthesis"] = new CycleInfo("Synthesis", 900, 0);
            this.cycleInfo["Polymerization"] = new CycleInfo("Polymerization", 900, 0);

            const newSaltStatus = new SaltStatus()
            newSaltStatus.baseCost = salt.data.cost.map(component => component as ComponentModel);
            this.salts[`Refinery${index + 1}`] = newSaltStatus;
        })

        return this;
    }

    parse(data: Map<string, any>): void {
        const refinery = data.get(this.getDataKey()) as Refinery;
        const refineryData = data.get("Refinery") as any[][];

        // Reset some data before every parse;
        refinery.storage = [];

        if (refineryData.length > 0) {
            const unlockedSalts = refineryData[0][0];

            refinery.cycleInfo["Combustion"].timePast = refineryData[0][1];
            refinery.cycleInfo["Synthesis"].timePast = refineryData[0][2];
            refinery.cycleInfo["Polymerization"].timePast = refineryData[0][3]
            refineryData[1].forEach((salt, index) => {
                if (salt != "Blank") {
                    refinery.storage.push(new RefineryStorage(salt, refineryData[2][index]));
                }
            });

            Object.values(refinery.salts).forEach((salt, index) => {
                salt.unlocked = index < unlockedSalts;
                if (refineryData[index + 3]?.[1] != null) {
                    salt.rank = refineryData[index + 3][1];
                }
                if (!salt.unlocked) {
                    salt.active = false;
                }
            });

            [...Array(unlockedSalts)].forEach((_, i) => {
                const saltIndex = i + 3;
                if (i >= Object.keys(refinery.salts).length || !refineryData[saltIndex]) {
                    return;
                }
                refinery.salts[`Refinery${i + 1}`].progress = refineryData[saltIndex][0];
                refinery.salts[`Refinery${i + 1}`].autoRefineEnabled = refineryData[saltIndex][4] > 0;
                refinery.salts[`Refinery${i + 1}`].active = refineryData[saltIndex][3] as boolean;
            })
        }
    }
}

declare module "../../pipeline/capabilities" {
    interface DomainRegistry {
        refinery: Refinery;
    }

    interface CapabilityMap {
        "refinery.core": Refinery;
    }
}

export const refineryCoreStep = defineStep({
    id: "refinery.core",
    owner: "refinery",
    requires: [
        "breeding.shinies",
        "lab.network",
        "sigils.core",
        "alchemy.tomeBubbles",
        "saltLick.parsed",
        "stamps.settled",
        "family.core",
        "rift.parsed",
        "arcade.bonuses",
        "votes.core",
        "legendTalents.core",
        "cooking.core",
        "research.core",
        "printer.core",
        "taskboard.parsed",
        "companions.parsed",
        "storage.core",
    ],
    run: (refinery, deps, context) => {
        const breeding = deps.get("breeding.shinies");
        const lab = deps.get("lab.network");
        const sigils = deps.get("sigils.core");
        const alchemy = deps.get("alchemy.tomeBubbles");
        const saltLick = deps.get("saltLick.parsed");
        const stamps = deps.get("stamps.settled") as Stamp[][];
        const family = deps.get("family.core");
        const rift = deps.get("rift.parsed");
        const arcade = deps.get("arcade.bonuses");
        const votes = deps.get("votes.core");
        const legendTalents = deps.get("legendTalents.core");
        const cooking = deps.get("cooking.core");
        const research = deps.get("research.core");
        const printer = deps.get("printer.core");
        const taskboard = deps.get("taskboard.parsed");
        const companions = deps.get("companions.parsed");
        const storage = deps.get("storage.core");

        refinery.shinyBonusSpeed = breeding.shinyBonuses.find(bonus => bonus.data.index == 15)?.getBonus() ?? 0;

        const constMastery = rift.bonuses.find(bonus => bonus.name == "Construct Mastery") as ConstructionMastery;

        const labCycleBonus = lab.bonuses.find(bonus => bonus.name == "Gilded Cyclical Tubing")!.active ? 3 : 1;
        const vialBonus = alchemy.getVialBonusForKey("RefSpd");
        const saltLickBonus = saltLick.getBonus(2);
        const secondsSinceUpdate = Math.max(0, context.nowMs - context.lastUpdatedMs) / 1000;
        const stampBonus = getStampBonusForKey(stamps, "RefinerySpd");
        const divineKnightBonus = family.classBonus.get(ClassIndex.Divine_Knight)?.getBonus() ?? 0;
        const riftBonus = constMastery.getBonusByIndex(0);
        const arcadeBonus = arcade.getBonus(25);
        const sigilsBonus = sigils.sigils[10].getBonus();
        const votesBonus = votes.getCurrentBonus(33);
        const legendTalentBonus = legendTalents.getBonusFromIndex(19);
        const researchSpeedBonus = research.getBonusForId(49);
        const polyMealBonus = cooking.getMealBonusForKey("PolyRefSpd");
        const polyResearchBonus = research.getBonusForId(48);
        const sumLeft = (items: readonly BreakdownContributor[]): number => sumContributors(items, "left");
        const sumRight = (items: readonly BreakdownContributor[]): number => sumContributors(items, "right");

        const sharedSpeedPools: ContributionPool[] = [
            {
                id: "refinery.base",
                label: "Base",
                kind: "base",
                contributors: [baseContributor("refinery.base1", "Base Speed", 1, { maxed: true })],
            },
            {
                id: "refinery.additive",
                label: "Additive Speed Bonuses",
                kind: "addPercent",
                percentMode: "factor",
                reductionOrder: "right",
                contributors: [
                    percentContributor("refinery.vial", "Alchemy Vial — Refinery Speed", vialBonus, { sourceDomain: "alchemy" }),
                    compositeContributor(
                        "refinery.saltLickDkTail",
                        "Salt Lick, Divine Knight & Account Speed",
                        "addPercent",
                        [
                            percentContributor("refinery.saltLick", "Salt Lick — Refinery Speed", saltLickBonus, { sourceDomain: "saltLick" }),
                            percentContributor("refinery.divineKnight", "Family — Divine Knight", divineKnightBonus, { sourceDomain: "family" }),
                            compositeContributor(
                                "refinery.sigilStampTail",
                                "Sigil, Stamp, Shiny, Rift, Arcade, Ballot & Research",
                                "addPercent",
                                [
                                    percentContributor("refinery.sigil10", `Alchemy Sigil — ${sigils.sigils[10].data.name}`, sigilsBonus, { sourceDomain: "sigils" }),
                                    percentContributor("refinery.stamps", "Stamps — Refinery Speed", stampBonus, { sourceDomain: "stamps" }),
                                    percentContributor("refinery.shiny", "Breeding Shiny Pet — Refinery Speed", refinery.shinyBonusSpeed, { sourceDomain: "breeding" }),
                                    percentContributor("refinery.rift", "Rift — Construction Mastery", riftBonus, { sourceDomain: "rift" }),
                                    compositeContributor(
                                        "refinery.arcadeVotesResearch",
                                        "Arcade, Ballot & Research",
                                        "addPercent",
                                        [
                                            percentContributor("refinery.arcade25", "Arcade — Refinery Speed", arcadeBonus, { sourceDomain: "arcade" }),
                                            percentContributor("refinery.votes33", "Weekly Ballot — Refinery Speed", votesBonus, { sourceDomain: "votes" }),
                                            percentContributor("refinery.research49", "Research Grid — Refinery Speed", researchSpeedBonus, { sourceDomain: "research" }),
                                        ],
                                        sumLeft,
                                        { transparent: true },
                                    ),
                                ],
                                sumRight,
                                { transparent: true },
                            ),
                        ],
                        sumLeft,
                        { transparent: true },
                    ),
                ],
            },
            {
                id: "refinery.multipliers",
                label: "Multipliers",
                kind: "multiply",
                contributors: [
                    multiplierContributor("refinery.lab", "Lab — Gilded Cyclical Tubing", Math.max(1, labCycleBonus), { sourceDomain: "lab" }),
                    multiplierContributor("refinery.legend19", "Legend Talent — Refinery Speed", 1 + legendTalentBonus / 100, { sourceDomain: "legendTalents" }),
                ],
            },
        ];

        refinery.speedBreakdown = createStatBreakdown({
            id: "refinery.speed",
            name: "Refinery Speed Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: sharedSpeedPools,
        });
        refinery.polymerizationSpeedBreakdown = createStatBreakdown({
            id: "refinery.polymerizationSpeed",
            name: "Polymerization Speed Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: [
                ...sharedSpeedPools,
                {
                    id: "refinery.polyAdditive",
                    label: "Polymerization Speed Bonuses",
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("refinery.polyMeal", "Cooking Meal — Polymerization Speed", polyMealBonus, { sourceDomain: "cooking" }),
                        percentContributor("refinery.polyResearch48", "Research Grid — Polymerization Speed", polyResearchBonus, { sourceDomain: "research" }),
                    ],
                },
            ],
        });

        const baseSpeed = refinery.speedBreakdown.value;
        refinery.cycleInfo["Combustion"].cycleTime = Math.ceil(900 * Math.pow(4, 0) / baseSpeed);
        refinery.cycleInfo["Combustion"].timePast += secondsSinceUpdate;

        refinery.cycleInfo["Synthesis"].cycleTime = Math.ceil(900 * Math.pow(4, 1) / baseSpeed);
        refinery.cycleInfo["Synthesis"].timePast += secondsSinceUpdate;

        // Polymerization has a longer base cycle and its own speed bonuses.
        refinery.cycleInfo["Polymerization"].cycleTime = Math.ceil(900 * Math.pow(4, 2) * 25 / refinery.polymerizationSpeedBreakdown.value);
        refinery.cycleInfo["Polymerization"].timePast += secondsSinceUpdate;

        const saltMerit = taskboard.merits.find(merit => merit.descLine1 === "Refinery Salt Costs don't scale beyond")!;
        refinery.updateSustainability(printer, saltMerit.level, getCompanionActiveBonus(companions, 35));
        refinery.prepareFuel(storage, refinery.getItems(), printer, saltMerit.level);

        return refinery;
    },
});
