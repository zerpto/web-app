"use client";

import {
  ArchiveBoxIcon,
  DocumentPlusIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/20/solid";
import {
  BanknotesIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import type { Delivery, SalesOrder } from "@zerpto/sdk";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useNavIcon } from "@/components/app/use-nav-icon";
import { OrderNumber } from "@/components/orders/fulfilment";
import { OrderStatusBadge, PostStatusBadge } from "@/components/orders/status-badges";
import { TextLink } from "@/components/ui/text-link";
import { Button, ButtonGroup } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { detailStyles } from "@/components/ui/detail";
import { EmptyState } from "@/components/ui/page";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { DOCS } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { ORDERS, type OrderStatus } from "@/lib/orders";
import { useParty } from "./lookups";
import { isPageEnabled } from "@/lib/enabled-pages";
import { PartyInsights } from "./party-insights";
import {
  InvoicesTab,
  PartyInfoBand,
  PartyPageState,
  PartyTabs,
  PaymentsTab,
  PickOrderDialog,
} from "./party-page-parts";
import { ArchiveDialog } from "./parties-page";
import { ActiveBadge } from "./status-badges";

const doc = DOCS.ar;

/**
 * A customer's own page, laid out like a vendor's: who they are on top, insights, and everything
 * sold to them in tabs (sales orders, deliveries, invoices, payments). The tab is kept in the URL
 * (`?tab=invoices`) so a link opens on it; only the open tab loads its list.
 */
export function CustomerPage({ customerId }: { customerId: string }) {
  const tu = useTranslations("parties.customerPage");
  const tc = useTranslations("common");
  const navIcon = useNavIcon();
  const query = useParty("ar", customerId);
  const [archiving, setArchiving] = useState(false);

  if (!query.data) return <PartyPageState query={query} />;

  const customer = query.data;
  const archived = customer.status === "archived";
  const customerHref = `${doc.partiesHref}/${encodeURIComponent(customerId)}`;

  return (
    <div className={detailStyles.stack}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={`flex items-center gap-2 ${detailStyles.title}`}>
              {navIcon && (
                <navIcon.icon
                  aria-hidden="true"
                  className="text-brand-600 dark:text-brand-400 size-5 shrink-0"
                />
              )}
              <span className="min-w-0">{customer.name}</span>
            </h1>
            <ActiveBadge status={customer.status} />
          </div>
          <p className={detailStyles.subtitle}>{customer.code}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonGroup>
            <TextLink href={`${customerHref}/edit?from=detail`} variant="secondary">
              <PencilSquareIcon aria-hidden="true" className="size-5" />
              {tc("edit")}
            </TextLink>
            {!archived && (
              <Button variant="secondary" onClick={() => setArchiving(true)}>
                <ArchiveBoxIcon aria-hidden="true" className="size-5" />
                {tc("archive")}
              </Button>
            )}
          </ButtonGroup>
          {!archived && (isPageEnabled("/sales/orders") || isPageEnabled(doc.invoicesHref)) && (
            <ButtonGroup>
              <TextLink href={`/sales/orders/new?customer=${customerId}`} variant="secondary">
                <PlusIcon aria-hidden="true" className="size-5" />
                {tu("newOrder")}
              </TextLink>
              <TextLink
                href={`${doc.invoicesHref}/new?${doc.partyParam}=${customerId}`}
                variant="secondary"
              >
                <DocumentPlusIcon aria-hidden="true" className="size-5" />
                {tu("newInvoice")}
              </TextLink>
            </ButtonGroup>
          )}
        </div>
      </div>

      <PartyInfoBand party={customer} />

      <PartyInsights kind="ar" partyId={customerId} />

      <PartyTabs
        tabs={[
          {
            id: "orders",
            href: "/sales/orders",
            label: tu("tabs.orders"),
            icon: ClipboardDocumentListIcon,
            panel: <OrdersTab customerId={customerId} archived={archived} />,
          },
          {
            id: "deliveries",
            href: "/sales/deliveries",
            label: tu("tabs.deliveries"),
            icon: TruckIcon,
            panel: <DeliveriesTab customerId={customerId} archived={archived} />,
          },
          {
            id: "invoices",
            href: "/sales/invoices",
            label: tu("tabs.invoices"),
            icon: DocumentTextIcon,
            panel: <InvoicesTab kind="ar" partyId={customerId} archived={archived} />,
          },
          {
            id: "payments",
            href: "/sales/payments",
            label: tu("tabs.payments"),
            icon: BanknotesIcon,
            panel: <PaymentsTab kind="ar" partyId={customerId} archived={archived} />,
          },
        ]}
      />

      <ArchiveDialog
        kind="ar"
        party={archiving ? customer : null}
        onClose={() => setArchiving(false)}
      />
    </div>
  );
}

function OrdersTab({ customerId, archived }: { customerId: string; archived: boolean }) {
  const t = useTranslations("orders");
  const tv = useTranslations("parties.vendorPage");
  const tu = useTranslations("parties.customerPage");
  const tc = useTranslations("common");
  const ts = useTranslations("orders.status");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [status, setStatus] = useUrlParam<OrderStatus | "all">("orders_status", "all", [
    "all",
    ...ORDERS.sales_order.statuses,
  ]);
  const [query, setQuery] = useUrlSearch("orders_q");
  const customerHref = `${doc.partiesHref}/${encodeURIComponent(customerId)}`;
  const list = useCursorList("/v1/sales/orders", {
    filters: { customerId, ...(status !== "all" && { status }) } as never,
  });
  // The list endpoint has no text search yet: filter the loaded rows by number.
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? list.rows.filter((order) => order.number.toLowerCase().includes(needle))
    : list.rows;
  const shown = { ...list, rows };
  const create = archived ? undefined : (
    <TextLink href={`/sales/orders/new?customer=${customerId}`} variant="primary">
      <PlusIcon aria-hidden="true" className="size-5" />
      {tu("newOrder")}
    </TextLink>
  );

  const columns: Column<SalesOrder>[] = [
    {
      id: "number",
      header: t("number.sales_order"),
      cell: (order) => (
        <TextLink href={`${customerHref}/orders/${encodeURIComponent(order.id)}`}>
          {order.number}
        </TextLink>
      ),
    },
    {
      id: "date",
      header: t("date.sales_order"),
      hideBelow: "md",
      cell: (order) => formatDay(order.orderDate),
    },
    {
      id: "delivery",
      header: t("secondDate.sales_order"),
      hideBelow: "lg",
      cell: (order) => (order.deliveryDate ? formatDay(order.deliveryDate) : "—"),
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
  ];

  return (
    <DataTable
      list={shown}
      columns={columns}
      rowKey={(order) => order.id}
      filtered={status !== "all" || needle !== ""}
      search={
        <SearchField
          label={tu("searchOrders")}
          placeholder={tu("searchOrders")}
          value={query}
          onChange={setQuery}
        />
      }
      actions={create}
      filters={
        <SegmentedControl
          label={t("statusLabel")}
          size="sm"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: tc("all") },
            ...ORDERS.sales_order.statuses.map((value) => ({ value, label: ts(value) })),
          ]}
        />
      }
      empty={
        <EmptyState
          icon={ClipboardDocumentListIcon}
          title={tu("emptyOrders")}
          description={tu("emptyOrdersBody")}
          action={create}
        />
      }
    />
  );
}

/**
 * Deliveries have no customer filter in the API, only an order one, so they are matched to the
 * customer through the customer's sales orders (both lists are loaded in full).
 */
function DeliveriesTab({ customerId, archived }: { customerId: string; archived: boolean }) {
  const t = useTranslations("fulfilment");
  const tu = useTranslations("parties.customerPage");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const format = useFormatter();
  const [status, setStatus] = useUrlParam<"all" | "draft" | "posted">("deliveries_status", "all", [
    "all",
    "draft",
    "posted",
  ]);
  const [query, setQuery] = useUrlSearch("deliveries_q");
  const [delivering, setDelivering] = useState(false);
  const customerHref = `${doc.partiesHref}/${encodeURIComponent(customerId)}`;
  const orders = useAllRows("/v1/sales/orders", { filters: { customerId } as never });
  const deliveries = useAllRows("/v1/sales/deliveries", {
    filters: { ...(status !== "all" && { status }) } as never,
  });

  const orderIds = new Set(orders.rows.map((order) => order.id));
  // The list endpoint has no text search yet: filter the loaded rows by number.
  const needle = query.trim().toLowerCase();
  const list = {
    ...deliveries,
    rows: deliveries.rows.filter(
      (delivery) =>
        orderIds.has(delivery.salesOrderId) &&
        (!needle || delivery.number.toLowerCase().includes(needle)),
    ),
    isPending: orders.isPending || deliveries.isPending,
    isError: orders.isError || deliveries.isError,
    error: orders.error ?? deliveries.error,
    refetch: () => Promise.all([orders.refetch(), deliveries.refetch()]),
    hasNextPage: false,
  };
  const create = archived ? undefined : (
    <Button onClick={() => setDelivering(true)}>
      <TruckIcon aria-hidden="true" className="size-5" />
      {tu("newDelivery")}
    </Button>
  );

  const columns: Column<Delivery>[] = [
    {
      id: "number",
      header: t("number.delivery"),
      cell: (delivery) => (
        <TextLink href={`${customerHref}/deliveries/${encodeURIComponent(delivery.id)}`}>
          {delivery.number}
        </TextLink>
      ),
    },
    {
      id: "order",
      header: t("order.delivery"),
      hideBelow: "sm",
      cell: (delivery) => <OrderNumber kind="delivery" id={delivery.salesOrderId} />,
    },
    {
      id: "date",
      header: t("date"),
      hideBelow: "md",
      cell: (delivery) => formatDay(delivery.deliveryDate),
    },
    {
      id: "quantity",
      header: t("quantity"),
      align: "right",
      hideBelow: "md",
      cell: (delivery) =>
        format.number(delivery.lines.reduce((sum, line) => sum + Number(line.quantity), 0)),
    },
    {
      id: "status",
      header: t("status"),
      cell: (delivery) => <PostStatusBadge status={delivery.status} />,
    },
  ];

  return (
    <>
      {delivering && (
        <PickOrderDialog kind="ar" partyId={customerId} onClose={() => setDelivering(false)} />
      )}
      <DataTable
        list={list}
        columns={columns}
        rowKey={(delivery) => delivery.id}
        filtered={status !== "all" || needle !== ""}
        search={
          <SearchField
            label={tu("searchDeliveries")}
            placeholder={tu("searchDeliveries")}
            value={query}
            onChange={setQuery}
          />
        }
        actions={create}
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
            icon={TruckIcon}
            title={tu("emptyDeliveries")}
            description={tu("emptyDeliveriesBody")}
          />
        }
      />
    </>
  );
}
