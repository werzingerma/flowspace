import test from 'node:test';
import assert from 'node:assert/strict';
import { initialData, load, save } from '../src/state.ts';
import { adoptTask, checkState } from '../src/repositories.ts';
import { complete, parseTicket, templates } from '../src/workflow.ts';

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
  data.runs.push(paused);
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
  data.runs[0].cursor = 4;
  store.setItem('flowspace.v1', JSON.stringify(data));
  const result = load(store);
  assert.deepEqual(result.data, data);
  assert.equal(result.error, undefined);
  assert.equal(checkState(result.data.runs[0], {}), 'unknown');
});
test('incomplete or unreadable sessions never overwrite the original', () => {
  const store = memoryStorage();
  const bad = initialData();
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
test('no deleted tasks are recreated on restart', () => {
  const store = memoryStorage();
  const data = { ...initialData(), runs: [], active: '' };
  save(data, store);
  assert.deepEqual(load(store).data, data);
});
