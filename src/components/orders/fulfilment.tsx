"use client";

import { InboxArrowDownIcon, PlusIcon, TruckIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import type { GoodsReceipt } from "@zerpto/sdk";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { PartyName } from "@/components/finance/lookups";
import { ItemName, WarehouseName } from "@/components/inventory/lookups";
import { Button, buttonStyles } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { invalidateOperations } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useFormatDay } from "@/lib/format";
import {
  type FulfilmentDoc,
  type FulfilmentKind,
  FULFIL,
  fulfilDate,
  fulfilOrderIds,
} from "@/lib/fulfilment";
import { ORDERS, useOrder } from "@/lib/orders";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { useDocActions } from "@/lib/use-doc-actions";
import { BillFromReceiptsDialog } from "./bill-from-receipts-dialog";
import { BillingBadge, PostStatusBadge } from "./status-badges";

/** Goods receipts carry vendor, billing and returned quantities that deliveries do not. */
const isReceipt = (doc: FulfilmentDoc): doc is GoodsReceipt => "billingStatus" in doc;

export function OrderNumber({ kind, id }: { kind: FulfilmentKind; id: string }) {
  const config = FULFIL[kind];
  const order = useOrder(config.orderKind, id);
  if (!order.data)
    return (
      <span className="inline-block h-3.5 w-20 animate-pulse rounded bg-zinc-200 align-middle dark:bg-white/10" />
    );
  return (
    <Link
      href={`${ORDERS[config.orderKind].href}/${encodeURIComponent(id)}`}
      className="hover:text-brand-700 dark:hover:text-brand-400 hover:underline"
    >
      {order.data.number}
    </Link>
  );
}

/** A receipt can now cover several purchase orders; a delivery is always against just one. */
export function OrderNumbers({ kind, ids }: { kind: FulfilmentKind; ids: string[] }) {
  return (
    <>
      {ids.map((id, index) => (
        <span key={id}>
          {index > 0 && ", "}
          <OrderNumber kind={kind} id={id} />
        </span>
      ))}
    </>
  );
}

/** Post button + toast, shared by the dialog and the inline rows. */
export function usePostFulfilment(kind: FulfilmentKind) {
  const t = useTranslations("fulfilment");
  const queryClient = useQueryClient();
  const { run, busy } = useDocActions();
  async function post(doc: FulfilmentDoc) {
    const result = await run<unknown>(`post:${doc.id}`, (key) => FULFIL[kind].post(doc.id, key));
    if (!result.ok) return false;
    await invalidateOperations(queryClient);
    toast.success(t(`postedToast.${kind}`, { number: doc.number }));
    return true;
  }
  return { post, busy };
}

/** Lines of one receipt / delivery with the Post action. Mount only while open. */
export function FulfilmentDialog({
  kind,
  doc,
  onClose,
}: {
  kind: FulfilmentKind;
  doc: FulfilmentDoc;
  onClose: () => void;
}) {
  const t = useTranslations("fulfilment");
  const tc = useTranslations("common");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const { post, busy } = usePostFulfilment(kind);

  return (
    <Dialog
      open
      onClose={onClose}
      icon={kind === "receipt" ? InboxArrowDownIcon : TruckIcon}
      title={doc.number}
      description={t(`dialogBody.${kind}`, { date: formatDay(fulfilDate(doc)) })}
      size="lg"
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t(`order.${kind}`)}</dt>
            <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">
              <OrderNumbers kind={kind} ids={fulfilOrderIds(doc)} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("warehouse")}</dt>
            <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">
              <WarehouseName id={doc.warehouseId} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("status")}</dt>
            <dd className="mt-0.5">
              <PostStatusBadge status={doc.status} />
            </dd>
          </div>
          {isReceipt(doc) && doc.vendorId && (
            <div>
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("vendor")}</dt>
              <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">
                <PartyName kind="ap" id={doc.vendorId} />
              </dd>
            </div>
          )}
          {isReceipt(doc) && doc.status === "posted" && (
            <div>
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("billingStatus")}</dt>
              <dd className="mt-0.5 flex items-center gap-2">
                <BillingBadge status={doc.billingStatus} />
                {doc.billId && (
                  <Link
                    href={`/purchases/bills/${encodeURIComponent(doc.billId)}`}
                    className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
                  >
                    {t("viewBill")}
                  </Link>
                )}
              </dd>
            </div>
          )}
        </dl>

        <div className="overflow-hidden rounded-xl ring-1 ring-zinc-200 ring-inset dark:ring-white/10">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-white/10">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {t("item")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  {t("quantity")}
                </th>
                {isReceipt(doc) && (
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    {t("returned")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {doc.lines.map((line) => (
                <tr key={line.id}>
                  <td className="px-4 py-2.5 text-zinc-900 dark:text-white">
                    <ItemName id={line.itemId} showSku />
                  </td>
                  <td className="px-4 py-2.5 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                    {format.number(Number(line.quantity))}
                  </td>
                  {isReceipt(doc) && (
                    <td className="px-4 py-2.5 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                      {format.number(
                        Number("returnedQuantity" in line ? (line.returnedQuantity ?? 0) : 0),
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {doc.status === "draft" && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t(`draftNote.${kind}`)}</p>
        )}
        {doc.journalEntryId && (
          <Link
            href={`/accounting/journal/${encodeURIComponent(doc.journalEntryId)}`}
            className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
          >
            {t("viewJournal")}
          </Link>
        )}

        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {tc("close")}
          </Button>
          {doc.status === "draft" && (
            <Button
              loading={busy === `post:${doc.id}`}
              onClick={async () => {
                if (await post(doc)) onClose();
              }}
            >
              {t(`post.${kind}`)}
            </Button>
          )}
        </DialogActions>
      </div>
    </Dialog>
  );
}

/** Receipts / deliveries of one order, on the order page. */
export function FulfilmentSection({ kind, orderId }: { kind: FulfilmentKind; orderId: string }) {
  const t = useTranslations("fulfilment");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const config = FULFIL[kind];
  const list = useCursorList(config.path, {
    limit: 50,
    filters: { [config.orderParam]: orderId } as never,
  });
  const [open, setOpen] = useState<FulfilmentDoc | null>(null);
  const { post, busy } = usePostFulfilment(kind);

  const columns: Column<FulfilmentDoc>[] = [
    {
      id: "number",
      header: t(`number.${kind}`),
      cell: (doc) => (
        <button
          type="button"
          onClick={() => setOpen(doc)}
          className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 rounded font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
        >
          {doc.number}
        </button>
      ),
    },
    { id: "date", header: t("date"), hideBelow: "sm", cell: (doc) => formatDay(fulfilDate(doc)) },
    {
      id: "warehouse",
      header: t("warehouse"),
      hideBelow: "md",
      cell: (doc) => <WarehouseName id={doc.warehouseId} />,
    },
    { id: "status", header: t("status"), cell: (doc) => <PostStatusBadge status={doc.status} /> },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (doc) =>
        doc.status === "draft" ? (
          <Button
            size="sm"
            variant="secondary"
            loading={busy === `post:${doc.id}`}
            onClick={() => post(doc)}
          >
            {t(`post.${kind}`)}
          </Button>
        ) : null,
    },
  ];

  return (
    <Section title={t(`sectionTitle.${kind}`)}>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(doc) => doc.id}
        empty={
          <p className="py-10 pr-(--gutter) pl-(--row-start) text-sm text-zinc-500 dark:text-zinc-400">
            {t(`none.${kind}`)}
          </p>
        }
      />
      {open && <FulfilmentDialog kind={kind} doc={open} onClose={() => setOpen(null)} />}
    </Section>
  );
}

/** /purchases/receipts and /sales/deliveries: the list across all orders. */
export function FulfilmentPage({ kind }: { kind: FulfilmentKind }) {
  const t = useTranslations("fulfilment");
  const tc = useTranslations("common");
  const config = FULFIL[kind];
  const formatDay = useFormatDay();
  const format = useFormatter();
  const [status, setStatus] = useUrlParam<"all" | "draft" | "posted">("status", "all", [
    "all",
    "draft",
    "posted",
  ]);
  const [initialOrder] = useUrlParam("order", "");
  const [open, setOpen] = useState<FulfilmentDoc | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [billing, setBilling] = useState(false);
  const [query, setQuery] = useUrlSearch();
  const q = useDebouncedValue(query.trim());
  const { post, busy } = usePostFulfilment(kind);
  const list = useCursorList(config.path, {
    filters: {
      ...(q && { q }),
      ...(status !== "all" && { status }),
      ...(initialOrder && { [config.orderParam]: initialOrder }),
    } as never,
  });

  // Confirmed, unbilled receipts can be billed together, as long as they share one vendor.
  const billable = (doc: FulfilmentDoc): doc is GoodsReceipt =>
    isReceipt(doc) &&
    doc.status === "posted" &&
    doc.billingStatus === "unbilled" &&
    Boolean(doc.vendorId);
  const rows = list.rows as FulfilmentDoc[];
  const anyBillable = kind === "receipt" && rows.some(billable);
  const selectedReceipt = rows.find((doc) => selected.has(doc.id) && isReceipt(doc));
  const selectedVendor =
    selectedReceipt && isReceipt(selectedReceipt) ? selectedReceipt.vendorId : undefined;
  const canSelectReceipt = (doc: FulfilmentDoc) =>
    billable(doc) && (!selectedVendor || doc.vendorId === selectedVendor);

  const columns: Column<FulfilmentDoc>[] = [
    {
      id: "number",
      header: t(`number.${kind}`),
      cell: (doc) => {
        const className =
          "hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 rounded font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white";
        // A receipt has its own page (documents, lines per order); a delivery still opens in a dialog.
        return kind === "receipt" ? (
          <Link href={`${config.href}/${encodeURIComponent(doc.id)}`} className={className}>
            {doc.number}
          </Link>
        ) : (
          <button type="button" onClick={() => setOpen(doc)} className={className}>
            {doc.number}
          </button>
        );
      },
    },
    {
      id: "order",
      header: t(`order.${kind}`),
      hideBelow: "sm",
      cell: (doc) => <OrderNumbers kind={kind} ids={fulfilOrderIds(doc)} />,
    },
    ...(kind === "receipt"
      ? [
          {
            id: "vendor",
            header: t("vendor"),
            hideBelow: "lg" as const,
            cell: (doc: FulfilmentDoc) =>
              isReceipt(doc) && doc.vendorId ? <PartyName kind="ap" id={doc.vendorId} /> : "—",
          },
        ]
      : []),
    { id: "date", header: t("date"), hideBelow: "md", cell: (doc) => formatDay(fulfilDate(doc)) },
    {
      id: "warehouse",
      header: t("warehouse"),
      hideBelow: "lg",
      cell: (doc) => <WarehouseName id={doc.warehouseId} />,
    },
    {
      id: "quantity",
      header: t("quantity"),
      align: "right",
      hideBelow: "md",
      cell: (doc) => format.number(doc.lines.reduce((sum, line) => sum + Number(line.quantity), 0)),
    },
    { id: "status", header: t("status"), cell: (doc) => <PostStatusBadge status={doc.status} /> },
    ...(kind === "receipt"
      ? [
          {
            id: "billing",
            header: t("billingStatus"),
            hideBelow: "md" as const,
            cell: (doc: FulfilmentDoc) =>
              isReceipt(doc) && doc.status === "posted" ? (
                <BillingBadge status={doc.billingStatus} />
              ) : (
                "—"
              ),
          },
        ]
      : []),
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (doc) =>
        doc.status === "draft" ? (
          <Button
            size="sm"
            variant="secondary"
            loading={busy === `post:${doc.id}`}
            onClick={() => post(doc)}
          >
            {t(`post.${kind}`)}
          </Button>
        ) : null,
    },
  ];

  const createButton = (
    <Link
      href={`${config.href}/new${initialOrder ? `?order=${encodeURIComponent(initialOrder)}` : ""}`}
      className={buttonStyles("primary")}
    >
      <PlusIcon aria-hidden="true" className="size-5" />
      {t(`create.${kind}`)}
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t(`title.${kind}`)}
        description={t(`description.${kind}`)}
        actions={createButton}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(doc) => doc.id}
            filtered={status !== "all" || Boolean(initialOrder) || Boolean(q)}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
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
            selection={anyBillable ? { selected, onChange: setSelected } : undefined}
            canSelect={anyBillable ? canSelectReceipt : undefined}
            bulkAction={
              anyBillable
                ? (selectedRows) => (
                    <Button size="sm" onClick={() => setBilling(true)}>
                      {t("billFromReceipts.action", { count: selectedRows.length })}
                    </Button>
                  )
                : undefined
            }
            empty={
              <EmptyState
                icon={kind === "receipt" ? InboxArrowDownIcon : TruckIcon}
                title={t(`empty.${kind}`)}
                description={t(`emptyBody.${kind}`)}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>

      {open && kind === "delivery" && (
        <FulfilmentDialog kind={kind} doc={open} onClose={() => setOpen(null)} />
      )}
      {billing && (
        <BillFromReceiptsDialog
          receiptIds={[...selected]}
          onClose={() => setBilling(false)}
          onCreated={() => setSelected(new Set())}
        />
      )}
    </PageContainer>
  );
}
