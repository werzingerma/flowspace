import Builder from './Builder.tsx';
import Timebook from './Timebook.tsx';
import RunView from './RunView.tsx';
import NewTask from './NewTask.tsx';
import {
  Clock,
  Workflow,
  LayoutDashboard,
  Plus,
  ChevronRight,
  ListChecks,
  HardDrive,
  PanelLeft,
} from 'lucide-react';
import { useState, useLayoutEffect } from 'react';
import { desktop } from './adapters.ts';
import { templates, type Run } from './workflow.ts';
import { load, save } from './state.ts';
const start = load();
export default function App() {
  const [data, set] = useState(start.data);
  const [page, show] = useState('Workspace');
  const [dialog, setDialog] = useState('');
  const [warning, warn] = useState(start.error);
  const [busy, setBusy] = useState(false);
  const [compact, collapse] = useState(false);
  const plans = [...templates, ...data.custom];
  const { runs, active } = data;
  const run = runs.find((r) => r.id === active);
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
          <RunView
            key={run.id}
            run={run}
            data={data}
            busy={busy}
            setBusy={setBusy}
            update={update}
            remove={() => set({ ...data, runs: runs.filter((r) => r.id !== run.id), active: '' })}
            addPath={(p) => set((d) => ({ ...d, paths: [...new Set([...d.paths, p])] }))}
          />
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
