"use client";

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  BanknotesIcon,
  CheckBadgeIcon,
  ChevronDownIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PlusIcon,
  ReceiptPercentIcon,
  TruckIcon,
} from "@heroicons/react/16/solid";
import { XMarkIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useFormatter, useLocale, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { type AuditChange, type AuditEvent, type AuditKind, BY_ID, VENDOR } from "./dummy-data";
import { DocLink } from "./doc-page";
import { Card, Initials } from "./po-parts";

// Times are the workspace's wall clock. The dummy has no API, so it uses the default zone; a real
// page reads it with `useTenantTimezone()`.
const TIME_ZONE = DEFAULT_TIMEZONE;

type Group = "edits" | "workflow" | "documents";
type Filter = "all" | Group;

const GROUP: Record<AuditKind, Group> = {
  created: "edits",
  receiptCreated: "edits",
  posted: "workflow",
  billCreated: "edits",
  billBooked: "workflow",
  paymentCreated: "edits",
  paymentApproved: "workflow",
  paymentBooked: "workflow",
  remittanceSent: "workflow",
  edited: "edits",
  submitted: "workflow",
  approved: "workflow",
  sent: "workflow",
  statusChanged: "workflow",
  receiptPosted: "documents",
  billPosted: "documents",
  paymentPosted: "documents",
};

const ICON: Record<AuditKind, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  created: PlusIcon,
  receiptCreated: PlusIcon,
  posted: ArrowDownTrayIcon,
  billCreated: PlusIcon,
  billBooked: ArrowDownTrayIcon,
  paymentCreated: PlusIcon,
  paymentApproved: CheckBadgeIcon,
  paymentBooked: ArrowDownTrayIcon,
  remittanceSent: EnvelopeIcon,
  edited: PencilSquareIcon,
  submitted: PaperAirplaneIcon,
  approved: CheckBadgeIcon,
  sent: EnvelopeIcon,
  statusChanged: ArrowPathIcon,
  receiptPosted: TruckIcon,
  billPosted: ReceiptPercentIcon,
  paymentPosted: BanknotesIcon,
};

/** Badge colours by group: edits grey, workflow brand, linked documents green. */
const BADGE: Record<Group, string> = {
  edits: "bg-zinc-500 text-white dark:bg-zinc-400 dark:text-zinc-900",
  workflow: "bg-brand-600 text-white dark:bg-brand-400 dark:text-zinc-900",
  documents: "bg-accent-600 text-white dark:bg-accent-400 dark:text-zinc-900",
};

const RECENT = 5;
/** Runs of at least this many linked-document events fold into one row in the full log. */
const FOLD = 3;

const newestFirst = (events: AuditEvent[]) => [...events].sort((a, b) => b.at.localeCompare(a.at));

/** `YYYY-MM-DD` of an instant on the workspace's calendar. */
function zonedDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);
}

/** The latest events on the page, and the full log in a panel from the right. */
export function RecentActivityCard({ events }: { events: AuditEvent[] }) {
  const t = useTranslations("dummy.po.audit");
  const [open, setOpen] = useState(false);
  const recent = newestFirst(events).slice(0, RECENT);

  return (
    <Card
      title={t("recent")}
      subtitle={t("timesIn", { zone: useZoneName() })}
      actions={
        events.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
            {t("viewAll", { count: events.length })}
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Button>
        )
      }
    >
      {recent.length === 0 ? (
        <p className="py-4 text-sm text-zinc-500 dark:text-zinc-400">{t("empty")}</p>
      ) : (
        <Timeline items={recent.map((event) => ({ type: "event", event }))} showDay />
      )}
      <ActivityDrawer events={events} open={open} onClose={() => setOpen(false)} />
    </Card>
  );
}

/** The full log: the filter, and every event grouped by day. Read only, like the page. */
function ActivityDrawer({
  events,
  open,
  onClose,
}: {
  events: AuditEvent[];
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("dummy.po.audit");
  const [filter, setFilter] = useState<Filter>("all");
  const zone = useZoneName();
  const items = useLogItems(
    newestFirst(events).filter((event) => filter === "all" || GROUP[event.kind] === filter),
  );

  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-zinc-950/25 transition-opacity duration-200 data-closed:opacity-0 dark:bg-black/50"
      />
      <div className="fixed inset-y-0 right-0 flex max-w-full">
        <DialogPanel
          transition
          className="flex h-full w-screen max-w-lg flex-col bg-white shadow-xl transition-transform duration-200 data-closed:translate-x-full dark:bg-zinc-900"
        >
          <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4 dark:border-white/10">
            <div>
              <DialogTitle className="text-base font-semibold text-zinc-900 dark:text-white">
                {t("title")}
              </DialogTitle>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {t("count", { count: events.length })} · {t("timesIn", { zone })}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="data-focus:outline-brand-600 rounded-md p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <XMarkIcon aria-hidden="true" className="size-5" />
              <span className="sr-only">{t("close")}</span>
            </button>
          </div>

          <div className="border-b border-zinc-200 px-5 py-3 dark:border-white/10">
            <SegmentedControl<Filter>
              size="sm"
              label={t("filterLabel")}
              value={filter}
              onChange={setFilter}
              options={(["all", "edits", "workflow", "documents"] as const).map((value) => ({
                value,
                label: t(`filters.${value}`),
              }))}
            />
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {items.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                {t("empty")}
              </p>
            ) : (
              <Timeline items={items} />
            )}
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}

/** The workspace zone's short name for the reader's language, e.g. "GMT+7". */
function useZoneName() {
  const locale = useLocale();
  return (
    new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, timeZoneName: "short" })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value ?? TIME_ZONE
  );
}

type Item =
  | { type: "day"; key: string; label: string }
  | { type: "event"; event: AuditEvent }
  | { type: "fold"; key: string; events: AuditEvent[] };

/**
 * Day headings ("Today", "Yesterday", then the date) between the events, and runs of linked
 * documents folded into one row, so edits and approvals stay in view.
 */
function useLogItems(events: AuditEvent[]): Item[] {
  const t = useTranslations("dummy.po.audit");
  const format = useFormatter();
  const now = useNow();
  const today = zonedDay(now);
  const yesterday = zonedDay(new Date(now.getTime() - 86_400_000));

  const items: Item[] = [];
  let lastDay = "";
  for (let i = 0; i < events.length;) {
    let end = i;
    while (end < events.length && GROUP[events[end].kind] === "documents") end++;
    const run = end - i >= FOLD ? events.slice(i, end) : [events[i]];

    const day = zonedDay(new Date(run[0].at));
    if (day !== lastDay) {
      lastDay = day;
      const label =
        day === today
          ? t("today")
          : day === yesterday
            ? t("yesterday")
            : format.dateTime(new Date(run[0].at), { dateStyle: "full", timeZone: TIME_ZONE });
      items.push({ type: "day", key: `day-${day}`, label });
    }
    items.push(
      run.length > 1
        ? { type: "fold", key: run[0].id, events: run }
        : { type: "event", event: run[0] },
    );
    i += run.length;
  }
  return items;
}

/**
 * One continuous line down the log: the time on the left, an avatar on the line, the sentence on
 * the right. Day headings are dots on the same line.
 */
function Timeline({ items, showDay = false }: { items: Item[]; showDay?: boolean }) {
  return (
    <ol>
      {items.map((item, i) => (
        <Row
          key={item.type === "event" ? item.event.id : item.key}
          first={i === 0}
          last={i === items.length - 1}
        >
          {item.type === "day" ? (
            <DayRow label={item.label} />
          ) : item.type === "fold" ? (
            <FoldRow events={item.events} />
          ) : (
            <EventRow event={item.event} showDay={showDay} />
          )}
        </Row>
      ))}
    </ol>
  );
}

/** A row with its piece of the line through the avatar column (3rem time, 0.75rem gap, 2rem avatar). */
function Row({
  first,
  last,
  children,
}: {
  first: boolean;
  last: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="relative">
      {!(first && last) && (
        <span
          aria-hidden="true"
          className={clsx(
            "absolute left-[4.75rem] w-px -translate-x-1/2 bg-zinc-200 dark:bg-white/10",
            first ? "top-4 bottom-0" : last ? "top-0 h-4" : "inset-y-0",
          )}
        />
      )}
      {children}
    </li>
  );
}

const rowGrid = "relative grid grid-cols-[3rem_2rem_minmax(0,1fr)] gap-x-3";

function DayRow({ label }: { label: string }) {
  return (
    <div className={clsx(rowGrid, "items-center pb-3")}>
      <span />
      <span className="grid place-items-center">
        <span className="size-2 rounded-full bg-zinc-300 ring-4 ring-white dark:bg-zinc-600 dark:ring-zinc-900" />
      </span>
      <h3 className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
        {label}
      </h3>
    </div>
  );
}

function FoldRow({ events }: { events: AuditEvent[] }) {
  const t = useTranslations("dummy.po.audit");
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <ol>
        {events.map((event) => (
          <li key={event.id}>
            <EventRow event={event} showDay />
          </li>
        ))}
      </ol>
    );
  }
  return (
    <div className={clsx(rowGrid, "items-center pb-4")}>
      <span />
      <span className="grid size-8 place-items-center rounded-full bg-zinc-100 text-zinc-500 ring-4 ring-white dark:bg-white/10 dark:text-zinc-400 dark:ring-zinc-900">
        <span className="text-[11px] font-semibold">+{events.length}</span>
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hover:text-brand-700 dark:hover:text-brand-300 flex items-center gap-1 text-left text-sm text-zinc-600 dark:text-zinc-300"
      >
        {t("folded", { count: events.length })}
        <ChevronDownIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/** The actor's avatar (or the system's), with a small badge saying what kind of event it is. */
function KindAvatar({ event }: { event: AuditEvent }) {
  const Icon = ICON[event.kind];
  return (
    <span className="relative size-8">
      {event.actor ? (
        <Initials
          name={event.actor}
          className="size-8 text-[11px] ring-4 ring-white dark:ring-zinc-900"
        />
      ) : (
        <span className="grid size-8 place-items-center rounded-full bg-zinc-100 text-zinc-500 ring-4 ring-white dark:bg-white/10 dark:text-zinc-400 dark:ring-zinc-900">
          <Cog6ToothIcon aria-hidden="true" className="size-4" />
        </span>
      )}
      <span
        aria-hidden="true"
        className={clsx(
          "absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full ring-2 ring-white dark:ring-zinc-900",
          BADGE[GROUP[event.kind]],
        )}
      >
        <Icon className="size-2.5" />
      </span>
    </span>
  );
}

function EventRow({ event, showDay = false }: { event: AuditEvent; showDay?: boolean }) {
  const t = useTranslations("dummy.po.audit");
  const ts = useTranslations("dummy");
  const format = useFormatter();
  const date = new Date(event.at);
  const linked = event.doc ? BY_ID.get(event.doc) : undefined;

  const sentence = t.rich(`events.${event.kind}`, {
    doc: () => (linked ? <DocLink doc={linked} className="font-mono font-medium" /> : event.doc),
    detail: event.detail ?? "",
    status: () =>
      event.detail ? (
        <span className="font-medium text-zinc-900 dark:text-white">
          {ts(`statuses.${event.detail}` as Parameters<typeof ts>[0])}
        </span>
      ) : null,
    count: event.changes?.length ?? 0,
  });

  return (
    <div className={clsx(rowGrid, "pb-5")}>
      <time
        dateTime={event.at}
        title={format.dateTime(date, {
          dateStyle: "full",
          timeStyle: "short",
          timeZone: TIME_ZONE,
        })}
        className="pt-1.5 text-right text-xs leading-tight text-zinc-500 tabular-nums dark:text-zinc-400"
      >
        {showDay && (
          <span className="block">
            {format.dateTime(date, { month: "short", day: "numeric", timeZone: TIME_ZONE })}
          </span>
        )}
        {format.dateTime(date, { timeStyle: "short", timeZone: TIME_ZONE })}
      </time>
      <KindAvatar event={event} />
      <div className="min-w-0 pt-1">
        <p className="text-sm text-zinc-700 dark:text-zinc-300">
          <span className="font-medium text-zinc-900 dark:text-white">
            {event.actor ?? t("system")}
          </span>{" "}
          {sentence}
        </p>
        {event.changes && event.changes.length > 0 && (
          <ul className="mt-2 space-y-1 rounded-lg bg-zinc-50 px-3 py-2 text-[13px] ring-1 ring-zinc-200 ring-inset dark:bg-white/[0.03] dark:ring-white/10">
            {event.changes.map((change) => (
              <ChangeRow key={`${change.field}-${change.item ?? ""}`} change={change} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ChangeRow({ change }: { change: AuditChange }) {
  const t = useTranslations("dummy.po.audit");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const show = (value: string) =>
    change.type === "date"
      ? formatDay(value)
      : change.type === "money"
        ? formatMoney(value, VENDOR.currency)
        : /^\d+(\.\d+)?$/.test(value)
          ? format.number(Number(value))
          : value;

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="text-zinc-500 dark:text-zinc-400">
        {t(`fields.${change.field}`)}
        {change.item && <span className="ml-1 font-mono text-[11px]">· {change.item}</span>}
      </span>
      <span className="flex items-center gap-1.5 tabular-nums">
        <del className="text-zinc-400 dark:text-zinc-500">{show(change.from)}</del>
        <ArrowRightIcon aria-hidden="true" className="size-3 text-zinc-400" />
        <span className="sr-only">{t("changedTo")}</span>
        <ins className="font-medium text-zinc-900 no-underline dark:text-white">
          {show(change.to)}
        </ins>
      </span>
    </li>
  );
}
