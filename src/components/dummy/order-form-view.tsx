"use client";

// The page both dummy order forms share: header with the party and live figures, lines, notes and
// files, and the order's details in the side panel. Save draft or send it on.

import { CheckIcon } from "@heroicons/react/20/solid";
import { DocAside, DocAsideSection, DocCard, DocumentPage } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { Controller, type UseFormReturn } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useOrderFiles } from "./order-files";
import { CURRENCIES, PAYMENT_TERMS } from "./order-form-data";
import type { OrderKind, OrderValues } from "./order-schema";

const choose = (values: string[]) => values.map((value) => ({ value, label: value }));

export function OrderFormView({
  form,
  orderKind,
  isNew,
  icon,
  kind,
  title,
  pills,
  party,
  flow,
  figures,
  alert,
  lines,
  delivery,
  commercial,
  primaryLabel,
  onPrimary,
  onDraft,
  onCancel,
}: {
  form: UseFormReturn<OrderValues>;
  orderKind: OrderKind;
  isNew: boolean;
  icon: React.ComponentType<{ className?: string }>;
  kind: string;
  title: string;
  pills: React.ReactNode;
  party: React.ReactNode;
  /** The flow bar, on an existing document. */
  flow?: React.ReactNode;
  figures: React.ReactNode;
  /** What stands in the way of sending the order on, above the lines. */
  alert?: React.ReactNode;
  lines: React.ReactNode;
  /** The side panel's delivery fields. */
  delivery: React.ReactNode;
  /** Fields after currency and payment terms. */
  commercial: React.ReactNode;
  primaryLabel: string;
  onPrimary: () => void;
  onDraft: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("dummy.orderForm");
  const tf = useTranslations("dummy.poForm");
  const tp = useTranslations("dummy.po");
  const tc = useTranslations("common");
  const shelf = useOrderFiles(form, orderKind, isNew);
  const {
    control,
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <>
      {/* Both buttons say what they do, so Enter in a field does nothing. */}
      <form noValidate onSubmit={(event) => event.preventDefault()}>
        <DocumentPage
          icon={icon}
          kind={kind}
          title={title}
          pills={pills}
          tag={<Badge>{tp("sampleData")}</Badge>}
          action={
            <Button onClick={onPrimary} disabled={isSubmitting}>
              <CheckIcon aria-hidden="true" className="size-4" />
              {primaryLabel}
            </Button>
          }
          tools={
            <>
              <Button variant="secondary" onClick={onDraft} disabled={isSubmitting}>
                {t("saveDraft")}
              </Button>
              <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
                {tc("cancel")}
              </Button>
            </>
          }
          party={party}
          flow={flow}
          figures={figures}
          main={
            <>
              {alert}
              {lines}
              <DocCard title={tp("notes")} subtitle={tf("notesHint")}>
                <TextAreaField label={tp("notes")} rows={3} {...register("notes")} />
              </DocCard>
              {shelf.card}
            </>
          }
          aside={
            <DocAside title={tf("details")}>
              <DocAsideSection title={tp("groups.dates")}>
                <div className="flex flex-col gap-3">
                  <TextField
                    label={tf("orderDate")}
                    type="date"
                    error={errors.date?.message}
                    {...register("date")}
                  />
                  <TextField
                    label={tp("expectedDelivery")}
                    type="date"
                    error={errors.due?.message}
                    {...register("due")}
                  />
                </div>
              </DocAsideSection>
              <DocAsideSection title={tp("groups.delivery")}>
                <div className="flex flex-col gap-3">{delivery}</div>
              </DocAsideSection>
              <DocAsideSection title={tp("groups.commercial")}>
                <div className="flex flex-col gap-3">
                  <Controller
                    name="currency"
                    control={control}
                    render={({ field, fieldState }) => (
                      <SelectField
                        label={tp("currency")}
                        value={field.value}
                        onChange={field.onChange}
                        options={choose(CURRENCIES)}
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                  <Controller
                    name="paymentTerms"
                    control={control}
                    render={({ field }) => (
                      <SelectField
                        label={tp("paymentTerms")}
                        value={field.value || undefined}
                        placeholder={tf("choose")}
                        onChange={field.onChange}
                        options={choose(PAYMENT_TERMS)}
                      />
                    )}
                  />
                  {commercial}
                </div>
              </DocAsideSection>
            </DocAside>
          }
        />
      </form>
      {shelf.preview}
    </>
  );
}
