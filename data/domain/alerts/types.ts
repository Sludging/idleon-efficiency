import type { ImageData } from '../imageData';
import type { Player } from '../player';
import type { AlertPreferences } from './preferences';

export type { AlertPreferences };
export { DEFAULT_ALERT_PREFERENCES, cloneDefaultAlertPreferences } from './preferences';

export enum AlertType {
    CardSet = "Card Set",
    NoActivity = "No Activity",
    Anvil = "Anvil",
    EmptyObolSlot = "Empty Obol Slot",
    Worship = "Worship",
    Refinery = "Refinery",
    CDReady = "Cooldown Ready",
    Traps = "Traps",
    ArcadeFull = "Arcade Full",
    Prayer = "Prayer",
    Construction = "Construction",
    Cooking = "Cooking",
    Farming = "Farming",
    Sneaking = "Sneaking",
    EquinoxFull = "Equinox Full",
    CanCraftLuckierLad = "Can craft Luckier Lad",
    CanBuyFamiliar = "Can buy a familiar for Summoning",
    PassiveCardEquipped = "Cards that are passive are equipped",
    DivinityStyleBad = "Divinity style should be changed",
    DivinityGodBad = "Divinity linked should be changed",
    EnderCaptain = "Go check sailing captains to buy",
}

export type AlertSeverity = 'critical' | 'warning' | 'info';

export type AlertGroup =
    | 'daily-reset'
    | 'capacity'
    | 'character-setup'
    | 'progression'
    | 'economy';

export type AlertScope = 'global' | 'player';

export interface AlertThresholdSpec {
    readonly key: string;
    readonly label: string;
    readonly unit: string;
    readonly defaultValue: number;
    readonly min?: number;
    readonly max?: number;
}

export interface AlertInstance {
    /** Unique identifier for this emitted alert instance. */
    readonly id: string;
    /** Stable rule identifier (e.g. 'player.anvil.capacity'). */
    readonly ruleId: string;
    readonly type: AlertType;
    readonly scope: AlertScope;
    readonly severity: AlertSeverity;
    readonly group: AlertGroup;
    readonly title: string;
    readonly text: string;
    readonly icon?: ImageData;
    readonly playerId?: number;
    /** Preserved for character alert display components. */
    readonly player?: Player;
    /** Stable key for per-alert muting across save updates. */
    readonly dedupeKey: string;
    /** Optional owning route for triage navigation. */
    readonly targetRoute?: string;
}

export interface AccountProgressionContext {
    readonly highestUnlockedWorld: number;
    readonly dootOwned: boolean;
    readonly hasEquinox: boolean;
    readonly hasSailing: boolean;
    readonly hasDivinity: boolean;
    readonly hasSummoning: boolean;
    readonly hasFarming: boolean;
}

export interface AlertRuleContext {
    readonly accountData: Map<string, any>;
    readonly progression: AccountProgressionContext;
    readonly preferences?: AlertPreferences;
    /** Resolves user threshold override when present, otherwise returns `fallback`. */
    getThreshold(ruleId: string, fallback: number): number;
}

export interface AlertRule {
    readonly id: string;
    readonly name: string;
    readonly scope: AlertScope;
    readonly defaultSeverity: AlertSeverity;
    readonly group: AlertGroup;
    readonly threshold?: AlertThresholdSpec;
    readonly targetRoute?: string;
    /** Progression gate: returns false when the mechanic is not yet relevant to this account. */
    readonly isRelevant?: (ctx: AlertRuleContext) => boolean;
    readonly evaluate: (ctx: AlertRuleContext) => AlertInstance[];
}

export interface AlertEvaluationResult {
    readonly allAlerts: AlertInstance[];
    readonly generalAlerts: AlertInstance[];
    readonly playerAlerts: Record<number, AlertInstance[]>;
}
