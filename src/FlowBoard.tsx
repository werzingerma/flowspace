import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  CircleAlert,
  GripVertical,
  Plus,
  Waypoints,
  Zap,
  X,
} from 'lucide-react';
import { actions, apps, type Step } from './actions.ts';
import { sourceName, type Node } from './bindings.ts';
import { linkable, stepError } from './designer.ts';
import { symbols } from './symbols.ts';

export type Drag = { type: 'move' | 'wire'; index: number } | { type: 'add'; step: Step };
type Props = {
  steps: Node[];
  readonly: boolean;
  selected: number;
  select: (index: number) => void;
  inserting?: number;
  insertAt: (index?: number) => void;
  drag?: Drag;
  setDrag: (drag?: Drag) => void;
  add: (step: Step, index: number) => void;
  shift: (from: number, to: number) => void;
  connect: (from: number, to: number) => void;
  example: () => void;
};

export function FlowBoard({
  steps,
  readonly,
  selected,
  select,
  inserting,
  insertAt,
  drag,
  setDrag,
  add,
  shift,
  connect,
  example,
}: Props) {
  const [link, setLink] = useState<string>();
  const [over, setOver] = useState('');
  const active = useRef<HTMLDivElement>(null);
  const from =
    drag?.type === 'wire' ? drag.index : link ? steps.findIndex((s) => s.id === link) : -1;
  const target = steps[selected];
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest' });
  }, [selected, target?.id]);
  useEffect(() => {
    setLink(undefined);
    setOver('');
  }, [steps]);
  useEffect(() => {
    if (inserting !== undefined) setLink(undefined);
  }, [inserting]);
  useEffect(() => {
    if (!drag) setOver('');
  }, [drag]);
  useEffect(() => {
    if (!link) return;
    const cancel = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLink(undefined);
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [link]);

  function begin(e: DragEvent, item: Drag) {
    e.stopPropagation();
    e.dataTransfer.effectAllowed = item.type === 'move' ? 'move' : 'copy';
    e.dataTransfer.setData('application/x-flowspace-step', item.type);
    setLink(undefined);
    setDrag(item);
  }
  function dropAt(index: number, gap: boolean) {
    const tag = (gap ? 'gap' : 'node') + index;
    const enabled = drag && (drag.type !== 'wire' || (!gap && linkable(steps, drag.index, index)));
    return {
      'data-over': enabled && over === tag,
      onDragOver: (e: DragEvent) => {
        if (!enabled) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(tag);
      },
      onDrop: (e: DragEvent) => {
        if (!enabled) return;
        e.preventDefault();
        e.stopPropagation();
        if (drag.type === 'add') add(drag.step, index);
        else if (drag.type === 'move')
          shift(drag.index, index - (gap && drag.index < index ? 1 : 0));
        else connect(drag.index, index);
        setDrag(undefined);
        setOver('');
      },
    };
  }
  function gap(i: number) {
    const tail = i === steps.length;
    return (
      <div className={'flow-gap' + (tail ? ' tail' : '')} {...dropAt(i, true)}>
        {readonly ? (
          <ArrowDown />
        ) : (
          <button
            aria-label={'Schritt an Position ' + (i + 1) + ' einfügen'}
            title="Hier einfügen"
            aria-pressed={inserting === i}
            onClick={() => insertAt(inserting === i ? undefined : i)}
          >
            <Plus />
            {tail && 'Schritt hinzufügen'}
          </button>
        )}
      </div>
    );
  }
  return (
    <section
      className="board"
      aria-label="Ablauf"
      {...(!steps.length ? dropAt(0, true) : {})}
      onDragEnd={() => {
        setDrag(undefined);
        setOver('');
      }}
    >
      <div className="board-info">
        {from >= 0 ? (
          <>
            <Waypoints />
            Wähle einen späteren Texteingang.
            <button
              className="icon"
              aria-label="Verbinden abbrechen"
              onClick={() => setLink(undefined)}
            >
              <X />
            </button>
          </>
        ) : inserting !== undefined ? (
          <>
            <Plus />
            Aktion für Position {inserting + 1} wählen
            <button className="icon" aria-label="Einfügen abbrechen" onClick={() => insertAt()}>
              <X />
            </button>
          </>
        ) : (
          <>
            <span className="line-key" />
            Ablauf
            <span className="line-key wire-key" />
            Textquelle
            <span className="spacer" />
            {steps.length} {steps.length === 1 ? 'Schritt' : 'Schritte'}
          </>
        )}
      </div>
      {!steps.length ? (
        <div className="start-flow">
          <div className="start-symbol">
            <Waypoints />
          </div>
          <h2>Dein erster Schritt</h2>
          <p>Ziehe eine Aktion hierher oder wähle sie in der Liste aus.</p>
          <button onClick={example}>
            Beispiel einfügen
            <ArrowRight />
          </button>
          <small>Wochenupdate mit Freigabe</small>
        </div>
      ) : (
        <div className="flow-track">
          <div className="endpoint">
            <span />
            Start
          </div>
          {steps.map((step, i) => {
            const action = actions[step.kind],
              Icon = symbols[step.kind];
            const src = steps.findIndex((s) => s.id === step.source);
            const invalid = stepError(steps, i);
            const compatible = linkable(steps, from, i);
            const output = action.textOutput;
            const isSource = from === i;
            const used = steps.some((s) => s.source === step.id);
            const label = step.label || action.label;
            const incoming = sourceName(steps, step);
            const style = { '--span': i - src, '--lane': Math.min(i - src, 4) } as CSSProperties;
            function pick() {
              if (compatible) connect(from, i);
              else select(i);
              setLink(undefined);
            }
            return (
              <div className="flow-row" key={step.id}>
                {gap(i)}
                <div
                  className="node"
                  data-selected={selected === i}
                  data-invalid={!!invalid}
                  data-target={compatible}
                  data-link={isSource}
                  ref={selected === i ? active : null}
                  draggable={!readonly}
                  onDragStart={(e) => begin(e, { type: 'move', index: i })}
                  {...dropAt(i, false)}
                >
                  {src >= 0 && src < i && (
                    <span
                      className="wire"
                      data-active={src === selected || selected === i || from === src}
                      style={style}
                    />
                  )}
                  <button
                    type="button"
                    className="node-body"
                    aria-label={'Schritt ' + (i + 1) + ' auswählen'}
                    aria-pressed={selected === i}
                    onClick={pick}
                  >
                    <span className={'node-symbol tone-' + step.kind}>
                      <Icon />
                    </span>
                    <span className="node-text">
                      <small>
                        {String(i + 1).padStart(2, '0')} · {apps[action.app].name}
                        {step.automatic && (
                          <>
                            {' '}
                            · <Zap />
                            Auto
                          </>
                        )}
                      </small>
                      <strong title={label}>{label}</strong>
                      <small
                        className={invalid ? 'warn' : step.source ? 'bound' : ''}
                        title={invalid ?? (action.textInput ? incoming : action.output)}
                      >
                        {invalid ? (
                          <>
                            <CircleAlert />
                            {invalid}
                          </>
                        ) : action.textInput ? (
                          <>
                            <ArrowRight />
                            {incoming}
                          </>
                        ) : (
                          (output ?? action.output)
                        )}
                      </small>
                    </span>
                    {!readonly && <GripVertical className="handle" />}
                  </button>
                  {action.textInput && (
                    <button
                      className="socket input-socket"
                      data-bound={!!step.source}
                      title={'Textquelle · ' + incoming}
                      aria-label={'Texteingang von Schritt ' + (i + 1)}
                      onClick={pick}
                    >
                      <span />
                    </button>
                  )}
                  {output && (
                    <button
                      className="socket output-socket"
                      data-bound={used || isSource}
                      title={readonly ? output : output + ' verbinden'}
                      draggable={!readonly}
                      onDragStart={(e) => begin(e, { type: 'wire', index: i })}
                      aria-label={
                        'Ergebnis von Schritt ' + (i + 1) + (readonly ? ' ansehen' : ' verbinden')
                      }
                      aria-pressed={isSource}
                      onClick={() => {
                        select(i);
                        if (!readonly) setLink(isSource ? undefined : step.id);
                      }}
                    >
                      <span />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {gap(steps.length)}
          <div className="endpoint">
            <Check />
            Ende
          </div>
        </div>
      )}
    </section>
  );
}
