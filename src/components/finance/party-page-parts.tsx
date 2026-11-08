"use client";

import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import { PlusIcon } from "@heroicons/react/20/solid";
import {
  BanknotesIcon,
  DocumentTextIcon,
  InboxArrowDownIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import type { ApInvoice, ApPayment, BusinessPartner } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { TextLink } from "@/components/ui/text-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { DetailMeta, DetailSection, detailStyles, Section } from "@/components/ui/detail";
import { EmptyState, QueryError } from "@/components/ui/page";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SwitchField } from "@/components/ui/switch-field";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { isPageEnabled } from "@/lib/enabled-pages";
import { DOCS, type DocKind, type InvoiceStatus, isOverdue } from "@/lib/finance";
import { today, useFormatDay, useFormatMoney } from "@/lib/format";
import { useUrlFlag, useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { DocStatusBadge } from "./status-badges";
import { clsx } from "clsx";

/** Loading, error and not-found frames shared by the vendor and customer pages. */
export function PartyPageState({
  query,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
}) {
  if (query.isPending)
    return <div aria-busy="true" className="h-80 animate-pulse bg-zinc-100 dark:bg-white/5" />;
  return (
    <div>
      <DetailSection>
        <QueryError error={query.error as never} onRetry={() => query.refetch()} />
      </DetailSection>
    </div>
  );
}

type PartyTab = {
  id: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  panel: React.ReactNode;
  /** The list page this tab shows documents of; the tab is left out while that page is off. */
  href?: string;
};

/** Underlined tabs under a party's info band. The open tab is kept in `?tab=` so a link opens on it. */
export function PartyTabs({ tabs: allTabs }: { tabs: PartyTab[] }) {
  const tabs = allTabs.filter((tab) => !tab.href || isPageEnabled(tab.href));
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("tab");
  const selected = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === requested),
  );

  function selectTab(index: number) {
    const next = new URLSearchParams(params.toString());
    next.set("tab", tabs[index].id);
    router.replace(`?${next.toString()}`, { scroll: false });
  }

  const tabClass =
    "relative -mb-px inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-2.5 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus:outline-none data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-brand-600 data-selected:border-brand-600 data-selected:text-zinc-900 dark:text-zinc-400 dark:hover:text-white dark:data-selected:border-brand-500 dark:data-selected:text-white";

  if (tabs.length === 0) return null;

  return (
    <Section>
      <TabGroup selectedIndex={selected} onChange={selectTab}>
        <TabList
          className={clsx(
            Section.Content.className,
            "flex gap-6 overflow-x-auto border-b border-zinc-200 py-0! dark:border-white/10",
          )}
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <Tab key={id} className={tabClass}>
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </Tab>
          ))}
        </TabList>
        <TabPanels>
          {tabs.map(({ id, panel }) => (
            <TabPanel key={id} className="focus:outline-none">
              {panel}
            </TabPanel>
          ))}
        </TabPanels>
      </TabGroup>
    </Section>
  );
}

/** Contact, tax ID, terms and address of a vendor or customer, as one compact band. */
export function PartyInfoBand({ party }: { party: BusinessPartner }) {
  const t = useTranslations("parties");
  const address = party.address;
  const addressText = [
    [address?.line1, address?.line2].filter(Boolean).join(", "),
    [address?.village, address?.subDistrict, address?.district].filter(Boolean).join(", "),
    [address?.province, address?.postalCode].filter(Boolean).join(" "),
    address?.country,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <dl className="grid gap-x-6 gap-y-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2 lg:grid-cols-5">
      <DetailMeta label={t("email")}>{party.email || "—"}</DetailMeta>
      <DetailMeta label={t("phone")}>{party.phone || "—"}</DetailMeta>
      <DetailMeta label={t("taxId")}>{party.taxId || "—"}</DetailMeta>
      <DetailMeta label={t("paymentTerms")}>
        {t("termsDays", { days: party.paymentTermsDays ?? 0 })}
      </DetailMeta>
      <DetailMeta label={t("address")} className="sm:col-span-2 lg:col-span-1">
        {addressText || "—"}
      </DetailMeta>
    </dl>
  );
}

/**
 * Where a row of a party's tab opens: the document under the party, so the trail and the way back
 * stay with them (`/sales/customers/<id>/invoices/<id>`, `/purchases/vendors/<id>/bills/<id>`).
 */
function documentHref(kind: DocKind, partyId: string, type: "invoices" | "payments", id: string) {
  const segment = type === "invoices" && kind === "ap" ? "bills" : type;
  return `${DOCS[kind].partiesHref}/${encodeURIComponent(partyId)}/${segment}/${encodeURIComponent(id)}`;
}

const INVOICE_STATUSES: InvoiceStatus[] = ["draft", "posted", "partially_paid", "paid", "void"];

/** The party's bills (vendor) or invoices (customer): status filter, create action, overdue flag. */
export function InvoicesTab({
  kind,
  partyId,
  archived,
}: {
  kind: DocKind;
  partyId: string;
  archived: boolean;
}) {
  const doc = DOCS[kind];
  const t = useTranslations("documents");
  const tv = useTranslations("parties.vendorPage");
  const tu = useTranslations("parties.customerPage");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.docStatus");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const now = today();
  const [status, setStatus] = useUrlParam<InvoiceStatus | "all">("invoices_status", "all", [
    "all",
    ...INVOICE_STATUSES,
  ]);
  const [query, setQuery] = useUrlSearch("invoices_q");
  const list = useCursorList(doc.invoicesPath as "/v1/ap/invoices", {
    filters: {
      [kind === "ap" ? "vendorId" : "customerId"]: partyId,
      ...(status !== "all" && { status }),
    } as never,
  });
  // The list endpoint has no text search yet: filter the loaded rows by number.
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? list.rows.filter((invoice) => invoice.number.toLowerCase().includes(needle))
    : list.rows;
  const shown = { ...list, rows };
  const text =
    kind === "ap"
      ? {
          create: tv("newBill"),
          title: tv("emptyBills"),
          body: tv("emptyBillsBody"),
          search: tv("searchBills"),
        }
      : {
          create: tu("newInvoice"),
          title: tu("emptyInvoices"),
          body: tu("emptyInvoicesBody"),
          search: tu("searchInvoices"),
        };
  // A vendor's bills are created under the vendor (like its orders and receipts).
  const createHref =
    kind === "ap"
      ? `${doc.partiesHref}/${encodeURIComponent(partyId)}/bills`
      : `${doc.invoicesHref}/new?${doc.partyParam}=${partyId}`;
  const create = archived ? undefined : (
    <TextLink href={createHref} variant="primary">
      <PlusIcon aria-hidden="true" className="size-5" />
      {text.create}
    </TextLink>
  );

  const columns: Column<ApInvoice>[] = [
    {
      id: "number",
      header: t(`number.${kind}`),
      cell: (invoice) => (
        <div className="min-w-0">
          <TextLink href={documentHref(kind, partyId, "invoices", invoice.id)}>
            {invoice.number}
          </TextLink>
          {invoice.vendorInvoiceNumber && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {invoice.vendorInvoiceNumber}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "date",
      header: t("invoiceDate"),
      hideBelow: "xl",
      cell: (invoice) => formatDay(invoice.invoiceDate),
    },
    {
      id: "due",
      header: t("dueDate"),
      hideBelow: "md",
      cell: (invoice) => (
        <span className="flex items-center gap-2">
          {formatDay(invoice.dueDate)}
          {isOverdue(invoice, now) && <Badge tone="warning">{t("overdue")}</Badge>}
        </span>
      ),
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (invoice) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(invoice.total, invoice.currency)}
        </span>
      ),
    },
    {
      id: "due-amount",
      header: t("amountDue"),
      align: "right",
      hideBelow: "md",
      cell: (invoice) =>
        invoice.status === "draft" || invoice.status === "void"
          ? "—"
          : formatMoney(invoice.amountDue, invoice.currency),
    },
    {
      id: "status",
      header: t("status"),
      cell: (invoice) => <DocStatusBadge status={invoice.status} />,
    },
  ];

  return (
    <DataTable
      list={shown}
      columns={columns}
      rowKey={(invoice) => invoice.id}
      filtered={status !== "all" || needle !== ""}
      search={
        <SearchField
          label={text.search}
          placeholder={text.search}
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
            ...INVOICE_STATUSES.map((value) => ({ value, label: tf(value) })),
          ]}
        />
      }
      empty={
        <EmptyState
          icon={DocumentTextIcon}
          title={text.title}
          description={text.body}
          action={create}
        />
      }
    />
  );
}

/** The party's payments. Vendors can filter on money not yet applied to bills; the AR list has no such filter. */
export function PaymentsTab({
  kind,
  partyId,
  archived,
}: {
  kind: DocKind;
  partyId: string;
  archived: boolean;
}) {
  const doc = DOCS[kind];
  const t = useTranslations("payments");
  const tv = useTranslations("parties.vendorPage");
  const tu = useTranslations("parties.customerPage");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [unallocatedOnly, setUnallocatedOnly] = useUrlFlag("payments_unallocated");
  const [query, setQuery] = useUrlSearch("payments_q");
  const list = useCursorList(doc.paymentsPath as "/v1/ap/payments", {
    filters: {
      [kind === "ap" ? "vendorId" : "customerId"]: partyId,
      ...(unallocatedOnly && { hasUnallocated: true }),
    } as never,
  });
  // The list endpoint has no text search yet: filter the loaded rows by reference.
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? list.rows.filter((payment) => (payment.reference ?? "").toLowerCase().includes(needle))
    : list.rows;
  const shown = { ...list, rows };
  const text =
    kind === "ap"
      ? {
          create: tv("recordPayment"),
          title: tv("emptyPayments"),
          body: tv("emptyPaymentsBody"),
          search: tv("searchPayments"),
        }
      : {
          create: tu("recordPayment"),
          title: tu("emptyPayments"),
          body: tu("emptyPaymentsBody"),
          search: tu("searchPayments"),
        };
  const create = archived ? undefined : (
    <TextLink
      href={
        kind === "ap"
          ? `${doc.partiesHref}/${encodeURIComponent(partyId)}/payments`
          : `${doc.paymentsHref}/new?${doc.partyParam}=${partyId}`
      }
      variant="primary"
    >
      <PlusIcon aria-hidden="true" className="size-5" />
      {text.create}
    </TextLink>
  );

  const columns: Column<ApPayment>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (payment) => (
        <TextLink href={documentHref(kind, partyId, "payments", payment.id)}>
          {formatDay(payment.paymentDate)}
        </TextLink>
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
      cell: (payment) => (
        <span className="text-zinc-600 dark:text-zinc-300">{payment.reference ?? "—"}</span>
      ),
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (payment) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(payment.amount, payment.currency)}
        </span>
      ),
    },
    ...(kind === "ap"
      ? [
          {
            id: "unallocated",
            header: t("unallocated"),
            align: "right" as const,
            hideBelow: "md" as const,
            cell: (payment: ApPayment) =>
              payment.unallocatedAmount && Number(payment.unallocatedAmount) > 0 ? (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {formatMoney(payment.unallocatedAmount, payment.currency)}
                </span>
              ) : (
                <span className="text-zinc-400">—</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <DataTable
      list={shown}
      columns={columns}
      rowKey={(payment) => payment.id}
      filtered={unallocatedOnly || needle !== ""}
      search={
        <SearchField
          label={text.search}
          placeholder={text.search}
          value={query}
          onChange={setQuery}
        />
      }
      actions={create}
      filters={
        kind === "ap" && (
          <SwitchField
            label={t("onlyUnallocated")}
            checked={unallocatedOnly}
            onChange={setUnallocatedOnly}
          />
        )
      }
      empty={
        <EmptyState
          icon={BanknotesIcon}
          title={text.title}
          description={text.body}
          action={create}
        />
      }
    />
  );
}

/**
 * Goods move against an order: pick one of this party's open orders (purchase orders waiting for
 * goods, sales orders waiting for delivery), then fill in the quantities on the next page.
 */
export function PickOrderDialog({
  kind,
  partyId,
  onClose,
}: {
  kind: DocKind;
  partyId: string;
  onClose: () => void;
}) {
  const tv = useTranslations("parties.vendorPage");
  const tu = useTranslations("parties.customerPage");
  const tc = useTranslations("common");
  const router = useRouter();
  const formatMoney = useFormatMoney();
  const [orderId, setOrderId] = useState("");
  const ap = kind === "ap";
  const path = (ap ? "/v1/purchasing/orders" : "/v1/sales/orders") as "/v1/purchasing/orders";
  const party = ap ? { vendorId: partyId } : { customerId: partyId };
  const first = useAllRows(path, {
    filters: { ...party, status: ap ? "approved" : "confirmed" } as never,
  });
  const second = useAllRows(path, {
    filters: { ...party, status: ap ? "partially_received" : "partially_delivered" } as never,
  });
  const options = useMemo(
    () =>
      [...first.rows, ...second.rows].map((order) => ({
        value: order.id,
        label: order.number,
        description: formatMoney(order.total, order.currency),
      })),
    [first.rows, second.rows, formatMoney],
  );
  const text = ap
    ? {
        title: tv("receiveTitle"),
        body: tv("receiveBody"),
        pick: tv("pickOrder"),
        empty: tv("noOpenOrders"),
        next: tv("continue"),
      }
    : {
        title: tu("deliverTitle"),
        body: tu("deliverBody"),
        pick: tu("pickOrder"),
        empty: tu("noOpenOrders"),
        next: tu("continue"),
      };
  const Icon = ap ? InboxArrowDownIcon : TruckIcon;
  const href = `${ap ? "/purchases/receipts" : "/sales/deliveries"}/new?order=${encodeURIComponent(orderId)}`;

  return (
    <Dialog open onClose={onClose} icon={Icon} title={text.title} description={text.body}>
      <div className="space-y-4">
        <ComboboxField
          label={text.pick}
          value={orderId}
          onChange={setOrderId}
          options={options}
          loading={first.isPending || second.isPending}
          emptyText={text.empty}
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button disabled={!orderId} onClick={() => router.push(href)}>
            {text.next}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
