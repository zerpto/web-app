"use client";

// `/dummy/inventory/items/[id]`: one item, read only. Prices and stock as figures; then tabs for the item
// itself and everything that happened to it, with its settings in the side panel.

import { ListBulletIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { DocumentDuplicateIcon, PhotoIcon } from "@heroicons/react/16/solid";
import { CubeIcon } from "@heroicons/react/24/outline";
import { DocAside, DocAsideSection, DocCard, DocFigure, DocumentPage, FactRows } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DocLink } from "./doc-page";
import {
  type Doc,
  type Line,
  PATH,
  POSTED_DOCS,
  VENDOR,
  VENDORS_PATH,
  ITEMS_PATH,
} from "./dummy-data";
import { useArchiveItem } from "./item-archive";
import { photosOf } from "./item-photos";
import { type Movement, movementsOf, type StockFigures, stockFigures } from "./item-stock";
import { ACCOUNTS, type SampleItem, TAX_RATES } from "./items-data";
import { useItem } from "./items-store";
import { staticList, tableCardBody } from "./line-table";
import { lastBought } from "./order-form-data";
import { usePhotoGallery } from "@zerpto/ui/attachments";
import { VendorCell } from "./record-list";
import { SalesLink, SalesStatusBadge } from "./sales/sales-flow";
import {
  CUSTOMER_BY_CODE,
  customerHref,
  SALES_DOCS,
  type SalesDoc,
  type SalesLine,
} from "./sales/sales-data";
import { StockBadge } from "./stock-badge";

const LIST = `${ITEMS_PATH}`;
const CURRENCY = VENDOR.currency;

const TABS = ["overview", "movements", "purchases", "sales"] as const;
type Tab = (typeof TABS)[number];

export function ItemPage({ sku }: { sku: string }) {
  const tp = useTranslations("dummy.po");
  const tf = useTranslations("dummy.itemForm");
  const item = useItem(sku);
  useBreadcrumbTrail(
    item
      ? [
          { label: tp("crumb"), href: PATH },
          { label: tf("crumb"), href: LIST },
          { label: item.sku },
        ]
      : null,
  );
  if (!item) return <NotFoundView />;
  return <ItemView item={item} />;
}

/** The item's purchase orders, receipts and bills, newest first, one row per line. */
function purchasesOf(sku: string) {
  return POSTED_DOCS.filter(
    (doc) => doc.stage === "purchaseOrder" || doc.stage === "goodsReceipt" || doc.stage === "bill",
  )
    .flatMap((doc) =>
      doc.lines
        .filter((line) => line.item === sku)
        .map((line, i) => ({ key: `${doc.id}-${i}`, doc, line })),
    )
    .sort((a, b) => b.doc.date.localeCompare(a.doc.date) || b.key.localeCompare(a.key));
}

/** The same on the sales side: orders, deliveries and invoices. */
function salesOf(sku: string) {
  return SALES_DOCS.filter(
    (doc) =>
      doc.stage === "order" ||
      (!doc.draft && (doc.stage === "delivery" || doc.stage === "invoice")),
  )
    .flatMap((doc) =>
      doc.lines
        .filter((line) => line.item === sku)
        .map((line, i) => ({ key: `${doc.id}-${i}`, doc, line })),
    )
    .sort((a, b) => b.doc.date.localeCompare(a.doc.date) || b.key.localeCompare(a.key));
}

function ItemView({ item }: { item: SampleItem }) {
  const t = useTranslations("dummy.item");
  const tf = useTranslations("dummy.itemForm");
  const tl = useTranslations("dummy.itemList");
  const tp = useTranslations("dummy.po");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const pathname = usePathname();
  const asked = useSearchParams().get("tab");
  const tab: Tab = TABS.find((x) => x === asked) ?? "overview";
  const { menuFor, dialog } = useArchiveItem();

  const history = item.recordSku ?? item.sku;
  const stock = stockFigures(item);
  const movements = item.type === "goods" && item.isStocked ? movementsOf(item) : [];
  const purchases = purchasesOf(history);
  const sales = salesOf(history);
  const photos = photosOf(item, tf("sample"));
  const gallery = usePhotoGallery({
    files: photos,
    title: tf("photos"),
    subtitle: t("photoCount", { count: photos.length }),
    emptyText: t("noPhotos"),
    kindLabel: (kind) => tf(`photoKinds.${kind || "none"}` as Parameters<typeof tf>[0]),
    openLabel: (name) => t("openPhoto", { name }),
  });

  const money = (value: Decimal | string) => formatMoney(value.toString(), CURRENCY);
  const qty = (value: Decimal) => `${format.number(value.toNumber())} ${item.unit}`;
  const last = lastBought(history);
  const cost = last?.price ?? item.purchasePrice;
  const margin = item.salesPrice && cost ? new Decimal(item.salesPrice).minus(cost) : undefined;
  const stocked = item.type === "goods" && item.isStocked;
  const editHref = `${LIST}/${encodeURIComponent(item.sku)}/edit?from=detail`;

  return (
    <>
      <DocumentPage
        icon={CubeIcon}
        kind={tf("kind")}
        title={item.name}
        pills={
          <>
            <Badge tone={item.status === "active" ? "success" : "neutral"} dot>
              {tl(`status.${item.status}`)}
            </Badge>
            <Badge>{tf(item.type)}</Badge>
            {stock.state && <StockBadge state={stock.state} />}
          </>
        }
        tag={<Badge>{tp("sampleData")}</Badge>}
        action={
          <TextLink href={editHref} variant="primary">
            <PencilSquareIcon aria-hidden="true" className="size-4" />
            {tp("actions.edit")}
          </TextLink>
        }
        menu={[
          {
            label: tl("duplicate"),
            icon: DocumentDuplicateIcon,
            onClick: () => router.push(`${LIST}/new?from=${encodeURIComponent(item.sku)}`),
          },
          ...menuFor(item),
        ]}
        party={<ItemLine item={item} />}
        flow={item.status === "archived" && <Alert tone="info">{t("archivedNote")}</Alert>}
        figures={
          <>
            <DocFigure
              label={tf("salesPriceLabel")}
              value={item.salesPrice ? money(item.salesPrice) : "—"}
              note={tf("perUnit", { unit: item.unit })}
            />
            <DocFigure
              label={t("lastPurchase")}
              value={cost ? money(cost) : "—"}
              note={last ? t("fromDoc", { doc: last.doc }) : t("listPrice")}
            />
            <DocFigure
              label={tf("margin")}
              value={
                margin && !new Decimal(item.salesPrice).isZero()
                  ? format.number(margin.dividedBy(item.salesPrice).toNumber(), {
                      style: "percent",
                      maximumFractionDigits: 1,
                    })
                  : "—"
              }
              tone={margin?.isNegative() ? "danger" : undefined}
              note={
                margin
                  ? tf("marginNote", { amount: money(margin), unit: item.unit })
                  : tf("noMargin")
              }
            />
            {stocked && (
              <DocFigure
                label={t("available")}
                value={qty(stock.available)}
                tone={stock.available.isNegative() ? "danger" : undefined}
                note={t("availableNote", {
                  onHand: format.number(stock.onHand.toNumber()),
                  reserved: format.number(stock.reserved.toNumber()),
                })}
              />
            )}
          </>
        }
        main={
          <>
            <div>
              <SegmentedControl<Tab>
                label={t("tabsLabel")}
                value={tab}
                onChange={(next) =>
                  router.replace(next === "overview" ? pathname : `${pathname}?tab=${next}`, {
                    scroll: false,
                  })
                }
                options={TABS.map((value) => ({
                  value,
                  label: t(`tabs.${value}`),
                  badge:
                    value === "overview"
                      ? undefined
                      : String({ movements, purchases, sales }[value].length),
                }))}
              />
            </div>
            {tab === "overview" && (
              <>
                {item.description && (
                  <DocCard title={tf("description")}>
                    <p className="text-sm text-zinc-700 dark:text-zinc-300">{item.description}</p>
                  </DocCard>
                )}
                <UnitsCard item={item} />
                {stocked && <WarehouseCard item={item} stock={stock} />}
                {gallery.card}
              </>
            )}
            {tab === "movements" && <MovementsCard item={item} movements={movements} />}
            {tab === "purchases" && <PurchasesCard item={item} rows={purchases} />}
            {tab === "sales" && <SalesCard item={item} rows={sales} />}
          </>
        }
        aside={<AboutItem item={item} stock={stock} />}
        overlay={gallery.preview}
      />
      {dialog}
    </>
  );
}

/** Under the name: the picture, the code, category and barcode. */
function ItemLine({ item }: { item: SampleItem }) {
  const tf = useTranslations("dummy.itemForm");
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-950/5 dark:bg-white/10 dark:ring-white/10">
        {item.picture ? (
          <Image src={item.picture} alt="" width={48} height={48} unoptimized />
        ) : (
          <PhotoIcon aria-hidden="true" className="size-4 text-zinc-400" />
        )}
      </span>
      <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{item.sku}</span>
      {item.category && (
        <span className="text-zinc-600 dark:text-zinc-300">
          {tf(`categories.${item.category}` as Parameters<typeof tf>[0])}
        </span>
      )}
      {item.barcode && (
        <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{item.barcode}</span>
      )}
    </div>
  );
}

type UnitRow = { unit: string; factor: string; sales: string; purchase: string };

/** The base unit first, then the others with the price each works out to. */
function UnitsCard({ item }: { item: SampleItem }) {
  const t = useTranslations("dummy.item");
  const tf = useTranslations("dummy.itemForm");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const derived = (own: string, base: string, factor: string) =>
    own || (base ? new Decimal(base).times(factor).toString() : "");
  const rows: UnitRow[] = [
    { unit: item.unit, factor: "1", sales: item.salesPrice, purchase: item.purchasePrice },
    ...item.units.map((u) => ({
      unit: u.unit,
      factor: u.factor,
      sales: derived(u.salesPrice, item.salesPrice, u.factor),
      purchase: derived(u.purchasePrice, item.purchasePrice, u.factor),
    })),
  ];
  const money = (value: string) => (value ? formatMoney(value, CURRENCY) : "—");
  const columns: Column<UnitRow>[] = [
    {
      id: "unit",
      header: tf("unit"),
      frozen: true,
      cell: (row) => <span className="font-medium text-zinc-900 dark:text-white">{row.unit}</span>,
    },
    {
      id: "factor",
      header: tf("factor", { unit: item.unit }),
      align: "right",
      cell: (row) => format.number(Number(row.factor)),
    },
    {
      id: "sales",
      header: tf("salesPriceLabel"),
      align: "right",
      cell: (row) => money(row.sales),
    },
    {
      id: "purchase",
      header: tf("purchasePriceLabel"),
      align: "right",
      cell: (row) => money(row.purchase),
    },
  ];
  return (
    <DocCard title={t("units")} bodyClassName={tableCardBody}>
      <DataTable
        list={staticList(rows)}
        columns={columns}
        rowKey={(row) => row.unit}
        empty={null}
      />
    </DocCard>
  );
}

type WarehouseRow = StockFigures["warehouses"][number];

function WarehouseCard({ item, stock }: { item: SampleItem; stock: StockFigures }) {
  const t = useTranslations("dummy.item");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const number = (value: Decimal) => (
    <span className={value.isNegative() ? "text-danger-700 dark:text-danger-400" : undefined}>
      {format.number(value.toNumber())}
    </span>
  );
  const columns: Column<WarehouseRow>[] = [
    {
      id: "name",
      header: t("cols.warehouse"),
      frozen: true,
      cell: (row) => <span className="font-medium text-zinc-900 dark:text-white">{row.name}</span>,
    },
    { id: "onHand", header: t("cols.onHand"), align: "right", cell: (row) => number(row.onHand) },
    {
      id: "reserved",
      header: t("cols.reserved"),
      align: "right",
      hideBelow: "sm",
      cell: (row) => number(row.reserved),
    },
    {
      id: "available",
      header: t("cols.available"),
      align: "right",
      cell: (row) => number(row.available),
    },
    {
      id: "cost",
      header: t("cols.averageCost"),
      align: "right",
      hideBelow: "lg",
      cell: () => (stock.averageCost ? formatMoney(stock.averageCost.toString(), CURRENCY) : "—"),
    },
    {
      id: "value",
      header: t("cols.value"),
      align: "right",
      hideBelow: "md",
      cell: (row) => formatMoney(row.value.toString(), CURRENCY),
    },
  ];
  return (
    <DocCard
      title={t("byWarehouse")}
      subtitle={t("byWarehouseHint", { unit: item.unit })}
      bodyClassName={tableCardBody}
    >
      <DataTable
        list={staticList(stock.warehouses)}
        columns={columns}
        rowKey={(row) => row.name}
        empty={null}
      />
    </DocCard>
  );
}

/** The stock card: newest first, each change with the balance it left. */
function MovementsCard({ item, movements }: { item: SampleItem; movements: Movement[] }) {
  const t = useTranslations("dummy.item");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const source = (row: Movement) =>
    row.doc ? (
      <TextLink href={row.doc.href} className="font-mono text-xs">
        {row.doc.id}
      </TextLink>
    ) : (
      "—"
    );
  const columns: Column<Movement>[] = [
    {
      id: "date",
      header: t("cols.date"),
      frozen: true,
      cell: (row) => (
        <>
          {formatDay(row.date)}
          <span className="mt-0.5 flex flex-col text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>{t(`movement.${row.kind}`)}</span>
            {source(row)}
            <span>{row.warehouse}</span>
          </span>
        </>
      ),
    },
    {
      id: "kind",
      header: t("cols.type"),
      hideBelow: "lg",
      cell: (row) => t(`movement.${row.kind}`),
    },
    { id: "doc", header: t("cols.document"), hideBelow: "lg", cell: source },
    {
      id: "warehouse",
      header: t("cols.warehouse"),
      hideBelow: "lg",
      cell: (row) => row.warehouse,
    },
    {
      id: "qty",
      header: t("cols.change"),
      align: "right",
      cell: (row) => (
        <span
          className={
            row.qty.isNegative()
              ? "text-danger-700 dark:text-danger-400 font-medium"
              : "font-medium text-zinc-900 dark:text-white"
          }
        >
          {format.number(row.qty.toNumber(), { signDisplay: "exceptZero" })}
        </span>
      ),
    },
    {
      id: "balance",
      header: t("cols.balance"),
      align: "right",
      cell: (row) => format.number(row.balance.toNumber()),
    },
  ];
  return (
    <DocCard
      title={t("tabs.movements")}
      subtitle={t("movementsHint", { unit: item.unit })}
      bodyClassName={tableCardBody}
    >
      <DataTable
        list={staticList([...movements].reverse())}
        columns={columns}
        rowKey={(row) => row.id}
        empty={<EmptyState icon={ListBulletIcon} title={t("noMovements")} />}
      />
    </DocCard>
  );
}

type TradeRow<D, L> = { key: string; doc: D; line: L };

/** The columns purchases and sales share: quantity and price of the item's line. */
function useLineColumns<D, L extends Line | SalesLine>(item: SampleItem) {
  const t = useTranslations("dummy.item");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const columns: Column<TradeRow<D, L>>[] = [
    {
      id: "qty",
      header: t("cols.qty"),
      align: "right",
      cell: ({ line }) => `${format.number(Number(line.qty ?? "0"))} ${line.unit ?? item.unit}`,
    },
    {
      id: "price",
      header: t("cols.price"),
      align: "right",
      hideBelow: "sm",
      cell: ({ line }) => (line.price ? formatMoney(line.price, CURRENCY) : "—"),
    },
  ];
  return columns;
}

type Purchase = TradeRow<Doc, Line>;

function PurchasesCard({ item, rows }: { item: SampleItem; rows: Purchase[] }) {
  const t = useTranslations("dummy.item");
  const ts = useTranslations("dummy");
  const formatDay = useFormatDay();
  const shared = useLineColumns<Doc, Line>(item);
  const status = (doc: Doc) => (
    <Badge tone={doc.tone} dot>
      {ts(`statuses.${doc.status}` as Parameters<typeof ts>[0])}
    </Badge>
  );
  const columns: Column<Purchase>[] = [
    {
      id: "doc",
      header: t("cols.document"),
      frozen: true,
      cell: ({ doc }) => (
        <>
          <DocLink doc={doc} className="font-mono font-medium text-zinc-900 dark:text-white" />
          <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {formatDay(doc.date)}
            {status(doc)}
          </span>
        </>
      ),
    },
    {
      id: "date",
      header: t("cols.date"),
      hideBelow: "lg",
      cell: ({ doc }) => formatDay(doc.date),
    },
    {
      id: "vendor",
      header: t("cols.vendor"),
      hideBelow: "xl",
      cell: ({ doc }) => <VendorCell doc={doc} />,
    },
    ...shared,
    { id: "status", header: t("cols.status"), hideBelow: "lg", cell: ({ doc }) => status(doc) },
  ];
  return (
    <DocCard title={t("tabs.purchases")} bodyClassName={tableCardBody}>
      <DataTable
        list={staticList(rows)}
        columns={columns}
        rowKey={(row) => row.key}
        empty={<EmptyState icon={ListBulletIcon} title={t("noPurchases")} />}
      />
    </DocCard>
  );
}

type Sale = TradeRow<SalesDoc, SalesLine>;

function SalesCard({ item, rows }: { item: SampleItem; rows: Sale[] }) {
  const t = useTranslations("dummy.item");
  const formatDay = useFormatDay();
  const shared = useLineColumns<SalesDoc, SalesLine>(item);
  const columns: Column<Sale>[] = [
    {
      id: "doc",
      header: t("cols.document"),
      frozen: true,
      cell: ({ doc }) => (
        <>
          <SalesLink doc={doc} className="font-mono font-medium text-zinc-900 dark:text-white" />
          <span className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {formatDay(doc.date)}
            <SalesStatusBadge doc={doc} />
          </span>
        </>
      ),
    },
    {
      id: "date",
      header: t("cols.date"),
      hideBelow: "lg",
      cell: ({ doc }) => formatDay(doc.date),
    },
    {
      id: "customer",
      header: t("cols.customer"),
      hideBelow: "xl",
      cell: ({ doc }) => (
        <TextLink href={customerHref(doc.customer)} className="block max-w-56 truncate">
          {CUSTOMER_BY_CODE.get(doc.customer)?.name ?? doc.customer}
        </TextLink>
      ),
    },
    ...shared,
    {
      id: "status",
      header: t("cols.status"),
      hideBelow: "lg",
      cell: ({ doc }) => <SalesStatusBadge doc={doc} />,
    },
  ];
  return (
    <DocCard title={t("tabs.sales")} bodyClassName={tableCardBody}>
      <DataTable
        list={staticList(rows)}
        columns={columns}
        rowKey={(row) => row.key}
        empty={<EmptyState icon={ListBulletIcon} title={t("noSales")} />}
      />
    </DocCard>
  );
}

/** The record's settings: stock, purchasing, tax and accounts. */
function AboutItem({ item, stock }: { item: SampleItem; stock: StockFigures }) {
  const t = useTranslations("dummy.item");
  const tf = useTranslations("dummy.itemForm");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const account = (code: string) =>
    ACCOUNTS.find((a) => a.value === code)?.label ?? tf("noAccount");
  const stocked = item.type === "goods" && item.isStocked;

  return (
    <DocAside title={t("about")}>
      {item.type === "goods" && (
        <DocAsideSection title={tf("inventory")}>
          <FactRows
            rows={
              stocked
                ? [
                    [tf("defaultWarehouse"), item.defaultWarehouse || "—"],
                    [
                      tf("reorderPoint"),
                      item.reorderPoint
                        ? `${format.number(Number(item.reorderPoint))} ${item.unit}`
                        : "—",
                    ],
                    [t("stockValue"), formatMoney(stock.value.toString(), CURRENCY)],
                  ]
                : [[tf("trackStock"), t("no")]]
            }
          />
        </DocAsideSection>
      )}
      <DocAsideSection title={tf("purchasing")}>
        <FactRows
          rows={[
            [
              tf("preferredVendor"),
              item.vendor === VENDOR.code ? (
                <TextLink key="vendor" href={`${VENDORS_PATH}/${VENDOR.code}`}>
                  {VENDOR.name}
                </TextLink>
              ) : (
                "—"
              ),
            ],
            [tf("leadTime"), format.number(item.leadTimeDays)],
          ]}
        />
      </DocAsideSection>
      <DocAsideSection title={tf("accounting")}>
        <FactRows
          rows={[
            [tf("salesAccount"), account(item.salesAccount)],
            [tf("purchaseAccount"), account(item.purchaseAccount)],
            [tf("taxRate"), TAX_RATES.find((r) => r.value === item.taxRate)?.label ?? tf("noTax")],
          ]}
        />
      </DocAsideSection>
    </DocAside>
  );
}
