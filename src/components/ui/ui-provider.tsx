"use client";

import { type ExtensionLinkProps, type ExtensionLocale, UiProvider } from "@zerpto/ui";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { NoAccessBody } from "@/components/app/not-found-view";

export function AppLink(props: ExtensionLinkProps) {
  return <Link {...props} />;
}

/**
 * Gives the shared components (`@zerpto/ui`) this app's translations, router link and 403 screen.
 * Set once, at the root; extensions rendered inside the app inherit it.
 */
export function AppUiProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale() as ExtensionLocale;
  const common = useTranslations("common");
  const states = useTranslations("states");
  const fields = useTranslations("fields");
  const noAccess = useTranslations("noAccess");
  const documents = useTranslations("documents");

  return (
    <UiProvider
      locale={locale}
      Link={AppLink}
      NoAccess={NoAccessBody}
      messages={{
        cancel: common("cancel"),
        retry: common("retry"),
        search: common("search"),
        selectAll: common("selectAll"),
        selectRow: common("selectRow"),
        selectedCount: (count) => common("selectedCount", { count }),
        clearSelection: common("clearSelection"),
        noResults: common("noResults"),
        noResultsBody: common("noResultsBody"),
        loadMore: common("loadMore"),
        actions: common("actions"),
        copy: common("copy"),
        copied: common("copied"),
        increase: common("increase"),
        decrease: common("decrease"),
        addLine: documents("addLine"),
        removeLine: documents("removeLine"),
        showPassword: fields("showPassword"),
        hidePassword: fields("hidePassword"),
        loadErrorTitle: states("loadErrorTitle"),
        loadErrorBody: states("loadErrorBody"),
        noAccessTitle: noAccess("title"),
        noAccessBody: noAccess("body"),
      }}
    >
      {children}
    </UiProvider>
  );
}
