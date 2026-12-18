"use client";

// Archiving and restoring a sample item: one handler for the "…" menu on the item's page (beside
// Edit), on its edit page and in the list's row menu, so all three behave the same. An item with
// stock left can't be archived (the API's `item_has_stock`): the dialog says why.

import { ArchiveBoxIcon, ArrowUturnLeftIcon } from "@heroicons/react/16/solid";
import { Button, ConfirmDialog, Dialog, DialogActions, type RowMenuItem } from "@zerpto/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { stockFigures } from "./item-stock";
import type { SampleItem } from "./items-data";
import { setItemStatus } from "./items-store";

export function useArchiveItem() {
  const t = useTranslations("dummy.itemArchive");
  const tc = useTranslations("common");
  const tl = useTranslations("dummy.itemList");
  const format = useFormatter();
  const [asked, setAsked] = useState<SampleItem>();
  const held = asked ? stockFigures(asked).onHand : undefined;
  const blocked = Boolean(held?.greaterThan(0));
  const close = () => setAsked(undefined);

  function restore(item: SampleItem) {
    setItemStatus(item.sku, "active");
    toast.success(t("restored", { name: item.name }));
  }

  const dialog = (
    <>
      <ConfirmDialog
        open={Boolean(asked) && !blocked}
        onClose={close}
        title={t("title")}
        description={t("body", { name: asked?.name ?? "" })}
        confirmLabel={t("confirm")}
        onConfirm={async () => {
          setItemStatus(asked!.sku, "archived");
          toast.success(t("archived", { name: asked!.name }));
          return true;
        }}
      />
      <Dialog
        open={blocked}
        onClose={close}
        title={t("blockedTitle")}
        description={t("blockedBody", {
          name: asked?.name ?? "",
          qty: format.number(held?.toNumber() ?? 0),
          unit: asked?.unit ?? "",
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

  /** The menu items: Archive for an active item, Restore for an archived one. */
  const menuFor = (item: SampleItem): RowMenuItem[] => [
    item.status === "active"
      ? { label: tl("archive"), icon: ArchiveBoxIcon, onClick: () => setAsked(item) }
      : { label: tl("restore"), icon: ArrowUturnLeftIcon, onClick: () => restore(item) },
  ];

  return { archive: setAsked, restore, menuFor, dialog };
}
