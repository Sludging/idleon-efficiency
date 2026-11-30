import type { ImageData } from '../../imageData';
import { Item } from '../../items';
import { Skilling } from '../../skilling';
import { SkillsIndex } from '../../SkillsIndex';
import type { Storage } from '../../storage';
import { Arcade } from '../../world-2/arcade';
import type { Construction } from '../../world-3/construction/construction';
import type { Refinery } from '../../world-3/construction/refinery';
import { Equinox, type FoodLust } from '../../world-3/equinox';
import type { Traps } from '../../world-3/traps';
import type { Worship } from '../../world-3/worship';
import type { Sailing } from '../../world-5/sailing/sailing';
import type { Farming } from '../../world-6/farming';
import { SummonEssenceColor, type Summoning } from '../../world-6/summoning';
import { AlertType, type AlertInstance, type AlertRule } from '../types';

function globalIcon(icon: ImageData, size: number = 50): ImageData {
    return { ...icon, width: size, height: size };
}

export const GLOBAL_ALERT_RULES: readonly AlertRule[] = [
    {
        id: 'global.worship.charge-overflow',
        name: 'Worship charge overflowing',
        scope: 'global',
        defaultSeverity: 'critical',
        group: 'capacity',
        targetRoute: '/world-3/worship',
        evaluate: (ctx) => {
            const worship = ctx.accountData.get('worship') as Worship | undefined;
            if (!worship || worship.totalData.maxCharge <= 0 || worship.totalData.overFlowTime > 0) {
                return [];
            }
            return [{
                id: 'global.worship.charge-overflow',
                ruleId: 'global.worship.charge-overflow',
                type: AlertType.Worship,
                scope: 'global',
                severity: 'critical',
                group: 'capacity',
                title: 'Overflowing charge. Go to World 3 -> Worship for more details.',
                text: '',
                icon: Skilling.getSkillImageData(SkillsIndex.Worship),
                dedupeKey: 'global.worship.charge-overflow',
                targetRoute: '/world-3/worship',
            }];
        },
    },
    {
        id: 'global.refinery.salt-rank-up',
        name: 'Refinery salt ready to rank up',
        scope: 'global',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-3/construction',
        evaluate: (ctx) => {
            const refinery = ctx.accountData.get('refinery') as Refinery | undefined;
            if (!refinery) return [];

            const alerts: AlertInstance[] = [];
            for (const [saltName, saltInfo] of Object.entries(refinery.salts)) {
                if (saltInfo.unlocked && saltInfo.progress >= saltInfo.getCap()) {
                    alerts.push({
                        id: `global.refinery.salt-rank-up:${saltName}`,
                        ruleId: 'global.refinery.salt-rank-up',
                        type: AlertType.Refinery,
                        scope: 'global',
                        severity: 'warning',
                        group: 'capacity',
                        title: `${saltName} is ready for rank up.`,
                        text: '',
                        icon: Item.getImageData(saltName),
                        dedupeKey: `global.refinery.salt-rank-up:${saltName}`,
                        targetRoute: '/world-3/construction',
                    });
                }
            }
            return alerts;
        },
    },
    {
        id: 'global.traps.ready',
        name: 'Traps ready to collect',
        scope: 'global',
        defaultSeverity: 'warning',
        group: 'daily-reset',
        targetRoute: '/world-3/trapping',
        threshold: {
            key: 'minReadyCount',
            label: 'Minimum ready traps',
            unit: 'traps',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const traps = ctx.accountData.get('traps') as Traps | undefined;
            if (!traps) return [];

            const readyTraps = traps.playerTraps
                .flatMap(playerTraps => playerTraps)
                .reduce((sum, trap) => sum + (trap.placed && trap.isReady() ? 1 : 0), 0);
            const minReadyCount = ctx.getThreshold('global.traps.ready', 1);

            if (readyTraps < minReadyCount) return [];
            return [{
                id: 'global.traps.ready',
                ruleId: 'global.traps.ready',
                type: AlertType.Traps,
                scope: 'global',
                severity: 'warning',
                group: 'daily-reset',
                title: `${readyTraps} Traps ready to be collected`,
                text: '',
                icon: globalIcon(Item.getImageData('TrapBoxSet1')),
                dedupeKey: 'global.traps.ready',
                targetRoute: '/world-3/trapping',
            }];
        },
    },
    {
        id: 'global.arcade.balls-capped',
        name: 'Arcade balls capped',
        scope: 'global',
        defaultSeverity: 'critical',
        group: 'capacity',
        targetRoute: '/world-2/arcade',
        evaluate: (ctx) => {
            const arcade = ctx.accountData.get('arcade') as Arcade | undefined;
            if (!arcade || arcade.maxBalls > arcade.ballsToClaim) {
                return [];
            }
            return [{
                id: 'global.arcade.balls-capped',
                ruleId: 'global.arcade.balls-capped',
                type: AlertType.ArcadeFull,
                scope: 'global',
                severity: 'critical',
                group: 'capacity',
                title: 'Your arcade balls are capped, go claim.',
                text: '',
                icon: globalIcon(Arcade.silverBallImageData()),
                dedupeKey: 'global.arcade.balls-capped',
                targetRoute: '/world-2/arcade',
            }];
        },
    },
    {
        id: 'global.construction.buildings-finished',
        name: 'Construction buildings finished',
        scope: 'global',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-3/construction',
        evaluate: (ctx) => {
            const construction = ctx.accountData.get('construction') as Construction | undefined;
            if (!construction) return [];

            const finishedCount = construction.buildings
                .flatMap(building => building)
                .reduce((sum, building) => sum + (building.finishedUpgrade ? 1 : 0), 0);
            if (finishedCount <= 0) return [];

            return [{
                id: 'global.construction.buildings-finished',
                ruleId: 'global.construction.buildings-finished',
                type: AlertType.Construction,
                scope: 'global',
                severity: 'warning',
                group: 'progression',
                title: `${finishedCount} buildings finished in construction, go claim.`,
                text: '',
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Construction)),
                dedupeKey: 'global.construction.buildings-finished',
                targetRoute: '/world-3/construction',
            }];
        },
    },
    {
        id: 'global.equinox.food-lust-capped',
        name: 'Food Lust discount capped',
        scope: 'global',
        defaultSeverity: 'warning',
        group: 'capacity',
        targetRoute: '/world-4/cooking',
        isRelevant: (ctx) => ctx.progression.hasEquinox,
        evaluate: (ctx) => {
            const equinox = ctx.accountData.get('equinox') as Equinox | undefined;
            const foodLust = equinox?.upgrades[9] as FoodLust | undefined;
            if (!foodLust?.isCapped()) return [];

            return [{
                id: 'global.equinox.food-lust-capped',
                ruleId: 'global.equinox.food-lust-capped',
                type: AlertType.Cooking,
                scope: 'global',
                severity: 'warning',
                group: 'capacity',
                title: 'Maximum food lust discount reached, go upgrade a meal',
                text: '',
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Cooking)),
                dedupeKey: 'global.equinox.food-lust-capped',
                targetRoute: '/world-4/cooking',
            }];
        },
    },
    {
        id: 'global.equinox.bar-full',
        name: 'Equinox bar full',
        scope: 'global',
        defaultSeverity: 'warning',
        group: 'progression',
        targetRoute: '/world-3/equinox',
        isRelevant: (ctx) => ctx.progression.hasEquinox,
        evaluate: (ctx) => {
            const equinox = ctx.accountData.get('equinox') as Equinox | undefined;
            if (!equinox || equinox.bar.max <= 0 || equinox.bar.current < equinox.bar.max) {
                return [];
            }

            const canUpgradeSomething = equinox.upgrades
                .filter(upgrade => upgrade.unlocked)
                .some(upgrade => upgrade.level < upgrade.maxLevel);
            if (!canUpgradeSomething) return [];

            return [{
                id: 'global.equinox.bar-full',
                ruleId: 'global.equinox.bar-full',
                type: AlertType.EquinoxFull,
                scope: 'global',
                severity: 'warning',
                group: 'progression',
                title: 'Equinox bar is full, go upgrade a bonus',
                text: '',
                icon: globalIcon(Equinox.cloudImageData()),
                dedupeKey: 'global.equinox.bar-full',
                targetRoute: '/world-3/equinox',
            }];
        },
    },
    {
        id: 'global.farming.crops-ready',
        name: 'Farming crops ready to collect',
        scope: 'global',
        defaultSeverity: 'warning',
        group: 'daily-reset',
        targetRoute: '/world-6/farming',
        isRelevant: (ctx) => ctx.progression.hasFarming,
        threshold: {
            key: 'minReadyCount',
            label: 'Minimum ready plots',
            unit: 'plots',
            defaultValue: 1,
            min: 1,
        },
        evaluate: (ctx) => {
            const farming = ctx.accountData.get('farming') as Farming | undefined;
            if (!farming) return [];

            const readyCount = farming.farmPlots.filter(plot => plot.readyToCollect).length;
            const minReadyCount = ctx.getThreshold('global.farming.crops-ready', 1);
            if (readyCount < minReadyCount) return [];

            const ogCount = farming.farmPlots.filter(plot => plot.readyToCollect && plot.OGlevel > 0).length;
            return [{
                id: 'global.farming.crops-ready',
                ruleId: 'global.farming.crops-ready',
                type: AlertType.Farming,
                scope: 'global',
                severity: 'warning',
                group: 'daily-reset',
                title: `${readyCount} farming plots fully grown${ogCount > 0 ? ` (${ogCount} with OG level)` : ''}, go collect.`,
                text: '',
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Farming)),
                dedupeKey: 'global.farming.crops-ready',
                targetRoute: '/world-6/farming',
            }];
        },
    },
    {
        id: 'global.crafting.luckier-lad',
        name: 'Can craft Luckier Lad',
        scope: 'global',
        defaultSeverity: 'info',
        group: 'economy',
        targetRoute: '/account/storage',
        threshold: {
            key: 'minLuckyLads',
            label: 'Lucky Lads required',
            unit: 'trophies',
            defaultValue: 75,
            min: 1,
        },
        evaluate: (ctx) => {
            const equinox = ctx.accountData.get('equinox') as Equinox | undefined;
            const storage = ctx.accountData.get('storage') as Storage | undefined;
            if (!equinox || !storage) return [];

            const recipeUnlocked = equinox.challenges.find(challenge => challenge.index === 16)?.complete ?? false;
            const required = ctx.getThreshold('global.crafting.luckier-lad', 75);
            if (!recipeUnlocked || storage.amountInStorage('Trophy2') < required) {
                return [];
            }

            return [{
                id: 'global.crafting.luckier-lad',
                ruleId: 'global.crafting.luckier-lad',
                type: AlertType.CanCraftLuckierLad,
                scope: 'global',
                severity: 'info',
                group: 'economy',
                title: 'You have enough Lucky Lads across your account to craft a Luckier Lad',
                text: '',
                icon: globalIcon(Item.getImageData('Trophy20')),
                dedupeKey: 'global.crafting.luckier-lad',
                targetRoute: '/account/storage',
            }];
        },
    },
    {
        id: 'global.summoning.familiar-affordable',
        name: 'Summoning familiar affordable',
        scope: 'global',
        defaultSeverity: 'info',
        group: 'progression',
        targetRoute: '/world-6/summoning',
        isRelevant: (ctx) => ctx.progression.hasSummoning,
        evaluate: (ctx) => {
            const summoning = ctx.accountData.get('summoning') as Summoning | undefined;
            const familiarUpgrade = summoning?.summonUpgrades.find(bonus => bonus.index === 2);
            if (!summoning || !familiarUpgrade) return [];

            const whiteEssence = summoning.summonEssences.find(
                essence => essence.color === SummonEssenceColor.White,
            )?.quantity ?? 0;
            const canBuy = familiarUpgrade.nextLevelCost() <= whiteEssence;
            const isMaxed = familiarUpgrade.level >= familiarUpgrade.data.maxLvl;

            if (!familiarUpgrade.unlocked || !canBuy || isMaxed) return [];

            return [{
                id: 'global.summoning.familiar-affordable',
                ruleId: 'global.summoning.familiar-affordable',
                type: AlertType.CanBuyFamiliar,
                scope: 'global',
                severity: 'info',
                group: 'progression',
                title: 'You have enough white essence to buy a familiar, go get it',
                text: '',
                icon: { location: 'SumUpgIc2', width: 50, height: 50 },
                dedupeKey: 'global.summoning.familiar-affordable',
                targetRoute: '/world-6/summoning',
            }];
        },
    },
    {
        id: 'global.sailing.ender-captain',
        name: 'Ender Captain available',
        scope: 'global',
        defaultSeverity: 'critical',
        group: 'economy',
        targetRoute: '/world-5/sailing',
        isRelevant: (ctx) => ctx.progression.hasSailing,
        evaluate: (ctx) => {
            const sailing = ctx.accountData.get('sailing') as Sailing | undefined;
            if (!sailing || !sailing.enderCaptainUnlocked) return [];

            const availableCount = sailing.shopCaptains
                .slice(0, Math.min(sailing.shopCaptains.length, sailing.shopCaptainUnlocked))
                .reduce((sum, captain) => sum + (captain.tier === 6 ? 1 : 0), 0);
            if (availableCount <= 0) return [];

            return [{
                id: 'global.sailing.ender-captain',
                ruleId: 'global.sailing.ender-captain',
                type: AlertType.EnderCaptain,
                scope: 'global',
                severity: 'critical',
                group: 'economy',
                title: `There${availableCount > 1 ? ` are ${availableCount}` : `'s an`} Ender Captain${availableCount > 1 ? 's' : ''} available for purchase in sailing, go check`,
                text: '',
                icon: globalIcon(Skilling.getSkillImageData(SkillsIndex.Sailing)),
                dedupeKey: 'global.sailing.ender-captain',
                targetRoute: '/world-5/sailing',
            }];
        },
    },
];
