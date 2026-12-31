import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Save, Trash2, Play } from 'lucide-react';
import { webUrl } from './links.ts';
import { validStep, labels, move, templates, type Template, type StepKind } from './workflow.ts';
import { symbols } from './Execution.tsx';

const blank = (): Template => ({ id: '', name: '', steps: [] });
type Props = {
  custom: Template[];
  change: (templates: Template[]) => void;
  launch: (id: string) => void;
};
export default function Builder({ custom, change, launch }: Props) {
  const [draft, setDraft] = useState(templates[0]);
  const [drag, setDrag] = useState(-1);
  const [dirty, flag] = useState(false);
  const builtIn = templates.some((t) => t.id === draft.id);
  const valid = !!draft.name.trim() && draft.steps.length > 0 && draft.steps.every(validStep);
  function replace(t: Template) {
    setDraft(t);
    flag(false);
  }
  function edit(patch: Partial<Template>) {
    setDraft({ ...draft, ...patch });
    flag(true);
  }
  function shift(i: number, j: number) {
    edit({ steps: move(draft.steps, i, j) });
  }
  function save() {
    const copy = { ...draft, name: draft.name.trim(), id: draft.id || crypto.randomUUID() };
    change(draft.id ? custom.map((t) => (t.id === draft.id ? copy : t)) : [...custom, copy]);
    replace(copy);
  }
  const kinds = Object.keys(labels) as StepKind[];
  return (
    <article className="builder">
      <div className="between title">
        <div>
          <small className="eyebrow">Vorlagen und eigene Abläufe</small>
          <h1>Workflow-Builder</h1>
        </div>
        <button onClick={() => replace(blank())}>
          <Plus />
          Leer starten
        </button>
      </div>
      <div className="toolbar">
        <select
          aria-label="Vorlage"
          value={draft.id}
          onChange={(e) =>
            replace([...templates, ...custom].find((t) => t.id === e.target.value) ?? blank())
          }
        >
          <option value="">Neuer Workflow</option>
          <optgroup label="Vorlagen">
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Eigene Workflows">
            {custom.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </optgroup>
        </select>
        <button onClick={() => replace({ ...draft, id: '', name: draft.name + ' · Kopie' })}>
          <Copy />
          Duplizieren
        </button>
        {!builtIn && draft.id && (
          <button
            aria-label="Vorlage löschen"
            onClick={async () => {
              if (await window.confirm('Vorlage löschen? Laufende Aufgaben bleiben erhalten.')) {
                change(custom.filter((t) => t.id !== draft.id));
                replace(templates[0]);
              }
            }}
          >
            <Trash2 />
          </button>
        )}
        <span className="spacer" />
        {draft.id && !dirty && (
          <button className="primary" onClick={() => launch(draft.id)}>
            <Play />
            Aufgabe starten
          </button>
        )}
        {!builtIn && (!draft.id || dirty) && (
          <button className="primary" disabled={!valid} onClick={save}>
            <Save />
            Speichern
          </button>
        )}
      </div>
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
                    {i + 1} · {labels[step.kind]}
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
          {!draft.steps.length && <p>Füge rechts den ersten Schritt hinzu.</p>}
        </div>
        <div className="panel palette">
          <h3>{builtIn ? 'Standardvorlage' : 'Schritt hinzufügen'}</h3>
          {builtIn ? (
            <p>
              Dupliziere die Vorlage, um Schritte zu benennen und per Drag-and-drop zu verschieben.
            </p>
          ) : (
            <>
              {kinds.map((kind) => {
                const Icon = symbols[kind];
                return (
                  <button
                    key={kind}
                    onClick={() => edit({ steps: [...draft.steps, { kind, label: labels[kind] }] })}
                  >
                    <Icon />
                    {labels[kind]}
                    <span className="spacer" />
                    <Plus />
                  </button>
                );
              })}
              <p>
                Ziehe Schritte in die gewünschte Reihenfolge oder verwende die Pfeiltasten.
                Speichern ändert nur künftige Aufgaben.
              </p>
            </>
          )}
          {dirty && <small className="warn">Entwurf noch nicht gespeichert.</small>}
        </div>
      </div>
    </article>
  );
}
