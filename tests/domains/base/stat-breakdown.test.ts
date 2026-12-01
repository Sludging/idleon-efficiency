import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    evaluateStatBreakdown,
    flatContributor,
    flattenTransparentContributors,
    getContributorSystemLabel,
    groupBreakdownForDisplay,
    multiplierContributor,
    multiplyContributors,
    partitionContributorsForDisplay,
    percentContributor,
    stripRedundantSystemPrefix,
    sumContributors,
    type ContributionPool,
} from '../../../data/domain/base/statBreakdown';

describe('StatBreakdown primitive', () => {
    it('evaluates base, additive flat, additive percent modes, and multiplicative pools', () => {
        const pools: ContributionPool[] = [
            {
                id: 'base',
                label: 'Base',
                kind: 'base',
                contributors: [baseContributor('base', 'Base', 10)],
            },
            {
                id: 'flat',
                label: 'Flat',
                kind: 'addFlat',
                contributors: [
                    flatContributor('f1', 'Flat 1', 5),
                    flatContributor('f2', 'Unowned Flat', 0, { potentialValue: 20, active: false }),
                ],
            },
            {
                id: 'pctFactor',
                label: 'Additive %',
                kind: 'addPercent',
                percentMode: 'factor',
                contributors: [
                    percentContributor('p1', 'Percent 1', 50),
                    percentContributor('p2', 'Percent 2', 50),
                ],
            },
            {
                id: 'mult',
                label: 'Multipliers',
                kind: 'multiply',
                contributors: [
                    multiplierContributor('m1', 'Mult 1', 1.5),
                    multiplierContributor('m2', 'Inactive Mult', 1, { potentialValue: 2, active: false, maxed: false }),
                ],
            },
        ];

        const breakdown = createStatBreakdown({
            id: 'test.stat',
            name: 'Test Stat',
            format: 'number',
            pools,
        });

        // (10 + 5) * (1 + (50 + 50)/100) * 1.5 * 1 = 45
        expect(breakdown.value).toBe(45);
        expect(evaluateStatBreakdown(breakdown.pools)).toBe(45);
    });

    it('supports direct and raw percent modes, cappedAddFlat, clamp, floor, and inverseFloor', () => {
        const directPools: ContributionPool[] = [
            { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('luck', 'Luck', 0.5)] },
            { id: 'pct', label: 'Pct', kind: 'addPercent', percentMode: 'direct', contributors: [percentContributor('p', 'P', 250)] },
            { id: 'one', label: 'One', kind: 'addFlat', contributors: [flatContributor('one', 'One', 1)] },
            { id: 'chip', label: 'Chip', kind: 'cappedAddFlat', ceiling: 5, contributors: [flatContributor('c', 'Chip', 2)] },
        ];
        // 0.5 + 2.5 + 1 = 4.0; cappedAddFlat raises 4.0 + 2 -> clamped at 5.0
        expect(evaluateStatBreakdown(directPools)).toBe(5);

        // When already above ceiling, cappedAddFlat does not reduce accumulator
        const aboveCeiling: ContributionPool[] = [
            { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('b', 'Base', 8)] },
            { id: 'chip', label: 'Chip', kind: 'cappedAddFlat', ceiling: 5, contributors: [flatContributor('c', 'Chip', 2)] },
        ];
        expect(evaluateStatBreakdown(aboveCeiling)).toBe(8);

        // Raw percent + clamp
        const clamped: ContributionPool[] = [
            { id: 'raw', label: 'Chance', kind: 'addPercent', percentMode: 'raw', contributors: [percentContributor('a', 'A', 60), percentContributor('b', 'B', 30)] },
            { id: 'cap', label: 'Cap', kind: 'clamp', min: 0, max: 75, contributors: [] },
        ];
        expect(evaluateStatBreakdown(clamped)).toBe(75);

        // Floor and inverseFloor
        expect(evaluateStatBreakdown([
            { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('b', 'Base', 12.9)] },
            { id: 'floor', label: 'Floor', kind: 'floor', contributors: [] },
        ])).toBe(12);

        expect(evaluateStatBreakdown([
            { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('b', 'Base', 0.005)] },
            { id: 'inv', label: 'Inverse', kind: 'inverseFloor', contributors: [] },
        ])).toBe(200);
    });

    it('preserves left vs right reduction order for floating-point sums', () => {
        const items = [
            percentContributor('a', 'A', 1e16),
            percentContributor('b', 'B', 1),
            percentContributor('c', 'C', 1),
        ];

        // Left: ((1e16 + 1) + 1) === 1e16
        expect(sumContributors(items, 'left')).toBe(1e16);
        // Right: 1e16 + (1 + 1) === 1e16 + 2
        expect(sumContributors(items, 'right')).toBe(1e16 + 2);
    });

    it('never double-counts composite components and flattens only transparent nodes', () => {
        const cappedGroup = compositeContributor(
            'cards.caveCD',
            'Cave Cards (C & D)',
            'addPercent',
            [
                percentContributor('cards.caveC', 'Cave C', 60),
                percentContributor('cards.caveD', 'Cave D', 70),
            ],
            items => Math.min(items[0].currentValue + items[1].currentValue, 100),
            { cap: 100, maxed: true },
        );

        const transparentWrapper = compositeContributor(
            'wrapper',
            'Wrapper',
            'addPercent',
            [
                percentContributor('solo', 'Solo', 25),
                cappedGroup,
            ],
            items => sumContributors(items, 'left'),
            { transparent: true },
        );

        // Top-level evaluation reads wrapper.currentValue (125), never re-summing children
        expect(sumContributors([transparentWrapper])).toBe(125);
        expect(multiplyContributors([
            compositeContributor(
                'pair',
                'Pair',
                'multiply',
                [multiplierContributor('m1', 'M1', 1.2), multiplierContributor('m2', 'M2', 1.5)],
                items => items[0].currentValue * items[1].currentValue,
            ),
        ])).toBeCloseTo(1.8, 12);

        // Flattening unwraps transparent nodes while preserving opaque composites
        const displayList = flattenTransparentContributors([transparentWrapper]);
        expect(displayList.map(c => c.id)).toEqual(['solo', 'cards.caveCD']);
        expect(displayList[1].maxed).toBe(true);
        expect(displayList[1].components?.map(c => c.id)).toEqual(['cards.caveC', 'cards.caveD']);
    });

    it('merges pools sharing a displayGroup while preserving formula evaluation order', () => {
        const MULT_GROUP = { id: 'multipliers', label: 'Multipliers' } as const;
        const breakdown = createStatBreakdown({
            id: 'test.grouped',
            name: 'Grouped Stat',
            format: 'multiplier',
            pools: [
                { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('b', 'Base', 2)] },
                {
                    id: 'earlyMult',
                    label: 'Early Mult',
                    displayGroup: MULT_GROUP,
                    kind: 'multiply',
                    contributors: [multiplierContributor('m1', 'Early', 1.5)],
                },
                {
                    id: 'add',
                    label: 'Additive bonuses',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [percentContributor('p1', 'Pct', 100)],
                },
                {
                    id: 'lateMult',
                    label: 'Late Mult',
                    displayGroup: MULT_GROUP,
                    kind: 'multiply',
                    contributors: [
                        multiplierContributor('m2', 'Late', 2),
                        multiplierContributor('m3', 'Unowned', 1, { potentialValue: 1.3, active: false }),
                    ],
                },
            ],
        });

        expect(breakdown.value).toBe(12); // 2 * 1.5 * (1 + 100/100) * 2
        const groups = groupBreakdownForDisplay(breakdown);
        expect(groups.map(g => g.label)).toEqual(['Base', 'Multipliers', 'Additive bonuses']);
        const multGroup = groups.find(g => g.id === 'multipliers')!;
        expect(multGroup.contributors.map(c => c.id)).toEqual(['m1', 'm2', 'm3']);
        expect(multGroup.activeCount).toBe(2);
        expect(multGroup.combinedValue).toBeCloseTo(3, 12);
    });

    it('sorts active contributors by contribution descending and groups inactive contributors by system', () => {
        const contributors = [
            percentContributor('active.small', 'Arcade — Drop Rate', 2, { sourceDomain: 'arcade' }),
            percentContributor('active.big', 'Shrine — Clover Shrine', 36, { sourceDomain: 'shrines' }),
            percentContributor('inactive.card.equipped', 'Cards — Equipped Drop Rate', 0, { sourceDomain: 'cards' }),
            percentContributor('inactive.comp.slug', 'Companion — Lucky Slug', 0, { sourceDomain: 'companions', potentialValue: 15 }),
            percentContributor('inactive.card.luck', 'Card — Luckulyte', 0, { sourceDomain: 'cards', cap: 25 }),
            percentContributor('inactive.card.cave', 'Cards — Ancient Golem & Crystal Glunko', 0, { sourceDomain: 'cards', cap: 100 }),
            percentContributor('inactive.comp.clammie', 'Companion — Clammie', 0, { sourceDomain: 'companions', potentialValue: 100 }),
            percentContributor('inactive.card.set', 'Card Set — Bosses n Nightmares', 0, { sourceDomain: 'cards' }),
            percentContributor('inactive.sigil', 'Alchemy Sigil — Trove', 0, { sourceDomain: 'sigils', potentialValue: 10 }),
            percentContributor('inactive.equipSet', 'Equipment Set — Efaunt', 0, { sourceDomain: 'equipmentSets', potentialValue: 25 }),
            percentContributor('inactive.equip', 'Equipment — Drop Chance', 0, { sourceDomain: 'equipment' }),
        ];

        const partitioned = partitionContributorsForDisplay(contributors, false);

        expect(partitioned.active.map(c => c.id)).toEqual(['active.big', 'active.small']);
        expect(partitioned.inactiveBySystem.map(g => g.systemLabel)).toEqual([
            'Alchemy',
            'Cards',
            'Companions',
            'Equipment',
        ]);
        expect(partitioned.inactiveBySystem[1].contributors.map(c => c.id)).toEqual([
            'inactive.card.cave',
            'inactive.card.luck',
            'inactive.card.set',
            'inactive.card.equipped',
        ]);
        expect(partitioned.inactiveBySystem[2].contributors.map(c => c.id)).toEqual([
            'inactive.comp.clammie',
            'inactive.comp.slug',
        ]);
        expect(partitioned.inactiveBySystem[3].contributors.map(c => c.id)).toEqual([
            'inactive.equipSet',
            'inactive.equip',
        ]);
    });

    it('preserves natural order when preserveOrder is true and strips only redundant system prefixes', () => {
        const items = [
            flatContributor('k1', 'Kitchen #1', 0, { sourceDomain: 'cooking', active: false }),
            flatContributor('k2', 'Kitchen #2', 10, { sourceDomain: 'cooking', active: true }),
            flatContributor('k3', 'Kitchen #3', 0, { sourceDomain: 'cooking', active: false }),
        ];

        const partitioned = partitionContributorsForDisplay(items, true);
        expect(partitioned.active.map(c => c.id)).toEqual(['k2']);
        expect(partitioned.inactive.map(c => c.id)).toEqual(['k1', 'k3']);
        expect(partitioned.inactiveBySystem).toHaveLength(2);

        expect(getContributorSystemLabel(percentContributor('x', 'Custom System — Foo', 0))).toBe('Custom System');
        expect(stripRedundantSystemPrefix('Card — Luckulyte', 'Cards')).toBe('Luckulyte');
        expect(stripRedundantSystemPrefix('Cards — Equipped Drop Rate', 'Cards')).toBe('Equipped Drop Rate');
        expect(stripRedundantSystemPrefix('Card Set — Bosses n Nightmares', 'Cards')).toBe('Card Set — Bosses n Nightmares');
        expect(stripRedundantSystemPrefix('Equipment Set — Efaunt', 'Equipment')).toBe('Equipment Set — Efaunt');
        expect(stripRedundantSystemPrefix('Equipment — Drop Chance', 'Equipment')).toBe('Drop Chance');
        expect(stripRedundantSystemPrefix('Star Talent — Boss Battle Spillover', 'Talents')).toBe('Star Talent — Boss Battle Spillover');
        expect(stripRedundantSystemPrefix('Talent — Robbinghood', 'Talents')).toBe('Robbinghood');
        expect(stripRedundantSystemPrefix('Farming Exotic Market — POMMELION SEED', 'Farming')).toBe('Exotic Market — POMMELION SEED');
        expect(stripRedundantSystemPrefix('Sneaking Pristine Charm — Glimmer', 'Sneaking')).toBe('Pristine Charm — Glimmer');
    });
});
