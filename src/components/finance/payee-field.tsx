"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ComboboxField } from "@/components/ui/combobox-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useParty } from "./lookups";

/**
 * One field for who an expense was paid to: search vendors as you type, pick one to set
 * `vendorId`, or keep typing and the text itself becomes `payeeName` (no vendor).
 */
export function PayeeField({
  vendorId,
  payeeName,
  onChange,
  label,
  error,
  disabled,
  autoFocus,
}: {
  vendorId: string;
  payeeName: string;
  onChange: (next: { vendorId: string; payeeName: string }) => void;
  label: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const t = useTranslations("documents");
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 250);
  const list = useCursorList("/v1/vendors", {
    limit: 20,
    filters: { status: "active", ...(q && { q }) },
  });
  const selectedVendor = useParty("ap", vendorId || undefined);

  const options = useMemo(
    () =>
      list.rows.map((vendor) => ({
        value: vendor.id,
        label: vendor.name,
        description: vendor.code,
      })),
    [list.rows],
  );

  const selected = vendorId
    ? selectedVendor.data
      ? { value: vendorId, label: selectedVendor.data.name, description: selectedVendor.data.code }
      : { value: vendorId, label: "…" }
    : { value: "", label: payeeName };

  return (
    <ComboboxField
      label={label}
      value={vendorId}
      onChange={(value) => onChange({ vendorId: value, payeeName: value ? "" : payeeName })}
      onTextChange={(text) => onChange({ vendorId: "", payeeName: text })}
      options={options}
      selected={selected}
      onSearch={setQuery}
      loading={list.isFetching}
      placeholder={t("searchParty.ap")}
      emptyText={t("noParty.ap")}
      error={error}
      disabled={disabled}
      autoFocus={autoFocus}
    />
  );
}
