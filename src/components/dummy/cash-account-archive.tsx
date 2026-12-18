"use client";

// Archiving and restoring a sample cash account: one handler for the "…" menu on the account's
// page (beside Edit), on its edit page and in the list's row menu, so all three behave the same. A bank account with an open reconciliation can't be archived (the API's
// `bank_account_has_open_reconciliation`): the dialog says why. Money still in the account or a
// default role does not block it, but the confirmation names them.

import { ArchiveBoxIcon, ArrowUturnLeftIcon } from "@heroicons/react/16/solid";
import { Button, ConfirmDialog, Dialog, DialogActions, type RowMenuItem } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import type { CashAccount } from "./cash-accounts-data";
import { setCashAccountStatus } from "./cash-accounts-store";
import { balanceOf, openReconciliationOf } from "./cash-movements-data";

export function useArchiveCashAccount() {
  const t = useTranslations("dummy.cashAccounts.archive");
  const tc = useTranslations("common");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const [asked, setAsked] = useState<CashAccount>();
  const open = asked ? openReconciliationOf(asked.id) : undefined;
  const balance = asked ? balanceOf(asked) : undefined;
  const close = () => setAsked(undefined);

  function restore(account: CashAccount) {
    setCashAccountStatus(account.id, "active");
    toast.success(t("restored", { name: account.name }));
  }

  const warnings = asked
    ? [
        balance && !balance.isZero()
          ? t("stillHolds", { amount: formatMoney(balance.toString(), asked.currency) })
          : undefined,
        asked.defaultReceiving || asked.defaultPaying ? t("isDefault") : undefined,
      ].filter(Boolean)
    : [];

  const dialog = (
    <>
      <ConfirmDialog
        open={Boolean(asked) && !open}
        onClose={close}
        title={t("title")}
        description={[t("body", { name: asked?.name ?? "" }), ...warnings].join(" ")}
        confirmLabel={t("confirm")}
        onConfirm={async () => {
          setCashAccountStatus(asked!.id, "archived");
          toast.success(t("archived", { name: asked!.name }));
          return true;
        }}
      />
      <Dialog
        open={Boolean(open)}
        onClose={close}
        title={t("blockedTitle")}
        description={t("blockedBody", {
          name: asked?.name ?? "",
          from: open ? formatDay(open.periodStart) : "",
          to: open ? formatDay(open.periodEnd) : "",
        })}
        size="sm"
      >
        <DialogActions>
          <Button variant="secondary" onClick={close}>
            {tc("close")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );

  /** The menu items: Archive for an active account, Restore for an archived one. */
  const menuFor = (account: CashAccount): RowMenuItem[] => [
    account.status === "active"
      ? { label: t("action"), icon: ArchiveBoxIcon, onClick: () => setAsked(account) }
      : { label: t("restore"), icon: ArrowUturnLeftIcon, onClick: () => restore(account) },
  ];

  return { archive: setAsked, restore, menuFor, dialog };
}
