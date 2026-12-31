import { CalendarPlus } from 'lucide-react';
import { desktop, exportCalendar } from './adapters.ts';
import { calendarFile, schedule, type Appointment } from './calendar.ts';
import { inputText } from './bindings.ts';
import { IntegrationPanel, usePanel, type PanelProps, TextPreview } from './IntegrationPanel.tsx';

const dateFormat = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'shortOffset',
});

export function CalendarPanel(props: PanelProps) {
  const { run, update, busy } = props;
  const { step, error, clear, attempt, finish } = usePanel(props);
  const event: Appointment =
    run.form?.kind === 'calendar'
      ? run.form
      : {
          title: run.title.replace(/[\r\n]+/g, ' '),
          startsAt: '',
          minutes: step.minutes ?? '30',
          place: step.place ?? '',
        };
  function edit(field: keyof Appointment, value: string) {
    clear();
    update({ form: { ...event, kind: 'calendar', stepId: step.id!, [field]: value } });
  }
  let time = '',
    invalid = '';
  try {
    const { from, to } = schedule(event);
    // Some WebViews drop the offset from a compact range. Make repeated
    // hours and appointments spanning a clock change unambiguous.
    const offset = dateFormat
      .formatToParts(from)
      .find((part) => part.type === 'timeZoneName')?.value;
    const range = dateFormat.formatRange(from, to);
    time =
      from.getTimezoneOffset() !== to.getTimezoneOffset()
        ? dateFormat.format(from) + ' → ' + dateFormat.format(to)
        : offset && !range.includes(offset)
          ? range + ' · ' + offset
          : range;
  } catch (e) {
    invalid = (e as Error).message;
  }
  function save() {
    void attempt(async () => {
      const outcome = await exportCalendar(calendarFile(event, inputText(run)));
      if (outcome !== 'cancelled')
        finish(outcome === 'saved' ? 'Kalenderdatei gespeichert' : 'Kalender-Download angefordert');
    });
  }
  return (
    <IntegrationPanel run={run} error={error}>
      <div className="handoff-fields">
        <label>
          Termintitel
          <input
            readOnly={busy}
            value={event.title}
            onChange={(e) => edit('title', e.target.value)}
          />
        </label>
        <label>
          Ort (optional)
          <input
            readOnly={busy}
            value={event.place}
            placeholder="Raum oder Videolink"
            onChange={(e) => edit('place', e.target.value)}
          />
        </label>
        <label>
          Beginn (Ortszeit)
          <input
            type="datetime-local"
            readOnly={busy}
            value={event.startsAt}
            onChange={(e) => edit('startsAt', e.target.value)}
          />
        </label>
        <label>
          Dauer in Minuten
          <input
            type="number"
            min={1}
            max={1440}
            readOnly={busy}
            value={event.minutes}
            onChange={(e) => edit('minutes', e.target.value)}
          />
        </label>
      </div>
      <small className={invalid && event.startsAt ? 'warn' : time ? 'green' : ''} role="status">
        {invalid || time}
      </small>
      <TextPreview run={run} label="Beschreibung" />
      <div className="between">
        <small>Öffne die .ics-Datei in deiner Kalender-App, um den Termin hinzuzufügen.</small>
        <button className="primary" disabled={busy || !!invalid} onClick={save}>
          <CalendarPlus />
          {desktop ? 'Termin speichern' : 'Termin herunterladen'}
        </button>
      </div>
    </IntegrationPanel>
  );
}
