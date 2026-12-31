import { approvalStatus } from './approval.ts';
import { actions, apps, createStep } from './actions.ts';
import { useState } from 'react';
import {
  ArrowRight,
  Plus,
  ChevronRight,
  PanelsTopLeft,
  Workflow,
  GitBranch,
  ListChecks,
  BookOpenText,
  History,
  Play,
  Pencil,
  Layers,
  Search,
} from 'lucide-react';
import { templates, type Run, type Template, type StepKind } from './workflow.ts';
import { symbols } from './symbols.ts';
import type { Data, Workspace } from './state.ts';

type Actions = {
  build: (plan?: Template, sourceSpace?: Workspace) => void;
  launch: (id: string) => void;
};
type RunActions = { showRun: (run: Run) => void };
type HubProps = Actions &
  RunActions & {
    data: Data;
    openSpace: (s: Workspace) => void;
    create: () => void;
    library: () => void;
  };

function fromAction(kind: StepKind): Template {
  return { id: '', name: '', steps: [createStep(kind)] };
}

const starters = [
  ['write', 'Notizen', 'Text erfassen', 'sky'],
  ['web', 'Web-App', 'Link öffnen', 'mint'],
  ['manual', 'Manueller Schritt', 'Auf Bestätigung warten', 'violet'],
  ['copy', 'Zwischenablage', 'Notizen kopieren', 'gold'],
] as const;
export function RunList({
  runs,
  showRun,
  spaces,
}: { runs: Run[]; spaces: Workspace[] } & RunActions) {
  return (
    <div className="list-panel">
      {runs.map((run) => {
        const step = run.workflow.steps[run.cursor],
          space = spaces.find((s) => s.id === run.workspaceId);
        return (
          <button className="item" key={run.id} onClick={() => showRun(run)}>
            <span className={'tile-icon ' + (step ? 'violet' : 'mint')}>
              <ListChecks />
            </span>
            <span className="description">
              <b>{run.title}</b>
              <small>
                {run.example ? 'Simulation · ' : ''}
                {space ? space.name + ' · ' : ''}
                {run.workflow.name}
                {approvalStatus(run) && (
                  <b className="pending-decision"> · {approvalStatus(run)}</b>
                )}
              </small>
            </span>
            <span className="progress">
              {step?.label ?? 'Abgeschlossen'}
              <small>
                {run.cursor} / {run.workflow.steps.length}
              </small>
            </span>
            <ChevronRight />
          </button>
        );
      })}
    </div>
  );
}

export function HistoryView({ data, showRun }: { data: Data } & RunActions) {
  const [filter, choose] = useState('Alle');
  const runs = data.runs.filter((run) => {
    if (filter === 'Alle') return true;
    if (filter === 'Freigaben') return !!approvalStatus(run);
    const open = run.cursor < run.workflow.steps.length;
    return filter === 'Offen' ? open : !open;
  });
  return (
    <article className="hub">
      <h1>Verlauf</h1>
      <p className="intro">Öffne deine Durchläufe und setze sie am letzten Schritt fort.</p>
      <div className="row filters">
        {['Alle', 'Offen', 'Freigaben', 'Abgeschlossen'].map((f) => (
          <button key={f} aria-pressed={f === filter} onClick={() => choose(f)}>
            {f}
          </button>
        ))}
      </div>
      {runs.length ? (
        <RunList runs={runs} showRun={showRun} spaces={data.spaces} />
      ) : (
        <div className="empty">
          <History />
          <h2>Keine Durchläufe in dieser Ansicht</h2>
        </div>
      )}
    </article>
  );
}

function Cards({ plans, build, launch }: { plans: Template[] } & Actions) {
  return (
    <div className="list-panel">
      {plans.map((plan) => {
        const important =
          plan.steps.find(
            (s) => s.kind === 'release' || s.kind === 'mail' || s.kind === 'calendar',
          ) ?? plan.steps[0];
        const Icon = symbols[important.kind];
        const preset = templates.some((t) => t.id === plan.id);
        return (
          <div className="item" key={plan.id}>
            <button className="item-main" onClick={() => build(plan)}>
              <span
                className={
                  'tile-icon ' +
                  (developerTools(plan)
                    ? 'gold'
                    : important.kind === 'mail'
                      ? 'violet'
                      : important.kind === 'calendar' || plan.id === 'meeting'
                        ? 'sky'
                        : 'mint')
                }
              >
                <Icon />
              </span>
              <span className="description">
                <b>{plan.name}</b>
                <small>{plan.steps.map((s) => actions[s.kind].label).join(' → ')}</small>
              </span>
            </button>
            <button
              className="icon"
              aria-label={plan.name + (preset ? ' ansehen' : ' bearbeiten')}
              title={preset ? 'Vorlage ansehen' : 'Bearbeiten'}
              onClick={() => build(plan)}
            >
              {preset ? <BookOpenText /> : <Pencil />}
            </button>
            <button onClick={() => launch(plan.id)}>
              <Play />
              Starten
            </button>
          </div>
        );
      })}
    </div>
  );
}

function developerTools(plan: Template) {
  return plan.steps.some((s) => apps[actions[s.kind].app].group === 'development');
}

const featured = templates.filter((p) => p.id === 'briefing' || p.id === 'agenda');
function matches(value: string, query: string) {
  const normalize = (text: string) => text.toLocaleLowerCase('de').replace(/[-\s]/g, '');
  return normalize(value).includes(normalize(query));
}
function templateMatches(plan: Template, query: string) {
  return matches(
    [
      plan.name,
      ...plan.steps.flatMap((step) => {
        const action = actions[step.kind];
        return [step.label, action.label, apps[action.app].name, action.output];
      }),
    ].join(' '),
    query,
  );
}

export function Overview({ data, build, launch, showRun, openSpace, create, library }: HubProps) {
  const active = data.runs.filter((r) => !r.example && r.cursor < r.workflow.steps.length);
  const fresh = !data.custom.length && !data.spaces.length && !active.length;
  return (
    <article className="hub overview">
      <div className="hero">
        <small className="eyebrow">{fresh ? 'Willkommen bei Flowspace' : 'Übersicht'}</small>
        <h1>{fresh ? 'Womit beginnt dein Workflow?' : 'Dein Arbeitsbereich'}</h1>
        <p>
          {fresh
            ? 'Wähle einen ersten Schritt oder passe eine Vorlage an.'
            : 'Öffne einen Workspace oder setze einen Workflow fort.'}
        </p>
      </div>
      {fresh && (
        <div className="starters">
          {starters.map(([kind, name, info, color]) => {
            const Icon = symbols[kind];
            return (
              <button className="source" key={kind} onClick={() => build(fromAction(kind))}>
                <span className={'tile-icon ' + color}>
                  <Icon />
                </span>
                <ArrowRight />
                <b>{name}</b>
                <small>{info}</small>
              </button>
            );
          })}
        </div>
      )}
      {!!active.length && (
        <>
          <h2>Weiterarbeiten</h2>
          <RunList runs={active.slice(0, 4)} spaces={data.spaces} showRun={showRun} />
        </>
      )}
      {!!data.spaces.length && (
        <>
          <h2>Workspaces</h2>
          <div className="spaces-grid">
            {data.spaces.map((space) => (
              <button key={space.id} className="source space-tile" onClick={() => openSpace(space)}>
                <span className={'dot ' + space.color} />
                <b>{space.name}</b>
                <ChevronRight />
              </button>
            ))}
            <button className="outline" onClick={create}>
              <Plus />
              Workspace erstellen
            </button>
          </div>
        </>
      )}
      <div className="between heading">
        <h2>{data.custom.length ? 'Meine Workflows' : 'Vorlagen ausprobieren'}</h2>
        <button className="icon" onClick={library}>
          Alle Vorlagen
          <ArrowRight />
        </button>
      </div>
      <Cards
        plans={data.custom.length ? data.custom.slice(0, 4) : featured}
        build={build}
        launch={launch}
      />
      {!data.spaces.length && (
        <button className="item workspace-prompt" onClick={create}>
          <span className="tile-icon violet">
            <PanelsTopLeft />
          </span>
          <span className="description">
            <b>Workspace erstellen</b>
            <small>Stelle dein eigenes Dashboard aus Apps, Notizen und Workflows zusammen.</small>
          </span>
          <Plus />
        </button>
      )}
    </article>
  );
}

export function Library({
  custom,
  build,
  launch,
  library,
}: { custom?: Template[]; library: () => void } & Actions) {
  const [query, search] = useState('');
  const cardProps = { build, launch };
  if (custom)
    return (
      <article className="hub">
        <div className="between title">
          <h1>Meine Workflows</h1>
          <button className="primary" onClick={() => build()}>
            <Plus />
            Workflow erstellen
          </button>
        </div>
        <p className="intro">Bearbeite deine Abläufe oder starte einen neuen Durchlauf.</p>
        {custom.length ? (
          <Cards plans={custom} {...cardProps} />
        ) : (
          <div className="empty">
            <span className="empty-symbol">
              <Workflow />
            </span>
            <h2>Noch keine eigenen Workflows</h2>
            <p>Beginne mit einem leeren Ablauf oder passe eine Vorlage an.</p>
            <div className="row">
              <button onClick={() => build()}>
                <Plus />
                Leer starten
              </button>
              <button onClick={library}>
                <Layers />
                Vorlagen ansehen
              </button>
            </div>
          </div>
        )}
      </article>
    );
  const found = templates.filter((p) => templateMatches(p, query));
  const office = found.filter((p) => !developerTools(p));
  const development = found.filter(developerTools);
  const adopt = matches('Laufende Git-Arbeit übernehmen Branches lokale Änderungen', query);
  return (
    <article className="hub">
      <h1>Vorlagen</h1>
      <p className="intro">
        Starte einen Ablauf direkt oder öffne ihn, um eine eigene Kopie anzupassen.
      </p>
      <label className="catalog-search">
        <Search />
        <input
          type="search"
          aria-label="Vorlagen suchen"
          placeholder="Nach Vorlage, App oder Aktion suchen"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {office.length > 0 && (
        <>
          <h2>Organisation</h2>
          <Cards plans={office} {...cardProps} />
        </>
      )}
      {(development.length > 0 || adopt) && <h2>Entwicklung</h2>}
      {development.length > 0 && <Cards plans={development} {...cardProps} />}
      {!adopt && !found.length && (
        <div className="empty">
          <h2>Keine passende Vorlage</h2>
          <button onClick={() => search('')}>Suche zurücksetzen</button>
        </div>
      )}
      {adopt && (
        <button className="item workspace-prompt" onClick={() => launch('adopt')}>
          <span className="tile-icon gold">
            <GitBranch />
          </span>
          <span className="description">
            <b>Laufende Git-Arbeit übernehmen</b>
            <small>Arbeite mit deinen aktiven Branches und lokalen Änderungen weiter.</small>
          </span>
          <ArrowRight />
        </button>
      )}
    </article>
  );
}
