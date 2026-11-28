"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { getSessionEndReason, useSession } from "@/lib/auth/token-store";

/**
 * Client-side route guard. Tokens live in Web Storage, which the server can't read, so
 * protected pages render `fallback` until the session is known, and redirect to /login
 * when there is none (including after it expires or is signed out in another tab).
 */
export function RequireSession({
  children,
  fallback = null,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (session !== null) return;

    const reason = getSessionEndReason();
    queryClient.clear();
    // An explicit sign-out in this tab navigates on its own.
    if (reason === "signed_out") return;

    const params = new URLSearchParams({ next: pathname });
    if (reason === "expired") params.set("reason", "session_expired");
    router.replace(`/login?${params}`);
  }, [session, pathname, router, queryClient]);

  return session ? children : fallback;
}
