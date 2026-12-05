import { Domain, RawData } from "./base/domain";
import { readScopedCompanions } from "../firebase/accounts";
import { CompanionBase, initCompanionRepo } from "./data/CompanionRepo";
import { EnemyInfo } from "./enemies";
import { ImageData } from "./imageData";
import { CompanionModel } from "./model/companionModel";
import { mergeCompanionStates } from "./companions/companionState";
import type { CompanionLevel, CompanionState } from "./companions/companionState";

export class Companion {
    owned: boolean = false;
    real: boolean = false;
    level: CompanionLevel = 1;
    bonusTokenActive: boolean = false;
    constructor(public id: number, public name: string, public data: CompanionModel, public imageData: ImageData) { }

    getBonus = () => {
        return this.data.desc.replace(/{/g, "+");
    }

    static fromBase(data: CompanionBase[]) {
        return data.map(c => {
            const enemy = EnemyInfo.find(enemy => enemy.id == c.data.id);
            const imageData = { location: enemy?.id.toLowerCase() ?? "Unknown", width: 67, height: 67 }

            return new Companion(c.index, enemy?.details.Name ?? "Unknown", c.data, imageData);
        });
    }
}

const getCompanionBonusAtLevel = (companion: Companion, level: CompanionLevel): number => {
    if (level === 2) {
        return companion.level === 2 ? companion.data.bonus2 ?? 0 : 0;
    }

    return companion.data.bonus;
};

/** Returns the metadata bonus for an owned companion at the requested level. */
export const getCompanionBonus = (companions: readonly Companion[], index: number, level: CompanionLevel = 1): number => {
    const companion = companions.find(companion => companion.id === index);
    return companion?.owned ? getCompanionBonusAtLevel(companion, level) : 0;
};

/** Returns the active bonus. Pet Bonus Tokens use the level-one bonus. */
export const getCompanionActiveBonus = (companions: readonly Companion[], index: number): number => {
    const companion = companions.find(companion => companion.id === index);
    if (companion?.bonusTokenActive) {
        return companion.data.bonus;
    }
    return companion?.owned ? getCompanionBonusAtLevel(companion, companion.level) : 0;
};

/** Returns one when an owned companion has reached level two. */
export const isCompanionLevelTwo = (companions: readonly Companion[], index: number): number => {
    const companion = companions.find(companion => companion.id === index);
    return companion?.owned && companion.level === 2 ? 1 : 0;
};

export class Companions extends Domain {
    constructor(public dataKey: string) {
        super(dataKey);
    }

    init = () => {
        const companions = Companion.fromBase(initCompanionRepo());
        return companions;
    }

    parse = (data: Map<string, any>) => {
        const companions = data.get(this.getDataKey()) as Companion[];
        const ownedCompanions = mergeCompanionStates(data.get("ownedCompanions") as CompanionState[]);

        const editedCompanions: Companion[] = [];
        if (data.has("companionOverrides")) {
            const explicitOverrides = data.get("companionOverrides") as Companion[] | undefined;
            if (explicitOverrides) {
                editedCompanions.push(...explicitOverrides);
            }
        } else {
            const localCompanions = readScopedCompanions();
            if (localCompanions) {
                editedCompanions.push(...JSON.parse(localCompanions) as Companion[]);
            }
        }

        const sourceCompanions = new Map(ownedCompanions.map(companion => [companion.id, companion]));
        const optionList = data.get("OptLacc") as (string | number)[];
        const bonusTokenIds = new Set(
            String(optionList[606] ?? "").split(",")
                .filter(token => token.trim() !== "")
                .map(token => Number(token))
        );
        companions.forEach(companion => {
            const sourceCompanion = sourceCompanions.get(companion.id);
            const editedCompanion = editedCompanions.find(c => c.id === companion.id);

            // Take the max between the source and edited companion levels, defaulting to 1 if neither exists.
            companion.level = Math.max(sourceCompanion?.level ?? 1, editedCompanion?.level ?? 1) as CompanionLevel;
            companion.real = sourceCompanion !== undefined;
            // Local edits can only override ownership for companions without a source record.
            companion.owned = companion.real || (editedCompanion?.owned ?? false);
            companion.bonusTokenActive = bonusTokenIds.has(companion.id);
        });
    }

    getRawKeys(): RawData[] {
        // We have special handling for adding the "ownedCompanions" data in idleonData.tsx, so no need to declare it here.
        return [];
    }
}
