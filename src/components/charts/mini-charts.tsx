"use client";

import {
  Bar,
  BarChart,
  Funnel,
  FunnelChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TipBox, type TipProps, TipRow } from "./chart-parts";

/*
 * Small versions of the insight charts, for a collapsed band: no axes or legend, same colors as
 * the full charts. Hovering shows the numbers in the usual tooltip; `summary` is the same in
 * plain text for screen readers.
 */

const WIDTH = 112;
const HEIGHT = 28;

/** The tooltip may be wider than the chart: let it leave the box. */
const tooltipProps = {
  allowEscapeViewBox: { x: true, y: true },
  wrapperStyle: {
    zIndex: 50,
    pointerEvents: "none" as const,
    width: "max-content",
    whiteSpace: "nowrap" as const,
  },
  isAnimationActive: false,
  offset: 12,
};

function Mini({
  label,
  summary,
  children,
}: {
  label: string;
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-zinc-500 2xl:inline dark:text-zinc-400">{label}</span>
      <div role="img" aria-label={`${label}: ${summary}`} style={{ width: WIDTH, height: HEIGHT }}>
        {children}
      </div>
    </div>
  );
}

/** Billed and paid per month as two plain lines, no markers. */
export function MiniLines({
  data,
  label,
  summary,
  seriesA,
  seriesB,
  formatValue,
}: {
  data: { label: string; a: number; b: number }[];
  label: string;
  summary: string;
  seriesA: string;
  seriesB: string;
  formatValue: (value: number) => string;
}) {
  function renderTip({ active, payload, label: month }: TipProps) {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload as (typeof data)[number];
    return (
      <TipBox title={month}>
        <TipRow color="var(--viz-billed)" label={seriesA} value={formatValue(point.a)} />
        <TipRow color="var(--viz-paid)" label={seriesB} value={formatValue(point.b)} />
      </TipBox>
    );
  }
  return (
    <Mini label={label} summary={summary}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: WIDTH, height: HEIGHT }}
      >
        <LineChart data={data} margin={{ top: 3, right: 2, bottom: 3, left: 2 }}>
          <XAxis dataKey="label" hide />
          <Tooltip
            {...tooltipProps}
            content={(props) => renderTip(props as unknown as TipProps)}
            cursor={{ stroke: "var(--viz-axis)", strokeWidth: 1 }}
          />
          <Line
            type="monotone"
            dataKey="a"
            stroke="var(--viz-billed)"
            strokeWidth={2}
            strokeOpacity={1}
            dot={false}
            activeDot={{ r: 3 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="b"
            stroke="var(--viz-paid)"
            strokeWidth={2}
            strokeOpacity={1}
            dot={false}
            activeDot={{ r: 3 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </Mini>
  );
}

/** The aging split as one slim stacked bar. */
export function MiniStack({
  segments,
  label,
  summary,
  formatValue,
  formatPercent,
}: {
  segments: { key: string; label: string; value: number; color: string }[];
  label: string;
  summary: string;
  formatValue: (value: number) => string;
  formatPercent: (ratio: number) => string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const row = Object.fromEntries(segments.map((segment) => [segment.key, segment.value]));
  function renderTip({ active, payload }: TipProps) {
    if (!active || !payload?.length) return null;
    const segment = segments.find((s) => s.key === payload[0].dataKey);
    if (!segment) return null;
    return (
      <TipBox>
        <TipRow color={segment.color} label={segment.label} value={formatValue(segment.value)} />
        <TipRow label="" value={total > 0 ? formatPercent(segment.value / total) : "—"} />
      </TipBox>
    );
  }
  return (
    <Mini label={label} summary={summary}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: WIDTH, height: HEIGHT }}
      >
        <BarChart data={[row]} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <XAxis type="number" hide domain={[0, total || 1]} />
          <YAxis type="category" dataKey={() => ""} hide />
          <Tooltip
            {...tooltipProps}
            shared={false}
            content={(props) => renderTip(props as unknown as TipProps)}
            cursor={false}
          />
          {segments.map((segment) => (
            <Bar
              key={segment.key}
              dataKey={segment.key}
              stackId="total"
              fill={segment.color}
              fillOpacity={1}
              stroke="var(--viz-surface)"
              strokeWidth={1}
              barSize={10}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </Mini>
  );
}

/** The order-to-payment funnel in miniature. */
export function MiniFunnel({
  steps,
  label,
  summary,
  formatValue,
  formatPercent,
}: {
  steps: { key: string; label: string; value: number; color: string }[];
  label: string;
  summary: string;
  formatValue: (value: number) => string;
  formatPercent: (ratio: number) => string;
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
    <Mini label={label} summary={summary}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: WIDTH, height: HEIGHT }}
      >
        <FunnelChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <Tooltip {...tooltipProps} content={(props) => renderTip(props as unknown as TipProps)} />
          <Funnel
            data={data}
            dataKey="value"
            nameKey="name"
            lastShapeType="rectangle"
            fillOpacity={1}
            stroke="none"
            strokeWidth={0}
            isAnimationActive={false}
          />
        </FunnelChart>
      </ResponsiveContainer>
    </Mini>
  );
}
