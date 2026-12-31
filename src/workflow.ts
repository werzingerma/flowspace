export type StepKind = 'prepare' | 'editor' | 'manual' | 'check' | 'review';
export type Step = { kind: StepKind; label: string };
export type Template = { id: string; name: string; steps: Step[] };
export type Ticket = { key: string; title: string; source?: string; repo?: string };
export type Run = {
  id: string;
  ticket: Ticket;
  branch: string;
  branches?: Record<string, string>;
  paths: string[];
  editor: 'code' | 'idea';
  workflow: Template;
  cursor: number;
  notes: string;
  checked?: Record<string, string>;
  message: string;
  events: string[];
  example?: boolean;
  workspaceId?: string;
};
export const labels: Record<StepKind, string> = {
  prepare: 'Branch erstellen',
  editor: 'IDE öffnen',
  manual: 'Entwicklung',
  check: 'Git-Diffs prüfen',
  review: 'Commit vorbereiten',
};
export const templates: Template[] = [
  {
    id: 'dev',
    name: 'Ticket bearbeiten',
    steps: (['prepare', 'editor', 'manual', 'check', 'review'] as const).map((kind) => ({
      kind,
      label: labels[kind],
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
];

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
  return template.steps.some((s) => ['prepare', 'editor', 'check'].includes(s.kind));
}
export function startRun(
  ticket: Ticket,
  workflow: Template,
  paths: string[],
  branch: string | Record<string, string>,
  editor: Run['editor'] = 'code',
): Run {
  if (!ticket.title.trim() || !workflow.steps.length || workflow.steps.some((s) => !s.label.trim()))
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
    ticket: { ...ticket },
    workflow: structuredClone(workflow),
    paths: [...new Set(paths)],
    editor,
    branch: typeof branch === 'string' ? branch : '',
    ...(typeof branch === 'string' ? {} : { branches: { ...branch } }),
    cursor: 0,
    notes: '',
    events: ['Aufgabe angelegt'],
    message:
      'feat: ' +
      ticket.title.split('\n')[0] +
      (ticket.key === 'TASK' ? '' : ' (' + ticket.key + ')'),
  };
}
export function complete(run: Run, details?: string): Run {
  const step = run.workflow.steps[run.cursor];
  if (!step) return run;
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
