"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ComboboxField } from "@/components/ui/combobox-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useParty } from "./lookups";

/**
 * One field for who paid an income entry: search customers as you type, pick one to set
 * `customerId`, or keep typing and the text itself becomes `payerName` (no customer).
 */
export function PayerField({
  customerId,
  payerName,
  onChange,
  label,
  error,
  disabled,
  autoFocus,
}: {
  customerId: string;
  payerName: string;
  onChange: (next: { customerId: string; payerName: string }) => void;
  label: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const t = useTranslations("documents");
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 250);
  const list = useCursorList("/v1/customers", {
    limit: 20,
    filters: { status: "active", ...(q && { q }) },
  });
  const selectedCustomer = useParty("ar", customerId || undefined);

  const options = useMemo(
    () =>
      list.rows.map((customer) => ({
        value: customer.id,
        label: customer.name,
        description: customer.code,
      })),
    [list.rows],
  );

  const selected = customerId
    ? selectedCustomer.data
      ? {
          value: customerId,
          label: selectedCustomer.data.name,
          description: selectedCustomer.data.code,
        }
      : { value: customerId, label: "…" }
    : { value: "", label: payerName };

  return (
    <ComboboxField
      label={label}
      value={customerId}
      onChange={(value) => onChange({ customerId: value, payerName: value ? "" : payerName })}
      onTextChange={(text) => onChange({ customerId: "", payerName: text })}
      options={options}
      selected={selected}
      onSearch={setQuery}
      loading={list.isFetching}
      placeholder={t("searchParty.ar")}
      emptyText={t("noParty.ar")}
      error={error}
      disabled={disabled}
      autoFocus={autoFocus}
    />
  );
}
