"use client";

import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { allocateApPayment } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { dec, toApiDecimal } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";

/**
 * Applies what is left of a vendor payment (a down payment, or an overpayment) to posted bills of
 * the same vendor, with a separate amount for each. Mount only while open.
 */
export function ApplyPaymentDialog({
  paymentId,
  vendorId,
  currency,
  unallocated,
  onClose,
}: {
  paymentId: string;
  vendorId: string;
  currency: string;
  unallocated: string;
  onClose: () => void;
}) {
  const t = useTranslations("payments");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const queryClient = useQueryClient();
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invoices = useAllRows("/v1/ap/invoices", { filters: { vendorId } as never });
  const open = useMemo(
    () =>
      invoices.rows
        .filter(
          (bill) =>
            (bill.status === "posted" || bill.status === "partially_paid") &&
            bill.currency === currency &&
            dec(bill.amountDue).gt(0),
        )
        .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()),
    [invoices.rows, currency],
  );

  const total = Object.values(amounts).reduce((sum, value) => sum.plus(dec(value)), dec(0));
  const left = dec(unallocated).minus(total);
  const over = left.isNegative();
  const rowOver = (id: string, due: string) => dec(amounts[id]).gt(dec(due));
  const entries = open.filter((bill) => dec(amounts[bill.id]).gt(0));
  const valid =
    entries.length > 0 && !over && entries.every((bill) => !rowOver(bill.id, bill.amountDue));

  // Fill a bill with as much as it owes, up to what the payment has left.
  function fill(id: string, due: string) {
    const current = dec(amounts[id]);
    const room = dec(unallocated).minus(total).plus(current);
    const value = room.lt(dec(due)) ? room : dec(due);
    setAmounts((all) => ({ ...all, [id]: value.gt(0) ? toApiDecimal(value) : "" }));
  }

  async function submit() {
    if (!valid) return;
    setPending(true);
    setError(null);
    const result = await allocateApPayment(
      paymentId,
      {
        allocations: entries.map((bill) => ({
          invoiceId: bill.id,
          amount: toApiDecimal(dec(amounts[bill.id])),
        })),
      },
      key,
    );
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateResource(
      queryClient,
      "/v1/ap/payments",
      "/v1/ap/invoices",
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    toast.success(t("appliedToast"));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={BanknotesIcon}
      title={t("applyToBillsTitle")}
      description={t("applyToBillsBody", { amount: formatMoney(unallocated, currency) })}
      size="lg"
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        {invoices.isPending || !invoices.isComplete ? (
          <div
            aria-busy="true"
            className="h-24 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5"
          />
        ) : open.length === 0 ? (
          <p className="rounded-xl bg-zinc-50 px-4 py-6 text-center text-sm text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
            {t("noOpenBills", { currency })}
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-zinc-200 overflow-y-auto rounded-xl ring-1 ring-zinc-200 ring-inset dark:divide-white/10 dark:ring-white/10">
            {open.map((bill) => (
              <li key={bill.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-900 dark:text-white">{bill.number}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {t("due")} {formatDay(bill.dueDate)} · {t("owed")}{" "}
                    {formatMoney(bill.amountDue, bill.currency)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-32">
                    <TextField
                      compact
                      align="right"
                      label={`${bill.number} · ${t("applyAmount")}`}
                      placeholder={t("applyAmount")}
                      inputMode="decimal"
                      value={amounts[bill.id] ?? ""}
                      error={rowOver(bill.id, bill.amountDue) ? t("owed") : undefined}
                      onChange={(event) =>
                        setAmounts((all) => ({ ...all, [bill.id]: event.target.value }))
                      }
                    />
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => fill(bill.id, bill.amountDue)}>
                    {t("payInFull")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p
          className={`text-sm ${over ? "text-danger-600 dark:text-danger-400" : "text-zinc-600 dark:text-zinc-400"}`}
        >
          {t("unallocatedBalance")}:{" "}
          <span className="font-semibold tabular-nums">{formatMoney(left, currency)}</span>
        </p>
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending} disabled={!valid}>
            {t("applySubmit")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
