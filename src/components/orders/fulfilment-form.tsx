"use client";

import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ItemName, useItem } from "@/components/inventory/lookups";
import { PartyName } from "@/components/finance/lookups";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import Link from "next/link";
import { OrderStatusBadge } from "@/components/orders/status-badges";
import { invalidateOperations } from "@/lib/api/invalidate";
import { createDelivery, createGoodsReceipt } from "@/lib/api/operations-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { today, useFormatMoney, useFormatDay, toDate } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { FULFIL, type FulfilmentKind } from "@/lib/fulfilment";
import { useWarehouses } from "@/lib/inventory";
import {
  orderDate,
  orderPartyId,
  ORDERS,
  orderSecondDate,
  type PurchaseOrder,
  remaining,
  type SalesOrder,
  useOrder,
} from "@/lib/orders";
import { DetailSection } from "@/components/ui/detail";

type OrderLine = (PurchaseOrder | SalesOrder)["lines"][number] & {
  receivedQuantity?: string;
  deliveredQuantity?: string;
};

const handled = (line: OrderLine) => line.receivedQuantity ?? line.deliveredQuantity;

/** New goods receipt (against a purchase order) or delivery (against a sales order). */
export function FulfilmentForm({
  kind,
  presetOrder = "",
}: {
  kind: FulfilmentKind;
  presetOrder?: string;
}) {
  const t = useTranslations("fulfilment");
  const formatMoney = useFormatMoney();
  const config = FULFIL[kind];
  const [orderId, setOrderId] = useState(presetOrder);
  const first = useAllRows(ORDERS[config.orderKind].path, {
    filters: { status: config.openStatuses[0] } as never,
  });
  const second = useAllRows(ORDERS[config.orderKind].path, {
    filters: { status: config.openStatuses[1] } as never,
  });
  const order = useOrder(config.orderKind, orderId || undefined);

  const options = useMemo(
    () =>
      [...first.rows, ...second.rows].map((row) => ({
        value: row.id,
        label: row.number,
        description: formatMoney(row.total, row.currency),
      })),
    [first.rows, second.rows, formatMoney],
  );
  const selected = orderId
    ? { value: orderId, label: order.data?.number ?? "…" }
    : { value: "", label: "" };

  return (
    <div className="space-y-6">
      <BackLink href={config.href}>{t(`backTo.${kind}`)}</BackLink>
      <PageHeader title={t(`newTitle.${kind}`)} description={t(`newDescription.${kind}`)} />

      {presetOrder ? (
        <OrderSummary kind={kind} orderId={presetOrder} order={order.data} />
      ) : (
        <DetailSection className="grid gap-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2">
          <ComboboxField
            label={t(`order.${kind}`)}
            value={orderId}
            onChange={setOrderId}
            options={options}
            selected={selected}
            placeholder={t(`pickOrder.${kind}`)}
            emptyText={t(`noOpenOrders.${kind}`)}
            loading={first.isPending || second.isPending}
          />
          {order.data && (
            <div className="self-end text-sm text-zinc-600 dark:text-zinc-400">
              <PartyName kind={config.party} id={orderPartyId(order.data)} />
            </div>
          )}
        </DetailSection>
      )}

      {orderId && order.isError && (
        <DetailSection>
          <QueryError error={order.error} onRetry={() => order.refetch()} />
        </DetailSection>
      )}
      {orderId && order.data && (
        <FulfilmentLines
          key={orderId}
          kind={kind}
          orderId={orderId}
          lines={order.data.lines as OrderLine[]}
        />
      )}
    </div>
  );
}

function FulfilmentLines({
  kind,
  orderId,
  lines,
}: {
  kind: FulfilmentKind;
  orderId: string;
  lines: OrderLine[];
}) {
  const t = useTranslations("fulfilment");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const config = FULFIL[kind];
  const { options: warehouseOptions, isPending: warehousesPending } = useWarehouses();
  const stocked = lines.filter((line) => line.itemId);
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      stocked.map((line) => [line.id, String(remaining(line.quantity, handled(line)))]),
    ),
  );
  const [date, setDate] = useState(today());
  const [warehouse, setWarehouse] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  // Default to the first item's own warehouse, else the first active one.
  const firstItem = useItem(stocked[0]?.itemId ?? undefined);
  const itemDefault = warehouseOptions.find(
    (o) => o.value === firstItem.data?.defaultWarehouseId,
  )?.value;
  const warehouseId = warehouse || itemDefault || warehouseOptions[0]?.value || "";

  const problems = stocked.map((line) => {
    const text = (quantities[line.id] ?? "").replace(",", ".").trim();
    if (text === "") return null;
    const value = Number(text);
    if (!Number.isFinite(value) || value < 0) return t("quantityInvalid");
    if (value > remaining(line.quantity, handled(line))) return t("overRemaining");
    return null;
  });
  const entered = stocked.filter(
    (line) => Number((quantities[line.id] ?? "").replace(",", ".")) > 0,
  );
  const valid =
    entered.length > 0 &&
    problems.every((p) => p === null) &&
    Boolean(warehouseId) &&
    Boolean(date);

  async function submit() {
    setShowErrors(true);
    if (!valid) return;
    setPending(true);
    setError(null);
    const quantityOf = (id: string) =>
      new Decimal((quantities[id] ?? "0").replace(",", ".")).toFixed();
    const result =
      kind === "receipt"
        ? await createGoodsReceipt(
            {
              warehouseId,
              purchaseOrderId: orderId,
              receivedDate: toDate(date),
              lines: entered.map((line) => ({ poLineId: line.id, quantity: quantityOf(line.id) })),
            },
            key,
          )
        : await createDelivery(
            {
              warehouseId,
              salesOrderId: orderId,
              deliveryDate: toDate(date),
              lines: entered.map((line) => ({ soLineId: line.id, quantity: quantityOf(line.id) })),
            },
            key,
          );
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateOperations(queryClient);
    toast.success(t(`createdToast.${kind}`, { number: result.data.number }));
    router.push(`${ORDERS[config.orderKind].href}/${encodeURIComponent(orderId)}`);
  }

  if (stocked.length === 0) return <Alert tone="info">{t("noStockedLines")}</Alert>;

  return (
    <>
      {error && <Alert>{error}</Alert>}
      <DetailSection className="grid gap-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2">
        <SelectField
          label={t("warehouse")}
          value={warehouseId}
          onChange={setWarehouse}
          options={warehouseOptions}
          placeholder={warehousesPending ? tc("loading") : t("noWarehouses")}
          error={showErrors && !warehouseId ? t("warehouseRequired") : undefined}
        />
        <TextField
          label={t(`dateLabel.${kind}`)}
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </DetailSection>

      <DetailSection>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-white/10">
            <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-3 py-2 first:pl-(--row-start) last:pr-(--gutter)">
                  {t("item")}
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right first:pl-(--row-start) last:pr-(--gutter)"
                >
                  {t("ordered")}
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right first:pl-(--row-start) last:pr-(--gutter)"
                >
                  {t(`done.${kind}`)}
                </th>
                <th
                  scope="col"
                  className="w-40 px-3 py-2 text-right first:pl-(--row-start) last:pr-(--gutter)"
                >
                  {t(`now.${kind}`)}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {stocked.map((line, index) => {
                const left = remaining(line.quantity, handled(line));
                return (
                  <tr key={line.id}>
                    <td className="px-3 py-2 first:pl-(--row-start) last:pr-(--gutter)">
                      <p className="font-medium text-zinc-900 dark:text-white">
                        <ItemName id={line.itemId as string} />
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{line.description}</p>
                    </td>
                    <td className="px-3 py-2 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                      {Number(line.quantity)}
                    </td>
                    <td className="px-3 py-2 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                      {Number(handled(line) ?? 0)}
                    </td>
                    <td className="px-3 py-2 first:pl-(--row-start) last:pr-(--gutter)">
                      <TextField
                        compact
                        align="right"
                        label={t(`now.${kind}`)}
                        inputMode="decimal"
                        disabled={left === 0}
                        value={quantities[line.id] ?? ""}
                        onChange={(event) =>
                          setQuantities((q) => ({ ...q, [line.id]: event.target.value }))
                        }
                        error={showErrors ? (problems[index] ?? undefined) : undefined}
                        hint={left > 0 ? t("remaining", { count: left }) : t("complete")}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DetailSection>
      {showErrors && entered.length === 0 && (
        <p role="alert" className="text-danger-700 dark:text-danger-400 text-sm">
          {t("nothingEntered")}
        </p>
      )}
      {stocked.length < lines.length && (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("serviceLinesNote")}</p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t(`draftHint.${kind}`)}</p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button variant="secondary" onClick={() => router.back()} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending}>
            {t(`save.${kind}`)}
          </Button>
        </div>
      </div>
    </>
  );
}

/** Read-only details of the order this document is created from. */
function OrderSummary({
  kind,
  orderId,
  order,
}: {
  kind: FulfilmentKind;
  orderId: string;
  order: ReturnType<typeof useOrder>["data"];
}) {
  const t = useTranslations("fulfilment");
  const formatMoney = useFormatMoney();
  const config = FULFIL[kind];
  const formatDay = useFormatDay();
  const day = (value?: Date | string | null) => (value ? formatDay(value) : "—");

  return (
    <DetailSection className="py-3 pr-(--gutter) pl-(--row-start)">
      <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-5">
        <Fact label={t(`order.${kind}`)}>
          {order ? (
            <Link
              href={`${ORDERS[config.orderKind].href}/${encodeURIComponent(orderId)}`}
              className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
            >
              {order.number}
            </Link>
          ) : (
            "…"
          )}
        </Fact>
        <Fact label={t(`party.${kind}`)}>
          {order ? <PartyName kind={config.party} id={orderPartyId(order)} /> : "…"}
        </Fact>
        <Fact label={t("orderDate")}>{order ? day(orderDate(order)) : "…"}</Fact>
        <Fact label={t(`secondDate.${kind}`)}>{order ? day(orderSecondDate(order)) : "…"}</Fact>
        <Fact label={t("orderTotal")}>
          {order ? formatMoney(order.total, order.currency) : "…"}
        </Fact>
      </dl>
      {order && (
        <div className="mt-4">
          <OrderStatusBadge status={order.status as never} />
        </div>
      )}
    </DetailSection>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 text-zinc-900 dark:text-white">{children}</dd>
    </div>
  );
}
