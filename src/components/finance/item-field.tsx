"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ComboboxField } from "@/components/ui/combobox-field";
import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useDebouncedValue } from "@/lib/use-debounced-value";

type Item = components["schemas"]["Item"];

/** Item picker with server-side search. `onSelect` receives the full record to prefill a line. */
export function ItemField({
  value,
  onChange,
  onSelect,
  label,
  stockedOnly = false,
  compact = true,
  error,
}: {
  value: string;
  onChange: (id: string) => void;
  onSelect?: (item: Item | null) => void;
  label: string;
  /** Only items that track stock (for receipts, adjustments and transfers). */
  stockedOnly?: boolean;
  /** Dense variant for table rows (default); pass false in filters and forms. */
  compact?: boolean;
  error?: string;
}) {
  const t = useTranslations("documents");
  const [query, setQuery] = useState("");
  const q = useDebouncedValue(query.trim(), 250);
  const list = useCursorList("/v1/items", { limit: 20, filters: { status: "active", ...(q && { q }) } });
  const selected = $api.useQuery(
    "get",
    "/v1/items/{id}",
    { params: { path: { id: value } } },
    { enabled: Boolean(value), staleTime: 5 * 60_000 },
  );

  const options = useMemo(
    () => [
      { value: "", label: t("itemPlaceholder") },
      ...list.rows
        .filter((item) => !stockedOnly || item.is_stocked)
        .map((item) => ({ value: item.id, label: item.name, description: item.sku })),
    ],
    [list.rows, stockedOnly, t],
  );
  const selectedOption = value
    ? { value, label: selected.data?.name ?? "…", description: selected.data?.sku }
    : { value: "", label: "" };

  return (
    <ComboboxField
      compact={compact}
      error={error}
      label={label}
      value={value}
      onChange={(id) => {
        onChange(id);
        onSelect?.(list.rows.find((item) => item.id === id) ?? null);
      }}
      options={options}
      selected={selectedOption}
      onSearch={setQuery}
      loading={list.isFetching}
      placeholder={t("itemPlaceholder")}
      emptyText={t("noItem")}
    />
  );
}
