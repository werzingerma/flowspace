import test from 'node:test';
import assert from 'node:assert/strict';
import { currentStatus, readRepositories, awaitingPreparation } from '../src/repositories.ts';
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
test('a different branch is expected only before preparation', () => {
  const make = (i: number) =>
    startRun(parseTicket('DEV-55'), templates[i], ['api'], 'feature/task');
  assert.ok(awaitingPreparation(make(0)));
  assert.ok(!awaitingPreparation(complete(make(0))));
  assert.ok(!awaitingPreparation(make(1)));
});
