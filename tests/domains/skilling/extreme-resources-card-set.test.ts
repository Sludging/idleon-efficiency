import { normalizeCompanionStates } from '../../../data/domain/companions/companionState';
import { buildSnapshot, defaultCompiledPipeline } from '../../../data/domain/idleonData';
import type { Divinity } from '../../../data/domain/world-5/divinity';
import type { Sneaking } from '../../../data/domain/world-6/sneaking';
import { loadTestSave } from '../../utils/cloudsave-loader';

const buildSnapshotWithCardSet = (overrideCSetEq0: string) => {
  const save = loadTestSave('latest');
  save.addField('CSetEq_0', overrideCSetEq0);
  return buildSnapshot(save, {
    charNames: save.get('playerNames'),
    companions: normalizeCompanionStates(save.get('companions')),
    serverVars: save.get('servervars'),
    isStatic: true,
    nowMs: 1_770_000_000_000,
    companionOverrides: [],
    failOnStepError: true,
    pipeline: defaultCompiledPipeline,
    guardMode: true,
  });
};

describe('Extreme Resources Card Set (ID 13) — Divinity and Sneaking EXP', () => {
  it('applies the equipped Extreme Resources multiplier per character in Divinity and Sneaking EXP', () => {
    // Set explicit 0% vs +50% (1.5x) on character 0 so the ratio stays independent of saved card sets.
    const baseline = buildSnapshotWithCardSet('{}');
    const boosted = buildSnapshotWithCardSet('{"{%_Skill_Exp_(Multi)":50}');

    const baseDivinity = baseline.getDomain<Divinity>('divinity');
    const boostedDivinity = boosted.getDomain<Divinity>('divinity');
    const baseP0Div = baseDivinity.playerInfo[0];
    const boostedP0Div = boostedDivinity.playerInfo[0];
    const baseP1Div = baseDivinity.playerInfo[1];
    const boostedP1Div = boostedDivinity.playerInfo[1];

    expect(boostedP0Div.expPerHour / baseP0Div.expPerHour).toBeCloseTo(1.5, 10);
    expect(boostedP0Div.expPerHourBreakdown.value).toBeCloseTo(boostedP0Div.expPerHourSummaryBreakdown.value, 6);
    expect(boostedP1Div.expPerHour).toBeCloseTo(baseP1Div.expPerHour, 10);

    const baseSneaking = baseline.getDomain<Sneaking>('sneaking');
    const boostedSneaking = boosted.getDomain<Sneaking>('sneaking');

    expect(boostedSneaking.players[0].xpPerAction / baseSneaking.players[0].xpPerAction).toBeCloseTo(1.5, 10);
    expect(boostedSneaking.players[1].xpPerAction).toBeCloseTo(baseSneaking.players[1].xpPerAction, 10);
  });
});
