"use client";

// PDF rendering with pdf.js (through react-pdf). Loaded only in the browser (`next/dynamic` with
// `ssr: false` in attachments.tsx): pdf.js needs browser APIs. The worker must be set here, in the
// module that renders the components.

import { useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

/** Page 1, small, for the file list. */
export function PdfThumb({ url, width }: { url: string; width: number }) {
  return (
    <Document file={url} loading={null} error={null}>
      <Page pageNumber={1} width={width} renderTextLayer={false} renderAnnotationLayer={false} />
    </Document>
  );
}

/** Every page at `width`, one under the other, each with its number; text can be selected. */
export function PdfPages({
  url,
  width,
  pageLabel,
  loading,
  error,
}: {
  url: string;
  width: number;
  pageLabel: (page: number, pages: number) => string;
  loading: React.ReactNode;
  error: React.ReactNode;
}) {
  const [pages, setPages] = useState(0);
  return (
    <Document
      file={url}
      onLoadSuccess={({ numPages }) => setPages(numPages)}
      loading={loading}
      error={error}
      className="flex flex-col items-center gap-4"
    >
      {Array.from({ length: pages }, (_, i) => (
        <figure key={i} className="flex flex-col items-center gap-1.5">
          <Page
            pageNumber={i + 1}
            width={width}
            loading={null}
            className="overflow-hidden rounded-sm bg-white shadow-md ring-1 ring-zinc-950/10"
          />
          <figcaption className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
            {pageLabel(i + 1, pages)}
          </figcaption>
        </figure>
      ))}
    </Document>
  );
}
