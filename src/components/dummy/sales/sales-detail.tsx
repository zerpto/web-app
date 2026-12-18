"use client";

// A sample sales document, read only: order, delivery, invoice or payment. Same layout as the
// purchase order page (`DocumentPage`): header with the customer, the next step, figures and the
// flow bar; the lines with their totals; a side panel of facts; then what happened.

import {
  BanknotesIcon,
  CheckIcon,
  DocumentArrowDownIcon,
  DocumentDuplicateIcon,
  DocumentPlusIcon,
  ListBulletIcon,
  PencilSquareIcon,
  TruckIcon,
} from "@heroicons/react/20/solid";
import {
  ArrowDownTrayIcon,
  CheckBadgeIcon,
  PlusIcon,
  ReceiptPercentIcon,
  TruckIcon as TruckIcon16,
  BanknotesIcon as BanknotesIcon16,
} from "@heroicons/react/16/solid";
import {
  ActivityCard,
  type ActivityEvent,
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  DocFooter,
  type DocTotalRow,
  DocumentPage,
  FactRows,
  PartyLine,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { PATH, WAREHOUSES } from "../dummy-data";
import { ItemCell, matchesQuery, staticList, tableCardBody } from "../line-table";
import {
  CURRENCY,
  CUSTOMER_BY_CODE,
  RECEIVING_ACCOUNTS,
  SALES_BY_ID,
  SALES_HOME,
  TODAY,
  type Customer,
  type SalesDoc,
  type SalesKind,
  type SalesLine,
  byStageOf,
  customerHref,
  docsOfStage,
  postedOfStage,
  lineAmount,
  listHref,
  openOn,
  orderProgress,
  paidOn,
  qtyOf,
  salesHref,
  statusOf,
  subtotalOf,
  sum,
  taxOf,
  totalOf,
  type SalesFromKind,
  salesNewFromHref,
} from "./sales-data";
import { SALES_ICON, SalesFlow, SalesLink, SalesStatusBadge } from "./sales-flow";

const TITLE_KEY = {
  order: "orders",
  delivery: "deliveries",
  invoice: "invoices",
  payment: "payments",
} as const;

/** `<kind path>/[id]`. */
export function SalesDetailPage({ kind, id }: { kind: SalesKind; id: string }) {
  const t = useTranslations("dummy");
  const doc = SALES_BY_ID.get(id);
  const customer = doc ? CUSTOMER_BY_CODE.get(doc.customer) : undefined;
  const valid = !!doc && doc.stage === kind && !!customer;

  useBreadcrumbTrail(
    valid
      ? [
          { label: t("po.crumb"), href: PATH },
          { label: t("sales.crumb"), href: SALES_HOME },
          { label: t(`sales.titles.${TITLE_KEY[kind]}`), href: listHref(kind) },
          { label: id },
        ]
      : null,
  );
  if (!valid) return <NotFoundView />;
  return <SalesView key={doc.id} doc={doc} kind={kind} customer={customer} />;
}

const money = (formatMoney: ReturnType<typeof useFormatMoney>) => (value: Decimal) =>
  formatMoney(value.toString(), CURRENCY);

/** Whole days from the sample's "today" to `date` (negative when past). */
const daysUntil = (date: string) =>
  Math.round((Date.parse(date) - Date.parse(TODAY)) / (24 * 60 * 60 * 1000));

function SalesView({
  doc,
  kind,
  customer,
}: {
  doc: SalesDoc;
  kind: SalesKind;
  customer: Customer;
}) {
  const t = useTranslations("dummy.sales.detail");
  const ts = useTranslations("dummy.sales");
  const tp = useTranslations("dummy.po");
  const href = salesHref(doc)!;

  return (
    <DocumentPage
      icon={SALES_ICON[kind]}
      kind={ts(`stages.${kind}`)}
      title={doc.id}
      pills={<SalesStatusBadge doc={doc} />}
      tag={<Badge>{tp("sampleData")}</Badge>}
      action={<NextStep doc={doc} />}
      tools={
        <>
          {/* A confirmed order is no longer edited. */}
          {doc.draft && (
            <TextLink href={`${href}/edit?from=detail`} variant="secondary">
              <PencilSquareIcon aria-hidden="true" className="size-4" />
              {tp("actions.edit")}
            </TextLink>
          )}
          <Button variant="secondary" onClick={() => toast(t("pdfDummy"))}>
            <DocumentArrowDownIcon aria-hidden="true" className="size-4" />
            {tp("actions.downloadPdf")}
          </Button>
        </>
      }
      onPrint={() => {}}
      menu={[{ label: tp("actions.duplicate"), icon: DocumentDuplicateIcon, onClick: () => {} }]}
      party={<CustomerLine customer={customer} />}
      figures={<Figures doc={doc} />}
      flow={<SalesFlow doc={doc} />}
      main={kind === "payment" ? <AllocationsCard doc={doc} /> : <LinesCard doc={doc} />}
      aside={<AboutDoc doc={doc} customer={customer} />}
      after={<SalesActivity doc={doc} customer={customer} />}
    />
  );
}

/** The one next thing to do on a document, when there is one. */
function NextStep({ doc }: { doc: SalesDoc }) {
  const t = useTranslations("dummy.sales.detail");
  const link = (
    to: SalesFromKind,
    source: string,
    Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>,
    label: string,
  ) => (
    <TextLink href={salesNewFromHref(to, source)} variant="primary">
      <Icon aria-hidden="true" className="size-4" />
      {label}
    </TextLink>
  );
  const deliver = (source: string) =>
    link("delivery", source, TruckIcon, t("actions.createDelivery"));
  const invoice = (source: string) =>
    link("invoice", source, DocumentPlusIcon, t("actions.createInvoice"));
  const pay = (source: string) =>
    link("payment", source, BanknotesIcon, t("actions.recordPayment"));

  if (doc.draft) {
    return (
      <Button onClick={() => toast(t("confirmDummy"))}>
        <CheckIcon aria-hidden="true" className="size-4" />
        {t("actions.confirm")}
      </Button>
    );
  }
  if (doc.stage === "order") {
    if (orderProgress(doc).delivered < 1) return deliver(doc.id);
    const byStage = byStageOf(doc);
    const toInvoice = byStage.delivery.find((d) => statusOf(d).key === "toInvoice");
    if (toInvoice) return invoice(toInvoice.id);
    const unpaid = byStage.invoice.find((d) => openOn(d).greaterThan(0));
    return unpaid ? pay(unpaid.id) : null;
  }
  if (doc.stage === "delivery") return statusOf(doc).key === "toInvoice" ? invoice(doc.id) : null;
  if (doc.stage === "invoice") return openOn(doc).greaterThan(0) ? pay(doc.id) : null;
  return null;
}

/** The customer on one line, with what they owe, and a way to their own page. */
function CustomerLine({ customer }: { customer: Customer }) {
  const t = useTranslations("dummy.sales.detail");
  const tv = useTranslations("dummy.po.vendor");
  const formatMoney = useFormatMoney();
  const show = money(formatMoney);
  const open = postedOfStage("invoice").filter(
    (d) => d.customer === customer.code && openOn(d).greaterThan(0),
  );
  const outstanding = sum(open.map(openOn));
  const overdue = sum(open.filter((d) => statusOf(d).key === "overdue").map(openOn));
  const openOrders = docsOfStage("order").filter(
    (d) => d.customer === customer.code && statusOf(d).state !== "done",
  ).length;
  const contact = customer.contacts.find((c) => c.primary) ?? customer.contacts[0];
  const { address } = customer;

  return (
    <PartyLine
      name={customer.name}
      code={customer.code}
      subtitle={`${customer.code} · ${customer.category}`}
      contact={contact?.name}
      phone={customer.phone}
      email={customer.email}
      facts={[
        { label: tv("taxId"), value: customer.taxId, mono: true },
        { label: tv("terms"), value: tv("termsDays", { days: customer.paymentTermsDays }) },
        {
          label: tv("address"),
          value: `${address.line1}, ${address.city}, ${address.province} ${address.postalCode}`,
        },
      ]}
      stats={[
        { label: tv("outstanding"), value: show(outstanding) },
        { label: tv("overdue"), value: show(overdue), tone: "danger" },
        { label: tv("openOrders"), value: openOrders },
        { label: t("creditLimit"), value: show(new Decimal(customer.creditLimit)) },
      ]}
      alert={overdue.greaterThan(0) ? tv("overdueChip", { amount: show(overdue) }) : undefined}
      link={<TextLink href={customerHref(customer.code)}>{t("openCustomer")}</TextLink>}
    />
  );
}

/** Four figures for the document's kind. */
function Figures({ doc }: { doc: SalesDoc }) {
  const t = useTranslations("dummy.sales.detail");
  const ts = useTranslations("dummy.sales");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const show = money(formatMoney);
  const relative = (date: string) => format.relativeTime(new Date(`${date}T00:00:00`), now);
  const percent = (share: number) => Math.round(share * 100);
  const total = totalOf(doc);
  const lines = t("lineCount", { count: doc.lines.length });

  if (doc.stage === "order") {
    const p = orderProgress(doc);
    return (
      <>
        <DocFigure
          label={t("figures.orderTotal")}
          value={show(total)}
          note={lines}
          bars={[
            { label: t("delivered"), value: p.delivered },
            { label: t("invoiced"), value: p.invoiced },
          ]}
        />
        <DocFigure
          label={t("figures.paidSoFar")}
          value={show(p.paid)}
          note={t("figures.percentOfTotal", { percent: percent(p.paidShare) })}
          bars={[{ label: t("paid"), value: p.paidShare }]}
        />
        <DocFigure
          label={t("figures.openBalance")}
          value={show(p.open)}
          note={p.open.greaterThan(0) ? t("figures.notPaidYet") : t("figures.settled")}
        />
        <DocFigure
          label={t("expectedDelivery")}
          value={doc.due ? formatDay(doc.due) : "—"}
          tone={doc.due && doc.due < TODAY && p.delivered < 1 ? "danger" : undefined}
          note={
            p.delivered >= 1 ? t("figures.allDelivered") : doc.due ? relative(doc.due) : undefined
          }
        />
      </>
    );
  }

  if (doc.stage === "delivery") {
    const invoice = byStageOf(doc).invoice[0];
    const units = sum(doc.lines.map((l) => new Decimal(l.qty)));
    return (
      <>
        <DocFigure label={t("figures.deliveredValue")} value={show(total)} note={lines} />
        <DocFigure
          label={t("figures.units")}
          value={format.number(units.toNumber())}
          note={doc.warehouse}
        />
        <DocFigure
          label={t("figures.invoice")}
          value={invoice ? <SalesLink doc={invoice} /> : t("figures.notInvoiced")}
          note={invoice ? formatDay(invoice.date) : t("figures.readyToInvoice")}
        />
        <DocFigure
          label={t("figures.deliveredOn")}
          value={formatDay(doc.date)}
          note={doc.courier}
        />
      </>
    );
  }

  if (doc.stage === "invoice") {
    const paid = paidOn(doc);
    const open = openOn(doc);
    const overdue = statusOf(doc).key === "overdue";
    const share = total.isZero() ? 0 : paid.dividedBy(total).toNumber();
    return (
      <>
        <DocFigure label={t("figures.invoiceTotal")} value={show(total)} note={lines} />
        <DocFigure
          label={t("figures.paidSoFar")}
          value={show(paid)}
          note={t("figures.percentOfTotal", { percent: percent(share) })}
          bars={[{ label: t("paid"), value: share }]}
        />
        <DocFigure
          label={t("figures.amountDue")}
          value={show(open)}
          tone={overdue ? "danger" : undefined}
          note={open.isZero() ? t("figures.settled") : overdue ? ts("statuses.overdue") : undefined}
        />
        <DocFigure
          label={t("dueDate")}
          value={doc.due ? formatDay(doc.due) : "—"}
          tone={overdue ? "danger" : undefined}
          note={
            !doc.due
              ? undefined
              : open.isZero()
                ? t("figures.settled")
                : overdue
                  ? t("figures.daysOverdue", { days: -daysUntil(doc.due) })
                  : t("figures.daysLeft", { days: daysUntil(doc.due) })
          }
        />
      </>
    );
  }

  const invoices = byStageOf(doc).invoice;
  const stillOpen = sum(invoices.map(openOn));
  return (
    <>
      <DocFigure
        label={t("figures.received")}
        value={show(total)}
        note={doc.method ? ts(`methods.${doc.method}`) : undefined}
      />
      <DocFigure
        label={t("figures.invoicesPaid")}
        value={format.number(invoices.length)}
        note={invoices.map((i) => i.id).join(", ")}
      />
      <DocFigure
        label={t("figures.stillOpen")}
        value={show(stillOpen)}
        note={stillOpen.isZero() ? t("figures.settled") : t("figures.notPaidYet")}
      />
      <DocFigure label={t("figures.receivedOn")} value={formatDay(doc.date)} note={doc.reference} />
    </>
  );
}

type LineRow = { no: number; line: SalesLine };

/** The lines of an order, delivery or invoice, with notes and totals under them. */
function LinesCard({ doc }: { doc: SalesDoc }) {
  const t = useTranslations("dummy.sales.detail");
  const tp = useTranslations("dummy.po");
  const tl = useTranslations("dummy.lines");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const [query, setQuery] = useState("");
  const show = money(formatMoney);
  const number = (value: string | Decimal) => format.number(new Decimal(value).toNumber());

  const rows: LineRow[] = doc.lines.map((line, i) => ({ no: i + 1, line }));
  const shown = rows.filter((r) => matchesQuery(query, r.line.description, r.line.item));

  const link = (id: string | undefined) => {
    const target = id ? SALES_BY_ID.get(id) : undefined;
    return target ? <SalesLink doc={target} className="font-mono" /> : "—";
  };
  const progressColumn = (
    id: "delivered" | "invoiced",
    stage: "delivery" | "invoice",
  ): Column<LineRow> => ({
    id,
    header: t(id),
    align: "right",
    hideBelow: "lg",
    cell: (row) => {
      const done = qtyOf(stage, doc.id, row.line.item);
      return (
        <span
          className={
            done.greaterThanOrEqualTo(row.line.qty)
              ? "text-accent-700 dark:text-accent-400"
              : undefined
          }
        >
          {number(done)}
        </span>
      );
    },
  });

  const columns: Column<LineRow>[] = [
    {
      id: "item",
      header: tp("item"),
      frozen: true,
      cell: (row) => (
        <span className="flex items-baseline gap-2">
          <span className="w-6 shrink-0 text-zinc-400 tabular-nums">{row.no}</span>
          <ItemCell description={row.line.description} code={row.line.item} />
        </span>
      ),
    },
    {
      id: "code",
      header: tp("code"),
      hideBelow: "xl",
      cell: (row) => (
        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
          {row.line.item}
        </span>
      ),
    },
    ...(doc.stage === "order"
      ? []
      : [
          {
            id: "order",
            header: t("order"),
            hideBelow: "lg",
            cell: (row: LineRow) => link(row.line.order),
          } satisfies Column<LineRow>,
        ]),
    ...(doc.stage === "invoice"
      ? [
          {
            id: "delivery",
            header: t("delivery"),
            hideBelow: "xl",
            cell: (row: LineRow) => link(row.line.delivery),
          } satisfies Column<LineRow>,
        ]
      : []),
    {
      id: "qty",
      header: tp("qty"),
      align: "right",
      cell: (row) => (
        <>
          <span className="text-zinc-900 dark:text-white">{number(row.line.qty)}</span>{" "}
          <span className="text-zinc-500 dark:text-zinc-400">{row.line.unit}</span>
        </>
      ),
    },
    ...(doc.stage === "order"
      ? [progressColumn("delivered", "delivery"), progressColumn("invoiced", "invoice")]
      : []),
    {
      id: "price",
      header: tp("unitPrice", { currency: CURRENCY }),
      align: "right",
      hideBelow: "md",
      cell: (row) => number(row.line.price),
    },
    {
      id: "amount",
      header: tp("amount", { currency: CURRENCY }),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {number(lineAmount(row.line))}
        </span>
      ),
    },
  ];

  const totals: DocTotalRow[] = [
    { label: tp("subtotal"), value: show(subtotalOf(doc)) },
    { label: tp("tax"), value: show(taxOf(doc)) },
    {
      label: tp("total"),
      value: show(totalOf(doc)),
      emphasis: doc.stage === "invoice" ? "total" : "grand",
    },
    ...(doc.stage === "invoice"
      ? ([
          { label: t("paid"), value: show(paidOn(doc)) },
          { label: t("figures.amountDue"), value: show(openOn(doc)), emphasis: "grand" },
        ] satisfies DocTotalRow[])
      : []),
  ];

  return (
    <DocCard
      title={tp("items")}
      subtitle={t("lineCount", { count: doc.lines.length })}
      bodyClassName={tableCardBody}
    >
      <DataTable
        list={staticList(shown)}
        columns={columns}
        rowKey={(row) => row.line.item}
        empty={<EmptyState icon={ListBulletIcon} title={tl("none")} />}
        filtered={query.trim() !== ""}
        isSearchable
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder={tl("search")}
      />
      <DocFooter notesTitle={tp("notes")} notes={doc.notes ?? [t("noNotes")]} totals={totals} />
    </DocCard>
  );
}

type AllocationRow = { invoice: SalesDoc; amount: Decimal };

/** What a payment settled, invoice by invoice. */
function AllocationsCard({ doc }: { doc: SalesDoc }) {
  const t = useTranslations("dummy.sales.detail");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const show = money(formatMoney);

  const rows: AllocationRow[] = (doc.allocations ?? []).flatMap((a) => {
    const invoice = SALES_BY_ID.get(a.invoice);
    return invoice ? [{ invoice, amount: new Decimal(a.amount) }] : [];
  });

  const columns: Column<AllocationRow>[] = [
    {
      id: "invoice",
      header: t("figures.invoice"),
      frozen: true,
      cell: (row) => <SalesLink doc={row.invoice} className="font-mono font-medium" />,
    },
    {
      id: "date",
      header: t("date"),
      hideBelow: "lg",
      cell: (row) => formatDay(row.invoice.date),
    },
    {
      id: "due",
      header: t("dueDate"),
      hideBelow: "lg",
      cell: (row) => (row.invoice.due ? formatDay(row.invoice.due) : "—"),
    },
    {
      id: "status",
      header: t("status"),
      hideBelow: "sm",
      cell: (row) => <SalesStatusBadge doc={row.invoice} />,
    },
    {
      id: "total",
      header: t("figures.invoiceTotal"),
      align: "right",
      hideBelow: "md",
      cell: (row) => show(totalOf(row.invoice)),
    },
    {
      id: "open",
      header: t("figures.stillOpen"),
      align: "right",
      hideBelow: "md",
      cell: (row) => show(openOn(row.invoice)),
    },
    {
      id: "amount",
      header: t("allocated"),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{show(row.amount)}</span>
      ),
    },
  ];

  return (
    <DocCard
      title={t("allocations")}
      subtitle={t("invoiceCount", { count: rows.length })}
      bodyClassName={tableCardBody}
    >
      <DataTable
        list={staticList(rows)}
        columns={columns}
        rowKey={(row) => row.invoice.id}
        empty={<EmptyState icon={ListBulletIcon} title={t("noAllocations")} />}
      />
      <DocFooter
        notesTitle={tp("notes")}
        notes={doc.notes ?? [t("noNotes")]}
        totals={[{ label: t("figures.received"), value: show(totalOf(doc)), emphasis: "grand" }]}
      />
    </DocCard>
  );
}

/** Reference facts: dates, terms and, by kind, where the goods or the money went. */
function AboutDoc({ doc, customer }: { doc: SalesDoc; customer: Customer }) {
  const t = useTranslations("dummy.sales.detail");
  const ts = useTranslations("dummy.sales");
  const formatDay = useFormatDay();
  const byStage = byStageOf(doc);
  const warehouse = WAREHOUSES.find((w) => w.name === doc.warehouse);
  const day = (value?: string) => (value ? formatDay(value) : "—");
  const links = (docs: SalesDoc[]) =>
    docs.length ? (
      <span className="flex flex-col items-end">
        {docs.map((d) => (
          <SalesLink key={d.id} doc={d} className="font-mono" />
        ))}
      </span>
    ) : (
      "—"
    );

  const dates: [string, React.ReactNode][] = [[t("date"), day(doc.date)]];
  if (doc.stage === "order") dates.push([t("expectedDelivery"), day(doc.due)]);
  if (doc.stage === "invoice") dates.push([t("dueDate"), day(doc.due)]);

  const commercial: [string, React.ReactNode][] = [
    [t("terms"), t("termsDays", { days: customer.paymentTermsDays })],
    [t("currency"), CURRENCY],
    [t("salesperson"), doc.salesperson ?? customer.salesperson],
  ];
  if (doc.stage === "order") commercial.push([t("customerRef"), doc.customerRef ?? "—"]);
  if (doc.stage === "invoice") commercial.push([t("taxInvoice"), doc.taxInvoice ?? "—"]);

  const related = (["quotation", "order", "delivery", "invoice", "payment"] as const)
    .filter((stage) => stage !== doc.stage && byStage[stage].length > 0)
    .map((stage): [string, React.ReactNode] => [ts(`stages.${stage}`), links(byStage[stage])]);

  const shipping = doc.stage === "delivery";
  const address = `${customer.address.line1}, ${customer.address.city}, ${customer.address.province} ${customer.address.postalCode}`;

  return (
    <DocAside title={t("about")}>
      <DocAsideSection title={t("groups.dates")}>
        <FactRows rows={dates} />
      </DocAsideSection>
      <DocAsideSection title={t("groups.commercial")}>
        <FactRows rows={commercial} />
      </DocAsideSection>
      {doc.stage === "payment" && (
        <DocAsideSection title={t("groups.money")}>
          <FactRows
            rows={[
              [t("method"), doc.method ? ts(`methods.${doc.method}`) : "—"],
              [t("account"), RECEIVING_ACCOUNTS.find((a) => a.id === doc.account)?.label ?? "—"],
              [
                t("reference"),
                <span key="ref" className="font-mono">
                  {doc.reference ?? "—"}
                </span>,
              ],
            ]}
          />
        </DocAsideSection>
      )}
      {(doc.stage === "order" || shipping) && (
        <DocAsideSection title={t("groups.shipping")}>
          <FactRows
            rows={
              shipping
                ? [
                    [t("warehouse"), warehouse?.name ?? "—"],
                    [t("courier"), doc.courier ?? "—"],
                    [t("tracking"), doc.tracking ?? "—"],
                    [t("recipient"), doc.recipient ?? "—"],
                  ]
                : [[t("warehouse"), warehouse?.name ?? "—"]]
            }
          />
        </DocAsideSection>
      )}
      {(doc.stage === "order" || shipping) && (
        <DocAsideSection title={t("shipTo")} actions={<CopyButton value={address} />}>
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">{customer.name}</p>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300">{address}</p>
        </DocAsideSection>
      )}
      {related.length > 0 && (
        <DocAsideSection title={t("groups.related")}>
          <FactRows rows={related} />
        </DocAsideSection>
      )}
    </DocAside>
  );
}

/** Events worked out from the documents: this one's creation, and what came after it. */
function SalesActivity({ doc, customer }: { doc: SalesDoc; customer: Customer }) {
  const t = useTranslations("dummy.sales.detail");
  const ts = useTranslations("dummy.sales");
  const actor = doc.salesperson ?? customer.salesperson;
  const at = (date: string, hour: number) => `${date}T${String(hour).padStart(2, "0")}:00:00+07:00`;

  const events: ActivityEvent[] = [
    {
      id: "created",
      at: at(doc.date, 9),
      actor,
      group: "edits",
      icon: PlusIcon,
      sentence: t("events.created"),
    },
  ];
  if (doc.stage === "order" && !doc.draft) {
    events.push({
      id: "confirmed",
      at: at(doc.date, 11),
      actor,
      group: "workflow",
      icon: CheckBadgeIcon,
      sentence: t("events.confirmed"),
    });
  }
  if ((doc.stage === "invoice" || doc.stage === "payment") && !doc.draft) {
    events.push({
      id: "posted",
      at: at(doc.date, 11),
      actor,
      group: "workflow",
      icon: ArrowDownTrayIcon,
      sentence: t("events.posted"),
    });
  }
  const icons = {
    delivery: TruckIcon16,
    invoice: ReceiptPercentIcon,
    payment: BanknotesIcon16,
  } as const;
  const byStage = byStageOf(doc);
  const after = {
    quotation: [],
    order: ["delivery", "invoice", "payment"],
    delivery: ["invoice", "payment"],
    invoice: ["payment"],
    payment: [],
  } as const;
  for (const stage of after[doc.stage]) {
    for (const other of byStage[stage]) {
      if (other.draft) continue;
      events.push({
        id: other.id,
        at: at(other.date, 14),
        actor: other.salesperson ?? customer.salesperson,
        group: "documents",
        icon: icons[stage],
        sentence: t.rich("events.linked", {
          kind: ts(`stages.${stage}`),
          doc: () => <SalesLink doc={other} className="font-mono font-medium" />,
        }),
      });
    }
  }

  return <ActivityCard events={events} timeZone={DEFAULT_TIMEZONE} />;
}
