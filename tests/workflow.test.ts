import test from 'node:test';
import assert from 'node:assert/strict';
import {
  complete,
  matchRepo,
  move,
  parseTicket,
  startRun,
  startPersonal,
  isDevelopment,
  validStep,
  suggestBranch,
  templates,
  validBranch,
} from '../src/workflow.ts';

test('normalize issue links without passing query strings on', () => {
  const issue = parseTicket('https://github.com/org/api/issues/5?source=test#top');
  assert.equal(issue.source, 'https://github.com/org/api/issues/5');
  assert.equal(issue.key, '#5');
  assert.throws(() => parseTicket('https://github.com.invalid/org/api/issues/5'));
  assert.throws(() => parseTicket('https://github.com/org/../issues/5'));
});
test('match a unique folder name, never guess between clones', () => {
  const t = parseTicket('https://github.com/org/api/issues/5');
  assert.deepEqual(matchRepo(['/dev/ui', 'C:\\work\\api'], t), ['C:\\work\\api']);
  assert.deepEqual(matchRepo(['/dev/api', '/other/api'], t), []);
});
test('accept Jira links and manual tickets', () => {
  assert.equal(parseTicket('https://example.org/browse/DEV-20').key, 'DEV-20');
  assert.equal(suggestBranch(parseTicket('DEV-20: Größe prüfen')), 'feature/DEV-20-gro-e-prufen');
  assert.equal(parseTicket('Beschreibung').key, 'TASK');
  assert.throws(() => parseTicket('   '));
});
test('reject unsafe branch names before dispatch', () => {
  for (const bad of ['', '-d', 'a..b', 'a//b', 'a/.b', 'bad.lock', 'odd.', 'foo | echo'])
    assert.equal(validBranch(bad), false);
  assert.ok(validBranch('feature/DEV-20'));
});
test('snapshot template, preserve the cursor on reload and finish only once', () => {
  const plan = structuredClone(templates[0]);
  const run = startRun(parseTicket('TEST-1 Demo'), plan, ['a', 'a', 'b'], 'feature/test');
  plan.steps.length = 0;
  assert.deepEqual(run.paths, ['a', 'b']);
  const paused = JSON.parse(JSON.stringify(complete(complete(run))));
  assert.equal(paused.workflow.steps[paused.cursor].kind, 'manual');
  const done = complete(complete(complete(paused)));
  assert.equal(done.cursor, 5);
  assert.equal(complete(done), done);
});
test('require repositories for local actions only', () => {
  const ticket = parseTicket('Read docs');
  assert.throws(() => startRun(ticket, templates[0], [], 'feature/test'));
  assert.equal(
    startRun(ticket, { id: 'x', name: 'Read', steps: [{ kind: 'manual', label: 'Read' }] }, [], '')
      .cursor,
    0,
  );
});
test('a personal run accepts arbitrary notes without ticket parsing or Git state', () => {
  const source = structuredClone(templates.find((t) => t.id === 'meeting')!);
  const link = 'https://calendar.example.org/termine/planung';
  const run = startPersonal(source, 'Kundenrunde', link);
  source.steps[0].label = 'changed';
  assert.equal(run.title, 'Kundenrunde');
  assert.equal(run.notes, link);
  assert.equal(run.ticket, undefined);
  assert.equal(run.message, '');
  assert.deepEqual(run.paths, []);
  assert.notEqual(run.workflow.steps[0].label, 'changed');
  assert.equal(startPersonal(source, '').title, source.name);
  assert.equal(isDevelopment(source), false);
  assert.throws(() => startPersonal(templates[0], ''));
  assert.equal(validStep({ kind: 'web', label: 'Kalender', url: link }), true);
  assert.equal(validStep({ kind: 'web', label: 'Kalender', url: 'file:///tmp' }), false);
});

test('a time report collects its inputs in the workflow without a ticket or branch', () => {
  const run = startPersonal(
    templates.find((t) => t.id === 'timebook')!,
    '',
  );
  assert.equal(run.workflow.steps[0].kind, 'report');
  assert.equal(run.ticket, undefined);
  assert.equal(complete(run).workflow.steps[1].kind, 'manual');
});

test('moves a step without changing the source order', () => {
  const input = ['a', 'b', 'c'];
  assert.deepEqual(move(input, 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(input, ['a', 'b', 'c']);
  assert.equal(move(input, -1, 0), input);
});
