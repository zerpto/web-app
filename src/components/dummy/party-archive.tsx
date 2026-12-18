"use client";

// Archiving and restoring vendors or customers: one handler for the "…" menu on the record's page
// (top right, beside Edit), on its edit page (top right, under the name) and in the list's row
// menu, so all of them behave the same. Archiving asks first; restoring does not.

import { ArchiveBoxIcon, ArrowUturnLeftIcon } from "@heroicons/react/16/solid";
import { ConfirmDialog, type RowMenuItem } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { setPartyStatus } from "./party-status-store";

type Party = { code: string; name: string; status: "active" | "archived" };

export function usePartyArchive({
  archiveLabel,
  archiveBody,
  restoreLabel,
}: {
  archiveLabel: string;
  archiveBody: string;
  restoreLabel: string;
}) {
  const t = useTranslations("dummy.partyForm");
  const [asked, setAsked] = useState<Party>();

  function restore(party: Party) {
    setPartyStatus(party.code, "active");
    toast.success(t("restored", { name: party.name }));
  }

  /** The menu items: Archive for an active record, Restore for an archived one. */
  const menuFor = (party: Party): RowMenuItem[] => [
    party.status === "archived"
      ? { label: restoreLabel, icon: ArrowUturnLeftIcon, onClick: () => restore(party) }
      : { label: archiveLabel, icon: ArchiveBoxIcon, onClick: () => setAsked(party) },
  ];

  const dialog = (
    <ConfirmDialog
      open={Boolean(asked)}
      onClose={() => setAsked(undefined)}
      title={archiveLabel}
      description={archiveBody}
      confirmLabel={archiveLabel}
      onConfirm={async () => {
        setPartyStatus(asked!.code, "archived");
        toast.success(t("archived", { name: asked!.name }));
        return true;
      }}
    />
  );

  return { menuFor, dialog };
}
