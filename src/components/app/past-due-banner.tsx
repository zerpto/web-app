"use client";

import {
  ExclamationTriangleIcon,
  InformationCircleIcon,
  LockClosedIcon,
} from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { BILLING_PATH, useMe, useSubscription } from "@/components/billing/shared";
import { TextLink } from "@/components/ui/text-link";
import { renewalDueAt, TRIAL_REMINDER_DAYS } from "@/lib/billing";
import { useAccess } from "@/lib/permissions";

type Banner = {
  tone: "danger" | "info";
  icon: typeof LockClosedIcon;
  body: string;
  cta?: string;
};

/**
 * App-wide billing notice, the most pressing one only: read-only access (free plan or overdue,
 * for everyone but the owner), an overdue tenant, a renewal past its due date, or a trial about
 * to end. Billing pages show their own state, so it stays off them.
 */
export function PastDueBanner() {
  const t = useTranslations("billing.banner");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const pathname = usePathname();
  const access = useAccess();
  const me = useMe();
  // Only people who can see billing load it (the others would get a 403).
  const canViewBilling = access.ready && access.can("read", BILLING_PATH);
  const { subscription } = useSubscription({ enabled: canViewBilling });
  if (pathname.startsWith(BILLING_PATH)) return null;

  const banner = pick();
  if (!banner) return null;

  function pick(): Banner | null {
    if (me.data?.access === "read_only") {
      return {
        tone: "info",
        icon: LockClosedIcon,
        body: subscription?.status === "overdue" ? t("readOnlyOverdue") : t("readOnlyFree"),
      };
    }
    if (!subscription) return null;
    if (subscription.status === "overdue") {
      return { tone: "danger", icon: ExclamationTriangleIcon, body: t("overdue"), cta: t("pay") };
    }
    if (
      subscription.status === "paid" &&
      subscription.locksAt &&
      now >= renewalDueAt(subscription.locksAt)
    ) {
      return {
        tone: "danger",
        icon: ExclamationTriangleIcon,
        body: t("paymentDue", {
          date: format.dateTime(subscription.locksAt, { dateStyle: "medium", timeStyle: "short" }),
        }),
        cta: t("pay"),
      };
    }
    const trialEnd = subscription.trialEndsAt;
    if (
      subscription.status === "trial" &&
      trialEnd &&
      trialEnd.getTime() - now.getTime() <= TRIAL_REMINDER_DAYS * 86_400_000
    ) {
      return {
        tone: "info",
        icon: InformationCircleIcon,
        body: t("trialEnding", { relative: format.relativeTime(trialEnd, now) }),
        cta: t("subscribe"),
      };
    }
    return null;
  }

  const Icon = banner.icon;
  return (
    <div
      role="status"
      className={clsx(
        "border-b",
        banner.tone === "danger"
          ? "border-danger-200 bg-danger-50 dark:border-danger-500/20 dark:bg-danger-500/10"
          : "border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5",
      )}
    >
      <div className="flex items-center gap-3 px-(--gutter) py-2.5 text-sm">
        <Icon
          aria-hidden="true"
          className={clsx(
            "size-4 shrink-0",
            banner.tone === "danger"
              ? "text-danger-600 dark:text-danger-400"
              : "text-accent-600 dark:text-accent-400",
          )}
        />
        <p
          className={clsx(
            "flex-1",
            banner.tone === "danger"
              ? "text-danger-900 dark:text-danger-200"
              : "text-zinc-700 dark:text-zinc-300",
          )}
        >
          {banner.body}
        </p>
        {banner.cta && canViewBilling && (
          <TextLink href={BILLING_PATH} className="shrink-0 font-semibold">
            {banner.cta}
          </TextLink>
        )}
      </div>
    </div>
  );
}
