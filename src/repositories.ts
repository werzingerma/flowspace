import { startRun, shortName, type Run, type Ticket } from './workflow.ts';

export type Status = {
  head: string;
  branch: string;
  dirty: boolean;
  changes: number;
  fingerprint?: string | null;
};
export type Reading = { status: Status } | { error: string } | { locked: true };
export type Readings = Record<string, Reading>;

export function targetBranch(run: Run, path: string) {
  return run.branches?.[path] ?? run.branch;
}

export async function adoptTask(
  ticket: Ticket,
  paths: string[],
  editor: Run['editor'],
  read: (path: string) => Promise<Status>,
) {
  const branches: Record<string, string> = {};
  // Sequential reads keep trust dialogs separate. Only add the task after all reads succeed.
  for (const path of paths) {
    try {
      branches[path] = (await read(path)).branch;
    } catch (e) {
      throw Error(shortName(path) + ' · ' + String(e));
    }
  }
  const run = startRun(
    ticket,
    {
      id: 'existing',
      name: 'Laufende Arbeit',
      steps: [
        { kind: 'manual', label: 'Entwicklung fortsetzen' },
        { kind: 'check', label: 'Git-Diffs prüfen' },
        { kind: 'review', label: 'Commit vorbereiten' },
      ],
    },
    paths,
    branches,
    editor,
  );
  run.events = ['Aktive Branches übernommen · ' + paths.length + ' Repos'];
  return run;
}

export function hasPassedCheck(run: Run) {
  return run.workflow.steps.slice(0, run.cursor).some((s) => s.kind === 'check');
}

export function evidence(run: Run, readings: Readings, path: string) {
  const status = currentStatus(readings, path);
  const proof = run.checked?.[path];
  if (!status || !proof || !status.fingerprint) return 'unknown';
  return status.branch === targetBranch(run, path) && proof === status.fingerprint
    ? 'current'
    : 'stale';
}

export function checkState(run: Run, readings: Readings) {
  if (!hasPassedCheck(run)) return 'none';
  const states = run.paths.map((p) => evidence(run, readings, p));
  if (states.includes('stale')) return 'stale';
  return !states.length || states.includes('unknown') ? 'unknown' : 'current';
}

export function awaitingPreparation(run: Run) {
  const first = run.workflow.steps.findIndex((s) => s.kind === 'prepare');
  return first >= 0 && run.cursor <= first;
}

export async function readRepositories(
  paths: string[],
  read: (path: string) => Promise<Status | null>,
): Promise<Readings> {
  const entries = await Promise.all(
    paths.map(async (path): Promise<[string, Reading]> => {
      try {
        const status = await read(path);
        return [path, status ? { status } : { locked: true }];
      } catch (e) {
        return [path, { error: String(e) }];
      }
    }),
  );
  return Object.fromEntries(entries);
}

export function currentStatus(readings: Readings, path: string) {
  const entry = readings[path];
  return entry && 'status' in entry ? entry.status : undefined;
}
