import { validForm } from './handoff.ts';
import { validRevision } from './approval.ts';
import { desktop, samplePaths } from './adapters.ts';
import { validStep, type Template, type Run } from './workflow.ts';

import { standalone, validOutputs, validSteps } from './bindings.ts';
import type { Step } from './actions.ts';
import { webUrl, type WebLink } from './links.ts';

export const panels = ['flows', 'running', 'memo', 'links', 'actions', 'tools', 'recent'] as const;
export type Panel = (typeof panels)[number];
export const colors = ['violet', 'mint', 'gold', 'sky', 'rose'] as const;
export type Workspace = {
  id: string;
  name: string;
  color: (typeof colors)[number];
  panels: Panel[];
  pinned: string[];
  pinnedActions: string[];
  links: WebLink[];
  memo: string;
};

export function createWorkspace(name: string, color: Workspace['color'] = 'violet'): Workspace {
  if (!name.trim()) throw Error('Name fehlt.');
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    color,
    panels: [],
    pinned: [],
    pinnedActions: [],
    links: [],
    memo: '',
  };
}

export const widgets = ['ticket', 'repos', 'notes', 'activity'] as const;
export type Widget = (typeof widgets)[number];
export type SavedAction = { id: string; step: Step };
export type Data = {
  savedActions: SavedAction[];
  runs: Run[];
  active: string;
  paths: string[];
  custom: Template[];
  layout: Widget[];
  spaces: Workspace[];
  currentSpace: string;
  resume: boolean;
};
const storageKey = 'flowspace.v6';

function actionName(step: Step) {
  return step.label.trim().toLocaleLowerCase('de');
}

export function nameTaken(saved: SavedAction[], step: Step, id?: string) {
  return saved.some((a) => a.id !== id && actionName(a.step) === actionName(step));
}

export function saveAction(saved: SavedAction[], step: Step, id?: string): SavedAction[] {
  if (!validStep(step) || nameTaken(saved, step, id)) throw Error('Name und Einstellungen prüfen.');
  const copy = { ...standalone(step), label: step.label.trim() };
  if (!id) return [...saved, { id: crypto.randomUUID(), step: copy }];
  if (!saved.some((a) => a.id === id)) throw Error('Aktion nicht gefunden.');
  return saved.map((a) => (a.id === id ? { id, step: copy } : a));
}

export function actionPlan({ id, step }: SavedAction): Template {
  return { id: 'action-' + id, name: step.label, steps: [{ ...step }] };
}

export function changeActions(data: Data, savedActions: SavedAction[]): Data {
  const available = new Set(savedActions.map((a) => a.id));
  return {
    ...data,
    savedActions,
    spaces: data.spaces.map((space) => ({
      ...space,
      pinnedActions: space.pinnedActions.filter((id) => available.has(id)),
    })),
  };
}

function validActions(saved: SavedAction[]) {
  return (
    Array.isArray(saved) &&
    saved.every(
      (a) =>
        a?.id &&
        validStep(a.step) &&
        a.step.id === undefined &&
        a.step.source === undefined &&
        a.step.automatic === undefined,
    ) &&
    uniqueStrings(saved.map((a) => a.id)) &&
    uniqueStrings(saved.map((a) => actionName(a.step)))
  );
}

export function removeWorkspace(data: Data, id: string): Data {
  return {
    ...data,
    spaces: data.spaces.filter((s) => s.id !== id),
    currentSpace: data.currentSpace === id ? '' : data.currentSpace,
    runs: data.runs.map((run) => {
      if (run.workspaceId !== id) return run;
      const copy = { ...run };
      delete copy.workspaceId;
      return copy;
    }),
  };
}

export function changeTemplates(data: Data, custom: Template[]): Data {
  const removed = data.custom
    .filter((t) => !custom.some((next) => next.id === t.id))
    .map((t) => t.id);
  return {
    ...data,
    custom,
    spaces: data.spaces.map((space) => ({
      ...space,
      pinned: space.pinned.filter((id) => !removed.includes(id)),
    })),
  };
}

function uniqueStrings(value: unknown): value is string[] {
  return stringList(value) && new Set(value).size === value.length;
}
function validSpace(space: Workspace) {
  return (
    typeof space.id === 'string' &&
    !!space.id &&
    typeof space.name === 'string' &&
    !!space.name.trim() &&
    colors.includes(space.color) &&
    uniqueStrings(space.panels) &&
    space.panels.every((p) => panels.includes(p)) &&
    uniqueStrings(space.pinned) &&
    uniqueStrings(space.pinnedActions) &&
    typeof space.memo === 'string' &&
    Array.isArray(space.links) &&
    space.links.every(
      (link) => typeof link.name === 'string' && typeof link.url === 'string' && !!webUrl(link.url),
    )
  );
}

export function initialData(): Data {
  return {
    runs: [],
    savedActions: [],
    active: '',
    spaces: [],
    currentSpace: '',
    resume: true,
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
    validSteps(template.steps)
  );
}

function validRun(run: Run) {
  if (
    !validTemplate(run.workflow) ||
    !validOutputs(run) ||
    !validRevision(run) ||
    !validForm(run) ||
    !stringList(run.paths) ||
    !stringList(run.events)
  )
    return false;
  if (!Number.isInteger(run.cursor) || run.cursor < 0 || run.cursor > run.workflow.steps.length)
    return false;
  if (
    ![run.id, run.branch, run.title, run.message, run.notes].every(
      (field) => typeof field === 'string',
    )
  )
    return false;
  if (
    run.ticket !== undefined &&
    (typeof run.ticket.key !== 'string' ||
      typeof run.ticket.title !== 'string' ||
      ![run.ticket.source, run.ticket.repo].every(
        (field) => field === undefined || typeof field === 'string',
      ))
  )
    return false;
  if (
    run.layout !== undefined &&
    (!uniqueStrings(run.layout) ||
      !run.layout.includes('notes') ||
      !run.layout.includes('activity') ||
      !run.layout.every((w) => widgets.includes(w)) ||
      (run.paths.length > 0 && !run.layout.includes('repos')))
  )
    return false;
  if (run.workspaceId !== undefined && typeof run.workspaceId !== 'string') return false;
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

// Upgrade in memory. Keep earlier snapshots intact for rollback.
export function load(storage?: Pick<Storage, 'getItem'>): { data: Data; error?: string } {
  try {
    const store = storage ?? localStorage;
    const current =
      store.getItem(storageKey) ?? store.getItem('flowspace.v5') ?? store.getItem('flowspace.v4');
    const recent = current ?? store.getItem('flowspace.v3');
    const raw = recent ?? store.getItem('flowspace.v1');
    if (raw === null) return { data: initialData() };
    const data: Data = JSON.parse(raw);
    if (recent === null) {
      data.spaces = [];
      data.currentSpace = '';
      data.resume = true;
      for (const run of data.runs) run.title = run.ticket!.title;
    }
    if (current === null) {
      data.savedActions = [];
      for (const space of data.spaces) space.pinnedActions = [];
    }
    if (
      !validActions(data.savedActions) ||
      !stringList(data.paths) ||
      !Array.isArray(data.spaces) ||
      !data.spaces.every(validSpace) ||
      !uniqueStrings(data.spaces.map((space) => space.id)) ||
      typeof data.resume !== 'boolean' ||
      typeof data.currentSpace !== 'string' ||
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
    if (!data.runs.some((run) => run.id === data.active && !run.example)) data.active = '';
    if (!data.spaces.some((space) => space.id === data.currentSpace)) data.currentSpace = '';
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
