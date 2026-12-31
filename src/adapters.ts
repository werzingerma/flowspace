import { invoke, isTauri } from '@tauri-apps/api/core';
import type { Run, Ticket } from './workflow.ts';
import { awaitingPreparation, targetBranch, type Status } from './repositories.ts';

export const desktop = isTauri();
export const samplePaths = ['demo/backend-service', 'demo/frontend-app', 'demo/auth-library'];

export type Plan = Record<string, Status>;

export function pickRepo() {
  return invoke<string | null>('pick_repo');
}
export async function existingStatus(path: string) {
  if (desktop) return invoke<Status>('inspect', { path });
  const branch = path === samplePaths[0] ? 'feature/api' : 'feature/ui';
  return { head: '36c2e67', branch, changes: 0, dirty: false };
}
export async function observe(run: Run, path: string) {
  if (run.example || !desktop) return inspect(run, path);
  return invoke<Status | null>('observe', { path, withCheck: !!run.checked });
}
export async function inspect(run: Run, path: string) {
  if (run.example || !desktop) {
    const branch = awaitingPreparation(run) ? 'main' : targetBranch(run, path);
    const changes = run.example && path === run.paths[0] ? 2 : 0;
    return { head: '36c2e67', branch, dirty: changes > 0, changes, fingerprint: 'simulation' };
  }
  return invoke<Status>('inspect', { path });
}
export async function checkDiffs(run: Run, path: string) {
  if (run.example || !desktop) return 'simulation';
  return invoke<string>('check', { path, branch: targetBranch(run, path) });
}
export async function launchEditor(run: Run, path: string) {
  if (run.example || !desktop) return 'Simuliert';
  await invoke('open_editor', { path, editor: run.editor, branch: targetBranch(run, path) });
  return 'Editor gestartet';
}

export async function perform(run: Run, path: string, state?: Status) {
  const kind = run.workflow.steps[run.cursor].kind;
  if (run.example || !desktop) return 'Simuliert';
  const branch = targetBranch(run, path);
  if (kind === 'prepare' && state) {
    const next = await invoke<Status>('prepare', {
      path,
      branch,
      base: state.branch,
      head: state.head,
    });
    return 'Aktiv: ' + next.branch;
  }
  if (kind === 'editor') return launchEditor(run, path);
  throw Error('Bitte zuerst die Basis prüfen.');
}
export async function lookup(ticket: Ticket): Promise<string> {
  if (!ticket.repo || !ticket.source || !/^#\d+$/.test(ticket.key))
    throw Error('GitHub-Issue fehlt.');
  const response = await fetch(
    'https://api.github.com/repos/' + ticket.repo + '/issues/' + ticket.key.slice(1),
    {
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok)
    throw Error(
      'Öffentliches Issue nicht abrufbar (' + response.status + '). Titel manuell eingeben.',
    );
  const data = await response.json();
  if (typeof data.title !== 'string' || data.pull_request)
    throw Error('Kein GitHub-Issue gefunden.');
  return data.title;
}

export async function exportNotes(
  filename: string,
  notes: string,
): Promise<'saved' | 'download' | 'cancelled'> {
  if (desktop) {
    const saved = await invoke<boolean>('export_notes', { filename, notes });
    return saved ? 'saved' : 'cancelled';
  }
  return download(filename, notes, 'text/plain');
}
export async function exportCalendar(content: string): Promise<'saved' | 'download' | 'cancelled'> {
  if (desktop)
    return (await invoke<boolean>('export_calendar', { content })) ? 'saved' : 'cancelled';
  return download('Termin.ics', content, 'text/calendar');
}

function download(filename: string, notes: string, mime: string): 'download' {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([notes], { type: mime + ';charset=utf-8' }));
  try {
    link.href = url;
    link.download = filename;
    link.click();
    return 'download';
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
