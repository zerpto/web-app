"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Spinner } from "@/components/ui/spinner";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { ONBOARDING_PATH, safeNextPath } from "@/lib/auth/constants";
import { useSession } from "@/lib/auth/token-store";

/** Pages a signed-in user has no reason to see (invite and reset links stay reachable). */
const GUEST_ONLY = new Set(["/login", "/register", "/forgot-password"]);

/**
 * Wraps the auth pages: with a session, sends the user on to where they belong (the dashboard,
 * or `?next=`; onboarding when they have no workspace yet) instead of showing the form.
 */
export function RedirectIfSignedIn({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const guarded = GUEST_ONLY.has(pathname);
  const session = useSession();
  const signedIn = guarded && Boolean(session);
  return signedIn ? <Redirect>{children}</Redirect> : children;
}

function Redirect({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get("next"));
  // An expired access token is refreshed by the API client; a dead session clears the
  // session, which un-mounts this and shows the form again.
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe(), { retry: false });
  const target = me.isSuccess ? (me.data.tenant ? next : ONBOARDING_PATH) : null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  // If /me fails for another reason, show the form rather than a spinner forever.
  return me.isError ? children : <Spinner className="mx-auto size-6 text-zinc-400" />;
}
