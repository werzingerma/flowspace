import { actions, validStep, type Step } from './actions.ts';
import type { Run, Template } from './workflow.ts';

export type Node = Step & { id: string };

// The order still drives execution. A named input is an additional dependency
// on an earlier text result and never an instruction to run that step again.
export function identify(steps: Step[]): Node[] {
  return steps.map((step) => ({ ...step, id: step.id ?? crypto.randomUUID() }));
}

export function snapshot(plan: Template): Template {
  return { ...plan, steps: identify(plan.steps) };
}

export function standalone(step: Step): Step {
  const clean = { ...step };
  delete clean.id;
  delete clean.source;
  delete clean.automatic;
  return clean;
}

export function producers(steps: Step[], index: number) {
  return steps.slice(0, index).filter((s): s is Node => !!s.id && !!actions[s.kind].textOutput);
}

export function sourceName(steps: Step[], step: Step) {
  if (step.source === undefined) return 'Aktuelle Notizen';
  if (step.source === 'title') return 'Titel des Durchlaufs';
  const i = steps.findIndex((s) => s.id === step.source);
  return i < 0 ? 'Quelle fehlt' : i + 1 + ' · ' + steps[i].label;
}

export function connectionError(steps: Step[], index: number) {
  const { kind, source } = steps[index];
  if (source === undefined) return;
  if (!actions[kind].textInput) return 'Diese Aktion hat keinen Texteingang.';
  if (source === 'title') return;
  const from = steps.findIndex((s) => s.id === source);
  if (from < 0) return 'Die Quelle wurde entfernt. Wähle eine neue Textquelle.';
  if (from >= index) return 'Die Quelle muss vor diesem Schritt liegen.';
  if (!actions[steps[from].kind].textOutput) return 'Die Quelle liefert keinen Text.';
}

export function validSteps(steps: Step[]) {
  if (!steps.length || !steps.every(validStep)) return false;
  const ids = new Set<string>();
  return steps.every((step, index) => {
    if (step.id !== undefined) {
      if (
        typeof step.id !== 'string' ||
        !/^[a-zA-Z0-9_-]+$/.test(step.id) ||
        step.id === 'title' ||
        Object.hasOwn(Object.prototype, step.id) ||
        ids.has(step.id)
      )
        return false;
      ids.add(step.id);
    }
    return !connectionError(steps, index);
  });
}

export function inputText(run: Run): string {
  const step = run.workflow.steps[run.cursor];
  const error = connectionError(run.workflow.steps, run.cursor);
  if (error) throw Error(error);
  if (step.source === undefined) return run.notes;
  if (step.source === 'title') return run.title;
  if (
    !run.outputs ||
    !Object.hasOwn(run.outputs, step.source) ||
    typeof run.outputs[step.source] !== 'string'
  )
    throw Error('Das verknüpfte Ergebnis fehlt.');
  return run.outputs[step.source];
}

export function outputPatch(run: Run, text: string): Pick<Run, 'outputs'> {
  const { id, kind } = run.workflow.steps[run.cursor];
  if (!actions[kind].textOutput) throw Error('Dieser Schritt liefert keinen Text.');
  // Earlier snapshots may have no step IDs and cannot contain bindings.
  return id ? { outputs: { ...run.outputs, [id]: text } } : {};
}

export function validOutputs(run: Run) {
  const {
    outputs,
    cursor,
    workflow: { steps },
  } = run;
  if (outputs !== undefined && (!outputs || typeof outputs !== 'object' || Array.isArray(outputs)))
    return false;
  if (
    steps.some(
      (s) =>
        (s.kind === 'approve' || s.kind === 'mail' || actions[s.kind].panel === 'source') && !s.id,
    )
  )
    return false;
  const past = steps.slice(0, cursor);
  if (
    past.some(
      (s) =>
        (s.kind === 'approve' || actions[s.kind].panel === 'source') &&
        (!s.id ||
          !Object.hasOwn(outputs ?? {}, s.id) ||
          typeof outputs?.[s.id] !== 'string' ||
          !outputs[s.id].trim()),
    )
  )
    return false;
  if (
    !Object.entries(outputs ?? {}).every(
      ([id, value]) =>
        typeof value === 'string' && past.some((s) => s.id === id && actions[s.kind].textOutput),
    )
  )
    return false;
  return steps.every(
    ({ source }) =>
      !source ||
      source === 'title' ||
      !past.some((s) => s.id === source) ||
      Object.hasOwn(outputs ?? {}, source),
  );
}
