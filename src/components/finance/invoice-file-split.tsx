"use client";

import {
  ArrowDownTrayIcon,
  ArrowTopRightOnSquareIcon,
  ChevronDownIcon,
  DocumentIcon,
} from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useInvoiceDocument } from "./invoice-file";

/** The vendor's invoice itself: PDFs in the browser's viewer, images scaled to the width. */
function Viewer({ id }: { id: string }) {
  const t = useTranslations("documents.file");
  const file = useInvoiceDocument(id);
  const doc = file.data;

  if (file.isError) {
    return <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">{t("previewFailed")}</p>;
  }
  if (!doc)
    return (
      <div aria-busy="true" className="h-full min-h-64 animate-pulse bg-zinc-100 dark:bg-white/5" />
    );

  const url = doc.downloadUrl;
  const isImage = doc.contentType.startsWith("image/");
  const isPdf = doc.contentType === "application/pdf";

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-zinc-200 px-3 py-2 text-sm dark:border-white/10">
        <DocumentIcon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
        <span
          className="min-w-0 flex-1 truncate font-medium text-zinc-900 dark:text-white"
          title={doc.filename}
        >
          {doc.filename}
        </span>
        {url && (
          <>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              title={t("openNewTab")}
              aria-label={t("openNewTab")}
              className="focus-visible:outline-brand-600 grid size-8 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4" />
            </a>
            <a
              href={url}
              download={doc.filename}
              title={t("download")}
              aria-label={t("download")}
              className="focus-visible:outline-brand-600 grid size-8 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
            </a>
          </>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-zinc-100 dark:bg-black/30">
        {url && isImage && (
          // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL from the API, not a static asset
          <img src={url} alt={doc.filename} className="mx-auto h-auto w-full" />
        )}
        {url && isPdf && (
          <iframe src={url} title={doc.filename} className="size-full min-h-96 border-0 bg-white" />
        )}
        {(!url || (!isImage && !isPdf)) && (
          <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">{t("previewFailed")}</p>
        )}
      </div>
    </>
  );
}

/**
 * Lays a bill out next to its vendor invoice, so the numbers can be checked against the original
 * while reading or editing. Without a file it renders `children` as they are. From `xl` the file
 * sits on the right and stays in view while the bill scrolls; below that it opens above the bill.
 */
export function InvoiceFileSplit({
  documentId,
  children,
}: {
  documentId?: string | null;
  children: React.ReactNode;
}) {
  const t = useTranslations("documents.file");
  const [hidden, setHidden] = useState(false);
  const [openSmall, setOpenSmall] = useState(false);
  if (!documentId) return <>{children}</>;

  return (
    <div
      className={
        hidden
          ? "xl:block"
          : "xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(24rem,2fr)] xl:items-start xl:gap-6 2xl:grid-cols-[minmax(0,3fr)_minmax(28rem,2fr)]"
      }
    >
      <div className="min-w-0 xl:order-1">
        {/* Below xl the file is a collapsible panel above the bill. */}
        <div className="mb-4 xl:hidden">
          <button
            type="button"
            aria-expanded={openSmall}
            onClick={() => setOpenSmall((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-medium text-zinc-900 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:text-white dark:ring-white/10"
          >
            <span className="flex items-center gap-2">
              <DocumentIcon aria-hidden="true" className="size-4 text-zinc-400" />
              {t("label")}
            </span>
            <ChevronDownIcon
              aria-hidden="true"
              className={`size-5 text-zinc-400 transition-transform ${openSmall ? "rotate-180" : ""}`}
            />
          </button>
          {openSmall && (
            <div className="mt-2 flex h-[70dvh] flex-col overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200 ring-inset dark:bg-zinc-950 dark:ring-white/10">
              <Viewer id={documentId} />
            </div>
          )}
        </div>
        {children}
      </div>

      {!hidden && (
        <aside
          aria-label={t("label")}
          className="sticky top-4 order-2 hidden h-[calc(100dvh-2rem)] min-w-0 flex-col overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-zinc-200 ring-inset xl:flex dark:bg-zinc-950 dark:ring-white/10"
        >
          <Viewer id={documentId} />
          <div className="shrink-0 border-t border-zinc-200 px-3 py-1.5 text-right dark:border-white/10">
            <Button size="sm" variant="ghost" onClick={() => setHidden(true)}>
              {t("hidePreview")}
            </Button>
          </div>
        </aside>
      )}
      {hidden && (
        <div className="mt-4 hidden xl:block">
          <Button size="sm" variant="secondary" onClick={() => setHidden(false)}>
            <DocumentIcon aria-hidden="true" className="size-4" />
            {t("showPreview")}
          </Button>
        </div>
      )}
    </div>
  );
}
