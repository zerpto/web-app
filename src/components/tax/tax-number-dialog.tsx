"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { HashtagIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { updateTaxInvoice } from "@/lib/api/tax-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { today, optDate } from "@/lib/format";
import { applyActionError } from "@/lib/forms";
import type { TaxInvoice } from "@/lib/tax";
import { createTaxNumberSchema, type TaxNumberValues } from "@/lib/validations/tax-assets";

/** Records the faktur pajak number the tax portal returned for an exported invoice. */
export function TaxNumberDialog({
  invoice,
  onClose,
}: {
  invoice: TaxInvoice | null;
  onClose: () => void;
}) {
  return invoice ? <Body invoice={invoice} onClose={onClose} /> : null;
}

function Body({ invoice, onClose }: { invoice: TaxInvoice; onClose: () => void }) {
  const t = useTranslations("taxInvoices");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createTaxNumberSchema(tv), [tv]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaxNumberValues>({
    resolver: zodResolver(schema),
    defaultValues: { number: invoice.taxInvoiceNumber ?? "", issuedDate: today() },
  });

  async function onSubmit(values: TaxNumberValues) {
    setFormError(null);
    const result = await updateTaxInvoice(invoice.id, {
      taxInvoiceNumber: values.number,
      issuedDate: optDate(values.issuedDate),
    });
    if (!result.ok) {
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          tax_invoice_number: "number",
          issued_date: "issuedDate",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/tax");
    toast.success(t("numberSaved", { name: invoice.customerName }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={HashtagIcon}
      title={t("numberTitle")}
      description={t("numberBody", { name: invoice.customerName })}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("taxNumber")}
          hint={t("taxNumberHint")}
          autoFocus
          autoComplete="off"
          error={errors.number?.message}
          {...register("number")}
        />
        <TextField
          label={t("issuedDate")}
          type="date"
          error={errors.issuedDate?.message}
          {...register("issuedDate")}
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : t("numberSubmit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
