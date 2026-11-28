"use client";

import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import clsx from "clsx";
import { Button, buttonStyles } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { googleSignIn } from "@/lib/auth/auth-api";
import { DEFAULT_REDIRECT, ONBOARDING_PATH } from "@/lib/auth/constants";
import { runtimeEnv } from "@/lib/runtime-env";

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

/**
 * "Continue with Google", drawn as one of our secondary buttons so it fits both themes. Google's
 * own button (Google Identity Services) can't be restyled, so it sits invisibly on top and takes the
 * click: it returns the ID token the API exchanges for a session. Without
 * `GOOGLE_CLIENT_ID` the button only says sign-in isn't connected.
 */
function GoogleButton({ next }: { next: string }) {
  const t = useTranslations();
  const { googleClientId } = runtimeEnv();
  const locale = useLocale();
  const router = useRouter();
  const errorMessage = useApiErrorMessage();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [pending, setPending] = useState(false);

  // Google's button is an iframe sized in pixels (at most 400): fit it to ours.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setWidth(Math.min(400, Math.floor(el.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const label = (
    <>
      <GoogleIcon className="size-5" />
      {t("social.continueWithGoogle")}
    </>
  );

  if (!googleClientId) {
    return (
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={() => toast.info(t("social.notConnected", { provider: "Google" }))}
      >
        {label}
      </Button>
    );
  }

  async function onCredential(idToken: string | undefined) {
    if (!idToken) {
      toast.error(t("social.googleFailed"));
      return;
    }
    setPending(true);
    const result = await googleSignIn(idToken);
    if (!result.ok) {
      setPending(false);
      toast.error(errorMessage(result));
      return;
    }
    toast.success(t("login.welcome", { name: result.data.name }));
    router.replace(result.data.hasTenant ? next : ONBOARDING_PATH);
  }

  return (
    <div ref={box} className="group relative">
      {/* What people see; hover and focus follow Google's invisible button on top. */}
      <div
        aria-hidden="true"
        className={buttonStyles(
          "secondary",
          clsx(
            "w-full group-hover:bg-zinc-50 dark:group-hover:bg-white/10",
            "group-focus-within:outline-brand-600 dark:group-focus-within:outline-brand-400 group-focus-within:outline-2 group-focus-within:outline-offset-2",
            pending && "opacity-60",
          ),
        )}
      >
        {pending ? <Spinner className="size-4" /> : null}
        {label}
      </div>
      {width > 0 && !pending && (
        <div className="absolute inset-0 overflow-hidden opacity-0">
          <GoogleOAuthProvider clientId={googleClientId} locale={locale}>
            <GoogleLogin
              width={width}
              size="large"
              text="continue_with"
              onSuccess={(response) => onCredential(response.credential)}
              onError={() => toast.error(t("social.googleFailed"))}
            />
          </GoogleOAuthProvider>
        </div>
      )}
    </div>
  );
}

export function SocialButtons({ next = DEFAULT_REDIRECT }: { next?: string }) {
  return <GoogleButton next={next} />;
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
