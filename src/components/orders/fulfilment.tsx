"use client";

import { InboxArrowDownIcon, PlusIcon, TruckIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ItemName } from "@/components/inventory/lookups";
import { WarehouseName } from "@/components/inventory/lookups";
import { Button, buttonStyles } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { invalidateOperations } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import {
  type FulfilmentDoc,
  type FulfilmentKind,
  FULFIL,
  fulfilDate,
  fulfilOrderId,
} from "@/lib/fulfilment";
import { useFormatDay } from "@/lib/format";
import type { GoodsReceipt } from "@zerpto/sdk";
import { ORDERS, useOrder } from "@/lib/orders";
import { useDocActions } from "@/lib/use-doc-actions";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { BillFromReceiptsDialog } from "./bill-from-receipts-dialog";
import { PartyName } from "@/components/finance/lookups";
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
              <OrderNumber kind={kind} id={fulfilOrderId(doc)} />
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
  const formatDay = useFormatDay();
  const config = FULFIL[kind];
  const list = useCursorList(config.path, {
    limit: 50,
    filters: { [config.orderParam]: orderId } as never,
  });
  const [open, setOpen] = useState<FulfilmentDoc | null>(null);
  const { post, busy } = usePostFulfilment(kind);
  const rows = list.rows as FulfilmentDoc[];

  return (
    <section>
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
        {t(`sectionTitle.${kind}`)}
      </h2>
      <Card className="mt-3 divide-y divide-zinc-200 dark:divide-white/10">
        {list.isPending ? (
          <div aria-busy="true" className="h-16 animate-pulse" />
        ) : rows.length === 0 ? (
          <p className="px-6 py-5 text-sm text-zinc-500 dark:text-zinc-400">{t(`none.${kind}`)}</p>
        ) : (
          rows.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-sm"
            >
              <button
                type="button"
                onClick={() => setOpen(doc)}
                className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 min-w-32 rounded text-left font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
              >
                {doc.number}
              </button>
              <span className="text-zinc-600 dark:text-zinc-300">{formatDay(fulfilDate(doc))}</span>
              <span className="flex-1 text-zinc-600 dark:text-zinc-300">
                <WarehouseName id={doc.warehouseId} />
              </span>
              <PostStatusBadge status={doc.status} />
              {doc.status === "draft" && (
                <Button size="sm" loading={busy === `post:${doc.id}`} onClick={() => post(doc)}>
                  {t(`post.${kind}`)}
                </Button>
              )}
            </div>
          ))
        )}
      </Card>
      {open && <FulfilmentDialog kind={kind} doc={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

/** /purchases/receipts and /sales/deliveries: the list across all orders. */
export function FulfilmentPage({
  kind,
  initialOrder = "",
}: {
  kind: FulfilmentKind;
  initialOrder?: string;
}) {
  const t = useTranslations("fulfilment");
  const tc = useTranslations("common");
  const config = FULFIL[kind];
  const formatDay = useFormatDay();
  const format = useFormatter();
  const [status, setStatus] = useState<"all" | "draft" | "posted">("all");
  const [open, setOpen] = useState<FulfilmentDoc | null>(null);
  const [selected, setSelected] = useState<Map<string, string>>(new Map());
  const [billing, setBilling] = useState(false);
  const { post, busy } = usePostFulfilment(kind);
  const list = useCursorList(config.path, {
    filters: {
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
  const selectedVendor = [...selected.values()][0];
  function toggle(doc: GoodsReceipt, on: boolean) {
    setSelected((current) => {
      const next = new Map(current);
      if (on) next.set(doc.id, doc.vendorId ?? "");
      else next.delete(doc.id);
      return next;
    });
  }

  const columns: Column<FulfilmentDoc>[] = [
    ...(kind === "receipt"
      ? [
          {
            id: "select",
            header: t("billFromReceipts.title"),
            srOnly: true,
            cell: (doc: FulfilmentDoc) =>
              billable(doc) ? (
                <span
                  title={
                    selectedVendor && selectedVendor !== doc.vendorId
                      ? t("billFromReceipts.otherVendor")
                      : undefined
                  }
                >
                  <CheckboxField
                    checked={selected.has(doc.id)}
                    onChange={(on) => toggle(doc, on)}
                    label={
                      <span className="sr-only">
                        {t("billFromReceipts.select", { number: doc.number })}
                      </span>
                    }
                    disabled={Boolean(selectedVendor) && selectedVendor !== doc.vendorId}
                  />
                </span>
              ) : null,
          },
        ]
      : []),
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
    {
      id: "order",
      header: t(`order.${kind}`),
      hideBelow: "sm",
      cell: (doc) => <OrderNumber kind={kind} id={fulfilOrderId(doc)} />,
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

  // Goods are received from a purchase order's "Receive goods" action, so receipts only list here.
  const createButton =
    kind === "receipt" ? (
      selected.size > 0 ? (
        <Button onClick={() => setBilling(true)}>
          <PlusIcon aria-hidden="true" className="size-5" />
          {t("billFromReceipts.action", { count: selected.size })}
        </Button>
      ) : undefined
    ) : (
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
      <SegmentedControl
        label={t("status")}
        value={status}
        onChange={setStatus}
        options={[
          { value: "all", label: tc("all") },
          { value: "draft", label: t("draft") },
          { value: "posted", label: t("posted") },
        ]}
      />
      <DataTable
        list={list}
        columns={columns}
        rowKey={(doc) => doc.id}
        filtered={status !== "all" || Boolean(initialOrder)}
        empty={
          <EmptyState
            icon={kind === "receipt" ? InboxArrowDownIcon : TruckIcon}
            title={t(`empty.${kind}`)}
            description={t(`emptyBody.${kind}`)}
            action={createButton}
          />
        }
      />
      {open && <FulfilmentDialog kind={kind} doc={open} onClose={() => setOpen(null)} />}
      {billing && (
        <BillFromReceiptsDialog
          receiptIds={[...selected.keys()]}
          onClose={() => setBilling(false)}
          onCreated={() => setSelected(new Map())}
        />
      )}
    </PageContainer>
  );
}
