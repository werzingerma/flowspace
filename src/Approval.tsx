import { Check, PencilLine, ShieldCheck, Eye } from 'lucide-react';
import { approvalText, decide } from './approval.ts';
import { sourceName } from './bindings.ts';
import type { Run } from './workflow.ts';

export default function Approval({
  run,
  busy,
  update,
}: {
  run: Run;
  busy: boolean;
  update: (patch: Partial<Run>) => void;
}) {
  const step = run.workflow.steps[run.cursor];
  const destinations = run.workflow.steps.flatMap((s, i) => (s.source === step.id ? [i + 1] : []));
  const draft = run.revision;
  const text = approvalText(run);
  return (
    <section className="approval panel stack">
      <div className="row">
        <ShieldCheck />
        <small className="eyebrow">
          {draft?.editing ? 'Überarbeitung' : 'Freigabe erforderlich'}
        </small>
      </div>
      <h2>{step.label}</h2>
      <small>
        {draft ? 'Eigene Überarbeitung' : 'Textquelle · ' + sourceName(run.workflow.steps, step)}
      </small>
      {draft?.editing ? (
        <>
          <textarea
            aria-label="Überarbeitung"
            rows={7}
            value={text}
            readOnly={busy}
            onChange={(e) => update({ revision: { ...draft, text: e.target.value } })}
          />
          <p>
            Die Überarbeitung bleibt hier gespeichert. Die ursprüngliche Quelle bleibt erhalten.
          </p>
          <button
            className="primary"
            disabled={busy || !text.trim()}
            onClick={() => update(decide(run, 'submit'))}
          >
            <Eye />
            Erneut vorlegen
          </button>
        </>
      ) : (
        <>
          <pre className="action-preview" aria-label="Text zur Freigabe">
            {text.trim() ? text : 'Noch kein Text. Wähle „Überarbeiten“, um Text einzugeben.'}
          </pre>
          <p>
            {destinations.length
              ? 'Diese Fassung wird als Textquelle für Schritt ' +
                destinations.join(', ') +
                ' gespeichert.'
              : 'Die Fassung bleibt als Schrittergebnis gespeichert. Kein weiterer Schritt verwendet diesen Text.'}
          </p>
          <div className="row">
            <button disabled={busy} onClick={() => update(decide(run, 'revise'))}>
              <PencilLine />
              Überarbeiten
            </button>
            <button
              className="primary"
              disabled={busy || !text.trim()}
              onClick={() => update(decide(run, 'approve'))}
            >
              <Check />
              Freigeben
            </button>
          </div>
        </>
      )}
    </section>
  );
}
