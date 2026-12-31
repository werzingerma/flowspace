import test from 'node:test';
import assert from 'node:assert/strict';
import { executeStep } from '../src/execute.ts';
import { createStep, type Step } from '../src/actions.ts';
import { complete, parseTicket, startPersonal, startRun, templates } from '../src/workflow.ts';

function personal(step: Step, notes = 'Eine Notiz') {
  return startPersonal({ id: 'workflow', name: 'Wochenstart', steps: [step] }, '', notes);
}

test('clipboard effects require text and success before advancing', async () => {
  const run = personal(createStep('copy'));
  let copied = '';
  const copy = async (text: string) => {
    copied = text;
  };
  const empty = await executeStep({ ...run, notes: '  ' }, {}, { copy });
  assert.equal(empty.status, 'failed');
  assert.equal(copied, '');
  const denied = await executeStep(
    run,
    {},
    {
      copy: async () => {
        throw Error('denied');
      },
    },
  );
  assert.equal(denied.status, 'failed');
  assert.equal(denied.changes.cursor, undefined);
  assert.match(denied.error, /denied/);
  const next = await executeStep(run, {}, { copy });
  assert.equal(next.status, 'done');
  assert.equal(next.changes.cursor, 1);
  assert.equal(copied, run.notes);
  assert.equal(run.cursor, 0);
});

test('reject invalid links even when executing a previously valid run', async () => {
  const run = personal({ ...createStep('web'), url: 'https://example.org' });
  let opened = '';
  const openLink = async (url: string) => {
    opened = url;
  };
  run.workflow.steps[0].url = 'file:///tmp/x';
  assert.equal((await executeStep(run, {}, { openLink })).status, 'failed');
  assert.equal(opened, '');
  run.workflow.steps[0].url = 'https://example.org';
  assert.equal((await executeStep(run, {}, { openLink })).status, 'done');
  assert.equal(opened, 'https://example.org');
});

test('rechecking Git never dispatches the current action or advances the cursor', async () => {
  const workflow = { ...templates[1], steps: [createStep('check'), createStep('copy')] };
  const run = complete(startRun(parseTicket('Test'), workflow, ['a', 'b'], 'main'));
  let invoked = false;
  const ports = {
    copy: async () => {
      invoked = true;
    },
    checkDiffs: async () => 'evidence',
  };
  for (const snapshot of [run, complete(run)]) {
    const result = await executeStep(snapshot, { recheck: true }, ports);
    assert.equal(result.status, 'done');
    assert.equal(result.changes.cursor, snapshot.cursor);
    assert.deepEqual(result.changes.checked, { a: 'evidence', b: 'evidence' });
    assert.equal(invoked, false);
  }
  const failure = await executeStep(
    run,
    { recheck: true },
    {
      checkDiffs: async (_, path) => {
        if (path === 'b') throw Error('unreachable');
        return 'evidence';
      },
    },
  );
  assert.equal(failure.status, 'failed');
  assert.equal(failure.feedback.length, 1);
  assert.match(failure.error, /unreachable/);
  assert.ok(Object.hasOwn(failure.changes, 'checked'));
  assert.equal(failure.changes.checked, undefined);
});
