import test from 'node:test';
import assert from 'node:assert/strict';
import {
  matchesSearch,
  accessLabel,
  simulatedInBrowser,
  actions,
  appIds,
  createStep,
  kinds,
  validStep,
} from '../src/actions.ts';
import { isDevelopment, requiresRepo, templates } from '../src/workflow.ts';

test('search accepts common spellings of apps across the catalog and builder', () => {
  assert.equal(matchesSearch('Email', 'E-Mail vorbereiten'), true);
  assert.equal(matchesSearch('GITHUB release', 'GitHub-Release abrufen'), true);
  assert.equal(matchesSearch('Kalendertermin', 'Kalender', 'Termin erstellen'), true);
  assert.equal(matchesSearch('Kalender', 'E-Mail'), false);
});

test('every app exposes actions, every preset resolves to a valid contract', () => {
  for (const app of appIds)
    assert.ok(
      kinds.some((k) => actions[k].app === app),
      app,
    );
  for (const plan of templates) assert.ok(plan.steps.every(validStep), plan.name);
  for (const kind of kinds) {
    const action = actions[kind];
    const step = createStep(kind);
    assert.ok(action.label && action.button && action.input && action.output && action.description);
    for (const field of action.fields) assert.equal(typeof step[field], 'string');
    const plan = { id: 'test', name: 'test', steps: [step] };
    assert.equal(isDevelopment(plan), ['prepare', 'editor', 'check', 'review'].includes(kind));
    assert.equal(requiresRepo(plan), ['prepare', 'editor', 'check'].includes(kind));
  }
});

test('reject unknown or incomplete actions in restored sessions', () => {
  for (const entry of [
    null,
    {},
    ...['__proto__', 'constructor', 'launch', 'web'].map((kind) => ({ kind, label: 'Test' })),
    { kind: 'manual', label: ' ' },
    { kind: 'web', label: 'Test', url: 5 },
  ])
    assert.equal(validStep(entry), false);
  const a = createStep('web');
  a.url = 'https://example.org';
  assert.ok(validStep(a));
  assert.equal(validStep(createStep('web')), false);
});

test('validate template tokens and portable export filenames before launch', () => {
  const format = createStep('format');
  for (const pattern of ['\n', '{{unknown}}', '{{notizen}}{{notizen}}', '{{titel'])
    assert.equal(validStep({ ...format, pattern }), false, pattern);
  const step = createStep('export');
  for (const filename of [
    '../bad.txt',
    'a\\b.md',
    'C:x.md',
    '.txt',
    'foo.exe',
    'CON.txt',
    'lpt3.a.md',
    'x\n.txt',
    'Test.txt:alt.md',
    'a.md ',
  ]) {
    assert.equal(validStep({ ...step, filename }), false, filename);
  }
  assert.ok(validStep({ ...step, filename: 'Für Max.V2.MD' }));
});

test('preview distinguishes simulated Git operations from live actions', () => {
  for (const kind of kinds) {
    assert.equal(simulatedInBrowser(kind), ['prepare', 'editor', 'check', 'report'].includes(kind));
    assert.ok(accessLabel(kind, true));
    assert.ok(accessLabel(kind, false));
  }
  assert.match(accessLabel('export', false), /Download/);
  assert.match(accessLabel('export', true), /Speicherdialog/);
  assert.match(accessLabel('copy', false), /Zwischenablage/);
  assert.match(accessLabel('check', false), /Simulation/);
});
