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

/** The settings pages IAM's extension has taken over (`srv.iam/federation`). */
const IAM_PAGES = [
  "/settings/workspace",
  "/settings/team",
  "/settings/roles",
  "/settings/extensions",
];

const isIamPage = (path: string) =>
  IAM_PAGES.some((base) => path === base || path.startsWith(`${base}/`));

/**
 * Shows IAM's extension in place of this app's own pages when IAM serves a frontend (its
 * `IAM_FRONTEND_URL`). Without one, or if the extension list can't be loaded, the built-in pages
 * show as before. Lives in the settings layout, so the extension stays mounted between its pages.
 */
export function IamSettingsGate({ children }: { children: React.ReactNode }) {
  return isIamPage(usePathname()) ? <IamSettings fallback={children} /> : children;
}

function IamSettings({ fallback }: { fallback: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { extensions, isComplete, isError } = useExtensions();
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const icon = useNavIcon()?.icon ?? PuzzlePieceIcon;
  const iam = extensions.find((extension) => extension.key === "iam");
  const remote = iam ? remoteOf(iam) : null;

  // The extension has its own cache: after it changes something, refresh what this app shows of it
  // (workspace name, menu, permissions, and the built-in pages' data).
  const apiFetch = useCallback<ExtensionApiFetch>(
    async (path, init) => {
      const response = await extensionApiFetch(path, init);
      if (response.ok && (init?.method ?? "GET").toUpperCase() !== "GET") {
        void invalidateResource(queryClient, "/v1/iam", "/v1/auth/me");
      }
      return response;
    },
    [queryClient],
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
