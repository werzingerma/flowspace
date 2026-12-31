import { desktop, samplePaths } from './adapters.ts';
import { labels, parseTicket, startRun, templates, type Template, type Run } from './workflow.ts';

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
function stringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function validTemplate(template: Template) {
  return (
    typeof template.id === 'string' &&
    typeof template.name === 'string' &&
    Array.isArray(template.steps) &&
    template.steps.length > 0 &&
    template.steps.every(
      (step) => Object.hasOwn(labels, step.kind) && typeof step.label === 'string',
    )
  );
}

function validRun(run: Run) {
  if (!validTemplate(run.workflow) || !stringList(run.paths) || !stringList(run.events))
    return false;
  if (!Number.isInteger(run.cursor) || run.cursor < 0 || run.cursor > run.workflow.steps.length)
    return false;
  if (
    ![run.id, run.branch, run.ticket.key, run.ticket.title, run.message, run.notes].every(
      (field) => typeof field === 'string',
    )
  )
    return false;
  if (
    ![run.ticket.source, run.ticket.repo].every(
      (field) => field === undefined || typeof field === 'string',
    )
  )
    return false;
  if (run.editor !== 'code' && run.editor !== 'idea') return false;
  if (run.example !== undefined && typeof run.example !== 'boolean') return false;
  if (run.branches && run.workflow.steps.some((step) => step.kind === 'prepare')) return false;
  return [run.branches, run.checked].every(
    (map) =>
      map === undefined ||
      (map &&
        typeof map === 'object' &&
        run.paths.every(
          (path) => Object.hasOwn(map, path) && typeof map[path] === 'string' && map[path].length,
        )),
  );
}

// Keep the original key. A v0.1 run has one target and no evidence for earlier checks.
export function load(storage?: Pick<Storage, 'getItem'>): { data: Data; error?: string } {
  try {
    const raw = (storage ?? localStorage).getItem(storageKey);
    if (!raw) return { data: initialData() };
    const data: Data = JSON.parse(raw);
    if (
      !stringList(data.paths) ||
      !Array.isArray(data.runs) ||
      !Array.isArray(data.custom) ||
      !Array.isArray(data.layout) ||
      data.layout.length !== widgets.length ||
      !widgets.every((w) => data.layout.includes(w)) ||
      !data.custom.every(validTemplate) ||
      !data.runs.every(validRun) ||
      new Set(data.runs.map((run) => run.id)).size !== data.runs.length
    )
      throw Error();
    if (!data.runs.some((run) => run.id === data.active)) data.active = data.runs[0]?.id ?? '';
    return { data };
  } catch {
    return {
      data: initialData(),
      error:
        'Lokale Daten nicht lesbar. Sitzung ist temporär. Bestehende Daten bleiben unverändert.',
    };
  }
}
export function save(data: Data, storage: Pick<Storage, 'setItem'> = localStorage) {
  storage.setItem(storageKey, JSON.stringify(data));
}
