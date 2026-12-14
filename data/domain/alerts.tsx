import { Domain, RawData } from "./base/domain";
import { createDomainDataMap, defineStep } from "./base/pipeline";
import { Item } from "./items";
import { evaluateAlerts } from "./alerts/registry";
import type { AlertInstance, AlertType } from "./alerts/types";

export {
    AlertType,
    DEFAULT_ALERT_PREFERENCES,
    cloneDefaultAlertPreferences,
    type AccountProgressionContext,
    type AlertBreakdownItem,
    type AlertEvaluationResult,
    type AlertGroup,
    type AlertInstance,
    type AlertPreferences,
    type AlertRule,
    type AlertRuleContext,
    type AlertScope,
    type AlertSeverity,
    type AlertThresholdSpec,
    type AlertTier,
    type AlertWorld,
    type ResetCadence,
    type ResetLedgerItem,
    type ResetStatus,
} from "./alerts/types";
export { DEFAULT_ALERT_RULES, describeMutedAlertKey, evaluateAlerts } from "./alerts/registry";
export { deriveAccountProgression } from "./alerts/progression";
export { deriveResetLedger, formatResetCountdown } from "./alerts/resets";

export class Alerts extends Domain {
    allAlerts: AlertInstance[] = [];
    playerAlerts: Record<number, AlertInstance[]> = {};
    generalAlerts: AlertInstance[] = [];
    wastingAlerts: AlertInstance[] = [];
    readyAlerts: AlertInstance[] = [];

    getPlayerAlertsOfType = (playerID: number, alertType: AlertType | string): AlertInstance[] => {
        return this.playerAlerts[playerID]?.filter(alert => alert.type === alertType) ?? [];
    };

    getRawKeys(): RawData[] {
        return [];
    }

    init(_allItems: Item[], _charCount: number) {
        return this;
    }

    parse(_: Map<string, any>): void {
        return;
    }
}

declare module "./pipeline/capabilities" {
    interface DomainRegistry {
        alerts: Alerts;
    }

    interface CapabilityMap {
        "alerts.core": Alerts;
    }
}

export const updateAlerts = (data: Map<string, any>): Alerts => {
    const alerts = data.get("alerts") as Alerts;
    const evaluated = evaluateAlerts(data);

    // Replace all derived alert collections so stale characters never survive across saves.
    alerts.allAlerts = evaluated.allAlerts;
    alerts.generalAlerts = evaluated.generalAlerts;
    alerts.playerAlerts = evaluated.playerAlerts;
    alerts.wastingAlerts = evaluated.wastingAlerts;
    alerts.readyAlerts = evaluated.readyAlerts;

    return alerts;
};

export const alertsCoreStep = defineStep({
    id: "alerts.core",
    owner: "alerts",
    requires: [
        "account.core",
        "alchemy.final",
        "anvil.core",
        "arcade.rates",
        "breeding.core",
        "button.taskProgress",
        "cards.core",
        "clamworks.core",
        "collider.core",
        "companions.parsed",
        "construction.buildingTiming",
        "construction.libraryBookLevels",
        "cooking.ribbons",
        "dailyGifts.parsed",
        "deathnote.core",
        "divinity.rates",
        "emperor.core",
        "equinox.core",
        "farming.display",
        "forge.core",
        "gallery.core",
        "gaming.display",
        "glimbo.core",
        "hatRack.core",
        "hole.presentation",
        "islandExpeditions.rewardPossession",
        "jellyOperator.presentation",
        "legendTalents.core",
        "menagerie.missions",
        "meritocraty.core",
        "minehead.currencyGain",
        "obols.properties",
        "oreMunchers.rates",
        "players.combatBreakdowns",
        "prayers.core",
        "refinery.core",
        "research.display",
        "resourceFund.parsed",
        "royalArmory.final",
        "sailing.artifactBuildSpeed",
        "sailing.captainExperience",
        "sailing.speed",
        "sigils.chargeSpeed",
        "skilling.miningExperience",
        "slab.display",
        "sneaking.omnijade",
        "sneaking.rates",
        "spelunking.core",
        "stamps.maxCarry",
        "stampAutomaticProgression.core",
        "statues.core",
        "storage.greenstacks",
        "summoning.upgrades",
        "sushi.core",
        "traps.core",
        "worship.core",
        "zenithMarket.core",
    ],
    run: (alerts, deps, context) => {
        const evaluated = evaluateAlerts(createDomainDataMap({
            account: deps.get("account.core"),
            alchemy: deps.get("alchemy.final"),
            anvil: deps.get("anvil.core"),
            arcade: deps.get("arcade.rates"),
            breeding: deps.get("breeding.core"),
            button: deps.get("button.taskProgress"),
            cards: deps.get("cards.core"),
            clamworks: deps.get("clamworks.core"),
            collider: deps.get("collider.core"),
            companions: deps.get("companions.parsed"),
            construction: deps.get("construction.buildingTiming"),
            cooking: deps.get("cooking.ribbons"),
            dailyGifts: deps.get("dailyGifts.parsed"),
            deathnote: deps.get("deathnote.core"),
            divinity: deps.get("divinity.rates"),
            emperor: deps.get("emperor.core"),
            equinox: deps.get("equinox.core"),
            farming: deps.get("farming.display"),
            gallery: deps.get("gallery.core"),
            gaming: deps.get("gaming.display"),
            glimbo: deps.get("glimbo.core"),
            hatRack: deps.get("hatRack.core"),
            hole: deps.get("hole.presentation"),
            islandExpeditions: deps.get("islandExpeditions.rewardPossession"),
            jellyOperator: deps.get("jellyOperator.presentation"),
            legendTalents: deps.get("legendTalents.core"),
            menagerie: deps.get("menagerie.missions"),
            meritocraty: deps.get("meritocraty.core"),
            minehead: deps.get("minehead.currencyGain"),
            obols: deps.get("obols.properties"),
            oreMunchers: deps.get("oreMunchers.rates"),
            players: deps.get("players.combatBreakdowns"),
            prayers: deps.get("prayers.core"),
            refinery: deps.get("refinery.core"),
            research: deps.get("research.display"),
            resourceFund: deps.get("resourceFund.parsed"),
            royalArmory: deps.get("royalArmory.final"),
            sailing: deps.get("sailing.speed"),
            sigils: deps.get("sigils.chargeSpeed"),
            slab: deps.get("slab.display"),
            sneaking: deps.get("sneaking.rates"),
            spelunking: deps.get("spelunking.core"),
            stamps: deps.get("stamps.maxCarry"),
            statues: deps.get("statues.core"),
            storage: deps.get("storage.greenstacks"),
            summoning: deps.get("summoning.upgrades"),
            sushi: deps.get("sushi.core"),
            traps: deps.get("traps.core"),
            worship: deps.get("worship.core"),
            zenithMarket: deps.get("zenithMarket.core"),
        }, {
            OptLacc: context.optionListAccount,
            charCount: context.charCount,
            rawData: context.rawData,
        }));

        // Replace all derived alert collections so stale characters never survive across saves.
        alerts.allAlerts = evaluated.allAlerts;
        alerts.generalAlerts = evaluated.generalAlerts;
        alerts.playerAlerts = evaluated.playerAlerts;
        alerts.wastingAlerts = evaluated.wastingAlerts;
        alerts.readyAlerts = evaluated.readyAlerts;

        return alerts;
    },
});
