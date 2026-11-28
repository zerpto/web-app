"use client";

import { Funnel, FunnelChart as RechartsFunnel, ResponsiveContainer, Tooltip } from "recharts";
import { Swatch, SrTable, TipBox, type TipProps, TipRow } from "./chart-parts";

export type FunnelStepPoint = { key: string; label: string; value: number; color: string };

/**
 * A funnel: each step is a band whose width follows its amount, widest first. The steps are also
 * listed beside it with amount and share of the first step, so color and width are never the only way to read it.
 */
export function FunnelChart({
  steps,
  formatValue,
  formatPercent,
  ariaLabel,
  height = 170,
}: {
  steps: FunnelStepPoint[];
  formatValue: (value: number) => string;
  formatPercent: (ratio: number) => string;
  ariaLabel: string;
  height?: number;
}) {
  const first = steps[0]?.value ?? 0;
  const data = steps.map((step) => ({
    ...step,
    name: step.label,
    fill: step.color,
    ratio: first > 0 ? step.value / first : 0,
  }));

  function renderTip({ active, payload }: TipProps) {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload as (typeof data)[number];
    return (
      <TipBox title={point.label}>
        <TipRow
          color={point.color}
          label={formatValue(point.value)}
          value={formatPercent(point.ratio)}
        />
      </TipBox>
    );
  }

  return (
    <div>
      <div role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 360, height }}>
          <RechartsFunnel margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <Tooltip
              content={(props) => renderTip(props as unknown as TipProps)}
              isAnimationActive={false}
            />
            <Funnel
              data={data}
              dataKey="value"
              nameKey="name"
              lastShapeType="rectangle"
              stroke="var(--viz-surface)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </RechartsFunnel>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {data.map((point) => (
          <li key={point.key} className="flex items-center gap-2">
            <Swatch color={point.color} />
            <span className="flex-1 text-zinc-600 dark:text-zinc-300">{point.label}</span>
            <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {formatValue(point.value)}
            </span>
            <span className="w-12 text-right text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {formatPercent(point.ratio)}
            </span>
          </li>
        ))}
      </ul>
      <SrTable
        caption={ariaLabel}
        head={["", "", ""]}
        rows={data.map((point) => [
          point.label,
          formatValue(point.value),
          formatPercent(point.ratio),
        ])}
      />
    </div>
  );
}
