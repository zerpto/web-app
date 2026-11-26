"use client";

import {
  ArrowRightIcon,
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
  BanknotesIcon,
  CheckBadgeIcon,
  ClipboardDocumentCheckIcon,
  DocumentPlusIcon,
  QueueListIcon,
  ReceiptRefundIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useServerMenu } from "@/components/app/menu-context";
import { PartyName } from "@/components/finance/lookups";
import { CanView } from "@/components/ui/can";
import { isPageEnabled } from "@/lib/enabled-pages";
import { TextLink } from "@/components/ui/text-link";
import { Badge } from "@/components/ui/badge";
import { Card, QueryError } from "@/components/ui/page";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useMyPendingApprovals } from "@/lib/approvals";
import { type AnyInvoice, DOCS, type DocKind, dec, isOverdue, partyIdOf } from "@/lib/finance";
import { addDays, rangePreset, today, useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { FeatureMap } from "./feature-map";

/** Finance overview: receivables, payables, this month's result and what's due soon. */
export function DashboardView() {
  const t = useTranslations("dashboard");
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());

  if (me.isError) {
    return (
      <Card>
        <QueryError error={me.error} onRetry={() => me.refetch()} />
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <div className="motion-safe:animate-fade-up">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {me.data ? (
            t("welcome", { name: me.data.user.name.split(" ")[0] })
          ) : (
            <span className="inline-block h-8 w-56 animate-pulse rounded-lg bg-zinc-200 align-middle dark:bg-white/10" />
          )}
        </h1>
        {me.data?.tenant && (
          <p className="mt-1 text-sm text-zinc-600 capitalize dark:text-zinc-400">
            {t("subtitle", {
              workspace: me.data.tenant.name,
              role: me.data.tenant.roles.join(", "),
            })}
          </p>
        )}
      </div>

      <QuickActions />

      <CanView href="/approvals">
        <ApprovalsNotice />
      </CanView>

      <div className="grid gap-4 md:grid-cols-3">
        <CanView href={DOCS.ar.invoicesHref}>
          <AgingTile kind="ar" />
        </CanView>
        <CanView href={DOCS.ap.invoicesHref}>
          <AgingTile kind="ap" />
        </CanView>
        <CanView href="/reports/profit-and-loss">
          <NetIncomeTile />
        </CanView>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <CanView href={DOCS.ar.invoicesHref}>
          <DueSoon kind="ar" />
        </CanView>
        <CanView href={DOCS.ap.invoicesHref}>
          <DueSoon kind="ap" />
        </CanView>
      </div>

      {/* <FeatureMap /> */}
    </div>
  );
}

const QUICK_ACTIONS = [
  { href: "/sales/invoices/new", label: "newInvoice", icon: DocumentPlusIcon },
  { href: "/sales/orders/new", label: "newOrder", icon: ClipboardDocumentCheckIcon },
  { href: "/sales/payments/new", label: "recordPayment", icon: BanknotesIcon },
  { href: "/purchases/bills/new", label: "newBill", icon: ReceiptRefundIcon },
  { href: "/accounting/journal/new", label: "newEntry", icon: QueueListIcon },
] as const;

/** Shortcuts to create a record, only those the main menu offers (its entries' create routes). */
function QuickActions() {
  const t = useTranslations("dashboard");
  const { createRoutes } = useServerMenu();
  const actions = QUICK_ACTIONS.filter((action) => createRoutes.has(action.href));
  if (actions.length === 0) return null;
  return (
    <section aria-label={t("quickActions")} className="flex flex-wrap gap-3">
      {actions.map(({ href, label, icon: Icon }, index) => (
        <TextLink key={href} href={href} variant={index === 0 ? "primary" : "secondary"}>
          <Icon aria-hidden="true" className="size-5" />
          {t(label)}
        </TextLink>
      ))}
    </section>
  );
}

/** Shown only when requests wait for the signed-in user's decision. */
function ApprovalsNotice() {
  const t = useTranslations("dashboard");
  const { count, more } = useMyPendingApprovals();
  if (count === 0) return null;
  return (
    <Link
      href="/approvals"
      className="group bg-danger-50/60 ring-danger-200 hover:bg-danger-50 focus-visible:outline-brand-600 dark:bg-danger-500/10 dark:ring-danger-500/20 flex items-center gap-4 rounded-2xl p-5 ring-1 transition ring-inset focus-visible:outline-2"
    >
      <span className="text-danger-600 ring-danger-200 dark:text-danger-400 dark:ring-danger-500/20 grid size-10 shrink-0 place-items-center rounded-xl bg-white ring-1 dark:bg-white/5">
        <CheckBadgeIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex-1 text-sm">
        <p className="font-semibold text-zinc-900 dark:text-white">
          {t("approvalsTitle", { count: more ? `${count}+` : count })}
        </p>
        <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">{t("approvalsBody")}</p>
      </div>
      <ArrowRightIcon
        aria-hidden="true"
        className="size-5 text-zinc-400 transition group-hover:translate-x-0.5"
      />
    </Link>
  );
}

function Tile({
  label,
  loading,
  failed,
  value,
  sub,
  tone,
  href,
  icon: Icon,
}: {
  label: string;
  loading: boolean;
  failed: boolean;
  value: string;
  sub?: string;
  tone?: "good" | "bad" | "warn";
  href?: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}) {
  const t = useTranslations("dashboard");
  const body = (
    <Card className="motion-safe:animate-fade-up h-full p-5 transition hover:shadow-lg hover:shadow-zinc-900/5">
      <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
        <Icon aria-hidden="true" className="size-5" />
        {label}
      </div>
      {loading ? (
        <div
          className="mt-3 h-8 w-40 animate-pulse rounded bg-zinc-200 dark:bg-white/10"
          aria-busy="true"
        />
      ) : failed ? (
        <p className="mt-3 text-sm text-zinc-500">{t("unavailable")}</p>
      ) : (
        <>
          <p
            className={clsx(
              "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
              tone === "bad"
                ? "text-danger-700 dark:text-danger-400"
                : "text-zinc-900 dark:text-white",
            )}
          >
            {value}
          </p>
          {sub && (
            <p
              className={clsx(
                "mt-1 text-sm",
                tone === "warn"
                  ? "text-danger-700 dark:text-danger-400 font-medium"
                  : "text-zinc-500 dark:text-zinc-400",
              )}
            >
              {sub}
            </p>
          )}
        </>
      )}
    </Card>
  );
  // A tile links to its report only while that page is switched on.
  return href && isPageEnabled(href) ? (
    <Link
      href={href}
      className="focus-visible:outline-brand-600 block rounded-2xl focus-visible:outline-2"
    >
      {body}
    </Link>
  ) : (
    body
  );
}

/** Total outstanding from the aging report, with how much of it is overdue. */
function AgingTile({ kind }: { kind: DocKind }) {
  const t = useTranslations("dashboard");
  const formatMoney = useFormatMoney();
  const request = { asOf: toDate(today()) };
  const ar = useApiQuery("/v1/reports/ar-aging", request, (r) => sdk.reports.getArAging(r), {
    enabled: kind === "ar",
    staleTime: 60_000,
  });
  const ap = useApiQuery("/v1/reports/ap-aging", request, (r) => sdk.reports.getApAging(r), {
    enabled: kind === "ap",
    staleTime: 60_000,
  });
  const query = kind === "ar" ? ar : ap;
  const totals = query.data?.totals;
  const overdue = totals
    ? [totals.days130, totals.days3160, totals.days6190, totals.daysOver90].reduce(
        (sum, v) => sum.plus(dec(v ?? "0")),
        dec(0),
      )
    : dec(0);
  const currency = query.data?.currency ?? "IDR";

  return (
    <Tile
      icon={kind === "ar" ? ArrowTrendingUpIcon : ArrowTrendingDownIcon}
      label={t(kind === "ar" ? "receivable" : "payable")}
      loading={query.isPending}
      failed={query.isError}
      value={formatMoney(totals?.total ?? "0", currency)}
      sub={
        overdue.gt(0)
          ? t("overdueAmount", { amount: formatMoney(overdue, currency) })
          : t("nothingOverdue")
      }
      tone={overdue.gt(0) ? "warn" : undefined}
      href={kind === "ar" ? "/reports/ar-aging" : "/reports/ap-aging"}
    />
  );
}

function NetIncomeTile() {
  const t = useTranslations("dashboard");
  const formatMoney = useFormatMoney();
  const { start } = rangePreset("thisMonth");
  const query = useApiQuery(
    "/v1/reports/profit-and-loss",
    { startDate: toDate(start), endDate: toDate(today()) },
    (request) => sdk.reports.getProfitAndLoss(request),
    { staleTime: 60_000 },
  );
  const net = dec(query.data?.netIncome ?? "0");

  return (
    <Tile
      icon={ArrowTrendingUpIcon}
      label={t("netIncome")}
      loading={query.isPending}
      failed={query.isError}
      value={formatMoney(net, query.data?.currency ?? "IDR")}
      sub={net.isZero() ? undefined : net.isNegative() ? t("loss") : t("profit")}
      tone={net.isNegative() ? "bad" : undefined}
      href="/reports/profit-and-loss"
    />
  );
}

/** Open documents due within two weeks (or already overdue), nearest first. */
function DueSoon({ kind }: { kind: DocKind }) {
  const t = useTranslations("dashboard");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const doc = DOCS[kind];
  const now = today();
  const list = useCursorList(doc.invoicesPath, {
    limit: 50,
    filters: { dueBefore: toDate(addDays(now, 14)) },
  });
  const rows = (list.rows as AnyInvoice[])
    .filter(
      (invoice) =>
        (invoice.status === "posted" || invoice.status === "partially_paid") &&
        dec(invoice.amountDue).gt(0),
    )
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .slice(0, 5);

  return (
    <section>
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
          {t(`dueSoon.${kind}`)}
        </h2>
        <TextLink href={doc.invoicesHref} className="text-sm font-medium">
          {t("viewAll")}
        </TextLink>
      </div>
      <Card className="mt-3 divide-y divide-zinc-200 dark:divide-white/10">
        {list.isPending ? (
          <div className="h-32 animate-pulse" aria-busy="true" />
        ) : list.isError ? (
          <p className="px-5 py-6 text-sm text-zinc-500">{t("unavailable")}</p>
        ) : rows.length === 0 ? (
          <p className="px-5 py-6 text-sm text-zinc-500 dark:text-zinc-400">
            {t(`dueSoonEmpty.${kind}`)}
          </p>
        ) : (
          rows.map((invoice) => (
            <Link
              key={invoice.id}
              href={`${doc.invoicesHref}/${encodeURIComponent(invoice.id)}`}
              className="focus-visible:outline-brand-600 flex items-center gap-4 px-5 py-3.5 text-sm hover:bg-zinc-50/70 focus-visible:outline-2 focus-visible:-outline-offset-2 dark:hover:bg-white/[0.03]"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-zinc-900 dark:text-white">
                  <PartyName kind={kind} id={partyIdOf(invoice)} />
                </p>
                <p className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  {invoice.number} · {t("dueIn", { date: formatDay(invoice.dueDate) })}
                  {isOverdue(invoice, now) && <Badge tone="warning">{t("overdueBadge")}</Badge>}
                </p>
              </div>
              <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(invoice.amountDue, invoice.currency)}
              </span>
            </Link>
          ))
        )}
      </Card>
    </section>
  );
}
