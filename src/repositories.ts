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

export function branchConflict(run: Run, readings: Readings) {
  if (awaitingPreparation(run)) return undefined;
  return run.paths.find((path) => {
    const status = currentStatus(readings, path);
    return status && status.branch !== targetBranch(run, path);
  });
}

export function resumeHint(run: Run, readings: Readings) {
  const conflict = branchConflict(run, readings);
  if (conflict) {
    const active = currentStatus(readings, conflict)!.branch;
    return (
      shortName(conflict) +
      ' · ' +
      active +
      ' ist aktiv. Prüfe deine Änderungen und wechsle in Git zu ' +
      targetBranch(run, conflict) +
      '.'
    );
  }
  const offline = run.paths.find((p) => readings[p] && 'error' in readings[p]);
  if (offline)
    return shortName(offline) + ' · Git-Status nicht verfügbar. Ordner prüfen und aktualisieren.';
  if (run.paths.some((p) => readings[p] && 'locked' in readings[p]))
    return 'Git-Status ungeprüft. Erlaube den Zugriff pro Repo für diese Sitzung.';
  if (checkState(run, readings) === 'stale')
    return 'Seit der letzten Prüfung hat sich der Git-Stand geändert. Prüfe die Diffs erneut.';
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
  onReading?: (path: string, value: Reading) => void,
): Promise<Readings> {
  const entries = await Promise.all(
    paths.map(async (path): Promise<[string, Reading]> => {
      let entry: Reading;
      try {
        const status = await read(path);
        entry = status ? { status } : { locked: true };
      } catch (e) {
        entry = { error: String(e) };
      }
      onReading?.(path, entry);
      return [path, entry];
    }),
  );
  return Object.fromEntries(entries);
}

export function currentStatus(readings: Readings, path: string) {
  const entry = readings[path];
  return entry && 'status' in entry ? entry.status : undefined;
}
