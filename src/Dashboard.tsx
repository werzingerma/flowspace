import './dashboard.css';
import { approvalStatus } from './approval.ts';
import { useState, type ReactNode, useEffect, useRef } from 'react';
import {
  AppWindow,
  Bookmark,
  ArrowUpRight,
  Check,
  CirclePlay,
  FilePenLine,
  Globe,
  History,
  Layers,
  ListChecks,
  LayoutGrid,
  NotebookPen,
  Pencil,
  Play,
  Plus,
  Settings2,
  Trash2,
  Workflow,
  X,
  Zap,
} from 'lucide-react';
import { symbols } from './symbols.ts';
import { actions } from './actions.ts';
import {
  colors,
  createWorkspace,
  actionPlan,
  type SavedAction,
  panels,
  type Workspace,
  type Panel,
} from './state.ts';
import { openLink, webUrl, type WebLink } from './links.ts';
import type { Run, Template } from './workflow.ts';
import WidgetGrid from './WidgetGrid.tsx';

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="modal"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button className="icon" aria-label="Schließen" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function WorkspaceEditor({
  spaces,
  space,
  close,
  save,
  remove,
}: {
  spaces: Workspace[];
  space?: Workspace;
  close: () => void;
  save: (s: Workspace) => void;
  remove: (s: Workspace) => void;
}) {
  const [name, rename] = useState(space?.name ?? '');
  const [color, tint] = useState(space?.color ?? colors[spaces.length % colors.length]);
  const duplicate = spaces.some(
    (s) => s.id !== space?.id && s.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase(),
  );
  const valid = name.trim() && !duplicate;
  return (
    <Dialog title={space ? 'Workspace bearbeiten' : 'Workspace erstellen'} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid)
            save(space ? { ...space, name: name.trim(), color } : createWorkspace(name, color));
        }}
      >
        <label>
          Name
          <input
            required
            autoFocus
            maxLength={70}
            value={name}
            onChange={(e) => rename(e.target.value)}
            placeholder="z. B. Studio, Studium oder Development"
          />
        </label>
        {duplicate && <small className="warn">Diesen Workspace gibt es bereits.</small>}
        <div className="row swatches">
          {colors.map((c, i) => (
            <button
              type="button"
              className={'swatch ' + c}
              key={c}
              aria-pressed={color === c}
              aria-label={['Violett', 'Mint', 'Gold', 'Blau', 'Rosa'][i]}
              onClick={() => tint(c)}
            >
              {color === c && <Check />}
            </button>
          ))}
        </div>
        {!space && (
          <p>Dein Workspace startet leer. Wähle anschließend deine Widgets, Apps und Workflows.</p>
        )}
        <div className="row">
          {space && (
            <button
              type="button"
              className="danger"
              onClick={async () => {
                if (
                  await window.confirm(
                    'Workspace „' +
                      space.name +
                      '“ mit Notizblock und Links löschen? Workflows und Durchläufe bleiben erhalten.',
                  )
                )
                  remove(space);
              }}
            >
              <Trash2 />
              Löschen
            </button>
          )}
          <span className="spacer" />
          <button disabled={!valid} className="primary">
            {space ? 'Speichern' : 'Workspace erstellen'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const headers = {
  flows: ['Meine Workflows', Workflow],
  running: ['Laufende Workflows', CirclePlay],
  links: ['Web-Apps & Links', Globe],
  memo: ['Notizblock', NotebookPen],
  actions: ['Meine Aktionen', Bookmark],
  tools: ['Schnellaktionen', Zap],
  recent: ['Verlauf', History],
} as const;
const descriptions: Record<Panel, string> = {
  flows: 'Eigene Abläufe und Vorlagen zum Starten',
  running: 'Offene Durchläufe direkt fortsetzen',
  links: 'Deine Web-Apps im Browser öffnen',
  memo: 'Notizen für diesen Workspace',
  actions: 'Ausgewählte Aktionen einzeln starten',
  tools: 'Neue Workflows, Vorlagen und Git-Aktionen',
  recent: 'Die letzten fünf gestarteten Durchläufe',
};

export function WebShortcut({ link }: { link: WebLink }) {
  const [error, warn] = useState('');
  return (
    <div className="shortcut">
      <button
        className="plain"
        title={link.url}
        onClick={async () => {
          warn('');
          try {
            await openLink(link.url);
          } catch (e) {
            warn(String(e));
          }
        }}
      >
        <Globe />
        <span>
          {link.name}
          <small>{new URL(link.url).host}</small>
        </span>
        <ArrowUpRight />
      </button>
      {error && (
        <small role="alert" className="warn">
          {error}
        </small>
      )}
    </div>
  );
}

function LinkForm({
  space,
  save,
  close,
  original,
}: {
  space: Workspace;
  save: (link: WebLink) => void;
  close: () => void;
  original?: WebLink;
}) {
  const [name, rename] = useState(original?.name ?? '');
  const [url, setUrl] = useState(original?.url ?? '');
  const safe = webUrl(url);
  const duplicate = space.links.some((l) => l !== original && l.url === safe);
  return (
    <Dialog title={original ? 'Web-App bearbeiten' : 'Web-App hinzufügen'} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (safe && name.trim() && !duplicate) save({ name: name.trim(), url: safe });
        }}
      >
        <label>
          Name
          <input
            autoFocus
            required
            maxLength={80}
            placeholder="z. B. Teamkalender"
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <label>
          Web-Adresse
          <input
            type="url"
            required
            placeholder="https://…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
        {url && !safe && (
          <small className="warn">Gib einen HTTPS-Link ohne Zugangsdaten ein.</small>
        )}
        {duplicate && <small className="warn">Der Link ist bereits gespeichert.</small>}
        <p>
          Der Link öffnet sich auf Klick im Browser. Er wird lokal gespeichert. Verwende keine Links
          mit geheimen Schlüsseln.
        </p>
        <button className="primary" disabled={!safe || !name.trim() || duplicate}>
          Speichern
        </button>
      </form>
    </Dialog>
  );
}

type Props = {
  space: Workspace;
  plans: Template[];
  savedActions: SavedAction[];
  integrations: () => void;
  runs: Run[];
  change: (space: Workspace) => void;
  edit: () => void;
  build: (plan?: Template) => void;
  launch: (id: string | Template) => void;
  showRun: (run: Run) => void;
  library: () => void;
};
export default function Dashboard({
  space,
  plans,
  savedActions,
  integrations,
  runs,
  change,
  edit,
  build,
  launch,
  showRun,
  library,
}: Props) {
  const [arrange, toggle] = useState(false);
  const [dialog, open] = useState<'panels' | 'pins' | 'actions' | 'link'>();
  const [link, selectLink] = useState<WebLink>();
  const close = () => open(undefined);
  const local = runs.filter((r) => r.workspaceId === space.id);
  const pinned = plans.filter((t) => space.pinned.includes(t.id));
  const shortcuts = savedActions.filter((a) => space.pinnedActions.includes(a.id));
  const choosingActions = dialog === 'actions';
  const selection = choosingActions ? space.pinnedActions : space.pinned;
  const options = choosingActions
    ? savedActions.map((a) => ({ id: a.id, name: a.step.label }))
    : plans;
  const addLink = (l?: WebLink) => {
    selectLink(l);
    open('link');
  };
  const add = (id: Panel) => (space.panels.includes(id) ? space.panels : [...space.panels, id]);
  const create = (
    <button onClick={() => build()}>
      <Plus />
      Workflow erstellen
    </button>
  );
  const pin = (
    <button onClick={() => open('pins')}>
      <Layers />
      Workflows zuordnen
    </button>
  );
  const addWeb = (
    <button onClick={() => addLink()}>
      <Plus />
      Web-App hinzufügen
    </button>
  );
  function widget(id: Panel) {
    switch (id) {
      case 'flows':
        return (
          <div className="stack">
            {pinned.map((t) => (
              <div key={t.id} className="row">
                <button className="plain" onClick={() => launch(t.id)}>
                  <Play />
                  {t.name}
                </button>
                <button
                  className="icon"
                  onClick={() => build(t)}
                  aria-label={t.name + ' im Builder öffnen'}
                >
                  <Pencil />
                </button>
              </div>
            ))}
            {!pinned.length && <p>Ordne diesem Workspace deine Workflows oder Vorlagen zu.</p>}
            {pin}
            {create}
          </div>
        );
      case 'links':
        return (
          <div className="stack">
            {space.links.map((l) => (
              <div className="row" key={l.url}>
                <WebShortcut link={l} />
                <button
                  className="icon"
                  aria-label={l.name + ' bearbeiten'}
                  onClick={() => addLink(l)}
                >
                  <Pencil />
                </button>
                <button
                  className="icon"
                  aria-label={l.name + ' entfernen'}
                  onClick={async () => {
                    if (
                      await window.confirm(
                        'Link „' +
                          l.name +
                          '“ entfernen? Gespeicherte Workflows bleiben unverändert.',
                      )
                    )
                      change({ ...space, links: space.links.filter((other) => other !== l) });
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            {!space.links.length && (
              <p>
                Speichere Links, die du regelmäßig brauchst. Du kannst sie auch als Workflow-Schritt
                nutzen.
              </p>
            )}
            {addWeb}
          </div>
        );
      case 'memo':
        return (
          <textarea
            className="memo-field"
            aria-label="Notizblock"
            placeholder="Was möchtest du für diesen Workspace festhalten?"
            value={space.memo}
            onChange={(e) => change({ ...space, memo: e.target.value })}
          />
        );
      case 'actions':
        return (
          <div className="stack">
            {shortcuts.map((a) => {
              const Icon = symbols[a.step.kind];
              return (
                <button key={a.id} className="plain" onClick={() => launch(actionPlan(a))}>
                  <Icon />
                  <span>
                    {a.step.label}
                    <small>{actions[a.step.kind].label}</small>
                  </span>
                </button>
              );
            })}
            {!shortcuts.length && (
              <p>
                {savedActions.length
                  ? 'Wähle die Aktionen aus, die du hier starten möchtest.'
                  : 'Speichere zuerst eine Aktion unter „Apps & Integrationen“.'}
              </p>
            )}
            {!!savedActions.length && (
              <button onClick={() => open('actions')}>
                <Bookmark />
                Aktionen zuordnen
              </button>
            )}
            <button onClick={integrations}>
              <AppWindow />
              Apps & Integrationen
            </button>
          </div>
        );
      case 'tools':
        return (
          <div className="stack">
            {create}
            <button onClick={library}>
              <LayoutGrid />
              Vorlagen ansehen
            </button>
            <button onClick={() => launch('adopt')}>
              <FilePenLine />
              Git-Arbeit übernehmen
            </button>
          </div>
        );
      case 'running':
      case 'recent': {
        const list =
          id === 'recent'
            ? local.slice(0, 5)
            : local.filter((run) => run.cursor < run.workflow.steps.length);
        return list.length ? (
          <div className="stack">
            {list.map((r) => (
              <button key={r.id} className="plain" onClick={() => showRun(r)}>
                <ListChecks />
                <span>
                  {r.title}
                  <small>
                    {approvalStatus(r) ?? r.workflow.steps[r.cursor]?.label ?? 'Abgeschlossen'}
                  </small>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p>
            {id === 'recent'
              ? 'Noch kein Durchlauf in diesem Workspace.'
              : 'Hier erscheinen deine offenen Durchläufe.'}
          </p>
        );
      }
    }
  }
  return (
    <article className="dashboard">
      <div className="between title">
        <div>
          <small className="eyebrow">Workspace</small>
          <h1>
            <span className={'dot ' + space.color} />
            {space.name}
          </h1>
        </div>
        <div className="row">
          <button
            className="icon"
            aria-label="Workspace bearbeiten"
            title="Workspace bearbeiten"
            onClick={edit}
          >
            <Pencil />
          </button>
          {!!space.panels.length && (
            <>
              <button onClick={() => toggle(!arrange)}>
                <Settings2 />
                {arrange ? 'Fertig' : 'Layout anpassen'}
              </button>
              <button className="primary" onClick={() => open('panels')}>
                <Plus />
                Widget hinzufügen
              </button>
            </>
          )}
        </div>
      </div>
      {!space.panels.length ? (
        <section className="empty empty-space">
          <div className="empty-symbol">
            <LayoutGrid />
          </div>
          <h2>Was brauchst du in diesem Workspace?</h2>
          <p>Wähle die Apps, Notizen und Workflows, die du hier sehen möchtest.</p>
          <div className="row">
            <button className="primary" onClick={() => open('panels')}>
              <Plus />
              Widget hinzufügen
            </button>
            {pin}
            {addWeb}
          </div>
        </section>
      ) : (
        <WidgetGrid
          layout={space.panels}
          arrange={arrange}
          widget={widget}
          change={(next) => {
            change({ ...space, panels: next });
            if (!next.length) toggle(false);
          }}
          headers={headers}
          removable
        />
      )}
      {dialog === 'panels' && (
        <Dialog title="Widgets auswählen" close={close}>
          <p>Ausgeblendete Widgets behalten ihre Inhalte.</p>
          <div className="stack">
            {panels.map((id) => {
              const [name, Icon] = headers[id];
              const visible = space.panels.includes(id);
              return (
                <button
                  className="picker"
                  key={id}
                  aria-pressed={visible}
                  onClick={() =>
                    change({
                      ...space,
                      panels: visible ? space.panels.filter((p) => p !== id) : add(id),
                    })
                  }
                >
                  <Icon />
                  <span>
                    {name}
                    <small>{descriptions[id]}</small>
                  </span>
                  {visible ? <Check /> : <Plus />}
                </button>
              );
            })}
          </div>
          <button
            className="primary"
            onClick={() => {
              if (!space.panels.length) toggle(false);
              close();
            }}
          >
            Fertig
          </button>
        </Dialog>
      )}
      {(dialog === 'pins' || choosingActions) && (
        <Dialog title={choosingActions ? 'Aktionen zuordnen' : 'Workflows zuordnen'} close={close}>
          {options.map((plan) => (
            <button
              key={plan.id}
              className="picker"
              aria-pressed={selection.includes(plan.id)}
              onClick={() =>
                change({
                  ...space,
                  panels: add(choosingActions ? 'actions' : 'flows'),
                  [choosingActions ? 'pinnedActions' : 'pinned']: selection.includes(plan.id)
                    ? selection.filter((p) => p !== plan.id)
                    : [...selection, plan.id],
                })
              }
            >
              <AppWindow />
              <span>{plan.name}</span>
              {selection.includes(plan.id) ? <Check /> : <Plus />}
            </button>
          ))}
          <button className="primary" onClick={close}>
            Fertig
          </button>
        </Dialog>
      )}
      {dialog === 'link' && (
        <LinkForm
          original={link}
          space={space}
          close={close}
          save={(next) => {
            change({
              ...space,
              panels: add('links'),
              links: link
                ? space.links.map((item) => (item === link ? next : item))
                : [...space.links, next],
            });
            close();
          }}
        />
      )}
    </article>
  );
}
