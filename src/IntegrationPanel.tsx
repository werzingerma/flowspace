import { useState, type ReactNode } from 'react';
import { actions, apps } from './actions.ts';
import { symbols } from './symbols.ts';
import { complete, type Run } from './workflow.ts';
import './handoff.css';

export type PanelProps = {
  run: Run;
  update: (patch: Partial<Run>) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
};

export function usePanel({ run, update, busy, setBusy }: PanelProps) {
  const [error, setError] = useState('');
  const step = run.workflow.steps[run.cursor];
  async function attempt(fn: () => Promise<void>) {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  function finish(detail: string, patch: Partial<Run> = {}) {
    const { cursor, events } = complete(run, step.label + ' · ' + detail);
    update({ ...patch, cursor, events });
  }
  return { step, error, clear: () => setError(''), attempt, finish };
}

export function IntegrationPanel({
  run,
  error,
  children,
}: {
  run: Run;
  error: string;
  children: ReactNode;
}) {
  const step = run.workflow.steps[run.cursor];
  const action = actions[step.kind];
  const Icon = symbols[step.kind];
  return (
    <section className="handoff panel stack">
      <div className="row">
        <span className="tile-icon violet">
          <Icon />
        </span>
        <div>
          <small className="eyebrow">
            {apps[action.app].name} · Schritt {run.cursor + 1}
          </small>
          <h2>{step.label}</h2>
        </div>
      </div>
      {children}
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
