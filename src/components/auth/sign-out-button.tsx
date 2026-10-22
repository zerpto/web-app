"use client";

import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/auth-api";

type SignOutButtonProps = {
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
};

export function SignOutButton({ variant = "ghost", className }: SignOutButtonProps) {
  const t = useTranslations("shell");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await logout();
    queryClient.clear();
    router.replace("/login");
  }

  return (
    <Button
      type="button"
      variant={variant}
      loading={pending}
      onClick={signOut}
      className={className}
    >
      {!pending && <ArrowRightStartOnRectangleIcon aria-hidden="true" className="size-5" />}
      {t("signOut")}
    </Button>
  );
}
