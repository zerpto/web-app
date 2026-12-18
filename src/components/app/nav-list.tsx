"use client";

import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { ChevronDownIcon, LockClosedIcon } from "@heroicons/react/16/solid";
import { PlusIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bone } from "@/components/ui/skeletons";
import { useMyPendingApprovals } from "@/lib/approvals";
import { useAccess } from "@/lib/permissions";
import { RailTooltipItem } from "./rail-tooltip";
import type { NavItem } from "./nav-config";
import type { MenuSection } from "./server-menu";

/** The blocks of a sidebar menu (the app's and the settings'), in order. */
export function MenuSections({
  sections,
  onNavigate,
  collapsed = false,
}: {
  sections: MenuSection[];
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  return sections.map((section) =>
    section.type === "group" ? (
      <NavSection
        key={section.key}
        title={section.title}
        items={section.items}
        onNavigate={onNavigate}
        collapsed={collapsed}
      />
    ) : (
      <NavList
        key={section.key}
        items={section.items}
        onNavigate={onNavigate}
        collapsed={collapsed}
      />
    ),
  );
}

/** In place of a menu while it loads. */
export function MenuSkeleton({ collapsed = false }: { collapsed?: boolean }) {
  const t = useTranslations("shell");

  return (
    <div role="status" aria-busy="true" className="animate-pulse space-y-3 px-3 py-1">
      <span className="sr-only">{t("menuLoading")}</span>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-2.5">
          <Bone className="size-4 shrink-0" />
          {!collapsed && <Bone className={clsx("h-3", i % 2 ? "w-24" : "w-32")} />}
        </div>
      ))}
    </div>
  );
}

/**
 * Collapsible group; open by default. In the icon rail the groups are flat, split by a thin rule
 * in the heading's place, at the heading's height, so the icons stay where they were.
 */
function NavSection({
  title,
  items,
  onNavigate,
  collapsed = false,
}: {
  title: string;
  items: NavItem[];
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const t = useTranslations("shell");

  if (collapsed) {
    return (
      <div>
        <div aria-hidden="true" className="flex h-9 items-end px-3 pb-2.5">
          <span className="h-px w-full bg-zinc-200 dark:bg-white/10" />
        </div>
        <NavList items={items} onNavigate={onNavigate} collapsed />
      </div>
    );
  }

  return (
    <Disclosure as="div" defaultOpen>
      <DisclosureButton
        aria-label={t("toggleGroup", { name: title })}
        className="group focus-visible:outline-brand-600 flex h-9 w-full items-end justify-between rounded-md px-3 pb-1 text-[11px] font-semibold tracking-wide text-zinc-600 uppercase hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        {title}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 transition-transform group-data-open:rotate-180"
        />
      </DisclosureButton>
      <DisclosurePanel>
        <NavList items={items} onNavigate={onNavigate} />
      </DisclosurePanel>
    </Disclosure>
  );
}

export function NavList({
  items,
  onNavigate,
  collapsed = false,
}: {
  items: NavItem[];
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const { locked, can, permissionLocked, readOnly } = useAccess();

  return (
    <ul className="space-y-px">
      {items.map(({ href, label, title, icon: Icon, badge, creatable, extension }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const text = title ?? t(label as Parameters<typeof t>[0]);
        // A paid feature the plan doesn't include: still listed, with a lock; its page offers the trial.
        // An extension's entry is judged by its permission; the app's own by its path.
        const isLocked = extension
          ? Boolean(extension.permission && permissionLocked(extension.permission))
          : locked(href);
        const createHref = extension?.createHref ?? `${href}/new`;
        // An extension's create route is checked too: `can` refuses a read-only user everywhere,
        // and applies the path's rule where `lib/permissions` has one.
        const mayCreate = extension ? !readOnly && can("manage", createHref) : can("manage", href);
        const showCreate = creatable && !collapsed && !isLocked && mayCreate;
        return (
          // Collapsed: icon only, so the name shows in a tooltip.
          <RailTooltipItem
            key={href}
            label={collapsed ? (isLocked ? t("paidFeature", { name: text }) : text) : null}
            className="group/item relative"
          >
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={clsx(
                // Same padding and icon size whether collapsed or not, so the icon never moves:
                // in the rail the link is just its icon's width (12px + 16px + 12px).
                "group focus-visible:outline-brand-600 relative flex items-center gap-2.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2",
                active
                  ? "bg-brand-50 text-brand-800 ring-brand-100 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/25 ring-1"
                  : "text-zinc-700 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white",
              )}
            >
              <Icon
                aria-hidden="true"
                className={clsx(
                  "size-4 shrink-0",
                  active
                    ? "text-brand-600 dark:text-brand-400"
                    : "text-zinc-500 group-hover:text-zinc-700 dark:text-zinc-400 dark:group-hover:text-zinc-300",
                )}
              />
              <span className={collapsed ? "sr-only" : "flex-1"}>{text}</span>
              {isLocked && (
                <>
                  <span className="sr-only">{t("paidFeatureLabel")}</span>
                  <LockClosedIcon
                    aria-hidden="true"
                    className={clsx(
                      "shrink-0 text-zinc-400 dark:text-zinc-500",
                      collapsed
                        ? "absolute top-1 right-1.5 size-3 rounded-full bg-zinc-100 p-px dark:bg-zinc-900"
                        : "size-3.5",
                    )}
                  />
                </>
              )}
              {badge === "approvals" && <ApprovalsBadge compact={collapsed} />}
            </Link>
            {showCreate && (
              <Link
                href={createHref}
                onClick={onNavigate}
                aria-label={t("createNew", { name: text })}
                title={t("createNew", { name: text })}
                className="focus-visible:outline-brand-600 absolute inset-y-0 right-1 my-auto hidden size-6 items-center justify-center rounded text-zinc-400 group-focus-within/item:flex group-hover/item:flex hover:bg-zinc-200 hover:text-zinc-900 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <PlusIcon aria-hidden="true" className="size-4" />
              </Link>
            )}
          </RailTooltipItem>
        );
      })}
    </ul>
  );
}

/** How many approval requests wait for the signed-in user (hidden at zero). `compact` is a dot on the icon. */
function ApprovalsBadge({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("shell");
  const { count, more } = useMyPendingApprovals();
  if (count === 0) return null;
  return (
    <span
      aria-label={t("pendingApprovals", { count })}
      className={
        compact
          ? "bg-brand-600 absolute top-1 right-2 size-2 rounded-full"
          : "bg-brand-600 grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums"
      }
    >
      {compact ? null : more ? `${count}+` : count}
    </span>
  );
}
