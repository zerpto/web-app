"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import clsx from "clsx";
import type { FileAttachment, GoodsReceiptEvidence } from "@zerpto/sdk";
import { VendorInfo } from "@/components/finance/vendor-info";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailMeta, detailStyles, Section } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { invalidateOperations } from "@/lib/api/invalidate";
import { cancelGoodsReceipt } from "@/lib/api/operations-api";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { useGoodsReceipt } from "@/lib/fulfilment";
import { remaining } from "@/lib/orders";
import { usePostFulfilment } from "./fulfilment";
import { EvidenceGrid, ItemHeader, LineItem, NotePane } from "./receipt-parts";
import { BillingBadge, PostStatusBadge } from "./status-badges";
import { PencilSquareIcon } from "@heroicons/react/24/solid";

/**
 * One goods receipt as its own page, reached from a vendor or from the global receipts list. Laid
 * out like the form that created it: the delivery note beside the vendor, details, one section per
 * purchase order, then the evidence.
 */
export function ReceiptDetail({
  id,
  editHref = `/purchases/receipts/${encodeURIComponent(id)}/edit`,
}: {
  id: string;
  /** Where Edit leads (a draft only); defaults to the receipt's page under the global list. */
  editHref?: string;
}) {
  const t = useTranslations("fulfilment");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const query = useGoodsReceipt(id, "vendor,warehouse,purchase_orders");
  const { post, busy } = usePostFulfilment("receipt");
  const queryClient = useQueryClient();
  const { run } = useDocActions();
  const [cancelling, setCancelling] = useState(false);

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (query.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  const receipt = query.data;
  // The delivery note gets its own pane beside the sections; without one the sections run the full
  // width of the page, under the left menu, like any other detail page.
  const note = receipt.deliveryNote;
  console.log("note", note);
  const orders = receipt.purchaseOrders ?? [];
  // Each line only carries `poLineId`; map it back to its order line via the embedded orders.
  const orderLines = new Map(
    orders.flatMap((order) => order.lines.map((line) => [line.id, { order, line }] as const)),
  );
  const linesByOrder = new Map(
    orders.map((order) => [
      order.id,
      receipt.lines.filter((line) => orderLines.get(line.poLineId)?.order.id === order.id),
    ]),
  );

  const sections = (
    <>
      <Section.Right title={receipt.vendor?.name ?? "…"} fullBleed={note === null}>
        <Section.Right.Content className="pt-0" fullBleed={note === null}>
          {receipt.vendor ? (
            <VendorInfo vendor={receipt.vendor} />
          ) : (
            <div className="h-10 animate-pulse rounded bg-zinc-100 dark:bg-white/5" />
          )}
        </Section.Right.Content>
      </Section.Right>

      <Section.Right title={t("detailsTitle")} fullBleed={note === null}>
        <Section.Right.Content className="py-3" fullBleed={note === null}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <DetailMeta label={t("warehouse")}>{receipt.warehouse?.name ?? "…"}</DetailMeta>
            <DetailMeta label={t("dateLabel.receipt")}>
              {formatDay(receipt.receivedDate)}
            </DetailMeta>
            {receipt.status === "posted" && (
              <DetailMeta label={t("billingStatus")}>
                <div className="flex items-center gap-2">
                  <BillingBadge status={receipt.billingStatus} />
                  {receipt.billId && (
                    <Link
                      href={`/purchases/bills/${encodeURIComponent(receipt.billId)}`}
                      className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
                    >
                      {t("viewBill")}
                    </Link>
                  )}
                </div>
              </DetailMeta>
            )}
          </dl>
        </Section.Right.Content>
      </Section.Right>

      {orders.map((order) => (
        <Section.Right
          fullBleed={note === null}
          key={order.id}
          title={
            <Link
              href={`/purchases/orders/${encodeURIComponent(order.id)}`}
              className="hover:text-brand-700 dark:hover:text-brand-400 hover:underline"
            >
              {order.number}
            </Link>
          }
          subtitle={formatMoney(order.total, order.currency)}
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-[13px] dark:divide-white/10">
              <thead className="bg-zinc-50 text-left text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                <tr>
                  <th
                    scope="col"
                    className={clsx(note === null ? "pl-(--row-start)" : "", detailStyles.th)}
                  >
                    <ItemHeader>{t("item")}</ItemHeader>
                  </th>
                  <th scope="col" className={clsx(detailStyles.th, "text-right")}>
                    {t("ordered")}
                  </th>
                  <th scope="col" className={clsx(detailStyles.th, "text-right")}>
                    {t("quantity")}
                  </th>
                  <th scope="col" className={clsx(detailStyles.th, "text-right")}>
                    {t("returned")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {(linesByOrder.get(order.id) ?? []).map((line) => {
                  const orderLine = orderLines.get(line.poLineId)?.line;
                  const complete =
                    orderLine !== undefined &&
                    remaining(orderLine.quantity, orderLine.receivedQuantity) === 0;
                  return (
                    <tr key={line.id}>
                      <td
                        className={clsx(note === null ? "pl-(--row-start)" : "", detailStyles.td)}
                      >
                        <LineItem
                          itemId={line.itemId}
                          description={orderLine?.description}
                          complete={complete}
                        />
                      </td>
                      <td
                        className={clsx(
                          detailStyles.td,
                          "text-right text-zinc-700 tabular-nums dark:text-zinc-300",
                        )}
                      >
                        {orderLine ? format.number(Number(orderLine.quantity)) : "—"}
                      </td>
                      <td
                        className={clsx(
                          detailStyles.td,
                          "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                        )}
                      >
                        {format.number(Number(line.quantity))}
                      </td>
                      <td
                        className={clsx(
                          detailStyles.td,
                          "text-right text-zinc-700 tabular-nums dark:text-zinc-300",
                        )}
                      >
                        {format.number(Number(line.returnedQuantity ?? 0))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section.Right>
      ))}

      {receipt.journalEntryId && (
        <Section.Right fullBleed={note === null}>
          <Section.Right.Content
            fullBleed={note === null}
            className="flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <Link
              href={`/accounting/journal/${encodeURIComponent(receipt.journalEntryId)}`}
              className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
            >
              {t("viewJournal")}
            </Link>
          </Section.Right.Content>
        </Section.Right>
      )}

      {receipt.evidences.length > 0 && (
        <Section.Right title={t("files.evidenceLabel")} fullBleed={note === null}>
          <ReceiptEvidence evidences={receipt.evidences} />
        </Section.Right>
      )}
    </>
  );

  return (
    <PageContainer>
      <PageHeader
        title={receipt.number}
        description={t("dialogBody.receipt", { date: formatDay(receipt.receivedDate) })}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <PostStatusBadge status={receipt.status} />
            {receipt.status === "draft" && (
              <>
                <Button variant="secondary" onClick={() => setCancelling(true)}>
                  {t("cancelReceipt.action")}
                </Button>
                <Link href={editHref} className={buttonStyles("secondary")}>
                  {t("edit")}
                </Link>
                <Button loading={busy === `post:${receipt.id}`} onClick={() => post(receipt)}>
                  {t("post.receipt")}
                </Button>
              </>
            )}
          </div>
        }
      />

      {receipt.status === "draft" && (
        <Section.Wrapper className="mb-3">
          <div
            role="status"
            className="bleed flex gap-3 border-y border-amber-300 bg-amber-50 py-2.5 pr-(--gutter) pl-(--row-start) text-sm dark:border-amber-500/30 dark:bg-amber-500/10"
          >
            <PencilSquareIcon
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">This is a draft</p>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300/80">
                {t("draftNote.receipt")}
              </p>
            </div>
          </div>
        </Section.Wrapper>
      )}

      {note ? (
        <div className="grid gap-y-3 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] lg:gap-x-(--gutter)">
          <Section.Left>
            <ReceiptNotePane note={note} />
          </Section.Left>
          <Section.Wrapper>{sections}</Section.Wrapper>
        </div>
      ) : (
        <Section.Wrapper>{sections}</Section.Wrapper>
      )}

      <ConfirmDialog
        open={cancelling}
        onClose={() => setCancelling(false)}
        title={t("cancelReceipt.title", { number: receipt.number })}
        description={t("cancelReceipt.body")}
        confirmLabel={t("cancelReceipt.submit")}
        onConfirm={async () => {
          const result = await run("cancel", (key) => cancelGoodsReceipt(receipt.id, key));
          if (!result.ok) return false;
          await invalidateOperations(queryClient);
          toast.success(t("cancelReceipt.toast", { number: receipt.number }));
          return true;
        }}
      />
    </PageContainer>
  );
}

/** The delivery note as uploaded; read-only, like the rest of a saved receipt. */
function ReceiptNotePane({ note }: { note: FileAttachment }) {
  return (
    <NotePane
      file={{
        name: note.filename,
        size: note.size,
        type: note.contentType,
        url: note.downloadUrl,
      }}
    />
  );
}

/** Uploaded evidence as thumbnails that open in a new tab; read-only. */
function ReceiptEvidence({ evidences }: { evidences: GoodsReceiptEvidence[] }) {
  return (
    <EvidenceGrid
      items={evidences.map((file) => ({
        key: file.id,
        name: file.filename,
        size: file.size,
        type: file.contentType,
        url: file.downloadUrl,
      }))}
    />
  );
}
