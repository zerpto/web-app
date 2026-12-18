"use client";

import {
  CheckBadgeIcon,
  EnvelopeIcon,
  ListBulletIcon,
  PencilSquareIcon,
} from "@heroicons/react/20/solid";
import Decimal from "decimal.js";
import {
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  DocFooter,
  DocumentPage,
  FactRows,
  Initials,
  lineTable,
} from "@zerpto/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/page";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { useDocAttachments } from "./attachments";
import { RecentActivityCard } from "./audit-log";
import { DocLink, PrimaryAction, byStageOf, money0, useDocMenu } from "./doc-page";
import {
  AUDIT_LOG,
  BILL_DETAILS,
  BY_ID,
  type Doc,
  PAYMENT_DETAILS,
  type PaymentDetails,
  VENDOR,
  isUnposted,
  paymentsOf,
  PAYMENT_PATH,
} from "./dummy-data";
import { FlowNav, STAGE_ICON } from "./flow-parts";
import { matchesQuery, staticList, tableCardBody } from "./line-table";
import { APPROVALS, APPROVALS_PATH } from "./approvals-data";
import { VendorPartyLine } from "./vendor-line";

type Allocation = {
  bill: Doc;
  orders: Doc[];
  total: Decimal;
  /** Paid on the bill by earlier payments. */
  before: Decimal;
  /** Allocated to the bill by this payment. */
  now: Decimal;
  /** Still due on the bill after this payment. */
  after: Decimal;
};

/** True when `other` was made before `doc` (by date, then number). */
const earlier = (other: Doc, doc: Doc) =>
  other.date < doc.date || (other.date === doc.date && other.id < doc.id);

/**
 * How this payment settles its bills: for each, its total, what earlier payments covered, what
 * this one allocates and what is still due after it. A payment settles bills, not items; the
 * orders come from each bill's lines.
 */
function allocationsOf(payment: Doc): Allocation[] {
  return payment.lines.flatMap((line) => {
    const bill = BY_ID.get(line.item);
    if (!bill || bill.stage !== "bill") return [];
    const total = money0(bill, "total");
    const before = paymentsOf(bill)
      .filter((p) => p.payment.id !== payment.id && earlier(p.payment, payment))
      .reduce((sum, p) => sum.plus(p.amount), new Decimal(0));
    const now = new Decimal(line.amount);
    const orders = [...new Set(bill.lines.map((l) => l.po))]
      .map((id) => (id ? BY_ID.get(id) : undefined))
      .filter((d): d is Doc => !!d);
    return [{ bill, orders, total, before, now, after: total.minus(before).minus(now) }];
  });
}

// ---------------------------------------------------------------------------------------------
// `/dummy/payment/ap/[id]`: one payment.
// ---------------------------------------------------------------------------------------------

export function PaymentPage({ id }: { id: string }) {
  const t = useTranslations("dummy.payment");
  const doc = BY_ID.get(id);
  const details = PAYMENT_DETAILS[id];
  const valid = !!doc && doc.stage === "payment" && !!details;

  useBreadcrumbTrail(valid ? [{ label: t("crumb"), href: "/dummy" }, { label: id }] : null);
  if (!valid) return <NotFoundView />;
  return <PaymentView doc={doc} details={details} />;
}

/** The same three tiers as the other documents: header, bills paid and activity, side panel. */
function PaymentView({ doc, details }: { doc: Doc; details: PaymentDetails }) {
  const t = useTranslations("dummy");
  const tp = useTranslations("dummy.payment");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const attachments = useDocAttachments(doc);
  const menu = useDocMenu(tp("void"));
  const byStage = byStageOf(doc);
  const allocations = allocationsOf(doc);
  const settled = allocations.filter((a) => a.after.lessThanOrEqualTo(0)).length;
  const events = AUDIT_LOG[doc.id] ?? [];
  const remitted = events.some((event) => event.kind === "remittanceSent");
  const method = doc.facts.find((fact) => fact.key === "method")?.text;
  const posted = !isUnposted(doc);
  const approval = APPROVALS.find((request) => request.number === doc.id);
  const executedAt = new Date(details.executedAt);

  const icon = STAGE_ICON.payment;
  const pills = (
    <>
      <Badge tone={doc.tone} dot>
        {t(`statuses.${doc.status}` as Parameters<typeof t>[0])}
      </Badge>
      {posted && (
        <Badge tone={remitted ? "success" : "neutral"} dot>
          {remitted ? tp("remitted") : tp("notRemitted")}
        </Badge>
      )}
    </>
  );
  // Inert in the dummy: tell the vendor which bills the money is for.
  const action =
    doc.status === "draft" ? (
      <PrimaryAction
        icon={PencilSquareIcon}
        label={t("po.actions.edit")}
        href={`${PAYMENT_PATH}/${encodeURIComponent(doc.id)}/edit`}
      />
    ) : doc.status === "pendingApproval" ? (
      <PrimaryAction
        icon={CheckBadgeIcon}
        label={t("purchaseForm.reviewApproval")}
        href={`${APPROVALS_PATH}?review=${approval?.id ?? ""}`}
      />
    ) : (
      !remitted && <PrimaryAction icon={EnvelopeIcon} label={tp("sendRemittance")} />
    );

  return (
    <DocumentPage
      icon={icon}
      kind={t("stages.payment")}
      title={doc.id}
      pills={pills}
      tag={<Badge>{t("po.sampleData")}</Badge>}
      action={action}
      onPrint={() => {}}
      menu={menu}
      party={<VendorPartyLine code={doc.vendor} />}
      figures={
        <>
          <DocFigure
            label={tp("amountPaid")}
            value={formatMoney(doc.amount, VENDOR.currency)}
            note={method}
          />
          <DocFigure
            label={tp("billsPaid")}
            value={tp("billCount", { count: allocations.length })}
            note={
              settled === allocations.length
                ? tp("allSettled", { count: settled })
                : tp("someSettled", { settled, part: allocations.length - settled })
            }
          />
          <DocFigure
            label={tp("paidFrom")}
            value={`${details.fromAccount.bank} ${details.fromAccount.number}`}
            note={details.fromAccount.name}
          />
          <DocFigure
            label={posted ? tp("paidOn") : tp("paymentDate")}
            value={formatDay(doc.date)}
            note={
              posted
                ? tp("atTime", {
                    time: format.dateTime(executedAt, {
                      timeStyle: "short",
                      timeZone: DEFAULT_TIMEZONE,
                    }),
                    reference: details.reference,
                  })
                : t(`statuses.${doc.status}` as Parameters<typeof t>[0])
            }
          />
        </>
      }
      flow={<FlowNav anchor={doc} byStage={byStage} current="payment" compact />}
      main={
        <>
          <AllocationsCard doc={doc} allocations={allocations} notes={details.notes} />
          {attachments.card}
        </>
      }
      aside={<AboutPayment doc={doc} details={details} method={method} />}
      after={<RecentActivityCard events={events} />}
      // While a file is open, the preview sits beside the menu; the shell moves the page right
      // of it.
      overlay={attachments.preview}
    />
  );
}

type AllocationRow = Allocation & { no: number; vendorInvoice?: string };

/**
 * One row per bill this payment settles, in the shared list table: the orders behind it (several
 * when the bill covers several), its total, what was paid before, this payment (the figure to
 * read) and what is left. The search finds bills, the vendor's invoice numbers and orders.
 */
function AllocationsCard({
  doc,
  allocations,
  notes,
}: {
  doc: Doc;
  allocations: Allocation[];
  notes: string[];
}) {
  const t = useTranslations("dummy.payment");
  const tl = useTranslations("dummy.lines");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const [query, setQuery] = useState("");
  const number = (value: Decimal) => format.number(value.toNumber());
  const allocated = allocations.reduce((sum, a) => sum.plus(a.now), new Decimal(0));
  const unapplied = new Decimal(doc.amount).minus(allocated);
  const orders = new Set(allocations.flatMap((a) => a.orders.map((o) => o.id))).size;

  const rows: AllocationRow[] = allocations.map((a, i) => ({
    ...a,
    no: i + 1,
    vendorInvoice: BILL_DETAILS[a.bill.id]?.vendorInvoice,
  }));
  const shown = rows.filter((a) =>
    matchesQuery(query, a.bill.id, a.vendorInvoice, ...a.orders.map((po) => po.id)),
  );
  const muted = "text-zinc-600 dark:text-zinc-300";

  const columns: Column<AllocationRow>[] = [
    {
      id: "no",
      header: "#",
      narrow: true,
      cell: (a) => <span className="text-zinc-400 tabular-nums">{a.no}</span>,
    },
    {
      id: "bill",
      header: t("bill"),
      cell: (a) => (
        <span title={a.vendorInvoice}>
          <DocLink doc={a.bill} className="font-mono font-semibold text-zinc-900 dark:text-white" />
        </span>
      ),
    },
    {
      // The vendor's own invoice number: its own column on wide screens.
      id: "vendorInvoice",
      header: t("vendorInvoice"),
      hideBelow: "xl",
      cell: (a) => (
        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
          {a.vendorInvoice ?? "—"}
        </span>
      ),
    },
    {
      // A bill covering several orders lists them on one line.
      id: "orders",
      header: t("orders"),
      hideBelow: "sm",
      cell: (a) =>
        a.orders.map((po, j) => (
          <span key={po.id}>
            {j > 0 && <span className="text-zinc-400">, </span>}
            <DocLink doc={po} className="font-mono" />
          </span>
        )),
    },
    {
      id: "due",
      header: t("dueDate"),
      hideBelow: "lg",
      cell: (a) => (a.bill.second ? formatDay(a.bill.second) : "—"),
    },
    {
      id: "total",
      header: t("billTotal", { currency: VENDOR.currency }),
      align: "right",
      hideBelow: "md",
      cell: (a) => <span className={muted}>{number(a.total)}</span>,
    },
    {
      id: "before",
      header: t("paidBefore"),
      align: "right",
      hideBelow: "md",
      cell: (a) => <span className={muted}>{a.before.isZero() ? "—" : number(a.before)}</span>,
    },
    {
      id: "now",
      header: t("thisPayment"),
      align: "right",
      cell: (a) => <span className={lineTable.chip}>{number(a.now)}</span>,
    },
    {
      id: "after",
      header: t("stillDue"),
      align: "right",
      cell: (a) =>
        a.after.lessThanOrEqualTo(0) ? (
          <span className="text-accent-700 dark:text-accent-400">{t("settled")}</span>
        ) : (
          <span className="font-medium text-zinc-900 dark:text-white">{number(a.after)}</span>
        ),
    },
  ];

  return (
    <DocCard
      title={t("allocations")}
      subtitle={t("allocationsSubtitle", { count: allocations.length, orders })}
      bodyClassName={tableCardBody}
    >
      <DataTable
        list={staticList(shown)}
        columns={columns}
        rowKey={(a) => a.bill.id}
        empty={<EmptyState icon={ListBulletIcon} title={tl("none")} />}
        filtered={query.trim() !== ""}
        isSearchable
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder={tl("searchBills")}
      />

      <DocFooter
        notesTitle={t("notes")}
        notes={notes}
        totals={[
          { label: t("allocated"), value: formatMoney(allocated.toString(), VENDOR.currency) },
          ...(unapplied.isZero()
            ? []
            : [
                {
                  label: t("unapplied"),
                  value: formatMoney(unapplied.toString(), VENDOR.currency),
                },
              ]),
          {
            label: t("amountPaid"),
            value: formatMoney(doc.amount, VENDOR.currency),
            emphasis: "grand" as const,
          },
        ]}
      />
    </DocCard>
  );
}

/** Reference facts: how and when the money moved, between which accounts, and who approved. */
function AboutPayment({
  doc,
  details,
  method,
}: {
  doc: Doc;
  details: PaymentDetails;
  method?: string;
}) {
  const t = useTranslations("dummy.payment");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const people = [
    [t("enteredBy"), details.enteredBy],
    [t("approvedBy"), details.approvedBy],
  ] as const;

  return (
    <DocAside title={t("about")}>
      <DocAsideSection title={t("payment")}>
        <FactRows
          rows={[
            [t("paymentDate"), formatDay(doc.date)],
            [t("method"), method ?? "—"],
            [
              t("reference"),
              <span key="ref" className="font-mono">
                {details.reference || "—"}
              </span>,
            ],
            ...(isUnposted(doc)
              ? []
              : [
                  [
                    t("executedAt"),
                    format.dateTime(new Date(details.executedAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: DEFAULT_TIMEZONE,
                    }),
                  ] as [string, string],
                ]),
          ]}
        />
      </DocAsideSection>
      <DocAsideSection title={t("from")}>
        <p className="text-sm font-medium text-zinc-900 dark:text-white">
          {details.fromAccount.bank} · {details.fromAccount.name}
        </p>
        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
          {details.fromAccount.number}
        </p>
      </DocAsideSection>
      <DocAsideSection title={t("to")}>
        <p className="text-sm font-medium text-zinc-900 dark:text-white">
          {details.toAccount.holder}
        </p>
        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
          {details.toAccount.bank} {details.toAccount.number}
        </p>
      </DocAsideSection>
      <DocAsideSection title={t("approval")}>
        <ul className="space-y-3">
          {people.map(([label, person]) =>
            !person ? null : (
              <li key={label} className="flex items-center gap-3">
                <Initials name={person.name} className="size-8 text-[11px]" />
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
                  <p className="text-sm font-medium text-zinc-900 dark:text-white">{person.name}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{person.title}</p>
                </div>
              </li>
            ),
          )}
        </ul>
      </DocAsideSection>
    </DocAside>
  );
}
