import test from 'node:test';
import assert from 'node:assert/strict';
import { webUrl, openLink } from '../src/links.ts';

test('workspace shortcuts accept HTTPS and preserve paths without granting local access', async () => {
  assert.equal(
    webUrl('https://calendar.example.org/Team West?q=abc'),
    'https://calendar.example.org/Team%20West?q=abc',
  );
  for (const input of [
    'javascript:void(0)',
    'http://example.org',
    'file:///tmp/test',
    'https://user@example.org',
    '//example.org',
    '',
  ]) {
    assert.equal(webUrl(input), undefined);
    await assert.rejects(openLink(input), /HTTPS/);
  }
});
