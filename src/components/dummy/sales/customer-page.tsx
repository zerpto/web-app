"use client";

import {
  ArrowDownTrayIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  ListBulletIcon,
  MapPinIcon,
  PencilSquareIcon,
  PlusIcon,
  TagIcon,
  UserIcon,
} from "@heroicons/react/20/solid";
import {
  BanknotesIcon,
  PlusIcon as PlusIcon16,
  ReceiptPercentIcon,
  ShoppingCartIcon,
  TruckIcon,
} from "@heroicons/react/16/solid";
import { UserGroupIcon } from "@heroicons/react/24/outline";
import {
  ActivityCard,
  type ActivityEvent,
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  DocumentPage,
  FactRows,
  Initials,
  ProgressBar,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { MonthlyBars } from "@/components/charts/monthly-bars";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { CUSTOMERS_PATH, PATH, itemImage, ITEMS_PATH } from "../dummy-data";
import { ITEM_BY_SKU } from "../items-data";
import { ItemCell, matchesQuery, staticList, tableCardBody } from "../line-table";
import { customerDocs, customerFigures, monthlyOf } from "./customer-figures";
import {
  CURRENCY,
  CUSTOMER_BY_CODE,
  type Customer,
  SALES_BY_ID,
  SALES_HOME,
  type SalesDoc,
  type SalesKind,
  TODAY,
  customerHref,
  lineAmount,
  listHref,
  openOn,
  orderProgress,
  statusOf,
  totalOf,
} from "./sales-data";
import { usePartyArchive } from "../party-archive";
import { usePartyStatus } from "../party-status-store";
import { SalesLink, SalesStatusBadge } from "./sales-flow";

/** `/dummy/partner/customers/[id]`: one customer, everything we sell them and they owe us. */
export function CustomerPage({ code }: { code: string }) {
  const tp = useTranslations("dummy.po");
  const ts = useTranslations("dummy.sales");
  const customer = CUSTOMER_BY_CODE.get(code);
  useBreadcrumbTrail(
    customer
      ? [
          { label: tp("crumb"), href: PATH },
          { label: ts("crumb"), href: SALES_HOME },
          { label: ts("titles.customers"), href: CUSTOMERS_PATH },
          { label: customer.name },
        ]
      : null,
  );
  if (!customer) return <NotFoundView />;
  return <CustomerView customer={customer} />;
}

function CustomerView({ customer }: { customer: Customer }) {
  const t = useTranslations("dummy.sales.customer");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const money = (value: Decimal | string) => formatMoney(value.toString(), CURRENCY);
  const figures = customerFigures(customer);
  const { oldest, outstanding, overdue } = figures;
  // Archived or restored here during this visit.
  const status = usePartyStatus(customer.code, customer.status);
  const archive = usePartyArchive({
    archiveLabel: t("archive"),
    archiveBody: t("form.archiveBody"),
    restoreLabel: t("form.restore"),
  });

  return (
    <DocumentPage
      icon={UserGroupIcon}
      kind={t("kind")}
      title={customer.name}
      pills={
        <>
          <Badge tone={status === "active" ? "success" : "neutral"} dot>
            {t(`status.${status}`)}
          </Badge>
          {customer.vatRegistered && <Badge tone="brand">{t("pkp")}</Badge>}
        </>
      }
      tag={<Badge>{tp("sampleData")}</Badge>}
      action={
        status === "active" && (
          <TextLink href={`${listHref("order")}/new?source=${customer.code}`} variant="primary">
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("newOrder")}
          </TextLink>
        )
      }
      tools={
        <>
          <TextLink href={`${customerHref(customer.code)}/edit?from=detail`} variant="secondary">
            <PencilSquareIcon aria-hidden="true" className="size-4" />
            {tp("actions.edit")}
          </TextLink>
          <Button variant="secondary" onClick={() => toast(t("statementDummy"))}>
            <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
            {t("statement")}
          </Button>
        </>
      }
      menu={archive.menuFor({ code: customer.code, name: customer.name, status })}
      party={<ContactLine customer={customer} />}
      flow={
        oldest && (
          <Alert tone="error">
            {t.rich("overdueAlert", {
              invoice: () => <SalesLink doc={oldest.invoice} className="font-mono font-semibold" />,
              days: oldest.days,
              amount: money(openOn(oldest.invoice)),
            })}
          </Alert>
        )
      }
      figures={
        <>
          <DocFigure
            label={t("figures.outstanding")}
            value={money(outstanding)}
            note={t("figures.unpaidInvoices", { count: figures.unpaid.length })}
            bars={[{ label: t("figures.creditUsed"), value: figures.creditUsed }]}
          />
          <DocFigure
            label={t("figures.overdue")}
            value={money(overdue)}
            tone={overdue.greaterThan(0) ? "danger" : undefined}
            note={
              oldest ? t("figures.oldestLate", { days: oldest.days }) : t("figures.nothingOverdue")
            }
          />
          <DocFigure
            label={t("figures.openOrders")}
            value={figures.openOrders.length}
            note={t("figures.toDeliver", { amount: money(figures.toDeliver) })}
          />
          <DocFigure
            label={t("figures.daysToPay")}
            value={figures.avgPayDays === undefined ? "—" : t("days", { days: figures.avgPayDays })}
            note={t("figures.terms", { days: customer.paymentTermsDays })}
          />
          <SalesFigure
            code={customer.code}
            ordered={money(figures.ordered)}
            orders={figures.orders.filter((doc) => !doc.draft).length}
          />
        </>
      }
      main={
        <>
          <ContactsCard customer={customer} />
          <DocumentsCard code={customer.code} />
          <ItemsSoldCard code={customer.code} />
        </>
      }
      aside={<AboutCustomer customer={customer} outstanding={outstanding} />}
      after={<CustomerActivity customer={customer} />}
      overlay={archive.dialog}
    />
  );
}

/** Under the name: code, category, salesperson and every way to reach them. */
function ContactLine({ customer }: { customer: Customer }) {
  const t = useTranslations("dummy.sales.customer");
  const muted = "text-zinc-600 dark:text-zinc-300";
  const icon = "size-4 shrink-0 text-zinc-400";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{customer.code}</span>
      <span className={`flex items-center gap-1.5 ${muted}`}>
        <TagIcon aria-hidden="true" className={icon} />
        {t(`categories.${customer.category}` as Parameters<typeof t>[0])}
      </span>
      <span className={`flex items-center gap-1.5 ${muted}`}>
        <UserIcon aria-hidden="true" className={icon} />
        {customer.salesperson}
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <EnvelopeIcon aria-hidden="true" className={icon} />
        <TextLink href={`mailto:${customer.email}`} className={`truncate ${muted}`}>
          {customer.email}
        </TextLink>
      </span>
      {customer.website && (
        <span className="flex items-center gap-1.5">
          <GlobeAltIcon aria-hidden="true" className={icon} />
          <TextLink
            href={`https://${customer.website}`}
            target="_blank"
            rel="noreferrer"
            className={muted}
          >
            {customer.website}
          </TextLink>
        </span>
      )}
      <span className={`flex items-center gap-1.5 ${muted}`}>
        <MapPinIcon aria-hidden="true" className={icon} />
        {customer.address.city}, {customer.address.province}
      </span>
    </div>
  );
}

/** Invoiced and received per month, as a figure card twice as wide as the others. */
function SalesFigure({ code, ordered, orders }: { code: string; ordered: string; orders: number }) {
  const t = useTranslations("dummy.sales.customer");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const year = TODAY.slice(0, 4);
  const data = monthlyOf(code).map((m) => ({
    label: format.dateTime(new Date(`${m.month}-01T00:00:00`), { month: "short" }),
    a: m.invoiced,
    b: m.received,
  }));
  return (
    <div className="min-w-0 @lg:basis-full! @4xl:grow-[2]! @4xl:basis-96!">
      <MonthlyBars
        compact
        height={72}
        heading={
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("chart.title", { year })}</p>
        }
        data={data}
        seriesA={t("chart.invoiced")}
        seriesB={t("chart.received")}
        formatValue={(value) => formatMoney(String(value), CURRENCY)}
        ariaLabel={t("chart.title", { year })}
      />
      <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
        {t("chart.ordered", { amount: ordered, count: orders })}
      </p>
    </div>
  );
}

/** The people to reach at the customer, the primary one first. */
function ContactsCard({ customer }: { customer: Customer }) {
  const t = useTranslations("dummy.sales.customer");
  const link = "block truncate text-zinc-600 dark:text-zinc-300";
  return (
    <DocCard title={t("groups.contacts")}>
      {customer.contacts.length === 0 && (
        <p className="py-2 text-sm text-zinc-500 dark:text-zinc-400">{t("noContacts")}</p>
      )}
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-3">
        {customer.contacts.map((person) => (
          <li
            key={person.name}
            className="flex gap-3 rounded-lg p-3 ring-1 ring-zinc-200 dark:ring-white/10"
          >
            <Initials
              name={person.name}
              tone={person.primary ? "brand" : "neutral"}
              className="size-9 text-xs"
            />
            <div className="min-w-0 flex-1 text-sm">
              <p className="flex items-center gap-1.5 font-medium text-zinc-900 dark:text-white">
                <span className="truncate">{person.name}</span>
                {person.primary && <Badge tone="brand">{t("primary")}</Badge>}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t(`roles.${person.role}`)}
              </p>
              <div className="mt-1.5 space-y-0.5 text-[13px]">
                {person.phone && (
                  <TextLink href={`tel:${person.phone.replace(/\s+/g, "")}`} className={link}>
                    {person.phone}
                  </TextLink>
                )}
                {person.email && (
                  <TextLink href={`mailto:${person.email}`} className={link}>
                    {person.email}
                  </TextLink>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </DocCard>
  );
}

const TABS = ["order", "delivery", "invoice", "payment"] as const satisfies readonly SalesKind[];
type Tab = (typeof TABS)[number];
const TAB_TITLE = {
  order: "orders",
  delivery: "deliveries",
  invoice: "invoices",
  payment: "payments",
} as const;

/** Every document with this customer, one stage at a time, the open stage kept in `?tab=`. */
function DocumentsCard({ code }: { code: string }) {
  const t = useTranslations("dummy.sales.customer");
  const ts = useTranslations("dummy.sales");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const pathname = usePathname();
  const asked = useSearchParams().get("tab");
  const [query, setQuery] = useState("");
  const tab: Tab = TABS.includes(asked as Tab) ? (asked as Tab) : "order";

  const rows = customerDocs(code, tab).filter((doc) =>
    matchesQuery(query, doc.id, doc.customerRef, doc.reference, ...doc.from),
  );
  const money = (value: Decimal) => formatMoney(value.toString(), CURRENCY);
  const amount = (value: Decimal, danger = false) => (
    <span
      className={
        danger
          ? "text-danger-700 dark:text-danger-400 font-medium"
          : "font-medium text-zinc-900 dark:text-white"
      }
    >
      {money(value)}
    </span>
  );
  const links = (doc: SalesDoc) =>
    doc.from.length === 0 ? (
      "—"
    ) : (
      <span className="flex gap-2 font-mono text-xs">
        {doc.from.map((id) => {
          const from = SALES_BY_ID.get(id);
          return from ? <SalesLink key={id} doc={from} /> : <span key={id}>{id}</span>;
        })}
      </span>
    );
  const bar = (value: number, label: string) => (
    <span className="flex items-center gap-2">
      <ProgressBar value={value} label={label} className="w-16" />
      <span className="text-xs text-zinc-500 tabular-nums">{Math.round(value * 100)}%</span>
    </span>
  );

  const number: Column<SalesDoc> = {
    id: "number",
    header: t("cols.number"),
    frozen: true,
    cell: (doc) => (
      <>
        <SalesLink doc={doc} className="font-mono font-medium text-zinc-900 dark:text-white" />
        <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
          {formatDay(doc.date)}
          <SalesStatusBadge doc={doc} />
        </span>
      </>
    ),
  };
  const date: Column<SalesDoc> = {
    id: "date",
    header: t("cols.date"),
    hideBelow: "lg",
    cell: (doc) => formatDay(doc.date),
  };
  const status: Column<SalesDoc> = {
    id: "status",
    header: t("cols.status"),
    hideBelow: "lg",
    cell: (doc) => <SalesStatusBadge doc={doc} />,
  };

  const extra: Record<Tab, Column<SalesDoc>[]> = {
    order: [
      {
        id: "expected",
        header: t("cols.expected"),
        hideBelow: "xl",
        cell: (doc) => (doc.due ? formatDay(doc.due) : "—"),
      },
      {
        id: "customerRef",
        header: t("cols.customerRef"),
        hideBelow: "xl",
        cell: (doc) => doc.customerRef ?? "—",
      },
      {
        id: "delivered",
        header: t("cols.delivered"),
        hideBelow: "md",
        cell: (doc) => bar(orderProgress(doc).delivered, t("cols.delivered")),
      },
      {
        id: "invoiced",
        header: t("cols.invoiced"),
        hideBelow: "xl",
        cell: (doc) => bar(orderProgress(doc).invoiced, t("cols.invoiced")),
      },
      {
        id: "total",
        header: t("cols.total"),
        align: "right",
        cell: (doc) => amount(totalOf(doc)),
      },
    ],
    delivery: [
      { id: "orders", header: t("cols.order"), hideBelow: "md", cell: links },
      {
        id: "warehouse",
        header: t("cols.warehouse"),
        hideBelow: "lg",
        cell: (doc) => doc.warehouse ?? "—",
      },
      { id: "courier", header: t("cols.courier"), cell: (doc) => doc.courier ?? "—" },
      {
        id: "tracking",
        header: t("cols.tracking"),
        hideBelow: "xl",
        cell: (doc) => doc.tracking ?? "—",
      },
    ],
    invoice: [
      {
        id: "due",
        header: t("cols.due"),
        hideBelow: "md",
        cell: (doc) => (doc.due ? formatDay(doc.due) : "—"),
      },
      { id: "deliveries", header: t("cols.delivery"), hideBelow: "xl", cell: links },
      {
        id: "total",
        header: t("cols.total"),
        align: "right",
        hideBelow: "sm",
        cell: (doc) => money(totalOf(doc)),
      },
      {
        id: "open",
        header: t("cols.toReceive"),
        align: "right",
        cell: (doc) => amount(openOn(doc), statusOf(doc).key === "overdue"),
      },
    ],
    payment: [
      { id: "invoices", header: t("cols.invoice"), hideBelow: "md", cell: links },
      {
        id: "method",
        header: t("cols.method"),
        hideBelow: "lg",
        cell: (doc) => (doc.method ? ts(`methods.${doc.method}`) : "—"),
      },
      {
        id: "reference",
        header: t("cols.reference"),
        hideBelow: "xl",
        cell: (doc) => doc.reference ?? "—",
      },
      {
        id: "amount",
        header: t("cols.received"),
        align: "right",
        cell: (doc) => amount(totalOf(doc)),
      },
    ],
  };

  return (
    <DocCard title={t("documents")} subtitle={t("documentsNote")} bodyClassName={tableCardBody}>
      <DataTable
        list={staticList(rows)}
        columns={[number, date, status, ...extra[tab]]}
        rowKey={(doc) => doc.id}
        empty={<EmptyState icon={ListBulletIcon} title={t("noDocuments")} />}
        filtered={query.trim() !== ""}
        isSearchable
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder={t("searchDocuments")}
        filters={
          <SegmentedControl
            label={t("documents")}
            size="sm"
            value={tab}
            onChange={(next) => {
              setQuery("");
              router.replace(next === "order" ? pathname : `${pathname}?tab=${next}`, {
                scroll: false,
              });
            }}
            options={TABS.map((stage) => ({
              value: stage,
              label: ts(`titles.${TAB_TITLE[stage]}`),
              badge: String(customerDocs(code, stage).length),
            }))}
          />
        }
      />
    </DocCard>
  );
}

type Sold = {
  code: string;
  description: string;
  unit: string;
  qty: Decimal;
  amount: Decimal;
  orders: Set<string>;
  lastPrice: string;
  lastDate: string;
};

/** What they buy from us, by value: from the lines of every confirmed sales order. */
function soldItems(customer: string): Sold[] {
  const byCode = new Map<string, Sold>();
  for (const order of [...customerDocs(customer, "order")].reverse()) {
    if (order.draft) continue;
    for (const line of order.lines) {
      const row = byCode.get(line.item) ?? {
        code: line.item,
        description: line.description,
        unit: line.unit,
        qty: new Decimal(0),
        amount: new Decimal(0),
        orders: new Set<string>(),
        lastPrice: line.price,
        lastDate: order.date,
      };
      row.qty = row.qty.plus(line.qty);
      row.amount = row.amount.plus(lineAmount(line));
      row.orders.add(order.id);
      row.lastPrice = line.price;
      row.lastDate = order.date;
      byCode.set(line.item, row);
    }
  }
  return [...byCode.values()].sort((a, b) => b.amount.comparedTo(a.amount));
}

function ItemsSoldCard({ code }: { code: string }) {
  const t = useTranslations("dummy.sales.customer");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [query, setQuery] = useState("");
  const items = soldItems(code);
  const total = items.reduce((s, row) => s.plus(row.amount), new Decimal(0));
  const shown = items.filter((row) => matchesQuery(query, row.description, row.code));
  const number = (value: Decimal | string) => format.number(new Decimal(value).toNumber());

  const columns: Column<Sold>[] = [
    {
      id: "item",
      header: t("items.item"),
      frozen: true,
      cell: (row) => {
        const picture = itemImage(row.code);
        const cell = <ItemCell description={row.description} code={row.code} />;
        return (
          <span className="flex items-center gap-2">
            {picture ? (
              <Image
                src={picture}
                alt=""
                width={20}
                height={20}
                unoptimized
                className="rounded-[5px]"
              />
            ) : (
              <span className="size-5 shrink-0" />
            )}
            {ITEM_BY_SKU.has(row.code) ? (
              <TextLink href={`${ITEMS_PATH}/${encodeURIComponent(row.code)}`}>{cell}</TextLink>
            ) : (
              cell
            )}
          </span>
        );
      },
    },
    {
      id: "code",
      header: t("items.code"),
      hideBelow: "xl",
      cell: (row) => (
        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{row.code}</span>
      ),
    },
    {
      id: "orders",
      header: t("items.orders"),
      align: "right",
      hideBelow: "lg",
      cell: (row) => row.orders.size,
    },
    {
      id: "qty",
      header: t("items.qty"),
      align: "right",
      hideBelow: "md",
      cell: (row) => (
        <>
          {number(row.qty)} <span className="text-zinc-500 dark:text-zinc-400">{row.unit}</span>
        </>
      ),
    },
    {
      id: "lastPrice",
      header: t("items.lastPrice"),
      align: "right",
      hideBelow: "lg",
      cell: (row) => number(row.lastPrice),
    },
    {
      id: "lastSold",
      header: t("items.lastSold"),
      hideBelow: "xl",
      cell: (row) => formatDay(row.lastDate),
    },
    {
      id: "share",
      header: t("items.share"),
      hideBelow: "sm",
      cell: (row) => {
        const share = total.isZero() ? 0 : row.amount.dividedBy(total).toNumber();
        return (
          <span className="flex items-center gap-2">
            <ProgressBar value={share} label={t("items.share")} className="w-14" />
            <span className="text-xs text-zinc-500 tabular-nums">
              {format.number(share, { style: "percent", maximumFractionDigits: 1 })}
            </span>
          </span>
        );
      },
    },
    {
      id: "amount",
      header: t("items.amount", { currency: CURRENCY }),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{number(row.amount)}</span>
      ),
    },
  ];

  return (
    <DocCard
      title={t("items.title")}
      subtitle={t("items.note", {
        count: items.length,
        amount: formatMoney(total.toString(), CURRENCY),
      })}
      bodyClassName={tableCardBody}
    >
      <DataTable
        list={staticList(shown)}
        columns={columns}
        rowKey={(row) => row.code}
        empty={<EmptyState icon={ListBulletIcon} title={t("items.none")} />}
        filtered={query.trim() !== ""}
        isSearchable
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder={t("items.search")}
      />
    </DocCard>
  );
}

/** Reference facts: who they are, the terms and where they are. */
function AboutCustomer({ customer, outstanding }: { customer: Customer; outstanding: Decimal }) {
  const t = useTranslations("dummy.sales.customer");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const money = (value: Decimal | string) => formatMoney(value.toString(), CURRENCY);
  const { address } = customer;
  const addressLines = [
    address.line1,
    address.line2,
    `${address.village}, ${address.district}`,
    `${address.city}, ${address.province} ${address.postalCode}`,
    address.country,
  ].filter((line): line is string => Boolean(line));
  const limit = Number(customer.creditLimit);
  const used = limit > 0 ? outstanding.dividedBy(limit).toNumber() : 0;

  return (
    <DocAside title={t("about")}>
      <DocAsideSection title={t("groups.company")}>
        <FactRows
          rows={[
            [
              t("fields.code"),
              <span key="code" className="font-mono">
                {customer.code}
              </span>,
            ],
            [t("fields.category"), t(`categories.${customer.category}` as Parameters<typeof t>[0])],
            [
              t("fields.taxId"),
              <span key="tax" className="font-mono">
                {customer.taxId}
              </span>,
            ],
            [t("fields.vat"), customer.vatRegistered ? t("vatRegistered") : t("vatNot")],
            [t("fields.since"), formatDay(customer.since)],
          ]}
        />
      </DocAsideSection>

      <DocAsideSection title={t("groups.terms")}>
        <FactRows
          rows={[
            [t("fields.paymentTerms"), t("days", { days: customer.paymentTermsDays })],
            [t("fields.currency"), CURRENCY],
            [t("fields.salesperson"), customer.salesperson],
          ]}
        />
        <div className="mt-3">
          <div className="flex justify-between text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">{t("fields.creditLimit")}</span>
            <span className="font-medium text-zinc-900 dark:text-white">
              {money(limit.toString())}
            </span>
          </div>
          <ProgressBar value={used} label={t("fields.creditLimit")} className="mt-1.5" />
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t("creditUsed", { amount: money(outstanding), percent: Math.round(used * 100) })}
          </p>
        </div>
      </DocAsideSection>

      <DocAsideSection
        title={t("groups.address")}
        actions={<CopyButton value={[customer.name, ...addressLines].join("\n")} />}
      >
        <address className="text-sm text-zinc-600 not-italic dark:text-zinc-300">
          {addressLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      </DocAsideSection>

      {customer.notes.length > 0 && (
        <DocAsideSection title={t("groups.notes")}>
          <ul className="list-disc space-y-1 pl-4 text-[13px] text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
            {customer.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </DocAsideSection>
      )}
    </DocAside>
  );
}

const EVENT_ICON = {
  order: ShoppingCartIcon,
  delivery: TruckIcon,
  invoice: ReceiptPercentIcon,
  payment: BanknotesIcon,
};

/** The record's start and every document made for the customer. */
function CustomerActivity({ customer }: { customer: Customer }) {
  const t = useTranslations("dummy.sales.customer.activity");
  const at = (date: string) => `${date}T10:00:00+07:00`;
  const events: ActivityEvent[] = [
    {
      id: "created",
      at: at(customer.since),
      actor: customer.salesperson,
      group: "edits",
      icon: PlusIcon16,
      sentence: t("created"),
    },
    ...TABS.flatMap((stage) =>
      customerDocs(customer.code, stage).map((doc) => ({
        id: doc.id,
        at: at(doc.date),
        actor: customer.salesperson,
        group: stage === "order" ? ("workflow" as const) : ("documents" as const),
        icon: EVENT_ICON[stage],
        sentence: t.rich(stage, {
          doc: () => <SalesLink doc={doc} className="font-mono font-medium" />,
        }),
      })),
    ),
  ];
  return <ActivityCard events={events} timeZone={DEFAULT_TIMEZONE} />;
}
