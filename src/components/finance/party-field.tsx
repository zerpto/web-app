"use client";

import { useMemo, useState } from "react";
import { ComboboxField } from "@/components/ui/combobox-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { DOCS, type DocKind } from "@/lib/finance";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useTranslations } from "next-intl";
import { useParty } from "./lookups";

/** Customer or vendor picker with server-side search. `value` "" means none / any. */
export function PartyField({
  kind,
  value,
  onChange,
  label,
  error,
  disabled,
  anyLabel,
  compact,
}: {
  kind: DocKind;
  value: string;
  onChange: (id: string) => void;
  label: string;
  error?: string;
  disabled?: boolean;
  /** Adds a leading "all" option that selects "". */
  anyLabel?: string;
  compact?: boolean;
}) {
  const t = useTranslations("documents");
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 250);
  const list = useCursorList(DOCS[kind].partyPath, {
    limit: 20,
    filters: { status: "active", ...(q && { q }) },
  });
  const selected = useParty(kind, value || undefined);

  const options = useMemo(
    () => [
      ...(anyLabel ? [{ value: "", label: anyLabel }] : []),
      ...list.rows.map((party) => ({
        value: party.id,
        label: party.name,
        description: party.code,
      })),
    ],
    [list.rows, anyLabel],
  );
  const selectedOption = value
    ? selected.data
      ? { value, label: selected.data.name, description: selected.data.code }
      : { value, label: "…" }
    : anyLabel
      ? { value: "", label: anyLabel }
      : null;

  return (
    <ComboboxField
      label={label}
      value={value}
      onChange={onChange}
      options={options}
      selected={selectedOption}
      onSearch={setQuery}
      loading={list.isFetching}
      placeholder={t(`searchParty.${kind}`)}
      emptyText={t(`noParty.${kind}`)}
      error={error}
      disabled={disabled}
      compact={compact}
    />
  );
}
