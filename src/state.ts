import { desktop, samplePaths } from './adapters.ts';
import { parseTicket, startRun, templates, type Template, type Run } from './workflow.ts';

export const widgets = ['ticket', 'repos', 'notes', 'activity'] as const;
export type Widget = (typeof widgets)[number];
export type Data = {
  runs: Run[];
  active: string;
  paths: string[];
  custom: Template[];
  layout: Widget[];
};
const storageKey = 'flowspace.v1';
export function example(): Run {
  const t = parseTicket('PROJ-142 Token-Refresh implementieren');
  const run = startRun(
    t,
    templates[0],
    samplePaths.slice(0, 2),
    'feature/PROJ-142-token-refresh',
    'idea',
  );
  return {
    ...run,
    example: true,
    cursor: 2,
    notes: 'Token bei Ablauf erneuern.\nFehlerfall mit abgelaufener Sitzung testen.',
    events: ['Aufgabe angelegt', '2 Repositories vorbereitet', 'IntelliJ IDEA geöffnet'],
  };
}
export function initialData(): Data {
  const run = example();
  return {
    runs: [run],
    active: run.id,
    paths: desktop ? [] : samplePaths,
    layout: [...widgets],
    custom: [],
  };
}
export function load(): { data: Data; error?: string } {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { data: initialData() };
    const data: Data = JSON.parse(raw);
    if (
      ![data.runs, data.paths, data.layout, data.custom].every(Array.isArray) ||
      !widgets.every((w) => data.layout.includes(w)) ||
      data.runs.some((run) => !Array.isArray(run.workflow?.steps) || !run.ticket)
    )
      throw Error();
    return { data };
  } catch {
    return {
      data: initialData(),
      error:
        'Lokale Daten nicht lesbar. Sitzung ist temporär. Bestehende Daten bleiben unverändert.',
    };
  }
}
export function save(data: Data) {
  localStorage.setItem(storageKey, JSON.stringify(data));
}
