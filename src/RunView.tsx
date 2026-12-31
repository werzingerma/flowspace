import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  BookOpenText,
  Activity,
  FolderGit2,
  Ticket,
  Trash2,
  Settings2,
} from 'lucide-react';
import { approvalStatus } from './approval.ts';
import { actions } from './actions.ts';
import { CalendarPanel } from './CalendarPanel.tsx';
import { MailPanel } from './MailPanel.tsx';
import { SourcePanel } from './SourcePanel.tsx';
import Approval from './Approval.tsx';
import Timebook from './Timebook.tsx';
import WidgetGrid from './WidgetGrid.tsx';
import { Repositories, useRepositories } from './Repositories.tsx';
import { resumeHint } from './repositories.ts';
import { outputPatch } from './bindings.ts';
import { complete, type Run } from './workflow.ts';
import type { Widget, Data } from './state.ts';
import { Execution, CopyButton } from './Execution.tsx';
const headers = {
  ticket: ['Ticket', Ticket],
  repos: ['Repositories', FolderGit2],
  notes: ['Notizen', BookOpenText],
  activity: ['Aktivität', Activity],
} as const;

export default function RunView({
  run,
  data,
  busy,
  setBusy,
  update,
  remove,
  addPath,
}: {
  run: Run;
  data: Data;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  update: (changes: Partial<Run>) => void;
  remove: () => void;
  addPath: (p: string) => void;
}) {
  const [arrange, toggle] = useState(false);
  const current = run.workflow.steps[run.cursor];
  const panel = current && actions[current.kind].panel;
  const git = useRepositories(run, busy);
  const hint = resumeHint(run, git.readings);
  const layout = (run.layout ?? data.layout).filter((key) =>
    key === 'ticket'
      ? run.ticket && run.ticket.key !== 'TASK'
      : key === 'repos'
        ? run.paths.length
        : true,
  );
  function widget(key: Widget): ReactNode {
    switch (key) {
      case 'ticket':
        if (!run.ticket) return null;
        return (
          <>
            <span className="key">{run.ticket.key}</span>
            <h2>{run.ticket.title}</h2>
            <p>{run.ticket.repo ?? 'Manuell erfasst'}</p>
            {run.ticket.source && (
              <div className="code">
                <code>{run.ticket.source}</code>
                <CopyButton text={run.ticket.source} />
              </div>
            )}
          </>
        );
      case 'repos':
        return <Repositories key={run.id} run={run} {...git} busy={busy} setBusy={setBusy} />;
      case 'notes':
        return (
          <textarea
            aria-label="Notizen"
            readOnly={busy}
            className="notes"
            placeholder="Gedanken, offene Fragen und nächste Schritte …"
            value={run.notes}
            onChange={(e) => update({ notes: e.target.value })}
          />
        );
      case 'activity':
        return (
          <div className="stream">
            {run.events
              .slice()
              .reverse()
              .map((entry, index) => (
                <div key={index}>
                  <span />
                  {entry}
                </div>
              ))}
          </div>
        );
    }
  }

  return (
    <div className="split">
      <article>
        <div className="between title">
          <div>
            <span className="pill">
              <i />
              {approvalStatus(run) ??
                (run.cursor === run.workflow.steps.length
                  ? 'Abgeschlossen'
                  : run.workflow.steps[run.cursor]?.kind === 'manual'
                    ? 'Wartet auf dich'
                    : 'Workflow aktiv')}
            </span>
            <h1>{run.title}</h1>
          </div>

          <div className="run-controls">
            {data.spaces.length > 0 && (
              <select
                disabled={busy}
                aria-label="Workspace zuordnen"
                value={run.workspaceId ?? ''}
                onChange={(event) => update({ workspaceId: event.target.value || undefined })}
              >
                <option value="">Ohne Workspace</option>
                {data.spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.name}
                  </option>
                ))}
              </select>
            )}
            <button
              className="icon"
              aria-label="Durchlauf löschen"
              disabled={busy}
              onClick={async () => {
                if (
                  await window.confirm(
                    'Durchlauf mit Notizen entfernen? Der Workflow bleibt erhalten.',
                  )
                )
                  remove();
              }}
            >
              <Trash2 />
            </button>
          </div>
        </div>
        {hint && (
          <div role="status" className="resume-hint">
            <FolderGit2 />
            <span>{hint}</span>
          </div>
        )}
        {panel === 'calendar' && (
          <CalendarPanel key={run.cursor} run={run} update={update} busy={busy} setBusy={setBusy} />
        )}
        {panel === 'mail' && (
          <MailPanel key={run.cursor} run={run} update={update} busy={busy} setBusy={setBusy} />
        )}
        {panel === 'source' && (
          <SourcePanel key={run.cursor} run={run} update={update} busy={busy} setBusy={setBusy} />
        )}
        {panel === 'approval' && <Approval run={run} update={update} busy={busy} />}
        {panel === 'report' && (
          <Timebook
            key={run.id + run.cursor}
            paths={data.paths}
            add={addPath}
            accept={(text) => {
              const next = complete(run, 'Tagesentwürfe übernommen');
              update({
                ...outputPatch(run, text),
                cursor: next.cursor,
                events: next.events,
                notes: [run.notes, text].filter(Boolean).join('\n\n'),
              });
            }}
          />
        )}
        {run.outputs && Object.keys(run.outputs).length > 0 && (
          <details className="run-results panel">
            <summary>Schrittergebnisse · {Object.keys(run.outputs).length}</summary>
            {run.workflow.steps.map(({ id, label }, i) => {
              if (!id || !Object.hasOwn(run.outputs!, id)) return null;
              const value = run.outputs![id];
              return (
                <div key={id}>
                  <div className="between">
                    <strong>
                      {i + 1} · {label}
                    </strong>
                    <CopyButton text={value} />
                  </div>
                  <pre className="action-preview">{value}</pre>
                </div>
              );
            })}
          </details>
        )}
        <div className="between sub">
          <strong>
            <LayoutDashboard />
            Übersicht
          </strong>
          <button onClick={() => toggle(!arrange)}>
            <Settings2 />
            {arrange ? 'Fertig' : 'Layout anpassen'}
          </button>
        </div>

        <WidgetGrid
          layout={layout}
          headers={headers}
          arrange={arrange}
          widget={widget}
          change={(next) => update({ layout: next })}
        />
      </article>
      <Execution
        key={run.id + '-' + run.cursor}
        readings={git.readings}
        pending={git.pending}
        refresh={git.refresh}
        run={run}
        update={update}
        busy={busy}
        setBusy={setBusy}
      />
    </div>
  );
}
