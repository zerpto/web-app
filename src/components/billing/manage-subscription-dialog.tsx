"use client";

import { AdjustmentsHorizontalIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { StepperField } from "@/components/ui/stepper-field";
import { SwitchField } from "@/components/ui/switch-field";
import { updateSubscription } from "@/lib/api/billing-api";
import { useFormatMoney } from "@/lib/format";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { estimateTotal, priceFor } from "@/lib/billing";
import { INVOICES_KEY, type Plan, SUBSCRIPTION_KEY, type Subscription } from "./shared";

/** PATCH /v1/billing/subscription with `seats` and/or `api_addon`. Mount only while open. */
export function ManageSubscriptionDialog({
  subscription,
  plan,
  onClose,
}: {
  subscription: Subscription;
  plan: Plan | undefined;
  onClose: () => void;
}) {
  const t = useTranslations("billing.manage");
  const tb = useTranslations("billing");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const [seats, setSeats] = useState(subscription.seats);
  const [apiAddon, setApiAddon] = useState(subscription.api_addon);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cycle = subscription.billing_cycle ?? "monthly";
  const price = plan && priceFor(plan, cycle);
  const minSeats = plan?.included_seats ?? 1;
  const changed = seats !== subscription.seats || apiAddon !== subscription.api_addon;
  const before = plan && price ? estimateTotal(plan, price, subscription.seats) : null;
  const after = plan && price ? estimateTotal(plan, price, seats) : null;

  async function save() {
    setPending(true);
    setError(null);
    const result = await updateSubscription({
      ...(seats !== subscription.seats && { seats }),
      ...(apiAddon !== subscription.api_addon && { api_addon: apiAddon }),
    });
    setPending(false);

    if (!result.ok) {
      setError(errorMessage(result));
      return;
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY }),
      queryClient.invalidateQueries({ queryKey: INVOICES_KEY }),
    ]);
    toast.success(t("saved"));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={AdjustmentsHorizontalIcon}
      title={t("title")}
      description={t("description")}
    >
      <div className="space-y-6">
        {error && <Alert>{error}</Alert>}

        <StepperField
          label={t("seats")}
          value={seats}
          onChange={setSeats}
          min={minSeats}
          hint={
            plan && price
              ? t("seatsHint", {
                  included: plan.included_seats,
                  price: formatMoney(price.extra_seat_price.amount, price.extra_seat_price.currency),
                  cycle: tb(`per.${cycle}`),
                })
              : undefined
          }
        />

        <div className="border-t border-zinc-200 pt-5 dark:border-white/10">
          <SwitchField
            label={t("apiAddon")}
            description={t("apiAddonHint")}
            checked={apiAddon}
            onChange={setApiAddon}
          />
        </div>

        {before && after && (
          <dl className="space-y-2 rounded-xl bg-zinc-50 p-4 text-sm ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
            <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
              <dt>{t("current")}</dt>
              <dd className="tabular-nums">
                {formatMoney(before.total, before.currency)} {tb(`per.${cycle}`)}
              </dd>
            </div>
            <div className="flex justify-between font-semibold text-zinc-900 dark:text-white">
              <dt>{t("new")}</dt>
              <dd className="tabular-nums">
                {formatMoney(after.total, after.currency)} {tb(`per.${cycle}`)}
              </dd>
            </div>
            <p className="pt-1 text-xs text-zinc-500 dark:text-zinc-400">{t("estimateNote")}</p>
          </dl>
        )}

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={save} loading={pending} disabled={!changed}>
            {pending ? tc("saving") : tc("save")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
