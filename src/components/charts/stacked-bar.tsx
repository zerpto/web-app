"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Swatch, SrTable, TipBox, type TipProps, TipRow } from "./chart-parts";

export type Segment = { key: string; label: string; value: number; color: string };

/** One horizontal bar split into segments (e.g. what is owed, by how late). Values are listed beside it, not only colored. */
export function StackedBar({
  segments,
  formatValue,
  formatPercent,
  ariaLabel,
}: {
  segments: Segment[];
  formatValue: (value: number) => string;
  formatPercent: (ratio: number) => string;
  ariaLabel: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const row = Object.fromEntries(segments.map((segment) => [segment.key, segment.value]));

  function renderTip({ active, payload }: TipProps) {
    if (!active || !payload?.length) return null;
    const hit = payload[0];
    const segment = segments.find((s) => s.key === hit.dataKey);
    if (!segment) return null;
    return (
      <TipBox>
        <TipRow color={segment.color} label={segment.label} value={formatValue(segment.value)} />
        <TipRow label="" value={total > 0 ? formatPercent(segment.value / total) : "—"} />
      </TipBox>
    );
  }

  return (
    <div>
      <div role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height={40} initialDimension={{ width: 480, height: 40 }}>
          <BarChart
            data={[row]}
            layout="vertical"
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
            barCategoryGap={0}
          >
            <XAxis type="number" hide domain={[0, total || 1]} />
            <YAxis type="category" dataKey={() => ""} hide />
            <Tooltip
              shared={false}
              content={(props) => renderTip(props as unknown as TipProps)}
              cursor={false}
              isAnimationActive={false}
            />
            {segments.map((segment) => (
              <Bar
                key={segment.key}
                dataKey={segment.key}
                stackId="total"
                fill={segment.color}
                stroke="var(--viz-surface)"
                strokeWidth={2}
                barSize={28}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-center gap-2">
            <Swatch color={segment.color} />
            <span className="flex-1 text-zinc-600 dark:text-zinc-300">{segment.label}</span>
            <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {formatValue(segment.value)}
            </span>
            <span className="w-12 text-right text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {total > 0 ? formatPercent(segment.value / total) : "—"}
            </span>
          </li>
        ))}
      </ul>
      <SrTable
        caption={ariaLabel}
        head={["", ""]}
        rows={segments.map((segment) => [segment.label, formatValue(segment.value)])}
      />
    </div>
  );
}
