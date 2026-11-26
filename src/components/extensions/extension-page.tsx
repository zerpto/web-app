"use client";

import { PuzzlePieceIcon } from "@heroicons/react/24/outline";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { useEffect } from "react";
import { useServerMenu } from "@/components/app/menu-context";
import { menuIcons } from "@/components/app/menu-icons";
import { NoAccessView, NotFoundView } from "@/components/app/not-found-view";
import { PlanLockedView } from "@/components/app/plan-locked-view";
import { QueryError } from "@/components/ui/page";
import { PageSkeleton } from "@/components/ui/skeletons";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { resolveExtensionRoute } from "@/lib/extension-routes";
import { isChangePath, useAccess } from "@/lib/permissions";
import type { Locale } from "@/i18n/config";
import { ExtensionView } from "./extension-view";

/**
 * Any URL the app has no page of its own for: the extension whose menu entry owns it, or the 404.
 * Access is checked against that entry's permission (see `PageGate`).
 */
export function ExtensionPage() {
  const path = usePathname();
  const locale = useLocale() as Locale;
  const menu = useServerMenu();
  const access = useAccess();
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const route = menu.status === "ready" ? resolveExtensionRoute(path, menu.routes) : null;
  const title = route?.label[locale];

  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = `${title} · Zerpto`;
    return () => {
      document.title = previous;
    };
  }, [title, path]);

  if (menu.status === "error") {
    return <QueryError error={null} onRetry={menu.retry} />;
  }
  if (menu.status === "loading" || !access.ready || !me.data) return <PageSkeleton />;
  if (!route) {
    return menu.extensionsFailed ? (
      <QueryError error={null} onRetry={menu.retry} />
    ) : (
      <NotFoundView />
    );
  }

  const icon = menuIcons[route.icon] ?? PuzzlePieceIcon;
  const { permission } = route;
  if (permission && access.permissionLocked(permission)) {
    return <PlanLockedView page={{ name: route.label[locale], icon }} />;
  }
  const refused =
    !route.inMenu ||
    (permission !== null && !access.has(permission)) ||
    (access.readOnly && (route.isCreate || isChangePath(path)));
  if (refused) return <NoAccessView />;

  return (
    <ExtensionView
      key={`${me.data.tenant?.id} ${route.remote.key}`}
      remote={route.remote}
      icon={icon}
    />
  );
}
