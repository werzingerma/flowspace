import type { Run } from './workflow.ts';

export type Status = { head: string; branch: string; dirty: boolean; changes: number };
export type Reading = { status: Status } | { error: string } | { locked: true };
export type Readings = Record<string, Reading>;

export function targetBranch(run: Run, _path: string) {
  return run.branch;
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
