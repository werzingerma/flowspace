import test from 'node:test';
import assert from 'node:assert/strict';
import { schedule, calendarFile } from '../src/calendar.ts';

const event = {
  title: 'Planung, Juni',
  place: 'Büro; West\\2',
  minutes: '45',
  startsAt: '2027-06-02T09:30',
};
test('local time is converted to UTC with the selected duration, including daylight saving changes', () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'Europe/Berlin';
    const summer = calendarFile(event, '');
    assert.match(summer, /DTSTART:20270602T073000Z\r\nDTEND:20270602T081500Z/);
    const winter = calendarFile({ ...event, startsAt: '2027-01-03T09:30' }, '');
    assert.match(winter, /DTSTART:20270103T083000Z/);
    assert.throws(() => schedule({ ...event, startsAt: '2027-03-28T02:30' }));
    const { from, to } = schedule({ ...event, startsAt: '2027-03-28T01:45' });
    assert.equal(to.getTime() - from.getTime(), 45 * 60000);
    assert.equal(to.getHours(), 3);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test('fold by UTF-8 bytes, escape literal separators and prevent extra event properties', () => {
  const text = '🚀 Ä'.repeat(60) + '\nEND:VEVENT\r\nATTENDEE:abc;def,ghi\\n';
  const file = calendarFile(event, text);
  assert.ok(file.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n'));
  assert.ok(file.includes('\r\n '));
  for (const line of file.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  const expanded = Buffer.from(file).toString().replaceAll('\r\n ', '');
  assert.ok(expanded.includes('SUMMARY:Planung\\, Juni\r\nLOCATION:Büro\\; West\\\\2\r\n'));
  assert.ok(
    expanded.includes(
      'DESCRIPTION:' + '🚀 Ä'.repeat(60) + '\\nEND:VEVENT\\nATTENDEE:abc\\;def\\,ghi\\\\n',
    ),
  );
  assert.equal(expanded.split('\r\nEND:VEVENT').length, 2);
  assert.doesNotMatch(expanded, /\r\nATTENDEE/);
  assert.match(expanded, /\r\nUID:[a-f0-9-]+@flowspace.local\r\n/);
});

test('reject invalid dates, line breaks and out-of-range durations before saving', () => {
  for (const startsAt of [
    '',
    'not a date',
    '2027-02-29T10:00',
    '2027-02-01T10:00Z',
    '2027-03-01T24:00',
  ])
    assert.throws(() => schedule({ ...event, startsAt }));
  for (const minutes of ['0', '5.2', '-1', '1e2', '1441'])
    assert.throws(() => schedule({ ...event, minutes }));
  assert.throws(() => schedule({ ...event, title: ' ' }));
  assert.throws(() => schedule({ ...event, place: '\rNEXT' }));
  assert.throws(() => calendarFile(event, 'a\0b'));
});
