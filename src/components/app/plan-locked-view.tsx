"use client";

import { ArrowLeftIcon, LockClosedIcon, SparklesIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useMemo } from "react";
import { PRICING_PATH } from "@/components/billing/shared";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { TextLink } from "@/components/ui/text-link";
import { TRIAL_DAYS } from "@/lib/billing";
import { useAccess } from "@/lib/permissions";
import { useServerMenu } from "./menu-context";
import { groups, type Icon, reportsNav, topNav } from "./nav-config";

const entries = [...topNav, ...groups.flatMap((group) => group.items), ...reportsNav];

/**
 * A paid feature the tenant's plan doesn't include (free plan or overdue), reached from its locked
 * menu entry or a typed URL. Instead of a 403 it says what unlocks the page: people who manage
 * billing go to the pricing page (trial and subscription), everyone else is told to ask the owner.
 */
export function PlanLockedView({
  page,
}: {
  /** The page's name and icon, when its menu entry isn't one of the app's own (extensions). */
  page?: { name: string; icon: Icon };
} = {}) {
  const t = useTranslations("planLocked");
  const ts = useTranslations("shell");
  const router = useRouter();
  const path = usePathname();
  const { can } = useAccess();
  const mayUpgrade = can("manage", PRICING_PATH);

  // The page's menu entry (longest matching link), for its name and icon.
  const entry = useMemo(() => {
    let best: (typeof entries)[number] | undefined;
    for (const item of entries) {
      const matches = path === item.href || path.startsWith(`${item.href}/`);
      if (matches && (!best || item.href.length > best.href.length)) best = item;
    }
    return best;
  }, [path]);
  const { overrides } = useServerMenu();
  const override = entry && overrides.get(entry.href);
  const entryName = entry ? (override?.title ?? ts(entry.label as Parameters<typeof ts>[0])) : null;
  const name = page?.name ?? entryName;
  const Icon = page?.icon ?? override?.icon ?? entry?.icon;

  return (
    <div className="py-6">
      <Section>
        <Section.Content className="py-16 sm:py-20">
          <div className="mx-auto flex max-w-md flex-col items-center text-center">
            <div className="relative">
              <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-14 place-items-center rounded-2xl ring-1">
                {Icon ? (
                  <Icon aria-hidden="true" className="size-7" />
                ) : (
                  <LockClosedIcon aria-hidden="true" className="size-7" />
                )}
              </span>
              {Icon && (
                <span className="absolute -right-1.5 -bottom-1.5 grid size-6 place-items-center rounded-full bg-zinc-900 text-white ring-2 ring-white dark:bg-white dark:text-zinc-900 dark:ring-zinc-900">
                  <LockClosedIcon aria-hidden="true" className="size-3.5" />
                </span>
              )}
            </div>
            <p className="text-brand-600 dark:text-brand-400 mt-6 text-xs font-semibold tracking-wide uppercase">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {name ? t("title", { name }) : t("titleGeneric")}
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {mayUpgrade ? t("body", { days: TRIAL_DAYS }) : t("bodyAskOwner")}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button variant="secondary" onClick={() => router.back()}>
                <ArrowLeftIcon aria-hidden="true" className="size-4" />
                {t("back")}
              </Button>
              {mayUpgrade && (
                <TextLink href={PRICING_PATH} variant="primary">
                  <SparklesIcon aria-hidden="true" className="size-4" />
                  {t("unlock")}
                </TextLink>
              )}
            </div>
          </div>
        </Section.Content>
      </Section>
    </div>
  );
}
