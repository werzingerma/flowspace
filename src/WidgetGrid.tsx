import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, GripVertical, X, type LucideIcon } from 'lucide-react';
import { move } from './workflow.ts';

export default function WidgetGrid<K extends string>({
  layout,
  headers,
  arrange,
  widget,
  change,
  removable = false,
}: {
  layout: K[];
  headers: Record<K, readonly [string, LucideIcon]>;
  arrange: boolean;
  widget: (key: K) => ReactNode;
  change: (next: K[]) => void;
  removable?: boolean;
}) {
  const [drag, setDrag] = useState(-1);
  const shift = (i: number, j: number) => change(move(layout, i, j));
  return (
    <div className="grid">
      {layout.map((key, i) => {
        const [name, Icon] = headers[key];
        return (
          <section
            className={'widget ' + key + (arrange ? ' edit' : '')}
            key={key}
            draggable={arrange}
            onDragStart={(e) => {
              setDrag(i);
              e.dataTransfer.setData('text/plain', key);
            }}
            onDragOver={(e) => {
              if (arrange) e.preventDefault();
            }}
            onDragEnd={() => setDrag(-1)}
            onDrop={(e) => {
              e.preventDefault();
              if (arrange) shift(drag, i);
              setDrag(-1);
            }}
          >
            <header>
              {arrange && <GripVertical />}
              <Icon />
              {name}
              <span className="spacer" />
              {arrange && (
                <>
                  <button
                    className="icon"
                    aria-label={name + ' nach vorne'}
                    disabled={i === 0}
                    onClick={() => shift(i, i - 1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    className="icon"
                    aria-label={name + ' nach hinten'}
                    disabled={i === layout.length - 1}
                    onClick={() => shift(i, i + 1)}
                  >
                    <ArrowDown />
                  </button>
                  {removable && (
                    <button
                      className="icon"
                      aria-label={name + ' entfernen'}
                      onClick={() => change(layout.filter((item) => item !== key))}
                    >
                      <X />
                    </button>
                  )}
                </>
              )}
            </header>
            <div className="body">{widget(key)}</div>
          </section>
        );
      })}
    </div>
  );
}
