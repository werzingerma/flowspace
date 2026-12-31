export type Appointment = {
  title: string;
  startsAt: string;
  minutes: string;
  place: string;
};

export function validDuration(value: string) {
  return /^[1-9]\d{0,3}$/.test(value) && Number(value) <= 1440;
}

export function validPlace(value: string) {
  return !/\p{Cc}/u.test(value);
}

function localTime(date: Date) {
  const pair = (x: number) => String(x).padStart(2, '0');
  return (
    date.getFullYear() +
    '-' +
    pair(date.getMonth() + 1) +
    '-' +
    pair(date.getDate()) +
    'T' +
    pair(date.getHours()) +
    ':' +
    pair(date.getMinutes())
  );
}

export function schedule({ title, startsAt, minutes, place }: Appointment) {
  if (!title.trim() || /\p{Cc}/u.test(title))
    throw Error('Bitte einen einzeiligen Titel eingeben.');
  if (!validPlace(place)) throw Error('Bitte den Ort in einer Zeile eingeben.');
  if (!validDuration(minutes)) throw Error('Dauer in ganzen Minuten von 1 bis 1440 angeben.');
  const from = new Date(startsAt);
  // A local time in a daylight-saving gap is silently normalized by Date.
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(startsAt) || localTime(from) !== startsAt)
    throw Error('Wähle ein gültiges Datum mit Uhrzeit in deiner Zeitzone.');
  const to = new Date(from.getTime() + Number(minutes) * 60000);
  if (to.getUTCFullYear() > 9999) throw Error('Terminende außerhalb des gültigen Zeitraums.');
  return { from, to };
}

function escapeText(text: string) {
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(text))
    throw Error('Entferne ungültige Steuerzeichen aus dem Text.');
  return text.replace(/[\\,;]/g, (c) => '\\' + c).replace(/\r\n?|\n/g, '\\n');
}

// RFC 5545 folds physical lines after at most 75 UTF-8 bytes, including
// the leading space on a continuation. Never split a Unicode code point.
function fold(line: string) {
  let result = '',
    bytes = 0;
  for (const char of line) {
    const code = char.codePointAt(0)!;
    const size = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

function utcStamp(date: Date) {
  return date.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
}

export function calendarFile(event: Appointment, description: string) {
  const { from, to } = schedule(event);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Flowspace//Calendar//DE',
    'BEGIN:VEVENT',
    'UID:' + crypto.randomUUID() + '@flowspace.local',
    'DTSTAMP:' + utcStamp(new Date()),
    'DTSTART:' + utcStamp(from),
    'DTEND:' + utcStamp(to),
    'SUMMARY:' + escapeText(event.title),
    ...(event.place ? ['LOCATION:' + escapeText(event.place)] : []),
    'DESCRIPTION:' + escapeText(description),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
