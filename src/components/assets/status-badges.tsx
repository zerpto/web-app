"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { AssetStatus } from "@/lib/assets";

const tones = { active: "success", fully_depreciated: "brand", disposed: "neutral" } as const;

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  const t = useTranslations("assets.status");
  return (
    <Badge dot tone={tones[status]}>
      {t(status)}
    </Badge>
  );
}

/** Thin bar: how much of the depreciable amount is written off. */
export function DepreciationBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10"
    >
      <div
        className="bg-brand-600 h-full rounded-full transition-[width]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
