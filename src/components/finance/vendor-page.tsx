"use client";

import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import { ArchiveBoxIcon, DocumentPlusIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/20/solid";
import { BanknotesIcon, ClipboardDocumentListIcon, DocumentTextIcon, InboxArrowDownIcon } from "@heroicons/react/24/outline";
import type { ApInvoice, ApPayment, GoodsReceipt, PurchaseOrder } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useNavIcon } from "@/components/app/use-nav-icon";
import { OrderNumber } from "@/components/orders/fulfilment";
import { BillingBadge, OrderStatusBadge, PostStatusBadge } from "@/components/orders/status-badges";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonGroup, buttonStyles } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DetailMeta, DetailSection, detailStyles } from "@/components/ui/detail";
import { EmptyState, QueryError } from "@/components/ui/page";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { DOCS, isOverdue } from "@/lib/finance";
import { today, useFormatDay, useFormatMoney } from "@/lib/format";
import { ORDERS } from "@/lib/orders";
import { useParty } from "./lookups";
import { ArchiveDialog } from "./parties-page";
import { ActiveBadge, DocStatusBadge } from "./status-badges";

const TABS = ["orders", "receipts", "bills", "payments"] as const;
type TabId = (typeof TABS)[number];

const doc = DOCS.ap;

/**
 * A vendor's own page: who they are on top, and everything bought from them in tabs (purchase
 * orders, goods receipts, bills, payments). The tab is kept in the URL (`?tab=bills`) so a link
 * opens on it; only the open tab loads its list.
 */
export function VendorPage({ vendorId }: { vendorId: string }) {
  const t = useTranslations("parties");
  const tv = useTranslations("parties.vendorPage");
  const tc = useTranslations("common");
  const router = useRouter();
  const params = useSearchParams();
  const navIcon = useNavIcon();
  const query = useParty("ap", vendorId);
  const [archiving, setArchiving] = useState(false);

  const requested = params.get("tab");
  const selected = Math.max(0, TABS.indexOf(requested as TabId));

  if (query.isPending) return <div aria-busy="true" className="h-80 animate-pulse bg-zinc-100 dark:bg-white/5" />;
  if (query.isError) {
    return (
      <div className={detailStyles.stack}>
        <BackLink href={doc.partiesHref}>{t("title.vendor")}</BackLink>
        <DetailSection>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </DetailSection>
      </div>
    );
  }

  const vendor = query.data;
  const archived = vendor.status === "archived";
  const address = vendor.address;
  const addressText = [
    [address?.line1, address?.line2].filter(Boolean).join(", "),
    [address?.village, address?.subDistrict, address?.district].filter(Boolean).join(", "),
    [address?.province, address?.postalCode].filter(Boolean).join(" "),
    address?.country,
  ]
    .filter(Boolean)
    .join(" · ");

  function selectTab(index: number) {
    const next = new URLSearchParams(params.toString());
    next.set("tab", TABS[index]);
    router.replace(`?${next.toString()}`, { scroll: false });
  }

  const tabClass =
    "relative -mb-px inline-flex items-center gap-2 border-b-2 border-transparent px-1 pb-2.5 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus:outline-none data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-brand-600 data-selected:border-brand-600 data-selected:text-zinc-900 dark:text-zinc-400 dark:hover:text-white dark:data-selected:border-brand-500 dark:data-selected:text-white";
  const tabIcons = [ClipboardDocumentListIcon, InboxArrowDownIcon, DocumentTextIcon, BanknotesIcon];

  return (
    <div className={detailStyles.stack}>
      <BackLink href={doc.partiesHref}>{t("title.vendor")}</BackLink>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={`flex items-center gap-2 ${detailStyles.title}`}>
              {navIcon && <navIcon.icon aria-hidden="true" className="size-5 shrink-0 text-brand-600 dark:text-brand-400" />}
              <span className="min-w-0">{vendor.name}</span>
            </h1>
            <ActiveBadge status={vendor.status} />
          </div>
          <p className={detailStyles.subtitle}>{vendor.code}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonGroup>
            <Link href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/edit?from=detail`} className={buttonStyles("secondary")}>
              <PencilSquareIcon aria-hidden="true" className="size-5" />
              {tc("edit")}
            </Link>
            {!archived && (
              <Button variant="secondary" onClick={() => setArchiving(true)}>
                <ArchiveBoxIcon aria-hidden="true" className="size-5" />
                {tc("archive")}
              </Button>
            )}
          </ButtonGroup>
          {!archived && (
            <ButtonGroup>
              <Link href={`${ORDERS.purchase_order.href}/new?vendor=${vendorId}`} className={buttonStyles("secondary")}>
                <PlusIcon aria-hidden="true" className="size-5" />
                {tv("newOrder")}
              </Link>
              <Link href={`${doc.invoicesHref}/new?${doc.partyParam}=${vendorId}`} className={buttonStyles("secondary")}>
                <DocumentPlusIcon aria-hidden="true" className="size-5" />
                {tv("newBill")}
              </Link>
            </ButtonGroup>
          )}
        </div>
      </div>

      <DetailSection>
        <dl className="grid gap-x-6 gap-y-3 px-(--gutter) py-3 sm:grid-cols-2 lg:grid-cols-5">
          <DetailMeta label={t("email")}>{vendor.email || "—"}</DetailMeta>
          <DetailMeta label={t("phone")}>{vendor.phone || "—"}</DetailMeta>
          <DetailMeta label={t("taxId")}>{vendor.taxId || "—"}</DetailMeta>
          <DetailMeta label={t("paymentTerms")}>{t("termsDays", { days: vendor.paymentTermsDays ?? 0 })}</DetailMeta>
          <DetailMeta label={t("address")} className="sm:col-span-2 lg:col-span-1">
            {addressText || "—"}
          </DetailMeta>
        </dl>
      </DetailSection>

      <TabGroup selectedIndex={selected} onChange={selectTab}>
        <TabList className="bleed flex gap-6 overflow-x-auto border-b border-zinc-200 px-(--gutter) dark:border-white/10">
          {TABS.map((id, index) => {
            const Icon = tabIcons[index];
            return (
              <Tab key={id} className={tabClass}>
                <Icon aria-hidden="true" className="size-4" />
                {tv(`tabs.${id}`)}
              </Tab>
            );
          })}
        </TabList>
        <TabPanels className="mt-3">
          <TabPanel className="focus:outline-none">
            <OrdersTab vendorId={vendorId} archived={archived} />
          </TabPanel>
          <TabPanel className="focus:outline-none">
            <ReceiptsTab vendorId={vendorId} />
          </TabPanel>
          <TabPanel className="focus:outline-none">
            <BillsTab vendorId={vendorId} archived={archived} />
          </TabPanel>
          <TabPanel className="focus:outline-none">
            <PaymentsTab vendorId={vendorId} archived={archived} />
          </TabPanel>
        </TabPanels>
      </TabGroup>

      <ArchiveDialog kind="ap" party={archiving ? vendor : null} onClose={() => setArchiving(false)} />
    </div>
  );
}

const linkClass =
  "font-medium text-zinc-900 hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-white dark:hover:text-brand-400";

function OrdersTab({ vendorId, archived }: { vendorId: string; archived: boolean }) {
  const t = useTranslations("orders");
  const tv = useTranslations("parties.vendorPage");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const list = useCursorList("/v1/purchasing/orders", { filters: { vendorId } as never });
  const columns: Column<PurchaseOrder>[] = [
    {
      id: "number",
      header: t("number.purchase_order"),
      cell: (order) => (
        <Link href={`${ORDERS.purchase_order.href}/${encodeURIComponent(order.id)}`} className={linkClass}>
          {order.number}
        </Link>
      ),
    },
    { id: "date", header: t("date.purchase_order"), hideBelow: "md", cell: (order) => formatDay(order.orderDate) },
    {
      id: "expected",
      header: t("secondDate.purchase_order"),
      hideBelow: "lg",
      cell: (order) => (order.expectedDate ? formatDay(order.expectedDate) : "—"),
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (order) => <span className="font-medium text-zinc-900 dark:text-white">{formatMoney(order.total, order.currency)}</span>,
    },
    { id: "status", header: t("statusLabel"), cell: (order) => <OrderStatusBadge status={order.status} /> },
  ];
  return (
    <DataTable
      list={list}
      columns={columns}
      rowKey={(order) => order.id}
      empty={
        <EmptyState
          icon={ClipboardDocumentListIcon}
          title={tv("emptyOrders")}
          description={tv("emptyOrdersBody")}
          action={
            archived ? undefined : (
              <Link href={`${ORDERS.purchase_order.href}/new?vendor=${vendorId}`} className={buttonStyles("primary")}>
                <PlusIcon aria-hidden="true" className="size-5" />
                {tv("newOrder")}
              </Link>
            )
          }
        />
      }
    />
  );
}

function ReceiptsTab({ vendorId }: { vendorId: string }) {
  const t = useTranslations("fulfilment");
  const tv = useTranslations("parties.vendorPage");
  const formatDay = useFormatDay();
  const list = useCursorList("/v1/purchasing/receipts", { filters: { vendorId } as never });
  const columns: Column<GoodsReceipt>[] = [
    {
      id: "number",
      header: t("number.receipt"),
      cell: (receipt) => <span className="font-medium text-zinc-900 dark:text-white">{receipt.number}</span>,
    },
    {
      id: "order",
      header: t("order.receipt"),
      hideBelow: "sm",
      cell: (receipt) => <OrderNumber kind="receipt" id={receipt.purchaseOrderId} />,
    },
    { id: "date", header: t("date"), hideBelow: "md", cell: (receipt) => formatDay(receipt.receivedDate) },
    { id: "status", header: t("status"), cell: (receipt) => <PostStatusBadge status={receipt.status} /> },
    {
      id: "billing",
      header: t("billingStatus"),
      hideBelow: "md",
      cell: (receipt) => (receipt.status === "posted" ? <BillingBadge status={receipt.billingStatus} /> : "—"),
    },
    {
      id: "bill",
      header: t("viewBill"),
      srOnly: true,
      align: "right",
      cell: (receipt) =>
        receipt.billId ? (
          <Link href={`${doc.invoicesHref}/${encodeURIComponent(receipt.billId)}`} className="text-brand-700 hover:underline dark:text-brand-400">
            {t("viewBill")}
          </Link>
        ) : null,
    },
  ];
  return (
    <DataTable
      list={list}
      columns={columns}
      rowKey={(receipt) => receipt.id}
      empty={<EmptyState icon={InboxArrowDownIcon} title={tv("emptyReceipts")} description={tv("emptyReceiptsBody")} />}
    />
  );
}

function BillsTab({ vendorId, archived }: { vendorId: string; archived: boolean }) {
  const t = useTranslations("documents");
  const tv = useTranslations("parties.vendorPage");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const now = today();
  const list = useCursorList(doc.invoicesPath, { filters: { vendorId } as never });
  const columns: Column<ApInvoice>[] = [
    {
      id: "number",
      header: t("number.ap"),
      cell: (bill) => (
        <div className="min-w-0">
          <Link href={`${doc.invoicesHref}/${encodeURIComponent(bill.id)}`} className={linkClass}>
            {bill.number}
          </Link>
          {bill.vendorInvoiceNumber && <p className="text-xs text-zinc-500 dark:text-zinc-400">{bill.vendorInvoiceNumber}</p>}
        </div>
      ),
    },
    { id: "date", header: t("invoiceDate"), hideBelow: "xl", cell: (bill) => formatDay(bill.invoiceDate) },
    {
      id: "due",
      header: t("dueDate"),
      hideBelow: "md",
      cell: (bill) => (
        <span className="flex items-center gap-2">
          {formatDay(bill.dueDate)}
          {isOverdue(bill, now) && <Badge tone="warning">{t("overdue")}</Badge>}
        </span>
      ),
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (bill) => <span className="font-medium text-zinc-900 dark:text-white">{formatMoney(bill.total, bill.currency)}</span>,
    },
    {
      id: "due-amount",
      header: t("amountDue"),
      align: "right",
      hideBelow: "md",
      cell: (bill) => (bill.status === "draft" || bill.status === "void" ? "—" : formatMoney(bill.amountDue, bill.currency)),
    },
    { id: "status", header: t("status"), cell: (bill) => <DocStatusBadge status={bill.status} /> },
  ];
  return (
    <DataTable
      list={list}
      columns={columns}
      rowKey={(bill) => bill.id}
      empty={
        <EmptyState
          icon={DocumentTextIcon}
          title={tv("emptyBills")}
          description={tv("emptyBillsBody")}
          action={
            archived ? undefined : (
              <Link href={`${doc.invoicesHref}/new?${doc.partyParam}=${vendorId}`} className={buttonStyles("primary")}>
                <PlusIcon aria-hidden="true" className="size-5" />
                {tv("newBill")}
              </Link>
            )
          }
        />
      }
    />
  );
}

function PaymentsTab({ vendorId, archived }: { vendorId: string; archived: boolean }) {
  const t = useTranslations("payments");
  const tv = useTranslations("parties.vendorPage");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const list = useCursorList(doc.paymentsPath, { filters: { vendorId } as never });
  const columns: Column<ApPayment>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (payment) => (
        <Link href={`${doc.paymentsHref}/${encodeURIComponent(payment.id)}`} className={linkClass}>
          {formatDay(payment.paymentDate)}
        </Link>
      ),
    },
    {
      id: "method",
      header: t("method"),
      hideBelow: "md",
      cell: (payment) => (payment.method ? <Badge>{t(`methods.${payment.method}`)}</Badge> : "—"),
    },
    {
      id: "reference",
      header: t("reference"),
      hideBelow: "lg",
      cell: (payment) => <span className="text-zinc-600 dark:text-zinc-300">{payment.reference ?? "—"}</span>,
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (payment) => <span className="font-medium text-zinc-900 dark:text-white">{formatMoney(payment.amount, payment.currency)}</span>,
    },
    {
      id: "unallocated",
      header: t("unallocated"),
      align: "right",
      hideBelow: "md",
      cell: (payment) =>
        payment.unallocatedAmount && Number(payment.unallocatedAmount) > 0 ? (
          <span className="font-medium text-amber-700 dark:text-amber-400">{formatMoney(payment.unallocatedAmount, payment.currency)}</span>
        ) : (
          <span className="text-zinc-400">—</span>
        ),
    },
  ];
  return (
    <DataTable
      list={list}
      columns={columns}
      rowKey={(payment) => payment.id}
      empty={
        <EmptyState
          icon={BanknotesIcon}
          title={tv("emptyPayments")}
          description={tv("emptyPaymentsBody")}
          action={
            archived ? undefined : (
              <Link href={`${doc.paymentsHref}/new?vendor=${vendorId}`} className={buttonStyles("primary")}>
                <PlusIcon aria-hidden="true" className="size-5" />
                {tv("recordPayment")}
              </Link>
            )
          }
        />
      }
    />
  );
}
