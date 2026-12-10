import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    percentContributor,
    type StatBreakdown,
} from "../base/statBreakdown";
import { getCompanionActiveBonus } from "../companions";
import { Item } from "../items";
import { initVoteBonusRepo, VoteBonusBase } from "../data/VoteBonusRepo";
import { VoteBonusModel } from "../model/voteBonusModel";
import { BallotRotation } from "../ballotRotation";

export class Votes extends Domain {
    private rotation!: BallotRotation;
    private selectedCandidateSlot: number = 0;
    private savedVotePeriod: number = -1;

    multiFromBonuses: number = 0;
    multiFromMeritocraty: number = 0;
    multiFromCompanion161: number = 0;
    bonusSources = {
        crystalCuttlefish: 0,
        equinox: 0,
        cosmo: 0,
        summoning: 0,
        eventShop7: 0,
        eventShop16: 0,
        mashedPotato: 0,
        palette: 0,
        legendTalent: 0,
        sushi: 0,
    };

    bonuses: VoteBonus[] = [];
    currentBonusIndex: number = 0;
    ongoingVoteTopOptionIndex: number = 0;
    ongoingVoteMiddleOptionIndex: number = 0;
    ongoingVoteBottomOptionIndex: number = 0;

    ongoingVoteTopOptionPercent: number = 0;
    ongoingVoteMiddleOptionPercent: number = 0;
    ongoingVoteBottomOptionPercent: number = 0;

    getRawKeys(): RawData[] {
        return [
            { key: "servervars", perPlayer: false, default: {} },
        ]
    }

    init(_allItems: Item[], _charCount: number) {
        this.bonuses = VoteBonus.fromBase(initVoteBonusRepo());
        this.rotation = BallotRotation.forBonusBallot();

        return this;
    }

    parse(data: Map<string, any>): void {
        const votes = data.get(this.getDataKey()) as Votes;
        const serverVars = data.get("servervars") as Record<string, any>;
        const optionList = data.get("OptLacc") as number[] | undefined;

        votes.selectedCandidateSlot = Number(optionList?.[308] ?? 0);
        votes.savedVotePeriod = Number(optionList?.[309] ?? -1);

        // If we are missing the vote categories, we can't do anything.
        if (!serverVars.voteCategories || serverVars.voteCategories.length == 0) {
            return;
        }
        
        votes.currentBonusIndex = (serverVars.voteCategories[0] ?? 0);

        votes.ongoingVoteTopOptionIndex = (serverVars.voteCategories[1] ?? 0);
        votes.ongoingVoteMiddleOptionIndex = (serverVars.voteCategories[2] ?? 0);
        votes.ongoingVoteBottomOptionIndex = (serverVars.voteCategories[3] ?? 0);

        votes.ongoingVoteTopOptionPercent = (serverVars.votePercent[0] ?? 0);
        votes.ongoingVoteMiddleOptionPercent = (serverVars.votePercent[1] ?? 0);
        votes.ongoingVoteBottomOptionPercent = (serverVars.votePercent[2] ?? 0);
    }

    getNextRotationAt(unixTimeSeconds: number): number {
        return this.rotation.getNextRotationAt(unixTimeSeconds);
    }

    hasVotedThisWeek(unixTimeSeconds: number): boolean {
        return Number.isInteger(this.selectedCandidateSlot)
            && this.selectedCandidateSlot >= 1
            && this.selectedCandidateSlot <= 3
            && this.savedVotePeriod === this.rotation.getPeriod(unixTimeSeconds);
    }

    getCurrentBonus = (index: number) => {
        return this.currentBonusIndex == index ? (this.bonuses.find(bonus => bonus.index == index)?.data.bonus ?? 0) * this.getBonusMultiplier() : 0;
    }

    getPotentialBonus = (index: number): number => {
        return (this.bonuses.find(bonus => bonus.index == index)?.data.bonus ?? 0) * this.getBonusMultiplier();
    }

    getPotentialBonusMultiplier = (index: number): number => {
        return 1 + this.getPotentialBonus(index) / 100;
    }

    getBonusMultiplierBreakdown = (): StatBreakdown => {
        const MULTI = { id: "multipliers", label: "Multipliers" } as const;
        return createStatBreakdown({
            id: "votes.bonusMultiplier",
            name: "Weekly Ballot Multiplier",
            format: "multiplier",
            suffix: "x",
            pools: [
                {
                    id: "votes.base",
                    label: "Base",
                    kind: "base",
                    contributors: [baseContributor("votes.base1", "Base", 1, { maxed: true })],
                },
                {
                    id: "votes.multipliers",
                    label: "Multipliers",
                    displayGroup: MULTI,
                    kind: "multiply",
                    contributors: [
                        multiplierContributor("votes.companion161", "Companion — Poppy", 1 + this.multiFromCompanion161 / 100, { sourceDomain: "companions" }),
                        multiplierContributor("votes.meritocraty9", "Meritocracy — Weekly Ballot Bonus", 1 + this.multiFromMeritocraty / 100, { sourceDomain: "meritocraty" }),
                    ],
                },
                {
                    id: "votes.additive",
                    label: "Additive Bonuses",
                    kind: "addPercent",
                    percentMode: "factor",
                    contributors: [
                        percentContributor("votes.companion41", "Companion — Crystal Cuttlefish", this.bonusSources.crystalCuttlefish, { sourceDomain: "companions" }),
                        percentContributor("votes.equinox", "Equinox — Voter Rights", this.bonusSources.equinox, { sourceDomain: "equinox" }),
                        percentContributor("votes.cosmo", "Hole Majik — Ballot Bonus", this.bonusSources.cosmo, { sourceDomain: "hole" }),
                        percentContributor("votes.summoning", "Summoning — Ballot Bonus", this.bonusSources.summoning, { sourceDomain: "summoning" }),
                        percentContributor("votes.eventShop7", "Event Shop — Ballot Bonus I", this.bonusSources.eventShop7, { sourceDomain: "eventShop" }),
                        percentContributor("votes.eventShop16", "Event Shop — Ballot Bonus II", this.bonusSources.eventShop16, { sourceDomain: "eventShop" }),
                        percentContributor("votes.companion19", "Companion — Mashed Potato", this.bonusSources.mashedPotato, { sourceDomain: "companions" }),
                        percentContributor("votes.palette32", "Gaming Palette — Ballot Bonus", this.bonusSources.palette, { sourceDomain: "gaming" }),
                        percentContributor("votes.legendTalent22", "Legend Talent — Ballot Bonus", this.bonusSources.legendTalent, { sourceDomain: "legendTalents" }),
                        percentContributor("votes.sushi50", "Sushi Station — Masago (51+ Unique Sushi)", this.bonusSources.sushi, { sourceDomain: "sushi" }),
                    ],
                },
            ],
        });
    }

    getBonusMultiplier = () => {
        // Keep Poppy, Meritocracy, and the additive vote bonuses as separate factors in game order.
        return this.getBonusMultiplierBreakdown().value;
    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        votes: Votes;
    }

    interface CapabilityMap {
        "votes.core": Votes;
    }
}

export const votesCoreStep = defineStep({
    id: "votes.core",
    owner: "votes",
    requires: [
        "equinox.parsed",
        "companions.parsed",
        "hole.core",
        "summoning.core",
        "legendTalents.core",
        "eventShop.parsed",
        "meritocraty.core",
        "gaming.core",
        "sushi.core",
    ],
    run: (votes, deps) => {
        const equinox = deps.get("equinox.parsed");
        const companions = deps.get("companions.parsed");
        const hole = deps.get("hole.core");
        const summoning = deps.get("summoning.core");
        const legendTalents = deps.get("legendTalents.core");
        const eventShop = deps.get("eventShop.parsed");
        const meritocraty = deps.get("meritocraty.core");
        const gaming = deps.get("gaming.core");
        const sushi = deps.get("sushi.core");

        const multiFromCompanion161 = getCompanionActiveBonus(companions, 161);
        const multiFromCompanion41 = getCompanionActiveBonus(companions, 41);
        const multiFromDream13 = equinox.upgrades[11].getBonus();
        const multiFromHoleCosmo = hole.majiks.IdleonUpgrades.find(upgrade => upgrade.index == 24)!.getBonus();
        const multiFromSUmmoningWinningBonus22 = summoning.summonBonuses.find(bonus => bonus.index == 22)!.getBonus();
        const multiFromEventShop7 = eventShop.isBonusOwned(7) ? 17 : 0;
        const multiFromEventShop16 = eventShop.isBonusOwned(16) ? 13 : 0;
        const multiFromGamingPalette32 = gaming.getPaletteBonus(32);
        const multiFromLegendTalents22 = legendTalents.getBonusFromIndex(22);
        const multiFromCompanion19 = getCompanionActiveBonus(companions, 19);
        // Masago's unlock bonus applies only after 51 unique Sushi are unlocked.
        const multiFromSushi50 = sushi.getUniqueSushi() > 50 ? sushi.getBonusFromIndex(50) : 0;
        votes.bonusSources.crystalCuttlefish = multiFromCompanion41;
        votes.bonusSources.equinox = multiFromDream13;
        votes.bonusSources.cosmo = multiFromHoleCosmo;
        votes.bonusSources.summoning = multiFromSUmmoningWinningBonus22;
        votes.bonusSources.eventShop7 = multiFromEventShop7;
        votes.bonusSources.eventShop16 = multiFromEventShop16;
        votes.bonusSources.mashedPotato = multiFromCompanion19;
        votes.bonusSources.palette = multiFromGamingPalette32;
        votes.bonusSources.legendTalent = multiFromLegendTalents22;
        votes.bonusSources.sushi = multiFromSushi50;
        votes.multiFromCompanion161 = multiFromCompanion161;
        votes.multiFromBonuses = multiFromCompanion41 + multiFromDream13 + multiFromHoleCosmo + multiFromSUmmoningWinningBonus22 + multiFromEventShop7 + multiFromEventShop16
            + multiFromCompanion19 + multiFromGamingPalette32 + multiFromLegendTalents22 + multiFromSushi50;

        votes.multiFromMeritocraty = meritocraty.getCurrentBonus(9);

        return votes;
    },
});

export class VoteBonus {
    constructor(public index: number, public data: VoteBonusModel) {}

    static fromBase(data: VoteBonusBase[]) {
        return data.map(bonus => new VoteBonus(bonus.index, bonus.data));
    }
}
