"use client";

import { useTranslations } from "next-intl";

/** How far a promised date is from the requested one: late in red, early or on time in grey. */
export function DaysLate({ days }: { days: number | null }) {
  const t = useTranslations("rfq");
  if (days == null) return null;
  if (days > 0) {
    return (
      <span className="text-danger-700 dark:text-danger-400 text-xs">{t("late", { days })}</span>
    );
  }
  return (
    <span className="text-xs text-zinc-500 dark:text-zinc-400">
      {days === 0 ? t("onTime") : t("early", { days: Math.abs(days) })}
    </span>
  );
}
