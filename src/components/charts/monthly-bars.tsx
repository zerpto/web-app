"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axisTick, Swatch, SrTable, TipBox, type TipProps, TipRow } from "./chart-parts";

export type MonthlyPoint = { label: string; a: number; b: number };

/**
 * Two series side by side per month (e.g. billed vs paid). Series colors are the validated pair
 * `--viz-billed` and `--viz-paid`; both are named in the legend and in the tooltip.
 */
export function MonthlyBars({
  data,
  seriesA,
  seriesB,
  formatValue,
  formatAxis,
  ariaLabel,
  height = 220,
  compact = false,
  heading,
}: {
  data: MonthlyPoint[];
  seriesA: string;
  seriesB: string;
  formatValue: (value: number) => string;
  formatAxis?: (value: number) => string;
  ariaLabel: string;
  height?: number;
  /** For a figure card: no grid or value axis (the tooltip has the values), thinner bars. */
  compact?: boolean;
  /** Shares the legend's line, on the left. */
  heading?: React.ReactNode;
}) {
  function renderTip({ active, payload, label }: TipProps) {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload as MonthlyPoint;
    return (
      <TipBox title={label}>
        <TipRow color="var(--viz-billed)" label={seriesA} value={formatValue(point.a)} />
        <TipRow color="var(--viz-paid)" label={seriesB} value={formatValue(point.b)} />
      </TipBox>
    );
  }

  return (
    <div>
      <div
        className={compact ? "mb-1 flex flex-wrap items-center justify-between gap-x-3" : "mb-2"}
      >
        {heading}
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
          <li className="flex items-center gap-1.5">
            <Swatch color="var(--viz-billed)" />
            {seriesA}
          </li>
          <li className="flex items-center gap-1.5">
            <Swatch color="var(--viz-paid)" />
            {seriesB}
          </li>
        </ul>
      </div>
      <div role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 640, height }}>
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
            barGap={2}
            barCategoryGap={compact ? "18%" : "22%"}
          >
            {!compact && <CartesianGrid vertical={false} stroke="var(--viz-grid)" />}
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={axisTick}
              interval="preserveStartEnd"
            />
            <YAxis
              hide={compact}
              tickLine={false}
              axisLine={false}
              tick={axisTick}
              width={48}
              tickFormatter={formatAxis}
            />
            <Tooltip
              content={(props) => renderTip(props as unknown as TipProps)}
              cursor={{ fill: "var(--viz-grid)" }}
              isAnimationActive={false}
              allowEscapeViewBox={{ x: false, y: compact }}
              wrapperStyle={{ zIndex: 20 }}
            />
            <Bar
              dataKey="a"
              name={seriesA}
              fill="var(--viz-billed)"
              radius={compact ? [2, 2, 0, 0] : [4, 4, 0, 0]}
              maxBarSize={18}
              isAnimationActive={false}
            />
            <Bar
              dataKey="b"
              name={seriesB}
              fill="var(--viz-paid)"
              radius={compact ? [2, 2, 0, 0] : [4, 4, 0, 0]}
              maxBarSize={18}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <SrTable
        caption={ariaLabel}
        head={["", seriesA, seriesB]}
        rows={data.map((point) => [point.label, formatValue(point.a), formatValue(point.b)])}
      />
    </div>
  );
}
