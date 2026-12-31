import test from 'node:test';
import assert from 'node:assert/strict';
import {
  connectionError,
  identify,
  inputText,
  outputPatch,
  producers,
  sourceName,
  validOutputs,
  validSteps,
} from '../src/bindings.ts';
import { createStep, type Step } from '../src/actions.ts';
import { complete, move, startPersonal } from '../src/workflow.ts';
import { saveAction } from '../src/state.ts';

const first = { ...createStep('write'), id: 'first' };
const second = { ...createStep('write'), id: 'second' };
const target = { ...createStep('copy'), source: 'first' };
function personal(steps: Step[]) {
  return startPersonal({ id: 'w', name: 'Quartalsbericht', steps }, '', 'später');
}

test('bindings follow the identity of a step across moves, even with repeated labels', () => {
  const steps = move(identify([first, second, target]), 0, 1);
  assert.ok(validSteps(steps));
  assert.deepEqual(
    producers(steps, 2).map((s) => s.id),
    ['second', 'first'],
  );
  assert.match(sourceName(steps, target), /^2 ·/);
  const a = complete(personal(steps));
  const b = complete({ ...a, ...outputPatch(a, 'vorher') });
  assert.equal(inputText(b), 'vorher');
  assert.equal(inputText(personal([{ ...target, source: 'title' }])), 'Quartalsbericht');
  assert.equal(inputText(personal([createStep('copy')])), 'später');
  assert.deepEqual(saveAction([], steps[2])[0].step, createStep('copy'));
});

test('reject missing, unsupported, duplicate, reserved, forward and cyclic references', () => {
  for (const steps of [
    [target],
    [first, first],
    [{ ...first, id: 'title' }],
    [{ ...first, id: '__proto__' }],
    [first, { ...createStep('manual'), source: 'first' }],
    [{ ...createStep('manual'), id: 'first' }, target],
    [target, first],
    [{ ...target, id: 'first' }],
    [
      { ...createStep('format'), id: 'first', source: 'second' },
      { ...createStep('format'), id: 'second', source: 'first' },
    ],
  ]) {
    assert.equal(validSteps(steps), false);
    assert.throws(() => personal(steps));
  }
  assert.match(connectionError([target], 0)!, /entfernt/);
  assert.match(connectionError([target, first], 0)!, /vor diesem/);
});

test('missing outputs never fall back to live notes or another run', () => {
  const a = personal([first, target]);
  assert.equal(validOutputs({ ...a, outputs: { first: 'future' } }), false);
  const b = complete(a);
  assert.equal(validOutputs(b), false);
  assert.throws(() => inputText(b), /fehlt/);
  assert.ok(validOutputs({ ...b, outputs: { first: 'Text' } }));
  assert.equal(a.outputs, undefined);
});
