import test from 'node:test';
import assert from 'node:assert/strict';
import { readDocument, latestRelease, maxBytes, validRepo } from '../src/sources.ts';

test('preserve literal UTF-8 and line endings, remove only the leading BOM', async () => {
  const text = '## Grüße 👋\r\n{{text}}\n';
  assert.deepEqual(await readDocument(new File(['\ufeff' + text], 'Team.MD')), {
    name: 'Team.MD',
    text,
  });
  assert.equal(
    (await readDocument(new File(['a'.repeat(maxBytes)], 'Notiz.txt'))).text.length,
    maxBytes,
  );
});

test('reject unsupported, oversized, empty, binary and malformed imports', async () => {
  for (const file of [
    new File(['test'], 'a.md.exe'),
    new File(['a'.repeat(maxBytes + 1)], 'a.txt'),
    new File([' '], 'a.txt'),
    new File(['a\0b'], 'a.md'),
    new File([new Uint8Array([0xff])], 'a.txt'),
  ]) {
    await assert.rejects(readDocument(file));
  }
});

const stable = {
  tag_name: 'v2/ui',
  draft: false,
  prerelease: false,
  name: 'Neuer Stand',
  body: '**Hallo** <img>',
};
test('fetch the public stable release from a fixed endpoint and keep content as plain text', async () => {
  const release = await latestRelease('Demo/project.js', async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/Demo/project.js/releases/latest');
    assert.equal(options?.credentials, 'omit');
    assert.equal(options?.redirect, 'error');
    assert.equal(options?.referrerPolicy, 'no-referrer');
    assert.equal(options?.cache, 'no-store');
    return Response.json(stable);
  });
  assert.equal(release.name, 'Demo/project.js · v2/ui');
  assert.equal(
    release.text,
    'Demo/project.js · v2/ui\n\nNeuer Stand\n\n**Hallo** <img>\n\nhttps://github.com/Demo/project.js/releases/tag/v2%2Fui',
  );
  assert.match(
    (await latestRelease('a/b', async () => Response.json({ ...stable, body: null, name: null })))
      .text,
    /a\/b · v2/,
  );
});

test('refuse ambiguous repositories before making any network request', async () => {
  let calls = 0;
  for (const repo of [
    'https://github.com/a/b',
    'a/b?key=x',
    'a/b/c',
    'a/..',
    './c',
    'a/.',
    'a/b.git',
    'a/b#',
    'a/b\n',
    'a/🐈',
    'a/',
  ]) {
    assert.equal(validRepo(repo), false, repo);
    await assert.rejects(
      latestRelease(repo, async () => {
        calls++;
        return Response.json(stable);
      }),
    );
  }
  assert.equal(calls, 0);
});

test('report missing, throttled, failed and malformed responses without a preview', async () => {
  for (const status of [404, 403, 429, 500])
    await assert.rejects(latestRelease('a/b', async () => new Response(null, { status })));
  for (const override of [
    { draft: true },
    { prerelease: true },
    { body: [] },
    { tag_name: '' },
    { body: 'a'.repeat(maxBytes) },
  ])
    await assert.rejects(
      latestRelease('a/b', async () => Response.json({ ...stable, ...override })),
    );
  await assert.rejects(latestRelease('a/b', async () => new Response('not json')));
  await assert.rejects(
    latestRelease('a/b', async () => {
      throw Error('offline');
    }),
    /erreichbar/,
  );
});
