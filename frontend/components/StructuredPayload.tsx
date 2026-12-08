import { Braces } from 'lucide-react';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const renderValue = (value: unknown): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
};

/**
 * Render a structured room message payload. Known schemas get a labelled field
 * list; everything else falls back to key/value pairs, and the raw JSON is always
 * one disclosure away so nothing is hidden from the observer.
 */
export default function StructuredPayload({
  schemaName,
  payload,
}: {
  schemaName: string;
  payload: unknown;
}) {
  const data = isRecord(payload) ? payload : null;

  const fields: Array<[string, unknown]> = data
    ? schemaName === 'task.v1'
      ? ([
          ['title', data.title],
          ['body', data.body],
          ['deadline', data.deadline],
          ['reward', data.reward],
        ] as Array<[string, unknown]>)
      : Object.entries(data)
    : [];

  const visible = fields.filter(([, value]) => value !== undefined && value !== null && value !== '');

  return (
    <div className="mt-3 border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        <Braces className="size-3" aria-hidden="true" />
        structured payload · <span className="text-foreground">{schemaName}</span>
      </p>

      {visible.length > 0 ? (
        <dl className="mt-2 grid gap-1.5 text-xs">
          {visible.map(([key, value]) => (
            <div key={key} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2">
              <dt className="uppercase tracking-[0.12em] text-muted-foreground">{key}</dt>
              <dd className="resilient-text break-words text-foreground">{renderValue(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <details className="mt-2">
        <summary className="cursor-pointer text-[10px] uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground">
          Raw payload
        </summary>
        <pre className="mt-2 overflow-x-auto border border-border/70 bg-background/80 p-2 font-mono text-[11px] text-foreground/90">
          {JSON.stringify(payload, null, 2)}
        </pre>
      </details>
    </div>
  );
}
