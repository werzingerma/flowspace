import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adoptTask,
  awaitingPreparation,
  checkState,
  currentStatus,
  evidence,
  readRepositories,
  resumeHint,
  targetBranch,
} from '../src/repositories.ts';
import { startRun, parseTicket, templates, complete } from '../src/workflow.ts';

test('a locked or unavailable clone does not hide live changes in a sibling', async () => {
  const live = { branch: 'fix/urgent', head: '7aa', dirty: true, changes: 2 };
  const readings = await readRepositories(['api', 'web', 'offline'], async (p) => {
    if (p === 'offline') throw Error('missing');
    return p === 'web' ? null : live;
  });
  assert.deepEqual(currentStatus(readings, 'api'), live);
  assert.deepEqual(readings.web, { locked: true });
  assert.match((readings.offline as { error: string }).error, /missing/);
  assert.equal(currentStatus(readings, 'offline'), undefined);
});
test('a slow repo does not delay a warning from another repo', async () => {
  let release!: () => void;
  const slow = new Promise<null>((resolve) => {
    release = () => resolve(null);
  });
  const order: string[] = [];
  const all = readRepositories(
    ['web', 'api'],
    async (path) =>
      path === 'web' ? slow : { branch: 'hotfix', head: 'abc', dirty: true, changes: 1 },
    (path) => {
      order.push(path);
      if (path === 'api') release();
    },
  );
  const readings = await all;
  assert.deepEqual(order, ['api', 'web']);
  assert.deepEqual(readings.web, { locked: true });
  assert.equal(currentStatus(readings, 'api')?.branch, 'hotfix');
});

test('adopt existing work with independent branch names and no checkout step', async () => {
  const paths = ['web', 'api'];
  const run = await adoptTask(parseTicket('DEV-5'), paths, 'idea', async (p) => ({
    branch: 'fix/' + p + '-ä',
    head: '7aa',
    dirty: true,
    changes: 1,
  }));
  const saved = JSON.parse(JSON.stringify(run));
  assert.equal(targetBranch(saved, 'web'), 'fix/web-ä');
  assert.equal(targetBranch(saved, 'api'), 'fix/api-ä');
  assert.deepEqual(
    run.workflow.steps.map((s) => s.kind),
    ['manual', 'check', 'review'],
  );
  assert.throws(() => startRun(run.ticket!, templates[0], paths, run.branches!));
  await assert.rejects(
    adoptTask(run.ticket!, paths, 'idea', async () => {
      throw Error('offline');
    }),
    /web.*offline/,
  );
});
test('a previous pass is valid only for the same tracked content in every clone', () => {
  const run = startRun(parseTicket('DEV-5'), templates[1], ['web', 'api'], 'task');
  const current = {
    status: { head: 'abc', branch: 'task', dirty: true, changes: 1, fingerprint: 'abc123' },
  };
  const live = { web: current, api: current };
  assert.equal(checkState(run, live), 'none');
  const saved = complete(complete(run));
  assert.equal(checkState(saved, live), 'unknown');
  saved.checked = { web: 'abc123', api: 'abc123' };
  assert.equal(checkState(saved, live), 'current');
  assert.equal(checkState(saved, { ...live, api: { locked: true } }), 'unknown');
  const rewrite = { ...live, web: { status: { ...current.status, fingerprint: 'xyz' } } };
  assert.equal(checkState(saved, rewrite), 'stale');
  assert.equal(evidence(saved, rewrite, 'api'), 'current');
  assert.equal(
    checkState(saved, { ...live, api: { status: { ...current.status, branch: 'hotfix' } } }),
    'stale',
  );
});
test('interrupting a task with a hotfix calls out just the affected repo and correct next step', () => {
  const run = complete(
    startRun(parseTicket('DEV-55'), templates[0], ['web', 'api'], 'feature/task'),
  );
  const active = { branch: 'feature/task', head: '7aa', dirty: false, changes: 0 };
  const readings = {
    web: { status: active },
    api: { status: { ...active, branch: 'fix/urgent', dirty: true, changes: 2 } },
  };
  assert.match(resumeHint(run, readings)!, /api .*fix\/urgent.*feature\/task/);
  assert.equal(resumeHint(run, { ...readings, api: { status: active } }), undefined);
  assert.match(resumeHint(run, { ...readings, api: { locked: true } })!, /Zugriff/);
  assert.match(
    resumeHint(run, { ...readings, api: { error: 'detached' } })!,
    /api .*nicht verfügbar/,
  );
});
test('a different branch is expected only before preparation', () => {
  const make = (i: number) =>
    startRun(parseTicket('DEV-55'), templates[i], ['api'], 'feature/task');
  assert.ok(awaitingPreparation(make(0)));
  assert.ok(!awaitingPreparation(complete(make(0))));
  assert.ok(!awaitingPreparation(make(1)));
});
