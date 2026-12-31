import { useRef, useState } from 'react';
import { ArrowRight, FileUp, RefreshCw, Download } from 'lucide-react';
import { outputPatch } from './bindings.ts';
import { latestRelease, readDocument, validRepo, type Preview } from './sources.ts';
import { usePanel, IntegrationPanel, type PanelProps } from './IntegrationPanel.tsx';

export function SourcePanel(props: PanelProps) {
  const { run, busy } = props;
  const { step, error, clear, attempt, finish } = usePanel(props);
  const [preview, setPreview] = useState<Preview>();
  const [repo, setRepo] = useState(step.repository ?? '');
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  function load(read: () => Promise<Preview>) {
    void attempt(async () => {
      setPreview(undefined);
      setPreview(await read());
    });
  }
  return (
    <IntegrationPanel run={run} error={error}>
      {step.kind === 'import' ? (
        <>
          <input
            hidden
            ref={picker}
            type="file"
            accept=".txt,.md"
            aria-label="Textdatei"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) load(() => readDocument(file));
            }}
          />
          <button
            className="document-choice"
            data-dragging={dragging}
            onDragOver={(e) => {
              e.preventDefault();
              if (e.dataTransfer.types.includes('Files')) {
                e.dataTransfer.dropEffect = 'copy';
                setDragging(true);
              }
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const files = Array.from(e.dataTransfer.files);
              load(async () => {
                if (files.length !== 1) throw Error('Bitte genau eine Datei auswählen.');
                return readDocument(files[0]);
              });
            }}
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            <FileUp />
            <span>
              {preview ? 'Andere Datei auswählen' : 'Datei auswählen oder hier ablegen'}
              <small>Text oder Markdown · UTF-8 · bis 128 KiB</small>
            </span>
          </button>
        </>
      ) : (
        <>
          <div className="project-request">
            <label>
              Öffentliches GitHub-Repository
              <input
                value={repo}
                placeholder="cli/cli"
                spellCheck={false}
                readOnly={busy}
                onChange={(event) => {
                  setRepo(event.target.value);
                  setPreview(undefined);
                  clear();
                }}
              />
            </label>
            <button
              disabled={busy || !validRepo(repo)}
              onClick={() => load(() => latestRelease(repo))}
            >
              {preview ? <RefreshCw /> : <Download />}
              {busy ? 'Lädt …' : preview ? 'Aktualisieren' : 'Release abrufen'}
            </button>
          </div>
          {repo && !validRepo(repo) ? (
            <small className="warn">Verwende Name/Projekt ohne Link oder Zugangsdaten.</small>
          ) : (
            <small>
              Beim Abruf geht der Projektname an api.github.com. Deine Notizen bleiben lokal.
            </small>
          )}
        </>
      )}
      {preview && (
        <div className="preview-text">
          <strong>{step.kind === 'import' ? preview.name : 'Release-Vorschau'}</strong>
          <pre className="action-preview" aria-label="Vorschau der Quelle">
            {preview.text}
          </pre>
          <div className="between">
            <small>Nur der übernommene Text bleibt als Schrittergebnis gespeichert.</small>
            <button
              className="primary"
              disabled={busy}
              onClick={() => finish('Text übernommen', outputPatch(run, preview.text))}
            >
              Text übernehmen <ArrowRight />
            </button>
          </div>
        </div>
      )}
    </IntegrationPanel>
  );
}
