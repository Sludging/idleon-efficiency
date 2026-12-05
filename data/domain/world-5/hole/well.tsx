import { lavaLog, notateNumber } from "../../../utility";

import type { ImageData } from "../../imageData";
import { SedimentModel } from "../../model/sedimentModel";
import { initSedimentRepo } from "../../data/SedimentRepo";
import { Hole } from "./hole";
import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    flatContributor,
    flattenBreakdownContributors,
    multiplierContributor,
    sumContributors,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../../base/statBreakdown";


export type WellFullInTiming =
    | { status: "estimate"; hours: number }
    | { status: "blocked" | "no-production" | "unknown"; hours: null };


export interface WellBucket {
    index: number;
    sedimentIndex: number | null;
    unlocked: boolean;
    unlockSchematicIndex: number | null;
    rate: number | null;
    rateBreakdown: StatBreakdown | null;
    goldBucket: boolean;
}

export class WellSediment {
    current: number = 0;
    expansions: number = 0;
    currentMax: number = 0;
    bucketRate: number | null = null;
    bucketRateBreakdown: StatBreakdown | null = null;

    constructor(public index: number, public data: SedimentModel) { }
}

export class Well {
    sediments: WellSediment[] = [];
    resourceValues: number[] = [];
    buckets: WellBucket[] = [];
    ownedBucketCount: number = 0;
    bucketImageData: ImageData = { location: "HoleWellBucket0", width: 62, height: 128 };
    goldBucketImageData: ImageData = { location: "HoleWellBucket1", width: 62, height: 128 };
    goldBucketCount: number = 0;
    goldBucketMultiplier: number = 1;
    opalCost: number = 0;
    opalAffordable: boolean = false;
    expansionLevel: number = 0;
    expansionUpgradeOwned: boolean = false;
    expandWhenFull: boolean = false;

    constructor() {
        this.sediments = initSedimentRepo().map(sediment => new WellSediment(sediment.index, sediment.data));
        this.buckets = Array.from({ length: 10 }, (_, index) => ({
            index,
            sedimentIndex: null,
            unlocked: index === 0,
            unlockSchematicIndex: index === 0 ? null : index + 2,
            rate: null,
            rateBreakdown: null,
            goldBucket: false,
        }));
    }

    parse(hole: Hole, holeData: number[][]): void {
        const stocks = holeData[9] ?? [];
        const expansionLevels = holeData[8] ?? [];
        const assignments = holeData[10] ?? [];
        const expansionLevel = holeData[11]?.[9] ?? 0;
        const opalStock = stocks[0] ?? 0;
        const expansionUpgrade = hole.schematics[13];

        this.resourceValues = stocks.map(Number);

        this.sediments.forEach((sediment, index) => {
            sediment.current = Number(stocks[index] ?? 0);
            sediment.expansions = Number(expansionLevels[index] ?? 0);
            sediment.currentMax = 100 * Math.pow(1.5, sediment.expansions) *
                (1 + sediment.data.unlockRequirement / 100);
            sediment.bucketRate = null;
            sediment.bucketRateBreakdown = null;
        });

        this.expansionLevel = Number(expansionLevel);
        this.expansionUpgradeOwned = expansionUpgrade.unlocked;
        this.expandWhenFull = Number(holeData[11]?.[10] ?? 0) === 1;
        this.opalCost = Well.getOpalCost(this.expansionLevel);
        this.opalAffordable = Number(opalStock) >= this.opalCost;

        const bucketSchematics = [3, 4, 5, 6, 7, 8, 9, 10, 11]
            .map(index => hole.schematics[index]);
        const bucketCount = 1 + bucketSchematics.filter(schematic => schematic.unlocked).length;
        this.ownedBucketCount = Math.min(this.buckets.length, bucketCount);
        const goldBucketUpgrade = hole.schematics[104];
        const goldBucketBonus = hole.fountain.getBonus(0, 15);
        this.goldBucketCount = Math.round(Math.max(0, Math.min(1, goldBucketBonus)) +
            Math.min(goldBucketUpgrade.getBonus(1), 1));
        this.goldBucketMultiplier = 1 + goldBucketBonus / 100;

        this.buckets.forEach((bucket, index) => {
            const assignment = assignments[index];
            bucket.sedimentIndex = assignment == null ? null : Number(assignment);
            bucket.unlocked = index === 0 ? true : index < bucketCount;
            bucket.goldBucket = index < this.goldBucketCount;
            bucket.rate = null;
            bucket.rateBreakdown = null;
        });
    }

    prepare(hole: Hole, gemShopPurchase: number, stampBonus: number, gamingBonus: number | null): void {
        const monumentBonus = hole.getMonumentBonus("Bravery", 1);
        const measurementBonus = hole.measurements[5].effectiveBenefit;
        const bellBonus = hole.bell.bonuses[0].getBonus();
        const lampBonus = hole.lamp.getBonus(true);
        const gambitBonus = hole.gambit.getBonus(3);
        const jarBonus = hole.jar.jarBonuses[8].getBonus();
        const upgrade1 = hole.schematics[1].getBonus(5);
        const upgrade14 = hole.schematics[14].getBonus();
        const upgrade15 = hole.schematics[15].getBonus();
        const upgrade26 = hole.schematics[26].getBonus(5);
        const upgrade58 = hole.schematics[58].getBonus();
        const upgrade59 = hole.schematics[59].getBonus();
        if (gamingBonus === null) {
            this.buckets.forEach(bucket => {
                bucket.rate = null;
                bucket.rateBreakdown = null;
            });
            this.sediments.forEach(sediment => {
                sediment.bucketRate = null;
                sediment.bucketRateBreakdown = null;
            });
            return;
        }

        const MULTI_GROUP = { id: "multipliers", label: "Multipliers" } as const;
        const scaledCoreSubPools: ContributionPool[] = [
            {
                id: "well.coreBase",
                label: "Base Rate",
                kind: "base",
                contributors: [
                    baseContributor("well.base10", "Base Bucket Rate", 10, { maxed: true }),
                    flatContributor("well.schematic1", `Hole Schematic — ${hole.schematics[1].data.name}`, upgrade1, { sourceDomain: "hole" }),
                    flatContributor("well.schematic26", `Hole Schematic — ${hole.schematics[26].data.name}`, upgrade26, { sourceDomain: "hole" }),
                ],
            },
            {
                id: "well.coreMulti",
                label: "Multipliers",
                displayGroup: MULTI_GROUP,
                kind: "multiply",
                contributors: [
                    multiplierContributor("well.schematic14", `Hole Schematic — ${hole.schematics[14].data.name}`, 1 + upgrade14 / 100, { sourceDomain: "hole" }),
                    multiplierContributor("well.gemShop", "Gem Shop — Extra Bucket Speed", 1 + gemShopPurchase / 2, { sourceDomain: "gemShop" }),
                    multiplierContributor("well.bravery", "Hole — Bravery Monument", 1 + monumentBonus / 100, { sourceDomain: "hole" }),
                    multiplierContributor("well.lamp", "Hole Lamp — Well Speed", 1 + lampBonus / 100, { sourceDomain: "hole" }),
                    multiplierContributor("well.gambit", "Hole Gambit — Well Speed", 1 + gambitBonus / 100, { sourceDomain: "hole" }),
                    multiplierContributor("well.schematic15", `Hole Schematic — ${hole.schematics[15].data.name}`, Math.max(1, upgrade15 * Math.pow(1.1, hole.wellExpansionLevel)), { sourceDomain: "hole" }),
                    multiplierContributor("well.measurement", "Hole Measurement — Well Speed", 1 + measurementBonus / 100, { sourceDomain: "hole" }),
                    multiplierContributor("well.bell", "Hole — The Bell", 1 + bellBonus / 100, { sourceDomain: "hole" }),
                    multiplierContributor("well.jar", `Hole Jar Collectible — ${hole.jar.jarBonuses[8].data.name}`, 1 + jarBonus / 100, { sourceDomain: "hole" }),
                    multiplierContributor("well.stamp", "Stamp — Cavern Resources", 1 + stampBonus / 100, { sourceDomain: "stamps" }),
                    multiplierContributor("well.gaming", "Gaming — Well Speed", 1 + gamingBonus / 100, { sourceDomain: "gaming" }),
                ],
            },
        ];

        const buildBucketBreakdown = (goldBucket: boolean): StatBreakdown => {
            const goldMultiplier = goldBucket ? Math.max(1, this.goldBucketMultiplier) : 1;
            const innerSubPools: ContributionPool[] = [
                {
                    id: "well.scaledRate",
                    label: "Scaled Rate",
                    kind: "base",
                    subPools: scaledCoreSubPools,
                    contributors: [],
                },
                {
                    id: "well.postMultiFlat",
                    label: "Schematic Flat Bonuses",
                    kind: "addFlat",
                    contributors: [
                        compositeContributor(
                            "well.schematic58And59",
                            "Schematic Flat Bonuses",
                            "addFlat",
                            [
                                flatContributor("well.schematic58", `Hole Schematic — ${hole.schematics[58].data.name}`, upgrade58, { sourceDomain: "hole" }),
                                flatContributor("well.schematic59", `Hole Schematic — ${hole.schematics[59].data.name}`, upgrade59, { sourceDomain: "hole" }),
                            ],
                            sumContributors,
                            { transparent: true },
                        ),
                    ],
                },
            ];
            return createStatBreakdown({
                id: goldBucket ? "hole.well.goldBucketRate" : "hole.well.bucketRate",
                name: goldBucket ? "Gold Bucket Rate" : "Bucket Rate",
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: "well.goldMulti",
                        label: "Gold Bucket",
                        displayGroup: MULTI_GROUP,
                        kind: "base",
                        contributors: [baseContributor("well.goldBucketMultiplier", "Gold Bucket Multiplier", goldMultiplier, { sourceDomain: "hole" })],
                    },
                    {
                        id: "well.innerTotal",
                        label: "Bucket Production",
                        kind: "multiply",
                        subPools: innerSubPools,
                        contributors: [],
                    },
                ],
            });
        };

        const standardBreakdown = buildBucketBreakdown(false);
        const goldBreakdown = buildBucketBreakdown(true);
        this.buckets.forEach(bucket => {
            if (!bucket.unlocked) {
                bucket.rate = 0;
                bucket.rateBreakdown = null;
                return;
            }
            const breakdown = bucket.goldBucket ? goldBreakdown : standardBreakdown;
            bucket.rateBreakdown = breakdown;
            bucket.rate = breakdown.value;
        });
        const missingAssignment = this.buckets.some(bucket => bucket.unlocked && bucket.sedimentIndex === null);
        this.sediments.forEach(sediment => {
            if (missingAssignment) {
                sediment.bucketRate = null;
                sediment.bucketRateBreakdown = null;
                return;
            }
            const group = this.buckets.filter(bucket => bucket.sedimentIndex === sediment.index && bucket.unlocked);
            if (group.some(bucket => bucket.rate === null)) {
                sediment.bucketRate = null;
                sediment.bucketRateBreakdown = null;
                return;
            }
            const standardBuckets = group.filter(bucket => !bucket.goldBucket);
            const goldBuckets = group.filter(bucket => bucket.goldBucket);
            const bucketContributors: BreakdownContributor[] = [];

            if (goldBuckets.length > 0) {
                const goldSum = goldBuckets.reduce((sum, bucket) => sum + bucket.rate!, 0);
                bucketContributors.push(
                    compositeContributor(
                        `well.sediment.${sediment.index}.goldBuckets`,
                        `Gold Buckets (${goldBuckets.length})`,
                        "base",
                        flattenBreakdownContributors(goldBreakdown),
                        () => goldSum,
                        {
                            sourceDomain: "hole",
                            note: `${goldBuckets.length} × ${notateNumber(goldBreakdown.value, "Smaller")}/hr`,
                        },
                    ),
                );
            }
            if (standardBuckets.length > 0) {
                const standardSum = standardBuckets.reduce((sum, bucket) => sum + bucket.rate!, 0);
                bucketContributors.push(
                    compositeContributor(
                        `well.sediment.${sediment.index}.standardBuckets`,
                        `Standard Buckets (${standardBuckets.length})`,
                        "base",
                        flattenBreakdownContributors(standardBreakdown),
                        () => standardSum,
                        {
                            sourceDomain: "hole",
                            note: `${standardBuckets.length} × ${notateNumber(standardBreakdown.value, "Smaller")}/hr`,
                        },
                    ),
                );
            }

            if (bucketContributors.length === 0) {
                sediment.bucketRate = 0;
                sediment.bucketRateBreakdown = null;
                return;
            }

            sediment.bucketRateBreakdown = createStatBreakdown({
                id: `hole.well.sediment.${sediment.index}.bucketRate`,
                name: `${sediment.data.name} Fill Rate`,
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: `well.sediment.${sediment.index}.assignedBuckets`,
                        label: "Assigned Buckets",
                        kind: "base",
                        contributors: bucketContributors,
                    },
                ],
            });
            sediment.bucketRate = sediment.bucketRateBreakdown.value;
        });
    }

    getFullInTime(sediment: WellSediment): WellFullInTiming {
        const current = sediment.current;
        const capacity = sediment.currentMax;
        if (current < 0) return { status: "blocked", hours: null };
        if (current >= capacity) return { status: "estimate", hours: 0 };
        let totalRate = 0;
        for (const bucket of this.buckets) {
            if (!bucket.unlocked) continue;
            if (bucket.rate === null) return { status: "unknown", hours: null };
            totalRate += bucket.rate;
        }
        if (totalRate <= 0) return { status: "no-production", hours: null };
        return { status: "estimate", hours: (capacity - current) / totalRate };
    }


    getTotalResourceDigits(): number {
        return this.resourceValues.reduce((sum, value) => sum + Math.ceil(lavaLog(value)), 0);
    }

    static getOpalCost(level: number): number {
        const rawCost = (1 + 3 * level + Math.pow(level, 2)) * Math.pow(3.5 + level / 10, level);
        return rawCost < 1e9 ? level === 1 ? 6 : level === 2 ? 60 : Math.floor(rawCost) : rawCost;
    }
}
