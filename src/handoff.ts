import type { Run } from './workflow.ts';

export type FormDraft =
  | ({ kind: 'calendar'; stepId: string } & import('./calendar.ts').Appointment)
  | {
      kind: 'mail';
      stepId: string;
      recipient: string;
      subject: string;
    };

// Incomplete fields must survive restarts. Validate the final values again at dispatch.
export function validForm(run: Run) {
  const draft = run.form;
  if (draft === undefined) return true;
  const step = run.workflow.steps[run.cursor];
  if (!draft || !step?.id || draft.stepId !== step.id || draft.kind !== step.kind) return false;
  if (draft.kind === 'calendar')
    return [draft.title, draft.place, draft.startsAt, draft.minutes].every(
      (x) => typeof x === 'string',
    );
  return (
    draft.kind === 'mail' &&
    typeof draft.recipient === 'string' &&
    typeof draft.subject === 'string'
  );
}
