"use client";

// The files of a dummy order on the drag-and-drop shelf, and the preview of the one opened.

import { useTranslations } from "next-intl";
import { type UseFormReturn, useWatch } from "react-hook-form";
import type { OrderKind, OrderValues } from "./order-schema";
import type { AttachmentNeed } from "@zerpto/ui/attachments";
import { useFormShelf } from "./use-form-shelf";

const RULES = {
  purchaseOrder: [
    { kind: "orderConfirmation", need: "recommended" },
    { kind: "approvalMemo", need: "required" },
    { kind: "specification", need: "optional" },
    { kind: "contract", need: "optional" },
    { kind: "other", need: "optional" },
  ],
  salesOrder: [
    { kind: "customerPo", need: "recommended" },
    { kind: "signedQuotation", need: "optional" },
    { kind: "other", need: "optional" },
  ],
} satisfies Record<OrderKind, { kind: string; need: AttachmentNeed }[]>;

export function useOrderFiles(form: UseFormReturn<OrderValues>, kind: OrderKind, isNew: boolean) {
  const t = useTranslations("dummy.orderForm.files");
  const tk = useTranslations("dummy.attachments.kinds");
  const { control, setValue, getValues, formState } = form;
  const files = useWatch({ control, name: "files" });

  return useFormShelf({
    files,
    getFiles: () => getValues("files"),
    change: (next) =>
      setValue("files", next, { shouldDirty: true, shouldValidate: formState.isSubmitted }),
    rules: RULES[kind].map((rule) => ({
      ...rule,
      label:
        rule.kind === "customerPo" || rule.kind === "signedQuotation"
          ? t(`kinds.${rule.kind}`)
          : tk(`${rule.kind}.label` as "other.label"),
    })),
    waitingKey: isNew ? "waitingCreate" : "waitingSave",
    errors: Object.fromEntries(
      files.map((file, i) => [file.id, formState.errors.files?.[i]?.kind?.message ?? ""]),
    ),
  });
}
