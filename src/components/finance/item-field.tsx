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
}: {
  value: string;
  onChange: (id: string) => void;
  onSelect?: (item: Item | null) => void;
  label: string;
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
      ...list.rows.map((item) => ({ value: item.id, label: item.name, description: item.sku })),
    ],
    [list.rows, t],
  );
  const selectedOption = value
    ? { value, label: selected.data?.name ?? "…", description: selected.data?.sku }
    : { value: "", label: "" };

  return (
    <ComboboxField
      compact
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
