import { range } from "../../utility";
import { Domain, RawData } from "../base/domain";
import { defineStep } from "../base/pipeline";
import { ImageData } from "../imageData";
import { Item, getTrapCapacity } from "../items";
import { initTrapBoxRepo } from "../data/TrapBoxRepo";
import { TrapBoxTimeModel } from "../model/trapBoxTimeModel";
import { initCritterRepo } from "../data/CritterRepo";
import { initRandoListRepo } from "../data/RandoListRepo";


export interface OwnedCritters {
    id: string;
    count: number;
    location: string;
}

export interface TrapRewards {
    name: string;
    count: number;
}

export enum TrapSet {
    Cardboard = 0,
    Silkskin = 1,
    Wooden = 2,
    Natural = 3,
    Steel = 4,
    Meaty = 5,
    Royal = 6,
}

const critterRepo = initCritterRepo();
const trapBoxRepo = initTrapBoxRepo();
const trapMinigameBonuses = initRandoListRepo()[59].data.elements.map(Number);


const trapBoxBySetIndex = Object.fromEntries(
    trapBoxRepo
    .map(trapBox => [trapBox.index, trapBox.data.times])
) as Record<number, TrapBoxTimeModel[]>;

export class Trap {
    playerID: number;
    critterName: string;
    timeSincePut: number;
    trapDuration: number;
    trapType: TrapSet;
    placed: boolean;
    critters: number

    constructor(playerID: number, trapArray: Array<any>) {
        this.playerID = playerID;
        this.placed = trapArray[0] != -1;
        this.critterName = trapArray[3];
        this.timeSincePut = trapArray[2];
        this.trapDuration = trapArray[6];
        this.trapType = trapArray[5];
        this.critters = trapArray[4]
    }
    
    isReady = () => {
        return this.timeSincePut >= this.trapDuration;
    }

    getCritterImageData = (): ImageData => {
        return {
            location: `${this.critterName}_x1`,
            height: 36,
            width: 36,
        }
    }

    static getMaxTraps = (trap: Item | undefined, hasAlchemyExtraTrap: boolean) => {
        const alchemyExtraTrap = hasAlchemyExtraTrap ? 1 : 0;
        if (trap == undefined) return alchemyExtraTrap;
        const baseTraps = getTrapCapacity(trap.internalName);
        return baseTraps + alchemyExtraTrap;
    }

    getBenefits = () => {
        const boxData = trapBoxBySetIndex[this.trapType]?.find(trap => trap.time == this.trapDuration);
        if (!boxData) return [];

        const benefits: string[] = [];
        if (boxData.qtyX > 0) {
            benefits.push(`x${boxData.qtyX} Qty`)
        }
        if (boxData.expX > 0) {
            benefits.push(`x${boxData.expX} Exp`)
        }
        if (boxData.shinyX > 0) {
            benefits.push(`x${boxData.shinyX} Shiny`)
        }
        return benefits;
    }
}

export class Traps extends Domain {
    playerTraps: Trap[][] = [];
    regularCritterCounts: OwnedCritters[] = [];
    shinyCritterCounts: OwnedCritters[] = [];
    trapRewards: TrapRewards[] = [];

    shinyCritterRewardMultiplier: number = 1;
    minigameHighscore: number = 0;

    getMinigameBonus(index: number): number {
        if (this.minigameHighscore < 25 * (index + 1)) {
            return 0;
        }
        return trapMinigameBonuses[index] ?? 0;
    }

    getRawKeys(): RawData[] {
        return [
            { key: "PldTraps_", default: [], perPlayer: true }
        ]
    }

    init(_: Item[], charCount: number) {
        this.playerTraps = [];
        this.regularCritterCounts = [];
        this.shinyCritterCounts = [];
        this.trapRewards = [];
        this.shinyCritterRewardMultiplier = 1;
        this.minigameHighscore = 0;
        return this;
    }

    getShinyCritterRewardMultiplier(): number {
        return this.shinyCritterRewardMultiplier;
    }

    updateShinyCritterRewardMultiplier(meritocracyBonusPercent: number, menagerieBonusPercent: number): void {
        // The native formula multiplies these independent percentage bonuses.
        this.shinyCritterRewardMultiplier = (1 + meritocracyBonusPercent / 100)
            * (1 + menagerieBonusPercent / 100);
    }

    parse(data: Map<string, any>): void {
        const traps = data.get(this.getDataKey()) as Traps;
        const charCount = data.get("charCount") as number;
        const optLacc = data.get("OptLacc") as number[] | undefined;

        traps.minigameHighscore = Number(optLacc?.[99] ?? 0);
        traps.playerTraps = [];
        range(0, charCount).forEach((_, playerIndex) => {
            const playerTraps = data.get(`PldTraps_${playerIndex}`) as any[];
            traps.playerTraps.push(playerTraps.map(trapData => new Trap(playerIndex, trapData)));
        })
    }
}

declare module "../pipeline/capabilities" {
    interface DomainRegistry {
        traps: Traps;
    }

    interface CapabilityMap {
        "traps.core": Traps;
    }
}

export const trapsCoreStep = defineStep({
    id: "traps.core",
    owner: "traps",
    requires: ["storage.core", "meritocraty.core", "menagerie.prepared"],
    run: (traps, deps) => {
        const storage = deps.get("storage.core");
        const meritocraty = deps.get("meritocraty.core");
        const menagerie = deps.get("menagerie.prepared");

        traps.regularCritterCounts = critterRepo.map(critter => ({
            id: critter.id,
            count: storage.amountInStorage(critter.id),
            location: critter.data.location,
        }));

        traps.shinyCritterCounts = critterRepo.map(critter => ({
            id: critter.data.shiny,
            count: storage.amountInStorage(critter.data.shiny),
            location: critter.data.location,
        }));

        const rewardsByCritterName = new Map<string, number>();
        traps.playerTraps
            .flat()
            .filter(trap => trap?.placed)
            .forEach(trap => {
                const current = rewardsByCritterName.get(trap.critterName) ?? 0;
                rewardsByCritterName.set(trap.critterName, current + (trap.critters ?? 0));
            });

        traps.trapRewards = Array.from(rewardsByCritterName.entries())
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => a.name.localeCompare(b.name));

        traps.updateShinyCritterRewardMultiplier(
            meritocraty.getCurrentBonus(4),
            menagerie.getBonusValue(13),
        );

        return traps;
    },
});