"use client";

import { ArrowLeftIcon, HomeIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { TextLink } from "@/components/ui/text-link";
import { DEFAULT_REDIRECT } from "@/lib/auth/constants";
import { AppLogo } from "./workspace-switcher";

/** A status code with its message and two ways out: back where you came from, or the dashboard. */
function StatusBody({ code, title, body }: { code: string; title: string; body: string }) {
  const t = useTranslations("notFound");
  const router = useRouter();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center text-center">
      <p className="text-brand-600 dark:text-brand-400 text-7xl font-semibold tracking-tight tabular-nums">
        {code}
      </p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
        {title}
      </h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{body}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button variant="secondary" onClick={() => router.back()}>
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          {t("back")}
        </Button>
        <TextLink href={DEFAULT_REDIRECT} variant="primary">
          <HomeIcon aria-hidden="true" className="size-4" />
          {t("home")}
        </TextLink>
      </div>
    </div>
  );
}

function NotFoundBody() {
  const t = useTranslations("notFound");
  return <StatusBody code="404" title={t("title")} body={t("body")} />;
}

/** Inside the app or settings shell: the sidebar stays, the message sits in a full-bleed section. */
export function NotFoundView() {
  return (
    <div className="py-6">
      <Section>
        <Section.Content className="py-20">
          <NotFoundBody />
        </Section.Content>
      </Section>
    </div>
  );
}

/** The 403 message alone, for a spot already inside a section (a list or detail whose request was refused). */
export function NoAccessBody() {
  const t = useTranslations("noAccess");
  return (
    <div className="py-20">
      <StatusBody code="403" title={t("title")} body={t("body")} />
    </div>
  );
}

/** A page the user's role has no permission for (the URL was typed or followed by hand). */
export function NoAccessView() {
  return (
    <div className="py-6">
      <Section>
        <Section.Content>
          <NoAccessBody />
        </Section.Content>
      </Section>
    </div>
  );
}

/** A URL that matches no page at all: the whole window, on the app's page background. */
export function NotFoundPage() {
  const tc = useTranslations("common");
  return (
    <div className="flex min-h-dvh flex-col bg-zinc-100 px-6 dark:bg-zinc-950">
      <header className="flex items-center gap-2.5 py-6">
        <AppLogo />
        <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white">
          {tc("appName")}
        </span>
      </header>
      <main className="flex flex-1 items-center justify-center pb-24">
        <div className="w-full max-w-xl rounded-2xl bg-white px-6 py-14 ring-1 ring-zinc-200 dark:bg-white/5 dark:ring-white/10">
          <NotFoundBody />
        </div>
      </main>
    </div>
  );
}
