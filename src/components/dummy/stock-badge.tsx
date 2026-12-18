"use client";

// How an item's stock stands: enough, below its reorder point, or promised beyond what is held.

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { StockState } from "./item-stock";

const TONE = { ok: "success", low: "brand", short: "warning" } as const;

export function StockBadge({ state }: { state: StockState }) {
  const t = useTranslations("dummy.stockState");
  return (
    <Badge tone={TONE[state]} dot>
      {t(state)}
    </Badge>
  );
}
