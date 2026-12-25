import type { Compass } from '../../data/domain/compass';
import type { Grimoire } from '../../data/domain/grimoire';
import type { ImageData } from '../../data/domain/imageData';
import type { Tesseract } from '../../data/domain/tesseract';
import { CheapestPathCalculator } from '../../lib/efficiencyEngine/calculators';
import {
    compareResourceKeys,
    EfficiencyEngine,
    type EfficiencyCalculator,
    type EfficiencyDomain,
    type EfficiencyUpgrade,
    type ResourceKey,
} from '../../lib/efficiencyEngine/efficiencyEngine';
import { loadGameDataFromSave } from '../utils/cloudsave-loader';

const dummyIcon: ImageData = { location: 'Blank', width: 16, height: 16 };

class MockUpgrade<R extends ResourceKey> implements EfficiencyUpgrade<R> {
    constructor(
        public readonly id: number,
        public readonly name: string,
        public level: number,
        public readonly maxLevel: number,
        public readonly unlocked: boolean,
        public readonly resourceType: R,
        public readonly baseCost: number,
        public readonly costGrowth: number,
        public readonly valuePerLevel: number,
        public discountFactor: number = 1,
    ) {}

    getId(): number { return this.id; }
    getLevel(): number { return this.level; }
    setLevel(level: number): void { this.level = level; }
    isUnlocked(): boolean { return this.unlocked; }
    getName(): string { return this.name; }
    getMaxLevel(): number { return this.maxLevel; }
    getCost(_allUpgrades: EfficiencyUpgrade<R>[]): number {
        return this.baseCost * Math.pow(this.costGrowth, this.level) * this.discountFactor;
    }
    getCostType(): R { return this.resourceType; }
    getImageData(): ImageData { return dummyIcon; }
    copyUpgrade(): EfficiencyUpgrade<R> {
        return new MockUpgrade<R>(
            this.id,
            this.name,
            this.level,
            this.maxLevel,
            this.unlocked,
            this.resourceType,
            this.baseCost,
            this.costGrowth,
            this.valuePerLevel,
            this.discountFactor,
        );
    }
}

class MockDomain<R extends ResourceKey> implements EfficiencyDomain<R> {
    constructor(
        public upgrades: MockUpgrade<R>[],
        private resources: Record<R, number>,
        private resourceTypes: Record<string, R>,
        private readonly discountUpgradeId?: number,
    ) {}

    getResourceCount(resourceType: R): number {
        return this.resources[resourceType] ?? 0;
    }
    getResourceImageData(_resourceType: R): ImageData { return dummyIcon; }
    canAffordUpgrade(upgrade: EfficiencyUpgrade<R>, cost?: number): boolean {
        return this.getResourceCount(upgrade.getCostType()) >= (cost ?? upgrade.getCost(this.upgrades));
    }
    copyUpgrade(upgrade: EfficiencyUpgrade<R>): EfficiencyUpgrade<R> {
        return upgrade.copyUpgrade();
    }
    recalculateUpgrades(upgrades: EfficiencyUpgrade<R>[]): void {
        if (this.discountUpgradeId === undefined) return;
        const mockUpgrades = upgrades as MockUpgrade<R>[];
        const discounter = mockUpgrades.find(u => u.id === this.discountUpgradeId);
        const factor = discounter ? Math.max(0.2, 1 - 0.1 * discounter.level) : 1;
        for (const u of mockUpgrades) {
            if (u.id !== this.discountUpgradeId) {
                u.discountFactor = factor;
            }
        }
    }
    getResources(): Record<R, number> { return this.resources; }
    getResourceTypes(): Record<string, R> { return this.resourceTypes; }
    getResourceGeneralName(): string { return 'Resource'; }
    getAdditionalCostArgs(): any[] { return []; }
}

class LinearValueCalculator<R extends ResourceKey> implements EfficiencyCalculator<MockDomain<R>, R> {
    name = 'Linear Value';

    constructor(private readonly resourceBonusPerUnit: Partial<Record<R, number>> = {}) {}

    private computeTotal(upgrades: MockUpgrade<R>[], resources: Record<R, number>): number {
        let total = 0;
        for (const u of upgrades) {
            total += u.level * u.valuePerLevel;
        }
        for (const [key, bonus] of Object.entries(this.resourceBonusPerUnit)) {
            if (bonus) {
                total += (resources[key as R] ?? 0) * (bonus as number);
            }
        }
        return total;
    }

    calculateCurrentValue(domain: MockDomain<R>): number {
        return this.computeTotal(domain.upgrades, domain.getResources());
    }

    getRelevantUpgradeIds(domain: MockDomain<R>): number[] {
        return domain.upgrades.map(u => u.id);
    }

    calculateValueWithUpgrade(
        _domain: MockDomain<R>,
        simulatedUpgrades: EfficiencyUpgrade<R>[],
        upgradeId: number,
        simulatedResources: Record<R, number>,
    ): number {
        const copies = simulatedUpgrades.map(u => u.copyUpgrade()) as MockUpgrade<R>[];
        const target = copies.find(u => u.id === upgradeId);
        if (target) {
            target.level += 1;
        }
        return this.computeTotal(copies, simulatedResources);
    }
}

describe('EfficiencyEngine', () => {
    it('satisfies monotonicity, immutability, and determinism on numeric resource keys', () => {
        const upgrades = [
            new MockUpgrade<number>(0, 'Cheap A', 0, 5, true, 0, 10, 1.5, 5),
            new MockUpgrade<number>(1, 'Medium B', 0, 5, true, 1, 20, 1.2, 12),
            new MockUpgrade<number>(2, 'Locked C', 0, 5, false, 0, 1, 1.1, 100),
        ];
        const initialResources = { 0: 1000, 1: 1000 };
        const domain = new MockDomain<number>(upgrades, initialResources, { A: 0, B: 1 });
        const engine = new EfficiencyEngine<MockDomain<number>, number>();
        const calc = new LinearValueCalculator<number>();

        const path3 = engine.calculateEfficiency(domain, calc, 3);
        const path6 = engine.calculateEfficiency(domain, calc, 6);
        const path6Repeat = engine.calculateEfficiency(domain, calc, 6);

        // Monotonicity with maxUpgrades
        expect(path6.pathUpgrades.length).toBeGreaterThanOrEqual(path3.pathUpgrades.length);
        expect(path6.totalValue).toBeGreaterThanOrEqual(path3.totalValue);
        expect(path6.resourceCosts[0] ?? 0).toBeGreaterThanOrEqual(path3.resourceCosts[0] ?? 0);

        // Locked upgrade is never selected
        expect(path6.pathUpgrades.some(step => step.upgrade.getId() === 2)).toBe(false);

        // Determinism
        expect(path6Repeat.totalValue).toBe(path6.totalValue);
        expect(path6Repeat.resourceCosts).toEqual(path6.resourceCosts);
        expect(path6Repeat.pathUpgrades.map(p => [p.upgrade.getId(), p.upgrade.getLevel(), p.resourceCost]))
            .toEqual(path6.pathUpgrades.map(p => [p.upgrade.getId(), p.upgrade.getLevel(), p.resourceCost]));

        // Immutability: real domain upgrades and resources must remain untouched
        expect(domain.upgrades.map(u => u.level)).toEqual([0, 0, 0]);
        expect(domain.getResources()).toEqual({ 0: 1000, 1: 1000 });

        // Higher resource weight increases preference for that resource's upgrades
        const favorA = engine.calculateEfficiency(domain, calc, 5, { 0: 10, 1: 1 });
        const favorB = engine.calculateEfficiency(domain, calc, 5, { 0: 1, 1: 10 });
        const aCountWhenFavored = favorA.pathUpgrades.filter(u => u.upgrade.getCostType() === 0).length;
        const aCountWhenDisfavored = favorB.pathUpgrades.filter(u => u.upgrade.getCostType() === 0).length;
        expect(aCountWhenFavored).toBeGreaterThan(aCountWhenDisfavored);
    });

    it('supports string ResourceKey domains end-to-end (including CheapestPathCalculator)', () => {
        type W7Resource = 'coral' | 'amber';
        const upgrades = [
            new MockUpgrade<W7Resource>(10, 'Coral Boost', 0, 3, true, 'coral', 50, 2, 10),
            new MockUpgrade<W7Resource>(11, 'Amber Boost', 0, 3, true, 'amber', 25, 1.5, 8),
        ];
        const domain = new MockDomain<W7Resource>(
            upgrades,
            { coral: 500, amber: 500 },
            { Coral: 'coral', Amber: 'amber' },
        );
        const engine = new EfficiencyEngine<MockDomain<W7Resource>, W7Resource>();

        const valuePath = engine.calculateEfficiency(domain, new LinearValueCalculator<W7Resource>(), 4, {
            coral: 1,
            amber: 2,
        });
        expect(valuePath.pathUpgrades.length).toBe(4);
        expect(valuePath.resourceCosts.amber).toBeGreaterThan(0);

        const cheapest = engine.calculateEfficiency(domain, new CheapestPathCalculator<MockDomain<W7Resource>, W7Resource>(), 3);
        expect(cheapest.totalValue).toBe(3);
        expect(cheapest.pathUpgrades[0].upgrade.getCostType()).toBe('amber');
        expect(compareResourceKeys('amber', 'coral')).toBeLessThan(0);
    });

    it('handles opportunity cost, weight 0, zero-cost upgrades, non-positive gain, maxUpgrades <= 0, and recalculations', () => {
        const upgrades = [
            new MockUpgrade<number>(0, 'Free Upgrade', 0, 1, true, 0, 0, 1, 5),
            new MockUpgrade<number>(1, 'Zero Gain', 0, 3, true, 0, 5, 1, 0),
            new MockUpgrade<number>(2, 'Negative Gain', 0, 3, true, 0, 5, 1, -10),
            new MockUpgrade<number>(3, 'Weight Zero Resource', 0, 3, true, 1, 1, 1, 50),
            new MockUpgrade<number>(4, 'Discount Provider', 0, 2, true, 0, 10, 1, 2),
            new MockUpgrade<number>(5, 'Discounted Target', 0, 2, true, 0, 100, 1, 10),
        ];
        const domain = new MockDomain<number>(upgrades, { 0: 500, 1: 500 }, { R0: 0, R1: 1 }, 4);
        const engine = new EfficiencyEngine<MockDomain<number>, number>();
        const calc = new LinearValueCalculator<number>();

        // maxUpgrades <= 0 returns empty immediately
        expect(engine.calculateEfficiency(domain, calc, 0).pathUpgrades).toEqual([]);

        // Free upgrade picked first (infinite efficiency), zero/negative gain & weight 0 skipped
        const path = engine.calculateEfficiency(domain, calc, 10, { 0: 1, 1: 0 });
        expect(path.pathUpgrades[0].upgrade.getId()).toBe(0);
        expect(path.pathUpgrades[0].efficiency).toBe(Number.POSITIVE_INFINITY);
        expect(path.pathUpgrades.some(step => [1, 2, 3].includes(step.upgrade.getId()))).toBe(false);

        // Buying Discount Provider (id 4) reduces Discounted Target (id 5) cost via recalculateUpgrades
        const discountedStep = path.pathUpgrades.find(step => step.upgrade.getId() === 5);
        expect(discountedStep?.resourceCost).toBeLessThan(100);

        // Opportunity cost test: spending resources reduces a resource-dependent metric,
        // causing an upgrade whose net valueIncrease <= 0 to be skipped
        const oppDomain = new MockDomain<number>(
            [new MockUpgrade<number>(0, 'Expensive Low Gain', 0, 2, true, 0, 100, 1, 5)],
            { 0: 500 },
            { R0: 0 },
        );
        const oppCalc = new LinearValueCalculator<number>({ 0: 0.1 }); // Losing 100 resource costs 10 value > +5 gain
        const oppPath = engine.calculateEfficiency(oppDomain, oppCalc, 5);
        expect(oppPath.pathUpgrades).toEqual([]);
        expect(oppDomain.getResources()[0]).toBe(500);
    });

    it('produces deterministic, non-mutating paths on real save Compass, Grimoire, and Tesseract', () => {
        const gameData = loadGameDataFromSave('latest');
        const compass = gameData.get('compass') as Compass;
        const grimoire = gameData.get('grimoire') as Grimoire;
        const tesseract = gameData.get('tesseract') as Tesseract;

        for (const [label, resultsA, resultsB] of [
            ['compass', compass.computeEfficiencyResults(), compass.computeEfficiencyResults()],
            ['grimoire', grimoire.computeEfficiencyResults(), grimoire.computeEfficiencyResults()],
            ['tesseract', tesseract.computeEfficiencyResults(), tesseract.computeEfficiencyResults()],
        ] as const) {
            expect(resultsA.size).toBeGreaterThan(0);
            expect(Array.from(resultsA.keys())).toEqual(Array.from(resultsB.keys()));
            for (const [goal, pathA] of resultsA.entries()) {
                const pathB = resultsB.get(goal)!;
                expect(pathA.totalValue).toBe(pathB.totalValue);
                expect(pathA.resourceCosts).toEqual(pathB.resourceCosts);
                expect(pathA.pathUpgrades.length).toBe(pathB.pathUpgrades.length);
                for (const step of pathA.pathUpgrades) {
                    expect(step.valueIncrease).toBeGreaterThan(0);
                }
            }
            expect(label.length).toBeGreaterThan(0);
        }
    });

    it('restricts purchases to remaining simulated wallet when onlyAffordable is enabled and records initialValue', () => {
        const upgrades = [
            // Higher efficiency (500 / 100 = 5.0) but costs 100 (unaffordable with wallet = 35).
            new MockUpgrade<string>(0, 'Expensive Best', 0, 5, true, 'gold', 100, 1, 500),
            // Lower efficiency (10 / 10 = 1.0), costs 10, 20, 40... => wallet 35 affords 2 levels (10 + 20 = 30, 5 left).
            new MockUpgrade<string>(1, 'Affordable Gold', 0, 5, true, 'gold', 10, 2, 10),
            // Separate currency wallet (silver = 15) affords 1 level (cost 12, 3 left).
            new MockUpgrade<string>(2, 'Affordable Silver', 0, 5, true, 'silver', 12, 2, 20),
        ];
        const domain = new MockDomain<string>(
            upgrades,
            { gold: 35, silver: 15 },
            { Gold: 'gold', Silver: 'silver' },
        );
        const engine = new EfficiencyEngine<MockDomain<string>, string>();
        const calc = new LinearValueCalculator<string>();

        const fullPath = engine.calculateEfficiency(domain, calc, 5);
        expect(fullPath.initialValue).toBe(0);
        expect(fullPath.pathUpgrades[0].upgrade.getId()).toBe(0);

        const affordablePath = engine.calculateEfficiency(domain, calc, 50, undefined, { onlyAffordable: true });
        expect(affordablePath.initialValue).toBe(0);
        expect(affordablePath.pathUpgrades.map(step => [step.upgrade.getId(), step.resourceCost])).toEqual([
            [2, 12],
            [1, 10],
            [1, 20],
        ]);
        expect(affordablePath.resourceCosts).toEqual({ silver: 12, gold: 30 });
        expect(affordablePath.totalValue).toBe(40);
        // Live domain resources must remain untouched.
        expect(domain.getResources()).toEqual({ gold: 35, silver: 15 });
    });

    it('rejects mixed numeric and string resource keys within a single domain', () => {
        const upgrades = [
            new MockUpgrade<ResourceKey>(0, 'Numeric', 0, 2, true, 1, 10, 1, 5),
            new MockUpgrade<ResourceKey>(1, 'String', 0, 2, true, '1', 10, 1, 5),
        ];
        const domain = new MockDomain<ResourceKey>(
            upgrades,
            { 1: 100 } as Record<ResourceKey, number>,
            { Num: 1, Str: '1' },
        );
        const engine = new EfficiencyEngine<MockDomain<ResourceKey>, ResourceKey>();

        expect(() => engine.calculateEfficiency(domain, new LinearValueCalculator<ResourceKey>(), 2))
            .toThrow('EfficiencyDomain cannot mix numeric and string resource keys');
    });
});
