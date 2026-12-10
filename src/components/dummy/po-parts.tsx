"use client";

// Local building blocks of the redesigned PO page. They do not follow the shared full-bleed
// sections on purpose: this page tries a card layout. If it is liked, these move to `@zerpto/ui`.

import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { CheckBadgeIcon } from "@heroicons/react/20/solid";
import {
  ChevronDownIcon,
  EnvelopeIcon,
  ExclamationTriangleIcon,
  PhoneIcon,
  UserIcon,
} from "@heroicons/react/16/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { VENDOR } from "./dummy-data";

/** A rounded white card on the page background, with an optional heading row. */
export function Card({
  title,
  subtitle,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Padding of the body; default `px-5 pb-5` (`pt-5` when there is no heading). */
  bodyClassName?: string;
}) {
  const heading = title || subtitle || actions;
  return (
    <section
      className={clsx(
        "rounded-xl bg-white shadow-xs ring-1 ring-zinc-950/5 dark:bg-white/5 dark:ring-white/10",
        className,
      )}
    >
      {heading && (
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
            )}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName ?? clsx("px-5 pb-5", !heading && "pt-5")}>{children}</div>
    </section>
  );
}

type BarTone = "brand" | "success" | "danger";

const BAR_TONE: Record<BarTone, string> = {
  brand: "bg-brand-600 dark:bg-brand-400",
  success: "bg-accent-600 dark:bg-accent-400",
  danger: "bg-danger-600 dark:bg-danger-400",
};

/** A thin bar for a share from 0 to 1. Green when full, else the given tone. */
export function ProgressBar({
  value,
  tone = "brand",
  label,
  className,
}: {
  value: number;
  tone?: BarTone;
  /** Accessible name, e.g. "Received". */
  label: string;
  className?: string;
}) {
  const share = Math.max(0, Math.min(1, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      className={clsx("h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10", className)}
    >
      <div
        className={clsx("h-full rounded-full", BAR_TONE[share >= 1 ? "success" : tone])}
        style={{ width: `${share * 100}%` }}
      />
    </div>
  );
}

/** Small round initials badge. */
export function Initials({
  name,
  tone = "neutral",
  className,
}: {
  name: string;
  tone?: "neutral" | "brand" | "success";
  className?: string;
}) {
  const initials = name
    .replace(/^PT\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "grid shrink-0 place-items-center rounded-full font-semibold ring-1 ring-inset",
        tone === "neutral" &&
          "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-white/10 dark:text-zinc-200 dark:ring-white/10",
        tone === "brand" &&
          "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30",
        tone === "success" &&
          "bg-accent-50 text-accent-800 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-200 dark:ring-accent-500/30",
        className,
      )}
    >
      {initials}
    </span>
  );
}

/**
 * The vendor on one line: name (opens a profile card), code, contact, phone and email, plus a chip
 * when the vendor has anything overdue. Replaces the vendor section and its stat row.
 */
export function VendorLine() {
  const t = useTranslations("dummy.po.vendor");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const money = (value: string) => formatMoney(value, VENDOR.currency);
  const overdue = Number(VENDOR.overdue) > 0;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <Popover className="relative">
        <PopoverButton className="group data-focus:outline-brand-600 flex items-center gap-2 rounded-lg py-0.5 pr-1.5 text-left focus:outline-none data-focus:outline-2 data-focus:outline-offset-2">
          <Initials name={VENDOR.name} tone="brand" className="size-7 text-[11px]" />
          <span className="group-hover:text-brand-700 dark:group-hover:text-brand-300 font-semibold text-zinc-900 dark:text-white">
            {VENDOR.name}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className="size-4 text-zinc-400 transition-transform group-data-open:rotate-180"
          />
          <span className="sr-only">{t("showProfile")}</span>
        </PopoverButton>
        <PopoverPanel
          anchor={{ to: "bottom start", gap: 8 }}
          className="z-50 w-80 rounded-xl bg-white p-4 text-sm shadow-lg ring-1 ring-zinc-950/10 dark:bg-zinc-900 dark:ring-white/10"
        >
          <p className="font-semibold text-zinc-900 dark:text-white">{VENDOR.name}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {VENDOR.code} · {VENDOR.category}
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
            <dt className="text-zinc-500 dark:text-zinc-400">{t("taxId")}</dt>
            <dd className="font-mono">{VENDOR.taxId}</dd>
            <dt className="text-zinc-500 dark:text-zinc-400">{t("terms")}</dt>
            <dd>{t("termsDays", { days: VENDOR.paymentTermsDays })}</dd>
            <dt className="text-zinc-500 dark:text-zinc-400">{t("address")}</dt>
            <dd>{VENDOR.address}</dd>
          </dl>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-200 pt-3 dark:border-white/10">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("outstanding")}</p>
              <p className="font-semibold tabular-nums">{money(VENDOR.outstanding)}</p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("overdue")}</p>
              <p className="text-danger-700 dark:text-danger-400 font-semibold tabular-nums">
                {money(VENDOR.overdue)}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("openOrders")}</p>
              <p className="font-semibold tabular-nums">{VENDOR.openOrders}</p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("lastPurchase")}</p>
              <p className="font-semibold">{formatDay(VENDOR.lastPurchase)}</p>
            </div>
          </div>
        </PopoverPanel>
      </Popover>

      <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{VENDOR.code}</span>
      <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
        <UserIcon aria-hidden="true" className="size-4 text-zinc-400" />
        {VENDOR.contactPerson}
      </span>
      <span className="flex items-center gap-1.5">
        <PhoneIcon aria-hidden="true" className="size-4 text-zinc-400" />
        <TextLink
          href={`tel:${VENDOR.phone.replace(/\s+/g, "")}`}
          className="text-zinc-600 dark:text-zinc-300"
        >
          {VENDOR.phone}
        </TextLink>
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <EnvelopeIcon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
        <TextLink
          href={`mailto:${VENDOR.email}`}
          className="truncate text-zinc-600 dark:text-zinc-300"
        >
          {VENDOR.email}
        </TextLink>
      </span>
      {overdue && (
        <span className="bg-danger-50 text-danger-800 ring-danger-200 dark:bg-danger-500/15 dark:text-danger-200 dark:ring-danger-500/30 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset">
          <ExclamationTriangleIcon aria-hidden="true" className="size-3.5" />
          {t("overdueChip", { amount: money(VENDOR.overdue) })}
        </span>
      )}
    </div>
  );
}

/**
 * A big figure with a label over it and a note under it, and optional thin bars (label, bar,
 * percent) for how far the order has got on that figure.
 */
export function Figure({
  label,
  value,
  note,
  tone,
  size = "md",
  bars,
}: {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  tone?: "danger";
  size?: "md" | "lg";
  bars?: { label: string; value: number }[];
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
      <p
        className={clsx(
          "mt-0.5 font-semibold tracking-tight tabular-nums",
          size === "lg" ? "text-2xl" : "text-lg",
          tone === "danger"
            ? "text-danger-700 dark:text-danger-400"
            : "text-zinc-900 dark:text-white",
        )}
      >
        {value}
      </p>
      {note && <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">{note}</p>}
      {bars && (
        <div className="mt-2 space-y-1.5">
          {bars.map((bar) => (
            <div key={bar.label} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2">
              <span className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                {bar.label}
              </span>
              <ProgressBar value={bar.value} label={bar.label} />
              <span
                className={clsx(
                  "text-right text-[11px] font-semibold tabular-nums",
                  bar.value >= 1
                    ? "text-accent-700 dark:text-accent-400"
                    : "text-zinc-600 dark:text-zinc-300",
                )}
              >
                {Math.round(bar.value * 100)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export type TimelineStep = {
  label: string;
  name: string;
  title: string;
  date?: string;
  done?: boolean;
};

/** Steps down a vertical line: a dot (initials) per step, the line joining them. */
export function Timeline({
  steps,
  approvedLabel,
}: {
  steps: TimelineStep[];
  approvedLabel: string;
}) {
  const formatDay = useFormatDay();
  return (
    <ol className="relative">
      {steps.map((step, i) => (
        <li key={step.label} className="relative flex gap-3 pb-5 last:pb-0">
          {i < steps.length - 1 && (
            <span
              aria-hidden="true"
              className="absolute top-8 bottom-0 left-4 w-px -translate-x-1/2 bg-zinc-200 dark:bg-white/10"
            />
          )}
          <Initials
            name={step.name}
            tone={step.done ? "success" : "neutral"}
            className="relative size-8 text-[11px]"
          />
          <div className="min-w-0 pt-0.5">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{step.label}</p>
            <p className="flex items-center gap-1 text-sm font-medium text-zinc-900 dark:text-white">
              {step.name}
              {step.done && (
                <CheckBadgeIcon
                  aria-label={approvedLabel}
                  className="text-accent-600 dark:text-accent-400 size-4"
                />
              )}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {step.title}
              {step.date && <> · {formatDay(step.date)}</>}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
