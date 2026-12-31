import { actionDescription, actions, apps } from './actions.ts';
import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Play,
  ArrowRight,
  Copy,
  CircleCheck,
  FileCheck2,
} from 'lucide-react';
import { symbols } from './symbols.ts';
import { inputText, sourceName } from './bindings.ts';
import { executeStep, formatPreview } from './execute.ts';
import { complete, shortName, type Run, type Step } from './workflow.ts';
import { desktop, type Plan } from './adapters.ts';
import { branchConflict, checkState, type Readings } from './repositories.ts';

export function CopyButton({ text }: { text: string }) {
  const [state, set] = useState('');
  return (
    <button
      aria-label="Kopieren"
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set('Kopiert');
        } catch {
          set('Bitte manuell kopieren');
        }
        setTimeout(() => set(''), 2000);
      }}
    >
      <Copy />
      {state}
    </button>
  );
}
export function Execution({
  run,
  readings,
  pending,
  refresh,
  update,
  busy,
  setBusy,
}: {
  run: Run;
  readings: Readings;
  pending: boolean;
  refresh: () => void;
  update: (changes: Partial<Run>) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const [plan, setPlan] = useState<Plan>();
  const steps = run.workflow.steps;
  const current = steps[run.cursor];
  const [error, setError] = useState('');
  const [results, setResults] = useState<string[]>([]);
  const editor = run.editor === 'code' ? 'VS Code' : 'IntelliJ IDEA';
  const blockedEditor = current?.kind === 'editor' && (pending || !!branchConflict(run, readings));
  const verification = checkState(run, readings);
  const needsCheck = verification === 'stale' || verification === 'unknown';
  const checkLabel = pending
    ? 'Wird abgeglichen …'
    : verification === 'stale'
      ? 'Veraltet'
      : 'Stand ungeprüft';
  function stepInfo({ kind, label }: Step, index: number) {
    if (index < run.cursor) {
      if (kind === 'manual') return 'Manuell bestätigt';
      if (kind === 'approve') return 'Freigegeben';
      if (kind === 'web') return 'Link aufgerufen';
      return 'Erledigt';
    }
    if (kind === 'editor') return editor;
    if (kind === 'prepare') return run.paths.length + ' Repos';
    if (kind === 'check') return 'Git · Lokal';
    const action = actions[kind];
    return label === action.label ? apps[action.app].name : action.label;
  }

  function advance(message?: string) {
    const next = complete(run, message);
    update({ cursor: next.cursor, events: next.events });
  }
  async function execute(recheck = false) {
    if ((!current && !recheck) || busy || (!recheck && current.kind === 'report')) return;
    setBusy(true);
    setError('');
    setResults([]);
    try {
      const result = await executeStep(run, { plan, recheck });
      if (result.status === 'cancelled') return;
      if (result.status === 'prepared') {
        setPlan(result.plan);
        return;
      }
      if (result.status === 'failed') {
        setPlan(undefined);
        setError(result.error);
        setResults(result.feedback);
      }
      update(result.changes);
    } finally {
      setBusy(false);
      refresh();
    }
  }
  return (
    <aside className="execution">
      <div className="between">
        <h3>Workflow</h3>
        <span className="counter">
          {run.cursor} / {steps.length}
        </span>
      </div>
      <p className="muted">{run.workflow.name}</p>
      <ol>
        {steps.map(({ kind, label }, i) => {
          const Icon = symbols[kind];
          const obsolete = kind === 'check' && i < run.cursor && needsCheck;
          return (
            <li
              key={i}
              className={
                obsolete ? 'obsolete' : i === run.cursor ? 'active' : i < run.cursor ? 'done' : ''
              }
            >
              <span>{obsolete ? <AlertTriangle /> : i < run.cursor ? <Check /> : <Icon />}</span>
              <div>
                <strong>{label}</strong>
                <small>{obsolete ? checkLabel : stepInfo(steps[i], i)}</small>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="action">
        {needsCheck && !pending && current?.kind !== 'check' && (
          <div className="check-warning">
            <strong className="warn">Git-Prüfung · {checkLabel}</strong>
            <p>Vergleiche die lokalen Änderungen erneut, bevor du den Stand übernimmst.</p>
            <button className="full" disabled={busy} onClick={() => execute(true)}>
              <FileCheck2 />
              Diffs erneut prüfen
            </button>
          </div>
        )}
        {current ? (
          <>
            <small className="eyebrow">Aktueller Schritt</small>
            <h3>{current.label}</h3>
            <p>
              {current.automatic
                ? 'Für die automatische Vorlage fehlt Text. Ergänze die Notizen und bestätige das Ergebnis.'
                : actionDescription(current.kind, desktop)}
            </p>
            {actions[current.kind].textInput && current.kind !== 'approve' && (
              <small className="source-caption">Textquelle · {sourceName(steps, current)}</small>
            )}
            {(current.kind === 'export' || current.kind === 'copy') && (
              <pre className="action-preview" aria-label="Verwendeter Text">
                {inputText(run) || 'Noch kein Text'}
              </pre>
            )}
            {current.kind === 'format' && (
              <pre className="action-preview" aria-label="Vorschau der Notizen">
                {formatPreview(run)}
              </pre>
            )}
            {current.kind === 'export' && <code>{current.filename}</code>}
            {current.kind === 'web' && <code>{current.url}</code>}
            {current.kind === 'prepare' && plan && (
              <>
                {Object.entries(plan).map(([path, status]) => (
                  <p key={path} title={path}>
                    <b>{shortName(path)}</b>
                    <br />
                    {status.branch} · {status.head.slice(0, 7)}{' '}
                    {status.dirty ? ' · lokale Änderungen' : ''}
                  </p>
                ))}
                <code>→ {run.branch}</code>
              </>
            )}
            {current.kind === 'review' && (
              <>
                <textarea
                  aria-label="Commit-Vorschlag"
                  value={run.message}
                  onChange={(e) => update({ message: e.target.value })}
                />
                <CopyButton text={run.message} />
              </>
            )}
            {results.map((r, i) => (
              <small key={i}>{r}</small>
            ))}
            {current.kind !== 'report' && current.kind !== 'approve' && (
              <button
                className="primary full"
                disabled={busy || blockedEditor || (current.kind === 'review' && needsCheck)}
                onClick={() => execute()}
              >
                {current.kind === 'manual' ? <ArrowRight /> : <Play />}
                {busy
                  ? 'Läuft …'
                  : current.kind === 'prepare' && !plan
                    ? 'Basis prüfen'
                    : current.kind === 'export' && !desktop
                      ? 'Herunterladen'
                      : actions[current.kind].button}
              </button>
            )}
            {current.kind === 'editor' && (
              <button
                className="full"
                disabled={busy || blockedEditor}
                onClick={() => advance('IDE selbst geöffnet')}
              >
                Selbst geöffnet
              </button>
            )}
          </>
        ) : (
          <>
            <CircleCheck className="green" />
            <h3>Workflow abgeschlossen</h3>
            <p>Du findest diesen Durchlauf im Verlauf.</p>
          </>
        )}
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
      </div>
    </aside>
  );
}
