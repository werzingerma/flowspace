import { useState } from 'react';
import { ArrowDown, ArrowUp, BookmarkPlus, Copy, Plus, Search, Trash2, Unplug } from 'lucide-react';
import { accessLabel, actions, apps, createStep, kinds, type Step } from './actions.ts';
import { connectionError, producers, sourceName, type Node } from './bindings.ts';
import { desktop } from './adapters.ts';
import { symbols } from './symbols.ts';
import ActionFields from './ActionFields.tsx';
import type { SavedAction } from './state.ts';
import type { WebLink } from './links.ts';
import type { Drag } from './FlowBoard.tsx';

export function Palette({
  saved,
  links,
  scoped,
  add,
  setDrag,
  at,
}: {
  saved: SavedAction[];
  links: WebLink[];
  scoped?: boolean;
  add: (step: Step) => void;
  setDrag: (drag?: Drag) => void;
  at?: number;
}) {
  const [query, search] = useState('');
  const filter = query.trim().toLocaleLowerCase('de');
  function match(step: Step) {
    const action = actions[step.kind];
    return [step.label, action.label, apps[action.app].name]
      .join(' ')
      .toLocaleLowerCase('de')
      .includes(filter);
  }
  const personal = kinds
    .filter((k) => apps[actions[k].app].group === 'personal')
    .map(createStep)
    .filter(match);
  const dev = kinds
    .filter((k) => apps[actions[k].app].group === 'development')
    .map(createStep)
    .filter(match);
  const shortcuts = links
    .map(({ url, name }): Step => ({ kind: 'web', url, label: name }))
    .filter(match);
  const own = saved.map((a) => a.step).filter(match);
  function option(step: Step, i: number) {
    const Icon = symbols[step.kind];
    return (
      <button
        key={i}
        title={step.label}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'copy';
          e.dataTransfer.setData('application/x-flowspace-step', 'add');
          setDrag({ type: 'add', step });
        }}
        onDragEnd={() => setDrag(undefined)}
        onClick={() => {
          add(step);
          search('');
        }}
      >
        <span className={'tone-' + step.kind}>
          <Icon />
        </span>
        {step.label}
        <Plus />
      </button>
    );
  }
  return (
    <aside className="palette">
      <h2>{at === undefined ? 'Aktionen' : 'Hier einfügen · ' + (at + 1)}</h2>
      <label className="find-action">
        <Search />
        <input
          type="search"
          aria-label="Aktionen suchen"
          placeholder="Suchen"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {own.length > 0 && (
        <div>
          <small className="eyebrow">Meine Aktionen</small>
          {own.map(option)}
        </div>
      )}
      {personal.length > 0 && (
        <div>
          <small className="eyebrow">Alltag</small>
          {personal.map(option)}
        </div>
      )}
      {shortcuts.length > 0 && (
        <div>
          <small className="eyebrow">{scoped ? 'Workspace' : 'Meine Web-Apps'}</small>
          {shortcuts.map(option)}
        </div>
      )}
      {dev.length > 0 && (
        <details key={filter ? 'open' : 'default'} open={!!filter}>
          <summary>Entwicklung</summary>
          {dev.map(option)}
        </details>
      )}
      {!dev.length && !own.length && !personal.length && !shortcuts.length && (
        <p>Keine passende Aktion.</p>
      )}
    </aside>
  );
}

type InspectorProps = {
  steps: Node[];
  index: number;
  readonly: boolean;
  change: (step: Node) => void;
  connectTo: (index: number) => void;
  shift: (to: number) => void;
  duplicate: () => void;
  remove: () => void;
  keep: () => void;
};
export function Inspector({
  steps,
  index,
  readonly,
  change,
  connectTo,
  shift,
  duplicate,
  remove,
  keep,
}: InspectorProps) {
  const node = steps[index],
    action = actions[node.kind],
    Icon = symbols[node.kind];
  const error = connectionError(steps, index);
  const consumers = steps.filter((s) => s.source === node.id);
  const nextInput = steps.findIndex((s, i) => i > index && actions[s.kind].textInput);
  const disconnected =
    (node.kind === 'approve' || node.automatic || action.panel === 'source') &&
    !consumers.length &&
    nextInput >= 0;
  return (
    <aside className="inspector stack" aria-label="Schritteinstellungen">
      <div className="between">
        <small className="eyebrow">Schritt {index + 1}</small>
        {!readonly && (
          <div className="node-tools">
            <button
              className="icon"
              title="Nach oben"
              aria-label="Nach oben"
              disabled={!index}
              onClick={() => shift(index - 1)}
            >
              <ArrowUp />
            </button>
            <button
              className="icon"
              title="Nach unten"
              aria-label="Nach unten"
              disabled={index === steps.length - 1}
              onClick={() => shift(index + 1)}
            >
              <ArrowDown />
            </button>
            <button
              className="icon"
              title="Schritt duplizieren"
              aria-label="Schritt duplizieren"
              onClick={duplicate}
            >
              <Copy />
            </button>
            <button
              className="icon"
              title="Schritt entfernen"
              aria-label="Schritt entfernen"
              onClick={remove}
            >
              <Trash2 />
            </button>
          </div>
        )}
      </div>
      <h2>
        <Icon />
        {action.label}
      </h2>
      <label>
        Bezeichnung
        <input
          aria-label={'Schritt ' + (index + 1)}
          required
          readOnly={readonly}
          value={node.label}
          onChange={(e) => change({ ...node, label: e.target.value })}
        />
      </label>
      {action.textInput && (
        <div className="source-select">
          <label>
            Textquelle
            <select
              aria-label="Textquelle"
              disabled={readonly}
              value={node.source ?? ''}
              onChange={(e) => change({ ...node, source: e.target.value || undefined })}
            >
              {error && (
                <option value={node.source} disabled>
                  Ungültige Verbindung
                </option>
              )}
              <option value="">Aktuelle Notizen</option>
              <option value="title">Titel des Durchlaufs</option>
              {producers(steps, index).map((step) => (
                <option key={step.id} value={step.id}>
                  {sourceName(steps, { ...node, source: step.id })}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <small role="alert" className="warn">
              {error}
            </small>
          )}
          {!error && (
            <small>
              {node.source && node.source !== 'title'
                ? 'Festes Ergebnis aus Schritt ' +
                  (steps.findIndex((s) => s.id === node.source) + 1)
                : node.source
                  ? 'Titel beim Start'
                  : 'Verwendet den aktuellen Inhalt der Notizen.'}
            </small>
          )}
          {node.source && !readonly && (
            <button className="plain" onClick={() => change({ ...node, source: undefined })}>
              <Unplug />
              Auf Notizen zurücksetzen
            </button>
          )}
        </div>
      )}
      <ActionFields
        step={node}
        suffix={' für Schritt ' + (index + 1)}
        change={readonly ? undefined : (s) => change({ ...node, ...s })}
      />
      {node.kind === 'format' && (
        <div className="local-mode">
          <label className="choice">
            <input
              type="checkbox"
              disabled={readonly}
              checked={!!node.automatic}
              onChange={(e) => change({ ...node, automatic: e.target.checked ? true : undefined })}
            />
            Automatisch formatieren
          </label>
          <small>
            {node.automatic
              ? 'Erzeugt nur ein Schrittergebnis. Die Notizen bleiben erhalten.'
              : 'Die Vorschau ersetzt nach deiner Bestätigung die Notizen.'}
          </small>
        </div>
      )}
      {disconnected && (
        <div className="connection-tip">
          <small>
            {node.kind === 'approve'
              ? 'Die freigegebene Fassung'
              : node.automatic
                ? 'Das automatische Ergebnis'
                : 'Das Ergebnis'}{' '}
            ist noch nicht verbunden. Schritt {nextInput + 1} verwendet „
            {sourceName(steps, steps[nextInput])}“.
          </small>
          {!readonly && (
            <button className="full" onClick={() => connectTo(nextInput)}>
              Mit Schritt {nextInput + 1} verbinden
            </button>
          )}
        </div>
      )}
      <div className="port-summary">
        <small>Ergebnis</small>
        <strong>{action.textOutput ?? action.output}</strong>
        {action.textOutput && (
          <small>
            {consumers.length
              ? 'Verwendet in Schritt ' + consumers.map((s) => steps.indexOf(s) + 1).join(', ')
              : readonly
                ? 'Keine Verbindung'
                : 'Klicke auf den unteren Punkt am Schritt, um sein Ergebnis zu verbinden.'}
          </small>
        )}
        <small>Zugriff</small>
        <strong>{accessLabel(node.kind, desktop)}</strong>
      </div>
      {!readonly && (
        <>
          <button
            className="full"
            aria-label={'Schritt ' + (index + 1) + ' als Aktion speichern'}
            onClick={keep}
          >
            <BookmarkPlus />
            Als Aktion speichern
          </button>
          {(node.source || node.automatic) && (
            <small>Textquelle und Automatik gelten nur für diesen Workflow.</small>
          )}
        </>
      )}
    </aside>
  );
}
