import test from 'node:test';
import assert from 'node:assert/strict';
import { mailLink, validRecipient } from '../src/mail.ts';

const mail = {
  recipient: 'team+ops@example.org',
  subject: 'Grüße & #1',
  body: 'A\nB\rC\r\nD &bcc=a@b.org? +%',
};
test('compose a plain-text draft with just subject and body and CRLF line breaks', () => {
  const link = mailLink(mail);
  assert.match(link, /^mailto:team%2Bops@example\.org\?subject=Gr%C3%BC%C3%9Fe%20%26%20%231&body=/);
  const fields = new URL(link).searchParams;
  assert.deepEqual([...fields.keys()], ['subject', 'body']);
  assert.equal(fields.get('body'), 'A\r\nB\r\nC\r\nD &bcc=a@b.org? +%');
  assert.match(mailLink({ ...mail, recipient: '' }), /^mailto:\?/);
});
test('reject header injection, malformed recipients and long or missing text', () => {
  for (const recipient of [
    'a@example.org?bcc=x',
    'a@example.org,b@example.org',
    'x%0D@a.de',
    '@example.org',
    'a@b',
    'a@b.de\n',
    'a..b@c.de',
    'a@b.de@example.org',
    'mailto:a@b.de',
  ]) {
    assert.equal(validRecipient(recipient), false, recipient);
    assert.throws(() => mailLink({ ...mail, recipient }));
  }
  for (const subject of ['', '\rBcc: surprise', 'Foo\nBar'])
    assert.throws(() => mailLink({ ...mail, subject }));
  for (const body of ['', ' \n', 'abc\0d', 'ä'.repeat(400)])
    assert.throws(() => mailLink({ ...mail, body }));
});
