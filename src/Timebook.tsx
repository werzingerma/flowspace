import { actions } from './actions.ts';
import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Plus, CalendarDays, FolderGit2 } from 'lucide-react';
import { desktop, pickRepo } from './adapters.ts';
import { CopyButton } from './Execution.tsx';
import { shortName } from './workflow.ts';
import { group, localDate, range, type Day, type Entry } from './activity.ts';

export default function Timebook({
  paths,
  add,
  accept,
}: {
  paths: string[];
  add: (p: string) => void;
  accept?: (text: string) => void;
}) {
  const today = localDate(new Date());
  const lastWeek = new Date();
  lastWeek.setDate(lastWeek.getDate() - 6);
  const [first, from] = useState(localDate(lastWeek)),
    [last, until] = useState(today);
  const [selected, select] = useState<string[]>(desktop ? [] : paths.slice(0, 1));
  const [days, set] = useState<Day[] | null>(null);
  const [error, warn] = useState('');
  const [busy, wait] = useState(false);
  const [dirty, edit] = useState(false);
  async function analyze() {
    if (dirty && !(await window.confirm('Bearbeitete Tagesentwürfe ersetzen?'))) return;
    wait(true);
    warn('');
    try {
      const window = range(first, last);
      const entries: Entry[] = [];
      for (const [i, path] of selected.entries()) {
        if (desktop) entries.push(...(await invoke<Entry[]>('activity', { path, ...window })));
        else
          entries.push(
            {
              hash: 'a2c809' + i,
              subject: 'feat: Token-Refresh in ' + shortName(path) + ' implementiert',
              timestamp: window.until - 3600,
            },
            {
              hash: 'b319e5' + i,
              subject: 'test: Fehlerfall bei abgelaufenem Token geprüft',
              timestamp: window.until - 1800,
            },
          );
      }
      set(group(entries));
      edit(false);
    } catch (e) {
      warn(String(e));
    } finally {
      wait(false);
    }
  }
  const Container = accept ? 'section' : 'article';
  return (
    <Container className={accept ? 'panel report-step' : ''}>
      <small className="eyebrow">Lokale Git-Historie</small>
      <h2>Zeiterfassung</h2>
      <p className="intro">
        Tagesentwürfe aus deinen Commit-Titeln. Keine Stundenberechnung.{' '}
        {accept
          ? 'Übernimm deine Änderungen vor dem Verlassen.'
          : 'Kopiere deine Änderungen vor dem Verlassen.'}
        {!desktop && ' In der Browser-Vorschau werden Beispieldaten verwendet.'}
      </p>
      <div className="timeFilters">
        <label>
          Von
          <input type="date" value={first} onChange={(e) => from(e.target.value)} />
        </label>
        <label>
          Bis
          <input type="date" value={last} onChange={(e) => until(e.target.value)} />
        </label>
        {desktop && (
          <button
            onClick={async () => {
              try {
                const p = await pickRepo();
                if (p) {
                  add(p);
                  select([...new Set([...selected, p])]);
                }
              } catch (e) {
                warn(String(e));
              }
            }}
          >
            <Plus />
            Repository
          </button>
        )}
      </div>
      <div className="timeFilters">
        {paths.map((path) => (
          <label key={path} className="choice" title={path}>
            <input
              type="checkbox"
              checked={selected.includes(path)}
              onChange={(e) =>
                select(e.target.checked ? [...selected, path] : selected.filter((p) => p !== path))
              }
            />
            <FolderGit2 />
            {shortName(path)}
          </label>
        ))}
        <button className="primary" onClick={analyze} disabled={busy || !selected.length}>
          <CalendarDays />
          {busy ? 'Lade …' : desktop ? 'Entwürfe erstellen' : 'Beispieldaten auswerten'}
        </button>
      </div>
      {error && <p className="warn">{error}</p>}
      {days?.length === 0 && <p>Keine passenden eigenen Commits gefunden.</p>}
      {days?.map((day) => (
        <section className="panel day" key={day.date}>
          <header>
            {new Date(day.date + 'T12:00:00').toLocaleDateString('de-DE', { dateStyle: 'full' })}
            <span className="spacer" />
            <CopyButton text={day.text} />
          </header>
          <div className="body">
            <textarea
              aria-label={'Entwurf ' + day.date}
              value={day.text}
              onChange={(e) => {
                edit(true);
                set(days.map((d) => (d === day ? { ...d, text: e.target.value } : d)));
              }}
            />
            <details>
              <summary>{day.entries.length} Quellen anzeigen</summary>
              {day.entries.map((entry) => (
                <p key={entry.hash}>
                  <code>{entry.hash.slice(0, 8)}</code> {entry.subject}
                </p>
              ))}
            </details>
          </div>
        </section>
      ))}
      {accept && days?.length ? (
        <button
          className="primary"
          disabled={busy || !days.some((d) => d.text.trim())}
          onClick={() =>
            accept(
              days
                .filter((d) => d.text.trim())
                .map((d) => d.date + ' · ' + d.text.trim())
                .join('\n'),
            )
          }
        >
          {actions.report.button}
        </button>
      ) : null}
    </Container>
  );
}
