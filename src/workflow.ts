import { snapshot, validSteps } from './bindings.ts';
import { actions, type Step } from './actions.ts';
export { validStep, type Step, type StepKind } from './actions.ts';
export type Template = { id: string; name: string; steps: Step[] };
export type Ticket = { key: string; title: string; source?: string; repo?: string };
export type Run = {
  id: string;
  title: string;
  ticket?: Ticket;
  branch: string;
  branches?: Record<string, string>;
  paths: string[];
  editor: 'code' | 'idea';
  workflow: Template;
  cursor: number;
  notes: string;
  form?: import('./handoff.ts').FormDraft;
  revision?: import('./approval.ts').Revision;
  outputs?: Record<string, string>;
  checked?: Record<string, string>;
  message: string;
  events: string[];
  example?: boolean;
  workspaceId?: string;
  layout?: import('./state.ts').Widget[];
};
export const templates: Template[] = [
  {
    id: 'dev',
    name: 'Feature entwickeln',
    steps: (['prepare', 'editor', 'manual', 'check', 'review'] as const).map((kind) => ({
      kind,
      label: kind === 'manual' ? 'Entwicklung' : actions[kind].label,
    })),
  },
  {
    id: 'review',
    name: 'Änderungen prüfen',
    steps: [
      { kind: 'manual', label: 'Code durchsehen' },
      { kind: 'check', label: 'Git-Diffs prüfen' },
      { kind: 'review', label: 'Commit vorbereiten' },
    ],
  },
  {
    id: 'meeting',
    name: 'Besprechung vorbereiten',
    steps: [
      { kind: 'write', label: 'Themen und offene Fragen sammeln' },
      { kind: 'manual', label: 'Agenda prüfen' },
      { kind: 'copy', label: 'Agenda für die Einladung kopieren' },
    ],
  },
  {
    id: 'update',
    name: 'Wochenupdate freigeben',
    steps: [
      { id: 'collect', kind: 'write', label: 'Ergebnisse sammeln' },
      {
        id: 'draft',
        kind: 'format',
        source: 'collect',
        label: 'Update strukturieren',
        pattern: '# {{titel}}\n\n## Ergebnisse\n\n{{text}}',
      },
      { id: 'confirm', kind: 'approve', source: 'draft', label: 'Wochenupdate prüfen' },
      {
        id: 'file',
        kind: 'export',
        source: 'confirm',
        label: 'Freigegebene Fassung sichern',
        filename: 'Wochenupdate.md',
      },
    ],
  },
  {
    id: 'handoff',
    name: 'Übergabe planen',
    steps: [
      { kind: 'manual', label: 'Aktuellen Stand prüfen' },
      { kind: 'write', label: 'Ergebnisse und nächste Schritte festhalten' },
      { kind: 'copy', label: 'Übergabe in die Zwischenablage kopieren' },
    ],
  },
  {
    id: 'minutes',
    name: 'Besprechungsprotokoll',
    steps: [
      { kind: 'write', label: 'Ergebnisse und Aufgaben sammeln' },
      {
        kind: 'format',
        label: 'Protokoll formatieren',
        pattern: '# {{titel}}\n\n## Ergebnisse und Aufgaben\n\n{{notizen}}',
      },
      { kind: 'manual', label: 'Protokoll gegenlesen' },
      { kind: 'export', label: 'Protokoll als Markdown sichern', filename: 'Protokoll.md' },
    ],
  },
  {
    id: 'briefing',
    name: 'Briefing per E-Mail',
    steps: [
      { id: 'document', kind: 'import', label: 'Briefing einlesen' },
      { id: 'reviewed', kind: 'approve', source: 'document', label: 'Nachricht prüfen' },
      {
        id: 'draft',
        kind: 'mail',
        source: 'reviewed',
        label: 'E-Mail vorbereiten',
        subject: '',
        recipient: '',
      },
    ],
  },
  {
    id: 'agenda',
    name: 'Termin mit Agenda',
    steps: [
      { id: 'topics', kind: 'write', label: 'Tagesordnung sammeln' },
      { id: 'agenda', kind: 'approve', source: 'topics', label: 'Agenda freigeben' },
      {
        id: 'event',
        kind: 'calendar',
        source: 'agenda',
        label: 'Termin planen',
        minutes: '45',
        place: '',
      },
    ],
  },
  {
    id: 'followup',
    name: 'Besprechung nachbereiten',
    steps: [
      { id: 'decisions', kind: 'write', label: 'Ergebnisse und Aufgaben sammeln' },
      {
        id: 'summary',
        kind: 'format',
        source: 'decisions',
        label: 'Zusammenfassung vorbereiten',
        pattern: 'Ergebnisse · {{titel}}\n\n{{text}}',
        automatic: true,
      },
      { id: 'reviewed', kind: 'approve', source: 'summary', label: 'Zusammenfassung prüfen' },
      {
        id: 'draft',
        kind: 'mail',
        source: 'reviewed',
        label: 'Team informieren',
        subject: '',
        recipient: '',
      },
      {
        id: 'event',
        kind: 'calendar',
        source: 'reviewed',
        label: 'Folgetermin planen',
        minutes: '30',
        place: '',
      },
    ],
  },
  {
    id: 'release',
    name: 'Release-Notizen aufbereiten',
    steps: [
      { id: 'release', kind: 'release', label: 'Stabiles Release abrufen', repository: '' },
      {
        id: 'reviewed',
        kind: 'approve',
        source: 'release',
        label: 'Änderungen für das Team aufbereiten',
      },
      {
        id: 'file',
        kind: 'export',
        source: 'reviewed',
        label: 'Release-Notizen sichern',
        filename: 'Release.md',
      },
    ],
  },
  {
    id: 'timebook',
    name: 'Zeiterfassung vorbereiten',
    steps: [
      { kind: 'report', label: 'Eigene Commits nach Tagen gruppieren' },
      { kind: 'manual', label: 'Tagesentwürfe prüfen' },
      { kind: 'copy', label: 'Für die Zeiterfassung kopieren' },
    ],
  },
];

export function startPersonal(workflow: Template, title: string, notes = ''): Run {
  if (!validSteps(workflow.steps) || isDevelopment(workflow))
    throw Error('Bitte die Workflow-Schritte prüfen.');
  return {
    id: crypto.randomUUID(),
    title: title.trim() || workflow.name,
    workflow: snapshot(workflow),
    notes,
    cursor: 0,
    events: ['Workflow gestartet'],
    paths: [],
    branch: '',
    message: '',
    editor: 'code',
  };
}

export function isDevelopment(template: Template) {
  return template.steps.some((step) => actions[step.kind].context !== 'personal');
}

export function parseTicket(input: string): Ticket {
  const source = input.trim();
  if (!source) throw new Error('Ticket oder Aufgabe fehlt.');
  const issue = source.match(
    /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)\/issues\/([1-9]\d*)\/?(?:[?#][^\s]*)?$/i,
  );
  if (issue && !['.', '..'].includes(issue[2])) {
    const [, owner, repo, id] = issue;
    return {
      key: '#' + id,
      repo: owner + '/' + repo,
      title: repo + ' · Issue #' + id,
      source: 'https://github.com/' + owner + '/' + repo + '/issues/' + id,
    };
  }
  const jira = source.match(/^https:\/\/[^\s/]+\/browse\/([a-z][a-z\d_]*-\d+)\/?(?:[?#].*)?$/i);
  if (jira) return { key: jira[1].toUpperCase(), title: jira[1].toUpperCase() };
  if (/^https?:\/\//i.test(source))
    throw new Error('GitHub-Issue, Jira-Link mit /browse/ oder Tickettext einfügen.');
  const match = source.match(/^([a-z][a-z\d_]*-\d+)\b[\s:–-]*/i);
  return {
    key: match?.[1].toUpperCase() ?? 'TASK',
    title: source.slice(match?.[0].length ?? 0).trim() || source,
  };
}
export function suggestBranch(ticket: Ticket) {
  const slug = ticket.title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 52)
    .replace(/^-|-$/g, '');
  const key = ticket.key === 'TASK' ? '' : ticket.key.replace('#', 'issue-');
  return 'feature/' + ([key, slug].filter(Boolean).join('-') || 'task').slice(0, 100);
}
export function validBranch(s: string) {
  return (
    s.length <= 120 &&
    /^[a-z0-9_][a-z0-9_./-]*$/i.test(s) &&
    !s.includes('..') &&
    s
      .split('/')
      .every(
        (part) => part && !part.startsWith('.') && !part.endsWith('.') && !part.endsWith('.lock'),
      )
  );
}
export function requiresRepo(template: Template) {
  return template.steps.some((s) => actions[s.kind].context === 'repository');
}
export function startRun(
  ticket: Ticket,
  workflow: Template,
  paths: string[],
  branch: string | Record<string, string>,
  editor: Run['editor'] = 'code',
): Run & { ticket: Ticket } {
  if (!ticket.title.trim() || !validSteps(workflow.steps))
    throw Error('Aufgabe und Workflow prüfen.');
  // Imported refs come directly from Git. They are only compared, never created.
  const usable =
    typeof branch === 'string'
      ? validBranch(branch)
      : !workflow.steps.some((s) => s.kind === 'prepare') &&
        paths.every((p) => Object.hasOwn(branch, p) && branch[p]);
  if (requiresRepo(workflow) && (!paths.length || !usable))
    throw Error('Bitte Repo auswählen und gültigen Branch angeben.');
  return {
    id: crypto.randomUUID(),
    title: ticket.title,
    ticket: { ...ticket },
    workflow: snapshot(workflow),
    paths: [...new Set(paths)],
    editor,
    branch: typeof branch === 'string' ? branch : '',
    ...(typeof branch === 'string' ? {} : { branches: { ...branch } }),
    cursor: 0,
    notes: '',
    events: ['Workflow gestartet'],
    message:
      'feat: ' +
      ticket.title.split('\n')[0] +
      (ticket.key === 'TASK' ? '' : ' (' + ticket.key + ')'),
  };
}
export function complete(run: Run, details?: string): Run {
  const step = run.workflow.steps[run.cursor];
  if (!step || step.kind === 'approve') return run;
  return { ...run, cursor: run.cursor + 1, events: [...run.events, details ?? step.label] };
}
export function move<T>(items: T[], from: number, to: number): T[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length
  )
    return items;
  const result = [...items];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
export function shortName(path: string) {
  return path.split(/[\\/]/).at(-1) || path;
}

export function matchRepo(paths: string[], ticket: Ticket) {
  const slug = ticket.repo?.split('/')[1].toLowerCase();
  const found = paths.filter((path) => shortName(path).toLowerCase() === slug);
  return found.length === 1 ? found : [];
}
