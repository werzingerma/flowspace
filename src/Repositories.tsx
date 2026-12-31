import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  FolderGit2,
  GitBranch,
  RefreshCw,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import type { Run } from './workflow.ts';
import { shortName } from './workflow.ts';
import { inspect, observe, launchEditor } from './adapters.ts';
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
    if (!run?.paths.length) {
      setResult(undefined);
      return;
    }
    if (busy) return;
    let active = true;
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    void readRepositories(
      run.paths,
      (path) => observe(run, path),
      (path, entry) => {
        if (!active) return;
        setResult((previous) => ({
          key,
          values: { ...(previous?.key === key ? previous.values : {}), [path]: entry },
        }));
      },
    );
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
    };
  }, [key, busy]);
  const readings = result?.key === key ? result.values : {};
  const pending = !!run?.paths.some((path) => !Object.hasOwn(readings, path));
  return { readings, pending, refresh };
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
  const [feedback, setFeedback] = useState('');
  const editor = run.editor === 'code' ? 'VS Code' : 'IntelliJ IDEA';
  if (!run.paths.length) return <p>Keine Repositories benötigt.</p>;
  const preparing = awaitingPreparation(run);
  async function access(path: string, open = false) {
    setBusy(true);
    setFeedback('');
    try {
      if (open) setFeedback(shortName(path) + ' · ' + (await launchEditor(run, path)));
      else await inspect(run, path);
    } catch (e) {
      setFeedback(shortName(path) + ' · ' + String(e));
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
              {status && !mismatch && run.workflow.steps[run.cursor]?.kind === 'manual' && (
                <button
                  className="icon reopen"
                  title={editor + ' öffnen'}
                  aria-label={shortName(path) + ' in ' + editor + ' öffnen'}
                  disabled={busy}
                  onClick={() => access(path, true)}
                >
                  <ExternalLink />
                </button>
              )}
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
                  <code title="Aktiver Branch">{status.branch}</code>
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
              <button className="grant" disabled={busy} onClick={() => access(path)}>
                <ShieldCheck />
                Zugriff für diese Sitzung erlauben
              </button>
            ) : (
              <small>Noch nicht geprüft</small>
            )}
            {evidence(run, readings, path) === 'stale' && (
              <small className="warn">Diff-Prüfung veraltet</small>
            )}
            {run.branches && (!status || mismatch) && (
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
      {feedback && <small role="status">{feedback}</small>}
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
