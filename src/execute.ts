import { inputText, outputPatch } from './bindings.ts';
import { validStep } from './actions.ts';
import { exportNotes, inspect, perform, observe, checkDiffs, type Plan } from './adapters.ts';
import { openLink } from './links.ts';
import { checkState, hasPassedCheck, readRepositories } from './repositories.ts';
import { complete, shortName, type Run } from './workflow.ts';

const adapters = {
  exportNotes,
  inspect,
  perform,
  observe,
  checkDiffs,
  openLink,
  copy: (text: string) => navigator.clipboard.writeText(text),
};

export type ActionResult =
  | { status: 'cancelled' }
  | { status: 'prepared'; plan: Plan }
  | { status: 'done'; changes: Partial<Run> }
  | { status: 'failed'; error: string; feedback: string[]; changes: Partial<Run> };

export function renderNotes(pattern: string, { title, notes }: Pick<Run, 'title' | 'notes'>) {
  // A single literal pass keeps pasted tokens and replacement characters intact.
  const text = pattern.replace(/{{(titel|notizen|text)}}/g, (_, key) =>
    key === 'titel' ? title : notes,
  );
  return /{{(notizen|text)}}/.test(pattern) ? text : [notes, text].filter(Boolean).join('\n\n');
}

export function formatPreview(run: Run) {
  const step = run.workflow.steps[run.cursor];
  if (!validStep(step) || step.kind !== 'format') throw Error('Textvorlage fehlt.');
  return renderNotes(step.pattern, { title: run.title, notes: inputText(run) });
}

// Called only on launch and after an intentional step transition. The
// automatic path is pure, leaves editable notes alone and has no adapters.
export function advanceLocal(run: Run): Run {
  let next = run;
  for (
    let step = next.workflow.steps[next.cursor];
    step?.kind === 'format' && step.automatic;
    step = next.workflow.steps[next.cursor]
  ) {
    const text = formatPreview(next);
    if (!text.trim()) break;
    next = {
      ...complete(next, step.label + ' · Automatisch formatiert'),
      ...outputPatch(next, text),
    };
  }
  return next;
}

export function updateRun(run: Run, patch: Partial<Run>): Run {
  const next = { ...run, ...patch };
  return next.cursor === run.cursor + 1 ? advanceLocal(next) : next;
}

function requireNotes(notes: string) {
  if (!notes.trim()) throw Error('Bitte zuerst die Notizen ausfüllen.');
  return notes;
}

// A recheck is independent of the current step, including after completion.
// Return only the changed fields so concurrent UI edits survive asynchronous work.
export async function executeStep(
  run: Run,
  { plan, recheck = false }: { plan?: Plan; recheck?: boolean } = {},
  overrides: Partial<typeof adapters> = {},
): Promise<ActionResult> {
  const ports = { ...adapters, ...overrides };
  const step = run.workflow.steps[run.cursor];
  const checking = recheck || step?.kind === 'check';
  const feedback: string[] = [];
  function done(
    message: string,
    changes: Pick<Partial<Run>, 'notes' | 'outputs'> = {},
  ): ActionResult {
    const { cursor, events } = complete(run, message);
    return { status: 'done', changes: { cursor, events, ...changes } };
  }

  try {
    if (!recheck) {
      if (!validStep(step)) throw Error('Bitte die Aktion prüfen.');
      const kind = step.kind;
      switch (kind) {
        case 'web':
          await ports.openLink(step.url);
          return done(step.label + ' · Link aufgerufen');
        case 'write':
          requireNotes(run.notes);
          return done(step.label + ' · Notizen übernommen', outputPatch(run, run.notes));
        case 'format': {
          const notes = requireNotes(formatPreview(run));
          return done(step.label + ' · Vorlage übernommen', {
            ...(!step.automatic ? { notes } : {}),
            ...outputPatch(run, notes),
          });
        }
        case 'export': {
          const status = await ports.exportNotes(step.filename, requireNotes(inputText(run)));
          if (status === 'cancelled') return { status };
          return done(
            step.label + (status === 'saved' ? ' · Datei gespeichert' : ' · Download angefordert'),
          );
        }
        case 'copy':
          await ports.copy(requireNotes(inputText(run)));
          return done(step.label + ' · Kopiert');
        case 'approve':
          throw Error('Der Text muss ausdrücklich freigegeben werden.');
        case 'manual':
          return done(step.label + ' · Manuell bestätigt');
        case 'review':
          // The editor can still change files while this window has focus.
          if (hasPassedCheck(run)) {
            const live = await readRepositories(run.paths, (path) => ports.observe(run, path));
            if (checkState(run, live) !== 'current')
              throw Error('Git-Stand geändert oder nicht verfügbar. Diffs erneut prüfen.');
          }
          if (
            !run.message.trim() &&
            step.id &&
            run.workflow.steps.some((s) => s.source === step.id)
          )
            throw Error('Bitte den Commit-Vorschlag für die nächsten Schritte ausfüllen.');
          return done(step.label, outputPatch(run, run.message));
        case 'calendar':
          throw Error('Bitte den Termin prüfen und speichern.');
        case 'mail':
          throw Error('Bitte die Übergabe an die Mail-App bestätigen.');
        case 'import':
        case 'release':
          throw Error('Bitte zuerst die Vorschau prüfen und übernehmen.');
        case 'report':
          throw Error('Bitte zuerst die Tagesentwürfe übernehmen.');
        case 'prepare':
          if (!plan) {
            const bases: Plan = {};
            for (const path of run.paths) bases[path] = await ports.inspect(run, path);
            return { status: 'prepared', plan: bases };
          }
          break;
        case 'check':
        case 'editor':
          break;
        default:
          throw Error('Unbekannte Aktion ' + (kind satisfies never));
      }
    }

    if (!run.paths.length) throw Error('Bitte ein Repository auswählen.');
    const checked: Record<string, string> = {};
    for (const path of run.paths) {
      try {
        if (checking) {
          checked[path] = await ports.checkDiffs(run, path);
          feedback.push(shortName(path) + ' · Diffs geprüft');
        } else
          feedback.push(shortName(path) + ' · ' + (await ports.perform(run, path, plan?.[path])));
      } catch (e) {
        throw Error(shortName(path) + ' · ' + String(e));
      }
    }
    const event = (recheck ? 'Diffs erneut geprüft' : step.label) + ' — ' + feedback.join(', ');
    if (!checking) return done(event);
    return {
      status: 'done',
      changes: { cursor: run.cursor + (recheck ? 0 : 1), checked, events: [...run.events, event] },
    };
  } catch (e) {
    const error = String(e);
    return {
      status: 'failed',
      error,
      feedback,
      changes: {
        ...(checking ? { checked: undefined } : {}),
        events: [...run.events, ...feedback, 'Abgebrochen: ' + error],
      },
    };
  }
}
