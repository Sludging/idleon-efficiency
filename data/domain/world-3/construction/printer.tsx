import { lavaLog, range } from "../../../utility";
import type { Achievement } from "../../achievements";
import { Domain, RawData } from "../../base/domain";
import { defineStep } from "../../base/pipeline";
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "../../base/statBreakdown";
import { Companion, getCompanionActiveBonus } from "../../companions";
import { Compass } from "../../compass";
import { EquipmentBonus } from "../../equipment-effects";
import type { Family } from "../../family";
import type { Divinity, DivinityLinksOutput } from "../../world-5/divinity";
import { GoldRelicArtifact } from "../../world-5/sailing/artifacts";
import { EventShop } from "../../eventShop";
import { GemStore } from "../../gemPurchases";
import { Item } from "../../items";
import { Lab } from "../../world-4/lab";
import { Player } from "../../player";
import { Rift, SkillMastery } from "../../world-4/rift";
import { Sailing } from "../../world-5/sailing/sailing";
import { ClassIndex, Talent } from "../../talents";
import type { TaskBoard } from "../../tasks";
import { getStampBonusForKey, type Stamp } from "../../world-1/stamps";
import type { Alchemy } from "../../world-2/alchemy/alchemy";
import type { Arcade, ArcadeBonusesOutput } from "../../world-2/arcade";
import { Votes } from "../../world-2/votes";
import type { SaltLick } from "./saltLick";
import type { Prayer } from "../prayers";
import { Sneaking } from "../../world-6/sneaking";
import { LegendTalents } from "../../world-7/legendTalents";

export const INDEX_DAYS_SINCE_SAMPLE_ARTIFACT = 125;
export const INDEX_DAYS_SINCE_SAMPLE_EVENTSHOP = 323;
export const INDEX_DAYS_SINCE_SAMPLE_COMPANION = 354;
export const INDEX_DAYS_SINCE_SAMPLE_COMPASS = 364;
export const INDEX_DAYS_SINCE_SAMPLE_LEGENDTALENT = 479;

export class Sample {
    inLab: boolean = false;
    harriep: boolean = false;
    printingTotalBoost: number = 0;
    // Number of slots printing this sample.
    printing: number = 0;

    printingQuantity: number = 0;

    constructor(public item: string, public quantity: number) { }

    getSampleQuantity = (base: boolean = true) => {
        // If we want base amount, or if the sample isn't actively printing. Just return the raw sample number.
        if (base || !this.printing) {
            return this.quantity;
        }

        // Else do math to figure out the boost from lab / harriep.
        let characterBoost = 1;
        characterBoost *= this.inLab ? 2 : 1; // Lab doubles the sample quantity.
        characterBoost *= this.harriep ? 3 : 1; // Harriep triples the sample quantity.
        return characterBoost * this.printingTotalBoost * this.printingQuantity;
    }

    isOutdatedPrint = () => {
        return this.printingQuantity < this.quantity;
    }
}

export class PlayerInfo {
    constructor(public samples: Sample[]) { }
}

const MAX_SAMPLE_RATE_PERCENT = 90;

const createEmptySampleRateBreakdown = (): StatBreakdown => createStatBreakdown({
    id: 'printer.sampleRate',
    name: '3D Printer Sample Rate',
    format: 'percent',
    suffix: '%',
    max: MAX_SAMPLE_RATE_PERCENT,
    pools: [],
});

export class Printer extends Domain {
    // 2d array of players and their 5 samples.
    samples: Sample[][] = [];
    sampleRateBreakdowns: StatBreakdown[] = [];
    printingTotalBoostBreakdown: StatBreakdown = createStatBreakdown({
        id: "printer.outputMultiplier",
        name: "3D Printer Output Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [{ id: "base", label: "Base", kind: "base", contributors: [baseContributor("base", "Base", 1)] }],
    });
    accountTalent178Bonus: number = 0;
    divineKnightOrbKills: number = 0;

    slotsUnlocked: number = 4;

    getSampleRateBreakdown = (playerID: number): StatBreakdown => {
        return this.sampleRateBreakdowns[playerID] ?? createEmptySampleRateBreakdown();
    }

    getSampleRate = (playerID: number): number => {
        return this.getSampleRateBreakdown(playerID).value / 100;
    }

    GetTotalActive = (itemName: string): number => {
        return this.samples.flatMap(sample => sample)
            .filter(sample => sample.item == itemName && sample.printing)
            .reduce((total, sample) => total += sample.getSampleQuantity(false) * sample.printing, 0);
    }

    getRawKeys(): RawData[] {
        return [
            { key: "Print", perPlayer: false, default: [] },
            { key: "PrinterXtra", perPlayer: false, default: [] },
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        return this;
    }

    parse(data: Map<string, any>): void {
        const printer = data.get(this.getDataKey()) as Printer;
        const charCount = data.get("charCount") as number;

        const printerData = data.get("Print") as any[];
        const extraPrinterData = data.get("PrinterXtra") as any[];

        // Some printer data has no "persistence", so we reset the previous data.
        printer.samples = [];
        printer.sampleRateBreakdowns = [];

        if (printerData) {
            range(0, charCount).forEach((_, playerIndex) => {
                const samples: Sample[] = [];

                // First 5 sample slots
                range(0, 5).forEach(sampleIndex => {
                    const arrayIndex = 5 + (sampleIndex * 2) + (playerIndex * 14);
                    samples.push(new Sample(printerData[arrayIndex], Number(printerData[arrayIndex + 1])));
                });

                // Second set of 5 sample slots
                range(0, 5).forEach(sampleIndex => {
                    const arrayIndex = (sampleIndex * 2) + (playerIndex * 10);
                    samples.push(new Sample(extraPrinterData[arrayIndex], Number(extraPrinterData[arrayIndex + 1])));
                });

                // Active printing slots
                range(0, 2).forEach(activeIndex => {
                    const printingItem = printerData[5 + 10 + (activeIndex * 2) + (playerIndex * 14)];
                    // If there's no printing item, exit early.
                    if (printingItem == "Blank") {
                        return;
                    }

                    const matchingSample = samples.find(sample => sample.item == printingItem);
                    // Old print, without an active sample.
                    const printingQuantity = Number(printerData[6 + 10 + (activeIndex * 2) + (playerIndex * 14)])

                    // If we have an old print, without an active sample.
                    if (!matchingSample) {
                        const newSample = new Sample(printingItem, 0);
                        newSample.printingQuantity = printingQuantity;
                        newSample.printing += 1;
                        samples.push(newSample);
                    }
                    else {
                        matchingSample.printingQuantity = printingQuantity;
                        matchingSample.printing += 1;
                    }
                })

                printer.samples[playerIndex] = samples;
            })
        }
    }
}

interface PrinterCoreInputs {
    readonly lab: Readonly<Lab>;
    readonly divinity: Pick<DivinityLinksOutput, "getGodLinkedPlayerIds">;
    readonly sailing: Readonly<Sailing>;
    readonly players: readonly Player[];
    readonly gemStore: Readonly<GemStore>;
    readonly rift: Readonly<Rift>;
    readonly optLacc: readonly (string | number)[];
    readonly sneaking: Readonly<Sneaking>;
    readonly eventShop: Readonly<EventShop>;
    readonly votes: Readonly<Votes>;
    readonly companions: readonly Companion[];
    readonly compass: Readonly<Compass>;
    readonly legendTalents: Readonly<LegendTalents>;
    readonly saltLick?: Readonly<SaltLick>;
    readonly alchemy?: Readonly<Alchemy>;
    readonly achievements?: readonly Achievement[];
    readonly prayers?: readonly Prayer[];
    readonly stamps?: readonly (readonly Stamp[])[];
    readonly taskBoard?: Readonly<TaskBoard>;
    readonly family?: Readonly<Family>;
    readonly arcade?: Pick<ArcadeBonusesOutput, "getBonus">;
}

const applyPrinterCore = (printer: Printer, inputs: PrinterCoreInputs): Printer => {
    const {
        lab, divinity, sailing, players, gemStore, rift, optLacc, sneaking,
        eventShop, votes, companions, compass, legendTalents,
        saltLick, alchemy, achievements, prayers, stamps, taskBoard, family, arcade,
    } = inputs;

    const skillMastery = rift.bonuses.find(bonus => bonus.name == "Skill Mastery") as SkillMastery;

    // if double printer
    if (lab.bonuses[1].active) {
        lab.playersInTubes.forEach(player => {
            printer.samples[player.playerID].forEach(sample => sample.inLab = true);
        });
    }

    divinity.getGodLinkedPlayerIds(3).forEach(linkedPlayerID => {
        printer.samples[linkedPlayerID].forEach(sample => sample.harriep = true);
    });

    printer.divineKnightOrbKills = Number(optLacc[138]) || 0;
    printer.accountTalent178Bonus = 0;
    // King of the Remembered is the only recipient-dependent factor in account-wide Printer growth.
    for (const recipient of players) {
        const talentBonus = Talent.getAccountTalentBonus(players as Player[], 178, recipient.finalTalentInputs);
        printer.accountTalent178Bonus = Math.max(printer.accountTalent178Bonus, talentBonus);
    }
    const talent178Bonus = 1 + printer.accountTalent178Bonus * lavaLog(printer.divineKnightOrbKills) / 100;

    // Printing boosts
    const artifactDaysSinceLastSample = Number(optLacc[INDEX_DAYS_SINCE_SAMPLE_ARTIFACT]) || 0;
    const eventShopDaysSinceLastSample = Number(optLacc[INDEX_DAYS_SINCE_SAMPLE_EVENTSHOP]) || 0;
    const companionDaysSinceLastSample = Number(optLacc[INDEX_DAYS_SINCE_SAMPLE_COMPANION]) || 0;
    const compassDaysSinceLastSample = Number(optLacc[INDEX_DAYS_SINCE_SAMPLE_COMPASS]) || 0;
    const legendTalentDaysSinceLastSample = Number(optLacc[INDEX_DAYS_SINCE_SAMPLE_LEGENDTALENT]) || 0;
    const pristineCharm15 = sneaking.pristineCharms.find(charm => charm.data.itemId == 15);
    const companion17Bonus = getCompanionActiveBonus(companions, 17);
    const compassUpgrade = compass.upgrades.find(upgrade => upgrade.id == 43);

    // Printer adds a fixed 2 to Gold Relic's tier increment for its per-day rate.
    const goldRelicTierIncrement = (sailing.artifacts[4] as GoldRelicArtifact).getTierIncrement();
    const artifactBonus = (1 + artifactDaysSinceLastSample * (2 + goldRelicTierIncrement) / 100);
    const skillMasteryBonus = skillMastery.getTotalBonusByIndex(5);
    const pristineCharm15Bonus = pristineCharm15 && pristineCharm15.unlocked ? pristineCharm15.data.x1 : 0;
    const bonus4 = (1 + votes.getCurrentBonus(11) / 100);
    const eventShopBonus = (1 + eventShopDaysSinceLastSample * (eventShop.isBonusOwned(4) ? 2 : 0) / 100);
    const companionBonus = (1 + companionDaysSinceLastSample * companion17Bonus / 100);
    const compassBonus = (1 + compassDaysSinceLastSample * (compassUpgrade?.bonus || 0) / 100);
    const legendTalentsBonus = (1 + legendTalentDaysSinceLastSample * legendTalents.getBonusFromIndex(17) / 100);
    const companion17 = companions.find(c => c.id === 17);
    const MULTI = { id: "multipliers", label: "Multipliers" } as const;

    printer.printingTotalBoostBreakdown = createStatBreakdown({
        id: "printer.outputMultiplier",
        name: "3D Printer Output Multiplier",
        format: "multiplier",
        suffix: "x",
        pools: [
            {
                id: "printer.multi.base",
                label: "Base",
                kind: "base",
                contributors: [baseContributor("printer.multi.goldRelic", `Sailing Artifact — ${sailing.artifacts[4]?.data?.name ?? "Gold Relic"}`, artifactBonus, { sourceDomain: "sailing", note: `${artifactDaysSinceLastSample} days` })],
            },
            {
                id: "printer.multi.dkTalent",
                label: "Multipliers",
                displayGroup: MULTI,
                kind: "multiply",
                contributors: [
                    multiplierContributor("printer.multi.talent178", "Talent — King of the Remembered", talent178Bonus, { sourceDomain: "talents" }),
                ],
            },
            {
                id: "printer.multi.masteryPristine",
                label: "Rift & Pristine Charm",
                displayGroup: MULTI,
                kind: "addPercent",
                percentMode: "factor",
                contributors: [
                    percentContributor("printer.multi.skillMastery", "Rift — Skill Mastery Printer Output", skillMasteryBonus, { sourceDomain: "rift" }),
                    percentContributor("printer.multi.pristine15", `Sneaking Pristine Charm — ${pristineCharm15?.data?.name ?? "Printer Output"}`, pristineCharm15Bonus, { sourceDomain: "sneaking" }),
                ],
            },
            {
                id: "printer.multi.late",
                label: "Multipliers",
                displayGroup: MULTI,
                kind: "multiply",
                contributors: [
                    multiplierContributor("printer.multi.votes11", "Weekly Ballot — 3D Printer Output", bonus4, { sourceDomain: "votes" }),
                    multiplierContributor("printer.multi.eventShop4", "Event Shop — Daily Printer Growth", eventShopBonus, { sourceDomain: "eventShop", note: `${eventShopDaysSinceLastSample} days` }),
                    multiplierContributor("printer.multi.companion17", `Companion — ${companion17?.name ?? "Companion #17"}`, companionBonus, { sourceDomain: "companions", note: `${companionDaysSinceLastSample} days` }),
                    multiplierContributor("printer.multi.compass43", `Compass — ${compassUpgrade?.data?.name ?? "Printer Growth"}`, compassBonus, { sourceDomain: "compass", note: `${compassDaysSinceLastSample} days` }),
                    multiplierContributor("printer.multi.legend17", "Legend Talent — Daily Printer Growth", legendTalentsBonus, { sourceDomain: "legendTalents", note: `${legendTalentDaysSinceLastSample} days` }),
                ],
            },
        ],
    });
    const printingTotalBoost = printer.printingTotalBoostBreakdown.value;

    printer.samples.flatMap(player => player).forEach(sample => {
        sample.printingTotalBoost = printingTotalBoost;
    });

    printer.slotsUnlocked = 4 + (gemStore.purchases.find(purchase => purchase.no == 112)?.pucrhased ?? 0);

    printer.sampleRateBreakdowns = [];
    if (saltLick && alchemy && achievements && prayers && stamps && taskBoard && family && arcade) {
        const saltLickBonus = saltLick.getBonus(0);
        const achievement158 = achievements[158];
        const achievement158Bonus = Math.min(1, Number(achievement158.completed));
        const vialBonus = alchemy.getVialBonusForKey("SampleSize");
        const sampleVialName = alchemy.vials.find(vial => vial.data.bonusKey === "SampleSize")!.data.name;
        const prayer9 = prayers.find(prayer => prayer.index === 9)!;
        const stampBonus = getStampBonusForKey(stamps as Stamp[][], "SampleRate");
        const w3Merit4Level = taskBoard.merits[20].level;
        const meritBonus = Math.min(5, 0.5 * w3Merit4Level);
        const arcadeBonus = arcade.getBonus(5);
        const maestroFamilyBonus = family.getClassBonus(ClassIndex.Maestro);

        for (const player of players) {
            const printerSamplingTalent = player.getTalentBonusAtInputs(635, player.finalTalentInputs);
            const amplestSamplingTalent = player.getTalentBonusAtInputs(133, player.finalTalentInputs);
            const equipmentBonus = player.gear.getBonus(EquipmentBonus.SampleSize);
            const bubbleBonus = alchemy.getBubbleBonusForKey("SampleSize", player);
            const prayerBonus = prayer9.getBonusForPlayer(player as Player);
            const familyBonus = Math.min(5, maestroFamilyBonus?.getBonus(player as Player) ?? 0);
            const postOfficeBonus = player.getPostOfficeBonus("13a");

            printer.sampleRateBreakdowns[player.playerID] = createStatBreakdown({
                id: 'printer.sampleRate',
                name: '3D Printer Sample Rate',
                format: 'percent',
                suffix: '%',
                max: MAX_SAMPLE_RATE_PERCENT,
                pools: [
                    {
                        id: 'printer.sampleRate.sources',
                        label: 'Sample Rate Sources',
                        kind: 'addPercent',
                        percentMode: 'raw',
                        reductionOrder: 'right',
                        contributors: [
                            percentContributor(
                                'printer.sampleRate.talent635',
                                'Printer Sampling',
                                printerSamplingTalent,
                                { sourceDomain: 'talents' },
                            ),
                            percentContributor(
                                'printer.sampleRate.saltLick0',
                                '3D Printer Sample Size',
                                saltLickBonus,
                                { sourceDomain: 'saltLick', cap: 20 },
                            ),
                            percentContributor(
                                'printer.sampleRate.equipment',
                                'Equipment & Obols',
                                equipmentBonus,
                                { sourceDomain: 'equipment' },
                            ),
                            percentContributor(
                                'printer.sampleRate.bubble',
                                'Sample It',
                                bubbleBonus,
                                { sourceDomain: 'alchemy' },
                            ),
                            percentContributor(
                                'printer.sampleRate.talent133',
                                'Amplest Sampling',
                                amplestSamplingTalent,
                                { sourceDomain: 'talents' },
                            ),
                            percentContributor(
                                'printer.sampleRate.achievement158',
                                achievement158.data.name,
                                achievement158Bonus,
                                { sourceDomain: 'achievements', cap: 1 },
                            ),
                            percentContributor(
                                'printer.sampleRate.vial',
                                sampleVialName,
                                vialBonus,
                                { sourceDomain: 'alchemy' },
                            ),
                            percentContributor(
                                'printer.sampleRate.prayer9',
                                prayer9.data.name,
                                prayerBonus,
                                { sourceDomain: 'prayers' },
                            ),
                            percentContributor(
                                'printer.sampleRate.stamps',
                                'Sample Size Stamps',
                                stampBonus,
                                { sourceDomain: 'stamps' },
                            ),
                            percentContributor(
                                'printer.sampleRate.w3Merit4',
                                'World 3 Merit: Sample Size',
                                meritBonus,
                                { sourceDomain: 'taskBoard', cap: 5 },
                            ),
                            percentContributor(
                                'printer.sampleRate.maestroFamily',
                                'Maestro Family Bonus',
                                familyBonus,
                                { sourceDomain: 'family', cap: 5 },
                            ),
                            percentContributor(
                                'printer.sampleRate.arcade5',
                                'Sample Size',
                                arcadeBonus,
                                { sourceDomain: 'arcade' },
                            ),
                            percentContributor(
                                'printer.sampleRate.postOffice13a',
                                'Utilitarian Capsule',
                                postOfficeBonus,
                                { sourceDomain: 'postOffice' },
                            ),
                        ],
                    },
                    {
                        id: 'printer.sampleRate.cap',
                        label: 'Sample Rate Cap',
                        kind: 'clamp',
                        max: MAX_SAMPLE_RATE_PERCENT,
                        contributors: [],
                    },
                ],
            });
        }
    }

    return printer;
};

export const updatePrinter = (data: Map<string, any>) => {
    const divinity = data.get("divinity") as Divinity;
    const arcade = data.get("arcade") as Arcade | undefined;
    return applyPrinterCore(data.get("printer") as Printer, {
        lab: data.get("lab") as Lab,
        divinity: {
            getGodLinkedPlayerIds: godIndex => divinity.gods[godIndex]?.linkedPlayers.map(player => player.playerID) ?? [],
        },
        sailing: data.get("sailing") as Sailing,
        players: data.get("players") as Player[],
        gemStore: data.get("gems") as GemStore,
        rift: data.get("rift") as Rift,
        optLacc: data.get("OptLacc") as number[],
        sneaking: data.get("sneaking") as Sneaking,
        eventShop: data.get("eventShop") as EventShop,
        votes: data.get("votes") as Votes,
        companions: data.get("companions") as Companion[],
        compass: data.get("compass") as Compass,
        legendTalents: data.get("legendTalents") as LegendTalents,
        saltLick: data.get("saltLick") as SaltLick | undefined,
        alchemy: data.get("alchemy") as Alchemy | undefined,
        achievements: data.get("achievements") as Achievement[] | undefined,
        prayers: data.get("prayers") as Prayer[] | undefined,
        stamps: data.get("stamps") as Stamp[][] | undefined,
        taskBoard: data.get("taskboard") as TaskBoard | undefined,
        family: data.get("family") as Family | undefined,
        arcade: arcade ? { getBonus: index => arcade.bonuses[index]?.getBonus() ?? 0 } : undefined,
    });
};

declare module "../../pipeline/capabilities" {
    interface DomainRegistry {
        printer: Printer;
    }

    interface CapabilityMap {
        "printer.core": Printer;
    }
}

export const printerCoreStep = defineStep({
    id: "printer.core",
    owner: "printer",
    requires: [
        "lab.network",
        "divinity.links",
        "sailing.artifacts",
        "players.final",
        "gems.parsed",
        "rift.parsed",
        "sneaking.parsed",
        "eventShop.parsed",
        "votes.core",
        "companions.parsed",
        "compass.parsed",
        "legendTalents.core",
        "saltLick.parsed",
        "alchemy.tomeBubbles",
        "achievements.parsed",
        "prayers.core",
        "stamps.settled",
        "taskboard.parsed",
        "family.core",
        "arcade.bonuses",
    ],
    run: (printer, deps, context) => applyPrinterCore(printer, {
        lab: deps.get("lab.network"),
        divinity: deps.get("divinity.links"),
        sailing: deps.get("sailing.artifacts"),
        players: deps.get("players.final"),
        gemStore: deps.get("gems.parsed"),
        rift: deps.get("rift.parsed"),
        optLacc: context.optionListAccount,
        sneaking: deps.get("sneaking.parsed"),
        eventShop: deps.get("eventShop.parsed"),
        votes: deps.get("votes.core"),
        companions: deps.get("companions.parsed"),
        compass: deps.get("compass.parsed"),
        legendTalents: deps.get("legendTalents.core"),
        saltLick: deps.get("saltLick.parsed"),
        alchemy: deps.get("alchemy.tomeBubbles"),
        achievements: deps.get("achievements.parsed"),
        prayers: deps.get("prayers.core"),
        stamps: deps.get("stamps.settled"),
        taskBoard: deps.get("taskboard.parsed"),
        family: deps.get("family.core"),
        arcade: deps.get("arcade.bonuses"),
    }),
});
