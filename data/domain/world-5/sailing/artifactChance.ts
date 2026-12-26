import { getCompanionActiveBonus, isCompanionLevelTwo } from "../../companions";
import type { Companion } from "../../companions";
import type { Account } from "../../account";
import type { EventShop } from "../../eventShop";
import type { UpgradeVault } from "../../upgradeVault";
import type { Player } from "../../player";
import type { Bribe } from "../../world-1/bribes";
import type { Arcade } from "../../world-2/arcade";
import type { Alchemy } from "../../world-2/alchemy/alchemy";
import type { KillRoy } from "../../world-2/killroy";
import type { Votes } from "../../world-2/votes";
import type { Breeding } from "../../world-4/breeding";
import type { Lab } from "../../world-4/lab";
import type { Tome } from "../../world-4/tome";
import type { Button } from "../../world-7/button";
import type { Gaming } from "../gaming";
import type { Hole } from "../hole/hole";
import type { Sailing } from "./sailing";
import { ArtifactStatus, type Artifact } from "./artifacts";
import type { Farming } from "../../world-6/farming";
import type { Sneaking } from "../../world-6/sneaking";
import type { Summoning } from "../../world-6/summoning";
import type { JellyOperator } from "../../world-7/jellyOperator";
import type { ResearchGrid } from "../../world-7/research";
import type { Spelunking } from "../../world-7/spelunking";
import type { SushiStation } from "../../world-7/sushi";
import type { Menagerie } from "../../menagerie";
import type { OreMunchers } from "../../world-1/oreMunchers";
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    multiplyContributors,
    percentContributor,
    sumContributors,
    type BreakdownContributor,
    type StatBreakdown,
} from "../../base/statBreakdown";

/** Selects the character with the highest Artifosho Star Sign bonus for Artifact Find. */
export const selectBestArtifactFindPlayer = (players: readonly Player[]): Player | undefined => {
    if (players.length === 0) {
        return undefined;
    }
    return players.reduce((best, candidate) => {
        const bestBonus = best.starSigns.find(sign => sign.name === 'Artifosho')?.getBonus('Artifact Find Chance') ?? 0;
        const candidateBonus = candidate.starSigns.find(sign => sign.name === 'Artifosho')?.getBonus('Artifact Find Chance') ?? 0;
        return candidateBonus > bestBonus ? candidate : best;
    }, players[0]);
};

interface SharedArtifactFindParts {
    readonly sharedAdditive: readonly BreakdownContributor[];
    readonly sharedMultipliers: readonly BreakdownContributor[];
}

const collectSharedArtifactFindParts = (
    data: Map<string, any>,
    player: Player,
): SharedArtifactFindParts => {
    const sailing = data.get('sailing') as Sailing;
    const account = data.get('account') as Account;
    const breeding = data.get('breeding') as Breeding;
    const bribes = data.get('bribes') as Bribe[];
    const arcade = data.get('arcade') as Arcade;
    const hole = data.get('hole') as Hole;
    const farming = data.get('farming') as Farming;
    const research = data.get('research') as ResearchGrid;
    const vault = data.get('upgradeVault') as UpgradeVault;
    const companions = data.get('companions') as Companion[];
    const killroy = data.get('killroy') as KillRoy;
    const button = data.get('button') as Button;
    const alchemy = data.get('alchemy') as Alchemy;
    const eventShop = data.get('eventShop') as EventShop;
    const sushi = data.get('sushi') as SushiStation;
    const summoning = data.get('summoning') as Summoning;
    const jellyOperator = data.get('jellyOperator') as JellyOperator;
    const lab = data.get('lab') as Lab;
    const tome = data.get('tome') as Tome;
    const sneaking = data.get('sneaking') as Sneaking;
    const votes = data.get('votes') as Votes;
    const gaming = data.get('gaming') as Gaming;
    const spelunking = data.get('spelunking') as Spelunking;
    const menagerie = data.get('menagerie') as Menagerie;
    const oreMunchers = data.get('oreMunchers') as OreMunchers;
    // Menagerie moves the raw sticker bonus out of the additive group when unlocked.
    const stickerIsMultiplicative = menagerie.getUnlocks()[22].owned;
    const stickerBonus = farming.getStickerBonus(2);

    let tierSixCaptainCount = 0;
    for (const captain of sailing.captains) {
        if (captain.tier === 6) {
            tierSixCaptainCount++;
        }
    }

    const artifactFindStarSign = player.starSigns.find(sign => sign.name === 'Artifosho')
        ?.getBonus('Artifact Find Chance') ?? 0;
    const companion154 = getCompanionActiveBonus(companions, 154);
    const companion154LevelTwo = Number(isCompanionLevelTwo(companions, 154));
    const companion154Obj = companions.find(c => c.id === 154)!;
    const companion43Obj = companions.find(c => c.id === 43)!;
    const companion56Obj = companions.find(c => c.id === 56)!;
    const pristineCharm2 = sneaking.pristineCharms.find(charm => charm.data.itemId === 2)!;
    const spelunkSuperbit = gaming.isSuperbitPurchased(26);
    const totalDiscoveries = spelunking.getTotalDiscoveries();

    const sharedAdditive: BreakdownContributor[] = [
        percentContributor('sailing.arti.artifact3', `Sailing Artifact — ${sailing.artifacts[3].data.name}`, sailing.artifacts[3].getBonus(), { sourceDomain: 'sailing' }),
        percentContributor('sailing.arti.shiny21', 'Breeding Shiny Pet — Artifact Find', breeding.shinyBonuses.find(bonus => bonus.data.index === 21)!.getBonus(), { sourceDomain: 'breeding' }),
        percentContributor('sailing.arti.fractal', 'Fractal Island — Artifact Find', account.getFractalIslandArtifactBonus() * 20, { sourceDomain: 'islandExpeditions' }),
        percentContributor('sailing.arti.bribe34', 'Bribe — Artifact Find', bribes.find(bribe => bribe.bribeIndex === 34)!.getBonus(), { sourceDomain: 'bribes' }),
        percentContributor('sailing.arti.enderCaptains', 'Ender Captains', 25 * Math.min(30, tierSixCaptainCount), { sourceDomain: 'sailing', cap: 750, note: `${tierSixCaptainCount} Ender Captains` }),
        percentContributor('sailing.arti.arcade32', 'Arcade — Artifact Find I', arcade.bonuses.find(bonus => bonus.index === 32)!.getBonus(), { sourceDomain: 'arcade' }),
        percentContributor('sailing.arti.arcade66', 'Arcade — Artifact Find II', arcade.bonuses.find(bonus => bonus.index === 66)!.getBonus(), { sourceDomain: 'arcade' }),
        percentContributor('sailing.arti.schematic55', `Hole Schematic — ${hole.schematics[55].data.name}`, hole.getSchematicBonus(55, 0), { sourceDomain: 'hole' }),
        percentContributor('sailing.arti.stickerAdd', 'Farming Sticker — Artifact Find (Additive)', stickerIsMultiplicative ? 0 : stickerBonus, { sourceDomain: 'farming' }),
        percentContributor('sailing.arti.research109', 'Research Grid — Artifact Find (Additive)', research.getBonusForId(109), { sourceDomain: 'research' }),
        percentContributor('sailing.arti.vault63', 'Upgrade Vault — Artifact Find', vault.getBonusForId(63), { sourceDomain: 'upgradeVault' }),
    ];

    const sharedMultipliers: BreakdownContributor[] = [
        multiplierContributor('sailing.arti.starSign', 'Star Sign — Artifosho', 1 + artifactFindStarSign / 100, { sourceDomain: 'starSigns', note: `Best: ${player.playerName}` }),
        multiplierContributor('sailing.arti.stickerMulti', 'Farming Sticker — Artifact Find (Multiplicative)', 1 + (stickerIsMultiplicative ? stickerBonus : 0) / 100, { sourceDomain: 'farming' }),
        multiplierContributor('sailing.arti.nightmariner', 'Menagerie — Nightmariner Artifact Find', sailing.getNightmarinerArtifactFindMultiplier(), { sourceDomain: 'menagerie' }),
        multiplierContributor('sailing.arti.companion154', `Companion — ${companion154Obj.name}`, Math.max(1, Math.min(2, 1 + 2 * companion154) + companion154LevelTwo), { sourceDomain: 'companions' }),
        multiplierContributor('sailing.arti.killroy', 'Killroy — Artifact Find', Math.max(1, killroy.artifactFindChanceBonus), { sourceDomain: 'killroy' }),
        multiplierContributor('sailing.arti.button3', 'The Button — Artifact Find', 1 + button.getBonusForIndex(3) / 100, { sourceDomain: 'button' }),
        multiplierContributor('sailing.arti.research106', 'Research Grid — Artifact Find Multi', 1 + research.getBonusForId(106) / 100, { sourceDomain: 'research' }),
        multiplierContributor('sailing.arti.vial', 'Alchemy Vial — Artifact Find', 1 + alchemy.getVialBonusForKey('6turtle') / 100, { sourceDomain: 'alchemy' }),
        multiplierContributor('sailing.arti.eventShop48', 'Event Shop — Artifact Find', Math.max(1, Math.pow(1.5, Number(eventShop.isBonusOwned(48)))), { sourceDomain: 'eventShop' }),
        multiplierContributor('sailing.arti.sushi7', 'Sushi Station — Artifact Find', 1 + sushi.getBonusFromIndex(7) / 100, { sourceDomain: 'sushi' }),
        multiplierContributor('sailing.arti.summoning3', 'Summoning — Artifact Find', 1 + summoning.getSummoningWinnerBonusFromIndex(3) / 100, { sourceDomain: 'summoning' }),
        multiplierContributor('sailing.arti.jelly19', `Jelly Operator — ${jellyOperator.obstructions[19].data.name}`, 1 + jellyOperator.getObstructionBonus(19) / 100, { sourceDomain: 'jellyOperator' }),
        multiplierContributor('sailing.arti.daveyJones', 'Davey Jones & Legend Talent', sailing.daveyJonesAccountBonus, { sourceDomain: 'sailing' }),
        multiplierContributor('sailing.arti.lab14', 'Lab — Artifact Find Mainframe', 1 + lab.bonuses[14].getBonus() / 100, { sourceDomain: 'lab' }),
        multiplierContributor('sailing.arti.tomeEpilogue3', 'Tome Epilogue — Artifact Find', 1 + tome.getEpilogueBonus(3) / 100, { sourceDomain: 'tome' }),
        multiplierContributor('sailing.arti.pristine2', `Sneaking Pristine Charm — ${pristineCharm2.data.name}`, 1 + (pristineCharm2.unlocked ? pristineCharm2.data.x1 : 0) / 100, { sourceDomain: 'sneaking' }),
        multiplierContributor('sailing.arti.votes20', 'Weekly Ballot — Artifact Find', 1 + votes.getCurrentBonus(20) / 100, { sourceDomain: 'votes' }),
        multiplierContributor('sailing.arti.companion43', `Companion — ${companion43Obj.name}`, 1 + getCompanionActiveBonus(companions, 43), { sourceDomain: 'companions' }),
        multiplierContributor('sailing.arti.companion56', `Companion — ${companion56Obj.name}`, Math.max(1, getCompanionActiveBonus(companions, 56) / 5), { sourceDomain: 'companions' }),
        multiplierContributor('sailing.arti.justice2', 'Hole — Justice Monument', 1 + hole.getMonumentBonus('Justice', 2) / 100, { sourceDomain: 'hole' }),
        multiplierContributor('sailing.arti.exotic45', 'Farming Exotic Market — Artifact Find', 1 + farming.getExoticMarketBonusValue(45) / 100, { sourceDomain: 'farming' }),
        multiplierContributor('sailing.arti.oreMunch02', `Ore Munchers — ${oreMunchers.munchers[0].upgrades[2].data.name}`, 1 + oreMunchers.getUpgradeBonus(0, 2) / 100, { sourceDomain: 'oreMunchers' }),
        multiplierContributor('sailing.arti.palette5', 'Gaming Palette — Artifact Find', 1 + gaming.getPaletteBonus(5) / 100, { sourceDomain: 'gaming' }),
        multiplierContributor(
            'sailing.arti.spelunkingSuperbit',
            'Spelunking Discoveries (Gaming Superbit)',
            Math.max(1, Math.pow(1.02, totalDiscoveries) * Number(spelunkSuperbit)),
            {
                sourceDomain: 'spelunking',
                note: `${totalDiscoveries} discoveries`,
                gate: spelunkSuperbit ? undefined : 'Requires Gaming Superbit',
            },
        ),
    ];

    return { sharedAdditive, sharedMultipliers };
};

const buildBoatResearchContributor = (
    id: string,
    lootUpgrades: number,
    speedUpgrades: number,
    researchBonus: number,
): BreakdownContributor => multiplierContributor(
    id,
    'Research Grid — Revival of the Undead Battalion',
    researchBonus,
    {
        sourceDomain: 'research',
        note: `${lootUpgrades + speedUpgrades} total boat upgrades`,
        gate: researchBonus > 1 ? undefined : 'Requires Lv 400+ total boat upgrades & Research',
    },
);

/** Builds the shared account-wide Artifact Find breakdown (excluding per-boat traits and Research upgrades). */
export const buildAccountArtifactFindBreakdown = (
    data: Map<string, any>,
    player: Player,
): StatBreakdown => {
    const { sharedAdditive, sharedMultipliers } = collectSharedArtifactFindParts(data, player);

    return createStatBreakdown({
        id: 'sailing.account.artifactFind',
        name: 'Base Artifact Find',
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: 'sailing.arti.base',
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor('sailing.arti.base1', 'Base', 1, { maxed: true })],
            },
            {
                id: 'sailing.arti.additive',
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: sharedAdditive,
            },
            {
                id: 'sailing.arti.multipliers',
                label: 'Multipliers',
                kind: 'multiply',
                contributors: sharedMultipliers,
            },
            { id: 'sailing.arti.floor', label: 'Floor', kind: 'clamp', min: 1, contributors: [] },
        ],
    });
};

/** Builds a concise per-boat Artifact Find breakdown rolling up shared account bonuses. */
export const buildBoatArtifactFindSummaryBreakdown = (
    data: Map<string, any>,
    boatIndex: number,
    player: Player,
): StatBreakdown => {
    const sailing = data.get('sailing') as Sailing;
    const boat = sailing.boats.find(candidate => candidate.index === boatIndex)!;
    const { sharedAdditive, sharedMultipliers } = collectSharedArtifactFindParts(data, player);
    const sharedAdditiveTotal = sumContributors(sharedAdditive);
    const sharedMultiplierTotal = multiplyContributors(sharedMultipliers);
    const captainTraitBonus = boat.captain?.traits.find(trait => trait.traitIndex === 3)?.currentBonus ?? 0;

    return createStatBreakdown({
        id: `sailing.boat.${boatIndex}.artifactFind.summary`,
        name: `Boat ${boatIndex + 1} Artifact Find`,
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: 'sailing.arti.boat.base',
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor('sailing.arti.boat.base1', 'Base', 1, { maxed: true })],
            },
            {
                id: 'sailing.arti.boat.additive',
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('sailing.arti.boat.captainTrait', 'Captain Artifact Find Trait', captainTraitBonus, { sourceDomain: 'sailing' }),
                    percentContributor('sailing.arti.boat.sharedAdditive', 'Account — Shared Additive Bonuses', sharedAdditiveTotal, { sourceDomain: 'account' }),
                ],
            },
            {
                id: 'sailing.arti.boat.multipliers',
                label: 'Multipliers',
                kind: 'multiply',
                contributors: [
                    buildBoatResearchContributor('sailing.arti.boat.research105', boat.lootUpgrades, boat.speedUpgrades, boat.daveyJonesResearchBonus),
                    multiplierContributor('sailing.arti.boat.sharedMultipliers', 'Account — Shared Multipliers', sharedMultiplierTotal, { sourceDomain: 'account', note: `Best Artifosho: ${player.playerName}` }),
                ],
            },
            { id: 'sailing.arti.boat.floor', label: 'Floor', kind: 'clamp', min: 1, contributors: [] },
        ],
    });
};

/** Builds the verified full Sailing boat artifact-find multiplier breakdown. */
export const buildBoatArtifactFindBreakdown = (
    data: Map<string, any>,
    boatIndex: number,
    player: Player,
): StatBreakdown => {
    const sailing = data.get('sailing') as Sailing;
    const boat = sailing.boats.find(candidate => candidate.index === boatIndex)!;
    const { sharedAdditive, sharedMultipliers } = collectSharedArtifactFindParts(data, player);
    const captainTrait = percentContributor(
        'sailing.arti.captainTrait',
        'Captain Artifact Find Trait',
        boat.captain?.traits.find(trait => trait.traitIndex === 3)?.currentBonus ?? 0,
        { sourceDomain: 'sailing' },
    );
    const daveyJonesIdx = sharedMultipliers.findIndex(c => c.id === 'sailing.arti.daveyJones');
    const boatResearchContributor = buildBoatResearchContributor(
        'sailing.arti.boatResearch105',
        boat.lootUpgrades,
        boat.speedUpgrades,
        boat.daveyJonesResearchBonus,
    );
    const boatMultipliers = [
        ...sharedMultipliers.slice(0, daveyJonesIdx + 1),
        boatResearchContributor,
        ...sharedMultipliers.slice(daveyJonesIdx + 1),
    ];

    return createStatBreakdown({
        id: `sailing.boat.${boatIndex}.artifactFind`,
        name: 'Artifact Find Chance Multiplier',
        format: 'multiplier',
        suffix: 'x',
        pools: [
            {
                id: 'sailing.arti.base',
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor('sailing.arti.base1', 'Base', 1, { maxed: true })],
            },
            {
                id: 'sailing.arti.additive',
                label: 'Additive Bonuses',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    sharedAdditive[0],
                    captainTrait,
                    ...sharedAdditive.slice(1),
                ],
            },
            {
                id: 'sailing.arti.multipliers',
                label: 'Multipliers',
                kind: 'multiply',
                contributors: boatMultipliers,
            },
            { id: 'sailing.arti.floor', label: 'Floor', kind: 'clamp', min: 1, contributors: [] },
        ],
    });
};

/** Calculates the boat artifact-find chance multiplier for the selected boat and character. */
export const getBoatArtifactFindMultiplier = (
    data: Map<string, any>,
    boatIndex: number,
    player: Player,
): number => buildBoatArtifactFindBreakdown(data, boatIndex, player).value;

/** Returns the shared account-wide Artifact Find additive total and multiplier product. */
export const getSharedArtifactFindTotals = (
    data: Map<string, any>,
    player: Player,
): { sharedAdditiveTotal: number; sharedMultiplierTotal: number } => {
    const { sharedAdditive, sharedMultipliers } = collectSharedArtifactFindParts(data, player);
    return {
        sharedAdditiveTotal: sumContributors(sharedAdditive),
        sharedMultiplierTotal: multiplyContributors(sharedMultipliers),
    };
};

/**
 * Returns the game's artifact tier denominator for a given island index (`AncientChances`..`VerisimilitudeChances`).
 */
export const getIslandArtifactTierDenominator = (
    sailing: Sailing,
    islandIndex: number,
    targetTier: ArtifactStatus,
): number => {
    const ancientOddPerIsland = sailing.ancientOddPerIsland;
    const ancientArtiDivisor = 1 + sailing.ancientArtiPct / 100;

    switch (targetTier) {
        case ArtifactStatus.Ancient:
            return islandIndex < 3
                ? 850
                : (1000 + (islandIndex - 3) * ancientOddPerIsland) / ancientArtiDivisor;
        case ArtifactStatus.Eldritch:
            return islandIndex < 3
                ? 900 + 250 * islandIndex
                : ((1000 + (islandIndex - 3) * ancientOddPerIsland) / ancientArtiDivisor) * 4;
        case ArtifactStatus.Sovereign:
            return islandIndex < 5
                ? 9000 + 2000 * islandIndex
                : ((1000 + 1.25 * (islandIndex - 3) * ancientOddPerIsland) / ancientArtiDivisor) * 180;
        case ArtifactStatus.Omnipotent:
            return islandIndex < 6
                ? 120000 + 40000 * islandIndex
                : 10000 * (1 + 50 * (islandIndex - 5) / 100)
                    * ((3000 + 3 * (islandIndex - 5) * ancientOddPerIsland) / ancientArtiDivisor);
        case ArtifactStatus.Transcendent:
            return islandIndex < 6
                ? 4e7 + 6e7 * islandIndex
                : 1e6 * (1 + 100 * (islandIndex - 5) / 100)
                    * Math.max(1, Math.pow(1.7, Math.max(0, islandIndex - 7)))
                    * (1 + 50 * Math.max(0, islandIndex - 9) / 100)
                    * ((10000 + 5000 * (islandIndex - 5) * (ancientOddPerIsland / 960)) / ancientArtiDivisor);
        case ArtifactStatus.Verisimilitude:
            return islandIndex < 6
                ? 5e14 * Math.pow(3, islandIndex)
                : 1e16 * (1 + 10 * (islandIndex - 5) / 100)
                    * Math.max(1, Math.pow(1.4, Math.max(0, islandIndex - 7)))
                    * (1 + 10 * Math.max(0, islandIndex - 9) / 100)
                    * ((10000 + 1000 * (islandIndex - 5) * (ancientOddPerIsland / 960)) / ancientArtiDivisor);
        default:
            return 0;
    }
};

/**
 * Returns the next-tier find denominator for an artifact on an island, or `null` when
 * the artifact is locked, maxed, or its next tier is not unlocked yet.
 */
export const getArtifactNextTierDenominator = (
    sailing: Sailing,
    islandIndex: number,
    artifact: Artifact,
): number | null => {
    if (!artifact.unlocked) {
        return null;
    }

    switch (artifact.status) {
        case ArtifactStatus.Unobtained:
            return artifact.data.baseFindChance;
        case ArtifactStatus.Obtained:
            return getIslandArtifactTierDenominator(sailing, islandIndex, ArtifactStatus.Ancient);
        case ArtifactStatus.Ancient:
            return sailing.eldritchUnlocked
                ? getIslandArtifactTierDenominator(sailing, islandIndex, ArtifactStatus.Eldritch)
                : null;
        case ArtifactStatus.Eldritch:
            return sailing.sovereignUnlocked
                ? getIslandArtifactTierDenominator(sailing, islandIndex, ArtifactStatus.Sovereign)
                : null;
        case ArtifactStatus.Sovereign:
            return sailing.omnipotentUnlocked
                ? getIslandArtifactTierDenominator(sailing, islandIndex, ArtifactStatus.Omnipotent)
                : null;
        case ArtifactStatus.Omnipotent:
            return sailing.transcendentUnlocked
                ? getIslandArtifactTierDenominator(sailing, islandIndex, ArtifactStatus.Transcendent)
                : null;
        case ArtifactStatus.Transcendent:
            return sailing.verisimilitudeUnlocked
                ? getIslandArtifactTierDenominator(sailing, islandIndex, ArtifactStatus.Verisimilitude)
                : null;
        default:
            return null;
    }
};

/**
 * Calculates the probability (0..1) that opening a single chest from `islandIndex`
 * with effective `chestArtifactMultiplier` finds at least one artifact upgrade.
 * Matches `_customBlock_Sailing("ArtifactChance", 1, 0) / 100`.
 */
export const getIslandChestArtifactChance = (
    sailing: Sailing,
    islandIndex: number,
    chestArtifactMultiplier: number,
): number => {
    const island = sailing.islands[islandIndex];
    if (!island) {
        return 0;
    }

    let missProbability = 1;
    let hasEligible = false;
    for (const artifact of island.artifacts) {
        const denom = getArtifactNextTierDenominator(sailing, islandIndex, artifact);
        if (denom === null || denom <= 0) {
            continue;
        }
        hasEligible = true;
        const singleChance = Math.min(1, Math.max(0, chestArtifactMultiplier / denom));
        missProbability *= 1 - singleChance;
    }

    return hasEligible ? Math.min(1, Math.max(0, 1 - missProbability)) : 0;
};
