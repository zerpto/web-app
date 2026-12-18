"use client";

import { type ExtensionLinkProps, type ExtensionLocale, UiProvider } from "@zerpto/ui";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { NoAccessBody } from "@/components/app/not-found-view";
import { useFormatDay } from "@/lib/format";
import { holdSidebarCollapsed } from "@/lib/use-sidebar-collapsed";

/** What the shared components may ask of this app's shell (see `UiShell`). */
const SHELL = { holdSidebarCollapsed };

export function AppLink(props: ExtensionLinkProps) {
  return <Link {...props} />;
}

/**
 * Gives the shared components (`@zerpto/ui`) this app's translations, router link, 403 screen,
 * date format and shell (the menu a preview folds).
 * Set once, at the root; extensions rendered inside the app inherit it.
 */
export function AppUiProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale() as ExtensionLocale;
  const common = useTranslations("common");
  const states = useTranslations("states");
  const fields = useTranslations("fields");
  const noAccess = useTranslations("noAccess");
  const documents = useTranslations("documents");
  const kit = useTranslations("kit");
  const formatDay = useFormatDay();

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
        print: kit("print"),
        moreActions: kit("moreActions"),
        flowLabel: kit("flowLabel"),
        flowThisDocument: kit("flowThisDocument"),
        flowDone: kit("flowDone"),
        flowPartial: kit("flowPartial"),
        flowOpen: kit("flowOpen"),
        flowNone: kit("flowNone"),
        flowMenuHeading: (stage, count) => kit("flowMenuHeading", { stage, count }),
        flowOpenList: kit("flowOpenList"),
        showProfile: kit("showProfile"),
        approved: kit("approved"),
        activityRecent: kit("activityRecent"),
        activityViewAll: (count) => kit("activityViewAll", { count }),
        activityTimesIn: (zone) => kit("activityTimesIn", { zone }),
        activityTitle: kit("activityTitle"),
        activityCount: (count) => kit("activityCount", { count }),
        activityFilterLabel: kit("activityFilterLabel"),
        activityAll: kit("activityAll"),
        activityEdits: kit("activityEdits"),
        activityWorkflow: kit("activityWorkflow"),
        activityDocuments: kit("activityDocuments"),
        activityEmpty: kit("activityEmpty"),
        activitySystem: kit("activitySystem"),
        activityChangedTo: kit("activityChangedTo"),
        activityToday: kit("activityToday"),
        activityYesterday: kit("activityYesterday"),
        activityFolded: (count) => kit("activityFolded", { count }),
        close: kit("close"),
        attachmentsTitle: kit("attachmentsTitle"),
        attachmentsCount: (count) => kit("attachmentsCount", { count }),
        attachmentsRequiredMissing: (count) => kit("attachmentsRequiredMissing", { count }),
        attachmentsEmpty: kit("attachmentsEmpty"),
        attachmentsMissing: (kind) => kit("attachmentsMissing", { kind }),
        attachmentRequired: kit("attachmentRequired"),
        attachmentRecommended: kit("attachmentRecommended"),
        attachmentOptional: kit("attachmentOptional"),
        attachmentOpen: (name) => kit("attachmentOpen", { name }),
        attachmentDownload: kit("attachmentDownload"),
        attachmentDownloadFile: (name) => kit("attachmentDownloadFile", { name }),
        attachmentPreviewOf: (name) => kit("attachmentPreviewOf", { name }),
        attachmentPosition: (index, count) => kit("attachmentPosition", { index, count }),
        attachmentPrevious: kit("attachmentPrevious"),
        attachmentNext: kit("attachmentNext"),
        attachmentOpenNewTab: kit("attachmentOpenNewTab"),
        attachmentClose: kit("attachmentClose"),
        attachmentResize: kit("attachmentResize"),
        attachmentZoom: kit("attachmentZoom"),
        attachmentZoomIn: kit("attachmentZoomIn"),
        attachmentZoomOut: kit("attachmentZoomOut"),
        attachmentZoomFit: (percent) => kit("attachmentZoomFit", { percent }),
        attachmentZoomFitHint: kit("attachmentZoomFitHint"),
        attachmentPage: (page, pages) => kit("attachmentPage", { page, pages }),
        attachmentLoading: kit("attachmentLoading"),
        attachmentUnreadable: kit("attachmentUnreadable"),
        attachmentNoPreviewSheet: kit("attachmentNoPreviewSheet"),
        attachmentNoPreviewEmail: kit("attachmentNoPreviewEmail"),
        attachmentNoPreviewOther: kit("attachmentNoPreviewOther"),
      }}
      formatDay={formatDay}
      shell={SHELL}
    >
      {children}
    </UiProvider>
  );
}
