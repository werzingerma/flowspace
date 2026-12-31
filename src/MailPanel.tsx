import { useState } from 'react';
import { Mail, Check } from 'lucide-react';
import { inputText } from './bindings.ts';
import { composeMail, mailLink } from './mail.ts';
import { CopyButton } from './Execution.tsx';
import { IntegrationPanel, usePanel, type PanelProps, TextPreview } from './IntegrationPanel.tsx';

export function MailPanel(props: PanelProps) {
  const { run, update, busy } = props;
  const { step, error, clear, attempt, finish } = usePanel(props);
  const [opened, mark] = useState<string>();
  const form = run.form?.kind === 'mail' ? run.form : undefined;
  const recipient = form?.recipient ?? step.recipient ?? '';
  const subject = form?.subject ?? (step.subject || run.title.replace(/[\r\n]+/g, ' '));
  const body = inputText(run);
  const draft = { recipient, subject, body };
  let link = '',
    invalid = '';
  try {
    link = mailLink(draft);
  } catch (e) {
    invalid = (e as Error).message;
  }
  const requested = !!link && opened === link;
  function edit(field: 'recipient' | 'subject', value: string) {
    clear();
    mark(undefined);
    update({ form: { kind: 'mail', stepId: step.id!, recipient, subject, [field]: value } });
  }
  return (
    <IntegrationPanel run={run} error={error}>
      <div className="handoff-fields">
        <label>
          An (optional)
          <input
            readOnly={busy}
            placeholder="In der Mail-App wählen"
            value={recipient}
            onChange={(e) => edit('recipient', e.target.value)}
          />
        </label>
        <label>
          Betreff
          <input
            readOnly={busy}
            value={subject}
            onChange={(e) => edit('subject', e.target.value)}
          />
        </label>
      </div>
      <TextPreview run={run} label="Nachricht">
        <CopyButton text={body} />
      </TextPreview>
      {invalid ? (
        <small className="warn">{invalid}</small>
      ) : (
        <p role="status">
          {requested
            ? 'Mail-App angefordert. Prüfe den Entwurf dort. Falls sich keine App öffnet, kannst du den Text kopieren.'
            : 'Öffnet einen Entwurf in deiner Mail-App. Du entscheidest dort über den Versand.'}
        </p>
      )}
      <div className="row handoff-actions">
        <button
          className={requested || invalid ? 'primary' : ''}
          disabled={busy || !body.trim()}
          onClick={() => finish(requested ? 'Übergabe bestätigt' : 'Manuell übernommen')}
        >
          <Check />
          {requested ? 'Übergabe bestätigen' : 'Manuell übernommen'}
        </button>
        <button
          className={requested ? '' : 'primary'}
          disabled={busy || !!invalid}
          onClick={() =>
            attempt(async () => {
              await composeMail(draft);
              mark(link);
            })
          }
        >
          <Mail />
          {requested ? 'Erneut öffnen' : 'Mail-App öffnen'}
        </button>
      </div>
    </IntegrationPanel>
  );
}
