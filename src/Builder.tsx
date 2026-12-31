import { useState } from 'react';
import { Copy, Play, Redo2, Save, Trash2, Undo2 } from 'lucide-react';
import { ActionDialog, type ActionLibrary } from './ActionDialog.tsx';
import { FlowBoard, type Drag } from './FlowBoard.tsx';
import { Inspector, Palette } from './BuilderPanels.tsx';
import { standalone, validSteps, type Node } from './bindings.ts';
import {
  draftOf,
  duplicateStep,
  insertStep,
  linkSteps,
  stepError,
  type Draft,
} from './designer.ts';
import type { WebLink } from './links.ts';
import { move, templates, type Template, type Step } from './workflow.ts';
import './builder.css';

type Props = ActionLibrary & {
  initial?: Template;
  links?: WebLink[];
  scoped?: boolean;
  dirty: boolean;
  onDirty: (dirty: boolean) => void;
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
  dirty,
  onDirty,
  ...library
}: Props) {
  const [savingAction, chooseAction] = useState<Step>();
  const [draft, setDraft] = useState(() => draftOf(initial));
  const [undo, setUndo] = useState<Draft[]>([]);
  const [redo, setRedo] = useState<Draft[]>([]);
  const [selected, select] = useState(0);
  const [inserting, insertAt] = useState<number>();
  const [drag, setDrag] = useState<Drag>();
  const { steps } = draft;
  const builtIn = templates.some((t) => t.id === draft.id);
  const valid = !!draft.name.trim() && validSteps(steps);
  const problem = steps.findIndex((_, i) => stepError(steps, i));
  function display(next: Draft, index: number) {
    setDraft(next);
    select(Math.max(0, Math.min(index, next.steps.length - 1)));
    insertAt(undefined);
    setDrag(undefined);
  }
  function reset(next: Draft, changed = false) {
    display(next, 0);
    setUndo([]);
    setRedo([]);
    onDirty(changed);
  }
  function edit(patch: Partial<Draft>, index = selected) {
    setUndo([...undo.slice(-49), draft]);
    setRedo([]);
    display({ ...draft, ...patch }, index);
    onDirty(true);
  }
  function travel(back: boolean) {
    const stack = back ? undo : redo;
    const next = stack.at(-1);
    if (!next) return;
    if (back) {
      setUndo(undo.slice(0, -1));
      setRedo([...redo, draft]);
    } else {
      setRedo(redo.slice(0, -1));
      setUndo([...undo, draft]);
    }
    display(next, selected);
    onDirty(true);
  }
  function update(node: Node) {
    edit({ steps: steps.map((s) => (s.id === node.id ? node : s)) });
  }
  function add(step: Step, index = inserting ?? steps.length) {
    edit({ steps: insertStep(steps, index, step) }, index);
  }
  function shift(from: number, to: number) {
    if (from !== to) edit({ steps: move(steps, from, to) }, to);
  }
  function save() {
    if (!valid || builtIn) return;
    const copy = { ...draft, name: draft.name.trim(), id: draft.id || crypto.randomUUID() };
    change(draft.id ? custom.map((t) => (t.id === draft.id ? copy : t)) : [...custom, copy], copy);
    setDraft(copy);
    onDirty(false);
    setUndo([]);
    setRedo([]);
    insertAt(undefined);
  }
  return (
    <article
      className="builder"
      onKeyDown={(e) => {
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === 'z' &&
          !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
        ) {
          e.preventDefault();
          travel(!e.shiftKey);
        }
        if (e.key === 'Escape') insertAt(undefined);
      }}
    >
      {savingAction && (
        <ActionDialog
          {...library}
          initial={{ step: savingAction }}
          close={() => chooseAction(undefined)}
        />
      )}
      <div className="builder-head">
        <div className="draft-name">
          <small className="eyebrow">
            {builtIn ? 'Vorlage' : draft.id ? 'Workflow bearbeiten' : 'Workflow erstellen'}
          </small>
          {builtIn ? (
            <h1>{draft.name}</h1>
          ) : (
            <input
              aria-label="Workflow-Name"
              placeholder="Name des Workflows"
              value={draft.name}
              onChange={(e) => edit({ name: e.target.value })}
            />
          )}
        </div>
        {!builtIn && (
          <div className="row">
            <button
              className="icon"
              title="Rückgängig"
              aria-label="Rückgängig"
              disabled={!undo.length}
              onClick={() => travel(true)}
            >
              <Undo2 />
            </button>
            <button
              className="icon"
              title="Wiederholen"
              aria-label="Wiederholen"
              disabled={!redo.length}
              onClick={() => travel(false)}
            >
              <Redo2 />
            </button>
          </div>
        )}
        {draft.id && (
          <button
            aria-label={builtIn ? 'Als Kopie anpassen' : 'Duplizieren'}
            title="Duplizieren"
            onClick={() => reset({ ...draft, id: '', name: draft.name + ' · Kopie' }, true)}
          >
            <Copy />
            {builtIn ? 'Als Kopie anpassen' : <span>Duplizieren</span>}
          </button>
        )}
        {!builtIn && draft.id && (
          <button
            className="icon"
            aria-label="Workflow löschen"
            onClick={async () => {
              if (
                await window.confirm('Workflow löschen? Bestehende Durchläufe bleiben erhalten.')
              ) {
                change(custom.filter((t) => t.id !== draft.id));
                reset(draftOf());
              }
            }}
          >
            <Trash2 />
          </button>
        )}
        {draft.id && !dirty ? (
          <button className="primary" onClick={() => launch(draft.id)}>
            <Play />
            Workflow starten
          </button>
        ) : (
          <button className="primary" disabled={!valid} onClick={save}>
            <Save />
            Speichern
          </button>
        )}
      </div>
      {problem >= 0 && (
        <div role="alert">
          <button className="problem full" onClick={() => select(problem)}>
            Schritt {problem + 1} · {stepError(steps, problem)}
          </button>
        </div>
      )}
      <div className="designer" data-preset={builtIn} data-empty={!steps.length}>
        {!builtIn && (
          <Palette
            links={links}
            scoped={scoped}
            saved={library.savedActions}
            add={add}
            setDrag={setDrag}
            at={inserting}
          />
        )}
        <FlowBoard
          steps={steps}
          selected={selected}
          readonly={builtIn}
          select={(i) => {
            select(i);
            insertAt(undefined);
          }}
          inserting={inserting}
          insertAt={insertAt}
          drag={drag}
          setDrag={setDrag}
          add={add}
          shift={shift}
          connect={(from, to) => edit({ steps: linkSteps(steps, from, to) }, to)}
          example={() =>
            edit(
              {
                ...draftOf(templates.find((t) => t.id === 'update')),
                id: '',
                name: draft.name.trim() || 'Mein Wochenupdate',
              },
              2,
            )
          }
        />
        {steps[selected] && (
          <Inspector
            key={steps[selected].id}
            steps={steps}
            index={selected}
            readonly={builtIn}
            change={update}
            connectTo={(to) => edit({ steps: linkSteps(steps, selected, to) }, to)}
            shift={(to) => shift(selected, to)}
            duplicate={() => edit({ steps: duplicateStep(steps, selected) }, selected + 1)}
            remove={() => edit({ steps: steps.filter((_, i) => i !== selected) })}
            keep={() => chooseAction(standalone(steps[selected]))}
          />
        )}
      </div>
    </article>
  );
}
