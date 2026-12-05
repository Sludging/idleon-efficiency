import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    multiplyContributors,
    percentContributor,
    sumContributors,
    type BreakdownContributor,
    type ContributionPool,
    type StatBreakdown,
} from "../../base/statBreakdown";

export enum VillagerIndex {
    Polonai = 0,
    Kaipu = 1,
    Cosmo = 2,
    Minau = 3,
    Bolaia = 4,
}

export const MAX_KAIPU_SCHEMATIC_SLOTS = 105;

export interface VillagerUnlock {
    kind: "cavern" | "schematic" | "majik-point" | "measurement" | "study-rate";
    requiredLevel: number;
    identities: number[];
    atMaximum: boolean;
}


export interface VillagerCharacterRate {
    playerId: number;
    playerName: string;
    expPerHour: number;
    statueBonus: number;
    statueFactor: number;
    breakdown: StatBreakdown;
    sharedBreakdown: StatBreakdown;
    villagerSummaryBreakdown: StatBreakdown;
    inputs: VillagerGrowthInputs;
}

export interface VillagerGrowthInputs {
    roleMultiplier: number;
    opalExp: number;
    accountMultiplier: number;
    exoticBonus: number;
    arcadeBonus: number;
    grimoireBonus: number;
    arcaneBonus: number;
    equalSpreadBonus: number;
    additiveBonus: number;
}

export interface VillagerAccountGrowthInputs {
    compassPercent: number;
    legendPercent: number;
    pristinePercent: number;
    companionBonus: number;
    eventShopOwned: boolean;
    lorePercent: number;
    exoticPercent: number;
    arcadePercent: number;
    grimoirePercent: number;
    arcanePercent: number;
    gloomieCardLevel: number;
    summoningPercent: number;
    vaultPercent: number;
}

export interface VillagerSharedGrowthInputs extends VillagerAccountGrowthInputs {
    earlyExplorerExpUpgrade: number;
    cosmoFountainPercent: number;
    bundleBonus: number;
    opalExp: number;
    jarPercent: number;
    equalSpreadPercent: number;
    enthusiasmPerTen: number;
    contentedCreator: number;
    enhancedMajik: number;
    bravery: number;
    justice: number;
    wisdom: number;
    slabItemsMeasurement: number;
    gloomieSchematic: number;
    gloomieCardPercent: number;
    bell: number;
    tomeMeasurement: number;
}

export interface VillagerCharacterInput {
    playerId: number;
    playerName: string;
    statueBonus: number;
}

const villagerMetadata = [
    { name: "Polonai", title: "Explorer of the Hole" },
    { name: "Kaipu", title: "Engineer of Schematics" },
    { name: "Cosmo", title: "Conjuror of bonuses" },
    { name: "Minau", title: "Taker of Measurements" },
    { name: "Bolaia", title: "Student of Cavern Lore" },
];

export class Villager {
    level: number = 0;
    currentExp: number = 0;
    opals: number = 0;
    gemshopUpgrade: boolean = false;
    purchasedExpUpgrade: number = 0;
    characterRates: VillagerCharacterRate[] = [];
    declare nextUnlock: VillagerUnlock;

    constructor(public index: VillagerIndex, public name: string, public title: string) { }

    parse(holeData: number[][]): void {
        this.level = Number(holeData[1]?.[this.index] ?? 0);
        this.currentExp = Number(holeData[2]?.[this.index] ?? 0);
        this.opals = Number(holeData[3]?.[this.index] ?? 0);
        this.purchasedExpUpgrade = Number(holeData[23]?.[this.index] ?? 0);
        this.gemshopUpgrade = this.purchasedExpUpgrade === 1;
        this.characterRates = [];
    }

    get rescued(): boolean {
        return this.level >= 1;
    }
    get claimReady(): boolean {
        return this.rescued && this.currentExp >= this.getExpRequirement();
    }

    getExpRequirement(): number {
        const level = this.level;
        switch (this.index) {
            case VillagerIndex.Polonai: {
                if (level === 1) return 5;
                return 10 * ((10 + 7 * Math.pow(level, 2.1)) * Math.pow(2.1, level)
                    * (1 + 0.75 * Math.max(0, level - 4))
                    * Math.pow(3.4, Math.max(0, level - 12)) - 1.5);
            }
            case VillagerIndex.Kaipu:
                return 30 * (10 + 6 * Math.pow(level, 1.8)) * Math.pow(1.57, level);
            case VillagerIndex.Cosmo:
                return 50 * (10 + 5 * Math.pow(level, 1.7)) * Math.pow(1.4, level);
            case VillagerIndex.Minau:
                return 120 * (30 + 10 * Math.pow(level, 2)) * Math.pow(2, level);
            case VillagerIndex.Bolaia:
                return 500 * (10 + 5 * Math.pow(level, 1.3)) * Math.pow(1.13, level);
        }
    }
    prepareNextUnlock(schematicOrder: number[], measurementCount: number, cavernCount: number): void {
        const requiredLevel = Math.max(1, this.level + 1);
        switch (this.index) {
            case VillagerIndex.Polonai: {
                const atMaximum = this.level >= cavernCount;
                this.nextUnlock = {
                    kind: "cavern", requiredLevel, identities: atMaximum ? [] : [requiredLevel - 1], atMaximum,
                };
                break;
            }
            case VillagerIndex.Kaipu: {
                const schematicLimit = Math.min(MAX_KAIPU_SCHEMATIC_SLOTS, schematicOrder.length);
                const currentCount = Math.min(schematicLimit, 1 + 3 * this.level + Math.floor(this.level / 5));
                const nextCount = Math.min(schematicLimit, 1 + 3 * requiredLevel + Math.floor(requiredLevel / 5));
                const atMaximum = currentCount >= schematicLimit;
                this.nextUnlock = {
                    kind: "schematic", requiredLevel,
                    identities: atMaximum ? [] : schematicOrder.slice(currentCount, nextCount),
                    atMaximum,
                };
                break;
            }
            case VillagerIndex.Cosmo:
                this.nextUnlock = { kind: "majik-point", requiredLevel, identities: [], atMaximum: false };
                break;
            case VillagerIndex.Minau: {
                const atMaximum = this.level >= measurementCount;
                this.nextUnlock = {
                    kind: "measurement", requiredLevel, identities: atMaximum ? [] : [requiredLevel - 1], atMaximum,
                };
                break;
            }
            case VillagerIndex.Bolaia:
                this.nextUnlock = { kind: "study-rate", requiredLevel, identities: [], atMaximum: false };
                break;
        }
    }

    prepareCharacterRates(contexts: VillagerCharacterInput[], inputs: VillagerSharedGrowthInputs): void {
        let roleMultiplier = 1;
        if (this.index === VillagerIndex.Polonai && Math.min(18, this.level) < 13) {
            roleMultiplier = Math.pow(1.5, inputs.earlyExplorerExpUpgrade);
        } else if (this.index === VillagerIndex.Cosmo) {
            roleMultiplier = 1 + inputs.cosmoFountainPercent / 100;
        }

        const enthusiasm = Math.floor(this.opals / 10) * inputs.enthusiasmPerTen;
        const MULTI_GROUP = { id: "multipliers" } as const;
        const ADDITIVE_GROUP = { id: "additive" } as const;

        const sharedAccountMultiplierContributors: BreakdownContributor[] = [
            multiplierContributor("villager.compass", "Compass — Villager EXP", 1 + inputs.compassPercent / 100, { sourceDomain: "compass" }),
            multiplierContributor("villager.legend", "Legend Talent — Villager EXP", 1 + inputs.legendPercent / 100, { sourceDomain: "legendTalents" }),
            multiplierContributor("villager.pristine", "Sneaking Pristine Charm — Villager EXP", 1 + inputs.pristinePercent / 100, { sourceDomain: "sneaking" }),
            multiplierContributor("villager.companion", "Companion — Villager EXP", 1 + 2 * inputs.companionBonus, { sourceDomain: "companions" }),
            multiplierContributor("villager.jar", "Jar Collectibles — Villager EXP", 1 + inputs.jarPercent / 100, { sourceDomain: "hole" }),
            multiplierContributor("villager.eventShop", "Event Shop — Villager EXP", 1 + 25 * Number(inputs.eventShopOwned) / 100, { sourceDomain: "eventShop" }),
            multiplierContributor("villager.tomeEpilogue", "Tome Epilogue — Villager EXP", 1 + inputs.lorePercent / 100, { sourceDomain: "tome" }),
            multiplierContributor("villager.bundle", "Gem Shop — Villager Bundle", 1 + 50 * inputs.bundleBonus / 100, { sourceDomain: "bundles" }),
        ];
        const sharedAccountMultiplierSubPools: ContributionPool[] = [
            {
                id: "villager.sharedAccMulti.base",
                label: "Base",
                kind: "base",
                contributors: [baseContributor("villager.sharedAccMulti.base1", "Base", 1)],
            },
            {
                id: "villager.sharedAccMulti.factors",
                label: "Account Multipliers",
                displayGroup: MULTI_GROUP,
                kind: "multiply",
                contributors: sharedAccountMultiplierContributors,
            },
            { id: "villager.sharedAccMulti.floor", label: "Floor", kind: "clamp", min: 1, transformLabel: "Account Multiplier Floor", contributors: [] },
        ];
        const sharedLateMultipliers: BreakdownContributor[] = [
            multiplierContributor("villager.exotic", "Farming Exotic Market — Villager EXP", 1 + inputs.exoticPercent / 100, { sourceDomain: "farming" }),
            multiplierContributor("villager.arcade", "Arcade — Villager EXP", 1 + inputs.arcadePercent / 100, { sourceDomain: "arcade" }),
            multiplierContributor("villager.grimoire", "Grimoire — Villager EXP", 1 + inputs.grimoirePercent / 100, { sourceDomain: "grimoire" }),
            multiplierContributor("villager.tesseract", "Tesseract — Villager EXP", 1 + inputs.arcanePercent / 100, { sourceDomain: "tesseract" }),
            multiplierContributor("villager.equalSpread", "Majik — Equal Spread", 1 + inputs.equalSpreadPercent / 100, { sourceDomain: "hole" }),
        ];
        const sharedAdditiveContributors: BreakdownContributor[] = [
            percentContributor("villager.bravery", "Bravery Monument", inputs.bravery, { sourceDomain: "hole" }),
            percentContributor("villager.justice", "Justice Monument", inputs.justice, { sourceDomain: "hole" }),
            percentContributor("villager.wisdom", "Wisdom Monument", inputs.wisdom, { sourceDomain: "hole" }),
            percentContributor("villager.slabMeasurement", "Measurement — Slab Items", inputs.slabItemsMeasurement, { sourceDomain: "hole" }),
            percentContributor("villager.contentedCreator", "Majik — Contented Creator", inputs.contentedCreator, { sourceDomain: "hole" }),
            percentContributor("villager.enhancedMajik", "Majik — Cosmo, Enhance!", inputs.enhancedMajik, { sourceDomain: "hole" }),
            percentContributor("villager.gloomieSchematic", "Schematic — Gloomie Colony", inputs.gloomieSchematic, { sourceDomain: "hole" }),
            percentContributor("villager.gloomieCard", "Card — Gloomie", inputs.gloomieCardPercent, { sourceDomain: "cards" }),
            percentContributor("villager.bell", "The Bell", inputs.bell, { sourceDomain: "hole" }),
            percentContributor("villager.tomeMeasurement", "Measurement — Tome Score", inputs.tomeMeasurement, { sourceDomain: "hole" }),
            percentContributor("villager.summoning", "Summoning — Villager EXP", inputs.summoningPercent, { sourceDomain: "summoning" }),
            percentContributor("villager.vault", "Upgrade Vault — Villager EXP", inputs.vaultPercent, { sourceDomain: "upgradeVault" }),
        ];
        const sharedBreakdown = createStatBreakdown({
            id: "hole.villager.shared.expPerOpal",
            name: "Shared Villager EXP Bonuses",
            format: "ratePerHour",
            suffix: " / Opal / hr",
            pools: [
                {
                    id: "villager.shared.opalExp",
                    label: "Base",
                    kind: "base",
                    contributors: [
                        baseContributor("villager.shared.opalExpPerHour", "EXP per Invested Opal", inputs.opalExp, { sourceDomain: "hole" }),
                    ],
                },
                {
                    id: "villager.shared.accountMulti",
                    label: "Account Multipliers",
                    kind: "multiply",
                    subPools: sharedAccountMultiplierSubPools,
                    contributors: [],
                },
                {
                    id: "villager.shared.lateMulti",
                    label: "Multipliers",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: sharedLateMultipliers,
                },
                {
                    id: "villager.shared.additive",
                    label: "Additive Bonuses",
                    displayGroup: ADDITIVE_GROUP,
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: sharedAdditiveContributors,
                },
            ],
        });
        const sharedAccountRaw = multiplyContributors(sharedAccountMultiplierContributors);
        const sharedLateMultiTotal = multiplyContributors(sharedLateMultipliers);
        const sharedAdditiveTotal = sumContributors(sharedAdditiveContributors);

        this.characterRates = contexts.map(context => {
            const statueContributor = multiplierContributor("villager.statue", "Statue — Villager EXP", 1 + context.statueBonus / 100, { sourceDomain: "statues" });
            const accountMultiplierContributors: BreakdownContributor[] = [
                ...sharedAccountMultiplierContributors.slice(0, 4),
                statueContributor,
                ...sharedAccountMultiplierContributors.slice(4),
            ];
            const accountMultiplierSubPools: ContributionPool[] = [
                {
                    id: "villager.accMulti.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("villager.accMulti.base1", "Base", 1)],
                },
                {
                    id: "villager.accMulti.factors",
                    label: "Account Multipliers",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: accountMultiplierContributors,
                },
                { id: "villager.accMulti.floor", label: "Floor", kind: "clamp", min: 1, transformLabel: "Account Multiplier Floor", contributors: [] },
            ];

            const breakdown = createStatBreakdown({
                id: `hole.villager.${this.index}.player.${context.playerId}.expPerHour`,
                name: `${this.name} EXP Rate`,
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: "villager.roleAndOpalBase",
                        label: "Base",
                        kind: "base",
                        contributors: [baseContributor("villager.roleMultiplier", "Role Multiplier", Math.max(1, roleMultiplier), { sourceDomain: "hole" })],
                    },
                    {
                        id: "villager.opalExp",
                        label: "Opal Rate",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("villager.opalExpPerHour", "EXP per Invested Opal", inputs.opalExp, { sourceDomain: "hole" }),
                        ],
                    },
                    {
                        id: "villager.accountMulti",
                        label: "Account Multipliers",
                        kind: "multiply",
                        subPools: accountMultiplierSubPools,
                        contributors: [],
                    },
                    {
                        id: "villager.opalsAndLateMulti",
                        label: "Multipliers",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("villager.investedOpals", "Invested Opals", this.opals, { sourceDomain: "hole", note: `${this.opals} Opals` }),
                            multiplierContributor("villager.gemUpgrade", "Gem Shop — Villager EXP", 1 + this.purchasedExpUpgrade, { sourceDomain: "gemShop" }),
                            ...sharedLateMultipliers,
                        ],
                    },
                    {
                        id: "villager.additive",
                        label: "Additive Bonuses",
                        displayGroup: ADDITIVE_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            ...sharedAdditiveContributors.slice(0, 4),
                            percentContributor("villager.enthusiasm", "Majik — Opal Enthusiasm", enthusiasm, { sourceDomain: "hole" }),
                            ...sharedAdditiveContributors.slice(4),
                        ],
                    },
                ],
            });
            const summaryAccountSubPools: ContributionPool[] = [
                {
                    id: "villager.summary.accMulti.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("villager.summary.accMulti.base1", "Base", 1)],
                },
                {
                    id: "villager.summary.accMulti.factors",
                    label: "Account Multipliers",
                    displayGroup: MULTI_GROUP,
                    kind: "multiply",
                    contributors: [
                        statueContributor,
                        multiplierContributor("villager.summary.sharedAccountMulti", "Shared Account Multipliers", sharedAccountRaw, { sourceDomain: "hole" }),
                    ],
                },
                { id: "villager.summary.accMulti.floor", label: "Floor", kind: "clamp", min: 1, transformLabel: "Account Multiplier Floor", contributors: [] },
            ];
            const villagerSummaryBreakdown = createStatBreakdown({
                id: `hole.villager.${this.index}.player.${context.playerId}.summary`,
                name: `${this.name} EXP Rate`,
                format: "ratePerHour",
                suffix: " / hr",
                pools: [
                    {
                        id: "villager.summary.base",
                        label: "Base",
                        kind: "base",
                        contributors: [
                            baseContributor("villager.summary.opalExp", "EXP per Invested Opal", inputs.opalExp, { sourceDomain: "hole" }),
                        ],
                    },
                    {
                        id: "villager.summary.accountMulti",
                        label: "Account Multipliers",
                        kind: "multiply",
                        subPools: summaryAccountSubPools,
                        contributors: [],
                    },
                    {
                        id: "villager.summary.multipliers",
                        label: "Multipliers",
                        displayGroup: MULTI_GROUP,
                        kind: "multiply",
                        contributors: [
                            multiplierContributor("villager.summary.investedOpals", "Invested Opals", this.opals, { sourceDomain: "hole", note: `${this.opals} Opals` }),
                            multiplierContributor("villager.summary.roleMultiplier", "Role / Fountain Bonus", Math.max(1, roleMultiplier), { sourceDomain: "hole" }),
                            multiplierContributor("villager.summary.gemUpgrade", "Gem Shop — Villager EXP", 1 + this.purchasedExpUpgrade, { sourceDomain: "gemShop" }),
                            multiplierContributor("villager.summary.sharedMulti", "Shared Villager Multipliers", sharedLateMultiTotal, { sourceDomain: "hole" }),
                        ],
                    },
                    {
                        id: "villager.summary.additive",
                        label: "Additive Bonuses",
                        displayGroup: ADDITIVE_GROUP,
                        kind: "addPercent",
                        percentMode: "factor",
                        contributors: [
                            percentContributor("villager.summary.enthusiasm", "Majik — Opal Enthusiasm", enthusiasm, { sourceDomain: "hole" }),
                            percentContributor("villager.summary.sharedAdditive", "Shared Additive Bonuses", sharedAdditiveTotal, { sourceDomain: "hole" }),
                        ],
                    },
                ],
            });
            const additiveBonus = inputs.bravery + inputs.justice + inputs.wisdom
                + inputs.slabItemsMeasurement + enthusiasm + inputs.contentedCreator
                + inputs.enhancedMajik + inputs.gloomieSchematic + inputs.gloomieCardPercent
                + inputs.bell + inputs.tomeMeasurement + inputs.summoningPercent + inputs.vaultPercent;
            const accountMultiplier = (1 + inputs.compassPercent / 100) * (1 + inputs.legendPercent / 100)
                * (1 + inputs.pristinePercent / 100) * (1 + 2 * inputs.companionBonus)
                * (1 + context.statueBonus / 100) * (1 + inputs.jarPercent / 100)
                * (1 + 25 * Number(inputs.eventShopOwned) / 100) * (1 + inputs.lorePercent / 100)
                * (1 + 50 * inputs.bundleBonus / 100);
            const growth: VillagerGrowthInputs = {
                roleMultiplier, opalExp: inputs.opalExp, accountMultiplier, exoticBonus: inputs.exoticPercent,
                arcadeBonus: inputs.arcadePercent, grimoireBonus: inputs.grimoirePercent,
                arcaneBonus: inputs.arcanePercent, equalSpreadBonus: inputs.equalSpreadPercent, additiveBonus,
            };
            return {
                ...context,
                inputs: growth,
                expPerHour: breakdown.value,
                statueFactor: 1 + context.statueBonus / 100,
                breakdown,
                sharedBreakdown,
                villagerSummaryBreakdown,
            };
        });
    }

    calculateExpRate(inputs: VillagerGrowthInputs): number {
        return Math.max(1, inputs.roleMultiplier) * inputs.opalExp * Math.max(1, inputs.accountMultiplier)
            * this.opals * (1 + this.purchasedExpUpgrade)
            * (1 + inputs.exoticBonus / 100) * (1 + inputs.arcadeBonus / 100)
            * (1 + inputs.grimoireBonus / 100) * (1 + inputs.arcaneBonus / 100)
            * (1 + inputs.equalSpreadBonus / 100) * (1 + inputs.additiveBonus / 100);
    }
}

export class Villagers {
    static getVillagers(): Villager[] {
        return villagerMetadata.map((metadata, index) => new Villager(index, metadata.name, metadata.title));
    }
}
