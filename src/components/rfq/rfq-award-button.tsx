"use client";

import { TrophyIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { invalidateResource } from "@/lib/api/invalidate";
import { awardRfq } from "@/lib/api/operations-api";
import { useDocActions } from "@/lib/use-doc-actions";

/** Awards one quote of a sent (or awarded, to swap the winner) request, after a confirmation. */
export function RfqAwardButton({
  rfqId,
  quoteId,
  vendorName,
}: {
  rfqId: string;
  quoteId: string;
  vendorName: string;
}) {
  const t = useTranslations("rfq");
  const queryClient = useQueryClient();
  const { run } = useDocActions();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <TrophyIcon aria-hidden="true" className="size-4" />
        {t("award")}
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("awardTitle", { vendor: vendorName })}
        description={t("awardBody")}
        confirmLabel={t("award")}
        onConfirm={async () => {
          const result = await run(`award-${quoteId}`, (key) => awardRfq(rfqId, quoteId, key));
          if (!result.ok) return false;
          await invalidateResource(queryClient, "/v1/purchasing/rfqs");
          toast.success(t("awardedToast", { vendor: vendorName }));
          return true;
        }}
      />
    </>
  );
}
