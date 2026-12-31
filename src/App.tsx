import Builder from './Builder.tsx';
import Timebook from './Timebook.tsx';
import { Clock, Workflow } from 'lucide-react';
import { useState, useLayoutEffect, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Plus,
  ChevronRight,
  ListChecks,
  BookOpenText,
  GripVertical,
  Activity,
  FolderGit2,
  Ticket,
  Trash2,
  HardDrive,
  ArrowUp,
  ArrowDown,
  PanelLeft,
  Settings2,
} from 'lucide-react';
import { desktop } from './adapters.ts';
import { Repositories, useRepositories } from './Repositories.tsx';
import { resumeHint } from './repositories.ts';
import { complete, move, templates, type Run } from './workflow.ts';
import { load, save, type Widget } from './state.ts';
import NewTask from './NewTask.tsx';
import { Execution, CopyButton } from './Execution.tsx';

const start = load();
const headers = {
  ticket: ['Ticket', Ticket],
  repos: ['Repositories', FolderGit2],
  notes: ['Notizen', BookOpenText],
  activity: ['Aktivität', Activity],
} as const;
export default function App() {
  const [data, set] = useState(start.data);
  const [page, show] = useState('Workspace');
  const [dialog, setDialog] = useState('');
  const [warning, warn] = useState(start.error);
  const [busy, setBusy] = useState(false);
  const [arrange, toggle] = useState(false);
  const [compact, collapse] = useState(false);
  const [drag, setDrag] = useState(-1);
  const plans = [...templates, ...data.custom];
  const { runs, active } = data;
  const run = runs.find((r) => r.id === active);
  const layout = data.layout.filter((key) =>
    key === 'ticket'
      ? run?.ticket && run.ticket.key !== 'TASK'
      : key === 'repos'
        ? run?.paths.length
        : true,
  );
  const git = useRepositories(page === 'Workspace' ? run : undefined, busy);
  const hint = run ? resumeHint(run, git.readings) : undefined;
  const preview = !desktop || (page === 'Workspace' && run?.example);
  useLayoutEffect(() => {
    if (start.error) return;
    try {
      save(data);
      warn(undefined);
    } catch {
      warn('Speichern fehlgeschlagen. Daten vor dem Schließen sichern.');
    }
  }, [data]);
  function update(changes: Partial<Run>) {
    if (!run) return;
    set((d) => ({
      ...d,
      runs: d.runs.map((r) => (r.id === run.id ? { ...r, ...changes } : r)),
    }));
  }
  function shift(i: number, j: number) {
    const sorted = move(layout, i, j);
    set({
      ...data,
      layout: data.layout.map((key) => (layout.includes(key) ? sorted.shift()! : key)),
    });
  }
  function widget(key: Widget): ReactNode {
    if (!run) return null;
    switch (key) {
      case 'ticket':
        if (!run.ticket) return null;
        return (
          <>
            <span className="key">{run.ticket.key}</span>
            <h2>{run.ticket.title}</h2>
            <p>{run.ticket.repo ?? 'Manuell erfasst'}</p>
            {run.ticket.source && (
              <div className="code">
                <code>{run.ticket.source}</code>
                <CopyButton text={run.ticket.source} />
              </div>
            )}
          </>
        );
      case 'repos':
        return <Repositories key={run.id} run={run} {...git} busy={busy} setBusy={setBusy} />;
      case 'notes':
        return (
          <textarea
            aria-label="Notizen"
            className="notes"
            placeholder="Gedanken, offene Fragen und nächste Schritte …"
            value={run.notes}
            onChange={(e) => update({ notes: e.target.value })}
          />
        );
      case 'activity':
        return (
          <div className="stream">
            {run.events
              .slice()
              .reverse()
              .map((entry, index) => (
                <div key={index}>
                  <span />
                  {entry}
                </div>
              ))}
          </div>
        );
    }
  }
  return (
    <div className={'shell' + (compact ? ' compact' : '')}>
      <nav>
        <div className="brand">
          <img src="/mark.svg" alt="" />
          Flowspace
        </div>
        <button className="primary full" disabled={busy} onClick={() => setDialog('dev')}>
          <Plus />
          Neue Aufgabe
        </button>
        <button
          className={'menu ' + (page === 'Workspace' ? 'selected' : '')}
          disabled={busy}
          onClick={() => show('Workspace')}
        >
          <LayoutDashboard />
          Workspace
        </button>
        <button
          className={'menu ' + (page === 'Workflows' ? 'selected' : '')}
          disabled={busy}
          onClick={() => show('Workflows')}
        >
          <Workflow />
          Workflows
        </button>
        <button
          className={'menu ' + (page === 'Zeit' ? 'selected' : '')}
          disabled={busy}
          onClick={() => show('Zeit')}
        >
          <Clock />
          Zeiterfassung
        </button>
        <div className="rule" />
        <small className="eyebrow">Aufgaben</small>
        <div className="tasklist">
          {runs.map((r) => (
            <button
              key={r.id}
              disabled={busy}
              className={
                'menu task ' + (page === 'Workspace' && r.id === run?.id ? 'selected' : '')
              }
              onClick={() => {
                show('Workspace');
                set({ ...data, active: r.id });
              }}
            >
              <ListChecks />
              <span>
                {r.ticket?.key ?? r.workflow.name} {r.example ? ' · Beispiel' : ''}
                <small>{r.title}</small>
              </span>
            </button>
          ))}
        </div>
        <footer>
          <HardDrive />
          <div>
            Lokale Sitzung<small>{desktop ? 'Desktop' : 'Browser-Vorschau'}</small>
          </div>
        </footer>
      </nav>
      <main>
        <div className="bar">
          <button className="icon" aria-label="Seitenleiste" onClick={() => collapse(!compact)}>
            <PanelLeft />
          </button>
          <ChevronRight />
          {page}
          <ChevronRight />
          <strong>{page === 'Workspace' ? (run?.title ?? 'Übersicht') : 'Lokal'}</strong>
          <span className="spacer" />
          {preview && <span className="demo">Simulation · kein Git-Zugriff</span>}
        </div>
        {warning && <div className="warning">{warning}</div>}
        {page === 'Zeit' ? (
          <Timebook
            paths={data.paths}
            add={(path) => set((d) => ({ ...d, paths: [...new Set([...d.paths, path])] }))}
          />
        ) : page === 'Workflows' ? (
          <Builder
            custom={data.custom}
            change={(custom) => set({ ...data, custom })}
            launch={setDialog}
          />
        ) : run ? (
          <div className="split">
            <article>
              <div className="between title">
                <div>
                  <span className="pill">
                    <i />
                    {run.cursor === run.workflow.steps.length
                      ? 'Abgeschlossen'
                      : run.workflow.steps[run.cursor]?.kind === 'manual'
                        ? 'Wartet auf dich'
                        : 'Workflow aktiv'}
                  </span>
                  <h1>{run.title}</h1>
                </div>
                <button
                  className="icon"
                  aria-label="Aufgabe löschen"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await window.confirm(
                        'Lokale Aufgabe mit Notizen entfernen? Git bleibt unverändert.',
                      )
                    ) {
                      const rest = runs.filter((r) => r.id !== run.id);
                      set({ ...data, runs: rest, active: rest[0]?.id ?? '' });
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
              {hint && (
                <div role="status" className="resume-hint">
                  <FolderGit2 />
                  <span>{hint}</span>
                </div>
              )}
              {run.workflow.steps[run.cursor]?.kind === 'report' && (
                <Timebook
                  key={run.id + run.cursor}
                  paths={data.paths}
                  add={(p) => set((d) => ({ ...d, paths: [...new Set([...d.paths, p])] }))}
                  accept={(text) => {
                    const next = complete(run, 'Tagesentwürfe übernommen');
                    update({
                      cursor: next.cursor,
                      events: next.events,
                      notes: [run.notes, text].filter(Boolean).join('\n\n'),
                    });
                  }}
                />
              )}
              <div className="between sub">
                <strong>
                  <LayoutDashboard />
                  Übersicht
                </strong>
                <button onClick={() => toggle(!arrange)}>
                  <Settings2 />
                  {arrange ? 'Fertig' : 'Layout anpassen'}
                </button>
              </div>
              <div className="grid">
                {layout.map((key, i) => {
                  const [name, Icon] = headers[key];
                  return (
                    <section
                      className={'widget ' + key + (arrange ? ' edit' : '')}
                      key={key}
                      draggable={arrange}
                      onDragStart={(e) => {
                        setDrag(i);
                        e.dataTransfer.setData('text/plain', key);
                      }}
                      onDragOver={(e) => {
                        if (arrange) e.preventDefault();
                      }}
                      onDragEnd={() => setDrag(-1)}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (arrange) shift(drag, i);
                        setDrag(-1);
                      }}
                    >
                      <header>
                        {arrange && <GripVertical />}
                        <Icon />
                        {name}
                        <span className="spacer" />
                        {arrange && (
                          <>
                            <button
                              className="icon"
                              aria-label={name + ' nach vorne'}
                              disabled={i === 0}
                              onClick={() => shift(i, i - 1)}
                            >
                              <ArrowUp />
                            </button>
                            <button
                              className="icon"
                              aria-label={name + ' nach hinten'}
                              disabled={i === layout.length - 1}
                              onClick={() => shift(i, i + 1)}
                            >
                              <ArrowDown />
                            </button>
                          </>
                        )}
                      </header>
                      <div className="body">{widget(key)}</div>
                    </section>
                  );
                })}
              </div>
            </article>
            <Execution
              key={run.id + '-' + run.cursor}
              readings={git.readings}
              pending={git.pending}
              refresh={git.refresh}
              run={run}
              update={update}
              busy={busy}
              setBusy={setBusy}
            />
          </div>
        ) : (
          <article>
            <h1>Dein Workspace</h1>
            <button className="primary" onClick={() => setDialog('dev')}>
              <Plus />
              Erste Aufgabe anlegen
            </button>
          </article>
        )}
      </main>
      {dialog && (
        <NewTask
          plans={plans}
          initial={dialog}
          paths={data.paths}
          close={() => setDialog('')}
          addPath={(path) => set((d) => ({ ...d, paths: [...new Set([...d.paths, path])] }))}
          start={(r) => {
            set((d) => ({ ...d, runs: [r, ...d.runs], active: r.id }));
            show('Workspace');
            setDialog('');
          }}
        />
      )}
    </div>
  );
}
