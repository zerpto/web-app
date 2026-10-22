import clsx from "clsx";

/** Props Recharts hands to a custom tooltip. */
export type TipProps = {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{
    name?: string | number;
    dataKey?: string | number;
    value?: number | string;
    color?: string;
    payload?: Record<string, unknown>;
  }>;
};

/** The floating tooltip card, themed like the app's menus. */
export function TipBox({
  title,
  children,
}: {
  title?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-40 rounded-lg bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-zinc-900/5 dark:bg-zinc-900 dark:ring-white/10">
      {title && <p className="mb-1 font-medium text-zinc-900 dark:text-white">{title}</p>}
      <div className="space-y-0.5 text-zinc-600 dark:text-zinc-300">{children}</div>
    </div>
  );
}

export function TipRow({
  color,
  label,
  value,
}: {
  color?: string;
  label: React.ReactNode;
  value: React.ReactNode;
}) {
  return (
    <p className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5">
        {color && (
          <span aria-hidden="true" className="size-2 rounded-[2px]" style={{ background: color }} />
        )}
        {label}
      </span>
      <span className="font-medium text-zinc-900 tabular-nums dark:text-white">{value}</span>
    </p>
  );
}

/** A colored square next to a legend entry (color is never the only identity: the label is beside it). */
export function Swatch({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={clsx("size-2.5 shrink-0 rounded-[3px]", className)}
      style={{ background: color }}
    />
  );
}

/** The chart as a table for screen readers (and anyone who prefers numbers). */
export function SrTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: (string | number)[][];
}) {
  return (
    // `sr-only` on the wrapper: a table ignores `overflow`, so on the table itself its cells would widen the page.
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={i}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Shared axis/grid look: recessive, in the viz tokens. */
export const axisTick = { fill: "var(--viz-axis)", fontSize: 11 } as const;
