import test from 'node:test';
import assert from 'node:assert/strict';
import { createStep } from '../src/actions.ts';
import { validSteps } from '../src/bindings.ts';
import { draftOf, insertStep, duplicateStep, linkSteps, stepError } from '../src/designer.ts';
import { templates, move } from '../src/workflow.ts';

test('inserting at a gap suggests a compatible source only for the new step', () => {
  const a = insertStep([], 0, createStep('write'));
  const b = insertStep(a, 1, createStep('approve'));
  const c = insertStep(b, 2, createStep('export'));
  assert.equal(c[1].source, c[0].id);
  assert.equal(c[2].source, c[1].id);
  const extended = insertStep(c, 2, createStep('format'));
  assert.equal(extended[3].source, c[1].id);
  assert.ok(validSteps(extended));
  assert.equal(c.length, 3);
  assert.equal(linkSteps(c, 2, 0), c);
  assert.equal(linkSteps(c, 0, 0), c);
  assert.equal(linkSteps(c, 0, 2)[2].source, c[0].id);
  assert.ok(stepError(move(c, 0, 1), 0));
  assert.ok(stepError(c.slice(1), 0));
});

test('duplicating an action keeps its input but creates a separate output', () => {
  const original = templates.find((t) => t.id === 'update')!;
  const draft = draftOf(original);
  const next = duplicateStep(draft.steps, 1);
  assert.ok(validSteps(next));
  assert.notEqual(next[2].id, next[1].id);
  assert.equal(next[2].source, next[1].source);
  assert.equal(next[3].source, next[1].id);
  next[0].label = 'changed';
  assert.notEqual(original.steps[0].label, 'changed');
});
