"use client";

import { PuzzlePieceIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import type { ExtensionApiFetch } from "@zerpto/ui/extension";
import { usePathname } from "next/navigation";
import { Suspense, useCallback } from "react";
import { useNavIcon } from "@/components/app/use-nav-icon";
import { PageSkeleton } from "@/components/ui/skeletons";
import { extensionApiFetch } from "@/lib/api/extension-fetch";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { remoteOf } from "@/lib/extension-routes";
import { useExtensions } from "@/lib/extensions";
import { ExtensionView } from "./extension-view";

/** The settings pages a core extension takes over from this app. */
const CORE_PAGES: { key: string; pages: string[]; refresh: string[] }[] = [
  {
    // `srv.iam/federation`
    key: "iam",
    pages: ["/settings/workspace", "/settings/team", "/settings/roles", "/settings/extensions"],
    refresh: ["/v1/iam", "/v1/auth/me"],
  },
  {
    // `srv.billing/federation`. A plan change also moves the permissions and the menu.
    key: "billing",
    pages: ["/settings/billing"],
    refresh: ["/v1/billing", "/v1/iam", "/v1/auth/me"],
  },
];

const ownerOf = (path: string) =>
  CORE_PAGES.find(({ pages }) =>
    pages.some((base) => path === base || path.startsWith(`${base}/`)),
  );

/**
 * Shows a core extension in place of this app's own pages when its service serves a frontend (IAM's
 * `IAM_MANIFEST_URL` or `BILLING_MANIFEST_URL`). Without one, or if the extension list can't be
 * loaded, the built-in pages show as before. Lives in the settings layout, so an extension stays
 * mounted between its pages.
 */
export function CoreSettingsGate({ children }: { children: React.ReactNode }) {
  const owner = ownerOf(usePathname());
  if (!owner) return children;
  return (
    <CoreSettings
      key={owner.key}
      extensionKey={owner.key}
      refresh={owner.refresh}
      fallback={children}
    />
  );
}

function CoreSettings({
  extensionKey,
  refresh,
  fallback,
}: {
  extensionKey: string;
  refresh: string[];
  fallback: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const { extensions, isComplete, isError } = useExtensions();
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const icon = useNavIcon()?.icon ?? PuzzlePieceIcon;
  const extension = extensions.find(({ key }) => key === extensionKey);
  const remote = extension ? remoteOf(extension) : null;

  // The extension has its own cache: after it changes something, refresh what this app shows of it
  // (workspace name, menu, permissions, and the built-in pages' data).
  const apiFetch = useCallback<ExtensionApiFetch>(
    async (path, init) => {
      const response = await extensionApiFetch(path, init);
      if (response.ok && (init?.method ?? "GET").toUpperCase() !== "GET") {
        void invalidateResource(queryClient, ...refresh);
      }
      return response;
    },
    [queryClient, refresh],
  );

  if (!isComplete && !isError) return <PageSkeleton />;
  if (!remote) return fallback;
  if (!me.data) return <PageSkeleton />;
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExtensionView
        key={`${me.data.tenant?.id} ${remote.key}`}
        remote={remote}
        icon={icon}
        apiFetch={apiFetch}
      />
    </Suspense>
  );
}
