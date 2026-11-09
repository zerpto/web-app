"use client";

import { CheckCircleIcon, LockClosedIcon } from "@heroicons/react/20/solid";
import { BanknotesIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { createCheckout, isSafePaymentUrl } from "@/lib/api/billing-api";
import { useFormatMoney } from "@/lib/format";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { type BillingInvoice, INVOICES_KEY } from "./shared";

export type PayableInvoice = Pick<
  BillingInvoice,
  "id" | "number" | "total" | "creditApplied" | "amountDue" | "expiresAt"
>;

/**
 * Creates a Xendit checkout for the invoice and redirects to its hosted page, where the person
 * picks the method. Mount with `key={invoice.id}` so each invoice starts fresh.
 */
export function PayInvoiceDialog({
  invoice,
  onClose,
}: {
  invoice: PayableInvoice | null;
  onClose: () => void;
}) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const format = useFormatter();
  const queryClient = useQueryClient();
  // Kept across retries of the *same* request (timeouts); a new body needs a new key.
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Coming back from the gateway with the browser's Back button restores this page from the
  // back/forward cache with the button still spinning.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => event.persisted && setPending(false);
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function pay() {
    if (!invoice) return;
    setPending(true);
    setError(null);
    const result = await createCheckout(invoice.id, idempotencyKey);

    if (!result.ok) {
      setPending(false);
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      if (result.code === "invoice_not_payable") {
        // Paid or voided in the meantime (e.g. another tab): refresh and step out of the way.
        toast.info(errorMessage(result));
        await queryClient.invalidateQueries({ queryKey: INVOICES_KEY });
        onClose();
        return;
      }
      setError(errorMessage(result));
      return;
    }

    if (!isSafePaymentUrl(result.data.paymentUrl)) {
      setPending(false);
      setError(t("pay.badUrl"));
      return;
    }
    // Leave `pending` on: the page is navigating away.
    window.location.assign(result.data.paymentUrl);
  }

  return (
    <Dialog
      open={invoice !== null}
      onClose={pending ? () => {} : onClose}
      icon={BanknotesIcon}
      title={t("pay.title")}
      description={invoice ? t("pay.description", { number: invoice.number }) : undefined}
    >
      {invoice && (
        <div className="space-y-5">
          {error && <Alert>{error}</Alert>}

          <dl className="divide-y divide-zinc-200 rounded-xl bg-zinc-50 ring-1 ring-zinc-200 ring-inset dark:divide-white/10 dark:bg-white/5 dark:ring-white/10">
            {/* Credit is applied first; Xendit only charges what is left. */}
            {new Decimal(invoice.creditApplied.amount).gt(0) && (
              <>
                <div className="flex justify-between px-4 py-2 text-sm text-zinc-600 dark:text-zinc-400">
                  <dt>{t("pay.total")}</dt>
                  <dd className="tabular-nums">
                    {formatMoney(invoice.total.amount, invoice.total.currency)}
                  </dd>
                </div>
                <div className="flex justify-between px-4 py-2 text-sm text-zinc-600 dark:text-zinc-400">
                  <dt>{t("pay.creditApplied")}</dt>
                  <dd className="tabular-nums">
                    −{formatMoney(invoice.creditApplied.amount, invoice.creditApplied.currency)}
                  </dd>
                </div>
              </>
            )}
            <div className="flex items-baseline justify-between px-4 py-3">
              <dt className="text-sm text-zinc-600 dark:text-zinc-400">{t("pay.amountDue")}</dt>
              <dd className="text-xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(invoice.amountDue.amount, invoice.amountDue.currency)}
              </dd>
            </div>
          </dl>

          {invoice.expiresAt && (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {t("pay.expires", {
                date: format.dateTime(invoice.expiresAt, {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
              })}
            </p>
          )}

          <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
            <li className="flex gap-2">
              <CheckCircleIcon
                aria-hidden="true"
                className="text-accent-600 dark:text-accent-400 mt-0.5 size-4 shrink-0"
              />
              {t("pay.methodsHint")}
            </li>
            <li className="flex gap-2">
              <CheckCircleIcon
                aria-hidden="true"
                className="text-accent-600 dark:text-accent-400 mt-0.5 size-4 shrink-0"
              />
              {t("pay.saveHint")}
            </li>
          </ul>

          <p className="flex items-start gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <LockClosedIcon
              aria-hidden="true"
              className="text-accent-600 dark:text-accent-400 mt-px size-3.5 shrink-0"
            />
            {t("pay.secureNote")}
          </p>

          <DialogActions>
            <Button variant="secondary" onClick={onClose} disabled={pending}>
              {tc("cancel")}
            </Button>
            <Button onClick={pay} loading={pending}>
              {pending ? t("pay.redirecting") : t("pay.submit")}
            </Button>
          </DialogActions>
        </div>
      )}
    </Dialog>
  );
}
