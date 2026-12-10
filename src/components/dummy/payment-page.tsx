"use client";

import { EnvelopeIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { PageContainer } from "@/components/ui/page";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { useDocAttachments } from "./attachments";
import { RecentActivityCard } from "./audit-log";
import {
  BandHeading,
  DocLink,
  DocBody,
  DocHeaderCard,
  FactRows,
  PanelSection,
  PrimaryAction,
  SidePanel,
  StickyDocBar,
  byStageOf,
  lineTable,
  money0,
  useScrolledPast,
} from "./doc-page";
import {
  AUDIT_LOG,
  BILL_DETAILS,
  BY_ID,
  type Doc,
  PAYMENT_DETAILS,
  type PaymentDetails,
  VENDOR,
  paymentsOf,
} from "./dummy-data";
import { FlowNav, STAGE_ICON } from "./flow-parts";
import { Card, Figure, Initials, VendorLine } from "./po-parts";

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
// `/dummy/payment/[payment]`: one payment.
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
  const [headerRef, headerGone] = useScrolledPast<HTMLDivElement>();
  const attachments = useDocAttachments(doc);
  const byStage = byStageOf(doc);
  const allocations = allocationsOf(doc);
  const settled = allocations.filter((a) => a.after.lessThanOrEqualTo(0)).length;
  const events = AUDIT_LOG[doc.id] ?? [];
  const remitted = events.some((event) => event.kind === "remittanceSent");
  const method = doc.facts.find((fact) => fact.key === "method")?.text;
  const executedAt = new Date(details.executedAt);

  const icon = STAGE_ICON.payment;
  const pills = (
    <>
      <Badge tone={doc.tone} dot>
        {t(`statuses.${doc.status}` as Parameters<typeof t>[0])}
      </Badge>
      <Badge tone={remitted ? "success" : "neutral"} dot>
        {remitted ? tp("remitted") : tp("notRemitted")}
      </Badge>
    </>
  );
  // Inert in the dummy: tell the vendor which bills the money is for.
  const action = !remitted && <PrimaryAction icon={EnvelopeIcon} label={tp("sendRemittance")} />;

  return (
    // While a file is open, the preview sits beside the menu; the shell moves the page right of it.
    <>
      <PageContainer className="mx-auto max-w-[90rem] pt-6 pb-10">
        <StickyDocBar
          visible={headerGone}
          icon={icon}
          title={doc.id}
          pills={pills}
          action={action}
        />

        <div ref={headerRef}>
          <DocHeaderCard
            icon={icon}
            kind={t("stages.payment")}
            title={doc.id}
            pills={pills}
            action={action}
            cancelLabel={tp("void")}
            vendor={<VendorLine />}
            figures={
              <>
                <Figure
                  size="lg"
                  label={tp("amountPaid")}
                  value={formatMoney(doc.amount, VENDOR.currency)}
                  note={method}
                />
                <Figure
                  size="lg"
                  label={tp("billsPaid")}
                  value={tp("billCount", { count: allocations.length })}
                  note={
                    settled === allocations.length
                      ? tp("allSettled", { count: settled })
                      : tp("someSettled", { settled, part: allocations.length - settled })
                  }
                />
                <Figure
                  size="lg"
                  label={tp("paidFrom")}
                  value={`${details.fromAccount.bank} ${details.fromAccount.number}`}
                  note={details.fromAccount.name}
                />
                <Figure
                  size="lg"
                  label={tp("paidOn")}
                  value={formatDay(doc.date)}
                  note={tp("atTime", {
                    time: format.dateTime(executedAt, {
                      timeStyle: "short",
                      timeZone: DEFAULT_TIMEZONE,
                    }),
                    reference: details.reference,
                  })}
                />
              </>
            }
            flow={<FlowNav anchor={doc} byStage={byStage} current="payment" compact />}
          />
        </div>

        <DocBody
          main={
            <>
              <AllocationsCard doc={doc} allocations={allocations} notes={details.notes} />
              {attachments.card}
            </>
          }
          aside={<AboutPayment doc={doc} details={details} method={method} />}
          after={<RecentActivityCard events={events} />}
        />
      </PageContainer>
      {attachments.preview}
    </>
  );
}

/**
 * One row per bill this payment settles: the orders behind it (several when the bill covers
 * several), its total, what was paid before, this payment (the figure to read) and what is left.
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
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const number = (value: Decimal) => format.number(value.toNumber());
  const allocated = allocations.reduce((sum, a) => sum.plus(a.now), new Decimal(0));
  const unapplied = new Decimal(doc.amount).minus(allocated);
  const orders = new Set(allocations.flatMap((a) => a.orders.map((o) => o.id))).size;
  const { th, td } = lineTable;
  const left = (a: Allocation) =>
    a.after.lessThanOrEqualTo(0) ? (
      <span className="text-accent-700 dark:text-accent-400">{t("settled")}</span>
    ) : (
      <span className="font-medium text-zinc-900 dark:text-white">{number(a.after)}</span>
    );

  return (
    <Card
      title={t("allocations")}
      subtitle={t("allocationsSubtitle", { count: allocations.length, orders })}
      bodyClassName={lineTable.body}
    >
      <div className={lineTable.wrap["4xl"]}>
        <table className={lineTable.table}>
          <thead>
            <tr>
              <th scope="col" className={clsx(th, lineTable.first)}>
                #
              </th>
              <th scope="col" className={clsx(th, "w-32")}>
                {t("bill")}
              </th>
              {/* The vendor's own invoice number: its own column when the card is wide. */}
              <th scope="col" className={clsx(th, "hidden w-36 @5xl/lines:table-cell")}>
                {t("vendorInvoice")}
              </th>
              <th scope="col" className={th}>
                {t("orders")}
              </th>
              <th scope="col" className={clsx(th, "w-24")}>
                {t("dueDate")}
              </th>
              <th scope="col" className={clsx(th, "w-28 text-right")}>
                {t("billTotal", { currency: VENDOR.currency })}
              </th>
              <th scope="col" className={clsx(th, "w-28 text-right")}>
                {t("paidBefore")}
              </th>
              <th scope="col" className={clsx(th, "w-28 text-right")}>
                {t("thisPayment")}
              </th>
              <th scope="col" className={clsx(th, lineTable.last, "w-28 text-right")}>
                {t("stillDue")}
              </th>
            </tr>
          </thead>
          <tbody>
            {allocations.map((a, i) => {
              const vendorInvoice = BILL_DETAILS[a.bill.id]?.vendorInvoice;
              return (
                <tr key={a.bill.id} className={lineTable.row}>
                  <td className={clsx(td, lineTable.first, "text-zinc-400 tabular-nums")}>
                    {i + 1}
                  </td>
                  <td className={clsx(td, "truncate")} title={vendorInvoice}>
                    <DocLink
                      doc={a.bill}
                      className="font-mono font-semibold text-zinc-900 dark:text-white"
                    />
                  </td>
                  <td
                    className={clsx(
                      td,
                      "hidden truncate font-mono text-[11px] text-zinc-500 @5xl/lines:table-cell dark:text-zinc-400",
                    )}
                  >
                    {vendorInvoice ?? "—"}
                  </td>
                  {/* A bill covering several orders lists them on one line, cut when narrow. */}
                  <td className={clsx(td, "truncate")}>
                    {a.orders.map((po, j) => (
                      <span key={po.id}>
                        {j > 0 && <span className="text-zinc-400">, </span>}
                        <DocLink doc={po} className="font-mono" />
                      </span>
                    ))}
                  </td>
                  <td className={clsx(td, "whitespace-nowrap tabular-nums")}>
                    {a.bill.second ? formatDay(a.bill.second) : "—"}
                  </td>
                  <td
                    className={clsx(td, "text-right text-zinc-600 tabular-nums dark:text-zinc-300")}
                  >
                    {number(a.total)}
                  </td>
                  <td
                    className={clsx(td, "text-right text-zinc-600 tabular-nums dark:text-zinc-300")}
                  >
                    {a.before.isZero() ? "—" : number(a.before)}
                  </td>
                  <td className={clsx(td, "text-right")}>
                    <span className={lineTable.chip}>{number(a.now)}</span>
                  </td>
                  <td className={clsx(td, lineTable.last, "text-right tabular-nums")}>{left(a)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className={lineTable.list["4xl"]}>
        {allocations.map((a) => (
          <li key={a.bill.id} className={lineTable.item}>
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 truncate">
                <DocLink
                  doc={a.bill}
                  className="font-mono font-semibold text-zinc-900 dark:text-white"
                />
                {a.orders.map((po) => (
                  <DocLink key={po.id} doc={po} className="ml-3 font-mono text-xs" />
                ))}
              </p>
              <span className={clsx(lineTable.chip, "shrink-0")}>{number(a.now)}</span>
            </div>
            <p className="mt-0.5 truncate text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {t("mobileLine", {
                total: number(a.total),
                before: number(a.before),
                due: number(Decimal.max(0, a.after)),
              })}
            </p>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 border-t border-zinc-200 px-5 py-4 md:grid-cols-[minmax(0,1fr)_18rem] dark:border-white/10">
        <div>
          <BandHeading>{t("notes")}</BandHeading>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
        <dl className="text-sm tabular-nums">
          <div className="flex justify-between py-0.5">
            <dt className="text-zinc-500 dark:text-zinc-400">{t("allocated")}</dt>
            <dd>{formatMoney(allocated.toString(), VENDOR.currency)}</dd>
          </div>
          {!unapplied.isZero() && (
            <div className="flex justify-between py-0.5">
              <dt className="text-zinc-500 dark:text-zinc-400">{t("unapplied")}</dt>
              <dd>{formatMoney(unapplied.toString(), VENDOR.currency)}</dd>
            </div>
          )}
          <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
            <dt>{t("amountPaid")}</dt>
            <dd>{formatMoney(doc.amount, VENDOR.currency)}</dd>
          </div>
        </dl>
      </div>
    </Card>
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
    <SidePanel title={t("about")}>
      <PanelSection title={t("payment")}>
        <FactRows
          rows={[
            [t("paymentDate"), formatDay(doc.date)],
            [t("method"), method ?? "—"],
            [
              t("reference"),
              <span key="ref" className="font-mono">
                {details.reference}
              </span>,
            ],
            [
              t("executedAt"),
              format.dateTime(new Date(details.executedAt), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: DEFAULT_TIMEZONE,
              }),
            ],
          ]}
        />
      </PanelSection>
      <PanelSection title={t("from")}>
        <p className="text-sm font-medium text-zinc-900 dark:text-white">
          {details.fromAccount.bank} · {details.fromAccount.name}
        </p>
        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
          {details.fromAccount.number}
        </p>
      </PanelSection>
      <PanelSection title={t("to")}>
        <p className="text-sm font-medium text-zinc-900 dark:text-white">
          {details.toAccount.holder}
        </p>
        <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
          {details.toAccount.bank} {details.toAccount.number}
        </p>
      </PanelSection>
      <PanelSection title={t("approval")}>
        <ul className="space-y-3">
          {people.map(([label, person]) => (
            <li key={label} className="flex items-center gap-3">
              <Initials name={person.name} className="size-8 text-[11px]" />
              <div className="min-w-0">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
                <p className="text-sm font-medium text-zinc-900 dark:text-white">{person.name}</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{person.title}</p>
              </div>
            </li>
          ))}
        </ul>
      </PanelSection>
    </SidePanel>
  );
}
