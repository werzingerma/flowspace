import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Play,
  ArrowRight,
  Copy,
  CircleCheck,
  GitBranch,
  MessageSquareCode,
  Monitor,
  FileCheck2,
  CalendarDays,
  Pause,
  Globe,
  NotebookPen,
  ClipboardCopy,
  type LucideIcon,
} from 'lucide-react';
import { openLink } from './links.ts';
import { complete, labels, shortName, type StepKind, type Run } from './workflow.ts';
import { inspect, perform, observe, checkDiffs, type Plan } from './adapters.ts';
import { branchConflict, checkState, readRepositories, type Readings } from './repositories.ts';

export const symbols: Record<StepKind, LucideIcon> = {
  write: NotebookPen,
  web: Globe,
  copy: ClipboardCopy,
  report: CalendarDays,
  prepare: GitBranch,
  editor: Monitor,
  manual: Pause,
  check: FileCheck2,
  review: MessageSquareCode,
};
const actions: Record<StepKind, string> = {
  write: 'Notizen übernehmen',
  copy: 'In Zwischenablage kopieren',
  web: 'Im Browser öffnen',
  report: 'Tagesentwürfe übernehmen',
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
  const info: Record<StepKind, string> = {
    report:
      'Wähle Zeitraum und Repositories aus. Übernimm die bearbeiteten Tagesentwürfe in deine Notizen.',
    prepare: 'Basis pro Repo prüfen. Bereits aktive Zielbranches werden weiterverwendet.',
    editor: editor + ' für die ausgewählten Ordner starten.',
    manual: 'Bestätige diesen Schritt, wenn du fertig bist.',
    write: 'Ergänze deine Notizen im Workspace. Sie bleiben für die nächsten Schritte erhalten.',
    copy: 'Kopiert deine aktuellen Notizen. Du kannst sie danach in eine andere App einfügen.',
    web: 'Öffnet den Link im Standardbrowser. In der Web-App arbeitest du selbst weiter.',
    check:
      'git diff --check für Index und Arbeitsverzeichnis. Unversionierte Dateien und CI-Prüfungen sind ausgenommen.',
    review: 'Text anpassen und in Git übernehmen. Commit und Push erfolgen manuell.',
  };
  function advance(message?: string) {
    const next = complete(run, message);
    update({ cursor: next.cursor, events: next.events });
  }
  async function execute(recheck = false) {
    if ((!current && !recheck) || busy || (!recheck && current.kind === 'report')) return;
    const checking = recheck || current.kind === 'check';
    setBusy(true);
    setError('');
    setResults([]);
    const feedback: string[] = [];
    try {
      if (!checking && current.kind === 'web') {
        await openLink(current.url ?? '');
        advance(current.label + ' · Link aufgerufen');
        return;
      }
      if (!checking && (current.kind === 'write' || current.kind === 'copy')) {
        if (!run.notes.trim()) throw Error('Bitte zuerst die Notizen ausfüllen.');
        if (current.kind === 'copy') await navigator.clipboard.writeText(run.notes);
        advance(current.label + (current.kind === 'copy' ? ' · Kopiert' : ' · Notizen übernommen'));
        return;
      }
      if (!checking && (current.kind === 'manual' || current.kind === 'review')) {
        // The editor can still change files while this window has focus.
        if (current.kind === 'review' && verification !== 'none') {
          const live = await readRepositories(run.paths, (path) => observe(run, path));
          if (checkState(run, live) !== 'current')
            throw Error('Git-Stand geändert oder nicht verfügbar. Diffs erneut prüfen.');
        }
        advance(current.kind === 'manual' ? current.label + ' · Manuell bestätigt' : undefined);
        return;
      }
      if (!checking && current.kind === 'prepare' && !plan) {
        const bases: Plan = {};
        for (const path of run.paths) bases[path] = await inspect(run, path);
        setPlan(bases);
        return;
      }
      const checked: Record<string, string> = {};
      for (const path of run.paths) {
        try {
          if (checking) {
            checked[path] = await checkDiffs(run, path);
            feedback.push(shortName(path) + ' · Diffs geprüft');
          } else feedback.push(shortName(path) + ' · ' + (await perform(run, path, plan?.[path])));
        } catch (e) {
          throw Error(shortName(path) + ' · ' + String(e));
        }
      }
      const event =
        (recheck ? 'Diffs erneut geprüft' : current.label) + ' — ' + feedback.join(', ');
      if (checking)
        update({ cursor: run.cursor + (recheck ? 0 : 1), checked, events: [...run.events, event] });
      else advance(event);
    } catch (e) {
      setPlan(undefined);
      setResults(feedback);
      setError(String(e));
      update({
        ...(checking ? { checked: undefined } : {}),
        events: [...run.events, ...feedback, 'Abgebrochen: ' + String(e)],
      });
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
                <small>
                  {obsolete
                    ? checkLabel
                    : i < run.cursor
                      ? kind === 'manual'
                        ? 'Manuell bestätigt'
                        : kind === 'web'
                          ? 'Link aufgerufen'
                          : 'Erledigt'
                      : kind === 'manual'
                        ? 'Manueller Schritt'
                        : kind === 'editor'
                          ? editor
                          : kind === 'prepare'
                            ? run.paths.length + ' Repos'
                            : kind === 'check'
                              ? 'Git · Lokal'
                              : labels[kind]}
                </small>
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
            <p>{info[current.kind]}</p>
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
            {current.kind !== 'report' && (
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
                    : actions[current.kind]}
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
