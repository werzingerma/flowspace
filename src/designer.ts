import { actions, validStep, type Step } from './actions.ts';
import { connectionError, identify, standalone, type Node } from './bindings.ts';
import type { Template } from './workflow.ts';

export type Draft = Omit<Template, 'steps'> & { steps: Node[] };
export function draftOf(plan?: Template): Draft {
  return { id: plan?.id ?? '', name: plan?.name ?? '', steps: identify(plan?.steps ?? []) };
}

export function linkable(steps: Node[], from: number, to: number) {
  return (
    from >= 0 &&
    to > from &&
    to < steps.length &&
    !!actions[steps[from].kind].textOutput &&
    !!actions[steps[to].kind].textInput
  );
}

export function linkSteps(steps: Node[], from: number, to: number) {
  if (!linkable(steps, from, to)) return steps;
  return steps.map((step, i) => (i === to ? { ...step, source: steps[from].id } : step));
}

export function insertStep(steps: Node[], before: number, action: Step) {
  const node = { ...standalone(action), id: crypto.randomUUID() };
  const next = [...steps];
  next.splice(before, 0, node);
  // Suggest only an immediate predecessor. Never silently change existing edges.
  return linkSteps(next, before - 1, before);
}

export function duplicateStep(steps: Node[], index: number) {
  const copy = { ...steps[index], id: crypto.randomUUID(), label: steps[index].label + ' · Kopie' };
  const next = [...steps];
  next.splice(index + 1, 0, copy);
  return next;
}

export function stepError(steps: Step[], index: number) {
  if (!validStep(steps[index])) return 'Name oder Einstellungen prüfen.';
  return connectionError(steps, index);
}
