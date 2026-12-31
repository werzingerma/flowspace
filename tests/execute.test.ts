import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceLocal, updateRun, executeStep, formatPreview } from '../src/execute.ts';
import { createStep, validStep, type Step } from '../src/actions.ts';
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

test('text templates render once without evaluating user content or dropping notes', async () => {
  const run = personal(createStep('format'), '{{titel}} $& <b>HTML</b>');
  run.title = '{{notizen}}';
  const formatted = await executeStep(run);
  assert.equal(formatted.status, 'done');
  assert.equal(formatted.changes.notes, '# {{notizen}}\n\n{{titel}} $& <b>HTML</b>');
  assert.equal(formatted.changes.cursor, 1);
  const appended = await executeStep(
    personal({ ...createStep('format'), pattern: 'Nächste Schritte für {{titel}}' }),
  );
  assert.equal(appended.status, 'done');
  assert.equal(appended.changes.notes, 'Eine Notiz\n\nNächste Schritte für Wochenstart');
});

test('export uses the current notes, stays pending on cancel or error and reports browser downloads accurately', async () => {
  const run = personal(createStep('export'));
  for (const status of ['cancelled', 'download', 'saved'] as const) {
    const result = await executeStep(
      run,
      {},
      {
        exportNotes: async (filename, notes) => {
          assert.equal(filename, 'Notizen.md');
          assert.equal(notes, run.notes);
          return status;
        },
      },
    );
    if (status === 'cancelled') assert.deepEqual(result, { status });
    else {
      assert.equal(result.status, 'done');
      assert.equal(result.changes.cursor, 1);
      assert.match(
        result.changes.events!.at(-1)!,
        status === 'download' ? /Download angefordert/ : /Datei gespeichert/,
      );
    }
  }
  const denied = await executeStep(
    run,
    {},
    {
      exportNotes: async () => {
        throw Error('Kein Zugriff');
      },
    },
  );
  assert.equal(denied.status, 'failed');
  assert.equal(denied.changes.cursor, undefined);
  assert.equal(run.cursor, 0);
  assert.equal(run.events.length, 1);
});

test('outputs survive edits and feed distinct consumers exactly as previewed', async () => {
  const plan = {
    id: 'p',
    name: 'Plan',
    steps: [
      { ...createStep('write'), id: 'raw' },
      { ...createStep('format'), source: 'raw', id: 'ready', pattern: '{{titel}} · {{text}}' },
      { ...createStep('export'), source: 'raw' },
      { ...createStep('copy'), source: 'ready' },
    ],
  };
  let run = startPersonal(plan, 'Team', 'Text {{titel}}');
  const recorded = await executeStep(run);
  assert.equal(recorded.status, 'done');
  run = { ...run, ...recorded.changes, notes: 'later' };
  assert.equal(formatPreview(run), 'Team · Text {{titel}}');
  const result = await executeStep(run);
  assert.equal(result.status, 'done');
  assert.equal(result.changes.notes, formatPreview(run));
  run = { ...run, ...result.changes, notes: 'later again' };
  const sent: string[] = [];
  const file = await executeStep(
    run,
    {},
    {
      exportNotes: async (_, text) => {
        sent.push(text);
        return 'saved';
      },
    },
  );
  assert.equal(file.status, 'done');
  const clip = await executeStep(
    { ...run, ...file.changes },
    {},
    {
      copy: async (text) => {
        sent.push(text);
      },
    },
  );
  assert.equal(clip.status, 'done');
  assert.deepEqual(sent, ['Text {{titel}}', 'Team · Text {{titel}}']);
  const missing = await executeStep(
    { ...run, outputs: {} },
    {},
    {
      exportNotes: async () => {
        sent.push('wrong');
        return 'saved';
      },
    },
  );
  assert.equal(missing.status, 'failed');
  assert.equal(sent.length, 2);
});

test('automatic templates only produce local results and stop at every external or manual step', () => {
  const format: Step = { ...createStep('format'), id: 'a', automatic: true, pattern: 'A {{text}}' };
  for (const kind of ['approve', 'copy', 'export', 'manual', 'web', 'write'] as const) {
    const steps: Step[] = [
      format,
      { ...format, id: 'b', source: 'a', pattern: 'B {{text}}' },
      kind === 'web' ? { ...createStep(kind), url: 'https://example.org' } : createStep(kind),
    ];
    const original = startPersonal({ id: 'local', name: 'Test', steps }, '', 'input');
    const next = advanceLocal(original);
    assert.equal(next.cursor, 2);
    assert.deepEqual(next.outputs, { a: 'A input', b: 'B A input' });
    assert.equal(next.notes, 'input');
    assert.equal(original.cursor, 0);
    assert.equal(validStep({ ...steps[2], automatic: true }), false);
  }
});
test('editing or resuming never triggers automatic actions, advancing does', () => {
  const steps: Step[] = [
    createStep('manual'),
    { ...createStep('format'), id: 'a', automatic: true, pattern: '{{text}}' },
    createStep('format'),
  ];
  const run = startPersonal({ id: 'local', name: 'Test', steps }, '', '');
  const waiting = updateRun(run, complete(run));
  assert.equal(waiting.cursor, 1);
  assert.equal(updateRun(waiting, { notes: 'draft' }).cursor, 1);
  const next = updateRun({ ...run, notes: 'go' }, { cursor: 1 });
  assert.equal(next.cursor, 2);
  assert.equal(next.outputs?.a, 'go');
  assert.equal(updateRun(next, { cursor: 2 }).cursor, 2);
});

test('external text sources stop before reading anything and require preview acceptance', async () => {
  for (const kind of ['import', 'release'] as const) {
    const run = personal(createStep(kind));
    assert.deepEqual(advanceLocal(run), run);
    const result = await executeStep(run, {});
    assert.equal(result.status, 'failed');
    assert.equal(result.changes.cursor, undefined);
    assert.equal(result.changes.outputs, undefined);
  }
  assert.ok(validStep({ ...createStep('release'), repository: 'cli/cli' }));
  assert.equal(validStep({ ...createStep('release'), repository: 'a/b?secret' }), false);
});

test('an email action never opens a client on launch or through the generic step button', async () => {
  const run = personal(createStep('mail'));
  assert.equal(advanceLocal(run).cursor, 0);
  assert.equal((await executeStep(run, {})).status, 'failed');
  assert.equal(validStep({ ...createStep('mail'), subject: 'x\nBcc: other' }), false);
  assert.equal(validStep({ ...createStep('mail'), recipient: 'a@example.org?cc=x' }), false);
});

test('calendar actions never run automatically or accept invalid durations', async () => {
  const step = createStep('calendar');
  assert.equal(validStep({ ...step, minutes: '0' }), false);
  assert.equal(validStep({ ...step, automatic: true }), false);
  const run = personal(step);
  assert.equal(advanceLocal(run).cursor, 0);
  assert.equal((await executeStep(run, {})).status, 'failed');
});

test('integration presets launch without Git setup and every destination reads the approved version', async () => {
  for (const id of ['briefing', 'agenda', 'followup', 'release']) {
    const plan = templates.find((t) => t.id === id)!;
    const run = startPersonal(plan, 'Projekt', 'Intern');
    assert.equal(run.ticket, undefined);
    assert.deepEqual(run.paths, []);
    const approved = plan.steps.find((s) => s.kind === 'approve')!;
    const outputs = plan.steps.filter((s) => ['mail', 'calendar', 'export'].includes(s.kind));
    assert.equal(outputs.length, id === 'followup' ? 2 : 1);
    for (const step of outputs) assert.equal(step.source, approved.id);
  }
  const plan = templates.find((t) => t.id === 'followup')!;
  const run = startPersonal(plan, 'Planung', 'Bericht');
  const result = await executeStep(run, {});
  assert.equal(result.status, 'done');
  const review = updateRun(run, result.changes);
  assert.equal(review.workflow.steps[review.cursor].kind, 'approve');
  assert.equal(review.outputs?.summary, 'Ergebnisse · Planung\n\nBericht');
  assert.equal(review.notes, 'Bericht');
});
