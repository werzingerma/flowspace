import { useState } from 'react';
import { ArrowRight, Bookmark, Copy, Trash2 } from 'lucide-react';
import { actionDescription, actions, apps, validStep, type Step } from './actions.ts';
import { desktop } from './adapters.ts';
import { nameTaken, saveAction, type SavedAction } from './state.ts';
import { Dialog } from './Dashboard.tsx';
import ActionFields from './ActionFields.tsx';

export type ActionLibrary = {
  savedActions: SavedAction[];
  changeActions: (next: SavedAction[]) => void;
};

export function ActionDialog({
  initial,
  savedActions,
  changeActions,
  useStep,
  close,
}: ActionLibrary & {
  initial: { step: Step; id?: string };
  useStep?: (step: Step) => void;
  close: () => void;
}) {
  const [step, setStep] = useState(initial.step);
  const [id, setId] = useState(initial.id);
  const [removing, confirmRemoval] = useState(false);
  const duplicate = nameTaken(savedActions, step, id);
  const valid = validStep(step);
  const action = actions[step.kind];
  const app = apps[action.app];

  if (removing)
    return (
      <Dialog title="Aktion löschen?" close={() => confirmRemoval(false)}>
        <p>
          „{initial.step.label}“ wird aus „Meine Aktionen“ und allen Workspace-Widgets entfernt.
          Bestehende Workflows und Durchläufe bleiben unverändert.
        </p>
        <div className="row">
          <button onClick={() => confirmRemoval(false)}>Abbrechen</button>
          <button
            className="danger"
            onClick={() => {
              changeActions(savedActions.filter((a) => a.id !== id));
              close();
            }}
          >
            Aktion löschen
          </button>
        </div>
      </Dialog>
    );
  return (
    <Dialog title={id ? 'Aktion bearbeiten' : action.label} close={close}>
      <form
        className="stack action-editor"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid && !duplicate) {
            changeActions(saveAction(savedActions, step, id));
            close();
          }
        }}
      >
        <div className="contract">
          <small className="eyebrow">
            {app.name}
            {id && ' · ' + action.label}
          </small>
          <p>{actionDescription(step.kind, desktop)}</p>
          <dl>
            <dt>Eingabe</dt>
            <dd>{action.input}</dd>
            <dt>Ergebnis</dt>
            <dd>{action.output}</dd>
          </dl>
          {!desktop && app.preview === 'simulated' && step.kind !== 'review' && (
            <small className="warn">Im Browser wird diese Aktion simuliert.</small>
          )}
        </div>
        <label>
          Name der Aktion
          <input
            autoFocus
            required
            value={step.label}
            onChange={(e) => setStep({ ...step, label: e.target.value })}
          />
        </label>
        {duplicate && (
          <small className="warn" role="alert">
            Dieser Name ist bereits vergeben.
          </small>
        )}
        <ActionFields step={step} change={setStep} />
        <small>
          {id
            ? 'Workspace-Widgets verwenden die neue Version. Bereits eingefügte Schritte bleiben unverändert.'
            : 'Gespeicherte Aktionen sind in allen Workspaces verfügbar. Trage keine Zugangsdaten ein.'}
        </small>
        <div className="row">
          {id && (
            <>
              <button
                type="button"
                className="icon danger"
                title="Aktion löschen"
                aria-label="Aktion löschen"
                onClick={() => confirmRemoval(true)}
              >
                <Trash2 />
              </button>
              <button
                type="button"
                onClick={() => {
                  setId(undefined);
                  setStep({ ...step, label: step.label + ' · Kopie' });
                }}
              >
                <Copy />
                Duplizieren
              </button>
            </>
          )}
          {!id && useStep && (
            <button
              type="button"
              disabled={!valid}
              onClick={() => useStep({ ...step, label: step.label.trim() })}
            >
              Im Workflow nutzen
              <ArrowRight />
            </button>
          )}
          <span className="spacer" />
          <button className="primary" type="submit" disabled={!valid || duplicate}>
            <Bookmark />
            {id ? 'Änderungen speichern' : 'Aktion speichern'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
