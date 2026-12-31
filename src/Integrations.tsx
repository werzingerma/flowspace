import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Plus, Search, Pencil, Play, Workflow } from 'lucide-react';
import {
  simulatedInBrowser,
  apps,
  actions,
  appIds,
  createStep,
  kinds,
  type Step,
  type AppId,
} from './actions.ts';
import { desktop } from './adapters.ts';
import { ActionDialog, type ActionLibrary } from './ActionDialog.tsx';
import { symbols } from './symbols.ts';
import { WebShortcut } from './Dashboard.tsx';
import type { Template } from './workflow.ts';
import { actionPlan, type Workspace } from './state.ts';
import './integrations.css';

type Props = ActionLibrary & {
  spaces: Workspace[];
  build: (template: Template, space?: Workspace) => void;
  launch: (plan: Template) => void;
  openSpace: (s: Workspace) => void;
};
const tints: Record<AppId, string> = {
  notes: 'sky',
  browser: 'mint',
  clipboard: 'gold',
  files: 'rose',
  flowspace: 'violet',
  calendar: 'mint',
  mail: 'sky',
  github: 'violet',
  git: 'gold',
  editor: 'sky',
  timebook: 'mint',
};

export default function Integrations({ spaces, build, launch, openSpace, ...library }: Props) {
  const [changed, highlight] = useState('');
  const updated = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!changed) return;
    updated.current?.focus({ preventScroll: true });
    updated.current?.scrollIntoView({ block: 'nearest' });
    highlight('');
  }, [changed]);
  const [query, search] = useState('');
  const [editing, edit] = useState<{ step: Step; id?: string }>();
  const matches = (...values: string[]) =>
    values.join(' ').toLocaleLowerCase('de').includes(query.trim().toLocaleLowerCase('de'));
  const saved = library.savedActions.filter(({ step }) =>
    matches(step.label, actions[step.kind].label, apps[actions[step.kind].app].name),
  );
  const linked = spaces
    .map((s) => ({ space: s, links: s.links.filter((l) => matches(s.name, l.name, l.url)) }))
    .filter((s) => s.links.length);
  const available = appIds
    .map((id) => {
      const app = apps[id];
      const entries = kinds.filter((k) => {
        const action = actions[k];
        return (
          action.app === id &&
          matches(
            app.name,
            app.description,
            action.label,
            action.input,
            action.output,
            action.description,
          )
        );
      });
      return { id, app, entries };
    })
    .filter((a) => a.entries.length);

  function startWith(step: Step) {
    build({ id: '', name: '', steps: [{ ...step }] });
  }
  return (
    <article className="hub integrations">
      <h1>Apps & Integrationen</h1>
      <p className="intro">
        Wähle eine Aktion für deinen Workflow oder speichere sie mit deinen Einstellungen.
      </p>
      <label className="catalog-search">
        <Search />
        <input
          type="search"
          aria-label="Apps und Aktionen suchen"
          placeholder="Apps und Aktionen suchen"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {!!saved.length && (
        <section>
          <h2>Meine Aktionen</h2>
          <div className="list-panel">
            {saved.map(({ id, step }) => {
              const Icon = symbols[step.kind];
              const action = actions[step.kind];
              return (
                <div key={id} className="item saved-action">
                  <button
                    ref={changed === step.label ? updated : undefined}
                    className="item-main"
                    aria-label={step.label + ' bearbeiten'}
                    onClick={() => edit({ id, step })}
                  >
                    <span className={'tile-icon ' + tints[action.app]}>
                      <Icon />
                    </span>
                    <span className="description">
                      <b>{step.label}</b>
                      <small>
                        {action.label}
                        {step.kind === 'web' && step.url
                          ? ' · ' + new URL(step.url).hostname
                          : step.filename
                            ? ' · ' + step.filename
                            : ''}
                      </small>
                    </span>
                    <Pencil />
                  </button>
                  <button onClick={() => startWith(step)}>
                    <Workflow />
                    Im Workflow nutzen
                  </button>
                  <button onClick={() => launch(actionPlan({ id, step }))}>
                    <Play />
                    Starten
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {!saved.length && !linked.length && !available.length && (
        <div className="empty">
          <h2>Keine passenden Aktionen</h2>
          <button onClick={() => search('')}>Suche zurücksetzen</button>
        </div>
      )}
      {linked.map(({ space: s, links }) => (
        <section key={s.id}>
          <div className="between heading">
            <h2>{s.name}</h2>
            <button className="icon" onClick={() => openSpace(s)}>
              Zum Workspace
              <ChevronRight />
            </button>
          </div>
          <div className="links-list">
            {links.map((l) => (
              <div className="row" key={l.url}>
                <WebShortcut link={l} />
                <button
                  className="icon"
                  title="Als ersten Workflow-Schritt verwenden"
                  aria-label={'Workflow mit ' + l.name + ' erstellen'}
                  onClick={() =>
                    build(
                      { id: '', name: '', steps: [{ kind: 'web', label: l.name, url: l.url }] },
                      s,
                    )
                  }
                >
                  <Plus />
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}
      {(['personal', 'development'] as const).map((group) => {
        const groupApps = available.filter(({ app }) => app.group === group);
        return (
          groupApps.length > 0 && (
            <section key={group}>
              <h2>{group === 'personal' ? 'Alltag & Organisation' : 'Entwicklung'}</h2>
              <div className="catalog">
                {groupApps.map(({ app, id, entries }) => {
                  const Icon = symbols[kinds.find((k) => actions[k].app === id)!];
                  return (
                    <div className="integration" key={id}>
                      <div className="row">
                        <span className={'tile-icon ' + tints[id]}>
                          <Icon />
                        </span>
                        <h3>{app.name}</h3>
                      </div>
                      <p>{app.description}</p>
                      {!desktop && entries.some(simulatedInBrowser) && (
                        <small className="warn">Simulation im Browser</small>
                      )}
                      <div className="app-actions">
                        {entries.map((kind) => (
                          <button key={kind} onClick={() => edit({ step: createStep(kind) })}>
                            {actions[kind].label}
                            <ChevronRight />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )
        );
      })}
      {editing && (
        <ActionDialog
          {...library}
          changeActions={(next, savedName) => {
            library.changeActions(next);
            if (savedName) {
              search('');
              highlight(savedName);
            }
          }}
          initial={editing}
          startWith={startWith}
          close={() => edit(undefined)}
        />
      )}
    </article>
  );
}
