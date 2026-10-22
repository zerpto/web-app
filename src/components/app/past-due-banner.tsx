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
    <div className="border-danger-200 bg-danger-50 dark:border-danger-500/20 dark:bg-danger-500/10 border-b">
      <div className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-6 lg:px-10">
        <ExclamationTriangleIcon
          aria-hidden="true"
          className="text-danger-600 dark:text-danger-400 size-4 shrink-0"
        />
        <p className="text-danger-900 dark:text-danger-200 flex-1">{t("body")}</p>
        <Link
          href={BILLING_PATH}
          className="text-danger-900 dark:text-danger-200 shrink-0 font-semibold underline underline-offset-2 hover:no-underline"
        >
          {t("cta")}
        </Link>
      </div>
    </div>
  );
}
