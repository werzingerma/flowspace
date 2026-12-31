import { useState } from 'react';
import {
  Check,
  Play,
  ArrowRight,
  Copy,
  CircleCheck,
  GitBranch,
  MessageSquareCode,
  Monitor,
  FileCheck2,
  Pause,
  type LucideIcon,
} from 'lucide-react';
import { complete, shortName, type StepKind, type Run } from './workflow.ts';
import { inspect, perform, type Plan } from './adapters.ts';

export const symbols: Record<StepKind, LucideIcon> = {
  prepare: GitBranch,
  editor: Monitor,
  manual: Pause,
  check: FileCheck2,
  review: MessageSquareCode,
};
const actions: Record<StepKind, string> = {
  prepare: 'Branch erstellen',
  editor: 'IDE öffnen',
  manual: 'Weiter im Workflow',
  check: 'Diffs prüfen',
  review: 'Abschließen',
};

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
  update,
  busy,
  setBusy,
}: {
  run: Run;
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
  const info: Record<StepKind, string> = {
    prepare: 'Basis pro Repo prüfen. Bereits aktive Zielbranches werden weiterverwendet.',
    editor: editor + ' für die ausgewählten Ordner starten.',
    manual: 'Die Aufgabe bleibt hier, bis du sie fortsetzt.',
    check:
      'git diff --check für Index und Arbeitsverzeichnis. Unversionierte Dateien und CI-Prüfungen sind ausgenommen.',
    review: 'Text anpassen und in Git übernehmen. Commit und Push erfolgen manuell.',
  };
  function advance(message?: string) {
    const next = complete(run, message);
    update({ cursor: next.cursor, events: next.events });
  }
  async function execute() {
    if (!current || busy) return;
    setBusy(true);
    setError('');
    setResults([]);
    const feedback: string[] = [];
    try {
      if (current.kind === 'manual' || current.kind === 'review') {
        advance();
        return;
      }
      if (current.kind === 'prepare' && !plan) {
        const bases: Plan = {};
        for (const path of run.paths) bases[path] = await inspect(run, path);
        setPlan(bases);
        return;
      }
      for (const path of run.paths) {
        try {
          feedback.push(shortName(path) + ' · ' + (await perform(run, path, plan?.[path])));
        } catch (e) {
          throw Error(shortName(path) + ' · ' + String(e));
        }
      }
      advance(current.label + ' — ' + feedback.join(', '));
    } catch (e) {
      setPlan(undefined);
      setResults(feedback);
      setError(String(e));
      update({ events: [...run.events, ...feedback, 'Abgebrochen: ' + String(e)] });
    } finally {
      setBusy(false);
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
          return (
            <li key={i} className={i === run.cursor ? 'active' : i < run.cursor ? 'done' : ''}>
              <span>{i < run.cursor ? <Check /> : <Icon />}</span>
              <div>
                <strong>{label}</strong>
                <small>
                  {i < run.cursor
                    ? 'Erledigt'
                    : kind === 'manual'
                      ? 'Manueller Schritt'
                      : kind === 'editor'
                        ? editor
                        : kind === 'prepare'
                          ? run.paths.length + ' Repos'
                          : kind === 'check'
                            ? 'Git · Lokal'
                            : 'Vorschlag prüfen'}
                </small>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="action">
        {current ? (
          <>
            <small className="eyebrow">Aktueller Schritt</small>
            <h3>{current.label}</h3>
            <p>{info[current.kind]}</p>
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
            {error && (
              <p role="alert" className="warn">
                {error}
              </p>
            )}
            <button className="primary full" disabled={busy} onClick={execute}>
              {current.kind === 'manual' ? <ArrowRight /> : <Play />}
              {busy
                ? 'Läuft …'
                : current.kind === 'prepare' && !plan
                  ? 'Basis prüfen'
                  : actions[current.kind]}
            </button>
            {current.kind === 'editor' && (
              <button
                className="full"
                disabled={busy}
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
            <p>Die Aufgabe bleibt in deinem Workspace gespeichert.</p>
          </>
        )}
      </div>
    </aside>
  );
}
