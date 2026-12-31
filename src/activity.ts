export type Entry = { hash: string; timestamp: number; subject: string };
export type Day = { date: string; text: string; entries: Entry[] };
export function localDate(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}
export function range(start: string, end: string) {
  const a = new Date(start + 'T00:00:00');
  const b = new Date(end + 'T00:00:00');
  if (!Number.isFinite(a.getTime()) || !Number.isFinite(b.getTime()) || a > b)
    throw Error('Zeitraum prüfen.');
  b.setDate(b.getDate() + 1);
  return { from: a.getTime() / 1000, until: b.getTime() / 1000 };
}
export function group(entries: Entry[]): Day[] {
  const seen = new Set<string>();
  const days = new Map<string, Entry[]>();
  for (const entry of [...entries].sort((a, b) => b.timestamp - a.timestamp)) {
    if (seen.has(entry.hash)) continue;
    seen.add(entry.hash);
    const date = localDate(new Date(entry.timestamp * 1000));
    const bucket = days.get(date) ?? [];
    bucket.push(entry);
    days.set(date, bucket);
  }
  return [...days].map(([date, items]) => ({
    date,
    entries: items,
    text: [
      ...new Set(
        items
          .map((e) => e.subject.replace(/^[a-z]+(\([^)]*\))?!?:\s+/i, '').trim())
          .filter(Boolean),
      ),
    ].join(' · '),
  }));
}
