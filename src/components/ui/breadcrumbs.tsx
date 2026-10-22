"use client";

import { ChevronRightIcon } from "@heroicons/react/16/solid";
import { HomeIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useBreadcrumbs } from "@/components/app/use-breadcrumbs";
import { Section } from "./detail";

/**
 * The trail to the page being shown, as a slim full-bleed band above the page header. Rendered by
 * the app shell, so every page has one; nothing on the home page, where the trail is just itself.
 * The bottom margin matches `Section.Wrapper`'s gap, so the band keeps the page's section rhythm.
 */
export function Breadcrumbs() {
  const t = useTranslations("common");
  const crumbs = useBreadcrumbs();

  if (crumbs.length < 2) return null;

  return (
    // <Section className="mb-3">
    // <Section.Content className="py-1.5">
    <nav aria-label={t("breadcrumb")} className="lg:pb-3">
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${index}`} className="flex items-center gap-x-1">
              {index > 0 && (
                <ChevronRightIcon
                  aria-hidden="true"
                  className="size-3 shrink-0 text-zinc-300 dark:text-zinc-600"
                />
              )}
              {crumb.href ? (
                <Link
                  href={crumb.href}
                  className="focus-visible:outline-brand-600 inline-flex items-center gap-1 rounded-sm px-0.5 py-px text-zinc-500 transition-colors hover:text-zinc-900 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 dark:text-zinc-400 dark:hover:text-white"
                >
                  {index === 0 && <HomeIcon aria-hidden="true" className="size-3.5 shrink-0" />}
                  {crumb.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? "page" : undefined}
                  className={
                    last
                      ? "px-0.5 font-medium text-zinc-900 dark:text-white"
                      : "px-0.5 text-zinc-400 dark:text-zinc-500"
                  }
                >
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
    // </Section.Content>
    // </Section>
  );
}
