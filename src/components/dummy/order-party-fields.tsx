"use client";

// In an order form's header: who the order is with, the quotation it starts from, and the party's
// line. Picking a quotation over lines already typed asks first.

import { useState } from "react";
import { Controller, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { OrderValues } from "./order-schema";
import { RichPicker, type RichOption } from "@zerpto/ui";

export function OrderPartyFields({
  form,
  label,
  placeholder,
  emptyText,
  parties,
  quotations,
  onParty,
  onQuotation,
  locked = false,
  lockedSources,
  children,
}: {
  form: UseFormReturn<OrderValues>;
  label: string;
  placeholder: string;
  emptyText: string;
  parties: RichOption[];
  quotations: RichOption[];
  /** Fill what follows from the party: currency, terms and the like. */
  onParty: (party: string) => void;
  /** Fill the party and the lines from the quotation. */
  onQuotation: (id: string) => void;
  /**
   * An existing document: the party and the quotation cannot be changed. Only the party's line
   * shows, then `lockedSources`.
   */
  locked?: boolean;
  lockedSources?: React.ReactNode;
  /** The chosen party's line. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("dummy.orderForm");
  const tp = useTranslations("dummy.po");
  const tf = useTranslations("dummy.poForm");
  const { control, getValues, setValue } = form;
  const quotation = useWatch({ control, name: "quotation" });
  const [asking, setAsking] = useState<string | null>(null);

  function use(id: string) {
    setValue("quotation", id, { shouldDirty: true });
    if (id) onQuotation(id);
  }

  if (locked) {
    return (
      <div className="flex flex-col gap-3">
        {children}
        {lockedSources}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Controller
        name="party"
        control={control}
        render={({ field, fieldState }) => (
          <RichPicker
            label={label}
            value={field.value}
            autoFocus
            onChange={(party) => {
              field.onChange(party);
              onParty(party);
            }}
            options={parties}
            placeholder={placeholder}
            emptyText={emptyText}
            error={fieldState.error?.message}
          />
        )}
      />
      <RichPicker
        size="md"
        label={tp("quotation")}
        value={quotation}
        onChange={(id) => {
          if (id && getValues("lines").some((line) => line.item)) setAsking(id);
          else use(id);
        }}
        options={[{ value: "", title: tf("quotationNone") }, ...quotations]}
        placeholder={tf("quotationNone")}
        emptyText={tf("quotationNone")}
        hint={t("quotationHint")}
      />
      {children}
      <ConfirmDialog
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={t("replaceTitle")}
        description={t("replaceBody", { number: asking ?? "" })}
        confirmLabel={t("replaceConfirm")}
        onConfirm={async () => {
          if (asking) use(asking);
          return true;
        }}
      />
    </div>
  );
}
