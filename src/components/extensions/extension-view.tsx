"use client";

import { PuzzlePieceIcon } from "@heroicons/react/24/outline";
import { ExtensionScope, UiProvider } from "@zerpto/ui";
import type {
  ExtensionApiFetch,
  ExtensionLocale,
  ExtensionNavigate,
  ExtensionNotify,
} from "@zerpto/ui/extension";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Component, Suspense, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useBreadcrumbSetter } from "@/components/app/use-breadcrumbs";
import type { Icon } from "@/components/app/nav-config";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { EmptyState } from "@/components/ui/page";
import { PageSkeleton } from "@/components/ui/skeletons";
import { AppLink } from "@/components/ui/ui-provider";
import { extensionApiFetch } from "@/lib/api/extension-fetch";
import {
  type ExtensionComponent,
  forgetExtension,
  loadedExtension,
  loadExtension,
} from "@/lib/extension-host/loader";
import { type ExtensionRemoteRef, isAppPath } from "@/lib/extension-routes";
import { useAccess } from "@/lib/permissions";

type Failure = "load" | "crash";

const FAILURE_TEXT = {
  load: { title: "loadErrorTitle", body: "loadErrorBody" },
  crash: { title: "crashTitle", body: "crashBody" },
} as const;

/** In place of an extension that couldn't be loaded or stopped rendering. */
function ExtensionFailure({ kind, onRetry }: { kind: Failure; onRetry: () => void }) {
  const t = useTranslations("extensionHost");
  const tc = useTranslations("common");
  return (
    <div className="py-6">
      <Section>
        <div role="alert">
          <EmptyState
            icon={PuzzlePieceIcon}
            title={t(FAILURE_TEXT[kind].title)}
            description={t(FAILURE_TEXT[kind].body)}
            action={
              <Button variant="secondary" onClick={onRetry}>
                {tc("retry")}
              </Button>
            }
          />
        </div>
      </Section>
    </div>
  );
}

/** Keeps a render error inside the extension; moving to another of its pages tries again. */
class ExtensionBoundary extends Component<
  { resetKey: string; fallback: React.ReactNode; children: React.ReactNode },
  { failedAt: string | null }
> {
  state: { failedAt: string | null } = { failedAt: null };

  static getDerivedStateFromError() {
    return { failedAt: "" };
  }

  componentDidCatch() {
    this.setState({ failedAt: this.props.resetKey });
  }

  componentDidUpdate() {
    const { failedAt } = this.state;
    if (failedAt && failedAt !== this.props.resetKey) this.setState({ failedAt: null });
  }

  render() {
    return this.state.failedAt === null ? this.props.children : this.props.fallback;
  }
}

/**
 * Loads an extension's frontend and renders it with the contract's props. Give it a `key` per
 * workspace and extension, so switching either starts it afresh.
 */
export function ExtensionView({
  remote,
  icon,
  apiFetch = extensionApiFetch,
}: {
  remote: ExtensionRemoteRef;
  icon: Icon;
  /** Replaces the default, for a caller that watches the extension's requests. */
  apiFetch?: ExtensionApiFetch;
}) {
  const { name, entry, expose, key } = remote;
  const [attempt, setAttempt] = useState(0);
  // What the latest load of this URL and attempt came to.
  const id = `${entry} ${attempt}`;
  const [result, setResult] = useState<{
    id: string;
    component?: ExtensionComponent;
  } | null>(null);

  useEffect(() => {
    let current = true;
    loadExtension({ key, name, entry, expose }).then(
      (component) => current && setResult({ id, component }),
      (error: unknown) => {
        console.error(error);
        if (current) setResult({ id });
      },
    );
    return () => {
      current = false;
    };
  }, [id, key, name, entry, expose]);

  const retry = useCallback(() => {
    forgetExtension({ key, name, entry, expose });
    setResult(null);
    setAttempt((n) => n + 1);
  }, [key, name, entry, expose]);

  const settled = result?.id === id ? result : null;
  const Routes = settled ? settled.component : loadedExtension(remote);

  if (!Routes) {
    return settled ? <ExtensionFailure kind="load" onRetry={retry} /> : <PageSkeleton />;
  }
  return <ExtensionRender key={attempt} {...{ remote, icon, Routes, retry, apiFetch }} />;
}

function ExtensionRender({
  remote,
  icon,
  Routes,
  retry,
  apiFetch,
}: {
  remote: ExtensionRemoteRef;
  icon: Icon;
  Routes: ExtensionComponent;
  retry: () => void;
  apiFetch: ExtensionApiFetch;
}) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const search = query ? `?${query}` : "";
  const locale = useLocale() as ExtensionLocale;
  const router = useRouter();
  const { granted } = useAccess();
  const setBreadcrumbs = useBreadcrumbSetter();
  // The extension's trail belongs to it: drop it when the extension goes away.
  useEffect(() => () => setBreadcrumbs(null), [setBreadcrumbs]);
  const notify = useCallback<ExtensionNotify>((message, tone = "success") => {
    if (tone === "error") toast.error(message);
    else if (tone === "info") toast.info(message);
    else toast.success(message);
  }, []);

  const navigate = useCallback<ExtensionNavigate>(
    (href, options) => {
      if (!isAppPath(href)) {
        console.error(`navigate() takes an app path, not "${href}".`);
        return;
      }
      if (options?.replace) router.replace(href);
      else router.push(href);
    },
    [router],
  );

  return (
    <ExtensionBoundary
      resetKey={`${path}${search}`}
      fallback={<ExtensionFailure kind="crash" onRetry={retry} />}
    >
      <ExtensionScope name={remote.key}>
        <UiProvider pageIcon={icon}>
          <Suspense fallback={<PageSkeleton />}>
            <Routes
              path={path}
              search={search}
              locale={locale}
              permissions={granted}
              navigate={navigate}
              Link={AppLink}
              apiFetch={apiFetch}
              setBreadcrumbs={setBreadcrumbs}
              notify={notify}
            />
          </Suspense>
        </UiProvider>
      </ExtensionScope>
    </ExtensionBoundary>
  );
}
