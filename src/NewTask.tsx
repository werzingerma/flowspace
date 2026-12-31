import { useState } from 'react';
import { X, Plus, FolderGit2, Download } from 'lucide-react';
import { desktop, lookup, pickRepo, existingStatus } from './adapters.ts';
import { adoptTask } from './repositories.ts';
import {
  parseTicket,
  isDevelopment,
  startPersonal,
  suggestBranch,
  validBranch,
  matchRepo,
  requiresRepo,
  shortName,
  startRun,
  type Template,
  type Run,
  type Ticket,
} from './workflow.ts';

type Props = {
  plans: Template[];
  initial: string;
  paths: string[];
  addPath: (p: string) => void;
  close: () => void;
  start: (run: Run) => void;
};
export default function NewTask({ plans, initial, paths, addPath, close, start }: Props) {
  const [existing, setExisting] = useState(false);
  const [id, setId] = useState(initial);
  const plan = plans.find((p) => p.id === id) ?? plans[0];
  const [source, setSource] = useState('');
  const [title, setTitle] = useState('');
  const [branch, setBranch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<Run['editor']>('code');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  let ticket: Ticket | undefined;
  let invalid = '';
  const dev = existing || isDevelopment(plan);
  try {
    if (dev) ticket = parseTicket(source);
  } catch (e) {
    if (source) invalid = String(e);
  }
  const resolved = ticket ? { ...ticket, title: title.trim() || ticket.title } : undefined;
  const target = branch || (resolved ? suggestBranch(resolved) : '');
  const needs = existing || requiresRepo(plan);
  const ready =
    !busy &&
    (!dev || !!resolved) &&
    (!needs || (selected.length > 0 && (existing || validBranch(target))));
  async function collect(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="backdrop">
      <form
        className="modal"
        role="dialog"
        aria-modal
        aria-label="Workflow starten"
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          if (!dev) {
            start(startPersonal(plan, title, source));
            return;
          }
          if (!resolved) return;
          if (existing) {
            void collect(async () =>
              start(await adoptTask(resolved, selected, editor, existingStatus)),
            );
          } else start(startRun(resolved, plan, needs ? selected : [], target, editor));
        }}
      >
        <header>
          <h2>Workflow starten</h2>
          <button
            type="button"
            className="icon"
            aria-label="Schließen"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </header>
        {dev && (
          <div className="task-mode" role="group" aria-label="Arbeitsstand">
            <button
              type="button"
              disabled={busy}
              aria-pressed={!existing}
              onClick={() => {
                setExisting(false);
                setError('');
              }}
            >
              Neu starten
            </button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={existing}
              onClick={() => {
                setExisting(true);
                setError('');
              }}
            >
              Laufende Arbeit
            </button>
          </div>
        )}
        {existing ? (
          <p>
            Übernimmt die aktiven Branches der ausgewählten Repos. Dateien und Branches bleiben
            unverändert.
          </p>
        ) : (
          <label>
            Workflow
            <select value={plan.id} onChange={(e) => setId(e.target.value)}>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!dev ? (
          <>
            <label>
              Name des Durchlaufs
              <input
                autoFocus
                placeholder={plan.name}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label>
              Notizen (optional)
              <textarea
                placeholder="Text, Links oder offene Fragen"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </label>
          </>
        ) : (
          <label>
            Titel oder Ticket-Link
            <textarea
              autoFocus
              required
              disabled={busy}
              placeholder="PROJ-142 Token-Refresh implementieren"
              value={source}
              onChange={(e) => {
                const value = e.target.value;
                setSource(value);
                setTitle('');
                setError('');
                setBranch('');
                if (existing) return;
                try {
                  setSelected(matchRepo(paths, parseTicket(value)));
                } catch {
                  setSelected([]);
                }
              }}
            />
          </label>
        )}
        {ticket?.repo && (
          <button
            type="button"
            disabled={busy}
            onClick={() => collect(async () => setTitle(await lookup(ticket!)))}
          >
            <Download />
            Öffentlichen Titel von GitHub laden
          </button>
        )}
        {ticket && (
          <label>
            Titel
            <input
              disabled={busy}
              placeholder={ticket.title}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
        )}
        {needs && (
          <>
            <div className="between">
              <strong>Repositories</strong>
              {desktop && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    collect(async () => {
                      const p = await pickRepo();
                      if (p) {
                        addPath(p);
                        setSelected([...new Set([...selected, p])]);
                      }
                    })
                  }
                >
                  <Plus />
                  Lokalen Ordner wählen
                </button>
              )}
            </div>
            {!desktop && <small>Browser-Vorschau · Git und IDE werden simuliert.</small>}
            {paths.length === 0 && (
              <small>Wähle einen vertrauenswürdigen, bereits geklonten Git-Ordner.</small>
            )}
            {paths.map((path) => (
              <label className="choice" key={path} title={path}>
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={selected.includes(path)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? [...selected, path] : selected.filter((p) => p !== path),
                    )
                  }
                />
                <FolderGit2 /> {shortName(path)} <small>{path}</small>
              </label>
            ))}
            {!existing && (
              <label>
                {plan.steps.some((s) => s.kind === 'prepare')
                  ? 'Zielbranch'
                  : 'Zu prüfender Branch'}
                <input
                  value={target}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="feature/…"
                />
              </label>
            )}
            {!existing && target && !validBranch(target) && (
              <small className="warn">Ungültiger Git-Branch.</small>
            )}
            {(existing || plan.steps.some((s) => s.kind === 'editor')) && (
              <label>
                Editor
                <select
                  disabled={busy}
                  value={editor}
                  onChange={(e) => setEditor(e.target.value as Run['editor'])}
                >
                  <option value="code">VS Code</option>
                  <option value="idea">IntelliJ IDEA</option>
                </select>
              </label>
            )}
          </>
        )}
        {(invalid || error) && (
          <p role="alert" className="warn">
            {invalid || error}
          </p>
        )}
        <button className="primary" disabled={!ready}>
          {existing ? (busy ? 'Wird geladen …' : 'Arbeit übernehmen') : 'Workflow starten'}
        </button>
      </form>
    </div>
  );
}
