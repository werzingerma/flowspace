import test from 'node:test';
import assert from 'node:assert/strict';
import { approvalText, decide } from '../src/approval.ts';
import { executeStep } from '../src/execute.ts';
import { initialData, load, save } from '../src/state.ts';
import { complete, startPersonal, type Run } from '../src/workflow.ts';

function pending(text = 'Entwurf') {
  return startPersonal(
    {
      id: 'share',
      name: 'Übergabe',
      steps: [
        { id: 'gate', kind: 'approve', label: 'Text prüfen' },
        { kind: 'copy', source: 'gate', label: 'Übertragen' },
      ],
    },
    '',
    text,
  );
}

function restart(run: Run) {
  let raw = '';
  save(
    { ...initialData(), active: run.id, runs: [run] },
    {
      setItem(_, value) {
        raw = value;
      },
    },
  );
  const result = load({ getItem: () => raw });
  assert.equal(result.error, undefined);
  return result.data.runs[0];
}

test('revisions survive restart and publish only the approved version', async () => {
  let run = pending();
  assert.equal(complete(run), run);
  assert.equal((await executeStep(run)).status, 'failed');
  run = { ...run, ...decide(run, 'revise') };
  assert.throws(() => decide(run, 'approve'));
  run = restart({ ...run, revision: { ...run.revision!, text: 'Bereinigt' } });
  assert.equal(run.cursor, 0);
  assert.equal(approvalText(run), 'Bereinigt');
  assert.equal(run.notes, 'Entwurf');
  assert.equal(run.outputs, undefined);
  run = restart({ ...run, ...decide(run, 'submit') });
  assert.equal(run.cursor, 0);
  assert.equal(run.revision?.editing, false);
  assert.equal(run.outputs, undefined);
  run = restart({ ...run, ...decide(run, 'approve') });
  assert.equal(run.cursor, 1);
  assert.equal(run.revision, undefined);
  assert.equal(run.outputs?.gate, 'Bereinigt');
  assert.throws(() => decide(run, 'approve'));
  let sent = '';
  const result = await executeStep(
    { ...run, notes: 'Tippfehler' },
    {},
    {
      copy: async (text) => {
        sent = text;
      },
    },
  );
  assert.equal(result.status, 'done');
  assert.equal(sent, 'Bereinigt');
  assert.deepEqual(
    run.events.slice(1).map((e) => e.split(' · ')[1]),
    ['Zur Überarbeitung zurückgegeben', 'Erneut vorgelegt', 'Freigegeben'],
  );
});

test('reject blank approvals, unrelated drafts and invented progress', () => {
  const run = pending(' ');
  assert.throws(() => decide(run, 'approve'));
  assert.throws(() => decide({ ...run, ...decide(run, 'revise') }, 'submit'));
  for (const patch of [
    { cursor: 1 },
    { outputs: { gate: 'future' } },
    { revision: { stepId: 'other', text: 'unrelated', editing: true } },
  ]) {
    const raw = JSON.stringify({ ...initialData(), runs: [{ ...run, ...patch }] });
    assert.ok(load({ getItem: () => raw }).error);
  }
});
