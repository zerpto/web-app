"use client";

// `/dummy/dashboard`: the business at a glance, from the sample documents. What is owed both
// ways, what needs doing, what falls due in the next two weeks, cash, sales and stock.

import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  BanknotesIcon,
  CheckBadgeIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  DocumentCheckIcon,
  DocumentTextIcon,
  InboxArrowDownIcon,
  PencilSquareIcon,
  ReceiptPercentIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  TruckIcon,
} from "@heroicons/react/16/solid";
import { Badge, DocCard, DocFigure, docLabel, Initials, ProgressBar } from "@zerpto/ui";
import clsx from "clsx";
import type Decimal from "decimal.js";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { FunnelChart } from "@/components/charts/funnel-chart";
import { MonthlyBars } from "@/components/charts/monthly-bars";
import { StackedBar } from "@/components/charts/stacked-bar";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { PageContainer } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { useFormatMoney } from "@/lib/format";
import {
  type AgendaEvent,
  type AgendaKind,
  type Dashboard,
  type RecentKind,
  type StockState,
  type TaskKey,
  useDashboard,
} from "./dashboard-data";
import { PATH } from "./dummy-data";
import { CURRENCY, customerHref } from "./sales/sales-data";

type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const TASK_ICON: Record<TaskKey, Icon> = {
  approve: CheckBadgeIcon,
  chaseInvoices: DocumentTextIcon,
  payOverdueBills: ReceiptPercentIcon,
  confirmOrders: PencilSquareIcon,
  deliverOrders: TruckIcon,
  invoiceDeliveries: DocumentCheckIcon,
  receiveOrders: InboxArrowDownIcon,
  billReceipts: ReceiptPercentIcon,
};

const AGENDA_ICON: Record<AgendaKind, Icon> = {
  invoiceDue: ArrowDownLeftIcon,
  billDue: ArrowUpRightIcon,
  deliveryDue: TruckIcon,
  receiptDue: InboxArrowDownIcon,
};

const RECENT_ICON: Record<RecentKind, Icon> = {
  salesOrder: ShoppingBagIcon,
  delivery: TruckIcon,
  invoice: DocumentTextIcon,
  receipt: BanknotesIcon,
  purchaseOrder: ShoppingCartIcon,
  goodsReceipt: InboxArrowDownIcon,
  bill: ReceiptPercentIcon,
  payment: BanknotesIcon,
};

const STOCK_TONE: Record<StockState, "success" | "brand" | "warning"> = {
  ok: "success",
  low: "brand",
  short: "warning",
};

const AGE_COLOR = [
  "var(--viz-age-0)",
  "var(--viz-age-1)",
  "var(--viz-age-2)",
  "var(--viz-age-3)",
  "var(--viz-age-4)",
];

/** A calendar day (`YYYY-MM-DD`) as a Date at UTC midnight, to format with `timeZone: "UTC"`. */
const utcDay = (day: string) => new Date(`${day}T00:00:00Z`);

function useFormats() {
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  return {
    money: (value: Decimal | number) => formatMoney(value.toString(), CURRENCY),
    short: (value: Decimal | number) =>
      format.number(Number(value.toString()), {
        style: "currency",
        currency: CURRENCY,
        notation: "compact",
        maximumFractionDigits: 1,
      }),
    percent: (ratio: number) => format.number(ratio, { style: "percent" }),
    day: (day: string, style: "long" | "short") =>
      format.dateTime(
        utcDay(day),
        style === "long"
          ? { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }
          : { day: "numeric", month: "short", timeZone: "UTC" },
      ),
    weekday: (day: string) => format.dateTime(utcDay(day), { weekday: "short", timeZone: "UTC" }),
    month: (month: string) =>
      format.dateTime(utcDay(`${month}-01`), { month: "short", timeZone: "UTC" }),
  };
}

export function DashboardPage() {
  const t = useTranslations("dummy.dashboard");
  const tp = useTranslations("dummy.po");
  const data = useDashboard();
  useBreadcrumbTrail([{ label: tp("crumb"), href: PATH }, { label: t("title") }]);

  return (
    <PageContainer className="mx-auto max-w-[90rem] pt-6 pb-10">
      <div className="@container flex flex-col gap-4">
        <Hero data={data} />
        <Figures data={data} />
        <div className="grid gap-4 @5xl:grid-cols-3">
          <Tasks data={data} className="@5xl:col-span-2" />
          <Agenda data={data} />
        </div>
        <div className="grid gap-4 @5xl:grid-cols-3">
          <Cash data={data} className="@5xl:col-span-2" />
          <Pipeline data={data} />
        </div>
        <div className="grid gap-4 @3xl:grid-cols-2 @5xl:grid-cols-3">
          <Aging data={data} />
          <Customers data={data} />
          <Items data={data} />
        </div>
        <div className="grid gap-4 @5xl:grid-cols-3">
          <Stock data={data} className="@5xl:col-span-2" />
          <Recent data={data} />
        </div>
      </div>
    </PageContainer>
  );
}

// ---- Hero: the date, a one-line summary, and what is owed both ways ----

function Hero({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard");
  const tp = useTranslations("dummy.po");
  const f = useFormats();
  const urgent = data.tasks.filter((task) => task.urgent).length;
  return (
    <section className="relative overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-zinc-950/5 dark:bg-white/5 dark:ring-white/10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_20rem_at_0%_0%,var(--color-brand-50),transparent)] dark:bg-[radial-gradient(60rem_20rem_at_0%_0%,rgb(124_58_237/0.15),transparent)]"
      />
      <div className="relative grid gap-6 p-5 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] @4xl:p-6">
        <div className="min-w-0">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{f.day(data.today, "long")}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {t("title")}
            </h1>
            <Badge>{tp("sampleData")}</Badge>
          </div>
          <p className="mt-3 max-w-xl text-sm text-pretty text-zinc-600 dark:text-zinc-300">
            {t("summary", {
              owed: f.money(data.ar.total),
              owe: f.money(data.ap.total),
              tasks: data.tasks.length,
            })}
          </p>
          {urgent > 0 && (
            <p className="text-danger-700 dark:text-danger-400 mt-2 inline-flex items-center gap-1.5 text-sm font-medium">
              <span aria-hidden="true" className="bg-danger-600 size-1.5 rounded-full" />
              {t("urgent", { count: urgent })}
            </p>
          )}
        </div>
        <div className="min-w-0">
          <DocFigure
            label={t("net.label")}
            value={f.money(data.net)}
            tone={data.net.isNegative() ? "danger" : undefined}
            note={t(data.net.isNegative() ? "net.negative" : "net.positive")}
          />
          <div className="mt-3">
            <StackedBar
              ariaLabel={t("net.label")}
              formatValue={(value) => f.money(value)}
              formatPercent={f.percent}
              segments={[
                {
                  key: "ar",
                  label: t("net.owedToYou"),
                  value: data.ar.total.toNumber(),
                  color: "var(--viz-billed)",
                },
                {
                  key: "ap",
                  label: t("net.youOwe"),
                  value: data.ap.total.toNumber(),
                  color: "var(--viz-age-2)",
                },
              ]}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- Headline figures ----

function Figures({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard.figures");
  const f = useFormats();
  const change = data.booked.lastValue.isZero()
    ? undefined
    : data.booked.value.minus(data.booked.lastValue).dividedBy(data.booked.lastValue).toNumber();
  return (
    <DocCard bodyClassName="grid gap-x-6 gap-y-5 p-5 @2xl:grid-cols-2 @5xl:grid-cols-4">
      <DocFigure
        label={t("receivables")}
        value={f.money(data.ar.total)}
        note={t("overdueNote", { amount: f.money(data.ar.overdue), count: data.ar.overdueCount })}
        bars={[
          {
            label: t("onTime"),
            value: data.ar.total.isZero()
              ? 1
              : 1 - data.ar.overdue.dividedBy(data.ar.total).toNumber(),
          },
        ]}
      />
      <DocFigure
        label={t("payables")}
        value={f.money(data.ap.total)}
        note={t("overdueNote", { amount: f.money(data.ap.overdue), count: data.ap.overdueCount })}
        bars={[
          {
            label: t("onTime"),
            value: data.ap.total.isZero()
              ? 1
              : 1 - data.ap.overdue.dividedBy(data.ap.total).toNumber(),
          },
        ]}
      />
      <DocFigure
        label={t("booked")}
        value={f.money(data.booked.value)}
        note={
          change === undefined
            ? t("bookedCount", { count: data.booked.count })
            : t("bookedChange", {
                count: data.booked.count,
                change: f.percent(Math.abs(change)),
                direction: change >= 0 ? "up" : "down",
              })
        }
      />
      <DocFigure
        label={t("collected")}
        value={f.money(data.collected)}
        note={t("paidOut", { amount: f.money(data.paidOut) })}
      />
    </DocCard>
  );
}

// ---- Needs attention ----

function Tasks({ data, className }: { data: Dashboard; className?: string }) {
  const t = useTranslations("dummy.dashboard.tasks");
  const f = useFormats();
  return (
    <DocCard title={t("title")} subtitle={t("subtitle")} className={className} bodyClassName="pb-2">
      {data.tasks.length === 0 ? (
        <p className="flex items-center gap-2 px-5 pb-4 text-sm text-zinc-500 dark:text-zinc-400">
          <CheckCircleIcon className="text-accent-600 size-4" />
          {t("none")}
        </p>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-white/5">
          {data.tasks.map((task) => {
            const TaskIcon = TASK_ICON[task.key];
            return (
              <li key={task.key}>
                <Link
                  href={task.href}
                  className="group focus-visible:outline-brand-600 flex items-center gap-3 px-5 py-2.5 hover:bg-zinc-50 focus-visible:outline-2 dark:hover:bg-white/5"
                >
                  <span
                    className={clsx(
                      "grid size-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset",
                      task.urgent
                        ? "bg-danger-50 text-danger-700 ring-danger-200 dark:bg-danger-500/15 dark:text-danger-300 dark:ring-danger-500/30"
                        : "bg-zinc-50 text-zinc-600 ring-zinc-200 dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10",
                    )}
                  >
                    <TaskIcon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="group-hover:text-brand-700 dark:group-hover:text-brand-400 block truncate text-sm font-medium text-zinc-900 dark:text-white">
                      {t(`items.${task.key}`, { count: task.count })}
                    </span>
                    <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {t(`hints.${task.key}`)}
                    </span>
                  </span>
                  <Badge className="hidden @3xl:inline-flex">{t(`sides.${task.side}`)}</Badge>
                  <span
                    className={clsx(
                      "w-28 text-right text-sm font-semibold tabular-nums",
                      task.urgent
                        ? "text-danger-700 dark:text-danger-400"
                        : "text-zinc-900 dark:text-white",
                    )}
                  >
                    {f.short(task.amount)}
                  </span>
                  <ChevronRightIcon className="size-4 shrink-0 text-zinc-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </DocCard>
  );
}

// ---- The next two weeks ----

function Agenda({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard.agenda");
  const f = useFormats();
  const days = new Map<string, AgendaEvent[]>();
  for (const event of data.agenda.ahead)
    days.set(event.day, [...(days.get(event.day) ?? []), event]);
  return (
    <DocCard title={t("title", { days: data.aheadDays })} subtitle={t("subtitle")}>
      {data.agenda.late.length > 0 && (
        <div className="bg-danger-50 ring-danger-200 dark:bg-danger-500/10 dark:ring-danger-500/30 mb-4 rounded-lg p-3 ring-1 ring-inset">
          <p className={clsx(docLabel, "text-danger-700! dark:text-danger-300!")}>
            {t("late", { count: data.agenda.late.length })}
          </p>
          <ul className="mt-2 space-y-1.5">
            {data.agenda.late.map((event) => (
              <AgendaRow key={`${event.kind}-${event.id}`} event={event} showDay />
            ))}
          </ul>
        </div>
      )}
      {days.size === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("empty")}</p>
      ) : (
        <ol className="relative space-y-4">
          <span
            aria-hidden="true"
            className="absolute top-2 bottom-2 left-[1.375rem] w-px bg-zinc-200 dark:bg-white/10"
          />
          {[...days.entries()].map(([day, events]) => (
            <li key={day} className="relative flex gap-3">
              <span
                className={clsx(
                  "relative grid w-11 shrink-0 place-items-center rounded-lg py-1 text-center ring-1 ring-inset",
                  day === data.today
                    ? "bg-brand-600 ring-brand-600 text-white"
                    : "bg-white text-zinc-700 ring-zinc-200 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-white/10",
                )}
              >
                <span className="text-[10px] leading-none uppercase">{f.weekday(day)}</span>
                <span className="text-base leading-tight font-semibold tabular-nums">
                  {Number(day.slice(8))}
                </span>
              </span>
              <ul className="min-w-0 flex-1 space-y-1.5 pt-0.5">
                {events.map((event) => (
                  <AgendaRow key={`${event.kind}-${event.id}`} event={event} />
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </DocCard>
  );
}

function AgendaRow({ event, showDay = false }: { event: AgendaEvent; showDay?: boolean }) {
  const t = useTranslations("dummy.dashboard.agenda");
  const f = useFormats();
  const KindIcon = AGENDA_ICON[event.kind];
  return (
    <li className="flex items-start gap-2 text-[13px]">
      <KindIcon
        aria-hidden="true"
        className={clsx(
          "mt-0.5 size-3.5 shrink-0",
          event.flow === "in" && "text-accent-600 dark:text-accent-400",
          event.flow === "out" && "text-danger-600 dark:text-danger-400",
          event.flow === "goods" && "text-zinc-400",
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-zinc-900 dark:text-white">
          {t(`kinds.${event.kind}`)}{" "}
          {event.href ? <TextLink href={event.href}>{event.id}</TextLink> : event.id}
        </span>
        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
          {showDay
            ? t("dueOn", { day: f.day(event.day, "short"), party: event.party })
            : event.party}
        </span>
      </span>
      <span
        className={clsx(
          "shrink-0 font-medium tabular-nums",
          event.flow === "in" && "text-accent-700 dark:text-accent-400",
          event.flow === "out" && "text-zinc-900 dark:text-white",
          event.flow === "goods" && "text-zinc-500 dark:text-zinc-400",
        )}
      >
        {event.flow === "in" ? "+" : event.flow === "out" ? "−" : ""}
        {f.short(event.amount)}
      </span>
    </li>
  );
}

// ---- Cash in and out ----

function Cash({ data, className }: { data: Dashboard; className?: string }) {
  const t = useTranslations("dummy.dashboard.cash");
  const f = useFormats();
  const moneyIn = data.cash.reduce((total, month) => total + month.moneyIn, 0);
  const moneyOut = data.cash.reduce((total, month) => total + month.moneyOut, 0);
  return (
    <DocCard
      title={t("title", { year: data.today.slice(0, 4) })}
      subtitle={t("subtitle")}
      className={className}
    >
      <div className="mb-4 grid grid-cols-3 gap-4">
        <DocFigure size="md" label={t("in")} value={f.short(moneyIn)} />
        <DocFigure size="md" label={t("out")} value={f.short(moneyOut)} />
        <DocFigure
          size="md"
          label={t("net")}
          value={f.short(moneyIn - moneyOut)}
          tone={moneyIn < moneyOut ? "danger" : undefined}
        />
      </div>
      <MonthlyBars
        data={data.cash.map((month) => ({
          label: f.month(month.month),
          a: month.moneyIn,
          b: month.moneyOut,
        }))}
        seriesA={t("in")}
        seriesB={t("out")}
        formatValue={(value) => f.money(value)}
        formatAxis={(value) => f.short(value)}
        ariaLabel={t("title", { year: data.today.slice(0, 4) })}
        height={200}
      />
    </DocCard>
  );
}

// ---- Sales pipeline ----

function Pipeline({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard.pipeline");
  const f = useFormats();
  const steps = [
    { key: "ordered", value: data.pipeline.ordered, color: "var(--viz-step-4)" },
    { key: "delivered", value: data.pipeline.delivered, color: "var(--viz-step-3)" },
    { key: "invoiced", value: data.pipeline.invoiced, color: "var(--viz-step-2)" },
    { key: "paid", value: data.pipeline.paid, color: "var(--viz-step-1)" },
  ] as const;
  return (
    <DocCard title={t("title")} subtitle={t("subtitle")}>
      <FunnelChart
        steps={steps.map((step) => ({
          key: step.key,
          label: t(step.key),
          value: step.value.toNumber(),
          color: step.color,
        }))}
        formatValue={(value) => f.short(value)}
        formatPercent={f.percent}
        ariaLabel={t("title")}
      />
    </DocCard>
  );
}

// ---- Aging, both ways ----

function Aging({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard.aging");
  const f = useFormats();
  const sides = [
    { key: "receivables", rows: data.ar.aging },
    { key: "payables", rows: data.ap.aging },
  ] as const;
  return (
    <DocCard title={t("title")} subtitle={t("subtitle")}>
      <div className="space-y-5">
        {sides.map((side) => (
          <div key={side.key}>
            <p className={docLabel}>{t(side.key)}</p>
            <div className="mt-1">
              <StackedBar
                ariaLabel={`${t("title")}: ${t(side.key)}`}
                formatValue={(value) => f.short(value)}
                formatPercent={f.percent}
                segments={side.rows
                  .map((row, i) => ({
                    key: row.bucket,
                    label: t(`buckets.${row.bucket}`),
                    value: row.value.toNumber(),
                    color: AGE_COLOR[i],
                  }))
                  .filter((segment, i) => segment.value > 0 || i === 0)}
              />
            </div>
          </div>
        ))}
      </div>
    </DocCard>
  );
}

// ---- Best customers ----

function Customers({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard.customers");
  const f = useFormats();
  const top = data.customers[0]?.ordered;
  return (
    <DocCard title={t("title")} subtitle={t("subtitle")}>
      <ul className="space-y-3.5">
        {data.customers.slice(0, 5).map(({ customer, ordered, outstanding, overdue }) => (
          <li key={customer.code} className="flex items-center gap-3">
            <Initials name={customer.name} className="size-8 text-xs" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <TextLink
                  href={customerHref(customer.code)}
                  className="truncate font-medium text-zinc-900 dark:text-white"
                >
                  {customer.name}
                </TextLink>
                <span className="shrink-0 font-semibold tabular-nums">{f.short(ordered)}</span>
              </div>
              <ProgressBar
                className="mt-1.5"
                label={customer.name}
                value={top && !top.isZero() ? ordered.dividedBy(top).toNumber() : 0}
              />
              <p
                className={clsx(
                  "mt-1 truncate text-xs",
                  overdue.greaterThan(0)
                    ? "text-danger-700 dark:text-danger-400"
                    : "text-zinc-500 dark:text-zinc-400",
                )}
              >
                {overdue.greaterThan(0)
                  ? t("overdue", { amount: f.short(overdue) })
                  : outstanding.greaterThan(0)
                    ? t("owes", { amount: f.short(outstanding) })
                    : t("settled")}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </DocCard>
  );
}

// ---- What sells ----

function Items({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard.items");
  const f = useFormats();
  const total = data.items.reduce((sum, item) => sum + item.value.toNumber(), 0);
  return (
    <DocCard title={t("title")} subtitle={t("subtitle")}>
      <ol className="space-y-3">
        {data.items.map((item, i) => {
          const share = total > 0 ? item.value.toNumber() / total : 0;
          return (
            <li key={item.sku} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-x-2">
              <span className="text-xs font-semibold text-zinc-400 tabular-nums">{i + 1}</span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] text-zinc-900 dark:text-white">
                  {item.name}
                </span>
                <span className="block truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {item.sku}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-[13px] font-semibold tabular-nums">
                  {f.short(item.value)}
                </span>
                <span className="block text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                  {f.percent(share)}
                </span>
              </span>
              <ProgressBar
                className="col-start-2 col-end-4 mt-1.5"
                label={item.name}
                value={share}
              />
            </li>
          );
        })}
      </ol>
    </DocCard>
  );
}

// ---- Stock against open orders ----

function Stock({ data, className }: { data: Dashboard; className?: string }) {
  const t = useTranslations("dummy.dashboard.stock");
  const format = useFormatter();
  const qty = (value: Decimal) => format.number(value.toNumber());
  return (
    <DocCard title={t("title")} subtitle={t("subtitle")} className={className} bodyClassName="pb-2">
      <div className="overflow-x-auto">
        <table className="min-w-full text-[13px]">
          <thead className="text-left text-xs text-zinc-500 dark:text-zinc-400">
            <tr>
              <th className="py-2 pr-3 pl-5 font-medium">{t("item")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("inStock")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("reserved")}</th>
              <th className="px-3 py-2 text-right font-medium">{t("available")}</th>
              <th className="py-2 pr-5 pl-3 font-medium">{t("state")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
            {data.stock.map((row) => (
              <tr key={row.sku}>
                <td className="max-w-64 py-2 pr-3 pl-5">
                  <span className="block truncate text-zinc-900 dark:text-white">{row.name}</span>
                  <span className="block truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {row.sku}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{qty(row.inStock)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{qty(row.reserved)}</td>
                <td
                  className={clsx(
                    "px-3 py-2 text-right font-semibold tabular-nums",
                    row.state === "short" && "text-danger-700 dark:text-danger-400",
                  )}
                >
                  {qty(row.available)} <span className="font-normal text-zinc-500">{row.unit}</span>
                </td>
                <td className="py-2 pr-5 pl-3 whitespace-nowrap">
                  <Badge dot tone={STOCK_TONE[row.state]}>
                    {t(`states.${row.state}`, { point: qty(row.reorderPoint) })}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DocCard>
  );
}

// ---- Latest documents ----

function Recent({ data }: { data: Dashboard }) {
  const t = useTranslations("dummy.dashboard.recent");
  const f = useFormats();
  return (
    <DocCard title={t("title")} subtitle={t("subtitle")}>
      <ol className="space-y-3">
        {data.recent.map((row) => {
          const KindIcon = RECENT_ICON[row.kind];
          return (
            <li key={row.id} className="flex items-start gap-3 text-[13px]">
              <span
                className={clsx(
                  "grid size-7 shrink-0 place-items-center rounded-full ring-1 ring-inset",
                  row.side === "sales"
                    ? "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30"
                    : "bg-zinc-50 text-zinc-600 ring-zinc-200 dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10",
                )}
              >
                <KindIcon aria-hidden="true" className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-zinc-900 dark:text-white">
                  {t(`kinds.${row.kind}`)}{" "}
                  {row.href ? <TextLink href={row.href}>{row.id}</TextLink> : row.id}
                </span>
                <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {row.party} · {f.day(row.date, "short")}
                </span>
              </span>
              <span className="shrink-0 font-medium tabular-nums">{f.short(row.amount)}</span>
            </li>
          );
        })}
      </ol>
    </DocCard>
  );
}
