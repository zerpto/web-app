"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SrTable, TipBox, type TipProps, TipRow } from "./chart-parts";

export type TrendPoint = { label: string; value: number };

/**
 * One figure over time as a thin line, for a figure card: no axes, grid or legend (the card's title
 * names the series), the value scale fitted to the data so the trend shows. Hovering shows the
 * month and its value; the same numbers are in a hidden table for screen readers. The line is
 * `--viz-billed`, the validated primary series colour.
 */
export function TrendLine({
  data,
  series,
  formatValue,
  ariaLabel,
  height = 40,
}: {
  data: TrendPoint[];
  /** The series' name, in the tooltip and the hidden table. */
  series: string;
  formatValue: (value: number) => string;
  ariaLabel: string;
  height?: number;
}) {
  function renderTip({ active, payload, label }: TipProps) {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload as TrendPoint;
    return (
      <TipBox title={label}>
        <TipRow color="var(--viz-billed)" label={series} value={formatValue(point.value)} />
      </TipBox>
    );
  }

  return (
    <div>
      <div role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 200, height }}>
          <LineChart data={data} margin={{ top: 3, right: 3, bottom: 3, left: 3 }}>
            <XAxis dataKey="label" hide />
            <YAxis hide domain={["dataMin", "dataMax"]} />
            <Tooltip
              content={(props) => renderTip(props as unknown as TipProps)}
              cursor={{ stroke: "var(--viz-axis)", strokeWidth: 1 }}
              isAnimationActive={false}
              allowEscapeViewBox={{ x: true, y: true }}
              wrapperStyle={{ zIndex: 20, pointerEvents: "none", whiteSpace: "nowrap" }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke="var(--viz-billed)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <SrTable
        caption={ariaLabel}
        head={["", series]}
        rows={data.map((point) => [point.label, formatValue(point.value)])}
      />
    </div>
  );
}
