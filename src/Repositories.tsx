import { useEffect, useState } from 'react';
import { AlertTriangle, FolderGit2, GitBranch, RefreshCw, ShieldCheck } from 'lucide-react';
import type { Run } from './workflow.ts';
import { shortName } from './workflow.ts';
import { inspect, observe } from './adapters.ts';
import {
  awaitingPreparation,
  evidence,
  currentStatus,
  readRepositories,
  targetBranch,
  type Readings,
} from './repositories.ts';
import { CopyButton } from './Execution.tsx';

export function useRepositories(run: Run | undefined, busy: boolean) {
  const [generation, bump] = useState(0);
  const [result, setResult] = useState<{ key: string; values: Readings }>();
  const refresh = () => bump((n) => n + 1);
  const key = run ? JSON.stringify([run.id, run.cursor, run.checked, generation]) : '';
  useEffect(() => {
    if (!run?.paths.length || busy) return;
    let active = true;
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    readRepositories(run.paths, (path) => observe(run, path)).then((values) => {
      if (active) setResult({ key, values });
    });
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
    };
  }, [key, busy]);
  const pending = !!run?.paths.length && result?.key !== key;
  return { readings: pending ? {} : (result?.values ?? {}), pending, refresh };
}

export function Repositories({
  run,
  readings,
  pending,
  busy,
  setBusy,
  refresh,
}: {
  run: Run;
  readings: Readings;
  pending: boolean;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  refresh: () => void;
}) {
  const [denied, setDenied] = useState('');
  if (!run.paths.length) return <p>Keine Repositories benötigt.</p>;
  const preparing = awaitingPreparation(run);
  async function allow(path: string) {
    setBusy(true);
    setDenied('');
    try {
      await inspect(run, path);
    } catch (e) {
      setDenied(shortName(path) + ' · ' + String(e));
    } finally {
      setBusy(false);
      refresh();
    }
  }
  return (
    <>
      <div className="repo-tools between">
        <small aria-live="polite">{pending ? 'Git-Status wird geladen …' : 'Lokaler Stand'}</small>
        <button
          className="icon"
          aria-label="Git-Status aktualisieren"
          disabled={busy || pending}
          onClick={refresh}
        >
          <RefreshCw />
          Aktualisieren
        </button>
      </div>
      {run.paths.map((path) => {
        const status = currentStatus(readings, path);
        const entry = readings[path];
        const target = targetBranch(run, path);
        const mismatch = status && status.branch !== target;
        return (
          <div key={path} className="repo-row">
            <div className="path" title={path}>
              <FolderGit2 />
              <strong>{shortName(path)}</strong>
              {status && (
                <small className="repo-count">
                  {status.dirty ? status.changes + ' lokal geändert' : 'Unverändert'}
                </small>
              )}
            </div>
            {status ? (
              <>
                <div className={'repo-ref ' + (mismatch ? (preparing ? '' : 'warn') : 'green')}>
                  <GitBranch />
                  <code>{status.branch}</code>
                  <small title={status.head}>{status.head.slice(0, 7)}</small>
                </div>
                {mismatch && !preparing && (
                  <small className="repo-alert warn">
                    <AlertTriangle />
                    Anderer Branch aktiv
                  </small>
                )}
              </>
            ) : entry && 'error' in entry ? (
              <small className="warn">{entry.error}</small>
            ) : entry && 'locked' in entry ? (
              <button className="grant" disabled={busy} onClick={() => allow(path)}>
                <ShieldCheck />
                Zugriff für diese Sitzung erlauben
              </button>
            ) : (
              <small>Noch nicht geprüft</small>
            )}
            {evidence(run, readings, path) === 'stale' && (
              <small className="warn">Diff-Prüfung veraltet</small>
            )}
            {run.branches && (
              <div className="repo-target between">
                <small>
                  Zielbranch · <code>{target}</code>
                </small>
                <CopyButton text={target} />
              </div>
            )}
          </div>
        );
      })}
      {denied && (
        <small role="alert" className="warn">
          {denied}
        </small>
      )}
      {!run.branches && (
        <div className="code">
          <span>Zielbranch</span>
          <code>{run.branch}</code>
          <CopyButton text={run.branch} />
        </div>
      )}
    </>
  );
}
