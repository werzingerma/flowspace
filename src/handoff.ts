import type { Run } from './workflow.ts';

export type FormDraft = {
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
  return (
    draft.kind === 'mail' &&
    typeof draft.recipient === 'string' &&
    typeof draft.subject === 'string'
  );
}
