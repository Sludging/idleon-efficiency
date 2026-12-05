import type { Account } from './account';
import type { Achievement } from './achievements';
import {
    compositeContributor,
    createStatBreakdown,
    percentContributor,
    sumContributors,
    type ContributionPool,
    type SoftcapStage,
    type StatBreakdown,
} from './base/statBreakdown';
import { Card } from './cards';
import { EquipmentBonus } from './equipment-effects';
import type { Player } from './player';
import { getStatCards } from './player-stats';
import type { Speedrun } from './speedrun';
import { getStampBonusForKey, type Stamp } from './world-1/stamps';
import { StatusType, type PlayerStatues } from './world-1/statues';
import type { Alchemy } from './world-2/alchemy/alchemy';
import type { Arcade } from './world-2/arcade';
import type { Construction } from './world-3/construction/construction';
import type { Deathnote } from './world-3/construction/deathnote';
import type { SaltLick } from './world-3/construction/saltLick';
import type { Prayer } from './world-3/prayers';
import type { Breeding } from './world-4/breeding';
import type { Hole } from './world-5/hole/hole';
import type { Sailing } from './world-5/sailing/sailing';

export const MULTIKILL_W7_SOFTCAP_STAGES: readonly SoftcapStage[] = [
    { mode: 'linearBand', threshold: 250, baseValue: 98.14, divisor: 50 },
    { mode: 'linearBand', threshold: 200, baseValue: 95.6, divisor: 20 },
    { mode: 'linearBand', threshold: 150, baseValue: 90.6, divisor: 10 },
    { mode: 'linearBand', threshold: 100, baseValue: 80.6, divisor: 5 },
    { mode: 'linearBand', threshold: 50, baseValue: 47.3, divisor: 1.5 },
    { mode: 'linearBand', threshold: 20, baseValue: 20, divisor: 1.1 },
];

export const diminishMultikill = (percent: number): number => {
    for (const stage of MULTIKILL_W7_SOFTCAP_STAGES) {
        if (stage.mode === 'linearBand' && percent >= stage.threshold) {
            return stage.baseValue + (percent - stage.threshold) / stage.divisor;
        }
    }
    return percent;
};

export const countUnlockedOnyxStatues = (account: Account, statues: readonly PlayerStatues[]): number => {
    if (!account.onyxStatuesUnlocked) {
        return 0;
    }
    const onyxStatueIds = new Set<number>();
    for (const playerStatues of statues) {
        for (const statue of playerStatues.statues) {
            if (statue.type >= StatusType.Onyx) {
                onyxStatueIds.add(statue.index);
            }
        }
    }
    return onyxStatueIds.size;
};

export const createEmptyBaseMultikillBreakdown = (): StatBreakdown => createStatBreakdown({
    id: 'player.baseMultikill',
    name: 'Base Multikill',
    format: 'percent',
    suffix: '%',
    pools: [],
});

export const createEmptyMultikillPerTierBreakdown = (): StatBreakdown => createStatBreakdown({
    id: 'player.multikillPerTier',
    name: 'Multikill Per Tier',
    format: 'percent',
    suffix: '%',
    pools: [],
});

export interface MultikillPerTierOptions {
    undiminished?: boolean;
}

export const buildBaseMultikillBreakdown = (
    data: Map<string, any>,
    player: Player,
): StatBreakdown => {
    const account = data.get('account') as Account;
    const achievements = data.get('achievements') as Achievement[];
    const construction = data.get('construction') as Construction;
    const hole = data.get('hole') as Hole;
    const saltLick = data.get('saltLick') as SaltLick;
    const stamps = data.get('stamps') as Stamp[][];
    const statues = data.get('statues') as PlayerStatues[];

    const mapId = player.currentMapId;
    const assignedToCove = hole.playerLocationData[player.playerID] === 17;

    if (mapId === 216 && assignedToCove) {
        const coveUpgrade = hole.cove.upgrades[15];
        return createStatBreakdown({
            id: 'player.baseMultikill',
            name: 'Base Multikill',
            format: 'percent',
            suffix: '%',
            pools: [
                {
                    id: 'player.baseMultikill.cove',
                    label: 'Base Multikill Sources',
                    kind: 'addPercent',
                    percentMode: 'raw',
                    contributors: [
                        percentContributor(
                            'player.baseMultikill.coveUpgrade15',
                            coveUpgrade.name,
                            coveUpgrade.getBonus(),
                            { sourceDomain: 'hole' },
                        ),
                    ],
                },
            ],
        });
    }

    const starSignBonus = player.starSigns.reduce((sum, sign) => sum + sign.getBonus('Total Multikill'), 0);
    const saltLickBonus = saltLick.getBonus(8);
    const stampBonus = getStampBonusForKey(stamps, 'Overkill');
    const deathNoteLevel = construction.buildings.find(building => building.index === 2)!.level;
    const deathNoteBuildingBonus = 2 * deathNoteLevel;
    const gearBonus = player.gear.getBonus(EquipmentBonus.Multikill);

    // Achievement 148 returns 0 or 1, so the cap of 5 keeps the value unchanged.
    const achieve148 = achievements[148];
    const achieve148Bonus = Math.min(5, Number(achieve148.completed));
    const achieve122 = achievements[122];
    const achieve122Bonus = 6 * Number(achieve122.completed);
    const achieve123 = achievements[123];
    const achieve123Bonus = 2 * Number(achieve123.completed);
    const onyxStatueCount = countUnlockedOnyxStatues(account, statues);
    const onyxTalentBonus = onyxStatueCount * player.getTalentBonusAtInputs(654, player.finalTalentInputs);

    const ach123AndOnyx = compositeContributor(
        'player.baseMultikill.group.ach123AndOnyx',
        'Achievements and Onyx Statues',
        'addPercent',
        [
            percentContributor(
                'player.baseMultikill.achieve123',
                achieve123.data.name,
                achieve123Bonus,
                { sourceDomain: 'achievements', cap: 2 },
            ),
            percentContributor(
                'player.baseMultikill.talent654',
                'Monolithialism',
                onyxTalentBonus,
                { sourceDomain: 'talents' },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const ach122Group = compositeContributor(
        'player.baseMultikill.group.ach122',
        'Achievements',
        'addPercent',
        [
            percentContributor(
                'player.baseMultikill.achieve122',
                achieve122.data.name,
                achieve122Bonus,
                { sourceDomain: 'achievements', cap: 6 },
            ),
            ach123AndOnyx,
        ],
        sumContributors,
        { transparent: true },
    );

    const ach148Group = compositeContributor(
        'player.baseMultikill.group.ach148',
        'Achievements',
        'addPercent',
        [
            percentContributor(
                'player.baseMultikill.achieve148',
                achieve148.data.name,
                achieve148Bonus,
                { sourceDomain: 'achievements', cap: 1 },
            ),
            ach122Group,
        ],
        sumContributors,
        { transparent: true },
    );

    const stampAndBuilding = compositeContributor(
        'player.baseMultikill.group.stampAndBuilding',
        'Stamps and Construction',
        'addPercent',
        [
            percentContributor(
                'player.baseMultikill.stamps',
                'Multikill Stamps',
                stampBonus,
                { sourceDomain: 'stamps' },
            ),
            percentContributor(
                'player.baseMultikill.deathNoteBuilding',
                'Death Note Building',
                deathNoteBuildingBonus,
                { sourceDomain: 'construction' },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const gearAndAchievements = compositeContributor(
        'player.baseMultikill.group.gearAndAchievements',
        'Equipment and Achievements',
        'addPercent',
        [
            percentContributor(
                'player.baseMultikill.equipment',
                'Equipment & Obols',
                gearBonus,
                { sourceDomain: 'equipment' },
            ),
            ach148Group,
        ],
        sumContributors,
        { transparent: true },
    );

    const pools: ContributionPool[] = [
        {
            id: 'player.baseMultikill.sources',
            label: 'Base Multikill Sources',
            kind: 'addPercent',
            percentMode: 'raw',
            contributors: [
                percentContributor(
                    'player.baseMultikill.starSigns',
                    'Cullingo Star Sign',
                    starSignBonus,
                    { sourceDomain: 'starSigns' },
                ),
                percentContributor(
                    'player.baseMultikill.saltLick8',
                    'Multikill Salt Lick',
                    saltLickBonus,
                    { sourceDomain: 'saltLick' },
                ),
                stampAndBuilding,
                gearAndAchievements,
            ],
        },
    ];

    if (mapId >= 300) {
        pools.push({
            id: 'player.baseMultikill.w7Softcap',
            label: 'World 7 Diminishing Returns',
            kind: 'softcap',
            stages: MULTIKILL_W7_SOFTCAP_STAGES,
            transformLabel: 'World 7 Diminishing Returns',
            contributors: [],
        });
    }

    return createStatBreakdown({
        id: 'player.baseMultikill',
        name: 'Base Multikill',
        format: 'percent',
        suffix: '%',
        pools,
    });
};

export const buildMultikillPerTierBreakdown = (
    data: Map<string, any>,
    player: Player,
    options: MultikillPerTierOptions = {},
): StatBreakdown => {
    const alchemy = data.get('alchemy') as Alchemy;
    const arcade = data.get('arcade') as Arcade;
    const breeding = data.get('breeding') as Breeding;
    const deathnote = data.get('deathnote') as Deathnote;
    const hole = data.get('hole') as Hole;
    const prayers = data.get('prayers') as Prayer[];
    const sailing = data.get('sailing') as Sailing;
    const speedrun = data.get('speedrun') as Speedrun;

    const mapId = player.currentMapId;
    const assignedToCove = hole.playerLocationData[player.playerID] === 17;

    if (mapId === 216 && assignedToCove) {
        const coveUpgrade = hole.cove.upgrades[6];
        return createStatBreakdown({
            id: 'player.multikillPerTier',
            name: 'Multikill Per Tier',
            format: 'percent',
            suffix: '%',
            pools: [
                {
                    id: 'player.multikillPerTier.cove',
                    label: 'Multikill Per Tier Sources',
                    kind: 'addPercent',
                    percentMode: 'raw',
                    contributors: [
                        percentContributor(
                            'player.multikillPerTier.coveUpgrade6',
                            coveUpgrade.name,
                            coveUpgrade.getBonus(),
                            { sourceDomain: 'hole' },
                        ),
                    ],
                },
            ],
        });
    }

    const worldIndex = Math.floor(mapId / 50);
    const worldRankBonus = deathnote.getWorldRank(worldIndex);
    const minibossRankBonus = deathnote.getMinibossRank();
    const vialBonus = alchemy.getVialBonusForKey('Overkill');
    const vialName = alchemy.vials.find(vial => vial.data.bonusKey === 'Overkill')!.data.name;
    const radiusBonus = player.activeBuffs.some(buff => buff.skillIndex === 46)
        ? player.getTalentBonusAtInputs(46, player.finalTalentInputs, true)
        : 0;
    const speedrunBonus = speedrun.accountMultikillPerTierBonus;
    const arcadeBonus = arcade.bonuses[8].getBonus();
    const artifact26 = sailing.artifacts.find(artifact => artifact.index === 26)!;
    const artifact26Bonus = artifact26.getBonus();
    const manaIsLifeBonus = player.activeBuffs.some(buff => buff.skillIndex === 469)
        ? player.getTalentBonusAtInputs(469, player.finalTalentInputs, true)
        : 0;
    const chipBonus = player.getChipBonus('mkill');
    const gearBonus = player.gear.getBonus(EquipmentBonus.MultikillPerTier);
    const measurement9 = hole.measurements.find(measurement => measurement.index === 9)!;
    const measurement9Bonus = measurement9.getBonus();
    const card80Bonus = Card.GetTotalBonusForId(getStatCards(player), 80);
    const starSignBonus = player.starSigns.reduce((sum, sign) => sum + sign.getBonus('Multikill Per Tier'), 0);
    const prayer16 = prayers.find(prayer => prayer.index === 16)!;
    const prayer16Bonus = prayer16.getBonusForPlayer(player);
    const shiny4Bonus = breeding.shinyBonuses.find(bonus => bonus.data.index === 4)!.getBonus();
    const postOffice13b = player.getPostOfficeBonus('13b');
    const activeBubbleBonus = player.activeBubbles.some(bubble => bubble.data.bonusKey === 'MKtierACTIVE')
        ? alchemy.getBubbleBonusForKey('MKtierACTIVE', player)
        : 0;
    const cardSet11Bonus = player.cardInfo!.getBonusForId(11);

    // Preserve the game's Multikill Per Tier addition order through transparent groups.
    const radiusAndSpeedrun = compositeContributor(
        'player.multikillPerTier.group.voidwalker',
        'Voidwalker Bonuses',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.voidRadius',
                'Void Radius',
                radiusBonus,
                { sourceDomain: 'talents' },
            ),
            percentContributor(
                'player.multikillPerTier.masterOfTheSystem',
                'Master of the System',
                speedrunBonus,
                { sourceDomain: 'speedrun' },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const artifactAndMana = compositeContributor(
        'player.multikillPerTier.group.artifactAndMana',
        'Artifact and Mana Is Life',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.artifact26',
                artifact26.data.name,
                artifact26Bonus,
                { sourceDomain: 'sailing' },
            ),
            percentContributor(
                'player.multikillPerTier.manaIsLife',
                'Mana Is Life',
                manaIsLifeBonus,
                { sourceDomain: 'talents' },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const cardAndSign = compositeContributor(
        'player.multikillPerTier.group.cardAndSign',
        'Cards and Star Signs',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.cards',
                'Multikill Per Tier Cards',
                card80Bonus,
                { sourceDomain: 'cards' },
            ),
            percentContributor(
                'player.multikillPerTier.starSigns',
                'Killian Maximus Star Sign',
                starSignBonus,
                { sourceDomain: 'starSigns' },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const prayerAndShiny = compositeContributor(
        'player.multikillPerTier.group.prayerAndShiny',
        'Prayers and Shiny Pets',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.prayer16',
                prayer16.data.name,
                prayer16Bonus,
                { sourceDomain: 'prayers' },
            ),
            percentContributor(
                'player.multikillPerTier.shiny4',
                'Multikill Per Tier Shiny Pets',
                shiny4Bonus,
                { sourceDomain: 'breeding' },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const gearAndHoleGroup = compositeContributor(
        'player.multikillPerTier.group.gearAndHole',
        'Equipment, Hole, Cards, Prayers',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.equipment',
                'Equipment & Obols',
                gearBonus,
                { sourceDomain: 'equipment' },
            ),
            percentContributor(
                'player.multikillPerTier.holeMeasurement9',
                measurement9.data.description,
                measurement9Bonus,
                { sourceDomain: 'hole' },
            ),
            cardAndSign,
            prayerAndShiny,
        ],
        sumContributors,
        { transparent: true },
    );

    const chipCluster = compositeContributor(
        'player.multikillPerTier.group.chipCluster',
        'Chip and Gear Group',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.chip',
                'Galvanic Nanochip',
                chipBonus,
                { sourceDomain: 'lab' },
            ),
            gearAndHoleGroup,
        ],
        sumContributors,
        { transparent: true },
    );

    const postOfficeCluster = compositeContributor(
        'player.multikillPerTier.group.postOfficeCluster',
        'Post Office, Bubble, Card Set',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.postOffice13b',
                'Utilitarian Capsule',
                postOffice13b,
                { sourceDomain: 'postOffice' },
            ),
            percentContributor(
                'player.multikillPerTier.activeBubble',
                'Kill Per Kill Active Bubble',
                activeBubbleBonus,
                { sourceDomain: 'alchemy' },
            ),
            percentContributor(
                'player.multikillPerTier.cardSet11',
                'Card Set Bonus',
                cardSet11Bonus,
                { sourceDomain: 'cards' },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const arcadeCluster = compositeContributor(
        'player.multikillPerTier.group.arcadeCluster',
        'Arcade to Card Set',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.arcade8',
                'Multikill Per Tier',
                arcadeBonus,
                { sourceDomain: 'arcade' },
            ),
            artifactAndMana,
            chipCluster,
            postOfficeCluster,
        ],
        sumContributors,
        { transparent: true },
    );

    const nonWorldGroup = compositeContributor(
        'player.multikillPerTier.group.nonWorld',
        'Miniboss and Account Bonuses',
        'addPercent',
        [
            percentContributor(
                'player.multikillPerTier.deathNoteMiniboss',
                'Death Note (Minibosses)',
                minibossRankBonus,
                { sourceDomain: 'deathnote' },
            ),
            compositeContributor(
                'player.multikillPerTier.group.vialAndRest',
                'Vial and Rest',
                'addPercent',
                [
                    percentContributor(
                        'player.multikillPerTier.vial',
                        vialName,
                        vialBonus,
                        { sourceDomain: 'alchemy' },
                    ),
                    radiusAndSpeedrun,
                    arcadeCluster,
                ],
                sumContributors,
                { transparent: true },
            ),
        ],
        sumContributors,
        { transparent: true },
    );

    const pools: ContributionPool[] = [
        {
            id: 'player.multikillPerTier.sources',
            label: 'Multikill Per Tier Sources',
            kind: 'addPercent',
            percentMode: 'raw',
            contributors: [
                percentContributor(
                    'player.multikillPerTier.deathNoteWorld',
                    `Death Note (World ${worldIndex + 1})`,
                    worldRankBonus,
                    { sourceDomain: 'deathnote' },
                ),
                nonWorldGroup,
            ],
        },
    ];

    if (mapId >= 300 && !options.undiminished) {
        pools.push({
            id: 'player.multikillPerTier.w7Softcap',
            label: 'World 7 Diminishing Returns',
            kind: 'softcap',
            stages: MULTIKILL_W7_SOFTCAP_STAGES,
            transformLabel: 'World 7 Diminishing Returns',
            contributors: [],
        });
    }

    return createStatBreakdown({
        id: 'player.multikillPerTier',
        name: 'Multikill Per Tier',
        format: 'percent',
        suffix: '%',
        pools,
    });
};
