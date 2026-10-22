"use client";

import { DocumentPlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { InvoiceFileField } from "@/components/finance/invoice-file";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateOperations } from "@/lib/api/invalidate";
import { createBillFromReceipts } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { DOCS } from "@/lib/finance";
import { optDate, today, toDate } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";

/**
 * One draft bill for confirmed receipts of one vendor (POST /v1/purchasing/bills). They may belong
 * to different purchase orders. Mount only while open.
 */
export function BillFromReceiptsDialog({
  receiptIds,
  onClose,
  onCreated,
}: {
  receiptIds: string[];
  onClose: () => void;
  onCreated?: () => void;
}) {
  const t = useTranslations("fulfilment.billFromReceipts");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const tf = useTranslations("orders.createFrom");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [dueDate, setDueDate] = useState("");
  const [vendorNumber, setVendorNumber] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [downPayments, setDownPayments] = useState(false);
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!invoiceDate) return;
    setPending(true);
    setError(null);
    const result = await createBillFromReceipts(
      {
        receiptIds,
        invoiceDate: toDate(invoiceDate),
        dueDate: optDate(dueDate),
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
    toast.success(tf("created", { number: result.data.number }));
    onCreated?.();
    router.push(`${DOCS.ap.invoicesHref}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={DocumentPlusIcon}
      title={t("title")}
      description={t("body", { count: receiptIds.length })}
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={tf("invoiceDate")}
            type="date"
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
          />
          <TextField
            label={tf("dueDate")}
            type="date"
            hint={tf("dueDateHint")}
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        <TextField
          label={tf("vendorInvoiceNumber")}
          hint={tf("vendorInvoiceNumberHint")}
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
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending} disabled={!invoiceDate}>
            {t("submit")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
