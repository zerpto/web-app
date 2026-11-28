"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import { getPasswordScore } from "@/lib/password-strength";

const labels = ["", "weak", "fair", "good", "strong"] as const;
// Amber (danger) for weak, green (accent) for strong. Red stays reserved for the brand.
const barColors = ["", "bg-danger-600", "bg-danger-400", "bg-accent-400", "bg-accent-600"];
const textColors = [
  "",
  "text-danger-700 dark:text-danger-400",
  "text-danger-700 dark:text-danger-300",
  "text-accent-700 dark:text-accent-400",
  "text-accent-700 dark:text-accent-400",
];

export function PasswordStrengthMeter({ password }: { password: string }) {
  const t = useTranslations("passwordStrength");
  const score = getPasswordScore(password);
  const label = labels[score];

  return (
    <div className="flex items-center gap-3 pt-1" aria-live="polite">
      <div className="grid flex-1 grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={clsx(
              "h-1 rounded-full transition-colors duration-300",
              score >= step ? barColors[score] : "bg-zinc-200 dark:bg-white/10",
            )}
          />
        ))}
      </div>
      <span className={clsx("w-12 text-right text-xs font-medium", textColors[score])}>
        {label && t(label)}
      </span>
    </div>
  );
}
