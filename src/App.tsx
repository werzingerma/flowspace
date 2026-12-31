import { useState, useLayoutEffect } from 'react';
import {
  AppWindow,
  Boxes,
  ChevronRight,
  HardDrive,
  History,
  LayoutDashboard,
  PanelLeft,
  Plus,
  Settings2,
  Workflow,
} from 'lucide-react';
import { simulatedInBrowser } from './actions.ts';
import { advanceLocal, updateRun } from './execute.ts';
import { desktop } from './adapters.ts';
import { templates, type Run, type Template } from './workflow.ts';
import {
  changeActions,
  changeTemplates,
  load,
  save,
  removeWorkspace,
  type SavedAction,
  type Workspace,
} from './state.ts';
import Integrations from './Integrations.tsx';
import { Overview, HistoryView, Library } from './Library.tsx';
import Dashboard, { WorkspaceEditor, Dialog } from './Dashboard.tsx';
import Builder from './Builder.tsx';
import NewTask from './NewTask.tsx';
import RunView from './RunView.tsx';
import './hub.css';

const start = load();
const sections = [
  ['Übersicht', LayoutDashboard],
  ['Meine Workflows', Workflow],
  ['Apps & Integrationen', AppWindow],
  ['Vorlagen', Boxes],
  ['Verlauf', History],
] as const;
type Page = (typeof sections)[number][0] | 'Einstellungen' | 'Workspace' | 'Durchlauf' | 'Builder';

export default function App() {
  const [data, set] = useState(start.data);
  const [page, show] = useState<Page>(() =>
    data.resume && data.active
      ? 'Durchlauf'
      : data.resume && data.currentSpace
        ? 'Workspace'
        : 'Übersicht',
  );
  const [editing, edit] = useState<Workspace | 'new'>();
  const [dialog, launch] = useState<string | Template>('');
  const [draft, setDraft] = useState<Template>();
  const [revision, reset] = useState(0);
  const [dirty, flag] = useState(false);
  const [pending, defer] = useState<{ action: () => void }>();
  const [compact, collapse] = useState(() => window.matchMedia('(max-width: 850px)').matches);
  const [busy, setBusy] = useState(false);
  const [warning, warn] = useState(start.error);
  const run = data.runs.find((r) => r.id === data.active);
  const space = data.spaces.find((s) => s.id === data.currentSpace);
  const plans = [
    ...data.custom,
    ...templates.filter((t) => t.id !== 'dev' && t.id !== 'review'),
    ...templates.filter((t) => t.id === 'dev' || t.id === 'review'),
  ];
  useLayoutEffect(() => {
    if (start.error) return;
    try {
      save(data);
      warn(undefined);
    } catch {
      warn('Speichern fehlgeschlagen. Daten vor dem Schließen sichern.');
    }
  }, [data]);

  function navigate(action: () => void) {
    if (busy) return;
    if (dirty) defer({ action });
    else action();
  }
  function go(next: Page) {
    navigate(() => {
      set((d) => ({ ...d, active: '', currentSpace: '' }));
      show(next);
    });
  }
  const openSpace = (s: Workspace) =>
    navigate(() => {
      set((d) => ({ ...d, currentSpace: s.id, active: '' }));
      show('Workspace');
    });
  const showRun = (r: Run) =>
    navigate(() => {
      set((d) => ({ ...d, active: r.id, currentSpace: r.workspaceId ?? '' }));
      show('Durchlauf');
    });
  const create = () => navigate(() => edit('new'));
  const library = () => go('Vorlagen');
  function build(plan?: Template, sourceSpace?: Workspace) {
    navigate(() => {
      setDraft(plan);
      flag(!!plan && !plan.id && !!plan.steps.length);
      reset((n) => n + 1);
      set((d) => ({
        ...d,
        active: '',
        currentSpace:
          sourceSpace?.id ?? (page === 'Workspace' || page === 'Builder' ? d.currentSpace : ''),
      }));
      show('Builder');
    });
  }
  function addPath(p: string) {
    set((d) => ({ ...d, paths: [...new Set([...d.paths, p])] }));
  }
  const actions = { build, launch, showRun, library, openSpace, create };
  const actionLibrary = {
    savedActions: data.savedActions,
    changeActions: (savedActions: SavedAction[]) => set((d) => changeActions(d, savedActions)),
  };
  const current =
    page === 'Durchlauf'
      ? run?.title
      : page === 'Workspace'
        ? space?.name
        : page === 'Builder'
          ? draft?.name || 'Neuer Workflow'
          : page;
  const simulation =
    page === 'Durchlauf' &&
    (run?.example ||
      (!desktop &&
        (run?.paths.length || run?.workflow.steps.some((step) => simulatedInBrowser(step.kind)))));
  const section = page === 'Builder' ? 'Meine Workflows' : page;
  return (
    <div className={'shell' + (compact ? ' compact' : '')}>
      <nav aria-label="Hauptnavigation">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          Flowspace
        </div>
        <button className="primary full" disabled={busy} onClick={() => build()}>
          <Plus />
          Workflow erstellen
        </button>
        {sections.map(([key, Icon]) => (
          <button
            key={key}
            className={'menu ' + (section === key ? 'selected' : '')}
            disabled={busy}
            onClick={() => go(key)}
          >
            <Icon />
            {key}
          </button>
        ))}
        <div className="rule" />
        <small className="eyebrow">Workspaces</small>
        <div className="tasklist">
          {data.spaces.map((s) => (
            <button
              className={'menu space-nav ' + (space?.id === s.id ? 'selected' : '')}
              key={s.id}
              disabled={busy}
              onClick={() => openSpace(s)}
            >
              <span className={'dot ' + s.color} />
              {s.name}
            </button>
          ))}
          <button className="menu new-space" disabled={busy} onClick={create}>
            <Plus />
            Workspace erstellen
          </button>
        </div>
        <button
          className={'menu ' + (page === 'Einstellungen' ? 'selected' : '')}
          disabled={busy}
          onClick={() => go('Einstellungen')}
        >
          <Settings2 />
          Einstellungen
        </button>
        <footer>
          <HardDrive />
          <div>
            Lokale Sitzung<small>{desktop ? 'Desktop' : 'Browser-Vorschau'} · v0.5</small>
          </div>
        </footer>
      </nav>
      <main>
        <div className="bar">
          <button
            className="icon"
            aria-label="Seitenleiste"
            aria-expanded={!compact}
            onClick={() => collapse(!compact)}
          >
            <PanelLeft />
          </button>
          <ChevronRight />
          {space && page !== 'Workspace' ? (
            <>
              <button className="crumb" onClick={() => openSpace(space)} disabled={busy}>
                {space.name}
              </button>
              <ChevronRight />
            </>
          ) : page === 'Builder' || page === 'Durchlauf' ? (
            <>
              <button
                className="crumb"
                onClick={() => go(page === 'Builder' ? 'Meine Workflows' : 'Verlauf')}
                disabled={busy}
              >
                {page === 'Builder' ? 'Meine Workflows' : 'Verlauf'}
              </button>
              <ChevronRight />
            </>
          ) : null}
          <strong>{current}</strong>
          <span className="spacer" />
          {simulation ? (
            <span className="demo">Simulation · kein Git-Zugriff</span>
          ) : (
            !desktop && <span className="muted">Browser-Vorschau</span>
          )}
        </div>
        {warning && (
          <div className="warning" role="alert">
            {warning}
          </div>
        )}
        {page === 'Übersicht' && <Overview data={data} {...actions} />}
        {(page === 'Meine Workflows' || page === 'Vorlagen') && (
          <Library custom={page === 'Meine Workflows' ? data.custom : undefined} {...actions} />
        )}
        {page === 'Apps & Integrationen' && (
          <Integrations
            spaces={data.spaces}
            build={build}
            launch={launch}
            openSpace={openSpace}
            {...actionLibrary}
          />
        )}
        {page === 'Verlauf' && <HistoryView data={data} showRun={showRun} />}
        {page === 'Einstellungen' && (
          <article className="hub">
            <h1>Einstellungen</h1>
            <h2>Beim Öffnen</h2>
            <label className="choice">
              <input
                type="checkbox"
                checked={data.resume}
                onChange={(e) => set({ ...data, resume: e.target.checked })}
              />
              Letzten Workspace oder Durchlauf wieder öffnen
            </label>
            <h2>Lokale Daten</h2>
            <p>
              Flowspace speichert Workspaces, Aktionen, Adressen, Notizen, übernommene Texte,
              Termindaten, E-Mail-Entwürfe und den Verlauf unverschlüsselt in diesem Profil. Trage
              keine Passwörter oder Zugriffsschlüssel ein.
            </p>
            <p className="intro">
              {desktop
                ? 'Für Git-Zugriff ist in jeder Sitzung eine Freigabe erforderlich.'
                : 'Lokale Git-Aktionen und Editorstarts werden simuliert. GitHub-Abrufe, Dateiaktionen, Web-Links, Zwischenablage und die Übergabe an deine Mail-App sind aktiv.'}
            </p>
          </article>
        )}
        {page === 'Workspace' && space && (
          <Dashboard
            key={space.id}
            space={space}
            plans={plans}
            savedActions={data.savedActions}
            integrations={() => go('Apps & Integrationen')}
            runs={data.runs}
            {...actions}
            change={(updated) =>
              set((d) => ({
                ...d,
                spaces: d.spaces.map((s) => (s.id === updated.id ? updated : s)),
              }))
            }
            edit={() => edit(space)}
          />
        )}
        {page === 'Builder' && (
          <Builder
            {...actionLibrary}
            key={revision}
            initial={draft}
            links={
              space?.links ??
              data.spaces.flatMap((s) =>
                s.links.map((l) => ({ ...l, name: s.name + ' · ' + l.name })),
              )
            }
            scoped={!!space}
            custom={data.custom}
            launch={launch}
            dirty={dirty}
            onDirty={flag}
            change={(custom, saved) => {
              setDraft(saved);
              set((d) => {
                const next = changeTemplates(d, custom);
                if (!space || !saved) return next;
                return {
                  ...next,
                  spaces: next.spaces.map((s) =>
                    s.id !== space.id
                      ? s
                      : {
                          ...s,
                          pinned: [...new Set([...s.pinned, saved.id])],
                          panels: s.panels.includes('flows') ? s.panels : [...s.panels, 'flows'],
                        },
                  ),
                };
              });
            }}
          />
        )}
        {page === 'Durchlauf' && run && (
          <RunView
            key={run.id}
            run={run}
            data={data}
            busy={busy}
            setBusy={setBusy}
            addPath={addPath}
            update={(patch) =>
              set((d) => ({
                ...d,
                runs: d.runs.map((r) => (r.id === run.id ? updateRun(r, patch) : r)),
                ...('workspaceId' in patch ? { currentSpace: patch.workspaceId ?? '' } : {}),
              }))
            }
            remove={() => {
              set((d) => ({ ...d, runs: d.runs.filter((r) => r.id !== run.id), active: '' }));
              show(space ? 'Workspace' : 'Verlauf');
            }}
          />
        )}
      </main>
      {editing && (
        <WorkspaceEditor
          spaces={data.spaces}
          space={editing === 'new' ? undefined : editing}
          close={() => edit(undefined)}
          save={(next) => {
            set((d) => ({
              ...d,
              currentSpace: next.id,
              active: '',
              spaces:
                editing === 'new'
                  ? [...d.spaces, next]
                  : d.spaces.map((s) => (s.id === next.id ? next : s)),
            }));
            edit(undefined);
            show('Workspace');
          }}
          remove={(s) => {
            set((d) => removeWorkspace(d, s.id));
            edit(undefined);
            show('Übersicht');
          }}
        />
      )}
      {dialog && (
        <NewTask
          plans={typeof dialog === 'string' ? plans : [dialog]}
          initial={typeof dialog === 'string' ? dialog : dialog.id}
          spaces={data.spaces}
          currentSpace={space?.id}
          paths={data.paths}
          addPath={addPath}
          close={() => launch('')}
          start={(r) => {
            set((d) => ({
              ...d,
              runs: [advanceLocal(r), ...d.runs],
              active: r.id,
              currentSpace: r.workspaceId ?? '',
            }));
            show('Durchlauf');
            launch('');
          }}
        />
      )}
      {pending && (
        <Dialog title="Entwurf verwerfen?" close={() => defer(undefined)}>
          <p>Deine Änderungen sind noch nicht gespeichert.</p>
          <div className="row">
            <button onClick={() => defer(undefined)}>Weiter bearbeiten</button>
            <button
              className="danger"
              onClick={() => {
                flag(false);
                defer(undefined);
                pending.action();
              }}
            >
              Verwerfen
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
