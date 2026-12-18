"use client";

// The drag-and-drop shelf as the dummy forms use it: translated labels, and the picked files kept
// in the form. Nothing is uploaded.

import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useFormatDay } from "@/lib/format";
import { TODAY } from "./sales/sales-data";
import {
  type EditableAttachment,
  type AttachmentRule,
  useEditableAttachments,
} from "@zerpto/ui/attachments";

const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function useFormShelf({
  files,
  getFiles,
  change,
  rules,
  waitingKey,
  errors,
}: {
  files: EditableAttachment[];
  /** The files as they are now, for a change made after an await. */
  getFiles: () => EditableAttachment[];
  change: (files: EditableAttachment[]) => void;
  rules: AttachmentRule[];
  /** What the subtitle says about files not uploaded yet. */
  waitingKey: "waitingCreate" | "waitingSave" | "waitingDocument";
  errors?: Record<string, string>;
}) {
  const t = useTranslations("dummy.orderForm.files");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const requiredMissing = rules.filter(
    (rule) => rule.need === "required" && !files.some((f) => f.kind === rule.kind),
  ).length;
  const waiting = files.filter((file) => file.local).length;

  return useEditableAttachments({
    title: t("title"),
    subtitle: [
      t("count", { count: files.length }),
      requiredMissing > 0 && t("requiredMissing", { count: requiredMissing }),
      waiting > 0 && t(waitingKey, { count: waiting }),
    ]
      .filter(Boolean)
      .join(" · "),
    files,
    rules,
    accept: ACCEPTED_TYPES,
    maxBytes: MAX_FILE_BYTES,
    onAdd: (picked, fileKind) =>
      change([
        ...getFiles(),
        ...picked.map((file) => ({
          id: crypto.randomUUID(),
          kind: fileKind,
          name: file.name,
          size: file.size,
          mime: file.type,
          url: URL.createObjectURL(file),
          by: t("notUploaded"),
          at: TODAY,
          local: true,
        })),
      ]),
    onRemove: (id) => change(getFiles().filter((f) => f.id !== id)),
    onKindChange: (id, next) =>
      change(getFiles().map((f) => (f.id === id ? { ...f, kind: next } : f))),
    onReject: (names) => toast.error(t("rejected", { names: names.join(", ") })),
    errors,
    formatSize: (bytes) =>
      bytes >= 1024 * 1024
        ? format.number(bytes / (1024 * 1024), {
            style: "unit",
            unit: "megabyte",
            maximumFractionDigits: 1,
          })
        : format.number(Math.max(1, Math.round(bytes / 1024)), {
            style: "unit",
            unit: "kilobyte",
          }),
    formatDay,
    labels: {
      need: {
        required: t("need.required"),
        recommended: t("need.recommended"),
        optional: t("need.optional"),
      },
      noKind: t("noKind"),
      kind: t("kind"),
      choose: t("choose"),
      notUploaded: t("notUploaded"),
      dropOrBrowse: t("dropOrBrowse"),
      dropHere: t("dropHere"),
      limits: t("limits"),
      add: t("add"),
      open: (name) => t("open", { name }),
      remove: (name) => t("remove", { name }),
      missing: (label) => t("missing", { kind: label }),
    },
  });
}
