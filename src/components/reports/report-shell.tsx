"use client";

import { ArrowDownTrayIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/page";
import { TextField } from "@/components/ui/text-field";
import { asOfPreset, rangePreset } from "@/lib/format";

/** Title, date controls and CSV export shared by every report. */
export function ReportShell({
  title,
  description,
  controls,
  onExport,
  isFetching,
  children,
}: {
  title: string;
  description: string;
  controls: React.ReactNode;
  onExport?: () => void;
  isFetching?: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("reports");
  return (
    <div className="space-y-6">
      <BackLink href="/reports">{t("back")}</BackLink>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            {title}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
        </div>
        {onExport && (
          <Button variant="secondary" onClick={onExport}>
            <ArrowDownTrayIcon aria-hidden="true" className="size-5" />
            {t("export")}
          </Button>
        )}
      </div>
      <Card className="p-4">{controls}</Card>
      <div
        className={clsx("transition-opacity", isFetching && "opacity-60")}
        aria-busy={isFetching || undefined}
      >
        {children}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "focus-visible:outline-brand-600 rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors ring-inset focus-visible:outline-2",
        active
          ? "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30"
          : "text-zinc-600 ring-zinc-200 hover:bg-zinc-50 dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-white/5",
      )}
    >
      {children}
    </button>
  );
}

/** "As of" date with quick presets (trial balance, balance sheet, aging). */
export function AsOfControls({
  value,
  onChange,
}: {
  value: string;
  onChange: (date: string) => void;
}) {
  const t = useTranslations("reports");
  const presets = (["today", "lastMonthEnd", "lastYearEnd"] as const).map((key) => ({
    key,
    date: asOfPreset(key),
  }));
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="w-full sm:w-48">
        <TextField
          label={t("asOf")}
          type="date"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2 pb-1">
        {presets.map(({ key, date }) => (
          <Chip key={key} active={value === date} onClick={() => onChange(date)}>
            {t(`presets.${key}`)}
          </Chip>
        ))}
      </div>
    </div>
  );
}

/** Start/end dates with quick presets (profit & loss). */
export function RangeControls({
  start,
  end,
  onChange,
}: {
  start: string;
  end: string;
  onChange: (range: { start: string; end: string }) => void;
}) {
  const t = useTranslations("reports");
  const presets = (["thisMonth", "lastMonth", "thisQuarter", "thisYear", "lastYear"] as const).map(
    (key) => ({
      key,
      range: rangePreset(key),
    }),
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-[12rem_12rem]">
        <TextField
          label={t("startDate")}
          type="date"
          value={start}
          max={end}
          onChange={(e) => e.target.value && onChange({ start: e.target.value, end })}
        />
        <TextField
          label={t("endDate")}
          type="date"
          value={end}
          min={start}
          onChange={(e) => e.target.value && onChange({ start, end: e.target.value })}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {presets.map(({ key, range }) => (
          <Chip
            key={key}
            active={start === range.start && end === range.end}
            onClick={() => onChange(range)}
          >
            {t(`presets.${key}`)}
          </Chip>
        ))}
      </div>
    </div>
  );
}
