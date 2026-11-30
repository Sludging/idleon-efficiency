import {
    baseContributor,
    compositeContributor,
    createStatBreakdown,
    evaluateStatBreakdown,
    flatContributor,
    flattenTransparentContributors,
    multiplierContributor,
    multiplyContributors,
    percentContributor,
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
});
