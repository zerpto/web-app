"use client";

// The page the receipt, bill and payment forms share, and the pieces they use around it.

import { CheckIcon } from "@heroicons/react/20/solid";
import { DocumentPage } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { type FieldErrors, type UseFormReturn } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ATTACHMENT_RULES,
  type AttachmentStage,
  PATH,
  GR_PATH,
  BILL_PATH,
  PAYMENT_PATH,
} from "./dummy-data";
import type { EditableAttachment } from "@zerpto/ui/attachments";
import { useFormShelf } from "./use-form-shelf";

const LIST = { gr: GR_PATH, bill: BILL_PATH, payment: PAYMENT_PATH };

/** The breadcrumb trail of a form: the list, then `rest`. */
export function useFormCrumbs(segment: "gr" | "bill" | "payment") {
  const t = useTranslations("dummy");
  const title = {
    gr: t("grList.title"),
    bill: t("billList.title"),
    payment: t("paymentList.title"),
  };
  return [
    { label: t("po.crumb"), href: PATH },
    { label: title[segment], href: LIST[segment] },
  ];
}

/** The files of a form with a `files` field, filed under the kinds the document type keeps. */
export function usePurchaseShelf<T extends { files: EditableAttachment[] }>(
  form: UseFormReturn<T>,
  files: EditableAttachment[],
  stage: AttachmentStage,
  isNew: boolean,
) {
  const tk = useTranslations("dummy.attachments.kinds");
  const t = useTranslations("dummy.orderForm");
  // The forms' values differ; only `files` is touched here.
  const own = form as unknown as UseFormReturn<{ files: EditableAttachment[] }>;
  const errors = own.formState.errors as FieldErrors<{ files: EditableAttachment[] }>;
  return useFormShelf({
    files,
    getFiles: () => own.getValues("files"),
    change: (next) =>
      own.setValue("files", next, {
        shouldDirty: true,
        shouldValidate: own.formState.isSubmitted,
      }),
    rules: ATTACHMENT_RULES[stage].map((rule) => ({
      ...rule,
      label: tk(`${rule.kind}.label` as "other.label"),
    })),
    waitingKey: isNew ? "waitingDocument" : "waitingSave",
    errors: Object.fromEntries(
      files.map((file, i) => [file.id, errors.files?.[i]?.kind ? t("fileKind") : ""]),
    ),
  });
}

export function PurchaseFormPage({
  icon,
  kind,
  title,
  party,
  figures,
  main,
  aside,
  primaryLabel,
  onPrimary,
  onDraft,
  onCancel,
  submitting,
  preview,
  flow,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  kind: string;
  title: string;
  party: React.ReactNode;
  figures: React.ReactNode;
  main: React.ReactNode;
  aside: React.ReactNode;
  primaryLabel: string;
  onPrimary: () => void;
  onDraft: () => void;
  onCancel: () => void;
  submitting: boolean;
  /** The open file's preview. */
  preview: React.ReactNode;
  /** The flow bar, on a form nested under its source. */
  flow?: React.ReactNode;
}) {
  const t = useTranslations("dummy");
  const tc = useTranslations("common");
  return (
    <>
      {/* Both buttons say what they do, so Enter in a field does nothing. */}
      <form noValidate onSubmit={(event) => event.preventDefault()}>
        <DocumentPage
          icon={icon}
          kind={kind}
          title={title}
          pills={<Badge dot>{t("poForm.draft")}</Badge>}
          tag={<Badge>{t("po.sampleData")}</Badge>}
          action={
            <Button onClick={onPrimary} disabled={submitting}>
              <CheckIcon aria-hidden="true" className="size-4" />
              {primaryLabel}
            </Button>
          }
          tools={
            <>
              <Button variant="secondary" onClick={onDraft} disabled={submitting}>
                {t("orderForm.saveDraft")}
              </Button>
              <Button variant="ghost" onClick={onCancel} disabled={submitting}>
                {tc("cancel")}
              </Button>
            </>
          }
          party={party}
          flow={flow}
          figures={figures}
          main={main}
          aside={aside}
        />
      </form>
      {preview}
    </>
  );
}
