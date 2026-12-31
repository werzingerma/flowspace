import { inputText, outputPatch } from './bindings.ts';
import type { Run } from './workflow.ts';

export type Revision = { stepId: string; text: string; editing: boolean };
export type Decision = 'revise' | 'submit' | 'approve';

export function approvalStatus(run: Run) {
  if (run.workflow.steps[run.cursor]?.kind === 'approve')
    return run.revision?.editing ? 'In Überarbeitung' : 'Freigabe ausstehend';
}

export function validRevision(run: Run) {
  const draft = run.revision;
  if (draft === undefined) return true;
  const step = run.workflow.steps[run.cursor];
  return (
    step?.kind === 'approve' &&
    typeof draft?.stepId === 'string' &&
    step.id === draft.stepId &&
    typeof draft.text === 'string' &&
    typeof draft.editing === 'boolean' &&
    (draft.editing || !!draft.text.trim())
  );
}

export function approvalText(run: Run) {
  return run.revision?.text ?? inputText(run);
}

// Only a deliberate approval publishes this version. Editing and resubmitting
// never rewind earlier effects or advance the workflow.
export function decide(run: Run, decision: Decision): Partial<Run> {
  const step = run.workflow.steps[run.cursor];
  if (step?.kind !== 'approve' || !step.id || !validRevision(run))
    throw Error('Keine offene Freigabe.');
  const text = approvalText(run);
  const event = (status: string) => [...run.events, step.label + ' · ' + status];
  if (decision === 'revise' && !run.revision?.editing) {
    return {
      revision: { stepId: step.id, text, editing: true },
      events: event('Zur Überarbeitung zurückgegeben'),
    };
  }
  if (!text.trim()) throw Error('Der Text ist leer.');
  if (decision === 'submit' && run.revision?.editing) {
    return {
      revision: { stepId: step.id, text, editing: false },
      events: event('Erneut vorgelegt'),
    };
  }
  if (decision === 'approve' && !run.revision?.editing) {
    return {
      revision: undefined,
      cursor: run.cursor + 1,
      events: event('Freigegeben'),
      ...outputPatch(run, text),
    };
  }
  throw Error('Bitte die Überarbeitung zuerst abschließen.');
}
