import { actions, apps, createStep, kinds } from './actions.ts';
import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Save, Trash2, Play } from 'lucide-react';
import { webUrl, type WebLink } from './links.ts';
import { validStep, move, templates, type Template, type StepKind } from './workflow.ts';
import { symbols } from './Execution.tsx';

const blank = (): Template => ({ id: '', name: '', steps: [] });
type Props = {
  initial?: Template;
  links?: WebLink[];
  scoped?: boolean;
  onDirty?: (dirty: boolean) => void;
  custom: Template[];
  change: (templates: Template[], saved?: Template) => void;
  launch: (id: string) => void;
};
export default function Builder({
  custom,
  change,
  launch,
  initial,
  links = [],
  scoped,
  onDirty,
}: Props) {
  const [draft, setDraft] = useState(() => initial ?? blank());
  const [drag, setDrag] = useState(-1);
  const [dirty, flag] = useState(false);
  const builtIn = templates.some((t) => t.id === draft.id);
  const valid = !!draft.name.trim() && draft.steps.length > 0 && draft.steps.every(validStep);
  function replace(t: Template) {
    setDraft(t);
    flag(false);
    onDirty?.(false);
  }
  function edit(patch: Partial<Template>) {
    setDraft({ ...draft, ...patch });
    flag(true);
    onDirty?.(true);
  }
  function shift(i: number, j: number) {
    edit({ steps: move(draft.steps, i, j) });
  }
  function save() {
    const copy = { ...draft, name: draft.name.trim(), id: draft.id || crypto.randomUUID() };
    change(draft.id ? custom.map((t) => (t.id === draft.id ? copy : t)) : [...custom, copy], copy);
    replace(copy);
  }
  function action(kind: StepKind, link?: WebLink) {
    const Icon = symbols[kind];
    const label = link?.name ?? actions[kind].label;
    return (
      <button
        key={link ? link.url + ' ' + link.name : kind}
        onClick={() =>
          edit({
            steps: [...draft.steps, link ? { kind, label, url: link.url } : createStep(kind)],
          })
        }
      >
        <Icon />
        {label}
        <span className="spacer" />
        <Plus />
      </button>
    );
  }
  return (
    <article className="builder">
      <div className="between title">
        <div>
          <small className="eyebrow">{builtIn ? 'Vorlage' : 'Meine Workflows'}</small>
          <h1>{builtIn ? draft.name : draft.id ? 'Workflow bearbeiten' : 'Workflow erstellen'}</h1>
        </div>

        {draft.id && (
          <button onClick={() => replace({ ...draft, id: '', name: draft.name + ' · Kopie' })}>
            <Copy />
            {builtIn ? 'Als Kopie anpassen' : 'Duplizieren'}
          </button>
        )}
        {!builtIn && draft.id && (
          <button
            aria-label="Workflow löschen"
            onClick={async () => {
              if (
                await window.confirm('Workflow löschen? Bestehende Durchläufe bleiben erhalten.')
              ) {
                change(custom.filter((t) => t.id !== draft.id));
                replace(blank());
              }
            }}
          >
            <Trash2 />
          </button>
        )}
        {draft.id && !dirty && (
          <button className="primary" onClick={() => launch(draft.id)}>
            <Play />
            Workflow starten
          </button>
        )}
        {!builtIn && (!draft.id || dirty) && (
          <button className="primary" disabled={!valid} onClick={save}>
            <Save />
            Speichern
          </button>
        )}
      </div>
      {dirty && <small className="warn">Entwurf noch nicht gespeichert</small>}
      <div className="canvas">
        <div className="track">
          {builtIn ? (
            <h2>{draft.name}</h2>
          ) : (
            <input
              aria-label="Workflow-Name"
              placeholder="Name des Workflows"
              value={draft.name}
              onChange={(e) => edit({ name: e.target.value })}
            />
          )}
          {draft.steps.map((step, i) => {
            const Icon = symbols[step.kind];
            return (
              <div
                key={i}
                className="node"
                draggable={!builtIn}
                onDragStart={(e) => {
                  setDrag(i);
                  e.dataTransfer.setData('text/plain', String(i));
                }}
                onDragOver={(e) => e.preventDefault()}
                onDragEnd={() => setDrag(-1)}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!builtIn) shift(drag, i);
                  setDrag(-1);
                }}
              >
                {!builtIn && <GripVertical />}
                <span className="nodeIcon">
                  <Icon />
                </span>
                <div className="stepLabel">
                  <small>
                    {i + 1} · {actions[step.kind].label}
                  </small>
                  {builtIn ? (
                    <strong>{step.label}</strong>
                  ) : (
                    <input
                      aria-label={'Schritt ' + (i + 1)}
                      value={step.label}
                      onChange={(e) =>
                        edit({
                          steps: draft.steps.map((s, k) =>
                            k === i ? { ...s, label: e.target.value } : s,
                          ),
                        })
                      }
                    />
                  )}
                  {!builtIn && step.kind === 'web' && (
                    <>
                      <input
                        aria-label={'Web-Adresse für Schritt ' + (i + 1)}
                        type="url"
                        required
                        placeholder="https://…"
                        value={step.url ?? ''}
                        onChange={(e) =>
                          edit({
                            steps: draft.steps.map((s, k) =>
                              k === i ? { ...s, url: e.target.value } : s,
                            ),
                          })
                        }
                      />
                      {!webUrl(step.url ?? '') && (
                        <small className="warn">HTTPS-Link ohne Zugangsdaten eingeben.</small>
                      )}
                    </>
                  )}
                </div>
                {!builtIn && (
                  <>
                    <button
                      className="icon"
                      aria-label="Nach oben"
                      disabled={!i}
                      onClick={() => shift(i, i - 1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      className="icon"
                      aria-label="Nach unten"
                      disabled={i === draft.steps.length - 1}
                      onClick={() => shift(i, i + 1)}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      aria-label="Schritt entfernen"
                      className="icon"
                      onClick={() => edit({ steps: draft.steps.filter((_, k) => k !== i) })}
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
              </div>
            );
          })}
          {!draft.steps.length && (
            <p>Wähle deinen ersten Schritt. Seine Bezeichnung kannst du direkt im Ablauf ändern.</p>
          )}
        </div>
        <div className="panel palette">
          <h3>{builtIn ? 'Standardvorlage' : 'Schritt hinzufügen'}</h3>
          {builtIn ? (
            <p>Wähle „Als Kopie anpassen“, um die Schritte zu bearbeiten und neu anzuordnen.</p>
          ) : (
            <>
              {kinds.filter((k) => apps[actions[k].app].group === 'personal').map((k) => action(k))}
              {links.length > 0 && (
                <>
                  <small className="eyebrow">
                    {scoped ? 'Aus diesem Workspace' : 'Meine Web-Apps'}
                  </small>
                  {links.map((link) => action('web', link))}
                </>
              )}
              <details>
                <summary>Entwicklung</summary>
                <div className="dev-actions">
                  {kinds
                    .filter((k) => apps[actions[k].app].group === 'development')
                    .map((k) => action(k))}
                </div>
              </details>
              <p>
                Ziehe Schritte in die gewünschte Reihenfolge oder verwende die Pfeile. Änderungen
                gelten für neue Durchläufe.
              </p>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
