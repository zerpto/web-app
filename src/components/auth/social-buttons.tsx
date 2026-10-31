"use client";

import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { googleSignIn } from "@/lib/auth/auth-api";
import { DEFAULT_REDIRECT, ONBOARDING_PATH } from "@/lib/auth/constants";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

function GoogleIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...props}>
      <path
        fill="#FFC107"
        d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9Z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44Z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9Z"
      />
    </svg>
  );
}

function GitHubIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.46-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.06 1.53 1.06.9 1.56 2.35 1.11 2.92.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.4 9.4 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.1 10.1 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z"
      />
    </svg>
  );
}

/**
 * Google's own button (Google Identity Services) when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set; it
 * returns an ID token that the API exchanges for a session. Without a client id it is a placeholder.
 */
function GoogleButton({ next }: { next: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useApiErrorMessage();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  // Google's button is an iframe sized in pixels: fit it to the column.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setWidth(Math.min(400, Math.floor(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={() => toast.info(t("social.notConnected", { provider: "Google" }))}
      >
        <GoogleIcon className="size-5" />
        Google
      </Button>
    );
  }

  async function onCredential(idToken: string | undefined) {
    if (!idToken) {
      toast.error(t("social.googleFailed"));
      return;
    }
    const result = await googleSignIn(idToken);
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    toast.success(t("login.welcome", { name: result.data.name }));
    router.replace(result.data.hasTenant ? next : ONBOARDING_PATH);
  }

  return (
    <div ref={box} className="flex min-h-10 justify-center">
      {width > 0 && (
        <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID} locale={locale}>
          <GoogleLogin
            width={width}
            size="large"
            text="continue_with"
            shape="rectangular"
            onSuccess={(response) => onCredential(response.credential)}
            onError={() => toast.error(t("social.googleFailed"))}
          />
        </GoogleOAuthProvider>
      )}
    </div>
  );
}

export function SocialButtons({ next = DEFAULT_REDIRECT }: { next?: string }) {
  const t = useTranslations("social");
  return (
    <div className="space-y-3">
      <GoogleButton next={next} />
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={() => toast.info(t("notConnected", { provider: "GitHub" }))}
      >
        <GitHubIcon className="size-5" />
        GitHub
      </Button>
    </div>
  );
}

export function AuthDivider({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 text-xs font-medium text-zinc-500 dark:text-zinc-400">
      <span className="h-px flex-1 bg-zinc-200 dark:bg-white/10" />
      {children}
      <span className="h-px flex-1 bg-zinc-200 dark:bg-white/10" />
    </div>
  );
}
