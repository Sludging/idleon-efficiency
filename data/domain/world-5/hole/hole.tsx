import { Domain, RawData } from "../../base/domain";
import { defineStep } from "../../base/pipeline";
import { CosmoUpgradeBase, initCosmoUpgradeRepo } from "../../data/CosmoUpgradeRepo";
import { initLampWishRepo, LampWishBase } from "../../data/LampWishRepo";
import { Item } from "../../items";
import { CosmoUpgradeModel } from "../../model/cosmoUpgradeModel";
import { LampWishModel } from "../../model/lampWishModel";
import { MAX_KAIPU_SCHEMATIC_SLOTS, Villager, VillagerAccountGrowthInputs, VillagerIndex, Villagers, VillagerSharedGrowthInputs } from "./villager";
import {
 baseContributor,
 compositeContributor,
 createStatBreakdown,
 multiplierContributor,
 percentContributor,
 sumContributors,
 type StatBreakdown,
} from "../../base/statBreakdown";
import { CosmoTypeEnum } from "../../enum/cosmoTypeEnum";
import { HoleBuildingBase, initHoleBuildingRepo } from "../../data/HoleBuildingRepo";
import { HoleBuildingModel } from "../../model/holeBuildingModel";
import { initStudyRepo, StudyBase } from "../../data/StudyRepo";
import { StudyModel } from "../../model/studyModel";
import { MeasurementModel } from "../../model/measurementModel";
import { initMeasurementRepo, MeasurementBase } from "../../data/MeasurementRepo";
import { initMonumentRepo } from "../../data/MonumentRepo";
import { MonumentBonusModel } from "../../model/monumentBonusModel";
import { MonumentUnlockModel } from "../../model/monumentUnlockModel";
import { BellImprovementModel } from "../../model/bellImprovementModel";
import { initBellImprovementRepo } from "../../data/BellImprovementRepo";
import { Well } from "./well";
import { Fountain } from "./fountain";
import { lavaLog } from "../../../utility";
import { TaskBoard } from "../../tasks";
import type { TomeScoreOutput } from "../../world-4/tome";
import { Farming } from "../../world-6/farming";
import { Slab } from "../slab";
import { Deathnote } from "../../world-3/construction/deathnote";
import { BellBonusModel } from "../../model/bellBonusModel";
import { initBellBonusRepo } from "../../data/BellBonusRepo";
import { initHarpNotesRepo } from "../../data/HarpNotesRepo";
import { HarpStringModel } from "../../model/harpStringModel";
import { initHarpStringsRepo } from "../../data/HarpStringsRepo";
import { Gambit } from "./gambit";
import { Tesseract } from "../../tesseract";
import { Cove } from "./cove";
import { Grotto } from "./grotto";
import { DawgDen } from "./dawgDen";
import { Temple } from "./temple";
import { Meritocraty } from "../../world-7/meritocraty";
import { Jar } from "./jar";
import { LegendTalents } from "../../world-7/legendTalents";
import { ZenithMarket } from "../../world-7/zenithShop";
import { Player } from "../../player";
import { PlayerStatues } from "../../world-1/statues";
import { Storage } from "../../storage";
import { getCompanionActiveBonus } from "../../companions";
import type { ArcadeBonusesOutput } from "../../world-2/arcade";
import { Sneaking } from "../../world-6/sneaking";
import { Gaming } from "../gaming";
import { Stamp, getStampBonusForKey } from "../../world-1/stamps";
import { HoleCurrencyBase, initHoleCurrencyRepo } from "../../data/HoleCurrencyRepo";
import { HoleCurrencyModel } from "../../model/holeCurrencyModel";
import { initGodInfoRepo } from "../../data/GodInfoRepo";
import type { Divinity } from "../divinity";
import type { ImageData } from "../../imageData";
import { SkillsIndex } from "../../SkillsIndex";
import { Skilling, type SkillingSkill } from "../../skilling";

declare module "../../pipeline/capabilities" {
 interface DomainRegistry {
  hole: Hole;
 }
 interface CapabilityMap {
  "hole.upgradeEffects": Hole;
  "hole.core": Hole;
  "hole.well": Hole;
  "hole.characterCapabilities": Hole;
  "hole.presentation": Hole;
 }
}

export interface HoleUpgradeEffect {
 key: string;
 value: number | boolean | null;
 unit: "percent" | "multiplier" | "count" | "per-hour" | "rule";
}

const holeCurrencyImages: Partial<Record<number, ImageData>> = {
 0: { location: "HoleSediment0", width: 28, height: 28 },
 1: { location: "HoleSediment1", width: 28, height: 28 },
 2: { location: "HoleSediment2", width: 28, height: 28 },
 3: { location: "HoleSediment3", width: 28, height: 28 },
 4: { location: "HoleSediment4", width: 28, height: 28 },
 5: { location: "HoleSediment5", width: 28, height: 28 },
 6: { location: "HoleSediment6", width: 28, height: 28 },
 7: { location: "HoleSediment7", width: 28, height: 28 },
 8: { location: "HoleSediment8", width: 28, height: 28 },
 9: { location: "HoleSediment9", width: 28, height: 28 },
 10: { location: "HoleHarpNote0", width: 28, height: 28 },
 11: { location: "HoleHarpNote1", width: 28, height: 28 },
 12: { location: "HoleHarpNote2", width: 28, height: 28 },
 13: { location: "HoleHarpNote3", width: 28, height: 28 },
 14: { location: "HoleHarpNote4", width: 28, height: 28 },
 15: { location: "HoleHarpNote5", width: 28, height: 28 },
 16: { location: "HoleHarpNote6", width: 28, height: 28 },
 17: { location: "HoleHarpNote7", width: 28, height: 28 },
 18: { location: "HoleHarpNote8", width: 28, height: 28 },
 19: { location: "HoleHarpNote9", width: 28, height: 28 },
 25: { location: "HoleTurquoiseRupie", width: 28, height: 28 },
 31: { location: "HoleSilverCoins", width: 23, height: 28 },
 32: { location: "HoleGoldenCoins", width: 23, height: 28 },
 33: { location: "HoleDollarBills", width: 35, height: 28 },
 34: { location: "HoleCreditBills", width: 35, height: 28 },
 35: { location: "HoleTreasuryBills", width: 35, height: 28 },
 36: { location: "HoleMoolahStacks", width: 33, height: 28 },
 37: { location: "HoleShillingStacks", width: 33, height: 28 },
 38: { location: "HoleGreaneStacks", width: 33, height: 28 },
};

export class HoleCurrency {
 stock: number = 0;
 imageData: ImageData | null;

 constructor(public index: number, public data: HoleCurrencyModel) {
  this.imageData = holeCurrencyImages[index] ?? null;
 }

 static fromBase(records: HoleCurrencyBase[]): HoleCurrency[] {
  return records.map(record => new HoleCurrency(record.index, record.data));
 }

 parse(wallets: number[]): void {
  this.stock = Number(wallets[this.index] ?? 0);
 }

 getImageData(): ImageData | null {
  return this.imageData;
 }
}

const holeResearchExpUpgradeBasePercent = 1;


export class Wish {
 wishCount: number = 0;

 constructor(public index: number, public data: LampWishModel) { }

 static fromBase(data: LampWishBase[]) {
  return data.map(d => new Wish(d.index, d.data));
 }
}

interface CosmoUpgradePreparationInputs {
 access: boolean;
 enhancementAllowed: boolean;
 remainingPoints: number;
 createdSchematics: number;
}

export class CosmoUpgrade {
 unlocked: boolean = false;
 level: number = 0;
 initialLevel: number = 0;
 enhancementLevel: number = 0;
 enhancementAllowed: boolean = false;
 currentCap: number = 0;
 prerequisiteId: number | null = null;
 prerequisiteMet: boolean = true;
 private prerequisiteLevel: number = 0;
 access: boolean = false;
 pointsRequired: number = 1;
 canPurchase: boolean = false;
 createdSchematics: number = 0;
 equalSpreadPercent: number = 0;

 constructor(public index: number, public data: CosmoUpgradeModel, public treePosition: number) { }

 get name(): string {
  return this.data.name.replace(/_/g, " ");
 }

 static fromBase(data: CosmoUpgradeBase[]): CosmoUpgrade[] {
  const positions = new Map<CosmoTypeEnum, number>();
  return data.flatMap(record => {
   const position = positions.get(record.data.cosmoType) ?? 0;
   positions.set(record.data.cosmoType, position + 1);
   if (record.data.name === "Confused_Bonus") {
    return [];
   }
   return [record.index === 21
    ? new PocketDivinityUpgrade(record.index, record.data, position)
    : new CosmoUpgrade(record.index, record.data, position)];
  });
 }

 parse(investments: number[]): void {
  this.level = Number(investments[this.treePosition] ?? 0);
  this.prerequisiteId = this.treePosition === 0 ? null : this.index - 1;
  this.prerequisiteLevel = this.treePosition === 0 ? 0 : Number(investments[this.treePosition - 1] ?? 0);
  this.unlocked = this.level > 0;
  this.initialLevel = 0;
  this.enhancementLevel = 0;
  this.createdSchematics = 0;
  this.equalSpreadPercent = 0;
  this.enhancementAllowed = false;
  this.currentCap = 0;
  this.prerequisiteMet = true;
  this.canPurchase = false;
  this.access = false;
 }

 prepare(inputs: CosmoUpgradePreparationInputs): void {
  this.initialLevel = Math.min(1, this.level);
  this.enhancementLevel = Math.max(0, this.level - 1);
  this.createdSchematics = inputs.createdSchematics;
  this.enhancementAllowed = inputs.enhancementAllowed;
  this.currentCap = 1 + (this.enhancementAllowed ? this.data.maxEnhance : 0);
  this.prerequisiteMet = this.prerequisiteId === null || this.prerequisiteLevel > 0;
  this.access = inputs.access;
  this.canPurchase = this.access && this.prerequisiteMet && this.level < this.currentCap
   && inputs.remainingPoints >= this.pointsRequired;
 }

 getBonus(): number {
  if (this.index === 22) {
   return Math.floor(Math.max(1, Math.pow(3, this.level)));
  }
  return Math.floor(this.data.perLvl * this.level);
 }

 getEffects(): HoleUpgradeEffect[] {
  if (this.index === 4) {
   return [
    { key: "fountain-stack-capacity", value: this.level, unit: "count" },
    { key: "fountain-coin-value", value: 1 + 25 * this.level / 100, unit: "multiplier" },
    { key: "fountain-marble-rate", value: 1 + 10 * this.level / 100, unit: "multiplier" },
   ];
  }
  if (this.index === 10) {
   return [{ key: "villager-exp", value: this.getBonus() * this.createdSchematics, unit: "percent" }];
  }
  if (this.index === 11) {
   return [
    { key: "enhance-majik", value: this.level >= 1, unit: "rule" },
    { key: "villager-exp", value: this.getBonus(), unit: "percent" },
   ];
  }
  if (this.index === 14) {
   return [{ key: "villager-exp", value: this.equalSpreadPercent, unit: "percent" }];
  }
  return [{
   key: `majik:${this.index}`, value: this.getBonus(),
   unit: this.index === 22 ? "multiplier" : this.index === 1 || this.index === 21 ? "count" : "percent"
  }];
 }

 getDescription(): string {
  return this.data.desc.replace(/_/g, " ")
   .replace(/ x/g, ` ${this.index === 22 ? this.getBonus() : 1 + this.getBonus() / 100}x`)
   .replace(/\+%/g, `+${this.getBonus()}%`)
   .replace(/[{}]/g, this.getBonus().toString())
   .replace(/\|/g, (this.getBonus() * this.createdSchematics).toString())
   .replace(/\$/g, this.equalSpreadPercent.toString());
 }
}

export interface PocketGodSelection {
 slot: number;
 godId: number;
 bonusId: number;
 name: string;
 active: boolean;
}

export interface PocketCharacterActivation {
 playerId: number;
 playerName: string;
 primaryGodId: number | null;
 secondaryGodId: number | null;
 dootEligible: boolean;
 pocketGodIds: number[];
 overlappingGodIds: number[] | null;
 addedGodIds: number[] | null;
 effectiveGodIds: number[] | null;
 allStatPercent: number;
}

export class PocketDivinityUpgrade extends CosmoUpgrade {
 selections: PocketGodSelection[] = [];
 characters: PocketCharacterActivation[] = [];

 get linkedGods(): number[] {
  return [...new Set(this.selections.filter(selection => selection.active).map(selection => selection.godId))];
 }

 parseSelections(savedSelections: (number | null | undefined)[]): void {
  const gods = initGodInfoRepo();
  this.selections = savedSelections.flatMap((value, slot) => {
   const god = gods.find(god => god.index === Number(value));
   return value == null || !god ? [] : [{
    slot, godId: god.index, bonusId: god.data.bonusIndex,
    name: god.data.name, active: this.level > slot
   }];
  });
  this.characters = [];
 }

 prepareCharacters(players: Player[], divinity: Divinity): void {
  this.characters = players.map(player => {
   const links = divinity.playerInfo.find(info => info.playerIndex === player.playerID);
   const ordinaryGodIds = links?.ordinaryGods.map(god => god.index) ?? [];
   const dootEligible = links?.dootActive ?? false;
   const previousGodIds = dootEligible ? divinity.gods.map(god => god.index) : ordinaryGodIds;
   const pocketGodIds = this.linkedGods;
   return {
    playerId: player.playerID, playerName: player.playerName,
    primaryGodId: links?.primaryGod?.index ?? null, secondaryGodId: links?.esGod?.index ?? null,
    dootEligible, pocketGodIds,
    overlappingGodIds: dootEligible || links !== undefined
     ? pocketGodIds.filter(id => previousGodIds.includes(id)) : null,
    addedGodIds: dootEligible || links !== undefined
     ? pocketGodIds.filter(id => !previousGodIds.includes(id)) : null,
    effectiveGodIds: links === undefined ? null : [...new Set([...previousGodIds, ...pocketGodIds])],
    allStatPercent: !dootEligible ? 0 : 15 * this.level,
   };
  });
 }

 getDootAllStatPercent(): number | null {
  let allStatPercent: number | null = null;
  for (const character of this.characters) {
   if (!character.dootEligible) {
    continue;
   }
   if (allStatPercent !== null && character.allStatPercent !== allStatPercent) {
    return null;
   }
   allStatPercent = character.allStatPercent;
  }
  return allStatPercent;
 }

 getDescription(): string {
  return super.getDescription().replace("Y", this.selections.find(selection => selection.slot === 0 && selection.active)?.name ?? "")
   .replace("Z", this.selections.find(selection => selection.slot === 1 && selection.active)?.name ?? "");
 }
}

export class Majiks {
 HoleUpgrades: CosmoUpgrade[];
 VillageUpgrades: CosmoUpgrade[];
 IdleonUpgrades: CosmoUpgrade[];
 villageUpgradesByIndex: Record<number, CosmoUpgrade>;
 earnedPoints: number = 0;
 investedPoints: number = 0;
 remainingPoints: number = 0;
 purchasedPoints: number = 0;
 private investments: { level: number }[] = [];

 constructor() {
  const allUpgrades = CosmoUpgrade.fromBase(initCosmoUpgradeRepo());
  this.HoleUpgrades = allUpgrades.filter(upgrade => upgrade.data.cosmoType === CosmoTypeEnum.Hole);
  this.VillageUpgrades = allUpgrades.filter(upgrade => upgrade.data.cosmoType === CosmoTypeEnum.Village);
  this.IdleonUpgrades = allUpgrades.filter(upgrade => upgrade.data.cosmoType === CosmoTypeEnum.Idleon);
  this.villageUpgradesByIndex = Object.fromEntries(
   this.VillageUpgrades.map(upgrade => [upgrade.index, upgrade]),
  );
 }



 get upgrades(): CosmoUpgrade[] {
  return [...this.HoleUpgrades, ...this.VillageUpgrades, ...this.IdleonUpgrades];
 }

 get pocketDivinity(): PocketDivinityUpgrade {
  return this.IdleonUpgrades.find(upgrade => upgrade.index === 21) as PocketDivinityUpgrade;
 }

 getImageData(tree: CosmoTypeEnum): ImageData {
  switch (tree) {
   case CosmoTypeEnum.Hole: return { location: "HoleUIcosmoUpgA1", width: 45, height: 64 };
   case CosmoTypeEnum.Village: return { location: "HoleUIcosmoUpgB1", width: 48, height: 48 };
   case CosmoTypeEnum.Idleon: return { location: "HoleUIcosmoUpgC1", width: 45, height: 45 };
  }
 }


 parse(savedHole: number[][], purchasedPoints: number, pocketSelections: (number | null | undefined)[]): void {
  const trees = [savedHole[4], savedHole[5], savedHole[6]];
  this.investments = trees.flatMap(tree => tree.map(level => ({ level: Number(level ?? 0) })));
  this.purchasedPoints = purchasedPoints;
  [this.HoleUpgrades, this.VillageUpgrades, this.IdleonUpgrades].forEach((upgrades, tree) =>
   upgrades.forEach(upgrade => upgrade.parse(trees[tree])));
  this.pocketDivinity.parseSelections(pocketSelections);
  this.earnedPoints = 0;
  this.investedPoints = 0;
  this.remainingPoints = 0;
 }

 prepare(cosmo: Villager, createdSchematics: number): void {
  this.earnedPoints = Math.round(cosmo.level + this.purchasedPoints);
  this.investedPoints = this.investments.reduce((total, investment) => total + investment.level, 0);
  this.remainingPoints = Math.round(this.earnedPoints - this.investedPoints);
  const enhancement = this.villageUpgradesByIndex[11];
  const inputs: CosmoUpgradePreparationInputs = {
   access: cosmo.rescued,
   enhancementAllowed: enhancement.level >= 1,
   remainingPoints: this.remainingPoints,
   createdSchematics,
  };
  this.upgrades.forEach(upgrade => upgrade.prepare(inputs));
 }
}

type SchematicBonusLookup = (schematicIndex: number, baseMultiplier: number) => number;

export class Schematic {
 unlocked: boolean = false;
 orderPosition: number = 0;
 requiredKaipuLevel: number | null = null;
 available: boolean = false;
 declare currency: HoleCurrency;
 discountStacks: number = 0;
 discountMultiplier: number = 1;
 currentCost: number | null = null;
 shortfall: number | null = null;
 affordable: boolean | null = null;
 private readonly imageData: ImageData;

 getImageData(): ImageData {
  return this.imageData;
 }

 get built(): boolean {
  return this.unlocked;
 }

 parse(savedHole: number[][], savedStringTypes: (number | null | undefined)[]): void {
  this.unlocked = Number(savedHole[13][this.index] ?? 0) === 1;
  this.discountStacks = Number(savedHole[21][5] ?? 0);
  this.sedimentMulti = savedHole[8].map(value => Number(value ?? 0));
  this.resourceLayers = {
   motherlode: Number(savedHole[11][1] ?? 0), hive: Number(savedHole[11][3] ?? 0),
   evertree: Number(savedHole[11][5] ?? 0), trench: Number(savedHole[11][7] ?? 0),
  };
  this.walletBalances = {
   gravel: Number(savedHole[9][0] ?? 0), goldust: Number(savedHole[9][1] ?? 0),
   redstone: Number(savedHole[9][2] ?? 0), naturalNotes: Number(savedHole[9][11] ?? 0),
   trebelNotes: Number(savedHole[9][13] ?? 0), quaverNotes: Number(savedHole[9][15] ?? 0),
  };
  this.gloomieColonies = Number(savedHole[11][26] ?? 0);
  this.motherlodeOreMined = Number(savedHole[11][32] ?? 0);
  this.houndBestRuns = Array.from({ length: 4 }, (_, index) => Number(savedHole[11][33 + index] ?? 0));
  this.golemSanctums = Number(savedHole[11][55] ?? 0);
  this.whiteRupies = Number(savedHole[11][38] ?? 0);
  this.darkRupies = Number(savedHole[11][39] ?? 0);
  this.rupieStocks = savedHole[9].slice(20, 30).map(value => Number(value ?? 0));
  this.savedStringTypes = savedStringTypes.map(value => value == null ? null : Number(value));
  this.bellImprovementMethods = savedHole[16].map(value => Number(value ?? 0));
  this.sedimentSum = undefined;
  this.bellSum = undefined;
  this.currentCost = null;
  this.shortfall = null;
  this.affordable = null;
 }

 prepareInspection(kaipuLevel: number, schematicCount: number): void {
  const schematicLimit = Math.min(MAX_KAIPU_SCHEMATIC_SLOTS, schematicCount);
  const unlockedCount = Math.min(schematicLimit, 1 + 3 * kaipuLevel + Math.floor(kaipuLevel / 5));
  this.available = kaipuLevel >= 1 && this.orderPosition < unlockedCount;
  if (this.orderPosition >= schematicLimit) {
   this.requiredKaipuLevel = null;
  } else {
   this.requiredKaipuLevel = 1;
   while (this.orderPosition >= Math.min(schematicLimit,
    1 + 3 * this.requiredKaipuLevel + Math.floor(this.requiredKaipuLevel / 5))) {
    this.requiredKaipuLevel += 1;
   }
  }
  this.discountMultiplier = Math.max(0.01, Math.pow(0.85, this.discountStacks));
  this.currentCost = this.built ? null : this.getCost();
  this.shortfall = this.currentCost === null ? null : Math.max(0, this.currentCost - this.currency.stock);
  this.affordable = this.currentCost === null ? null : this.currency.stock >= this.currentCost;
 }

 getCost(): number {
  const slot = this.orderPosition;
  if (this.data.costCalcType) {
   return this.discountMultiplier * this.data.baseCost;
  }
  if (this.currency.index < 10) {
   return 50 * this.discountMultiplier * Math.pow(1.28, slot + Math.floor(slot / 2.7));
  }
  if (this.currency.index < 20) {
   return 50 * this.discountMultiplier * Math.pow(1.28, slot - 16 + Math.floor((slot - 16) / 2.7))
    * Math.pow(1.23, Math.min(Math.max(0, (slot - 16) / 2), 14));
  }
  return 40 * this.discountMultiplier * Math.pow(1.34, slot - 54 + Math.floor((slot - 54) / 2.7))
   * Math.pow(1.26, Math.min(Math.max(0, (slot - 54) / 2), 14));
 }

 getEffects(): HoleUpgradeEffect[] {
  const effects: HoleUpgradeEffect[] = [
   { key: `schematic:${this.index}:owned`, value: this.built, unit: "rule" },
  ];
  if (this.index === 49) {
   effects.push({ key: "all-skill-efficiency", value: this.getBonus(15), unit: "percent" },
    { key: "all-skill-exp", value: this.getBonus(10), unit: "percent" });
  } else if ([82, 83, 84].includes(this.index)) {
   effects.push({
    key: `schematic:${this.index}:bonus`,
    value: this.getBonus(this.index === 82 ? 20 : this.index === 83 ? 40 : 100), unit: "percent"
   });
  } else if ([14, 45, 46, 47, 48, 52, 53, 54, 55, 56, 57, 58, 59].includes(this.index)) {
   effects.push({
    key: `schematic:${this.index}:bonus`,
    value: this.index === 53 ? 1 + this.getBonus() / 100 : this.getBonus(),
    unit: [45, 53, 54, 56].includes(this.index) ? "multiplier" : [58, 59].includes(this.index) ? "per-hour" : "percent"
   });
  } else if ([15, 38, 41, 72, 73, 76, 80, 94].includes(this.index)) {
   effects.push({
    key: `schematic:${this.index}:intrinsic`, value: this.getIntrinsicBonus(),
    unit: [38, 72].includes(this.index) ? "percent" : "multiplier"
   });
  }
  return effects;
 }

 sedimentMulti: number[] = [];
 resourceLayers = { motherlode: 0, hive: 0, evertree: 0, trench: 0 };
 walletBalances = { gravel: 0, goldust: 0, redstone: 0, naturalNotes: 0, trebelNotes: 0, quaverNotes: 0 };
 gloomieColonies: number = 0;
 motherlodeOreMined: number = 0;
 houndBestRuns: number[] = [];
 golemSanctums: number = 0;
 bellImprovementMethods: number[] = [];
 whiteRupies: number = 0;
 darkRupies: number = 0;
 rupieStocks: number[] = [];
 uniqueHarpStrings: number = 0;
 private savedStringTypes: (number | null)[] = [];

 prepareHarpStrings(stringSlots: number): void {
  this.uniqueHarpStrings = new Set(this.savedStringTypes.slice(0, stringSlots)
   .filter((value): value is number => value !== null)).size;
 }

 getHarpVarietyIntrinsicBonus(): number {
  return (this.built ? 1 : 0) * 30 * this.uniqueHarpStrings;
 }

 getIntrinsicBonus(): number | null {
  const owned = this.built ? 1 : 0;
  switch (this.index) {
   case 15: return Math.max(1, owned * Math.pow(1.1, this.resourceLayers.motherlode));
   case 38: return this.getHarpVarietyIntrinsicBonus();
   case 41: return Math.max(1, owned * Math.pow(1.1, this.resourceLayers.hive));
   case 72: return owned * 10 * lavaLog(this.whiteRupies);
   case 73: return Math.max(1, owned * Math.pow(1.1, lavaLog(this.darkRupies)));
   case 76: return Math.pow(1.02, owned * this.rupieStocks.reduce((sum, stock) => sum + Math.ceil(lavaLog(stock)), 0));
   case 80: return Math.max(1, owned * Math.pow(1.1, this.resourceLayers.evertree));
   case 94: return Math.max(1, owned * Math.pow(1.1, this.resourceLayers.trench));
   default: return null;
  }
 }

 // Study bonus value
 studyBolaiaBonuses: number = 0;


 // Cached calculations for performance
 private sedimentSum?: number;
 private bellSum?: number;

 constructor(
  public index: number,
  public data: HoleBuildingModel,
  private readonly getSchematicBonus: SchematicBonusLookup = () => 0,
 ) {
  this.imageData = { location: `HoleUIbuildUpg${index}`, width: 97, height: 97 };
 }

 static fromBase(data: HoleBuildingBase[], getSchematicBonus: SchematicBonusLookup = () => 0) {
  return data.map(d => new Schematic(d.index, d.data, getSchematicBonus));
 }


 prepareStudyBonus(bonus: number): void {
  this.studyBolaiaBonuses = bonus;
  this.sedimentSum = undefined;
  this.bellSum = undefined;
 }

 getBonus(baseMultiplier: number = 1): number {
  // Return 0 if not unlocked
  if (!this.unlocked) {
   return 0;
  }

  switch (this.index) {
   case 14: return this.getSedimentBonus();
   case 45: return this.getBellBonus();
   case 46: return 5 * this.gloomieColonies;
   case 47: return 25 * this.gloomieColonies;
   case 48: return 10 * this.gloomieColonies;
   case 49: return this.resourceLayersBonus(baseMultiplier);
   case 52: return 60 * Math.floor(lavaLog(this.walletBalances.gravel));
   case 53: return 4 * Math.floor(lavaLog(this.walletBalances.trebelNotes));
   case 54: return Math.pow(1.2, Math.floor(lavaLog(this.walletBalances.quaverNotes)));
   case 55: return 10 * Math.floor(lavaLog(this.walletBalances.naturalNotes));
   case 56: return Math.pow(1.3, Math.floor(lavaLog(this.walletBalances.redstone)));
   case 57: return 20 * Math.floor(lavaLog(this.walletBalances.goldust));
   case 58: return 5 * lavaLog(this.motherlodeOreMined);
   case 59: return this.houndBestRuns.reduce((sum, bestRun) => sum + bestRun, 0) / 100 * 10;
   case 82:
   case 83:
   case 84: return baseMultiplier * this.golemSanctums;
   default: return baseMultiplier;
  }
 }

 private getSedimentBonus(): number {
  if (this.sedimentSum === undefined) {
   this.sedimentSum = this.sedimentMulti.slice(0, 10).reduce((sum, val) => sum + val, 0);
   this.sedimentSum *= (20 + this.studyBolaiaBonuses);
  }
  return this.sedimentSum;
 }

 private getBellBonus(): number {
  if (this.bellSum === undefined) {
   this.bellSum = this.bellImprovementMethods.reduce((sum, val) => sum + val, 0);
  }
  return Math.max(1, Math.pow(1.1, Math.floor(this.bellSum / 25)));
 }

 private resourceLayersBonus(baseMultiplier: number = 1): number {
  // Match B_UPG(49): apply the caller factor to the weighted resource-layer total.
  const resourceLayers = this.resourceLayers.motherlode +
   (this.resourceLayers.hive * this.getSchematicBonus(50, 1) +
    (this.resourceLayers.evertree * this.getSchematicBonus(79, 1) +
     this.resourceLayers.trench * this.getSchematicBonus(98, 1)));

  return baseMultiplier * resourceLayers;
 }

 getDescription(): string {
  const bonus = this.getIntrinsicBonus() ?? (this.index === 53 ? 1 + this.getBonus() / 100
   : this.index === 82 ? this.getBonus(20) : this.index === 83 ? this.getBonus(40)
    : this.index === 84 ? this.getBonus(100) : this.getBonus());
  let description = this.data.desc.replace(/[{}]/g, bonus.toFixed(2));
  if (this.index === 58) {
   description = description.replace("#", this.motherlodeOreMined.toString());
  } else if (this.index === 59) {
   ["!", "#", "$", "%"].forEach((placeholder, index) => {
    description = description.replace(placeholder, this.houndBestRuns[index].toString());
   });
  } else if (this.index === 38) {
   description = description.replace("$", this.uniqueHarpStrings.toString()).replace("#", bonus.toString());
  }
  return description;
 }
}

type StudyEffectUnit = "percent" | "multiplier" | "levels" | "wishes/day" | "attempts" | "days" | "upgrades" | "rule";
type StudyNumericEffectUnit = Exclude<StudyEffectUnit, "rule">;

export type StudyEffect =
 | {
  key: string;
  value: number;
  unit: StudyNumericEffectUnit;
  owner: string;
  scope: "owned-study-contribution";
  note: string | null;
 }
 | {
  key: string;
  value: boolean;
  unit: "rule";
  owner: string;
  scope: "owned-study-rule";
  note: string | null;
 };

export class Study {
 level: number = 0;
 progress: number = 0;
 unlocked: boolean = false;
 access: boolean = false;
 participation: "target" | "neighbor" | "inactive" = "inactive";
 declare progressPerHour: number;
 rateBreakdown: StatBreakdown | null = null;
 completedLayers: number = 0;
 dailyCoveUpgradesPurchased: number = 0;

 constructor(public index: number, public data: StudyModel) { }

 static fromBase(data: StudyBase[]) {
  return data.map(d => new Study(d.index, d.data));
 }

 parse(savedHoleData: number[][], optionListAccount: number[]): void {
  this.level = Number(savedHoleData[26][this.index] ?? 0);
  this.progress = Number(savedHoleData[27][this.index] ?? 0);
  this.access = false;
  this.unlocked = false;
  this.participation = "inactive";
  this.rateBreakdown = null;
  const resourceIndex = [1, 7, 11, 16].indexOf(this.index);
  this.completedLayers = resourceIndex < 0 ? 0 : Number(savedHoleData[11][2 * resourceIndex + 1] ?? 0);
  this.dailyCoveUpgradesPurchased = this.index === 17 ? Number(optionListAccount[604] ?? 0) : 0;
 }
 prepareAccess(cavernCount: number): void {
  this.access = this.index < cavernCount;
  this.unlocked = this.access;
 }

 getRequirement(): number {
  return 4000 * Math.pow(1.25, this.level) * Math.pow(1.5, Math.floor(this.index / 5));
 }

 get claimReady(): boolean {
  return this.access && this.progress >= this.getRequirement();
 }

 get ownedRule(): boolean {
  return this.level >= 1;
 }

 getBonus(): number {
  if (this.index === 9) return this.ownedRule ? 50 + this.level * this.data.multiplier : 0;
  if (this.index === 3) return this.ownedRule ? Math.min(32, 12 + this.level * this.data.multiplier) : 0;
  return this.level * this.data.multiplier;
 }

 prepareRate(participation: Study["participation"], rate: number, breakdown: StatBreakdown | null): void {
  this.participation = participation;
  this.progressPerHour = participation === "inactive" ? 0 : rate;
  this.rateBreakdown = participation === "inactive" ? null : breakdown;
 }

 getEffects(): StudyEffect[] {
  const bonus = this.getBonus();
  const owned = this.ownedRule;
  const owner = `cavern:${this.index}`;
  const effects: StudyEffect[] = [];
  const effect = (key: string, value: number, unit: StudyNumericEffectUnit,
   note: string | null = null) => {
   effects.push({ key, value, unit, owner, scope: "owned-study-contribution", note });
  };
  const ruleEffect = (key: string, value: boolean, note: string | null = null) => {
   effects.push({ key, value, unit: "rule", owner, scope: "owned-study-rule", note });
  };
  switch (this.index) {
   case 0:
    effect("sediment-retained-after-expansion", owned ? 75 : 50, "percent");
    effect("bucket-fill-per-expansion", bonus, "percent");
    break;
   case 1:
   case 7:
   case 11:
   case 16:
    effect("skilling-requirement-divisor-contribution-per-layer", bonus, "percent",
     "Each completed layer adds this percentage to the Study divisor contribution.");
    effect("skilling-requirement-divisor-contribution", bonus * this.completedLayers, "percent",
     "Summed Study and collectible contributions form the denominator 1 + sum / 100. This additive contribution is not a literal requirement reduction.");
    break;
   case 2:
    effect("score-per-defeated-golden-hound", 1 + bonus / 100, "multiplier");
    ruleEffect("golden-hound-respawns", owned);
    break;
   case 3:
    effect("minimum-damage-share-of-maximum", bonus, "percent");
    ruleEffect("skip-guaranteed-one-hit-fights", owned);
    break;
   case 4:
    effect("random-bonus-levels-every-twentieth-ring", bonus, "levels");
    break;
   case 5:
    effect("string-experience", 1 + Number(owned), "multiplier");
    effect("exceptional-string-experience-chance", owned ? 1 : 0, "percent");
    effect("exceptional-string-experience", owned ? 1 + bonus : 1, "multiplier");
    break;
   case 6:
    effect("additional-daily-wishes", bonus, "wishes/day");
    break;
   case 8:
    effect("credited-gloomie-kills", 1 + bonus / 100, "multiplier");
    break;
   case 9:
    effect("additional-linear-reward-days", owned ? 14 : 0, "days");
    effect("opal-reward-chance", 1 + bonus / 100, "multiplier");
    break;
   case 10:
    ruleEffect("choose-enchantment-target", owned);
    effect("enchantment-chance", 1 + bonus / 100, "multiplier");
    break;
   case 12:
    ruleEffect("instamatch-when-round-ends-with-none", owned,
     "The round caller also requires normal-story instamatch capacity of at least one.");
    effect("additional-starting-attempts", bonus, "attempts");
    break;
   case 13:
    effect("total-gambit-points", bonus, "percent");
    effect("preserve-daily-attempt-chance", owned ? 50 : 0, "percent");
    break;
   case 14:
    effect("additional-double-torch-chance", bonus, "percent");
    break;
   case 15:
    ruleEffect("owned-repeat-marbleization-rule", owned,
     "This is the owned Study rule, not cavern permission. The delivered marbleization caller checks upgrade exclusions without a Study check.");
    effect("marble-production", 1 + bonus / 100, "multiplier");
    break;
   case 17:
    effect("daily-discounted-upgrades", bonus, "upgrades");
    effect("discounted-upgrade-cost", owned ? 0.85 : 1, "multiplier");
    effect("current-upgrade-cost", this.dailyCoveUpgradesPurchased < bonus ? 0.85 : 1, "multiplier");
    break;
  }
  return effects;
 }

 getDescription(): string {
  if (this.data.description.includes("}x")) {
   return this.data.description.replace(/}/g, (1 + (this.getBonus() / 100)).toFixed(2));
  }
  return this.data.description.replace(/[{}]/g, this.getBonus().toFixed(2));
 }
}

export type MeasurementStatisticUnit = "kills" | "crops" | "levels" | "points" | "damage" | "items" | "study-levels" | "none";

export class Measurement {
 unlocked!: boolean;
 access!: boolean;
 level: number = 0;
 cosmosBonus: number = 0;
 fountainDiscountPercent!: number;
 declare currency: HoleCurrency;
 shortfall!: number;
 affordable!: boolean;
 gloomieKills: number = 0;
 cropsCount: number = 0;
 accountLevel: number = 0;
 tomeScore: number = 0;
 allSkillLevel: number = 0;
 deathnotePts: number = 0;
 highestDmg: number = 0;
 slabItems: number = 0;
 studiesDone: number = 0;
 golemKills: number = 0;

 constructor(public index: number, public data: MeasurementModel) { }

 get requiredMinauLevel(): number {
  return this.index + 1;
 }

 static fromBase(data: MeasurementBase[]): Measurement[] {
  return data.map(record => new Measurement(record.index, record.data));
 }

 get statisticType(): number {
  return Number(this.data.measurementType.type);
 }

 get statisticId(): string {
  return `hole-measurement-statistic:${this.statisticType}`;
 }

 get statisticUnit(): MeasurementStatisticUnit {
  switch (this.statisticType) {
   case 0: case 10: return "kills";
   case 1: return "crops";
   case 2: case 4: return "levels";
   case 3: case 6: return "points";
   case 7: return "damage";
   case 8: return "items";
   case 9: return "study-levels";
   default: return "none";
  }
 }

 get rawStatistic(): number {
  return this.getMeasurementQTYfound();
 }

 get normalizedQuantity(): number {
  return this.getMeasurementQTYfound(true);
 }

 get multiplier(): number {
  return this.getMeasurementMulti();
 }

 get baseBenefit(): number {
  return this.getMeasurementBaseBonus();
 }

 get effectiveBenefit(): number {
  return this.getBonus();
 }

 get nextCost(): number {
  return this.getCost();
 }

 parse(savedHole: number[][]): void {
  this.level = Number(savedHole[22][this.index] ?? 0);
  this.gloomieKills = Number(savedHole[11][28] ?? 0);
  this.golemKills = Number(savedHole[11][63] ?? 0);
 }

 prepareCampEffects(minau: Villager, lengthmeister: CosmoUpgrade): void {
  this.access = minau.level > this.index;
  this.unlocked = this.access;
  this.cosmosBonus = lengthmeister.getBonus();
 }

 prepare(inputs: {
  minau: Villager; lengthmeister: CosmoUpgrade; fountainDiscountPercent: number;
  crops: number; accountLevel: number; tomeScore: number; skillLevel: number;
  deathnotePoints: number; highestDamage: number; slabItems: number; studyLevels: number
 }): void {
  this.prepareCampEffects(inputs.minau, inputs.lengthmeister);
  this.fountainDiscountPercent = inputs.fountainDiscountPercent;
  this.cropsCount = inputs.crops;
  this.accountLevel = inputs.accountLevel;
  this.tomeScore = inputs.tomeScore;
  this.allSkillLevel = inputs.skillLevel;
  this.deathnotePts = inputs.deathnotePoints;
  this.highestDmg = inputs.highestDamage;
  this.slabItems = inputs.slabItems;
  this.studiesDone = inputs.studyLevels;
 }

 prepareInspection(): void {
  this.shortfall = Math.max(0, this.nextCost - this.currency.stock);
  this.affordable = this.currency.stock >= this.nextCost;
 }

 getMeasurementQTYfound(isForMultiplier: boolean = false): number {
  switch (this.statisticType) {
   case 0: return isForMultiplier ? lavaLog(this.gloomieKills) : this.gloomieKills;
   case 1: return isForMultiplier ? this.cropsCount / 14 : this.cropsCount;
   case 2: return isForMultiplier ? this.accountLevel / 500 : this.accountLevel;
   case 3: return isForMultiplier ? this.tomeScore / 2500 : this.tomeScore;
   case 4: return isForMultiplier
    ? this.allSkillLevel / 5000 + Math.max(0, this.allSkillLevel - 18000) / 1500 : this.allSkillLevel;
   case 6: return isForMultiplier ? this.deathnotePts / 125 : this.deathnotePts;
   case 7: return isForMultiplier ? lavaLog(this.highestDmg) / 2 : this.highestDmg;
   case 8: return isForMultiplier ? this.slabItems / 150 : this.slabItems;
   case 9: return isForMultiplier ? this.studiesDone / 6 : this.studiesDone;
   case 10: return isForMultiplier ? Math.max(0, lavaLog(this.golemKills) - 2) : this.golemKills;
   default: return 0;
  }
 }

 getMeasurementMulti(): number {
  const quantity = this.getMeasurementQTYfound(true);
  return quantity < 5 ? 1 + 18 * quantity / 100 : 1 + (18 * quantity + 8 * (quantity - 5)) / 100;
 }

 getMeasurementBaseBonus(): number {
  const base = parseFloat(this.data.formula);
  const multiplier = 1 + this.cosmosBonus / 100;
  return this.data.formulaType === "TOT" ? multiplier * (base * this.level / (100 + this.level))
   : multiplier * base * this.level;
 }

 getBonus(): number {
  return this.getMeasurementBaseBonus() * this.getMeasurementMulti();
 }

 getCost(): number {
  return 1 / (1 + this.fountainDiscountPercent / 100)
   * (250 + 50 * this.level) * Math.pow(1.6, this.index - 6 * Math.floor(this.index / 10))
   * Math.pow(1.1, this.level);
 }

 getDescription(): string {
  return this.data.description.replace(/[{}]/g, this.getBonus().toFixed(2));
 }
}

const monumentImages: ImageData[] = [
 { location: "HolePOI3", width: 141, height: 161 },
 { location: "HolePOI9", width: 141, height: 161 },
 { location: "HolePOI12", width: 141, height: 161 },
];

export class MonumentBonus {
 level: number = 0;
 monumentSelfBoost: number = 0;
 cosmoBonus: number = 0;
 fountainBonus: number = 0;
 constructor(public index: number, public data: MonumentBonusModel, public monumentIndex: number) { }

 getImageData(): ImageData | undefined {
  if (this.index === 3) return { location: "HoleUIvillager0", width: 303, height: 64 };
  if (this.index === 5) return { location: "Opal", width: 30, height: 31 };
  if (this.index === 8 || this.index === 9) return monumentImages[this.monumentIndex];

  switch (this.monumentIndex) {
   case 0:
    switch (this.index) {
     case 0: return Skilling.getSkillImageData(SkillsIndex.Mining);
     case 1: return { location: "HoleWellBucket0", width: 62, height: 128 };
     case 2: return Skilling.getSkillImageData(SkillsIndex.Cooking);
     case 4: return Skilling.getSkillImageData(SkillsIndex.Gaming);
     case 7: return { location: "HolePOI4", width: 260, height: 166 };
     default: return undefined;
    }
   case 1:
    switch (this.index) {
     case 0: return Skilling.getSkillImageData(SkillsIndex.Catching);
     case 1: return holeCurrencyImages[10];
     case 2: return Skilling.getSkillImageData(SkillsIndex.Sailing);
     case 4: return Skilling.getSkillImageData(SkillsIndex.Summoning);
     case 7: return { location: "HoleLampWish", width: 99, height: 48 };
     default: return undefined;
    }
   case 2:
    switch (this.index) {
     case 0: return Skilling.getSkillImageData(SkillsIndex.Chopping);
     case 1: return { location: "HoleJar0", width: 67, height: 71 };
     case 2: return Sneaking.getJadeImageData();
     case 4: return Skilling.getSkillImageData(SkillsIndex.Farming);
     case 7: return { location: "HolePOI13", width: 374, height: 125 };
     default: return undefined;
    }
   default: return undefined;
  }
 }
 get perLevelIncrement(): number | null {
  return this.data.multiplier < 30 ? this.data.multiplier : null;
 }

 get bonusCap(): number | null {
  return this.data.multiplier >= 30 ? this.data.multiplier * this.getEffectiveMultiplier() : null;
 }

 // This target uses the displayed bonus cap, not the first level affected by native rounding.
 get capTargetLevel(): number | null {
  return this.data.multiplier >= 30
   ? Math.ceil(250 * (10 * this.data.multiplier * this.getEffectiveMultiplier() - 1))
   : null;
 }

 get progressPercent(): number | null {
  const cap = this.bonusCap;
  return cap === null ? null : this.getBonus() / cap * 100;
 }

 private getEffectiveMultiplier(): number {
  const base = this.index === 9 ? 1 : 1 + this.monumentSelfBoost / 100 + this.cosmoBonus / 100;
  return Math.max(1, base * (1 + this.fountainBonus / 100));
 }

 getBonus(): number {
  const bonusMultiplier = this.getEffectiveMultiplier();
  if (this.data.multiplier < 30) {
   return this.level * this.data.multiplier * bonusMultiplier;
  }
  return 0.1 * Math.ceil(
   this.level / (250 + this.level) * 10 * this.data.multiplier * bonusMultiplier);
 }

 getDescription(): string {
  if (this.data.description.includes("}x")) {
   return this.data.description.replace(/}/g, (1 + (this.getBonus() / 100)).toFixed(2));
  }
  return this.data.description.replace(/[{}]/g, this.getBonus().toFixed(2));
 }
}

export class MonumentUnlock {
 unlocked: boolean = false;
 hoursRemaining: number = 0;
 claimable: boolean = false;
 constructor(public index: number, public data: MonumentUnlockModel, public monumentIndex: number) { }

 getImageData(): ImageData | undefined {
  if (this.monumentIndex === 0 && this.index !== 4) {
   return { location: "HoleBraverySword", width: 61, height: 61 };
  }
  if (this.monumentIndex === 1 && (this.index === 0 || this.index === 3 || this.index === 6)) {
   return { location: "HoleJusticeObj0", width: 21, height: 22 };
  }
  return undefined;
 }
}

const MONUMENT_CAVERN_INDEXES = [3, 9, 12] as const;

export class Monument {
 cavernUnlocked: boolean = false;
 readonly cavernIndex: number;
 hours: number = 0;
 bonuses: MonumentBonus[] = [];
 unlocks: MonumentUnlock[] = [];
 highestRound: number = 0;
 storedAttemptSeconds: number = 0;
 rewardMultiplier: number = 0;
 rewardLinearLimitSeconds: number = 172800;
 opalChancePercent: number = 0;
 private opalsFound: number = 0;

 constructor(
  public index: number,
  public name: string,
  public bonusesData: MonumentBonusModel[],
  public unlocksData: MonumentUnlockModel[],
 ) {
  this.cavernIndex = MONUMENT_CAVERN_INDEXES[index] ?? 3;
  this.bonuses = bonusesData.map(bonus => new MonumentBonus(bonus.index, bonus, index));
  this.unlocks = unlocksData.map(unlock => new MonumentUnlock(unlock.index, unlock, index));
 }

 getImageData(): ImageData {
  return monumentImages[this.index];
 }

 parse(holeData: number[][], _optionListAccount: number[]): void {
  this.hours = Number(holeData[14]?.[2 * this.index] ?? 0);
  const removedBricks = Number(holeData[14]?.[1 + 2 * this.index] ?? 0);
  this.storedAttemptSeconds = Number(holeData[11]?.[11 + this.index] ?? 0);
  this.highestRound = Number(holeData[11]?.[73 + this.index] ?? 0);
  this.opalsFound = Number(holeData[7]?.[[3, 9, 12][this.index]] ?? 0);
  this.unlocks.forEach(unlock => {
   unlock.unlocked = removedBricks > unlock.index;
   unlock.hoursRemaining = Math.max(0, unlock.data.hours_required - this.hours);
   unlock.claimable = unlock.index === removedBricks && unlock.hoursRemaining === 0;
  });
  this.bonuses.forEach(bonus => {
   bonus.level = Number(holeData[15]?.[10 * this.index + bonus.index] ?? 0);
  });
 }

 prepareBonuses(hole: Hole): void {
  this.bonuses.forEach(bonus => {
   bonus.cosmoBonus = hole.majiks.HoleUpgrades[0].getBonus();
   bonus.fountainBonus = hole.fountain.getBonus(this.index, 13);
   bonus.monumentSelfBoost = 0;
  });
  const selfBoost = this.bonuses[9].getBonus();
  this.bonuses.forEach(bonus => {
   bonus.monumentSelfBoost = selfBoost;
  });
 }

 prepare(hole: Hole, legendBonus: number, meritocracyBonus: number, extendedSuperbit: boolean): void {
  const justiceDays = this.index === 1 ? 14 * Number(hole.studies[9].ownedRule) : 0;
  this.rewardLinearLimitSeconds = 86400 * (2 + hole.getSchematicBonus(70, 2) + hole.getSchematicBonus(96, 2)
   + 10 * Number(extendedSuperbit) + legendBonus / 24 + justiceDays);
  this.rewardMultiplier = (Math.min(this.storedAttemptSeconds, this.rewardLinearLimitSeconds) / 72000
   + Math.pow(1 + Math.max(0, this.storedAttemptSeconds - this.rewardLinearLimitSeconds) / 72000, 0.3) - 1)
   * (1 + meritocracyBonus / 100) * (1 + legendBonus / 100);
  const studyBonus = this.index === 1 ? hole.getStudyBolaiaBonuses(9) : 0;
  this.opalChancePercent = 100 * Math.min(0.5, Math.pow(0.5, this.opalsFound)
   * (1 + this.bonuses[5].getBonus() / 100) * (1 + studyBonus / 100));
 }

 get ready(): boolean {
  return this.rewardMultiplier >= 1;
 }

 // The game uses this wait estimate. External multipliers can change the actual readiness time.
 get secondsUntilReady(): number {
  return Math.max(0, 72000 * (1 - this.rewardMultiplier));
 }

 get totalBonusLevels(): number {
  return this.bonuses.reduce((sum, bonus) => sum + bonus.level, 0);
 }

 get nextStartingUpgrade(): MonumentUnlock | undefined {
  return this.unlocks.find(unlock => !unlock.unlocked);
 }

 protected unlocked(index: number): number {
  return Number(this.unlocks[index].unlocked);
 }
}

export class BraveryMonument extends Monument {
 minimumDamage: number = 3;
 maximumDamage: number = 25;

 static getStartingStatImageData(stat: 'damage' | 'swords' | 'rethrows' | 'retellings'): ImageData {
  switch (stat) {
   case 'damage':
   case 'swords': return { location: "HoleBraverySword", width: 61, height: 61 };
   case 'rethrows': return { location: "BraveryRethrows", width: 21, height: 21 };
   case 'retellings': return { location: "BraveryRetellings", width: 21, height: 21 };
  }
 }

 prepare(hole: Hole, legendBonus: number, meritocracyBonus: number, extendedSuperbit: boolean): void {
  super.prepare(hole, legendBonus, meritocracyBonus, extendedSuperbit);
  const swordHours = Math.floor(this.hours / 6) * hole.getSchematicBonus(24, 1);
  // Story previews exclude temporary damage boosts from an active attempt.
  this.maximumDamage = (25 + 10 * swordHours) * (1 + hole.measurements[1].effectiveBenefit / 100);
  this.minimumDamage = 3 + swordHours + hole.getStudyBolaiaBonuses(3) / 100 * this.maximumDamage;
 }

 get swords(): number {
  return Math.round(Math.min(9, 3 + 2 * this.unlocked(1) + this.unlocked(3) + this.unlocked(5) + this.unlocked(7)));
 }

 get rethrows(): number {
  return Math.round(5 * this.unlocked(2) + 10 * this.unlocked(6));
 }

 get retellings(): number {
  return this.unlocked(4);
 }
}

export class JusticeMonument extends Monument {
 coins: number = 5;

 static getStartingStatImageData(stat: 'mentalHealth' | 'coins' | 'popularity' | 'dismissals'): ImageData {
  switch (stat) {
   case 'mentalHealth': return { location: "JusticeMentalHealth", width: 21, height: 21 };
   case 'coins': return { location: "HoleJusticeObj0", width: 21, height: 22 };
   case 'popularity': return { location: "JusticePopularity", width: 21, height: 21 };
   case 'dismissals': return { location: "JusticeDismissals", width: 21, height: 21 };
  }
 }

 prepare(hole: Hole, legendBonus: number, meritocracyBonus: number, extendedSuperbit: boolean): void {
  super.prepare(hole, legendBonus, meritocracyBonus, extendedSuperbit);
  this.coins = Math.round((5 + Math.log(Math.max(this.hours, 1)) / Math.log(2) * hole.getSchematicBonus(61, 1))
   * (1 + 0.5 * this.unlocked(3) + 1.5 * this.unlocked(6)));
 }

 get mentalHealth(): number {
  return Math.round(1 + this.unlocked(1) + this.unlocked(4) + 2 * this.unlocked(7));
 }

 get popularity(): number {
  return Math.round(3 + 7 * this.unlocked(5));
 }

 get dismissals(): number {
  return Math.round(this.unlocked(2) + this.unlocked(4) + 2 * this.unlocked(7));
 }
}

export class WisdomMonument extends Monument {
 highestPureMemoryRound: number = 0;
 attempts: number = 5;
 readonly secondsPerMatch: number = 12.6;

 static getStartingStatImageData(stat: 'attempts' | 'attemptsPerRound' | 'instantMatches'): ImageData {
  switch (stat) {
   case 'attempts':
   case 'attemptsPerRound': return { location: "WisdomAttempts", width: 21, height: 21 };
   case 'instantMatches': return { location: "WisdomInstantMatches", width: 48, height: 44 };
  }
 }

 parse(holeData: number[][], optionListAccount: number[]): void {
  super.parse(holeData, optionListAccount);
  this.highestPureMemoryRound = Math.round(Math.min(12, optionListAccount[353] ?? 0) + 1);
 }

 prepare(hole: Hole, legendBonus: number, meritocracyBonus: number, extendedSuperbit: boolean): void {
  super.prepare(hole, legendBonus, meritocracyBonus, extendedSuperbit);
  this.attempts = Math.round(5 + hole.getStudyBolaiaBonuses(12) + 4 * this.unlocked(4)
   + Math.floor(2 * lavaLog(Math.max(this.hours, 1))));
 }

 get attemptsPerRound(): number {
  return Math.round(2 * this.unlocked(1) + this.unlocked(6));
 }

 get instantMatches(): number {
  return Math.round(4 * this.unlocked(3) + 5 * this.unlocked(7));
 }
}

export class Monuments {
 monuments: Record<string, Monument> = {};

 constructor() {
  initMonumentRepo().forEach(monument => {
   const constructor = monument.index === 0 ? BraveryMonument : monument.index === 1 ? JusticeMonument : WisdomMonument;
   this.monuments[monument.data.name] = new constructor(
    monument.index, monument.data.name, monument.data.bonuses, monument.data.unlocks);
  });
 }

 parse(holeData: number[][], optionListAccount: number[]): void {
  Object.values(this.monuments).forEach(monument => monument.parse(holeData, optionListAccount));
 }

 prepareBonuses(hole: Hole): void {
  Object.values(this.monuments).forEach(monument => monument.prepareBonuses(hole));
 }

 prepare(hole: Hole, legendBonus: number, meritocracyBonus: number, extendedSuperbit: boolean): void {
  Object.values(this.monuments).forEach(monument =>
   monument.prepare(hole, legendBonus, meritocracyBonus, extendedSuperbit));
 }
}

export type BellImprovementWallet =
 | { type: "character"; currency: string; values: { playerID: number; balance: number; affordable: boolean }[] }
 | { type: "account"; currency: string; balance: number | null; affordable: boolean | null };

export class BellImprovement {
 level: number = 0;
 cost: number = 0;
 quantity: number = 0;
 declare wallet: BellImprovementWallet;

 constructor(public index: number, public data: BellImprovementModel) { }
}

export class BellBonus {
 level: number = 0;

 constructor(public index: number, public data: BellBonusModel) { }

 getBonus(): number {
  return this.level * Number(this.data.value);
 }

 getDescription(): string {
  const bonus = this.getBonus();
  if (this.data.description.includes("}x")) {
   return this.data.description.replace(/}/g, (1 + bonus / 100).toFixed(2));
  }
  return this.data.description.replace(/[{}]/g, bonus.toFixed(2));
 }
}

export class Bell {
 unlocked: boolean = false;
 improvements: BellImprovement[] = [];
 bonuses: BellBonus[] = [];
 modeNames = ["Ringing", "Pinging", "Cleaning", "Renewing"];
 mode: number | null = null;
 // Game's BellTypesOwned is 3, the maximum mode index; modes 0 through 3 are available.
 maximumModeIndex = 3;
 unlockedModeCount = this.maximumModeIndex + 1;
 xpBanks: number[] = Array(this.modeNames.length).fill(0);
 improvementProgress: number[] = Array(this.modeNames.length).fill(0);
 modeRates: number[] = [];
 modeRequirements: number[] = [];
 cleanMethodCount: number = 0;
 cleanFailures: number = 0;
 cleanOdds: number = 0;
 get ringsSinceRenew(): number {
  return this.improvementProgress[0];
 }
 get methodsOwned(): number {
  return Math.min(6, this.cleanMethodCount + 1);
 }
 renewEffects: { resetBellXp: number; renewXpConsumed: number; clearedBonusLevels: number[]; retainedImprovementLevels: number[]; retainedOpals: number } =
  { resetBellXp: 0, renewXpConsumed: 0, clearedBonusLevels: [], retainedImprovementLevels: [], retainedOpals: 0 };

 constructor() {
  this.improvements = initBellImprovementRepo().map(record => new BellImprovement(record.index, record.data));
  this.bonuses = initBellBonusRepo().map(record => new BellBonus(record.index, record.data));
 }

 parse(holeData: number[][], selectedMode: number | null): void {
  const improvementLevels = holeData[16];
  const bonusLevels = holeData[17];
  const bellState = holeData[18];
  this.mode = selectedMode == null ? null : Number(selectedMode);
  this.cleanMethodCount = Number(bellState[5] ?? 0);
  this.cleanFailures = Number(holeData[11][31] ?? 0);
  this.xpBanks = Array.from({ length: 4 }, (_, index) => Number(bellState[index * 2] ?? 0));
  this.improvementProgress = Array.from({ length: 4 }, (_, index) => Number(bellState[index * 2 + 1] ?? 0));
  this.modeRates = [];
  this.modeRequirements = [];
  this.improvements.forEach(improvement => {
   improvement.level = Number(improvementLevels[improvement.index] ?? 0);
   improvement.cost = 0;
   improvement.quantity = 0;
  });
  this.bonuses.forEach(bonus => {
   bonus.level = Number(bonusLevels[bonus.index] ?? 0);
  });
  this.cleanOdds = 0;
  this.renewEffects = {
   resetBellXp: this.xpBanks[0],
   renewXpConsumed: this.xpBanks[3],
   clearedBonusLevels: Array.from({ length: 12 }, (_, index) => Number(bonusLevels[index] ?? 0)),
   retainedImprovementLevels: this.improvements.map(improvement => improvement.level),
   retainedOpals: Number(holeData[9][0] ?? 0),
  };
 }

 prepare(hole: Hole, players: Player[], gamingBits: number | null, atomsBalance: number | null): void {
  const methodCount = this.cleanMethodCount;
  const failures = this.cleanFailures;
  const cleanUpgrade = hole.schematics[43];
  const cleanModifier = cleanUpgrade.getBonus(25) * failures;
  this.cleanOdds = Math.min(0.9,
   (0.6 / Math.max(1, 0.8 * methodCount + 1)) * (1 + cleanModifier / 100));

  const quantitySchematic = hole.schematics[45];
  const quantityMultiplier = quantitySchematic.getBonus(0);
  this.improvements.forEach(improvement => {
   const level = improvement.level;
   const baseCost = Number(improvement.data.baseValue);
   const exponent = improvement.index === 0 ? 1.25 : improvement.index === 2 ? 1.5 : 1.1;
   improvement.cost = baseCost * Math.pow(exponent, level);
   improvement.quantity = 2 * level * Math.max(1, quantityMultiplier * improvement.data.quantityCoefficient);
   const cost = improvement.cost;

   if (improvement.index === 0) {
    improvement.wallet = {
     type: "character", currency: improvement.data.resource, values: players.map(player => ({
      playerID: player.playerID,
      balance: player.money,
      affordable: player.money >= cost,
     }))
    };
    return;
   }

   let walletBalance: number | null;
   switch (improvement.index) {
    case 1: walletBalance = hole.currencies[3].stock; break;
    case 2: walletBalance = gamingBits; break;
    case 3: walletBalance = hole.currencies[14].stock; break;
    case 4: walletBalance = atomsBalance; break;
    case 5: walletBalance = hole.currencies[25].stock; break;
    default: walletBalance = null;
   }
   improvement.wallet = {
    type: "account",
    currency: improvement.data.resource,
    balance: walletBalance,
    affordable: walletBalance === null ? null : walletBalance >= cost,
   };
  });

  const ringQuantities = [this.improvements[0].quantity, this.improvements[2].quantity,
  this.improvements[4].quantity, this.improvements[5].quantity];
  const pingQuantity = this.improvements[3].quantity;
  const cleanQuantity = this.improvements[1].quantity;
  const monument = hole.getMonumentBonus("Bravery", 7);
  const measurement = hole.measurements[2].effectiveBenefit;
  const jar11 = hole.jar.jarBonuses[11].getBonus();
  const jar36 = hole.jar.jarBonuses[36].getBonus();
  const ringRate = 10 * (1 + monument / 100) * (1 + measurement / 100) *
   (1 + ringQuantities.reduce((sum, value) => sum + value, 0) / 100) *
   (1 + jar11 / 100) * (1 + jar36 / 100);
  const pingRate = 10 * (1 + monument / 100) * (1 + measurement / 100) * (1 + pingQuantity / 100);
  const cleanRate = 10 * (1 + cleanQuantity / 100);
  this.modeRates = [ringRate, pingRate, cleanRate, 10];

  const ringProgress = this.improvementProgress[0];
  const pingProgress = this.improvementProgress[1];
  const cleanProgress = this.improvementProgress[2];
  this.modeRequirements = [
   (5 + 3 * ringProgress) * Math.pow(1.05, ringProgress),
   (10 + 10 * pingProgress + Math.pow(pingProgress, 2.5)) * Math.pow(1.75, pingProgress),
   100 * Math.pow(3, cleanProgress),
   25,
  ];
 }
 getMethodTiming(index: number):
  | { status: "ready"; hours: 0 }
  | { status: "estimate"; hours: number }
  | { status: "no-rate"; hours: null } {
  const bank = this.xpBanks[index];
  const rate = this.modeRates[index];
  const requirement = this.modeRequirements[index];
  if (bank >= requirement) return { status: "ready", hours: 0 };
  if (rate <= 0) return { status: "no-rate", hours: null };
  return { status: "estimate", hours: (requirement - bank) / rate };
 }
 get selectedRate(): number | null {
  return this.mode === null ? null : this.modeRates[this.mode] ?? null;
 }

 get selectedRequirement(): number | null {
  return this.mode === null ? null : this.modeRequirements[this.mode] ?? null;
 }

}

export interface HoleCharacterCapability {
 playerID: number;
 playerName: string;
 skill: SkillingSkill;
 efficiency: number;
 meetsThreshold: boolean;
}
const resourceCavernSkills = [
 SkillsIndex.Mining, SkillsIndex.Catching, SkillsIndex.Chopping, SkillsIndex.Fishing,
] as const;

export class ResourceCavren {
 layer: number = 0;
 layerState: number = 0;
 resourceExtracted: number = 0;
 resourceCurrent: number = 0;
 completedLayers: number = 0;
 declare resourceRequirement: number;
 declare resourceRemaining: number;
 declare resourceRequirementMet: boolean;
 declare efficiencyThreshold: number;
 efficiencyType: string = "";
 readonly cavernId: number;
 characterCapabilities: HoleCharacterCapability[] = [];

 constructor(public index: number, public name: string, public resource: string) {
  this.cavernId = [1, 7, 11, 16][index];
  switch (resource) {
   case "Ores":
    this.efficiencyType = "Mining";
    break;
   case "Bugs":
    this.efficiencyType = "Catching";
    break;
   case "Logs":
    this.efficiencyType = "Chopping";
    break;
   case "Fish":
    this.efficiencyType = "Fishing";
    break;
   default:
    this.efficiencyType = "";
    break;
  }
 }

 parse(savedHole: number[][]): void {
  this.resourceCurrent = Number(savedHole[11][this.index * 2] ?? 0);
  this.layerState = Number(savedHole[11][this.index * 2 + 1] ?? 0);
  this.completedLayers = Number(savedHole[7][this.cavernId] ?? 0);
  this.layer = this.layerState;
  this.resourceExtracted = this.resourceCurrent;
 }

 prepare(reductions: number): void {
  this.efficiencyThreshold = 0.25 * 20000 * (1 + 99 * Math.floor(this.index / 3))
   * Math.pow(1.8, 1 + this.layerState);

  const requirementBase = (1 + 99 * Math.floor(this.index / 3)) * 200;
  this.resourceRequirement = requirementBase * Math.pow(2.2, 1 + this.layerState) / (1 + reductions / 100);
  this.resourceRemaining = Math.max(0, this.resourceRequirement - this.resourceCurrent);
  this.resourceRequirementMet = this.resourceCurrent >= this.resourceRequirement;
 }

 prepareCharacterCapabilities(players: readonly Player[], skilling: Skilling): void {
  this.characterCapabilities = [];
  const skill = resourceCavernSkills[this.index];

  for (const player of players) {
   const efficiency = skilling.getSkillEfficiency(player.playerID, skill);
   this.characterCapabilities.push({
    playerID: player.playerID,
    playerName: player.playerName,
    skill,
    efficiency,
    meetsThreshold: efficiency >= this.efficiencyThreshold,
   });
  }
 }
}

export class ResourceCavrens {
 cavrens: Record<string, ResourceCavren> = {
  "Motherload": new ResourceCavren(0, "Motherload", "Ores"),
  "The Hive": new ResourceCavren(1, "The Hive", "Bugs"),
  "Evertree": new ResourceCavren(2, "Evertree", "Logs"),
  "The Bottomless Trench": new ResourceCavren(3, "The Bottomless Trench", "Fish"),
 };
 lifetimeMotherlodeOre: number = 0;
 sharedClaimCounter: number = 0;
 characterAssignments: number[] = [];

 parse(savedHole: number[][], optionListAccount: number[], assignments: number[]): void {
  Object.values(this.cavrens).forEach(cavern => cavern.parse(savedHole));
  this.lifetimeMotherlodeOre = Number(savedHole[11][32] ?? 0);
  this.sharedClaimCounter = Number(optionListAccount[318] ?? 0);
  this.characterAssignments = assignments.map(assignment => Number(assignment ?? 0));
 }
 getRemainingSharedClaims(): number {
  return Math.max(0, 6 - this.sharedClaimCounter);
 }

 prepare(reductions: number): void {
  Object.values(this.cavrens).forEach(cavern => cavern.prepare(reductions));
 }

 getTotalResourceLayers(): number {
  return Object.values(this.cavrens).reduce(
   (sum, cavern) => sum + Math.round(Math.max(0, cavern.layer)),
   0,
  );
 }
}

const harpStringImages: ImageData[] = [
 { location: "HoleHarpString0", width: 25, height: 28 },
 { location: "HoleHarpString1", width: 25, height: 28 },
 { location: "HoleHarpString2", width: 25, height: 28 },
 { location: "HoleHarpString3", width: 25, height: 28 },
 { location: "HoleHarpString4", width: 25, height: 28 },
 { location: "HoleHarpString5", width: 25, height: 28 },
 { location: "HoleHarpString6", width: 25, height: 28 },
];
export class HarpString {
 level: number = 0;
 experience: number = 0;
 unlocked: boolean = false;
 assignedSlots: number[] = [];
 imageData: ImageData;
 passiveBonus: number = 0;
 nextLevelExperience: number = 0;

 constructor(public index: number, public data: HarpStringModel) {
  this.imageData = harpStringImages[index];
 }

 getBonus(): number {
  return this.level * this.data.multiplier;
 }

 getPassiveDescription(): string | null {
  if (this.data.multiplier === 0) return null;

  const bonus = this.getBonus();
  const descriptionStart = this.data.description.indexOf("@ LV bonus:");
  if (descriptionStart === -1) return null;
  const passiveDescription = this.data.description.slice(descriptionStart + 2);
  if (passiveDescription.includes("+}%")) {
   return passiveDescription.replace("+}%", `+${bonus}%`);
  }
  return passiveDescription.replace(/\s+x/, ` ${(1 + bonus / 100).toFixed(2)}x`);
 }
}

export type HarpTriggerEffectContext =
 | { type: "notes"; noteCount: number | null; firstNoteIndex: number | null; lastNoteIndex: number | null; produced: number | null }
 | { type: "opal"; chance: number | null }
 | { type: "experience"; additionalRecipients: number[] | null }
 | { type: "none" };

export interface HarpExperienceContext {
 regularGain: number | null;
 studyBonusGain: number | null;
 randomBranchChance: number;
 studyBonusGateActive: boolean;
 effectiveStudyBonusChance: number | null;
}

export interface HarpAssignedStringContext {
 slot: number;
 stringIndex: number;
 sequenceOrder: number;
 passiveBonus: number;
 triggerStatus: "power-below-threshold" | "runtime-cycle-state-unavailable";
 effect: HarpTriggerEffectContext;
 experience: HarpExperienceContext;
}

export class Harp {
 unlocked: boolean = false;
 notes: { name: string; index: number; current: number; accessible: boolean }[] = [];
 strings: HarpString[] = [];
 stringCount: number = 0;
 slotCount: number = 0;
 opals: number = 0;
 declare baselineOpalChance: number;
 power: number = 0;
 powerPerHour: number = 0;
 tune: number | null = null;
 selectedNote: number | null = null;
 layout: (number | null)[] = [];
 highestUnlockedNoteIndex: number = 0;
 noteCost: number | null = null;
 assignedStringEffects: HarpAssignedStringContext[] = [];
 studyBonusGateActive: boolean = false;

 constructor() {
  this.notes = initHarpNotesRepo().map(note => ({
   name: note.data.noteName, index: note.index, current: 0, accessible: false,
  }));
  this.strings = initHarpStringsRepo().map(string => new HarpString(string.index, string.data));
 }

 parse(holeData: number[][], selectedNote: number | null, layout: (number | null | undefined)[]): void {
  const noteBalances = holeData[9];
  const savedHarp = holeData[11];
  const stringData = holeData[19];
  this.highestUnlockedNoteIndex = Number(savedHarp[20] ?? 0);
  this.selectedNote = selectedNote == null ? null : Number(selectedNote);
  this.opals = Number(holeData[7][5] ?? 0);
  this.tune = this.selectedNote;
  this.power = Number(savedHarp[22] ?? 0);
  this.layout = layout.map(value => value == null ? null : Number(value));
  this.slotCount = 0;
  this.notes.forEach(note => {
   note.current = Number(noteBalances[10 + note.index] ?? 0);
   note.accessible = note.index <= this.highestUnlockedNoteIndex;
  });
  this.strings.forEach(string => {
   string.level = Number(stringData[2 * string.index] ?? 0);
   string.unlocked = string.level > 0;
   string.experience = Number(stringData[2 * string.index + 1] ?? 0);
   string.passiveBonus = string.getBonus();
   string.nextLevelExperience = (4 + string.level) * Math.pow(1.15, string.level);
   string.assignedSlots = this.layout.flatMap((assigned, slot) => assigned === string.index ? [slot] : []);
  });
  this.stringCount = this.strings.reduce((sum, string) => sum + (string.unlocked ? 1 : 0), 0);
  this.noteCost = this.highestUnlockedNoteIndex >= 9
   ? null : Harp.getNextNoteCost(this.highestUnlockedNoteIndex);
 }

 prepare(hole: Hole): void {
  const powerString = this.strings[2];
  this.powerPerHour = 200 * (1 + powerString.level * powerString.data.multiplier / 100);
  const opals = this.opals;
  const savedPower = this.power;
  const stringyEffect = hole.schematics[39];
  const varietyEffect = hole.schematics[38];
  const q = Math.pow(0.2, opals + 1);
  const varietyContribution = varietyEffect.getHarpVarietyIntrinsicBonus();
  const bonus = 1 + (stringyEffect.getBonus(15) + varietyContribution) / 100;
  this.baselineOpalChance = Math.min(1,
   bonus * (1 - Math.pow(1 - q, Math.max(1, savedPower / 100))));

  const stringExperienceStudy = hole.studies[5];
  this.studyBonusGateActive = stringExperienceStudy.ownedRule;
  const triggerStatus = this.power < 100 ? "power-below-threshold" : "runtime-cycle-state-unavailable";
  const assignedEffects: HarpAssignedStringContext[] = [];
  for (let slot = 0; slot < this.slotCount; slot++) {
   const stringIndex = this.layout[slot];
   if (stringIndex == null) continue;
   const string = this.strings[stringIndex];
   if (string === undefined) continue;
   const experience: HarpExperienceContext = {
    regularGain: null, studyBonusGain: null, randomBranchChance: 0.01,
    studyBonusGateActive: this.studyBonusGateActive,
    effectiveStudyBonusChance: this.studyBonusGateActive ? 0.01 : 0,
   };
   let effect: HarpTriggerEffectContext;
   if ([0, 3, 5].includes(stringIndex)) {
    const count = stringIndex === 0 ? 1 : stringIndex === 3 ? 3
     : Math.round(1 + this.highestUnlockedNoteIndex);
    const noteLimit = Math.round(this.highestUnlockedNoteIndex);
    const first = stringIndex === 0 ? this.selectedNote === null ? null : Math.round(this.selectedNote)
     : stringIndex === 3 ? this.selectedNote === null ? null : Math.round(this.selectedNote - 1) : 0;
    const firstNoteIndex = first === null ? null : Math.max(0, Math.min(noteLimit, first));
    const lastNoteIndex = first === null || count < 1 ? null
     : Math.max(0, Math.min(noteLimit, first + count - 1));
    effect = { type: "notes", noteCount: count, firstNoteIndex, lastNoteIndex, produced: null };
   } else if (stringIndex === 1) {
    effect = { type: "opal", chance: null };
   } else if (stringIndex === 4) {
    const additionalRecipients: number[] = [];
    this.strings.forEach(candidate => {
     if (candidate.index !== 4 && candidate.unlocked) additionalRecipients.push(candidate.index);
    });
    effect = { type: "experience", additionalRecipients };
   } else {
    effect = { type: "none" };
   }
   assignedEffects.push({
    slot, stringIndex, sequenceOrder: assignedEffects.length,
    passiveBonus: string.passiveBonus, triggerStatus, effect, experience
   });
  }
  this.assignedStringEffects = assignedEffects;
 }

 static getNextNoteCost(highestUnlockedNoteIndex: number): number {
  return 150 * Math.pow(1 + highestUnlockedNoteIndex, 1.5) * Math.pow(4.5, highestUnlockedNoteIndex);
 }
}

const createLampResetConsequences = (values: number[][]): Lamp["resetConsequences"] => {
 const categories = ["All Opals Invested", "Conjuror PTS Invested",
  "Jar Collectible Enchantment LVs", "All Summoning Doublers"];
 return categories.map((category, index) => ({
  category,
  before: (values[index] ?? []).map(Number),
  after: (values[index] ?? []).map(value => category === "Jar Collectible Enchantment LVs"
   ? Math.min(Number(value), 1) : category === "All Summoning Doublers" ? -1 : 0),
 }));
};

export class Lamp {
 zenithMarketBonus: number = 0;
 wishes: Wish[] = [];
 wishStock: number = 0;
 wishesPerDay: number = 0;
 wishesPerDayBreakdown: StatBreakdown = createStatBreakdown({
  id: "hole.lamp.wishesPerDay",
  name: "Lamp Wishes per Day",
  format: "number",
  suffix: " / day",
  pools: [],
 });
 schematicCostDiscount: number = 1;
 resetConsequences: { category: string; before: number[]; after: number[] }[] = [];
 specialBonusArray = "25,10,8;15,40,10;20,35,12;5,1,1;2,2,2".split(";");

 constructor() {
  this.wishes = Wish.fromBase(initLampWishRepo());
 }

 parse(holeData: number[][]): void {
  const levels = holeData[21];
  this.wishStock = Number(holeData[11][25] ?? 0);
  this.wishes.forEach(wish => {
   wish.wishCount = Number(levels[wish.index] ?? 0);
  });
  this.wishesPerDay = 0;
  this.schematicCostDiscount = Math.max(0.01, Math.pow(0.85, this.wishes[5].wishCount));
  this.resetConsequences = createLampResetConsequences([
   holeData[3], [...holeData[4], ...holeData[5], ...holeData[6]], holeData[24], holeData[28],
  ]);
 }

 prepare(hole: Hole, cavernCount: number): void {
  const measurement = hole.measurements[4].effectiveBenefit;
  const cosmo = hole.majiks.HoleUpgrades[2];
  const monument = hole.getMonumentBonus("Justice", 7);
  const bell = hole.bell.bonuses[3].getBonus();
  const study = hole.getStudyBolaiaBonuses(6);
  this.wishesPerDayBreakdown = createStatBreakdown({
   id: "hole.lamp.wishesPerDay",
   name: "Lamp Wishes per Day",
   format: "number",
   suffix: " / day",
   pools: cavernCount < 6
    ? [{
     id: "lamp.locked",
     label: "Locked",
     kind: "base",
     contributors: [baseContributor("lamp.locked", "Requires Cavern 6 (Lamp)", 0, { sourceDomain: "hole", gate: "Unlock Cavern 6" })],
    }]
    : [
     {
      id: "lamp.base",
      label: "Base",
      kind: "base",
      contributors: [baseContributor("lamp.base1", "Base Wishes / day", 1, { maxed: true })],
     },
     {
      id: "lamp.additive",
      label: "Additive Bonuses",
      kind: "addPercent",
      percentMode: "direct",
      contributors: [
       percentContributor("lamp.measurement4", "Hole Measurement — Lamp Wishes", measurement, { sourceDomain: "hole" }),
       percentContributor("lamp.cosmo2", `Hole Majik — ${cosmo.data.name}`, cosmo.getBonus(), { sourceDomain: "hole" }),
       percentContributor("lamp.bell3", "Hole — The Bell", bell, { sourceDomain: "hole" }),
       percentContributor("lamp.justice7", "Hole — Justice Monument", monument, { sourceDomain: "hole" }),
       percentContributor("lamp.study6", "Hole Study — Lamp Study", 100 * study, { sourceDomain: "hole" }),
      ],
     },
    ],
  });
  this.wishesPerDay = this.wishesPerDayBreakdown.value;
  this.schematicCostDiscount = Math.max(0.01, Math.pow(0.85, this.wishes[5].wishCount));
 }

 getWishCost(wishIndex: number): number | null {
  const wish = this.wishes[wishIndex];
  if (!wish) return null;
  const level = wish.wishCount;
  if (wishIndex === 0) return level < 11 ? Math.floor(1 + 2 * level + Math.pow(level, 2)) : 999999;
  if (wishIndex === 2) return Math.floor(1 + 2 * level + Math.pow(level, 1.7));
  return Math.floor(level * wish.data.x2 + wish.data.x1);
 }

 getBonus(holeBonus: boolean = false, specialIndex?: number, inlineIndex?: number): number {
  if (holeBonus) {
   const wishLevel = this.wishes[7].wishCount;
   return 25 * wishLevel * (1 + this.zenithMarketBonus / 100);
  }
  if (specialIndex != undefined && inlineIndex != undefined) {
   const wishIndex = Math.min(11, Math.round(4 + 2 * specialIndex));
   const wishLevel = this.wishes[wishIndex].wishCount;
   return Number(this.specialBonusArray[specialIndex].split(",")[inlineIndex]) * wishLevel * (1 + this.zenithMarketBonus / 100);
  }
  return 0;
 }
}


export interface OpalSource {
 id: string;
 owner: string;
 name: string;
 acquisition: string;
 opals: number | null;
 unit: "Opals";
}
export interface OpalExternalSourceValues {
 "gem-shop": number | null;
 grimoire: number | null;
 companion: number | null;
 compass: number | null;
 emperor: number | null;
 schematic: number | null;
 arcane: number | null;
 sushi: number | null;
}

export interface OpalLedger {
 sources: OpalSource[];
 cavernEarned: number;
 externalEarned: number | null;
 emperorSchematicFloorAdjustment: number | null;
 externalRoundingAdjustment: number | null;
 earned: number | null;
 invested: number;
 uninvested: number | null;
}

export interface LanternLocation {
 kind: "storage" | "character";
 playerId: number | null;
 playerName: string | null;
 quantity: number;
}

const lanternAdvances = ["Rescued villager EXP", "Selected and eligible adjacent Study progress",
 "Supported passive cavern accrual", "Monument lifetime hours"];
const lanternExclusions = ["Skilling layers and resource extraction", "Active challenges",
 "Other daily claim allowances"];

export interface LanternSummary {
 itemId: "Quest90";
 name: string;
 locations: LanternLocation[];
 totalStock: number;
 usesToday: number;
 dailyLimit: number;
 hoursPerUse: number;
 advances: string[];
 excludes: string[];
}

export interface AnotherTryReset {
 category: "Opals" | "Majik" | "Jar enchantments" | "Summoning doublers";
 clears: string[];
 retains: string[];
}


const cavernOpalAcquisitions = [
 "Purchased an Opal with Well sediment.",
 "Destroyed a Motherlode layer.",
 "Reached a Den score milestone.",
 "Collected an Opal reward from a Bravery run.",
 "Received an Opal from a Bell Ping.",
 "Plucked an Opal reward from a Harp string.",
 "Received an Opal from a Lamp wish.",
 "Harvested a Hive layer.",
 "Defeated a Gloomie colony.",
 "Collected an Opal reward from a Justice run.",
 "Broke a Tall Jar that contained an Opal.",
 "Whittled an Evertree trunk.",
 "Collected an Opal reward from a Wisdom run.",
 "Reached a Gambit points milestone.",
 "Defeated the Temple challenge golem.",
 "Purchased an Opal with Fountain currency.",
 "Completed a Trench depth.",
 "Purchased an Opal upgrade in the Cove.",
];

const createExternalOpalSources = (values: OpalExternalSourceValues): OpalSource[] => [
 {
  id: "gem-shop", owner: "gems", name: "Gem Shop", acquisition: "Purchased Opals.",
  opals: values["gem-shop"], unit: "Opals"
 },
 {
  id: "grimoire", owner: "grimoire", name: "Grimoire", acquisition: "Earned the Opal upgrade bonus.",
  opals: values.grimoire, unit: "Opals"
 },
 {
  id: "companion", owner: "companions", name: "Companion", acquisition: "Current active Opal companion bonus.",
  opals: values.companion, unit: "Opals"
 },
 {
  id: "compass", owner: "compass", name: "Compass", acquisition: "Earned the Opal upgrade bonus.",
  opals: values.compass, unit: "Opals"
 },
 {
  id: "emperor", owner: "emperor", name: "Emperor", acquisition: "Unrounded Opal contribution from Emperor victories.",
  opals: values.emperor, unit: "Opals"
 },
 {
  id: "schematic", owner: "schematics", name: "Schematic", acquisition: "Unrounded Opal contribution from the built reward schematic.",
  opals: values.schematic, unit: "Opals"
 },
 {
  id: "arcane", owner: "tesseract", name: "Arcane", acquisition: "Earned the Opal upgrade bonus.",
  opals: values.arcane, unit: "Opals"
 },
 {
  id: "sushi", owner: "sushi", name: "Sushi", acquisition: "Unlocked the Opal Sushi reward.",
  opals: values.sushi, unit: "Opals"
 },
];

export class Hole extends Domain {
 // Raw
 playerLocationData: number[] = []

 // Processed
 cavernsOwned: number = 0;
 villagers!: Villager[];
 majiks!: Majiks;
 schematics!: Schematic[];
 studies!: Study[];
 measurements!: Measurement[];
 currencies!: HoleCurrency[];
 savedGemShopBucketPurchase: number = 0;
 wellExpansionLevel: number = 0;

 get schematicCatalogue(): Schematic[] {
  return [...this.schematics].sort((left, right) => left.orderPosition - right.orderPosition);
 }
 monuments!: Monuments;
 bell!: Bell;
 well!: Well;
 fountain!: Fountain;
 resourceCavrens!: ResourceCavrens;
 harp!: Harp;
 lamp!: Lamp;
 dawgDen!: DawgDen;
 grotto!: Grotto;
 temple!: Temple;
 jar!: Jar;
 cove!: Cove;
 gambit!: Gambit;
 cavernEarnedOpals: number = 0;
 cavernOpalSources: (Omit<OpalSource, "opals"> & { opals: number })[] = [];
 declare opalLedger: OpalLedger;
 private reservedVillagerInvestments: number[] = [0, 0, 0];
 savedStudyTarget: number | null = null;
 savedStudyLevelsForMeasurements: number[] = [];
 eligibleStudyNeighbors: number[] = [];
 declare studyRate: number;
 studyRateBreakdown: StatBreakdown = createStatBreakdown({
  id: "hole.study.rate",
  name: "Study Speed",
  format: "ratePerHour",
  suffix: " / hr",
  pools: [],
 });
 dailyLanternUses: number = 0;
 lanterns: LanternSummary = {
  itemId: "Quest90", name: "Blinding Lantern", locations: [],
  totalStock: 0, usesToday: 0,
  dailyLimit: 12, hoursPerUse: 2, advances: [], excludes: []
 };
 earlyExplorerExpUpgrade: number = 0;
 villagerBundleBonus: number = 0;
 wishesAvailable: number = 0;
 anotherTry: { access: boolean; wishCost: number; availableWishes: number; affordable: boolean; resets: AnotherTryReset[] } =
  { access: false, wishCost: 0, availableWishes: 0, affordable: false, resets: [] };
 allocationEffects: {
  leastUnlockedInvestment: number; equalSpreadPercent: number;
  opalEnthusiasm: { villagerId: number; investedTens: number; percent: number }[]
 } =
  { leastUnlockedInvestment: 0, equalSpreadPercent: 0, opalEnthusiasm: [] };
 researchExpUpgradeLevel: number = 0;

 getResearchExpUpgradeBonus(): number {
  return this.researchExpUpgradeLevel * holeResearchExpUpgradeBasePercent;
 }

 getResourceRequirementReduction(): number {
  const studyIds = [1, 7, 11, 16];
  const studies = studyIds.map(index => this.studies[index]);
  const caverns = Object.values(this.resourceCavrens.cavrens);
  const jarBonus = this.jar.jarBonuses[5].getBonus();

  return jarBonus + studies.reduce((sum, study, index) =>
   sum + study.getBonus() * caverns[index].layerState, 0);
 }

 // Engineer - DONE?
 // Bravery
 // Bell
 // Wishes - DONE?
 // Harp?
 // Measurement?

 // Get the bonus for a specific schematic by index
 getSchematicBonus(schematicIndex: number, baseMultiplier: number = 1): number {
  return this.schematics[schematicIndex].getBonus(baseMultiplier);
 }

 getFountainBonus(waterIndex: number, upgradeIndex: number): number {
  return this.fountain.getBonus(waterIndex, upgradeIndex);
 }

 /**
  * Get study bonus
  * @param studyIndex - Index of the study to get bonus for
  */
 getStudyBolaiaBonuses(studyIndex: number): number {
  return this.studies[studyIndex].getBonus();
 }

 getMonumentBonus(monumentName: string, bonusIndex: number): number {
  return this.monuments.monuments[monumentName].bonuses[bonusIndex].getBonus();
 }


 getMonumentBonusByText(text: string): number {
  const allBonuses = Object.values(this.monuments.monuments).flatMap(monument => monument.bonuses);
  return allBonuses.reduce((sum, bonus) => {
   if (bonus.data.description.includes(text)) {
    return sum + bonus.getBonus();
   }
   return sum;
  }, 0);
 }

 prepareSharedStudyEffects(): void {
  const explorer = this.villagers[VillagerIndex.Polonai];
  const cavernCount = Math.min(this.studies.length, explorer.level);
  this.studies.forEach(study => study.prepareAccess(cavernCount));
  this.schematics.forEach(schematic => {
   schematic.prepareStudyBonus(this.getStudyBolaiaBonuses(0));
  });
 }

 prepareSharedUpgradeEffects(): void {
  const lengthmeister = this.majiks.villageUpgradesByIndex[12];
  this.measurements.forEach(measurement => measurement.prepareCampEffects(this.villagers[VillagerIndex.Minau], lengthmeister));
  const additionalStrings = this.majiks.HoleUpgrades[1];
  const stringSlots = Math.min(15, Math.round(1 + additionalStrings.getBonus() +
   [32, 33, 34, 35, 36].reduce((sum, id) => sum + this.getSchematicBonus(id, 1), 0)));
  this.harp.slotCount = stringSlots;
  this.schematics.forEach(schematic => schematic.prepareHarpStrings(stringSlots));
 }

 prepareInspection(): void {
  const explorer = this.villagers[VillagerIndex.Polonai];
  const cavernCount = Math.min(this.studies.length, explorer.level);
  // The exported order stores catalogue IDs by availability slot, not inverse ranks.
  const schematicOrder = this.schematics.map(schematic => schematic.data.order);
  this.villagers.forEach(villager => villager.prepareNextUnlock(schematicOrder, this.measurements.length, this.studies.length));
  const wish = this.lamp.wishes[1];
  const wishCost = Math.floor(wish.wishCount * wish.data.x2 + wish.data.x1);
  const access = cavernCount > 6;
  this.anotherTry = {
   access, wishCost, availableWishes: this.wishesAvailable,
   affordable: access && this.wishesAvailable >= wishCost,
   resets: [
    {
     category: "Opals", clears: ["All villager Opal investments"],
     retains: ["Earned Opals", "Villager levels", "Stored villager EXP"]
    },
    {
     category: "Majik", clears: ["All three Majik investment categories"],
     retains: ["Cosmo's saved level", "Purchased Majik points"]
    },
    {
     category: "Jar enchantments", clears: ["Collectible enchantment levels above one"],
     retains: ["Discovered collectibles at level one", "Undiscovered collectibles at level zero"]
    },
    {
     category: "Summoning doublers", clears: ["All doubler assignments"],
     retains: ["Earned Summoning doublers", "Summoning victories"]
    },
   ]
  };
 }

 prepareUpgradeInspection(players: Player[], divinity: Divinity): void {
  const kaipuLevel = this.villagers[VillagerIndex.Kaipu].level;
  this.schematics.forEach(schematic =>
   schematic.prepareInspection(kaipuLevel, this.schematics.length));
  const createdSchematics = this.schematics.filter(schematic => schematic.built).length;
  this.majiks.prepare(this.villagers[VillagerIndex.Cosmo], createdSchematics);
  this.majiks.villageUpgradesByIndex[14].equalSpreadPercent = this.allocationEffects.equalSpreadPercent;
  this.majiks.pocketDivinity.prepareCharacters(players, divinity);
  this.measurements.forEach(measurement => measurement.prepareInspection());
 }

 prepareOpalLedger(externalSourceOpals: OpalExternalSourceValues, externalSources: OpalSource[]): void {
  const sources = [...this.cavernOpalSources, ...externalSources];
  const invested = this.villagers.reduce((sum, villager) => sum + villager.opals, 0)
   + this.reservedVillagerInvestments.reduce((sum, opals) => sum + opals, 0);
  const { "gem-shop": gemShop, grimoire, companion, compass, emperor, schematic, arcane, sushi } = externalSourceOpals;
  const combinedFloor = emperor === null || schematic === null ? null : Math.floor(emperor + schematic);
  const emperorSchematicFloorAdjustment = combinedFloor === null || emperor === null || schematic === null
   ? null : combinedFloor - emperor - schematic;
  // Refresh floors the two contributions together, then rounds the nested account subtotal.
  const externalUnrounded = gemShop === null || grimoire === null || companion === null || compass === null
   || combinedFloor === null || arcane === null || sushi === null ? null
   : gemShop + grimoire + (companion + (compass + (combinedFloor + (arcane + sushi))));
  let externalEarned: number | null = null;
  let externalRoundingAdjustment: number | null = null;
  if (externalUnrounded !== null) {
   externalEarned = Math.round(externalUnrounded);
   externalRoundingAdjustment = externalEarned - externalUnrounded;
  }
  const earned = externalEarned === null ? null : this.cavernEarnedOpals + externalEarned;
  this.opalLedger = {
   sources, cavernEarned: this.cavernEarnedOpals, externalEarned, emperorSchematicFloorAdjustment,
   externalRoundingAdjustment,
   earned, invested, uninvested: earned === null ? null : earned - invested
  };
 }

 prepareLanternSummary(storage: Storage, players: Player[]): void {
  const locations: LanternLocation[] = [{
   kind: "storage", playerId: null, playerName: null,
   quantity: storage.chest.reduce((sum, item) => sum + (item.internalName === "Quest90" ? item.count : 0), 0),
  }, ...players.map((player): LanternLocation => ({
   kind: "character", playerId: player.playerID, playerName: player.playerName,
   quantity: storage.playerStorage[player.playerID].reduce((sum, item) => sum + (item.internalName === "Quest90" ? item.count : 0), 0),
  }))];
  this.lanterns = {
   itemId: "Quest90", name: "Blinding Lantern", locations,
   totalStock: locations.reduce((sum, location) => sum + location.quantity, 0),
   usesToday: this.dailyLanternUses,
   dailyLimit: 12, hoursPerUse: 2,
   advances: lanternAdvances,
   excludes: lanternExclusions,
  };
 }

 prepareStudyProgress(superbitOwned: boolean, stampBonus: number): void {
  const bolaia = this.villagers[VillagerIndex.Bolaia];
  const fountain = this.fountain.getBonus(1, 14);
  const perLevel = 5 + this.getSchematicBonus(85, 2) + this.getSchematicBonus(87, 3)
   + this.getSchematicBonus(88, 5) + this.getSchematicBonus(99, 5);
  const collectible = this.jar.jarBonuses[16].getBonus();
  const majik = this.majiks.VillageUpgrades[4].getBonus();
  const MULTI = { id: "multipliers", label: "Multipliers" } as const;
  this.studyRateBreakdown = createStatBreakdown({
   id: "hole.study.rate",
   name: "Study Speed",
   format: "ratePerHour",
   suffix: " / hr",
   pools: [
    {
     id: "study.base",
     label: "Base",
     kind: "base",
     contributors: [baseContributor("study.base100", "Base Study Rate", 100, { maxed: true })],
    },
    {
     id: "study.fountain",
     label: "Fountain Multiplier",
     displayGroup: MULTI,
     kind: "multiply",
     contributors: [
      multiplierContributor("study.fountain", "Hole Fountain — Study Speed", 1 + fountain / 100, { sourceDomain: "hole" }),
     ],
    },
    {
     id: "study.bolaia",
     label: "Bolaia Level Multiplier",
     displayGroup: MULTI,
     kind: "multiply",
     contributors: [
      compositeContributor(
       "study.bolaiaScale",
       "Bolaia Level & Schematics",
       "multiply",
       [
        percentContributor("study.bolaiaBase", "Bolaia Base per Level", 5, { sourceDomain: "hole", note: `Bolaia Level ${bolaia.level}` }),
        percentContributor("study.schematic85", `Hole Schematic — ${this.schematics[85].data.name}`, this.getSchematicBonus(85, 2), { sourceDomain: "hole" }),
        percentContributor("study.schematic87", `Hole Schematic — ${this.schematics[87].data.name}`, this.getSchematicBonus(87, 3), { sourceDomain: "hole" }),
        percentContributor("study.schematic88", `Hole Schematic — ${this.schematics[88].data.name}`, this.getSchematicBonus(88, 5), { sourceDomain: "hole" }),
        percentContributor("study.schematic99", `Hole Schematic — ${this.schematics[99].data.name}`, this.getSchematicBonus(99, 5), { sourceDomain: "hole" }),
       ],
       items => 1 + sumContributors(items) * bolaia.level / 100,
       { sourceDomain: "hole", note: `+${perLevel}% per Bolaia level (Level ${bolaia.level})` },
      ),
     ],
    },
    {
     id: "study.additive",
     label: "Additive Bonuses",
     displayGroup: MULTI,
     kind: "addPercent",
     percentMode: "factor",
     contributors: [
      percentContributor("study.jar16", `Hole Jar Collectible — ${this.jar.jarBonuses[16].data.name}`, collectible, { sourceDomain: "hole" }),
      percentContributor("study.stamp", "Stamp — Study Speed", stampBonus, { sourceDomain: "stamps" }),
      percentContributor("study.majik", "Hole Majik — Study All Nighter", majik, { sourceDomain: "hole" }),
     ],
    },
   ],
  });
  this.studyRate = this.studyRateBreakdown.value;
  const target = this.savedStudyTarget === null ? null : this.studies[this.savedStudyTarget];
  const potentialNeighbors = target !== null && target !== undefined && target.access && bolaia.rescued
   ? [target.index - 1, target.index + 1]
    .filter(index => index >= 0 && index < this.studies.length && this.studies[index].access)
   : [];
  this.eligibleStudyNeighbors = superbitOwned ? potentialNeighbors : [];
  this.studies.forEach(study => {
   if (!study.access || !bolaia.rescued || target === null || target === undefined || !target.access) {
    study.prepareRate("inactive", 0, null);
   } else if (study.index === target.index) {
    study.prepareRate("target", this.studyRate, this.studyRateBreakdown);
   } else if (potentialNeighbors.includes(study.index) && superbitOwned) {
    study.prepareRate("neighbor", this.studyRate, this.studyRateBreakdown);
   } else {
    study.prepareRate("inactive", 0, null);
   }
  });
 }

 prepareVillagerGrowth(players: Player[], statues: PlayerStatues[], inputs: VillagerAccountGrowthInputs): void {
  const villageMajiks = this.majiks.VillageUpgrades;
  const unlockedVillagers = this.villagers.filter(villager => villager.rescued);
  const leastInvestment = unlockedVillagers.length > 0
   ? Math.min(...unlockedVillagers.map(villager => villager.opals)) : this.villagers[0].opals;
  const equalSpread = villageMajiks[5].getBonus() * Math.floor(leastInvestment / 5);
  const enthusiasmPerTen = villageMajiks[0].getBonus();
  this.allocationEffects = {
   leastUnlockedInvestment: leastInvestment, equalSpreadPercent: equalSpread,
   opalEnthusiasm: this.villagers.map(villager => ({
    villagerId: villager.index,
    investedTens: Math.floor(villager.opals / 10),
    percent: enthusiasmPerTen * Math.floor(villager.opals / 10)
   }))
  };
  const jarPercent = [4, 10, 12, 22, 29, 35].reduce(
   (sum, index) => sum + this.jar.jarBonuses[index].getBonus(), 0);
  const fountainBonus = this.fountain.getBonus(0, 14);
  const builtSchematics = this.schematics.filter(schematic => schematic.unlocked).length;
  const sharedInputs: VillagerSharedGrowthInputs = {
   ...inputs, earlyExplorerExpUpgrade: this.earlyExplorerExpUpgrade,
   cosmoFountainPercent: fountainBonus, bundleBonus: this.villagerBundleBonus,
   opalExp: 100 + this.getSchematicBonus(0, 25), jarPercent,
   equalSpreadPercent: equalSpread, enthusiasmPerTen,
   contentedCreator: villageMajiks[1].getBonus() * builtSchematics,
   enhancedMajik: villageMajiks[2].getBonus(),
   bravery: this.getMonumentBonus("Bravery", 3), justice: this.getMonumentBonus("Justice", 3),
   wisdom: this.getMonumentBonus("Wisdom", 3),
   slabItemsMeasurement: this.measurements[7].effectiveBenefit,
   gloomieSchematic: this.getSchematicBonus(48),
   gloomieCardPercent: Math.min(4 * inputs.gloomieCardLevel, 50),
   bell: this.bell.bonuses[1].getBonus(), tomeMeasurement: this.measurements[0].effectiveBenefit,
  };
  const characterInputs = players.map(player => {
   const playerStatues = statues[statues.findIndex(record => record.playerID === player.playerID)];
   const statue = playerStatues.statues[playerStatues.statues.findIndex(record => record.index === 28)];
   return { playerId: player.playerID, playerName: player.playerName, statueBonus: statue.getBonus(player) };
  });
  this.villagers.forEach(villager => villager.prepareCharacterRates(characterInputs, sharedInputs));
 }

 getRawKeys(): RawData[] {
  return [
   { key: "Holes", perPlayer: false, default: [] },
   { key: "Jars", perPlayer: false, default: null },
   { key: "BundlesReceived", perPlayer: false, default: null },
   { key: "Gaming", perPlayer: false, default: null },
   { key: "GemItemsPurchased", perPlayer: false, default: null },
  ]
 }

 init(_allItems: Item[], _charCount: number) {
  this.playerLocationData = [];
  this.villagers = Villagers.getVillagers();
  this.majiks = new Majiks();
  this.schematics = Schematic.fromBase(initHoleBuildingRepo(),
   (schematicIndex, baseMultiplier) => this.getSchematicBonus(schematicIndex, baseMultiplier));
  this.studies = Study.fromBase(initStudyRepo());
  this.measurements = Measurement.fromBase(initMeasurementRepo());
  this.currencies = HoleCurrency.fromBase(initHoleCurrencyRepo());
  this.monuments = new Monuments();
  this.bell = new Bell();
  this.well = new Well();
  this.fountain = new Fountain();
  this.resourceCavrens = new ResourceCavrens();
  this.harp = new Harp();
  this.lamp = new Lamp();
  this.dawgDen = new DawgDen();
  this.grotto = new Grotto();
  this.temple = new Temple();
  this.jar = new Jar();
  this.cove = new Cove();
  this.gambit = new Gambit();
  // The generated order maps a catalogue position to a stable building ID.
  const buildingOrder = this.schematics.map(schematic => schematic.data.order);
  this.schematics.forEach(schematic => {
   schematic.orderPosition = buildingOrder.indexOf(schematic.index);
   schematic.currency = this.currencies[schematic.data.costCurrencyId];
  });
  this.measurements.forEach(measurement => {
   const currencyIndex = Number(measurement.data.itemRequirement.id);
   measurement.currency = this.currencies[currencyIndex];
  });
  this.currencies.forEach(currency => {
   const requirement = this.measurements.find(measurement => Number(measurement.data.itemRequirement.id) === currency.index)
    ?.data.itemRequirement;
   if (requirement && requirement.name !== "Unknown30") {
    currency.imageData = Item.getImageData(requirement.name);
   }
  });
  // Reset saved state before rebuilding every derived view in dependency order.
  this.lamp.resetConsequences = createLampResetConsequences([[], [], [], []]);
  this.reservedVillagerInvestments = [0, 0, 0];
  this.savedStudyTarget = null;
  this.savedStudyLevelsForMeasurements = Array(this.studies.length).fill(0);
  this.eligibleStudyNeighbors = [];
  this.dailyLanternUses = 0;
  this.earlyExplorerExpUpgrade = 0;
  this.villagerBundleBonus = 0;
  this.wishesAvailable = 0;
  this.researchExpUpgradeLevel = 0;
  this.savedGemShopBucketPurchase = 0;
  this.wellExpansionLevel = 0;
  this.cavernEarnedOpals = 0;
  this.cavernOpalSources = [];
  this.opalLedger = {
   sources: [], cavernEarned: 0, externalEarned: null,
   emperorSchematicFloorAdjustment: null, externalRoundingAdjustment: null,
   earned: null, invested: 0, uninvested: null
  };
  this.prepareSharedStudyEffects();
  this.prepareSharedUpgradeEffects();
  this.majiks.prepare(this.villagers[VillagerIndex.Cosmo],
   this.schematics.filter(schematic => schematic.built).length);
  this.majiks.pocketDivinity.characters = [];
  this.schematics.forEach(schematic =>
   schematic.prepareInspection(this.villagers[VillagerIndex.Kaipu].level, this.schematics.length));
  this.measurements.forEach(measurement => {
   measurement.prepare({
    minau: this.villagers[VillagerIndex.Minau],
    lengthmeister: this.majiks.villageUpgradesByIndex[12],
    fountainDiscountPercent: 0, crops: 0, accountLevel: 0, tomeScore: 0, skillLevel: 0,
    deathnotePoints: 0, highestDamage: 0, slabItems: 0, studyLevels: 0,
   });
   measurement.currency = this.currencies[Number(measurement.data.itemRequirement.id)];
   measurement.prepareInspection();
  });
  this.studies.forEach(study => study.prepareRate("inactive", 0, null));
  this.prepareInspection();
  this.prepareStudyProgress(false, 0);
  this.prepareVillagerGrowth([], [], {
   compassPercent: 0, legendPercent: 0, pristinePercent: 0, companionBonus: 0, eventShopOwned: false,
   lorePercent: 0, exoticPercent: 0, arcadePercent: 0, grimoirePercent: 0, arcanePercent: 0,
   gloomieCardLevel: 0, summoningPercent: 0, vaultPercent: 0,
  });
  this.bell.prepare(this, [], 0, 0);
  this.harp.prepare(this);
  this.lamp.prepare(this, 0);
  this.cavernOpalSources = this.studies.map(study => ({
   id: `cavern:${study.index}`, owner: `cavern:${study.index}`, name: study.data.name,
   acquisition: cavernOpalAcquisitions[study.index], opals: 0, unit: "Opals",
  }));
  const externalOpalValues: OpalExternalSourceValues = {
   "gem-shop": 0, grimoire: 0, companion: 0, compass: 0,
   emperor: 0, schematic: 0, arcane: 0, sushi: 0,
  };
  this.prepareOpalLedger(externalOpalValues, createExternalOpalSources(externalOpalValues));
  this.lanterns = {
   itemId: "Quest90", name: "Blinding Lantern", locations: [], totalStock: 0, usesToday: 0,
   dailyLimit: 12, hoursPerUse: 2,
   advances: lanternAdvances,
   excludes: lanternExclusions,
  };
  this.resourceCavrens.prepare(this.getResourceRequirementReduction());
  this.well.prepare(this, 0, 0, 0);
  this.gambit.updateUnlockedBonuses();
  return this;
 }

 parse(data: Map<string, any>): void {
  const hole = data.get(this.getDataKey()) as Hole;
  const savedHoleData = (data.get("Holes") ?? []) as number[][];
  const holeData = Array.from({ length: 35 }, (_, index) =>
   (savedHoleData[index] ?? []).map(value => Number(value ?? 0)));
  const rawAccountOptions = data.get("OptLacc") as number[] | undefined;
  const optionListAccount = rawAccountOptions ?? [];
  const bundles = (data.get("BundlesReceived") ?? null) as Record<string, number> | null;
  hole.researchExpUpgradeLevel = Number(optionListAccount[641] ?? 0);
  hole.earlyExplorerExpUpgrade = Number(optionListAccount[355] ?? 0);
  hole.villagerBundleBonus = Number(bundles?.bun_u ?? 0);
  hole.playerLocationData = [...holeData[0]];
  hole.villagers.forEach(villager => villager.parse(holeData));
  hole.cavernsOwned = Math.min(hole.studies.length, hole.villagers[VillagerIndex.Polonai]?.level ?? 0);
  hole.studies.forEach(study => study.parse(holeData, optionListAccount));
  hole.savedStudyLevelsForMeasurements = Array.from({ length: hole.studies.length },
   (_, index) => Number(holeData[26][index] ?? 0));
  const target = savedHoleData[11]?.[61];
  hole.savedStudyTarget = target == null || Number(target) < 0 ? null : Number(target);
  hole.allocationEffects = { leastUnlockedInvestment: 0, equalSpreadPercent: 0, opalEnthusiasm: [] };
  hole.anotherTry = { access: false, wishCost: 0, availableWishes: hole.wishesAvailable, affordable: false, resets: [] };
  hole.dailyLanternUses = Number(holeData[11][84] ?? 0);
  hole.wishesAvailable = Number(holeData[11][25] ?? 0);
  hole.reservedVillagerInvestments = holeData[3].slice(5, 8);
  hole.cavernEarnedOpals = holeData[7].reduce((sum, opals) => sum + opals, 0);
  hole.cavernOpalSources = hole.studies.map(study => ({
   id: `cavern:${study.index}`, owner: `cavern:${study.index}`, name: study.data.name,
   acquisition: cavernOpalAcquisitions[study.index], opals: Number(holeData[7][study.index] ?? 0), unit: "Opals",
  }));
  hole.lanterns = {
   itemId: "Quest90", name: "Blinding Lantern", locations: [],
   totalStock: 0, usesToday: hole.dailyLanternUses,
   dailyLimit: 12, hoursPerUse: 2, advances: [], excludes: []
  };
  const gemPurchases = (data.get("GemItemsPurchased") as number[] | null) ?? [];
  hole.savedGemShopBucketPurchase = Number(gemPurchases[2] ?? 0);
  hole.wellExpansionLevel = Number(holeData[11][1] ?? 0);
  hole.majiks.parse(holeData, Number(gemPurchases[4] ?? 0),
   [savedHoleData[11]?.[29], savedHoleData[11]?.[30]]);
  hole.currencies.forEach(currency => currency.parse(holeData[9]));
  hole.lamp.parse(holeData);
  hole.wishesAvailable = hole.lamp.wishStock;
  hole.schematics.forEach(schematic => schematic.parse(holeData, savedHoleData[20] ?? []));
  hole.measurements.forEach(measurement => measurement.parse(holeData));
  const rawFountainData: { [index: number]: unknown; 29?: number[][]; 31?: number[][]; 32?: number[][] } =
   data.get("Holes") ?? [];
  hole.fountain.parse(savedHoleData, optionListAccount, rawFountainData[31], rawFountainData[32], rawFountainData[29]);

  hole.cove.parse(optionListAccount);
  hole.monuments.parse(holeData, optionListAccount);
  Object.values(hole.monuments.monuments).forEach(monument => {
   monument.cavernUnlocked = monument.cavernIndex < hole.cavernsOwned;
  });

  hole.bell.parse(holeData, savedHoleData[11]?.[19] ?? null);
  hole.bell.unlocked = hole.cavernsOwned >= 5;

  hole.resourceCavrens.parse(holeData, optionListAccount, hole.playerLocationData);

  hole.well.parse(hole, holeData);
  hole.harp.parse(holeData, savedHoleData[11]?.[21] ?? null, savedHoleData[20] ?? []);
  hole.harp.unlocked = hole.cavernsOwned >= 6;

  hole.dawgDen.parse(holeData);
  hole.grotto.parse(holeData);
  hole.temple.parse(holeData);


  hole.gambit.parse(holeData[11]);

  hole.jar.parse(holeData, (data.get("Jars") as number[][] | undefined) ?? null);
  hole.jar.unlocked = hole.cavernsOwned >= 11;
 }
 updateCore(inputs: {
  slab: Readonly<Slab>;
  taskboard: Readonly<TaskBoard>;
  tomeScore: Readonly<TomeScoreOutput>;
  farming: Readonly<Farming>;
  deathnote: Readonly<Deathnote>;
  tesseract: Readonly<Tesseract>;
  legendTalents: Readonly<LegendTalents>;
  zenithMarket: Readonly<ZenithMarket>;
  gaming: Readonly<Gaming>;
  arcade: Readonly<ArcadeBonusesOutput>;
  players: readonly Player[];
  divinity: Readonly<Divinity>;
  meritocraty: Readonly<Meritocraty>;
 }): void {
  const {
   slab,
   taskboard,
   tomeScore,
   farming,
   deathnote,
   tesseract,
   legendTalents,
   zenithMarket,
   gaming,
   arcade,
   players,
   divinity,
   meritocraty,
  } = inputs;

  // Tome quantities are numeric prepared inputs, not display-formatted strings.
  const studyLevels = this.savedStudyLevelsForMeasurements.reduce((sum, level) => sum + level, 0);
  const lengthmeister = this.majiks.villageUpgradesByIndex[12];
  const fountainDiscountPercent = this.fountain.getBonus(2, 14);
  this.measurements.forEach(measurement => measurement.prepare({
   minau: this.villagers[VillagerIndex.Minau], lengthmeister, fountainDiscountPercent,
   crops: farming.registeredCropCount, accountLevel: tomeScore.totalAccountLevel,
   tomeScore: tomeScore.highestScore, skillLevel: tomeScore.totalSkillLevel,
   deathnotePoints: deathnote.getTotalWorldRank(),
   highestDamage: Number(taskboard.tasks[36].count),
   slabItems: slab.rawObtainedCount,
   studyLevels,
  }));

  // Update jar bonuses from legendary talents.
  const legendTalentBonus = 1 + legendTalents.getBonusFromIndex(29) / 100;
  this.jar.jarBonuses.forEach(bonus => {
   bonus.legendTalentBonus = legendTalentBonus;
  });
  const jarCavernLog = lavaLog(this.jar.holdings[10]);
  const jarExplorer = this.villagers[VillagerIndex.Polonai];
  const jarMeasurementBonus = this.measurements[12].effectiveBenefit;
  const jarCollectibleBonus = [1, 15, 24].reduce(
   (sum, index) => sum + this.jar.jarBonuses[index].getBonus(), jarMeasurementBonus);
  const jarProducerCount = 1 + Number(this.getSchematicBonus(63) > 0) + Number(this.getSchematicBonus(66) > 0);
  this.jar.prepare({
   collectibleBonus: jarCollectibleBonus,
   cavernCount: Math.min(this.studies.length, jarExplorer.level),
   producerCount: jarProducerCount,
   productionUpgrade67: this.getSchematicBonus(67, 30),
   productionUpgrade74: this.getSchematicBonus(74, 5),
   productionUpgrade72: this.getSchematicBonus(72, 10),
   cavernLog: jarCavernLog,
  });

  // Update the lamp bonuses from zenith market.
  this.lamp.zenithMarketBonus = zenithMarket.getBonusForId(2);

  // Update the gambit multiplier.
  const measurementGambitBonus = this.measurements[13].effectiveBenefit;
  const wisdomMonumentBonus = this.getMonumentBonus("Wisdom", 7);
  const gambitBreakdown = createStatBreakdown({
   id: "hole.gambit.pointsMultiplier",
   name: "Gambit Points Multiplier",
   format: "multiplier",
   suffix: "x",
   pools: [
    {
     id: "gambit.base",
     label: "Base",
     kind: "base",
     contributors: [baseContributor("gambit.base1", "Base", 1, { maxed: true })],
    },
    {
     id: "gambit.additive",
     label: "Additive Bonuses",
     kind: "addPercent",
     percentMode: "direct",
     contributors: [
      percentContributor("gambit.measurement13", "Hole Measurement — Gambit Points", measurementGambitBonus, { sourceDomain: "hole" }),
      percentContributor("gambit.study13", "Hole Study — Gambit Study", this.getStudyBolaiaBonuses(13), { sourceDomain: "hole" }),
      compositeContributor(
       "gambit.tesseractWisdom",
       "Tesseract & Wisdom Monument",
       "addPercent",
       [
        percentContributor("gambit.tesseract47", "Tesseract — Gambit Points", tesseract.getUpgradeBonus(47), { sourceDomain: "tesseract" }),
        percentContributor("gambit.wisdom7", "Hole — Wisdom Monument", wisdomMonumentBonus, { sourceDomain: "hole" }),
       ],
       sumContributors,
       { transparent: true },
      ),
      percentContributor("gambit.schematic78", `Hole Schematic — ${this.schematics[78].data.name}`, this.schematics[78].getBonus(10), { sourceDomain: "hole" }),
      compositeContributor(
       "gambit.jars",
       "Jar Collectibles",
       "addPercent",
       [
        percentContributor("gambit.jar23", `Hole Jar Collectible — ${this.jar.jarBonuses[23].data.name}`, this.jar.jarBonuses[23].getBonus(), { sourceDomain: "hole" }),
        percentContributor("gambit.jar30", `Hole Jar Collectible — ${this.jar.jarBonuses[30].data.name}`, this.jar.jarBonuses[30].getBonus(), { sourceDomain: "hole" }),
       ],
       sumContributors,
       { transparent: true },
      ),
     ],
    },
   ],
  });
  this.gambit.prepare(gambitBreakdown);
  this.bell.prepare(this, players as Player[], gaming.bits, divinity.atomsBalance);
  const explorer = this.villagers[VillagerIndex.Polonai];
  const cavernCount = Math.min(this.studies.length, explorer.level);
  this.lamp.prepare(this, cavernCount);
  this.harp.prepare(this);
  this.fountain.prepare({
   arcadeBonus68: arcade.getBonus(68),
   bUpgrade94Level1: this.getSchematicBonus(94, 1),
   bUpgrade95Level10: this.getSchematicBonus(95, 10),
   bUpgrade97Level3: this.getSchematicBonus(97, 3),
   coveUpgrade14: this.cove.upgrades[14].getBonus(),
   cosmoBonusQuantity4: this.majiks.HoleUpgrades[4].getBonus(),
   lampBonus99: this.lamp.getBonus(true),
   measurementBonus16: this.measurements[16].effectiveBenefit,
   bellBonus6: this.bell.bonuses[6].getBonus(),
   studyBonus15: this.getStudyBolaiaBonuses(15),
   ownedCaverns: cavernCount,
   currencyValueExponent: this.fountain.currencyValueExponent,
   duckCount: this.fountain.duckCount,
  });
  this.resourceCavrens.prepare(this.getResourceRequirementReduction());
  this.grotto.prepare({
   lootieBonusPercent: this.getSchematicBonus(46),
   expieBonusPercent: this.getSchematicBonus(47),
   opieBonusPercent: this.getSchematicBonus(48),
  });
  this.dawgDen.prepare(this);
  this.temple.prepare(this);
  this.monuments.prepare(this, legendTalents.getBonusFromIndex(27), meritocraty.getCurrentBonus(7), gaming.isSuperbitPurchased(31));
 }
}

export const holeUpgradeEffectsStep = defineStep({
 id: "hole.upgradeEffects",
 owner: "hole",
 requires: [],
 run: hole => {
  hole.prepareSharedStudyEffects();
  hole.prepareSharedUpgradeEffects();
  hole.monuments.prepareBonuses(hole);
  return hole;
 },
});

export const holeCoreStep = defineStep({
 id: "hole.core",
 owner: "hole",
 requires: [
  "hole.upgradeEffects",
  "slab.parsed",
  "taskboard.parsed",
  "tome.score",
  "farming.parsed",
  "deathnote.worldRanks",
  "tesseract.parsed",
  "legendTalents.core",
  "zenithMarket.parsed",
  "gaming.parsed",
  "arcade.bonuses",
  "players.parsed",
  "divinity.parsed",
  "meritocraty.core",
 ],
 run: (hole, deps) => {
  hole.updateCore({
   slab: deps.get("slab.parsed"),
   taskboard: deps.get("taskboard.parsed"),
   tomeScore: deps.get("tome.score"),
   farming: deps.get("farming.parsed"),
   deathnote: deps.get("deathnote.worldRanks"),
   tesseract: deps.get("tesseract.parsed"),
   legendTalents: deps.get("legendTalents.core"),
   zenithMarket: deps.get("zenithMarket.parsed"),
   gaming: deps.get("gaming.parsed"),
   arcade: deps.get("arcade.bonuses"),
   players: deps.get("players.parsed"),
   divinity: deps.get("divinity.parsed"),
   meritocraty: deps.get("meritocraty.core"),
  });
  return hole;
 },
});

export const holeWellStep = defineStep({
 id: "hole.well",
 owner: "hole",
 requires: ["hole.core", "stamps.settled", "gaming.parsed"],
 run: (hole, deps) => {
  const stamps = deps.get("stamps.settled");
  const gaming = deps.get("gaming.parsed");
  const stampBonus = getStampBonusForKey(stamps as Stamp[][], "CavernRes");
  hole.well.prepare(hole, hole.savedGemShopBucketPurchase, stampBonus, gaming.getCglunkoBonus());
  return hole;
 },
});

export const holeCharacterCapabilitiesStep = defineStep({
 id: "hole.characterCapabilities",
 owner: "hole",
 requires: ["hole.core", "players.final", "skilling.skillEfficiencies"],
 run: (hole, deps) => {
  const players = deps.get("players.final");
  const skilling = deps.get("skilling.skillEfficiencies");
  const resourceCavrens = hole.resourceCavrens;

  Object.values(resourceCavrens.cavrens).forEach(cavern => {
   cavern.prepareCharacterCapabilities(players as Player[], skilling as Skilling);
  });
  hole.cove.accountEffects = hole.cove.prepareAccountEffects({
   campUpgrade100Bonus: hole.getSchematicBonus(100, 25),
   campUpgrade101Bonus: hole.getSchematicBonus(101, 10),
   campUpgrade103Bonus: hole.getSchematicBonus(103, 10),
   campUpgrade105Bonus: hole.getSchematicBonus(105, 10),
   gameLog: lavaLog,
  });
  return hole;
 },
});

export const holePresentationStep = defineStep({
 id: "hole.presentation",
 owner: "hole",
 requires: [
  "hole.core",
  "hole.well",
  "hole.characterCapabilities",
  "stamps.settled",
  "players.final",
  "statues.core",
  "storage.core",
  "compass.parsed",
  "grimoire.parsed",
  "tesseract.parsed",
  "emperor.core",
  "sushi.core",
  "gems.parsed",
  "companions.parsed",
  "legendTalents.core",
  "sneaking.parsed",
  "arcade.bonuses",
  "farming.parsed",
  "summoning.core",
  "upgradeVault.parsed",
  "eventShop.parsed",
  "tome.bonuses",
  "cards.core",
  "gaming.parsed",
  "divinity.blessings",
 ],
 run: (hole, deps) => {
  const stamps = deps.get("stamps.settled");
  const players = deps.get("players.final");
  const statues = deps.get("statues.core");
  const storage = deps.get("storage.core");
  const compass = deps.get("compass.parsed");
  const grimoire = deps.get("grimoire.parsed");
  const tesseract = deps.get("tesseract.parsed");
  const emperor = deps.get("emperor.core");
  const sushi = deps.get("sushi.core");
  const gems = deps.get("gems.parsed");
  const companions = deps.get("companions.parsed");
  const legendTalents = deps.get("legendTalents.core");
  const sneaking = deps.get("sneaking.parsed");
  const arcade = deps.get("arcade.bonuses");
  const farming = deps.get("farming.parsed");
  const summoning = deps.get("summoning.core");
  const vault = deps.get("upgradeVault.parsed");
  const eventShop = deps.get("eventShop.parsed");
  const tome = deps.get("tome.bonuses");
  const cards = deps.get("cards.core");
  const gaming = deps.get("gaming.parsed");
  const divinity = deps.get("divinity.blessings");

  hole.jar.prepareRupieValue({
   schematicBonus62: hole.getSchematicBonus(62, 1),
   schematicBonus65: hole.getSchematicBonus(65, 2),
   schematicBonus68: hole.getSchematicBonus(68, 4),
   earlyExplorerExpUpgrade: hole.earlyExplorerExpUpgrade,
   lampBonus99: hole.lamp.getBonus(true),
   wisdomMonumentBonus: hole.getMonumentBonus("Wisdom", 1),
   measurementBonus10: hole.measurements[10].effectiveBenefit,
   measurementBonus14: hole.measurements[14].effectiveBenefit,
   evertreeMultiplier: hole.schematics[80].getIntrinsicBonus()!,
   stampBonus: getStampBonusForKey(stamps as Stamp[][], "CavernRes"),
   coveUpgrade14Bonus: hole.cove.upgrades[14].getBonus(),
  });
  const companionBonus = getCompanionActiveBonus(companions, 13);
  const pristineCharm = sneaking.pristineCharms[sneaking.pristineCharms.findIndex(charm => charm.data.itemId === 21)];
  const externalSourceOpals = {
   "gem-shop": gems.purchases.find(purchase => purchase.no === 5)?.pucrhased ?? null,
   grimoire: grimoire.getUpgradeBonus(11),
   companion: 25 * companionBonus,
   compass: compass.getUpgradeBonus(52),
   emperor: emperor.getEffectiveBonus(3),
   schematic: hole.getSchematicBonus(102, 1),
   arcane: tesseract.getUpgradeBonus(25),
   sushi: sushi.getBonusFromIndex(56),
  };
  hole.prepareOpalLedger(externalSourceOpals, createExternalOpalSources(externalSourceOpals));
  hole.prepareLanternSummary(storage as Storage, players as Player[]);
  hole.prepareStudyProgress(gaming.isSuperbitPurchased(43), getStampBonusForKey(stamps as Stamp[][], "VillageStudy"));
  hole.prepareVillagerGrowth(players as Player[], statues as PlayerStatues[], {
   compassPercent: compass.getUpgradeBonus(59),
   legendPercent: legendTalents.getBonusFromIndex(12),
   pristinePercent: pristineCharm.unlocked ? (pristineCharm.getBonus() - 1) * 100 : 0,
   companionBonus, eventShopOwned: eventShop.isBonusOwned(6), lorePercent: tome.getEpilogueBonus(1),
   exoticPercent: farming.getExoticMarketBonusValue(51), arcadePercent: arcade.getBonus(38),
   grimoirePercent: grimoire.getUpgradeBonus(29), arcanePercent: tesseract.getUpgradeBonus(32),
   gloomieCardLevel: cards[cards.findIndex(card => card.id === "caveB")].getLevels(),
   summoningPercent: summoning.getSummoningWinnerBonusFromIndex(21), vaultPercent: vault.getBonusForId(73),
  });
  hole.prepareUpgradeInspection(players as Player[], divinity as Divinity);
  hole.prepareInspection();
  return hole;
 },
});
