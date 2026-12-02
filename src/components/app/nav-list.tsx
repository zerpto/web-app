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
    <div
      role="status"
      aria-busy="true"
      className={clsx("animate-pulse space-y-3 py-1", collapsed ? "px-2" : "px-2.5")}
    >
      <span className="sr-only">{t("menuLoading")}</span>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className={clsx("flex items-center gap-2.5", collapsed && "justify-center")}>
          <Bone className="size-4 shrink-0" />
          {!collapsed && <Bone className={clsx("h-3", i % 2 ? "w-24" : "w-32")} />}
        </div>
      ))}
    </div>
  );
}

/** Collapsible group; open by default. In the icon rail the groups are flat, split by a thin rule. */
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
        <div aria-hidden="true" className="mx-2 mb-1 h-px bg-zinc-200 dark:bg-white/10" />
        <NavList items={items} onNavigate={onNavigate} collapsed />
      </div>
    );
  }

  return (
    <Disclosure as="div" defaultOpen>
      <DisclosureButton
        aria-label={t("toggleGroup", { name: title })}
        className="group focus-visible:outline-brand-600 flex w-full items-center justify-between rounded-md px-2.5 pt-2 pb-0.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase hover:text-zinc-700 focus-visible:outline-2 dark:text-zinc-400 dark:hover:text-zinc-200"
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
    <ul>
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
          <li key={href} className="group/item relative">
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={collapsed ? (isLocked ? t("paidFeature", { name: text }) : text) : undefined}
              className={clsx(
                "group focus-visible:outline-brand-600 relative flex items-center rounded-md text-[13px] font-medium transition-colors focus-visible:outline-2",
                collapsed ? "justify-center py-2" : "gap-2.5 px-2.5 py-1",
                active
                  ? "bg-white text-zinc-900 shadow-xs ring-1 ring-zinc-200 dark:bg-white/10 dark:text-white dark:ring-white/10"
                  : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white",
              )}
            >
              <Icon
                aria-hidden="true"
                className={clsx(
                  collapsed ? "size-5" : "size-4",
                  "shrink-0",
                  active
                    ? "text-brand-600 dark:text-brand-400"
                    : "text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300",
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
                className="focus-visible:outline-brand-600 absolute inset-y-0 right-1 my-auto hidden size-6 items-center justify-center rounded text-zinc-400 group-focus-within/item:flex group-hover/item:flex hover:bg-zinc-300/60 hover:text-zinc-900 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <PlusIcon aria-hidden="true" className="size-4" />
              </Link>
            )}
          </li>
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
