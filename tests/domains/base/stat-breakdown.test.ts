import {
    baseContributor,
    compositeContributor,
    countContributorTree,
    createStatBreakdown,
    evaluateStatBreakdown,
    filterContributorTree,
    flatContributor,
    flattenBreakdownContributors,
    flattenTransparentContributors,
    formatContributorDisplayLabel,
    getContributorSystemLabel,
    groupBreakdownForDisplay,
    multiplierContributor,
    multiplyContributors,
    partitionContributorsForDisplay,
    percentContributor,
    resolveBreakdownOwningDomain,
    SOURCE_SYSTEM_LABELS,
    stripRedundantSystemPrefix,
    summarizeBreakdownSources,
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
        expect(groups.map(g => g.label)).toEqual(['Base', 'Multipliers', 'Additive Bonuses']);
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

    it('evaluates softcap stages, power transforms, and subPools while tracking per-stage softcap metadata', () => {
        const BASE_GROUP = { id: 'base' } as const;
        const MULT_GROUP = { id: 'multipliers' } as const;

        const breakdown = createStatBreakdown({
            id: 'test.softcap',
            name: 'Softcapped Stat',
            format: 'number',
            pools: [
                {
                    id: 'baseStage',
                    label: 'Base stage',
                    kind: 'base',
                    contributors: [],
                    subPools: [
                        {
                            id: 'baseRaw',
                            label: 'Base',
                            displayGroup: BASE_GROUP,
                            kind: 'base',
                            contributors: [
                                baseContributor('b1', 'Weapon Power', 5_000, { sourceDomain: 'playerStats' }),
                                flatContributor('b2', 'Stamps', 5_000, { sourceDomain: 'stamps', note: '+50 per level' }),
                            ],
                        },
                        {
                            id: 'baseSoftcap',
                            label: 'Base softcap',
                            kind: 'softcap',
                            contributors: [],
                            stages: [{ mode: 'offset', threshold: 4_000, exponent: 0.91 }],
                        },
                    ],
                },
                {
                    id: 'multStage',
                    label: 'Multiplier stage',
                    kind: 'multiply',
                    contributors: [],
                    subPools: [
                        { id: 'mBase', label: 'One', kind: 'base', contributors: [baseContributor('one', 'One', 1)] },
                        {
                            id: 'mFactors',
                            label: 'Multipliers',
                            displayGroup: MULT_GROUP,
                            kind: 'multiply',
                            contributors: [multiplierContributor('m1', 'Big Mult', 400, { sourceDomain: 'alchemy' })],
                        },
                        {
                            id: 'mSoftcap',
                            label: 'Mult softcap',
                            kind: 'softcap',
                            contributors: [],
                            stages: [{ mode: 'ratio', threshold: 100, exponent: 0.5 }],
                        },
                        {
                            id: 'mPower',
                            label: 'Reliquarium',
                            kind: 'power',
                            contributors: [],
                            exponent: 0.8,
                            transformLabel: 'Reliquarium',
                        },
                    ],
                },
            ],
        });

        const expectedBase = 4_000 + Math.pow(10_000 - 4_000, 0.91);
        const expectedMult = Math.pow(100 * Math.pow(400 / 100, 0.5), 0.8);
        expect(breakdown.value).toBe(expectedBase * expectedMult);

        const groups = groupBreakdownForDisplay(breakdown);
        const baseGroup = groups.find(g => g.id === 'base')!;
        expect(baseGroup.softcapApplied).toBe(true);
        expect(baseGroup.preSoftcapValue).toBe(10_000);
        expect(baseGroup.postSoftcapValue).toBe(expectedBase);

        const multGroup = groups.find(g => g.id === 'multipliers')!;
        expect(multGroup.softcapApplied).toBe(true);
        expect(multGroup.preSoftcapValue).toBe(400);
        expect(multGroup.postSoftcapValue).toBe(expectedMult);
        expect(multGroup.transformLabel).toBe('Reliquarium');

        const flat = flattenBreakdownContributors(breakdown);
        expect(flat.map(c => c.id)).toEqual(['b1', 'b2', 'one', 'm1']);
        expect(flat[1].note).toBe('+50 per level');
        expect(SOURCE_SYSTEM_LABELS.deathnote).toBe('Death Note');

        // Linear band softcap (World 7 multikill diminishing returns)
        const linearResult = evaluateStatBreakdown([
            { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('mk', 'MK', 300)] },
            {
                id: 'dim',
                label: 'W7 Diminishing',
                kind: 'softcap',
                contributors: [],
                stages: [
                    { mode: 'linearBand', threshold: 250, baseValue: 98.14, divisor: 50 },
                    { mode: 'linearBand', threshold: 200, baseValue: 95.6, divisor: 20 },
                ],
            },
        ]);
        expect(linearResult).toBe(98.14 + (300 - 250) / 50);

        // Round pool preserves native Math.round behavior before caps
        const rounded = evaluateStatBreakdown([
            { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('b', 'Base', 10.6)] },
            { id: 'round', label: 'Round', kind: 'round', contributors: [] },
        ]);
        expect(rounded).toBe(11);
    });

    it('evaluates multiplicative display groups with their true product and omits subtotals for unlike-unit groups', () => {
        const MULTI = { id: 'multipliers' } as const;
        const MIXED = { id: 'base' } as const;

        const multiplicativeBreakdown = createStatBreakdown({
            id: 'test.mixedMulti',
            name: 'Mixed Multiplicative Group',
            format: 'multiplier',
            pools: [
                { id: 'base', label: 'Base', kind: 'base', contributors: [baseContributor('b', 'Base', 10)] },
                {
                    id: 'm1',
                    label: 'Mult',
                    displayGroup: MULTI,
                    kind: 'multiply',
                    contributors: [multiplierContributor('mult2', 'Double', 2, { sourceDomain: 'alchemy' })],
                },
                {
                    id: 'p1',
                    label: 'Pct Factor',
                    displayGroup: MULTI,
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [percentContributor('pct50', 'Plus 50%', 50, { sourceDomain: 'stamps' })],
                },
            ],
        });

        expect(multiplicativeBreakdown.value).toBe(30); // 10 * 2 * (1 + 50/100)
        const multiGroups = groupBreakdownForDisplay(multiplicativeBreakdown);
        const multiGroup = multiGroups.find(g => g.id === 'multipliers')!;
        expect(multiGroup.operation).toBe('multiply');
        expect(multiGroup.combinedValue).toBeCloseTo(3, 12);

        const unlikeUnitBreakdown = createStatBreakdown({
            id: 'test.unlikeUnits',
            name: 'Unlike Unit Group',
            format: 'number',
            pools: [
                {
                    id: 'flat',
                    label: 'Flat',
                    displayGroup: MIXED,
                    kind: 'base',
                    contributors: [baseContributor('f1', 'Base Flat', 100)],
                },
                {
                    id: 'pct',
                    label: 'Percent',
                    displayGroup: MIXED,
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [percentContributor('p1', 'Pct', 50)],
                },
            ],
        });

        const unlikeGroups = groupBreakdownForDisplay(unlikeUnitBreakdown);
        expect(unlikeGroups[0].combinedValue).toBeUndefined();

        // Base + addFlat + cappedAddFlat share the same additive unit and sum using the actual capped delta.
        const BASE_GROUP = { id: 'base', label: 'Base' } as const;
        const cappedBaseBreakdown = createStatBreakdown({
            id: 'test.cappedBase',
            name: 'Drop Rate Base',
            format: 'multiplier',
            pools: [
                {
                    id: 'luck',
                    label: 'Luck',
                    displayGroup: BASE_GROUP,
                    kind: 'base',
                    contributors: [baseContributor('luck', 'Luck', 3)],
                },
                {
                    id: 'baseOne',
                    label: 'Base',
                    displayGroup: BASE_GROUP,
                    kind: 'addFlat',
                    contributors: [flatContributor('one', 'Base drop rate', 1)],
                },
                {
                    id: 'chip',
                    label: 'Lab Chip',
                    displayGroup: BASE_GROUP,
                    kind: 'cappedAddFlat',
                    ceiling: 5,
                    contributors: [flatContributor('chip', 'Lab Chip', 2)],
                },
            ],
        });
        expect(cappedBaseBreakdown.value).toBe(5);
        const cappedGroups = groupBreakdownForDisplay(cappedBaseBreakdown);
        expect(cappedGroups[0].combinedValue).toBe(5);
    });

    it('sorts base groups by contribution by default and normalizes cross-domain vs same-domain labels', () => {
        const breakdown = createStatBreakdown({
            id: 'anvil.speed',
            name: 'Anvil Production Speed',
            format: 'ratePerHour',
            pools: [
                {
                    id: 'base',
                    label: 'Random Internal Label Should Not Leak',
                    kind: 'base',
                    contributors: [
                        baseContributor('small', 'Base Production Rate', 3600, { sourceDomain: 'anvil' }),
                        flatContributor('huge', 'Blacksmith Box', 29_600_000, { sourceDomain: 'postOffice' }),
                    ],
                },
                {
                    id: 'p1',
                    label: 'Random Group One',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [percentContributor('stamp', 'Anvil Zoomer Stamp', 350, { sourceDomain: 'stamps' })],
                },
                {
                    id: 'p2',
                    label: 'Random Group Two',
                    kind: 'addPercent',
                    percentMode: 'factor',
                    contributors: [percentContributor('bubble', 'Hammer Hammer', 36100, { sourceDomain: 'alchemy' })],
                },
            ],
        });

        const groups = groupBreakdownForDisplay(breakdown);
        // Never leaks arbitrary pool.label; multiple factor percent pools group under canonical Multipliers.
        expect(groups.map(g => g.label)).toEqual(['Base', 'Multipliers']);
        expect(groups[0].preserveOrder).toBe(false);
        const partitioned = partitionContributorsForDisplay(groups[0].contributors, groups[0].preserveOrder);
        expect(partitioned.active.map(c => c.id)).toEqual(['huge', 'small']);

        const owningDomain = resolveBreakdownOwningDomain(breakdown);
        expect(owningDomain).toBe('anvil');
        // Same-domain contributor stays clean without redundant "Anvil" prefix or suffix.
        expect(formatContributorDisplayLabel(groups[0].contributors[0], owningDomain)).toBe('Base Production Rate');
        // Cross-domain contributors normalize recognized aliases to canonical "<Domain> — <Name>"
        // while preserving meaningful sub-system qualifiers.
        expect(formatContributorDisplayLabel(groups[0].contributors[1], owningDomain)).toBe('Post Office — Blacksmith Box');
        expect(formatContributorDisplayLabel(groups[1].contributors[0], owningDomain)).toBe('Stamps — Anvil Zoomer');
        expect(formatContributorDisplayLabel(groups[1].contributors[1], owningDomain)).toBe('Alchemy — Hammer Hammer');
        expect(formatContributorDisplayLabel(
            percentContributor('stamp1', 'Stamp — Sword Stamp', 10, { sourceDomain: 'stamps' }),
            owningDomain,
        )).toBe('Stamps — Sword Stamp');
        expect(formatContributorDisplayLabel(
            multiplierContributor('comp1', 'Companion — King Doot', 2, { sourceDomain: 'companions' }),
            owningDomain,
        )).toBe('Companions — King Doot');
        expect(formatContributorDisplayLabel(
            multiplierContributor('compMulti', 'Companion Multipliers', 2, { sourceDomain: 'companions' }),
            owningDomain,
        )).toBe('Companions — Multipliers');
        expect(formatContributorDisplayLabel(
            percentContributor('cardSet1', 'Card Set — Amarok', 20, { sourceDomain: 'cards' }),
            owningDomain,
        )).toBe('Card Set — Amarok');
        expect(formatContributorDisplayLabel(
            percentContributor('starTalent1', 'Star Talent — Speed Accuracy', 20, { sourceDomain: 'talents' }),
            owningDomain,
        )).toBe('Star Talent — Speed Accuracy');
        // Same-domain owning prefix is stripped without dropping meaningful qualifiers.
        expect(formatContributorDisplayLabel(
            multiplierContributor('eq1', 'Equinox — Dream Fill Boost', 2, { sourceDomain: 'equinox' }),
            'equinox',
        )).toBe('Dream Fill Boost');
        expect(formatContributorDisplayLabel(
            percentContributor('sailArt', 'Sailing Artifact — Moai Head', 50, { sourceDomain: 'sailing' }),
            'sailing',
        )).toBe('Artifact — Moai Head');
        expect(formatContributorDisplayLabel(
            percentContributor('eqGen', 'Equinox — Bonus', 10, { sourceDomain: 'equinox' }),
            'equinox',
        )).toBe('Equinox — Bonus');
        expect(formatContributorDisplayLabel(groups[0].contributors[1], owningDomain, true)).toBe('Blacksmith Box');
    });

    it('applies search and filter together across nested contributors and counts inspectable sources consistently', () => {
        const parent = compositeContributor(
            'parent.cards',
            'Card Bonuses',
            'addPercent',
            [
                percentContributor('child.activeMatch', 'Crystal Mob Card', 25, { sourceDomain: 'cards' }),
                percentContributor('child.activeSibling', 'Bop Box Card', 15, { sourceDomain: 'cards' }),
                percentContributor('child.inactiveMatch', 'Crystal Carrot Card', 0, {
                    sourceDomain: 'cards',
                    active: false,
                    potentialValue: 10,
                }),
                percentContributor('child.zeroOnly', 'Locked Zero Card', 0, {
                    sourceDomain: 'cards',
                    active: false,
                }),
            ],
            items => sumContributors(items),
            { sourceDomain: 'cards' },
        );

        const groups = groupBreakdownForDisplay(createStatBreakdown({
            id: 'test.nested',
            name: 'Nested Stat',
            format: 'percent',
            pools: [{ id: 'p', label: 'Bonuses', kind: 'addPercent', percentMode: 'raw', contributors: [parent] }],
        }));

        const summary = summarizeBreakdownSources(groups);
        // Top-level parent + 2 active children = 3; +1 unlockable child = 4; +1 zero child = 5
        expect(summary.activeCount).toBe(3);
        expect(summary.unlockableIncludedCount).toBe(4);
        expect(summary.totalCount).toBe(5);

        // Searching for 'Crystal' under 'active' prunes non-matching sibling AND inactive match
        const activeCrystal = filterContributorTree([parent], 'active', 'Crystal');
        expect(activeCrystal).toHaveLength(1);
        expect(activeCrystal[0].components?.map(c => c.id)).toEqual(['child.activeMatch']);
        expect(countContributorTree(activeCrystal)).toBe(2);

        // Searching for 'Carrot' under 'active' excludes the parent because the matching child is inactive
        const activeCarrot = filterContributorTree([parent], 'active', 'Carrot');
        expect(activeCarrot).toHaveLength(0);
        expect(countContributorTree(activeCarrot)).toBe(0);

        // Searching for 'Carrot' under 'unlockable' keeps parent with only the unlockable matching child
        const unlockableCarrot = filterContributorTree([parent], 'unlockable', 'Carrot');
        expect(unlockableCarrot).toHaveLength(1);
        expect(unlockableCarrot[0].components?.map(c => c.id)).toEqual(['child.inactiveMatch']);
        expect(countContributorTree(unlockableCarrot)).toBe(2);

        // Matching a parent on its sourceDomain still filters descendants by the query.
        const goldBucket = compositeContributor(
            'well.gold',
            'Gold Buckets (1)',
            'base',
            [
                multiplierContributor('well.bell', 'Hole — The Bell', 10, { sourceDomain: 'hole' }),
                multiplierContributor('well.gaming', 'Gaming — Well Speed', 2, { sourceDomain: 'gaming' }),
            ],
            () => 20,
            { sourceDomain: 'hole' },
        );
        const holeMatches = filterContributorTree([goldBucket], 'active', 'Hole');
        expect(holeMatches).toHaveLength(1);
        expect(holeMatches[0].components?.map(c => c.id)).toEqual(['well.bell']);

        // Searching by formatted display label matches both normalized cross-domain aliases
        // and stripped same-domain labels.
        const statueRow = multiplierContributor('villager.statue', 'Statue — Villager EXP', 2, { sourceDomain: 'statues' });
        expect(filterContributorTree([statueRow], 'active', 'Statues — Villager EXP', 'hole')).toHaveLength(1);
        const eqRow = multiplierContributor('eq.dream', 'Equinox — Dream Fill Boost', 2, { sourceDomain: 'equinox' });
        expect(filterContributorTree([eqRow], 'active', 'Dream Fill Boost', 'equinox')).toHaveLength(1);
    });
});
