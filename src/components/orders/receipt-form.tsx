"use client";

import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
} from "@headlessui/react";
import { ChevronUpDownIcon, XMarkIcon } from "@heroicons/react/16/solid";
import { useQueryClient } from "@tanstack/react-query";
import type { GoodsReceipt } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import clsx from "clsx";
import Decimal from "decimal.js";
import { toast } from "sonner";
import { useParty } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { VendorInfo } from "@/components/finance/vendor-info";
import { useItem } from "@/components/inventory/lookups";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { detailStyles, Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateOperations } from "@/lib/api/invalidate";
import {
  createGoodsReceipt,
  updateGoodsReceipt,
  uploadReceiptDeliveryNote,
  uploadReceiptEvidences,
} from "@/lib/api/operations-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { today, toDate, toDateInput, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { FULFIL } from "@/lib/fulfilment";
import { useWarehouses } from "@/lib/inventory";
import { ORDERS, orderPartyId, type PurchaseOrder, remaining, useOrder } from "@/lib/orders";
import { EvidenceGrid, ItemHeader, LineItem, NotePane } from "./receipt-parts";

const config = FULFIL.receipt;

type SaveState = "idle" | "saving" | "uploading" | "saved";

/**
 * New goods receipt, or (with `receipt`) the same form editing a draft. One receipt can now combine lines from several approved purchase orders of
 * the same vendor: the vendor is shown read-only (fixed by the vendor-scoped route) or picked
 * first, then any number of that vendor's open orders are added as chips, each getting its own
 * section of lines to enter quantities for.
 */
export function ReceiptForm({
  vendorId: presetVendorId,
  presetOrder = "",
  receipt,
  savedHref,
}: {
  /** Fixes the vendor and shows it read-only (the vendor-scoped route). */
  vendorId?: string;
  /** Edits this draft instead of creating a receipt: prefilled, vendor fixed, saved with PATCH. */
  receipt?: GoodsReceipt;
  /** Pre-checks this order (e.g. "Receive goods" from a PO page); its vendor is resolved if not given. */
  presetOrder?: string;
  /** Where to go after creating the receipt (default: its page under the receipts list). */
  savedHref?: (id: string) => string;
}) {
  const t = useTranslations("fulfilment");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const formatMoney = useFormatMoney();
  const { options: warehouseOptions, isPending: warehousesPending } = useWarehouses();

  const [manualVendorId, setManualVendorId] = useState("");
  const [orderIds, setOrderIds] = useState<string[]>(
    receipt ? receipt.purchaseOrderIds : presetOrder ? [presetOrder] : [],
  );
  const [quantityOverrides, setQuantityOverrides] = useState<Record<string, string>>({});
  const [date, setDate] = useState(receipt ? toDateInput(receipt.receivedDate) : today());
  const [warehouse, setWarehouse] = useState(receipt?.warehouseId ?? "");
  const [deliveryNote, setDeliveryNote] = useState<File | null>(null);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [key, setKey] = useState(newIdempotencyKey);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const busy = saveState === "saving" || saveState === "uploading";

  // A preset order (e.g. "Receive goods" from a PO page) may arrive without a vendor: resolve it.
  const presetOrderQuery = useOrder(
    "purchase_order",
    !presetVendorId && presetOrder ? presetOrder : undefined,
  );
  const resolvedPresetVendorId = presetOrderQuery.data
    ? orderPartyId(presetOrderQuery.data)
    : undefined;
  const vendorFixed = Boolean(presetVendorId || receipt || resolvedPresetVendorId);
  const vendorId =
    presetVendorId || receipt?.vendorId || manualVendorId || resolvedPresetVendorId || "";
  const vendor = useParty("ap", vendorId || undefined);

  const first = useAllRows(ORDERS.purchase_order.path, {
    filters: { vendorId, status: config.openStatuses[0] } as never,
    enabled: Boolean(vendorId),
  });
  const second = useAllRows(ORDERS.purchase_order.path, {
    filters: { vendorId, status: config.openStatuses[1] } as never,
    enabled: Boolean(vendorId),
  });
  const openOrders = useMemo(() => [...first.rows, ...second.rows], [first.rows, second.rows]);
  const ordersLoading = Boolean(vendorId) && (first.isPending || second.isPending);
  const selectedOrders = useMemo(
    () =>
      orderIds
        .map((id) => openOrders.find((order) => order.id === id))
        .filter((order): order is PurchaseOrder => Boolean(order)),
    [openOrders, orderIds],
  );

  // Editing: a line already on the draft starts at its saved quantity, and the other lines of those
  // orders at 0 (not silently added); lines of an order added during the edit start at what is open.
  const draftQuantity = useMemo(
    () => new Map(receipt?.lines.map((line) => [line.poLineId, String(Number(line.quantity))])),
    [receipt],
  );
  const draftOrders = useMemo(() => new Set(receipt?.purchaseOrderIds), [receipt]);
  const orderOfLine = useMemo(
    () =>
      new Map(selectedOrders.flatMap((order) => order.lines.map((line) => [line.id, order.id]))),
    [selectedOrders],
  );
  const quantityOf = (line: PurchaseOrder["lines"][number]) =>
    quantityOverrides[line.id] ??
    draftQuantity.get(line.id) ??
    (draftOrders.has(orderOfLine.get(line.id) ?? "")
      ? "0"
      : String(remaining(line.quantity, line.receivedQuantity)));

  const allStocked = useMemo(
    () => selectedOrders.flatMap((order) => order.lines.filter((line) => line.itemId)),
    [selectedOrders],
  );
  const totalLines = selectedOrders.reduce((sum, order) => sum + order.lines.length, 0);

  const problems = new Map(
    allStocked.map((line) => {
      const text = quantityOf(line).replace(",", ".").trim();
      if (text === "") return [line.id, null] as const;
      const value = Number(text);
      if (!Number.isFinite(value) || value < 0) return [line.id, t("quantityInvalid")] as const;
      if (value > remaining(line.quantity, line.receivedQuantity)) {
        return [line.id, t("overRemaining")] as const;
      }
      return [line.id, null] as const;
    }),
  );
  const entered = allStocked.filter((line) => Number(quantityOf(line).replace(",", ".")) > 0);
  // Default to the first item's own warehouse, else the first active one.
  const firstItem = useItem(allStocked[0]?.itemId ?? undefined);
  const itemDefault = warehouseOptions.find(
    (o) => o.value === firstItem.data?.defaultWarehouseId,
  )?.value;
  const warehouseId = warehouse || itemDefault || warehouseOptions[0]?.value || "";
  const valid =
    entered.length > 0 &&
    [...problems.values()].every((p) => p === null) &&
    Boolean(warehouseId) &&
    Boolean(date);

  async function submit() {
    setShowErrors(true);
    if (!valid) return;
    setSaveState("saving");
    setError(null);
    const lines = entered.map((line) => ({
      poLineId: line.id,
      quantity: new Decimal(quantityOf(line).replace(",", ".")).toFixed(),
    }));
    const result = receipt
      ? await updateGoodsReceipt(receipt.id, { warehouseId, receivedDate: toDate(date), lines })
      : await createGoodsReceipt({ vendorId, warehouseId, receivedDate: toDate(date), lines }, key);
    if (!result.ok) {
      setSaveState("idle");
      if (!receipt && shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    const receiptId = result.data.id;
    if (deliveryNote || evidenceFiles.length > 0) {
      setSaveState("uploading");
      if (deliveryNote) {
        const noteResult = await uploadReceiptDeliveryNote(
          receiptId,
          deliveryNote,
          newIdempotencyKey(),
        );
        if (!noteResult.ok) toast.error(errorMessage(noteResult));
      }
      if (evidenceFiles.length > 0) {
        const evidenceResult = await uploadReceiptEvidences(
          receiptId,
          evidenceFiles,
          newIdempotencyKey(),
        );
        if (!evidenceResult.ok) toast.error(errorMessage(evidenceResult));
      }
    }
    setSaveState("saved");
    await invalidateOperations(queryClient);
    toast.success(
      t(receipt ? "updatedToast" : "createdToast.receipt", { number: result.data.number }),
    );
    router.push(savedHref?.(receiptId) ?? `${config.href}/${encodeURIComponent(receiptId)}`);
  }

  const orderOptions = useMemo(
    () =>
      openOrders.map((order) => ({
        value: order.id,
        label: order.number,
        description: formatMoney(order.total, order.currency),
      })),
    [openOrders, formatMoney],
  );

  return (
    <PageContainer>
      {receipt ? (
        <PageHeader
          title={t("editTitle.receipt", { number: receipt.number })}
          description={t("editDescription.receipt")}
        />
      ) : (
        <PageHeader title={t("newTitle.receipt")} description={t("newDescription.receipt")} />
      )}

      {/* Files are only staged here; `submit` uploads them once the receipt exists. */}
      <div className="grid gap-y-3 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] lg:gap-x-(--gutter)">
        <Section.Left>
          <NotePane
            file={
              deliveryNote
                ? {
                    name: deliveryNote.name,
                    size: deliveryNote.size,
                    type: deliveryNote.type,
                    local: deliveryNote,
                  }
                : receipt?.deliveryNote
                  ? {
                      name: receipt.deliveryNote.filename,
                      size: receipt.deliveryNote.size,
                      type: receipt.deliveryNote.contentType,
                      url: receipt.deliveryNote.downloadUrl,
                    }
                  : null
            }
            onPick={setDeliveryNote}
            // A staged replacement can be dropped (back to the saved note); the saved one can't.
            onRemove={deliveryNote ? () => setDeliveryNote(null) : undefined}
            disabled={busy}
          />
        </Section.Left>

        <Section.Wrapper>
          <Section.Right title={vendorFixed ? (vendor.data?.name ?? "…") : undefined}>
            <Section.Right.Content className={vendorFixed ? "pt-0" : undefined}>
              {vendorFixed ? (
                vendor.data ? (
                  <VendorInfo vendor={vendor.data} />
                ) : (
                  <div className="h-10 animate-pulse rounded bg-zinc-100 dark:bg-white/5" />
                )
              ) : (
                <PartyField
                  kind="ap"
                  label={t("party.receipt")}
                  value={vendorId}
                  onChange={(id) => {
                    setManualVendorId(id);
                    setOrderIds([]);
                  }}
                />
              )}
            </Section.Right.Content>
          </Section.Right>

          {vendorId && (
            <>
              <Section.Right title={t("detailsTitle")}>
                <Section.Right.Content className="grid gap-3 pt-0 sm:grid-cols-2">
                  <SelectField
                    label={t("warehouse")}
                    value={warehouseId}
                    onChange={setWarehouse}
                    options={warehouseOptions}
                    placeholder={warehousesPending ? tc("loading") : t("noWarehouses")}
                    error={showErrors && !warehouseId ? t("warehouseRequired") : undefined}
                  />
                  <TextField
                    label={t("dateLabel.receipt")}
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                  />
                </Section.Right.Content>
              </Section.Right>

              <Section.Right title={t("pickOrders")} subtitle={t("pickOrdersHint")}>
                <Section.Right.Content className="pt-0">
                  <OrderChips
                    options={orderOptions}
                    value={orderIds}
                    onChange={setOrderIds}
                    loading={ordersLoading}
                    emptyText={t("noOpenOrders.receipt")}
                    placeholder={t("pickOrder.receipt")}
                  />
                </Section.Right.Content>
              </Section.Right>

              {selectedOrders.length === 0 ? (
                <Section.Right>
                  <Section.Right.Content className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    {t("noOrdersPicked")}
                  </Section.Right.Content>
                </Section.Right>
              ) : (
                selectedOrders.map((order) => (
                  <Section.Right
                    key={order.id}
                    title={order.number}
                    subtitle={formatMoney(order.total, order.currency)}
                  >
                    <OrderLines
                      lines={order.lines.filter((line) => line.itemId)}
                      quantityOf={quantityOf}
                      onQuantity={(lineId, value) =>
                        setQuantityOverrides((q) => ({ ...q, [lineId]: value }))
                      }
                      problems={showErrors ? problems : undefined}
                      disabled={busy}
                    />
                  </Section.Right>
                ))
              )}

              <Section.Right
                title={t("files.evidenceLabel")}
                subtitle={t("files.evidenceSubtitle")}
              >
                <EvidenceGrid
                  items={[
                    ...(receipt?.evidences ?? []).map((saved) => ({
                      key: saved.id,
                      name: saved.filename,
                      size: saved.size,
                      type: saved.contentType,
                      url: saved.downloadUrl,
                    })),
                    ...evidenceFiles.map((file, index) => ({
                      key: `${file.name}-${file.size}-${index}`,
                      name: file.name,
                      size: file.size,
                      type: file.type,
                      local: file,
                      onRemove: () => setEvidenceFiles((all) => all.filter((_, i) => i !== index)),
                    })),
                  ]}
                  onAdd={(picked) => setEvidenceFiles((all) => [...all, ...picked])}
                  disabled={busy}
                />
              </Section.Right>
            </>
          )}
        </Section.Wrapper>
      </div>

      {error && <Alert>{error}</Alert>}
      {showErrors && selectedOrders.length > 0 && entered.length === 0 && (
        <p role="alert" className="text-danger-700 dark:text-danger-400 text-sm">
          {t("nothingEntered")}
        </p>
      )}
      {allStocked.length < totalLines && (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("serviceLinesNote")}</p>
      )}

      <PageFooter>
        {vendorId && (
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftHint.receipt")}</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button variant="secondary" onClick={() => router.back()} disabled={busy}>
                {tc("cancel")}
              </Button>
              <Button onClick={submit} loading={busy} disabled={saveState === "saved"}>
                {saveState === "saving"
                  ? tc("saving")
                  : saveState === "uploading"
                    ? t("files.uploading")
                    : saveState === "saved"
                      ? tc("saved")
                      : receipt
                        ? t("saveChanges")
                        : t("save.receipt")}
              </Button>
            </div>
          </div>
        )}
      </PageFooter>
    </PageContainer>
  );
}

type ChipOption = { value: string; label: string; description?: string };

/** Multiselect: already-chosen orders show as removable chips; the combobox only offers the rest. */
function OrderChips({
  options,
  value,
  onChange,
  loading,
  emptyText,
  placeholder,
}: {
  options: ChipOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  loading?: boolean;
  emptyText: string;
  placeholder?: string;
}) {
  const tc = useTranslations("common");
  const [query, setQuery] = useState("");
  const selected = options.filter((option) => value.includes(option.value));
  const available = options.filter((option) => !value.includes(option.value));
  const needle = query.trim().toLowerCase();
  const results = needle
    ? available.filter((option) =>
        `${option.label} ${option.description ?? ""}`.toLowerCase().includes(needle),
      )
    : available;

  return (
    <div>
      <Combobox
        value={null}
        immediate
        onChange={(option: ChipOption | null) => {
          if (!option) return;
          onChange([...value, option.value]);
          setQuery("");
        }}
      >
        <div className="relative">
          <div className="focus-within:ring-brand-600 dark:focus-within:ring-brand-400 flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg bg-white py-1 pr-9 pl-1.5 ring-1 ring-zinc-300 ring-inset focus-within:ring-2 dark:bg-white/5 dark:ring-white/10">
            {selected.map((option) => (
              <span
                key={option.value}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-100 py-0.5 pr-1 pl-2.5 text-sm text-zinc-800 ring-1 ring-zinc-200 ring-inset dark:bg-white/10 dark:text-zinc-200 dark:ring-white/10"
              >
                {option.label}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((id) => id !== option.value))}
                  aria-label={`${tc("remove")} ${option.label}`}
                  className="focus-visible:outline-brand-600 grid size-4 place-items-center rounded-full text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <XMarkIcon aria-hidden="true" className="size-3" />
                </button>
              </span>
            ))}
            <ComboboxInput
              placeholder={selected.length === 0 ? placeholder : undefined}
              displayValue={() => ""}
              onChange={(event) => setQuery(event.target.value)}
              className="min-w-24 flex-1 border-0 bg-transparent p-1 text-sm text-zinc-900 placeholder:text-zinc-400 focus:ring-0 focus:outline-none dark:text-white"
            />
          </div>
          <ComboboxButton className="absolute inset-y-0 right-0 grid w-9 place-items-center">
            <ChevronUpDownIcon aria-hidden="true" className="size-4 text-zinc-400" />
          </ComboboxButton>
        </div>
        <ComboboxOptions
          anchor="bottom start"
          transition
          className="z-50 max-h-64 w-(--input-width) min-w-56 overflow-auto rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 transition duration-100 ease-out [--anchor-gap:6px] focus:outline-none data-closed:opacity-0 dark:bg-zinc-900 dark:ring-white/10"
        >
          {results.length === 0 && (
            <p className="px-2.5 py-2 text-sm text-zinc-500 dark:text-zinc-400">
              {loading ? "…" : available.length === 0 ? emptyText : tc("noResults")}
            </p>
          )}
          {results.map((option) => (
            <ComboboxOption
              key={option.value}
              value={option}
              className="group flex cursor-default items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm text-zinc-700 select-none data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
            >
              <span className="truncate">{option.label}</span>
              {option.description && (
                <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
                  {option.description}
                </span>
              )}
            </ComboboxOption>
          ))}
        </ComboboxOptions>
      </Combobox>
    </div>
  );
}

/** Stocked lines of one order: what is open on each, and the quantity arriving now. */
function OrderLines({
  lines,
  quantityOf,
  onQuantity,
  problems,
  disabled,
}: {
  lines: PurchaseOrder["lines"];
  quantityOf: (line: PurchaseOrder["lines"][number]) => string;
  onQuantity: (lineId: string, value: string) => void;
  /** Validation messages by line id, once the user has tried to save. */
  problems?: Map<string, string | null>;
  disabled?: boolean;
}) {
  const t = useTranslations("fulfilment");

  if (lines.length === 0) {
    return (
      <Section.Content className="pt-0">
        <Alert tone="info">{t("noStockedLines")}</Alert>
      </Section.Content>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-zinc-200 text-[13px] dark:divide-white/10">
        <thead className="bg-zinc-50 text-left text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
          <tr>
            <th scope="col" className={detailStyles.th}>
              <ItemHeader>{t("item")}</ItemHeader>
            </th>
            <th scope="col" className={clsx(detailStyles.th, "text-right")}>
              {t("ordered")}
            </th>
            <th scope="col" className={clsx(detailStyles.th, "text-right")}>
              {t("done.receipt")}
            </th>
            <th scope="col" className={clsx(detailStyles.th, "text-right")}>
              {t("open")}
            </th>
            <th scope="col" className={clsx(detailStyles.th, "w-36 text-right")}>
              {t("now.receipt")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
          {lines.map((line) => {
            const left = remaining(line.quantity, line.receivedQuantity);
            const complete = left === 0;
            return (
              <tr
                key={line.id}
                className={complete ? "text-zinc-500 dark:text-zinc-400" : undefined}
              >
                <td className={detailStyles.td}>
                  <LineItem
                    itemId={line.itemId as string}
                    description={line.description}
                    complete={complete}
                  />
                </td>
                <td className={clsx(detailStyles.td, "text-right tabular-nums")}>
                  {Number(line.quantity)}
                </td>
                <td className={clsx(detailStyles.td, "text-right tabular-nums")}>
                  {Number(line.receivedQuantity ?? 0)}
                </td>
                <td className={clsx(detailStyles.td, "text-right font-medium tabular-nums")}>
                  {left}
                </td>
                <td className={clsx(detailStyles.td, "text-right")}>
                  {complete ? (
                    <span className="text-accent-700 dark:text-accent-400 text-xs font-medium">
                      {t("complete")}
                    </span>
                  ) : (
                    <TextField
                      compact
                      align="right"
                      label={t("now.receipt")}
                      inputMode="decimal"
                      disabled={disabled}
                      value={quantityOf(line)}
                      onChange={(event) => onQuantity(line.id, event.target.value)}
                      error={problems?.get(line.id) ?? undefined}
                    />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
