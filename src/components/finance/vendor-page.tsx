"use client";

import {
  ArchiveBoxIcon,
  DocumentPlusIcon,
  EyeIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PlusIcon,
  XCircleIcon,
  XMarkIcon,
} from "@heroicons/react/20/solid";
import {
  BanknotesIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  InboxArrowDownIcon,
} from "@heroicons/react/24/outline";
import type { GoodsReceipt, PurchaseOrder } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useNavIcon } from "@/components/app/use-nav-icon";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { OrderNumbers } from "@/components/orders/fulfilment";
import { BillingBadge, OrderStatusBadge, PostStatusBadge } from "@/components/orders/status-badges";
import { TextLink } from "@/components/ui/text-link";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RowMenu } from "@/components/ui/row-menu";
import { SearchField } from "@/components/ui/search-field";
import { Button, ButtonGroup } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { type Column, DataTable } from "@/components/ui/data-table";
import { detailStyles, Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { invalidateOperations } from "@/lib/api/invalidate";
import {
  cancelPurchaseOrder,
  closePurchaseOrder,
  submitPurchaseOrder,
} from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { newIdempotencyKey } from "@/lib/forms";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { DOCS } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { ORDERS, type OrderStatus } from "@/lib/orders";
import { useParty } from "./lookups";
import { ArchiveDialog } from "./parties-page";
import { isPageEnabled } from "@/lib/enabled-pages";
import { PartyInsights } from "./party-insights";
import {
  InvoicesTab,
  PartyInfoBand,
  PartyPageState,
  PartyTabs,
  PaymentsTab,
} from "./party-page-parts";
import { ActiveBadge } from "./status-badges";

const doc = DOCS.ap;

/**
 * A vendor's own page: who they are on top, and everything bought from them in tabs (purchase
 * orders, goods receipts, bills, payments). The tab is kept in the URL (`?tab=bills`) so a link
 * opens on it; only the open tab loads its list.
 */
export function VendorPage({ vendorId }: { vendorId: string }) {
  const tv = useTranslations("parties.vendorPage");
  const tc = useTranslations("common");
  const t = useTranslations("shell");
  const navIcon = useNavIcon();
  const query = useParty("ap", vendorId);
  const [archiving, setArchiving] = useState(false);
  useBreadcrumbTrail([
    { label: t("nav.vendors"), href: doc.partiesHref },
    { label: query.data?.name ?? vendorId },
  ]);

  if (!query.data) return <PartyPageState query={query} />;

  const vendor = query.data;
  const archived = vendor.status === "archived";
  return (
    <PageContainer>
      <PageHeader
        title={vendor.name}
        // icon={BeakerIcon}
        description={vendor.code}
        actions={
          <div className="flex flex-wrap gap-3">
            <ButtonGroup>
              <TextLink
                href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/edit?from=detail`}
                variant="secondary"
              >
                <PencilSquareIcon aria-hidden="true" className="size-5" />
                {tc("edit")}
              </TextLink>
              {!archived && (
                <Can>
                  <Button variant="secondary" onClick={() => setArchiving(true)}>
                    <ArchiveBoxIcon aria-hidden="true" className="size-5" />
                    {tc("archive")}
                  </Button>
                </Can>
              )}
            </ButtonGroup>
            {!archived &&
              (isPageEnabled("/purchases/orders") || isPageEnabled(doc.invoicesHref)) && (
                <ButtonGroup>
                  <TextLink
                    href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/orders`}
                    variant="secondary"
                  >
                    <PlusIcon aria-hidden="true" className="size-5" />
                    {tv("newOrder")}
                  </TextLink>
                  <TextLink
                    href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/bills`}
                    variant="secondary"
                  >
                    <DocumentPlusIcon aria-hidden="true" className="size-5" />
                    {tv("newBill")}
                  </TextLink>
                </ButtonGroup>
              )}
          </div>
        }
      />

      <Section.Wrapper>
        <Section>
          <PartyInfoBand party={vendor} />
        </Section>

        <Section>
          <PartyInsights kind="ap" partyId={vendorId} />
        </Section>

        <Suspense>
          <PartyTabs
            tabs={[
              {
                id: "orders",
                href: "/purchases/orders",
                label: tv("tabs.orders"),
                icon: ClipboardDocumentListIcon,
                panel: <OrdersTab vendorId={vendorId} archived={archived} />,
              },
              {
                id: "receipts",
                href: "/purchases/receipts",
                label: tv("tabs.receipts"),
                icon: InboxArrowDownIcon,
                panel: <ReceiptsTab vendorId={vendorId} archived={archived} />,
              },
              {
                id: "bills",
                href: "/purchases/bills",
                label: tv("tabs.bills"),
                icon: DocumentTextIcon,
                panel: <InvoicesTab kind="ap" partyId={vendorId} archived={archived} />,
              },
              {
                id: "payments",
                href: "/purchases/payments",
                label: tv("tabs.payments"),
                icon: BanknotesIcon,
                panel: <PaymentsTab kind="ap" partyId={vendorId} archived={archived} />,
              },
            ]}
          />
        </Suspense>
      </Section.Wrapper>

      <div>
        <ArchiveDialog
          kind="ap"
          party={archiving ? vendor : null}
          onClose={() => setArchiving(false)}
        />
      </div>
    </PageContainer>
  );
}

type OrderAction = "submit" | "close" | "cancel";

/** What each order action calls, which statuses allow it, and its success toast (key in `orders`). */
const ORDER_ACTIONS: Record<
  OrderAction,
  {
    when: readonly string[];
    call: typeof submitPurchaseOrder;
    toast: "submittedToast" | "closedToast" | "cancelledToast";
  }
> = {
  submit: { when: ["draft"], call: submitPurchaseOrder, toast: "submittedToast" },
  close: {
    when: ["approved", "partially_received"],
    call: closePurchaseOrder,
    toast: "closedToast",
  },
  cancel: {
    when: ["draft", "pending_approval", "approved"],
    call: cancelPurchaseOrder,
    toast: "cancelledToast",
  },
};

function OrdersTab({ vendorId, archived }: { vendorId: string; archived: boolean }) {
  const t = useTranslations("orders");
  const tv = useTranslations("parties.vendorPage");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const tc = useTranslations("common");
  const ts = useTranslations("orders.status");
  const [status, setStatus] = useUrlParam<OrderStatus | "all">("orders_status", "all", [
    "all",
    ...ORDERS.purchase_order.statuses,
  ]);
  const [query, setQuery] = useUrlSearch("orders_q");
  const [confirming, setConfirming] = useState<{
    action: OrderAction;
    orders: PurchaseOrder[];
    clear?: () => void;
  } | null>(null);
  const router = useRouter();
  const queryClient = useQueryClient();
  const errorMessage = useApiErrorMessage();
  const list = useCursorList("/v1/purchasing/orders", {
    filters: { vendorId, ...(status !== "all" && { status }) } as never,
  });
  // The list endpoint has no text search yet: filter the loaded rows by number.
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? list.rows.filter((order) => order.number.toLowerCase().includes(needle))
    : list.rows;
  const shown = { ...list, rows };

  /** Runs one action on each order in turn (there is no bulk endpoint), then reports the tally. */
  async function apply(action: OrderAction, orders: PurchaseOrder[], clear?: () => void) {
    const eligible = orders.filter((order) => ORDER_ACTIONS[action].when.includes(order.status));
    let done = 0;
    let failure: string | null = null;
    for (const order of eligible) {
      const result = await ORDER_ACTIONS[action].call(order.id, newIdempotencyKey());
      if (result.ok) done += 1;
      else failure ??= errorMessage(result);
    }
    await invalidateOperations(queryClient);
    clear?.();
    if (eligible.length === 1 && done === 1)
      toast.success(t(ORDER_ACTIONS[action].toast, { number: eligible[0].number }));
    else if (done > 0) toast.success(tv("batchDone", { count: done }));
    if (failure)
      toast.error(
        eligible.length > 1
          ? tv("batchFailed", { count: eligible.length - done, message: failure })
          : failure,
      );
    return failure === null;
  }

  const actionMeta = {
    submit: { label: t("submit"), icon: PaperAirplaneIcon },
    close: { label: t("close"), icon: XCircleIcon },
    cancel: { label: t("cancel"), icon: XMarkIcon, tone: "danger" as const },
  };
  /** Submit runs straight away; close and cancel ask first. */
  const request = (action: OrderAction, orders: PurchaseOrder[], clear?: () => void) =>
    action === "submit"
      ? void apply(action, orders, clear)
      : setConfirming({ action, orders, clear });
  const columns: Column<PurchaseOrder>[] = [
    {
      id: "number",
      header: t("number.purchase_order"),
      cell: (order) => (
        <TextLink
          href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/orders/${encodeURIComponent(order.id)}`}
        >
          {order.number}
        </TextLink>
      ),
    },
    {
      id: "date",
      header: t("date.purchase_order"),
      hideBelow: "md",
      cell: (order) => formatDay(order.orderDate),
    },
    {
      id: "expected",
      header: t("secondDate.purchase_order"),
      hideBelow: "lg",
      cell: (order) => (order.expectedDate ? formatDay(order.expectedDate) : "—"),
    },
    {
      id: "items",
      header: tv("items"),
      align: "right",
      hideBelow: "sm",
      cell: (order) => order.lines.length,
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (order) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(order.total, order.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("statusLabel"),
      cell: (order) => <OrderStatusBadge status={order.status} />,
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (order) => {
        const orderHref = `${doc.partiesHref}/${encodeURIComponent(vendorId)}/orders/${encodeURIComponent(order.id)}`;
        return (
          <RowMenu
            items={[
              {
                label: tc("view"),
                icon: EyeIcon,
                view: true,
                onClick: () => router.push(orderHref),
              },
              {
                label: t("edit"),
                icon: PencilSquareIcon,
                hidden: order.status !== "draft",
                onClick: () => router.push(`${orderHref}/edit`),
              },
              ...(Object.keys(ORDER_ACTIONS) as OrderAction[]).map((action) => ({
                ...actionMeta[action],
                hidden: !ORDER_ACTIONS[action].when.includes(order.status),
                onClick: () => request(action, [order]),
              })),
            ]}
          />
        );
      },
    },
  ];
  return (
    <>
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={
          confirming && confirming.orders.length === 1
            ? t(confirming.action === "cancel" ? "cancelTitle" : "closeTitle", {
                number: confirming.orders[0].number,
              })
            : tv(confirming?.action === "cancel" ? "batchCancelTitle" : "batchCloseTitle", {
                count: confirming?.orders.length ?? 0,
              })
        }
        description={
          confirming?.action === "cancel" ? t("cancelBody.purchase_order") : t("closeBody")
        }
        confirmLabel={confirming?.action === "cancel" ? t("cancelSubmit") : t("closeSubmit")}
        onConfirm={() =>
          confirming
            ? apply(confirming.action, confirming.orders, confirming.clear)
            : Promise.resolve(true)
        }
      />
      <DataTable
        list={shown}
        columns={columns}
        rowKey={(order) => order.id}
        bulkAction={(selectedRows, clear) => (
          <>
            {(Object.keys(ORDER_ACTIONS) as OrderAction[]).map((action) => {
              const count = selectedRows.filter((order) =>
                ORDER_ACTIONS[action].when.includes(order.status),
              ).length;
              return (
                <Button
                  key={action}
                  variant="secondary"
                  size="sm"
                  disabled={count === 0}
                  onClick={() => request(action, selectedRows, clear)}
                >
                  {actionMeta[action].label} ({count})
                </Button>
              );
            })}
          </>
        )}
        filtered={status !== "all" || needle !== ""}
        search={
          <SearchField
            label={tv("searchOrders")}
            placeholder={tv("searchOrders")}
            value={query}
            onChange={setQuery}
          />
        }
        actions={
          archived ? undefined : (
            <TextLink
              href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/orders`}
              variant="primary"
            >
              <PlusIcon aria-hidden="true" className="size-5" />
              {tv("newOrder")}
            </TextLink>
          )
        }
        filters={
          <SegmentedControl
            label={t("statusLabel")}
            size="sm"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: tc("all") },
              ...ORDERS.purchase_order.statuses.map((value) => ({ value, label: ts(value) })),
            ]}
          />
        }
        empty={
          <EmptyState
            icon={ClipboardDocumentListIcon}
            title={tv("emptyOrders")}
            description={tv("emptyOrdersBody")}
            action={
              archived ? undefined : (
                <TextLink
                  href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/orders`}
                  variant="primary"
                >
                  <PlusIcon aria-hidden="true" className="size-5" />
                  {tv("newOrder")}
                </TextLink>
              )
            }
          />
        }
      />
    </>
  );
}

function ReceiptsTab({ vendorId, archived }: { vendorId: string; archived: boolean }) {
  const t = useTranslations("fulfilment");
  const tv = useTranslations("parties.vendorPage");
  const formatDay = useFormatDay();
  const tc = useTranslations("common");
  const [status, setStatus] = useUrlParam<"all" | "draft" | "posted">("receipts_status", "all", [
    "all",
    "draft",
    "posted",
  ]);
  const [query, setQuery] = useUrlSearch("receipts_q");
  const list = useCursorList("/v1/purchasing/receipts", {
    filters: { vendorId, ...(status !== "all" && { status }) } as never,
  });
  // The list endpoint has no text search yet: filter the loaded rows by number.
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? list.rows.filter((receipt) => receipt.number.toLowerCase().includes(needle))
    : list.rows;
  const shown = { ...list, rows };
  const columns: Column<GoodsReceipt>[] = [
    {
      id: "number",
      header: t("number.receipt"),
      cell: (receipt) => (
        <TextLink
          href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/receipts/${encodeURIComponent(receipt.id)}`}
        >
          {receipt.number}
        </TextLink>
      ),
    },
    {
      id: "order",
      header: t("order.receipt"),
      hideBelow: "sm",
      cell: (receipt) => <OrderNumbers kind="receipt" ids={receipt.purchaseOrderIds} />,
    },
    {
      id: "date",
      header: t("date"),
      hideBelow: "md",
      cell: (receipt) => formatDay(receipt.receivedDate),
    },
    {
      id: "status",
      header: t("status"),
      cell: (receipt) => <PostStatusBadge status={receipt.status} />,
    },
    {
      id: "billing",
      header: t("billingStatus"),
      hideBelow: "md",
      cell: (receipt) =>
        receipt.status === "posted" ? <BillingBadge status={receipt.billingStatus} /> : "—",
    },
    {
      id: "bill",
      header: t("viewBill"),
      srOnly: true,
      align: "right",
      cell: (receipt) =>
        receipt.billId ? (
          <TextLink href={`${doc.invoicesHref}/${encodeURIComponent(receipt.billId)}`}>
            {t("viewBill")}
          </TextLink>
        ) : null,
    },
  ];
  const newReceiptHref = `${doc.partiesHref}/${encodeURIComponent(vendorId)}/receipts`;
  return (
    <>
      <DataTable
        list={shown}
        columns={columns}
        rowKey={(receipt) => receipt.id}
        filtered={status !== "all" || needle !== ""}
        search={
          <SearchField
            label={tv("searchReceipts")}
            placeholder={tv("searchReceipts")}
            value={query}
            onChange={setQuery}
          />
        }
        actions={
          archived ? undefined : (
            <TextLink href={newReceiptHref} variant="primary">
              <InboxArrowDownIcon aria-hidden="true" className="size-5" />
              {tv("receiveGoods")}
            </TextLink>
          )
        }
        filters={
          <SegmentedControl
            label={t("status")}
            size="sm"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: tc("all") },
              { value: "draft", label: t("draft") },
              { value: "posted", label: t("posted") },
            ]}
          />
        }
        empty={
          <EmptyState
            icon={InboxArrowDownIcon}
            title={tv("emptyReceipts")}
            description={tv("emptyReceiptsBody")}
            action={
              archived ? undefined : (
                <TextLink href={newReceiptHref} variant="primary">
                  <InboxArrowDownIcon aria-hidden="true" className="size-5" />
                  {tv("receiveGoods")}
                </TextLink>
              )
            }
          />
        }
      />
    </>
  );
}
