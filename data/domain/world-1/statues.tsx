import { range, round } from '../../utility';
import { Domain, RawData } from '../base/domain';
import { defineStep } from '../base/pipeline';
import {
    baseContributor,
    createStatBreakdown,
    multiplierContributor,
    type BreakdownContributor,
    type StatBreakdown,
} from '../base/statBreakdown';
import { initStatueRepo, StatueDataBase } from '../data/StatueRepo';
import { ImageData } from '../imageData';
import { Item } from '../items';
import { StatueDataModel } from '../model/statueDataModel';
import { Player } from '../player';

export const StatueConst = {
    LevelIndex: 0,
    ProgressIndex: 1,
    AnvilIndex: 11,
    SkillXpIndex: 17
}

export enum StatusType {
    Basic,
    Gold,
    Onyx,
    Zenith
}

export class Statue {
    public type: StatusType = StatusType.Basic;
    public level: number = 0;
    public progress: number = 0;

    public statueNumber: number = 0;

    public onyxStatueBonus: number = 2;
    public zenithStatueBonus: number = 1.5;
    public upgradeVaultStatueBonus: number = 1;
    public dragonStatueBonus: number = 1;
    public eventShopStatueBonus: number = 1;
    public voodooStatueBonus: number = 1;
    public meritocratyStatueBonus: number = 1;

    constructor(public index: number, public displayName: string, public internalName: string, public bonus: string, public statueData: StatueDataModel) {
        const StatueNumberRegex = /EquipmentStatues(\d+)/gm;
        try {
            const regexMatches = StatueNumberRegex.exec(internalName);
            if (regexMatches) {
                this.statueNumber = parseInt(regexMatches[1]);
            }
        }
        catch (e) {
            console.debug("Failed parsing statue number", e);
        }
    }

    getRequiredForNextLevel = () => {
        return 0;
    }

    getBonusBreakdown = (player: Player | undefined = undefined): StatBreakdown => {
        const talentFactor = (skillIndex: number) => Math.max(1,
            1 + (player?.talents.find(talent => talent.skillIndex == skillIndex)?.getBonus() ?? 0) / 100);
        const baseValue = this.level * this.statueData.bonus;
        const multipliers: BreakdownContributor[] = [];

        const pushTalent = (skillIndex: number, label: string) => {
            multipliers.push(
                multiplierContributor(`statue.${this.index}.talent.${skillIndex}`, label, talentFactor(skillIndex), {
                    sourceDomain: 'talents',
                }),
            );
        };

        switch (this.displayName) {
            case "Power Statue":
            case "Mining Statue":
                pushTalent(112, "Strongest Statues");
                pushTalent(127, "Shieldiest Statues");
                break;
            case "Thicc Skin Statue":
                pushTalent(127, "Shieldiest Statues");
                break;
            case "Oceanman Statue":
                pushTalent(112, "Strongest Statues");
                break;
            case "Speed Statue":
            case "Anvil Statue":
                pushTalent(292, "Shwifty Statues");
                pushTalent(307, "Straightshot Statues");
                break;
            case "Bullseye Statue":
                pushTalent(307, "Straightshot Statues");
                break;
            case "Ol Reliable Statue":
                pushTalent(292, "Shwifty Statues");
                break;
            case "Exp Statue":
            case "Lumberbob Statue":
                pushTalent(487, "Stupendous Statues");
                pushTalent(472, "Staring Statues");
                break;
            case "Beholder Statue":
                pushTalent(472, "Staring Statues");
                break;
            case "Cauldron Statue":
                pushTalent(487, "Stupendous Statues");
                break;
            case "Ehexpee Statue":
            case "Kachow Statue":
            case "Feasty Statue":
                pushTalent(37, "Skilliest Statue");
                break;
        }

        // Preserve statue bonus multiplication order: base, talents, artifact,
        // Zenith, Vault, Dragon, Event Shop, Voodoo, then Meritocracy.
        multipliers.push(
            multiplierContributor(`statue.${this.index}.onyx`, 'Onyx Statue & Artifact', this.type >= StatusType.Onyx ? this.onyxStatueBonus : 1, { sourceDomain: 'statues' }),
            multiplierContributor(`statue.${this.index}.zenith`, 'Zenith Statue', this.type >= StatusType.Zenith ? this.zenithStatueBonus : 1, { sourceDomain: 'zenithMarket' }),
            multiplierContributor(`statue.${this.index}.vault`, 'Upgrade Vault', this.upgradeVaultStatueBonus, { sourceDomain: 'upgradeVault' }),
            multiplierContributor(`statue.${this.index}.dragon`, 'Dragon Warrior Statue', this.dragonStatueBonus, { sourceDomain: 'statues' }),
            multiplierContributor(`statue.${this.index}.eventShop`, 'Event Shop', this.eventShopStatueBonus, { sourceDomain: 'eventShop' }),
            multiplierContributor(`statue.${this.index}.voodoo`, 'Voodoo Statufication (Account)', this.voodooStatueBonus, { sourceDomain: 'talents' }),
            multiplierContributor(`statue.${this.index}.meritocraty`, 'Meritocracy', this.meritocratyStatueBonus, { sourceDomain: 'meritocraty' }),
        );

        const isPercent = this.bonus.includes('%@');
        return createStatBreakdown({
            id: `statue.${this.index}`,
            name: this.displayName,
            format: isPercent ? 'percent' : 'number',
            suffix: isPercent ? '%' : '',
            pools: [
                {
                    id: `statue.${this.index}.base`,
                    label: 'Base',
                    kind: 'base',
                    contributors: [
                        baseContributor(`statue.${this.index}.levelBase`, `Level ${this.level} Base`, baseValue, { sourceDomain: 'statues' }),
                    ],
                },
                {
                    id: `statue.${this.index}.multipliers`,
                    label: 'Statue Multipliers',
                    kind: 'multiply',
                    contributors: multipliers,
                },
            ],
        });
    }

    getBonus = (player: Player | undefined = undefined): number => {
        return this.getBonusBreakdown(player).value;
    }

    getBonusText = (player: Player | undefined = undefined) => {
        const bonus = round(this.getBonus(player));
        if (this.bonus.includes("%@")) {
            return this.bonus.replace("%@", `+${bonus}% `);
        }
        return this.bonus.replace("@", `+${bonus} `);
    }

    getImageData = (): ImageData => {
        let extraChar = "";
        switch (this.type) {
            case StatusType.Gold: {
                extraChar = "G"
                break;
            }
            case StatusType.Onyx: {
                extraChar = "O";
                break;
            }
            case StatusType.Zenith: {
                extraChar = "Z";
                break;
            }
        }
        return {
            location: `Statue${extraChar}${this.statueNumber}`,
            height: 50,
            width: 41
        }
    }

    static fromBase = (data: StatueDataBase[]) => {
        return data.map(statue => new Statue(statue.index, `${statue.data.name} Statue`, `EquipmentStatues${statue.index + 1}`, statue.data.effect, statue.data));
    }
}

export class PlayerStatues {
    statues: Statue[];

    constructor(public playerID: number) {
        this.statues = Statue.fromBase(initStatueRepo());
    }
}

export class Statues extends Domain {
    getRawKeys(): RawData[] {
        return [
            { key: `StatueLevels_`, perPlayer: true, default: [] },
            { key: `StuG`, perPlayer: false, default: [] },
        ]
    }
    init(_allItems: Item[], charCount: number) {
        return [...Array(charCount)].map((_, pIndex) => new PlayerStatues(pIndex));
    }
    parse(data: Map<string, any>): void {
        const charCount = data.get("charCount") as number;
        const statues = data.get(this.getDataKey()) as PlayerStatues[];

        const allStatues = [...Array(charCount)].map((_, i) => data.get(`StatueLevels_${i}`)) as number[][][];
        const goldStatues = data.get(`StuG`) as number[];


        range(0, charCount).forEach((_, pIndex) => {
            // If this is the first time handling this player, init.
            if (statues.length <= pIndex) {
                statues.push(new PlayerStatues(pIndex))
            }

            statues[pIndex].statues.forEach((statue, statueIndex) => {
                if (allStatues[pIndex].length > statueIndex) {
                    statue.level = allStatues[pIndex][statueIndex][StatueConst.LevelIndex];
                    statue.progress = allStatues[pIndex][statueIndex][StatueConst.ProgressIndex];
                    if (goldStatues.length > statueIndex) {
                        switch (goldStatues[statueIndex]) {
                            case 1: {
                                statue.type = StatusType.Gold;
                                break;
                            }
                            case 2: {
                                statue.type = StatusType.Onyx;
                                break;
                            }
                            case 3: {
                                statue.type = StatusType.Zenith;
                                break;
                            }
                        }
                    }
                }
            });
        });
    }
}

declare module '../pipeline/capabilities' {
    interface DomainRegistry {
        statues: PlayerStatues[];
    }

    interface CapabilityMap {
        "statues.core": PlayerStatues[];
    }
}

export const statuesCoreStep = defineStep({
    id: "statues.core",
    owner: "statues",
    requires: [
        "players.talentLevelES",
        "sailing.artifacts",
        "eventShop.parsed",
        "meritocraty.core",
        "upgradeVault.core",
        "zenithMarket.parsed",
    ],
    run: (statues, deps) => {
        const playerData = deps.get("players.talentLevelES");
        const sailing = deps.get("sailing.artifacts");
        const eventShop = deps.get("eventShop.parsed");
        const meritocraty = deps.get("meritocraty.core");
        const upgradeVault = deps.get("upgradeVault.core");
        const zenithMarket = deps.get("zenithMarket.parsed");

        let voodooStatuficationTalentBonus = 0;
        const bestVoidMan = playerData.reduce((final, player) => final = (player.talents.find(talent => talent.skillIndex == 56)?.level ?? 0) > 0 && player.playerID > final.playerID ? player : final, playerData[0]);
        if (bestVoidMan) {
            voodooStatuficationTalentBonus = bestVoidMan.talents.find(talent => talent.skillIndex == 56)?.getBonus() ?? 0;
        }
        const eventShopStatueBonus = 1 + 0.3 * (eventShop.isBonusOwned(19) ? 1 : 0);
        const voodooStatueBonus = Math.max(1, 1 + voodooStatuficationTalentBonus / 100);
        const meritocratyStatueBonus = 1 + meritocraty.getCurrentBonus(26) / 100;

        // Bonus for a few statues only
        const upgradeVaultBonus = Math.max(1, 1 + upgradeVault.getBonusForId(25) / 100);

        const onyxStatueBonus = Math.max(1, 1 + (100 + sailing.artifacts[30].getBonus()) / 100);
        const zenithStatueBonus = Math.max(1, 1 + (50 + zenithMarket.getBonusForId(0)) / 100);

        statues.forEach(playerStatues => {
            // First calculate the bonus for the dragon statue of the player
            const dragonStatue = playerStatues.statues.find(statue => statue.index == 29);
            let dragonStatueBonus = 1;
            if (dragonStatue) {
                dragonStatue.onyxStatueBonus = onyxStatueBonus;
                dragonStatue.zenithStatueBonus = zenithStatueBonus;
                dragonStatue.upgradeVaultStatueBonus = 1;
                dragonStatue.dragonStatueBonus = 1;
                dragonStatue.eventShopStatueBonus = eventShopStatueBonus;
                dragonStatue.voodooStatueBonus = voodooStatueBonus;
                dragonStatue.meritocratyStatueBonus = meritocratyStatueBonus;
                dragonStatueBonus = Math.max(1, 1 + dragonStatue.getBonus() / 100);
            }

            // Then calculate the bonus for all other statues
            playerStatues.statues.forEach(statue => {
                if (statue.index != 29) {
                    statue.onyxStatueBonus = onyxStatueBonus;
                    statue.zenithStatueBonus = zenithStatueBonus;
                    // Add the upgrade vault bonus for those ones only
                    statue.upgradeVaultStatueBonus = [0, 1, 2, 6].includes(statue.index) ? upgradeVaultBonus : 1;
                    statue.dragonStatueBonus = dragonStatueBonus;
                    statue.eventShopStatueBonus = eventShopStatueBonus;
                    statue.voodooStatueBonus = voodooStatueBonus;
                    statue.meritocratyStatueBonus = meritocratyStatueBonus;
                }
            });
        });

        return statues;
    },
});
