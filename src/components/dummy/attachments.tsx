"use client";

// The sample documents' files on the shared attachments card and preview
// (`@zerpto/ui/attachments`), with the kinds named in the reader's language.

import { type AttachmentRule, useAttachments } from "@zerpto/ui/attachments";
import { useTranslations } from "next-intl";
import { ATTACHMENT_RULES, ATTACHMENTS, type AttachmentStage, type Doc } from "./dummy-data";

/** A document's attachments card (for the main column) and its open preview (`overlay`). */
export function useDocAttachments(doc: Doc) {
  const t = useTranslations("dummy.attachments.kinds");
  const stage: AttachmentStage = doc.stage === "quotation" ? "purchaseOrder" : doc.stage;
  const files = (ATTACHMENTS[doc.id] ?? []).map((file) => ({
    ...file,
    kindLabel: t(`${file.kind}.label`),
    kindShort: t(`${file.kind}.short`),
  }));
  const rules: AttachmentRule[] = ATTACHMENT_RULES[stage].map((rule) => ({
    ...rule,
    label: t(`${rule.kind}.label`),
  }));
  return useAttachments(files, rules);
}
