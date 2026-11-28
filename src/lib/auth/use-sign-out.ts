"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { logout } from "./auth-api";

/** Revokes the session, drops every cached query and goes to the login page. */
export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return async function signOut() {
    await logout();
    queryClient.clear();
    router.replace("/login");
  };
}
