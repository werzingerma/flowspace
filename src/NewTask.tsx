import { useState } from 'react';
import { X, Plus, FolderGit2, Download } from 'lucide-react';
import { desktop, lookup, pickRepo } from './adapters.ts';
import {
  parseTicket,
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
  try {
    ticket = parseTicket(source);
  } catch (e) {
    if (source) invalid = String(e);
  }
  const resolved = ticket ? { ...ticket, title: title.trim() || ticket.title } : undefined;
  const target = branch || (resolved ? suggestBranch(resolved) : '');
  const needs = requiresRepo(plan);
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
        aria-label="Neue Aufgabe"
        onSubmit={(e) => {
          e.preventDefault();
          if (resolved) start(startRun(resolved, plan, needs ? selected : [], target, editor));
        }}
      >
        <header>
          <h2>Neue Aufgabe</h2>
          <button type="button" className="icon" aria-label="Schließen" onClick={close}>
            <X />
          </button>
        </header>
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
        <label>
          Ticket-Link oder Text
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
              try {
                setSelected(matchRepo(paths, parseTicket(value)));
              } catch {
                setSelected([]);
              }
            }}
          />
        </label>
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
            <label>
              {plan.steps.some((s) => s.kind === 'prepare') ? 'Zielbranch' : 'Zu prüfender Branch'}
              <input
                value={target}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="feature/…"
              />
            </label>
            {target && !validBranch(target) && (
              <small className="warn">Ungültiger Git-Branch.</small>
            )}
            {plan.steps.some((s) => s.kind === 'editor') && (
              <label>
                Editor
                <select value={editor} onChange={(e) => setEditor(e.target.value as Run['editor'])}>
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
        <button
          className="primary"
          disabled={!resolved || busy || (needs && (!selected.length || !validBranch(target)))}
        >
          Aufgabe anlegen
        </button>
      </form>
    </div>
  );
}
