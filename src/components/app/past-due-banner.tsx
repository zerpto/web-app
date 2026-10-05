"use client";

import { ExclamationTriangleIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BILLING_PATH, useSubscription } from "@/components/billing/shared";

/** App-wide nudge while the subscription is `past_due`. Billing pages show their own banner. */
export function PastDueBanner() {
  const t = useTranslations("billing.pastDueBanner");
  const pathname = usePathname();
  const { subscription } = useSubscription();
  if (subscription?.status !== "past_due" || pathname.startsWith(BILLING_PATH)) return null;

  return (
    <div className="border-b border-danger-200 bg-danger-50 dark:border-danger-500/20 dark:bg-danger-500/10">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5 text-sm sm:px-6 lg:px-10">
        <ExclamationTriangleIcon aria-hidden="true" className="size-4 shrink-0 text-danger-600 dark:text-danger-400" />
        <p className="flex-1 text-danger-900 dark:text-danger-200">{t("body")}</p>
        <Link
          href={BILLING_PATH}
          className="shrink-0 font-semibold text-danger-900 underline underline-offset-2 hover:no-underline dark:text-danger-200"
        >
          {t("cta")}
        </Link>
      </div>
    </div>
  );
}
