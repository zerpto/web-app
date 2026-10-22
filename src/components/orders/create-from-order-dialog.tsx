"use client";

import { DocumentPlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { SwitchField } from "@/components/ui/switch-field";
import { InvoiceFileField } from "@/components/finance/invoice-file";
import { TextField } from "@/components/ui/text-field";
import { invalidateOperations } from "@/lib/api/invalidate";
import { createBillFromPurchaseOrder, createInvoiceFromSalesOrder } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { DOCS } from "@/lib/finance";
import { today, optDate, toDate } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";

/**
 * Turns delivered / received quantities into a draft invoice or bill. The API picks every posted,
 * not-yet-invoiced delivery or receipt. Mount only while open.
 */
export function CreateFromOrderDialog({
  kind,
  orderId,
  onClose,
}: {
  kind: "sales_order" | "purchase_order";
  orderId: string;
  onClose: () => void;
}) {
  const t = useTranslations("orders.createFrom");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const doc = DOCS[kind === "sales_order" ? "ar" : "ap"];
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [dueDate, setDueDate] = useState("");
  const [vendorNumber, setVendorNumber] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [downPayments, setDownPayments] = useState(false);
  const td = useTranslations("documents");
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!invoiceDate) return;
    setPending(true);
    setError(null);
    const common = { invoiceDate: toDate(invoiceDate), dueDate: optDate(dueDate) };
    const result =
      kind === "sales_order"
        ? await createInvoiceFromSalesOrder(orderId, common, key)
        : await createBillFromPurchaseOrder(
            orderId,
            {
              ...common,
              vendorInvoiceNumber: vendorNumber.trim() || null,
              documentId: documentId || null,
              applyDownPayments: downPayments,
            },
            key,
          );
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateOperations(queryClient);
    toast.success(t("created", { number: result.data.number }));
    router.push(`${doc.invoicesHref}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={DocumentPlusIcon}
      title={t(`title.${kind}`)}
      description={t(`body.${kind}`)}
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("invoiceDate")}
            type="date"
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
          />
          <TextField
            label={t("dueDate")}
            type="date"
            hint={t("dueDateHint")}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        {kind === "purchase_order" && (
          <>
            <TextField
              label={t("vendorInvoiceNumber")}
              hint={t("vendorInvoiceNumberHint")}
              value={vendorNumber}
              onChange={(e) => setVendorNumber(e.target.value)}
            />
            <InvoiceFileField value={documentId} onChange={setDocumentId} disabled={pending} />
            <SwitchField
              label={td("applyDownPayments")}
              description={td("applyDownPaymentsHint")}
              checked={downPayments}
              onChange={setDownPayments}
            />
          </>
        )}
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending} disabled={!invoiceDate}>
            {t(`submit.${kind}`)}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
