import { test } from 'node:test';
import assert from 'node:assert/strict';
import { group, range } from '../src/activity.ts';
test('date range includes the last local day', () => {
  const { from, until } = range('2026-03-29', '2026-03-29');
  assert.equal(new Date(from * 1000).getDate(), 29);
  assert.equal(new Date(until * 1000).getDate(), 30);
  assert.throws(() => range('2026-02-04', '2026-01-01'));
});
test('deduplicate identical commits and preserve evidence for a draft', () => {
  const { from, until } = range('2026-12-24', '2026-12-24');
  const a = { hash: 'abc', timestamp: from, subject: 'fix(auth): Refresh token' };
  const result = group([a, a, { ...a, hash: 'xyz', timestamp: until, subject: 'test: Login' }]);
  assert.equal(result.length, 2);
  assert.equal(result[1].entries.length, 1);
  assert.equal(result[1].text, 'Refresh token');
  assert.equal(result[1].entries[0].subject, a.subject);
});
