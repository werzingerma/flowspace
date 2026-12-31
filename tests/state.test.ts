import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initialData,
  load,
  save,
  saveAction,
  createWorkspace,
  removeWorkspace,
  changeActions,
  actionPlan,
  changeTemplates,
} from '../src/state.ts';
import { adoptTask, checkState } from '../src/repositories.ts';
import {
  complete,
  parseTicket,
  templates,
  startRun,
  startPersonal,
  type Run,
} from '../src/workflow.ts';

import { samplePaths } from '../src/adapters.ts';
function example(): Run {
  const t = parseTicket('PROJ-142 Token-Refresh implementieren');
  const run = startRun(
    t,
    templates[0],
    samplePaths.slice(0, 2),
    'feature/PROJ-142-token-refresh',
    'idea',
  );
  return {
    ...run,
    example: true,
    cursor: 2,
    notes: 'Token bei Ablauf erneuern.\nFehlerfall mit abgelaufener Sitzung testen.',
    events: ['Aufgabe angelegt', '2 Repositories vorbereitet', 'IntelliJ IDEA geöffnet'],
  };
}

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
  };
}

test('restart restores the active multi-repo run, draft, notes and layout independently of other tasks', async () => {
  const store = memoryStorage();
  const data = initialData();
  const paths = ['C:/dev/api', 'C:/dev/web'];
  const run = await adoptTask(parseTicket('DEV-15 Return'), paths, 'idea', async (path) => ({
    head: 'abc',
    branch: 'work/' + path.slice(-3),
    dirty: true,
    changes: 1,
  }));
  const paused = complete(complete(run));
  paused.notes = 'Testfall offen';
  paused.message = 'fix: handle timeout';
  paused.checked = Object.fromEntries(paths.map((p) => [p, 'abc123']));
  data.active = paused.id;
  data.paths = paths;
  data.runs.push(example(), paused);
  data.custom.push({ ...templates[1], id: 'copy' });
  data.layout.reverse();
  save(data, store);
  const restored = load(store);
  assert.equal(restored.error, undefined);
  assert.deepEqual(restored.data, data);
  const active = restored.data.runs[1];
  assert.equal(active.workflow.steps[active.cursor].kind, 'review');
  assert.equal(checkState(active, {}), 'unknown');
  assert.equal(restored.data.runs[0].example, true);
});
test('load v0.1 sessions in place without inventing evidence for an earlier pass', () => {
  const store = memoryStorage();
  const data = initialData();
  data.runs.push(example());
  data.runs[0].cursor = 4;
  const legacy = {
    runs: data.runs,
    paths: data.paths,
    layout: data.layout,
    custom: data.custom,
    active: data.runs[0].id,
  };
  store.setItem('flowspace.v1', JSON.stringify(legacy));
  const result = load(store);
  assert.deepEqual(result.data, data);
  assert.equal(result.error, undefined);
  assert.equal(checkState(result.data.runs[0], {}), 'unknown');
  save(result.data, store);
  assert.equal(store.getItem('flowspace.v1'), JSON.stringify(legacy));
  assert.equal(load(store).data.active, '');
});
test('incomplete or unreadable sessions never overwrite the original', () => {
  const store = memoryStorage();
  const bad = initialData();
  bad.runs.push(example());
  bad.runs[0].cursor = 100;
  for (const raw of [
    '{',
    JSON.stringify(bad),
    JSON.stringify({
      ...initialData(),
      layout: ['repos', 'ticket', 'notes', 'activity', 'not-a-widget'],
    }),
  ]) {
    store.setItem('flowspace.v1', raw);
    assert.ok(load(store).error);
    assert.equal(store.getItem('flowspace.v1'), raw);
  }
});
test('first launch has no projects, examples or assumed workspaces', () => {
  const data = load(memoryStorage()).data;
  assert.deepEqual([data.runs, data.spaces, data.active], [[], [], '']);
});

test('workspace settings, notes and shortcuts survive a restart and deletion preserves runs', () => {
  const store = memoryStorage();
  const data = initialData();
  const a = createWorkspace(' Team '),
    b = createWorkspace('Privat', 'sky');
  assert.equal(a.panels.length, 0);
  a.panels.push('links', 'memo');
  a.links.push({ name: 'Kalender', url: 'https://calendar.example.org' });
  a.memo = 'Offene Fragen';
  a.pinned.push('own', 'dev');
  data.spaces = [a, b];
  data.currentSpace = a.id;
  data.custom = [{ ...templates[0], id: 'own' }];
  data.runs = [{ ...example(), workspaceId: a.id }];
  save(data, store);
  const restored = load(store);
  assert.deepEqual(restored.data, data);
  assert.deepEqual(changeTemplates(data, []).spaces[0].pinned, ['dev']);
  const rest = removeWorkspace(data, a.id);
  assert.deepEqual(rest.spaces, [b]);
  assert.equal(rest.currentSpace, '');
  assert.equal(rest.runs[0].workspaceId, undefined);
  assert.equal(rest.runs[0].notes, data.runs[0].notes);
  assert.deepEqual(b.panels, []);
});

test('invalid new data never silently falls back to the old snapshot', () => {
  const store = memoryStorage();
  store.setItem('flowspace.v1', JSON.stringify(initialData()));
  const space = createWorkspace('Team');
  space.panels = ['links', 'links'];
  save({ ...initialData(), spaces: [space] }, store);
  assert.ok(load(store).error);
});

test('no deleted tasks are recreated on restart', () => {
  const store = memoryStorage();
  const data = { ...initialData(), runs: [], active: '' };
  save(data, store);
  assert.deepEqual(load(store).data, data);
});

test('upgrade v0.3 without touching earlier data or losing personal progress', () => {
  const store = memoryStorage();
  const space = createWorkspace('Privat');
  const run = complete(startPersonal(templates[2], 'Jour fixe', 'Agenda'));
  const original = {
    ...initialData(),
    savedActions: undefined,
    spaces: [space],
    currentSpace: space.id,
    runs: [run],
    active: run.id,
    resume: false,
  };
  const snapshot = JSON.stringify({
    ...original,
    spaces: [{ ...space, pinnedActions: undefined }],
  });
  store.setItem('flowspace.v3', snapshot);
  store.setItem('flowspace.v1', '{');
  const next = load(store);
  assert.deepEqual(next, { data: { ...original, savedActions: initialData().savedActions } });
  next.data.savedActions = saveAction([], {
    kind: 'web',
    label: 'Kalender',
    url: 'https://example.org',
  });
  save(next.data, store);
  assert.equal(store.getItem('flowspace.v3'), snapshot);
  assert.deepEqual(load(store), next);
  for (const bad of [
    undefined,
    [...next.data.savedActions, ...next.data.savedActions],
    [{ id: 'bad', step: { kind: 'web', label: 'Test', url: 'file:///tmp' } }],
  ]) {
    store.setItem('flowspace.v6', JSON.stringify({ ...next.data, savedActions: bad }));
    assert.ok(load(store).error);
  }
});

test('v0.4 runs keep their cursor and legacy steps without reconstructed outputs', () => {
  const store = memoryStorage();
  const space = createWorkspace('Studio');
  const plan = { ...templates[2], id: 'legacy' };
  const run = {
    ...complete(startPersonal(plan, 'Team', 'Aktuell')),
    workflow: plan,
    workspaceId: space.id,
  };
  const data = {
    ...initialData(),
    spaces: [space],
    active: run.id,
    runs: [run],
    custom: [plan],
    savedActions: saveAction([], plan.steps[0]),
  };
  const original = JSON.stringify(data);
  store.setItem('flowspace.v4', original);
  const loaded = load(store);
  assert.deepEqual(loaded, { data });
  save({ ...loaded.data, resume: false }, store);
  assert.equal(load(store).data.resume, false);
  assert.equal(store.getItem('flowspace.v4'), original);
  for (const broken of [
    { ...run, outputs: { invented: 'later' } },
    { ...run, workflow: { ...plan, steps: [{ kind: 'copy', label: 'copy', source: 'unknown' }] } },
  ]) {
    const raw = JSON.stringify({ ...data, runs: [broken] });
    store.setItem('flowspace.v6', raw);
    assert.ok(load(store).error);
    assert.equal(store.getItem('flowspace.v6'), raw);
  }
});

test('saved actions have stable IDs and never change existing workflows or runs', () => {
  const step = { kind: 'web' as const, label: ' Kalender ', url: 'https://example.org' };
  const saved = saveAction([], step);
  step.url = 'https://other.example.org';
  assert.equal(saved[0].step.label, 'Kalender');
  assert.throws(() => saveAction(saved, { ...step, label: 'kalender' }));
  assert.throws(() => saveAction(saved, { ...step, label: 'Mail', url: 'file:///tmp' }));
  const plan = { id: 'p', name: 'Plan', steps: [saved[0].step] };
  const run = startPersonal(plan, '');
  const changed = saveAction(saved, step, saved[0].id);
  assert.equal(changed[0].id, saved[0].id);
  assert.equal(changed[0].step.url, step.url);
  changed.pop();
  assert.equal(plan.steps[0].url, 'https://example.org');
  assert.equal(run.workflow.steps[0].url, 'https://example.org');
});

test('workspace action pins follow edits and disappear on deletion without affecting runs', () => {
  const data = initialData();
  data.spaces = [createWorkspace('Studio'), createWorkspace('Home')];
  data.savedActions = saveAction([], { kind: 'manual', label: 'Plan prüfen' });
  const [action] = data.savedActions;
  const first = data.spaces[0];
  first.panels.push('actions');
  first.pinnedActions.push(action.id);
  data.runs.push({ ...startPersonal(actionPlan(action), ''), workspaceId: first.id });
  const store = memoryStorage();
  save(data, store);
  assert.deepEqual(load(store), { data });
  const edited = changeActions(
    data,
    saveAction(data.savedActions, { ...action.step, label: 'Plan lesen' }, action.id),
  );
  assert.deepEqual(
    edited.spaces.map((s) => s.pinnedActions),
    [[action.id], []],
  );
  assert.equal(actionPlan(edited.savedActions[0]).name, 'Plan lesen');
  const removed = changeActions(edited, []);
  assert.deepEqual(removed.spaces[0].pinnedActions, []);
  assert.equal(removed.runs[0].workflow.steps[0].label, 'Plan prüfen');
  assert.equal(removeWorkspace(data, first.id).savedActions[0].id, action.id);
});

test('upgrade v0.5 without losing an unfinished approval, its inputs or pinned actions', () => {
  const store = memoryStorage();
  const space = createWorkspace('Planung');
  const plan = templates.find((p) => p.id === 'update')!;
  const run = {
    ...startPersonal(plan, 'Freitag', 'Notizen'),
    cursor: 2,
    outputs: { collect: 'Notizen', draft: 'Vorschau' },
    revision: { stepId: 'confirm', editing: true, text: 'Noch offen' },
  };
  const savedActions = saveAction([], plan.steps[1]);
  space.pinnedActions = [savedActions[0].id];
  const data = { ...initialData(), spaces: [space], runs: [run], active: run.id, savedActions };
  const original = JSON.stringify(data);
  store.setItem('flowspace.v5', original);
  store.setItem('flowspace.v4', '{');
  assert.deepEqual(load(store), { data });
  save({ ...data, active: '' }, store);
  assert.equal(load(store).data.active, '');
  assert.equal(store.getItem('flowspace.v5'), original);
  store.setItem('flowspace.v6', '{');
  assert.ok(load(store).error);
});

test('keep unfinished mail headers only with the current step, separate from the saved action', () => {
  const store = memoryStorage();
  const plan = {
    id: 'a',
    name: 'Mail',
    steps: [{ kind: 'mail' as const, label: 'Entwurf', recipient: '', subject: '' }],
  };
  const run = startPersonal(plan, 'Anfrage', 'Text');
  const draft = {
    kind: 'mail' as const,
    stepId: run.workflow.steps[0].id!,
    recipient: 'first@',
    subject: 'Offen',
  };
  const data = { ...initialData(), runs: [{ ...run, form: draft }] };
  save(data, store);
  assert.deepEqual(load(store), { data });
  assert.equal(plan.steps[0].recipient, '');
  for (const form of [
    { ...draft, stepId: 'wrong' },
    { ...draft, subject: [] },
    { ...draft, kind: 'other' },
  ]) {
    store.setItem('flowspace.v6', JSON.stringify({ ...data, runs: [{ ...run, form }] }));
    assert.ok(load(store).error);
  }
  save({ ...data, runs: [{ ...run, form: draft, cursor: 1 }] }, store);
  assert.ok(load(store).error);
});

test('restore partial calendar details and reject other form types on the same step', () => {
  const store = memoryStorage();
  const plan = {
    id: 'a',
    name: 'Planung',
    steps: [{ kind: 'calendar' as const, label: 'Termin', minutes: '45', place: 'Büro' }],
  };
  const run = startPersonal(plan, 'Team', 'Ideen');
  const draft = {
    kind: 'calendar' as const,
    stepId: run.workflow.steps[0].id!,
    title: 'Termin',
    minutes: '',
    startsAt: '2027-01-03T10:00',
    place: 'Raum 9',
  };
  const data = { ...initialData(), runs: [{ ...run, form: draft }] };
  save(data, store);
  assert.deepEqual(load(store), { data });
  assert.equal(plan.steps[0].place, 'Büro');
  save(
    {
      ...data,
      runs: [{ ...run, form: { kind: 'mail', stepId: draft.stepId, recipient: '', subject: '' } }],
    },
    store,
  );
  assert.ok(load(store).error);
});
