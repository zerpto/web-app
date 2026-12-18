"use client";

// The way into every sample page: the dummy has no menu entries.

import {
  ArchiveBoxIcon,
  ArrowRightIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  BuildingStorefrontIcon,
  CheckBadgeIcon,
  CubeIcon,
  DocumentTextIcon,
  InboxArrowDownIcon,
  ReceiptPercentIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  Squares2X2Icon,
  TruckIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { Badge } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { type Column, DataTable } from "@/components/ui/data-table";
import { detailStyles, Section } from "@/components/ui/detail";
import { PageContainer, PageHeader } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { APPROVALS, APPROVALS_PATH } from "./approvals-data";
import { CASH_ACCOUNTS, CASH_ACCOUNTS_PATH, cashAccountHref } from "./cash-accounts-data";
import {
  BY_ID,
  DOCS,
  docHref,
  newFromHref,
  PATH,
  type Stage,
  VENDOR,
  PO_PATH,
  GR_PATH,
  BILL_PATH,
  PAYMENT_PATH,
  VENDORS_PATH,
  CUSTOMERS_PATH,
  ITEMS_PATH,
} from "./dummy-data";
import { ITEMS } from "./items-data";
import { openBills, openOrders, unbilledReceipts } from "./purchase-form-data";
import {
  CUSTOMERS,
  customerHref,
  docsOfStage,
  listHref,
  SALES_DOCS,
  salesHref,
  salesNewFromHref,
  type SalesFromKind,
  type SalesDoc,
  type SalesKind,
} from "./sales/sales-data";
import { invoiceBlock } from "./sales/sales-form-payment";
import { sourceBlock } from "./sales/sales-form-source";

type PageKey =
  | "dashboard"
  | "approvals"
  | "purchaseOrders"
  | "goodsReceipt"
  | "bill"
  | "vendorPayment"
  | "vendor"
  | "customers"
  | "salesOrders"
  | "deliveries"
  | "invoices"
  | "customerPayments"
  | "item"
  | "cashAccounts";

type PageType = "list" | "detail" | "create" | "edit";
const PAGE_TYPES: PageType[] = ["list", "detail", "create", "edit"];

type PageLink = { href: string; label?: string };
/** A page type that is left out has not been built. */
type Entry = Partial<Record<PageType, PageLink>> & {
  /**
   * A second way into the New form: from a source document, under the source's own address
   * (`.../orders/PO-1/receipts/new`). It shows under the plain New link, in the same column.
   */
  createFrom?: PageLink;
  key: PageKey;
  icon: React.ComponentType<{ className?: string }>;
};

function purchaseDetail(stage: Stage): PageLink {
  const doc = DOCS.find((d) => d.stage === stage)!;
  return { href: docHref(doc)!, label: doc.id };
}

/** Receipts, bills and payments: all four pages, the edit one on a draft. */
function purchaseEntry(
  key: PageKey,
  icon: Entry["icon"],
  path: string,
  stage: Stage,
  draft: string,
  createFrom: PageLink,
): Entry {
  return {
    key,
    icon,
    list: { href: path },
    detail: purchaseDetail(stage),
    create: { href: `${path}/new` },
    createFrom,
    edit: { href: `${path}/${draft}/edit`, label: draft },
  };
}

function salesEntry(
  key: PageKey,
  icon: Entry["icon"],
  kind: SalesKind,
  createFrom?: PageLink,
): Entry {
  const doc = SALES_DOCS.find((d) => d.stage === kind)!;
  const href = salesHref(doc)!;
  // Only a draft can be edited.
  const editable = SALES_DOCS.find((d) => d.stage === kind && d.draft)!;
  return {
    key,
    icon,
    list: { href: listHref(kind) },
    detail: { href, label: doc.id },
    create: { href: `${listHref(kind)}/new` },
    createFrom,
    edit: { href: `${salesHref(editable)}/edit`, label: editable.id },
  };
}

/** A sample source that can start a new document, for the nested New links. */
const FROM_ORDER = openOrders(VENDOR.code)[0];
const FROM_RECEIPT = unbilledReceipts(VENDOR.code)[0];
const FROM_BILL = openBills(VENDOR.code)[0];
const salesFrom = (kind: SalesFromKind, source: SalesDoc): PageLink => ({
  href: salesNewFromHref(kind, source.id),
  label: source.id,
});
const FROM_SALES_ORDER = docsOfStage("order").find((d) => !sourceBlock("delivery", d))!;
const FROM_DELIVERY = docsOfStage("delivery").find((d) => !sourceBlock("invoice", d))!;
const FROM_INVOICE = docsOfStage("invoice").find((d) => !invoiceBlock(d))!;

const ORDER = purchaseDetail("purchaseOrder");
/** Only a draft order can be edited. */
const DRAFT_PO = DOCS.find((d) => d.stage === "purchaseOrder" && d.status === "draft")!;
const CUSTOMER = { href: customerHref(CUSTOMERS[0].code), label: CUSTOMERS[0].name };

/** The main bank account: its page shows every part (statements, an open reconciliation). */
const MAIN_ACCOUNT = CASH_ACCOUNTS[0];

const GROUPS: {
  key: "overview" | "purchasing" | "sales" | "inventory" | "accounting";
  entries: Entry[];
}[] = [
  {
    key: "overview",
    entries: [
      { key: "dashboard", icon: Squares2X2Icon, list: { href: `${PATH}/dashboard` } },
      {
        key: "approvals",
        icon: CheckBadgeIcon,
        list: { href: APPROVALS_PATH },
        detail: { href: `${APPROVALS_PATH}?review=${APPROVALS[0].id}`, label: APPROVALS[0].number },
      },
    ],
  },
  {
    key: "purchasing",
    entries: [
      {
        key: "purchaseOrders",
        icon: ShoppingCartIcon,
        list: { href: `${PO_PATH}` },
        detail: ORDER,
        create: { href: `${PO_PATH}/new` },
        edit: { href: `${PO_PATH}/${DRAFT_PO.id}/edit`, label: DRAFT_PO.id },
      },
      purchaseEntry("goodsReceipt", InboxArrowDownIcon, GR_PATH, "goodsReceipt", "GR-2026-0201", {
        href: newFromHref("goodsReceipt", FROM_ORDER.id),
        label: FROM_ORDER.id,
      }),
      purchaseEntry("bill", ReceiptPercentIcon, BILL_PATH, "bill", "BIL-2026-0162", {
        href: newFromHref("bill", FROM_RECEIPT.id),
        label: FROM_RECEIPT.id,
      }),
      purchaseEntry("vendorPayment", BanknotesIcon, PAYMENT_PATH, "payment", "APY-2026-0108", {
        href: newFromHref("payment", FROM_BILL.id),
        label: FROM_BILL.id,
      }),
      {
        key: "vendor",
        icon: BuildingStorefrontIcon,
        list: { href: `${VENDORS_PATH}` },
        detail: { href: `${VENDORS_PATH}/${VENDOR.code}`, label: VENDOR.name },
        create: { href: `${VENDORS_PATH}/new` },
        edit: { href: `${VENDORS_PATH}/${VENDOR.code}/edit`, label: VENDOR.name },
      },
    ],
  },
  {
    key: "sales",
    entries: [
      {
        key: "customers",
        icon: UserGroupIcon,
        list: { href: CUSTOMERS_PATH },
        detail: CUSTOMER,
        create: { href: `${CUSTOMERS_PATH}/new` },
        edit: { href: `${CUSTOMER.href}/edit`, label: CUSTOMER.label },
      },
      salesEntry("salesOrders", ShoppingBagIcon, "order"),
      salesEntry("deliveries", TruckIcon, "delivery", salesFrom("delivery", FROM_SALES_ORDER)),
      salesEntry("invoices", DocumentTextIcon, "invoice", salesFrom("invoice", FROM_DELIVERY)),
      salesEntry("customerPayments", BanknotesIcon, "payment", salesFrom("payment", FROM_INVOICE)),
    ],
  },
  {
    key: "inventory",
    entries: [
      {
        key: "item",
        icon: CubeIcon,
        list: { href: `${ITEMS_PATH}` },
        detail: {
          href: `${ITEMS_PATH}/${encodeURIComponent(ITEMS[0].sku)}`,
          label: ITEMS[0].name,
        },
        create: { href: `${ITEMS_PATH}/new` },
        edit: {
          href: `${ITEMS_PATH}/${encodeURIComponent(ITEMS[0].sku)}/edit`,
          label: ITEMS[0].name,
        },
      },
    ],
  },
  {
    key: "accounting",
    entries: [
      {
        key: "cashAccounts",
        icon: BuildingLibraryIcon,
        list: { href: CASH_ACCOUNTS_PATH },
        detail: { href: cashAccountHref(MAIN_ACCOUNT.id), label: MAIN_ACCOUNT.name },
        create: { href: `${CASH_ACCOUNTS_PATH}/new` },
        edit: { href: `${cashAccountHref(MAIN_ACCOUNT.id)}/edit`, label: MAIN_ACCOUNT.name },
      },
    ],
  },
];

const staticList = (rows: Entry[]) => ({
  rows,
  isPending: false,
  isError: false,
  error: null,
  refetch: () => {},
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: () => {},
});

/** The shapes the purchasing documents can take between each other, each with a sample chain. */
const RELATIONS = [
  { key: "oneToOne", from: ["BIL-2026-0142"], to: ["APY-2026-0098"] },
  { key: "orderManyReceipts", from: ["PO-2026-0254"], to: ["GR-2026-0187", "GR-2026-0190"] },
  { key: "receiptManyOrders", from: ["PO-2026-0241", "PO-2026-0262"], to: ["GR-2026-0195"] },
  { key: "receiptManyBills", from: ["GR-2026-0179"], to: ["BIL-2026-0131", "BIL-2026-0158"] },
  { key: "billManyReceipts", from: ["GR-2026-0179", "GR-2026-0195"], to: ["BIL-2026-0158"] },
  { key: "billManyPayments", from: ["BIL-2026-0150"], to: ["APY-2026-0101", "APY-2026-0104"] },
  { key: "paymentManyBills", from: ["BIL-2026-0150", "BIL-2026-0158"], to: ["APY-2026-0104"] },
  { key: "notReceived", from: ["PO-2026-0270"], to: [] },
] as const;

function DocLinks({ ids }: { ids: readonly string[] }) {
  return ids.map((id) => (
    <TextLink key={id} href={docHref(BY_ID.get(id)!)!}>
      {id}
    </TextLink>
  ));
}

export function DummyIndex() {
  const t = useTranslations("dummy.index");
  const tp = useTranslations("dummy.po");

  const link = (entry: Entry, type: PageType) => {
    const page = entry[type];
    if (!page) return <Badge>{t("missing")}</Badge>;
    const main = <TextLink href={page.href}>{page.label ?? t(`open.${type}`)}</TextLink>;
    if (type !== "create" || !entry.createFrom) return main;
    return (
      <span className="flex flex-col gap-0.5">
        {main}
        <TextLink href={entry.createFrom.href} className="text-xs text-zinc-500 dark:text-zinc-400">
          {t("fromSource", { number: entry.createFrom.label ?? "" })}
        </TextLink>
      </span>
    );
  };

  const columns: Column<Entry>[] = [
    {
      id: "page",
      header: t("page"),
      cell: (entry) => (
        <>
          <span className="flex items-center gap-2 font-medium">
            <entry.icon className="size-4 shrink-0 text-zinc-400" />
            {t(`pages.${entry.key}`)}
          </span>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 lg:hidden">
            {PAGE_TYPES.map((type) => (
              <Fragment key={type}>
                <dt className="text-zinc-500 dark:text-zinc-400">{t(`types.${type}`)}</dt>
                <dd>{link(entry, type)}</dd>
              </Fragment>
            ))}
          </dl>
        </>
      ),
    },
    ...PAGE_TYPES.map((type) => ({
      id: type,
      header: t(`types.${type}`),
      hideBelow: "lg" as const,
      cell: (entry: Entry) => link(entry, type),
    })),
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={ArchiveBoxIcon}
        title={t("title")}
        description={t("description")}
        badge={<Badge>{tp("sampleData")}</Badge>}
      />
      {GROUPS.map((group) => (
        <Section key={group.key} title={t(`groups.${group.key}`)}>
          <DataTable
            list={staticList(group.entries)}
            columns={columns}
            rowKey={(entry) => entry.key}
            empty={null}
          />
        </Section>
      ))}
      <Section title={t("relations.title")} subtitle={t("relations.subtitle")}>
        <ul className="divide-y divide-zinc-100 dark:divide-white/5">
          {RELATIONS.map(({ key, from, to }) => (
            <li
              key={key}
              className={`${detailStyles.row} flex flex-wrap items-center gap-x-4 text-[13px]`}
            >
              <span className="w-72 truncate font-medium">{t(`relations.${key}`)}</span>
              <span className="flex flex-1 flex-wrap items-center gap-x-3 text-zinc-500 dark:text-zinc-400">
                <DocLinks ids={from} />
                <ArrowRightIcon className="size-3 shrink-0 text-zinc-400" />
                {to.length > 0 ? <DocLinks ids={to} /> : t("relations.nothing")}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </PageContainer>
  );
}
