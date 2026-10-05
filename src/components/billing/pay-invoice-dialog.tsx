"use client";

import { Label, Radio, RadioGroup } from "@headlessui/react";
import { CheckCircleIcon, LockClosedIcon } from "@heroicons/react/20/solid";
import { BanknotesIcon, Squares2X2Icon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { createCheckout, isSafePaymentUrl, type PaymentMethod } from "@/lib/api/billing-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useFormatMoney } from "@/lib/billing";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { type BillingInvoice, INVOICES_KEY, paymentMethods } from "./shared";

type Choice = PaymentMethod | "any";
type PayableInvoice = Pick<BillingInvoice, "id" | "number" | "total">;

/**
 * Picks an optional payment method, creates a gateway checkout and redirects to its hosted
 * page. Mount with `key={invoice.id}` so each invoice starts fresh.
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
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<Choice>("any");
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

  function choose(next: Choice) {
    setMethod(next);
    setIdempotencyKey(newIdempotencyKey());
  }

  async function pay() {
    if (!invoice) return;
    setPending(true);
    setError(null);
    const result = await createCheckout(
      invoice.id,
      method === "any" ? undefined : method,
      idempotencyKey,
    );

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

    if (!isSafePaymentUrl(result.data.payment_url)) {
      setPending(false);
      setError(t("pay.badUrl"));
      return;
    }
    // Leave `pending` on: the page is navigating away.
    window.location.assign(result.data.payment_url);
  }

  const options: { value: Choice; icon: React.ComponentType<React.SVGProps<SVGSVGElement>> }[] = [
    { value: "any", icon: Squares2X2Icon },
    ...paymentMethods,
  ];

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

          <div className="flex items-baseline justify-between rounded-xl bg-zinc-50 px-4 py-3 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
            <span className="text-sm text-zinc-600 dark:text-zinc-400">{t("pay.amountDue")}</span>
            <span className="text-xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
              {formatMoney(invoice.total.amount, invoice.total.currency)}
            </span>
          </div>

          <RadioGroup value={method} onChange={choose} aria-label={t("pay.methodLabel")}>
            <p className="mb-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {t("pay.methodLabel")}
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {options.map(({ value, icon: Icon }) => (
                <Radio
                  key={value}
                  value={value}
                  className={clsx(
                    "group relative flex cursor-pointer flex-col gap-2 rounded-xl bg-white p-3 ring-1 ring-zinc-300 transition focus:outline-none data-checked:bg-brand-50/60 data-checked:ring-2 data-checked:ring-brand-600 data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-brand-600 dark:bg-white/5 dark:ring-white/10 dark:data-checked:bg-brand-500/10 dark:data-checked:ring-brand-500",
                    value === "any" && "col-span-2 sm:col-span-3 sm:flex-row sm:items-center",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className="size-6 text-zinc-500 group-data-checked:text-brand-600 dark:text-zinc-400 dark:group-data-checked:text-brand-400"
                  />
                  <span className="min-w-0">
                    <Label className="block text-sm font-medium text-zinc-900 dark:text-white">
                      {t(`methods.${value}`)}
                    </Label>
                    {value === "any" && (
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        {t("pay.anyHint")}
                      </span>
                    )}
                  </span>
                  <CheckCircleIcon
                    aria-hidden="true"
                    className="absolute top-2.5 right-2.5 size-5 text-brand-600 opacity-0 group-data-checked:opacity-100 dark:text-brand-400"
                  />
                </Radio>
              ))}
            </div>
          </RadioGroup>

          <p className="flex items-start gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <LockClosedIcon aria-hidden="true" className="mt-px size-3.5 shrink-0 text-accent-600 dark:text-accent-400" />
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
