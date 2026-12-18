"use client";

import {
  ArrowDownTrayIcon,
  BuildingLibraryIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  ListBulletIcon,
  MapPinIcon,
  PencilSquareIcon,
  PlusIcon,
  TagIcon,
  UserIcon,
} from "@heroicons/react/20/solid";
import { BuildingStorefrontIcon } from "@heroicons/react/24/outline";
import {
  ArrowPathIcon,
  DocumentPlusIcon,
  ExclamationTriangleIcon,
  PaperAirplaneIcon,
  PencilSquareIcon as EditIcon16,
  PlusIcon as PlusIcon16,
} from "@heroicons/react/16/solid";
import {
  ActivityCard,
  type ActivityEvent,
  type ActivityGroup,
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  DocumentPage,
  FactRows,
  Initials,
  ProgressBar,
} from "@zerpto/ui";
import { useAttachments } from "@zerpto/ui/attachments";
import Decimal from "decimal.js";
import { useFormatter, useNow, useTranslations } from "next-intl";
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
import { DocLink, money0, orderProgress, paidOn } from "./doc-page";
import {
  BY_ID,
  type Doc,
  PATH,
  VENDOR,
  itemImage,
  PO_PATH,
  VENDORS_PATH,
  ITEMS_PATH,
} from "./dummy-data";
import { ITEM_BY_SKU } from "./items-data";
import { ItemCell, matchesQuery, staticList, tableCardBody } from "./line-table";
import {
  VENDOR_EVENTS,
  VENDOR_FILE_RULES,
  VENDOR_FILES,
  VENDOR_MONTHLY,
  VENDOR_PROFILE,
  type VendorEventKind,
  docsOf,
} from "./vendor-data";
import { usePartyArchive } from "./party-archive";
import { usePartyStatus } from "./party-status-store";
import { VendorLogo } from "./vendor-line";

const DAY_MS = 86_400_000;
const days = (from: string, to: string | Date) =>
  Math.round(
    ((typeof to === "string" ? new Date(`${to}T00:00:00`) : to).getTime() -
      new Date(`${from}T00:00:00`).getTime()) /
      DAY_MS,
  );

/** What is still to pay on a bill: its total less the payments allocated to it. */
const billOpen = (bill: Doc) => Decimal.max(money0(bill, "total").minus(paidOn(bill)), 0);

const sum = (values: Decimal[]) => values.reduce((a, b) => a.plus(b), new Decimal(0));

/** `/dummy/partner/vendors/[id]`: one vendor, everything we buy from it and owe it. */
export function VendorPage({ code }: { code: string }) {
  const tp = useTranslations("dummy.po");
  const t = useTranslations("dummy.vendor");
  const valid = code === VENDOR.code;
  useBreadcrumbTrail(
    valid
      ? [
          { label: tp("crumb"), href: PATH },
          { label: t("crumb"), href: `${VENDORS_PATH}` },
          { label: VENDOR.name },
        ]
      : null,
  );
  if (!valid) return <NotFoundView />;
  return <VendorView />;
}

/**
 * The same three tiers as a document: the header (who they are, how to reach them, what we owe
 * them), the body (their documents, spend and items, files), and a side panel of the record's
 * reference facts. Read only: the record is changed on its edit page.
 */
function VendorView() {
  const t = useTranslations("dummy.vendor");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const now = useNow({ updateInterval: 60_000 });
  const tk = useTranslations("dummy.vendor.files");
  const tf = useTranslations("dummy.vendorForm");
  const money = (value: Decimal | string) => formatMoney(value.toString(), VENDOR.currency);

  const bills = docsOf("bill");
  const unpaid = bills.filter((bill) => billOpen(bill).greaterThan(0));
  const overdueBills = unpaid.filter((bill) => bill.status === "overdue");
  const outstanding = sum(unpaid.map(billOpen));
  const overdue = sum(overdueBills.map(billOpen));
  const oldest = overdueBills
    .map((bill) => ({ bill, late: days(bill.second ?? bill.date, now) }))
    .sort((a, b) => b.late - a.late)[0];

  const orders = docsOf("purchaseOrder");
  const year = String(now.getFullYear());
  // A draft is not an order yet: it is listed, but counts toward no figure.
  const placed = orders.filter((po) => po.status !== "draft");
  const thisYear = placed.filter((po) => po.date.startsWith(year));
  const purchased = sum(thisYear.map((po) => money0(po, "total")));
  const openOrders = placed.filter((po) => po.state !== "done");
  const toReceive = sum(
    openOrders.map((po) => {
      const { total, progress } = orderProgress(po);
      return total.times(1 - progress.received).toDecimalPlaces(0);
    }),
  );

  // Days from a bill's date to each payment against it, averaged.
  const payDays = docsOf("payment").flatMap((payment) =>
    payment.from.flatMap((id) => {
      const bill = bills.find((b) => b.id === id);
      return bill ? [days(bill.date, payment.date)] : [];
    }),
  );
  const avgPayDays = payDays.length
    ? Math.round(payDays.reduce((a, b) => a + b, 0) / payDays.length)
    : undefined;

  const attachments = useAttachments(
    VENDOR_FILES.map((file) => ({
      ...file,
      kindLabel: tk(`${file.kind}.label`),
      kindShort: tk(`${file.kind}.short`),
    })),
    VENDOR_FILE_RULES.map((rule) => ({ ...rule, label: tk(`${rule.kind}.label`) })),
  );

  // Archived or restored here during this visit.
  const status = usePartyStatus(VENDOR.code, VENDOR_PROFILE.status);
  const archive = usePartyArchive({
    archiveLabel: t("archive"),
    archiveBody: tf("archiveBody"),
    restoreLabel: tf("restore"),
  });

  const pills = (
    <>
      <Badge tone={status === "active" ? "success" : "neutral"} dot>
        {t(`status.${status}`)}
      </Badge>
      {VENDOR_PROFILE.vatRegistered && <Badge tone="brand">{t("pkp")}</Badge>}
    </>
  );

  return (
    <DocumentPage
      icon={BuildingStorefrontIcon}
      kind={t("kind")}
      title={VENDOR.name}
      pills={pills}
      tag={<Badge>{tp("sampleData")}</Badge>}
      action={
        status === "active" && (
          <TextLink href={`${PO_PATH}/new?source=${VENDOR.code}`} variant="primary">
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("newOrder")}
          </TextLink>
        )
      }
      tools={
        <>
          <TextLink
            href={`${VENDORS_PATH}/${encodeURIComponent(VENDOR.code)}/edit?from=detail`}
            variant="secondary"
          >
            <PencilSquareIcon aria-hidden="true" className="size-4" />
            {tp("actions.edit")}
          </TextLink>
          <Button variant="secondary" onClick={() => toast(t("statementDummy"))}>
            <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
            {t("statement")}
          </Button>
        </>
      }
      menu={archive.menuFor({ code: VENDOR.code, name: VENDOR.name, status })}
      party={<ContactLine />}
      flow={
        oldest && (
          <Alert tone="error">
            {t.rich("overdueAlert", {
              bill: () => <DocLink doc={oldest.bill} className="font-mono font-semibold" />,
              days: oldest.late,
              amount: money(billOpen(oldest.bill)),
            })}
          </Alert>
        )
      }
      figures={
        <>
          <DocFigure
            label={t("figures.outstanding")}
            value={money(outstanding)}
            note={t("figures.unpaidBills", { count: unpaid.length })}
            bars={[
              {
                label: t("figures.creditUsed"),
                value: outstanding.dividedBy(VENDOR_PROFILE.creditLimit).toNumber(),
              },
            ]}
          />
          <DocFigure
            label={t("figures.overdue")}
            value={money(overdue)}
            tone={overdue.greaterThan(0) ? "danger" : undefined}
            note={
              oldest ? t("figures.oldestLate", { days: oldest.late }) : t("figures.nothingOverdue")
            }
          />
          <DocFigure
            label={t("figures.openOrders")}
            value={openOrders.length}
            note={t("figures.toReceive", { amount: money(toReceive) })}
          />
          <DocFigure
            label={t("figures.daysToPay")}
            value={avgPayDays === undefined ? "—" : t("figures.days", { days: avgPayDays })}
            note={t("figures.terms", { days: VENDOR.paymentTermsDays })}
          />
          <SpendFigure year={year} ordered={money(purchased)} orders={thisYear.length} />
        </>
      }
      main={
        <>
          <ContactsCard />
          <DocumentsCard />
          <ItemsBoughtCard />
          {attachments.card}
        </>
      }
      aside={<AboutVendor outstanding={outstanding} />}
      after={<VendorActivity />}
      overlay={
        <>
          {attachments.preview}
          {archive.dialog}
        </>
      }
    />
  );
}

/** Under the name: the logo, code, category, and every way to reach them. */
function ContactLine() {
  const { address } = VENDOR_PROFILE;
  const muted = "text-zinc-600 dark:text-zinc-300";
  const icon = "size-4 shrink-0 text-zinc-400";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="flex items-center gap-2">
        <VendorLogo src={VENDOR.logo} />
        <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{VENDOR.code}</span>
      </span>
      <span className={`flex items-center gap-1.5 ${muted}`}>
        <TagIcon aria-hidden="true" className={icon} />
        {VENDOR.category}
      </span>
      <span className={`flex items-center gap-1.5 ${muted}`}>
        <UserIcon aria-hidden="true" className={icon} />
        {VENDOR.contactPerson}
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <EnvelopeIcon aria-hidden="true" className={icon} />
        <TextLink href={`mailto:${VENDOR.email}`} className={`truncate ${muted}`}>
          {VENDOR.email}
        </TextLink>
      </span>
      <span className="flex items-center gap-1.5">
        <GlobeAltIcon aria-hidden="true" className={icon} />
        <TextLink
          href={`https://${VENDOR_PROFILE.website}`}
          target="_blank"
          rel="noreferrer"
          className={muted}
        >
          {VENDOR_PROFILE.website}
        </TextLink>
      </span>
      <span className={`flex items-center gap-1.5 ${muted}`}>
        <MapPinIcon aria-hidden="true" className={icon} />
        {address.city}, {address.province}
      </span>
    </div>
  );
}

/** The people to reach at the vendor, the primary one first: one tile each, filling the row. */
function ContactsCard() {
  const t = useTranslations("dummy.vendor");
  const link = "block truncate text-zinc-600 dark:text-zinc-300";
  return (
    <DocCard title={t("groups.contacts")}>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-3">
        {VENDOR_PROFILE.contacts.map((person) => (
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
                {t(`roles.${person.role}` as Parameters<typeof t>[0])}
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

const TABS = ["purchaseOrder", "goodsReceipt", "bill", "payment"] as const;
type Tab = (typeof TABS)[number];

/**
 * Every document with this vendor, one stage at a time, the open stage kept in `?tab=` so a link
 * or a reload opens it again. Rows open the document's own page.
 */
function DocumentsCard() {
  const t = useTranslations("dummy.vendor");
  const ts = useTranslations("dummy");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const asked = params.get("tab");
  const tab: Tab = TABS.includes(asked as Tab) ? (asked as Tab) : "purchaseOrder";
  const setTab = (next: Tab) =>
    router.replace(next === "purchaseOrder" ? pathname : `${pathname}?tab=${next}`, {
      scroll: false,
    });

  const docs = docsOf(tab);
  const rows = docs.filter((doc) => matchesQuery(query, doc.id, ...doc.from));
  const money = (value: Decimal | string) => formatMoney(value.toString(), VENDOR.currency);
  const amount = (value: Decimal | string, danger = false) => (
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
  const status = (doc: Doc) => (
    <Badge tone={doc.tone} dot>
      {ts(`statuses.${doc.status}` as Parameters<typeof ts>[0])}
    </Badge>
  );
  const fact = (doc: Doc, key: string) => doc.facts.find((f) => f.key === key)?.text ?? "—";
  const links = (doc: Doc) =>
    doc.from.length === 0 ? (
      "—"
    ) : (
      <span className="flex gap-2 font-mono text-xs">
        {doc.from.map((id) => {
          const from = BY_ID.get(id);
          return from ? <DocLink key={id} doc={from} /> : <span key={id}>{id}</span>;
        })}
      </span>
    );

  const number: Column<Doc> = {
    id: "number",
    header: t("cols.number"),
    frozen: true,
    cell: (doc) => (
      <>
        <DocLink doc={doc} className="font-mono font-medium text-zinc-900 dark:text-white" />
        {/* Below lg the date and status columns are hidden: they move under the number. */}
        <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
          {formatDay(doc.date)}
          {status(doc)}
        </span>
      </>
    ),
  };
  const date: Column<Doc> = {
    id: "date",
    header: t("cols.date"),
    hideBelow: "lg",
    cell: (doc) => formatDay(doc.date),
  };
  const state: Column<Doc> = {
    id: "status",
    header: t("cols.status"),
    hideBelow: "lg",
    cell: status,
  };

  const extra: Record<Tab, Column<Doc>[]> = {
    purchaseOrder: [
      {
        id: "expected",
        header: t("cols.expected"),
        hideBelow: "xl",
        cell: (doc) => (doc.second ? formatDay(doc.second) : "—"),
      },
      {
        id: "received",
        header: t("cols.received"),
        hideBelow: "md",
        cell: (doc) => {
          const { received } = orderProgress(doc).progress;
          return (
            <span className="flex items-center gap-2">
              <ProgressBar value={received} label={t("cols.received")} className="w-16" />
              <span className="text-xs text-zinc-500 tabular-nums">
                {Math.round(received * 100)}%
              </span>
            </span>
          );
        },
      },
      {
        id: "total",
        header: t("cols.total"),
        align: "right",
        cell: (doc) => amount(money0(doc, "total")),
      },
      {
        id: "open",
        header: t("cols.open"),
        align: "right",
        hideBelow: "sm",
        cell: (doc) => money(orderProgress(doc).open),
      },
    ],
    goodsReceipt: [
      { id: "orders", header: t("cols.orders"), hideBelow: "xl", cell: links },
      {
        id: "warehouse",
        header: t("cols.warehouse"),
        hideBelow: "md",
        cell: (doc) => fact(doc, "warehouse"),
      },
      {
        id: "value",
        header: t("cols.value"),
        align: "right",
        cell: (doc) => amount(money0(doc, "total")),
      },
    ],
    bill: [
      {
        id: "due",
        header: t("cols.due"),
        hideBelow: "md",
        cell: (doc) => (doc.second ? formatDay(doc.second) : "—"),
      },
      { id: "receipts", header: t("cols.receipts"), hideBelow: "xl", cell: links },
      {
        id: "total",
        header: t("cols.total"),
        align: "right",
        hideBelow: "sm",
        cell: (doc) => money(money0(doc, "total")),
      },
      {
        id: "open",
        header: t("cols.toPay"),
        align: "right",
        cell: (doc) => amount(billOpen(doc), doc.status === "overdue"),
      },
    ],
    payment: [
      { id: "bills", header: t("cols.bills"), hideBelow: "md", cell: links },
      {
        id: "method",
        header: t("cols.method"),
        hideBelow: "xl",
        cell: (doc) => fact(doc, "method"),
      },
      {
        id: "amount",
        header: t("cols.paid"),
        align: "right",
        cell: (doc) => amount(doc.amount),
      },
    ],
  };

  return (
    <DocCard title={t("documents")} subtitle={t("documentsNote")} bodyClassName={tableCardBody}>
      <DataTable
        list={staticList(rows)}
        columns={[number, date, state, ...extra[tab]]}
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
              setTab(next);
            }}
            options={TABS.map((stage) => ({
              value: stage,
              label: t(`tabs.${stage}`),
              badge: String(docsOf(stage).length),
            }))}
          />
        }
      />
    </DocCard>
  );
}

/**
 * Billed and paid per month this year, as a figure card twice as wide as the others: how much we
 * buy from them, and how we keep up. The line under it keeps what was ordered.
 */
function SpendFigure({ year, ordered, orders }: { year: string; ordered: string; orders: number }) {
  const t = useTranslations("dummy.vendor");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const data = VENDOR_MONTHLY.map((m) => ({
    label: format.dateTime(new Date(`${m.month}-01T00:00:00`), { month: "short" }),
    a: m.billed,
    b: m.paid,
  }));
  return (
    // The header lays its figure cards out; this one asks for a wider share, and a row of its own
    // when they sit two across.
    <div className="min-w-0 @lg:basis-full! @4xl:grow-[2]! @4xl:basis-96!">
      <MonthlyBars
        compact
        height={72}
        heading={
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("spend.title", { year })}</p>
        }
        data={data}
        seriesA={t("spend.billed")}
        seriesB={t("spend.paid")}
        formatValue={(value) => formatMoney(String(value), VENDOR.currency)}
        ariaLabel={t("spend.title", { year })}
      />
      <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
        {t("spend.ordered", { amount: ordered, count: orders })}
      </p>
    </div>
  );
}

type Bought = {
  code: string;
  description: string;
  unit?: string;
  qty: Decimal;
  spend: Decimal;
  orders: Set<string>;
  lastPrice?: string;
  lastDate: string;
};

/** What we buy from them, by spend: from the lines of every purchase order. */
function boughtItems(): Bought[] {
  const byCode = new Map<string, Bought>();
  const placed = docsOf("purchaseOrder").filter((po) => po.status !== "draft");
  for (const po of placed.reverse()) {
    for (const line of po.lines) {
      const row = byCode.get(line.item) ?? {
        code: line.item,
        description: line.description,
        unit: line.unit,
        qty: new Decimal(0),
        spend: new Decimal(0),
        orders: new Set<string>(),
        lastDate: po.date,
      };
      row.qty = row.qty.plus(line.qty ?? "0");
      row.spend = row.spend.plus(line.amount);
      row.orders.add(po.id);
      row.lastPrice = line.price;
      row.lastDate = po.date;
      byCode.set(line.item, row);
    }
  }
  return [...byCode.values()].sort((a, b) => b.spend.comparedTo(a.spend));
}

const TOP_ITEMS = 8;

function ItemsBoughtCard() {
  const t = useTranslations("dummy.vendor");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  const items = boughtItems();
  const total = items.reduce((s, row) => s.plus(row.spend), new Decimal(0));
  const matched = items.filter((row) => matchesQuery(query, row.description, row.code));
  const shown = all || query.trim() ? matched : matched.slice(0, TOP_ITEMS);
  const number = (value: Decimal | string) => format.number(new Decimal(value).toNumber());

  const columns: Column<Bought>[] = [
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
      cell: (row) => (row.lastPrice ? number(row.lastPrice) : "—"),
    },
    {
      id: "lastBought",
      header: t("items.lastBought"),
      hideBelow: "xl",
      cell: (row) => formatDay(row.lastDate),
    },
    {
      id: "share",
      header: t("items.share"),
      hideBelow: "sm",
      cell: (row) => {
        const share = total.isZero() ? 0 : row.spend.dividedBy(total).toNumber();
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
      id: "spend",
      header: t("items.spend", { currency: VENDOR.currency }),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{number(row.spend)}</span>
      ),
    },
  ];

  return (
    <DocCard
      title={t("items.title")}
      subtitle={t("items.note", {
        count: items.length,
        amount: formatMoney(total.toString(), VENDOR.currency),
      })}
      actions={
        items.length > TOP_ITEMS &&
        !query.trim() && (
          <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>
            {all
              ? t("items.showTop", { count: TOP_ITEMS })
              : t("items.showAll", { count: items.length })}
          </Button>
        )
      }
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

/** The record's reference facts: who they are, the terms, where to send money and goods. */
function AboutVendor({ outstanding }: { outstanding: Decimal }) {
  const t = useTranslations("dummy.vendor");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const money = (value: Decimal | string) => formatMoney(value.toString(), VENDOR.currency);
  const p = VENDOR_PROFILE;
  const { address } = p;
  const addressLines = [
    address.line1,
    address.line2,
    `${address.village}, ${address.district}`,
    `${address.city}, ${address.province} ${address.postalCode}`,
    address.country,
  ];
  const used = outstanding.dividedBy(p.creditLimit).toNumber();

  return (
    <DocAside title={t("about")}>
      <DocAsideSection title={t("groups.company")}>
        <FactRows
          rows={[
            [
              t("code"),
              <span key="code" className="font-mono">
                {VENDOR.code}
              </span>,
            ],
            [t("category"), VENDOR.category],
            [
              t("taxId"),
              <span key="taxId" className="font-mono">
                {VENDOR.taxId}
              </span>,
            ],
            [
              t("nib"),
              <span key="nib" className="font-mono">
                {p.nib}
              </span>,
            ],
            [t("vat"), p.vatRegistered ? t("vatRegistered") : t("vatNotRegistered")],
            [t("since"), formatDay(p.since)],
          ]}
        />
      </DocAsideSection>

      <DocAsideSection title={t("groups.terms")}>
        <FactRows
          rows={[
            [t("paymentTerms"), t("termsDays", { days: VENDOR.paymentTermsDays })],
            [t("currency"), VENDOR.currency],
            [t("deliveryTerms"), p.deliveryTerms],
            [t("leadTime"), t("termsDays", { days: p.leadTimeDays })],
            [t("withholding"), p.withholding],
          ]}
        />
        <div className="mt-3">
          <div className="flex justify-between text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">{t("creditLimit")}</span>
            <span className="font-medium text-zinc-900 dark:text-white">
              {money(p.creditLimit)}
            </span>
          </div>
          <ProgressBar value={used} label={t("creditLimit")} className="mt-1.5" />
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t("creditUsed", { amount: money(outstanding), percent: Math.round(used * 100) })}
          </p>
        </div>
      </DocAsideSection>

      <DocAsideSection title={t("groups.accounting")}>
        <FactRows
          rows={[
            [t("expenseAccount"), p.expenseAccount],
            [t("payableAccount"), p.payableAccount],
          ]}
        />
      </DocAsideSection>

      <DocAsideSection
        title={t("groups.address")}
        actions={<CopyButton value={[VENDOR.name, ...addressLines].join("\n")} />}
      >
        <address className="text-sm text-zinc-600 not-italic dark:text-zinc-300">
          {addressLines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      </DocAsideSection>

      <DocAsideSection title={t("groups.bank")}>
        <ul className="space-y-2.5">
          {p.bankAccounts.map((account) => (
            <li key={account.number} className="flex items-start gap-2.5">
              <BuildingLibraryIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-zinc-400"
              />
              <div className="min-w-0 flex-1 text-sm">
                <p className="flex items-center gap-2 font-medium text-zinc-900 dark:text-white">
                  {account.bank} <span className="font-mono">{account.number}</span>
                  {account.primary && <Badge tone="brand">{t("primary")}</Badge>}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{account.holder}</p>
              </div>
              <CopyButton value={account.number} />
            </li>
          ))}
        </ul>
      </DocAsideSection>

      <DocAsideSection title={t("groups.notes")}>
        <ul className="list-disc space-y-1 pl-4 text-[13px] text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
          {p.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </DocAsideSection>
    </DocAside>
  );
}

const EVENT_GROUP: Record<VendorEventKind, ActivityGroup> = {
  created: "edits",
  termsChanged: "edits",
  bankAdded: "edits",
  contactAdded: "edits",
  creditChanged: "edits",
  fileAdded: "documents",
  orderSent: "workflow",
  billOverdue: "workflow",
};

const EVENT_ICON: Record<VendorEventKind, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  created: PlusIcon16,
  termsChanged: EditIcon16,
  bankAdded: PlusIcon16,
  contactAdded: PlusIcon16,
  creditChanged: ArrowPathIcon,
  fileAdded: DocumentPlusIcon,
  orderSent: PaperAirplaneIcon,
  billOverdue: ExclamationTriangleIcon,
};

/** The record's own history (edits, files) and the documents that changed where it stands. */
function VendorActivity() {
  const t = useTranslations("dummy.vendor.activity");
  const tv = useTranslations("dummy.vendor");
  const formatMoney = useFormatMoney();
  const bills = docsOf("bill");
  const orders = docsOf("purchaseOrder");

  const events: ActivityEvent[] = VENDOR_EVENTS.map((event) => {
    const doc = [...bills, ...orders].find((d) => d.id === event.detail);
    return {
      id: event.id,
      at: event.at,
      actor: event.actor,
      group: EVENT_GROUP[event.kind],
      icon: EVENT_ICON[event.kind],
      sentence: t.rich(`events.${event.kind}`, {
        detail: () => (
          <span className="font-medium text-zinc-900 dark:text-white">{event.detail}</span>
        ),
        doc: () => (doc ? <DocLink doc={doc} className="font-mono font-medium" /> : event.detail),
      }),
      changes: event.changes?.map((change) => ({
        key: change.field,
        label: t(`fields.${change.field}`),
        from:
          change.field === "paymentTerms"
            ? tv("termsDays", { days: Number(change.from) })
            : formatMoney(change.from, VENDOR.currency),
        to:
          change.field === "paymentTerms"
            ? tv("termsDays", { days: Number(change.to) })
            : formatMoney(change.to, VENDOR.currency),
      })),
    };
  });

  return <ActivityCard events={events} timeZone={DEFAULT_TIMEZONE} />;
}
