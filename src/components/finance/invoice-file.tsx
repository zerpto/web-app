"use client";

import {
  ArrowDownTrayIcon,
  DocumentIcon,
  PaperClipIcon,
  XMarkIcon,
} from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { uploadInvoiceDocument } from "@/lib/api/operations-api";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { newIdempotencyKey } from "@/lib/forms";

const ACCEPT = "application/pdf,image/jpeg,image/png";
const MAX_BYTES = 10 * 1024 * 1024;

/** GET /v1/purchasing/invoice-documents/{id}: filename, status and a short-lived download link. */
export function useInvoiceDocument(id: string | null | undefined) {
  return useApiQuery(
    "/v1/purchasing/invoice-documents/{id}",
    { id: id ?? "" },
    (request) => sdk.purchaseBills.getInvoiceDocument(request),
    // The download link expires, so don't keep it around for long.
    { enabled: Boolean(id), staleTime: 60_000 },
  );
}

/** The vendor's invoice attached to a bill: its name with a download link. */
export function InvoiceFileLink({ id }: { id: string }) {
  const t = useTranslations("documents.file");
  const file = useInvoiceDocument(id);
  if (!file.data)
    return (
      <span className="inline-block h-3.5 w-28 animate-pulse rounded bg-zinc-200 align-middle dark:bg-white/10" />
    );
  return (
    <span className="inline-flex items-center gap-1.5">
      <DocumentIcon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
      <span className="truncate">{file.data.filename}</span>
      {file.data.downloadUrl && (
        <a
          href={file.data.downloadUrl}
          target="_blank"
          rel="noreferrer"
          className="text-brand-700 dark:text-brand-400 inline-flex items-center gap-1 font-medium hover:underline"
        >
          <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
          {t("download")}
        </a>
      )}
    </span>
  );
}

/** Uploads the vendor's invoice right away and reports its id; `value` is the uploaded document id. */
export function InvoiceFileField({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (documentId: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("documents.file");
  const errorMessage = useApiErrorMessage();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState(newIdempotencyKey);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!ACCEPT.split(",").includes(file.type)) return setError(t("unsupported"));
    if (file.size > MAX_BYTES) return setError(t("tooLarge"));
    setUploading(true);
    const result = await uploadInvoiceDocument(file, key);
    setUploading(false);
    if (input.current) input.current.value = "";
    if (!result.ok) return setError(errorMessage(result));
    setKey(newIdempotencyKey());
    onChange(result.data.id);
  }

  return (
    <div>
      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{t("label")}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
        {value && !uploading && (
          <>
            <InvoiceFileLink id={value} />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onChange("")}
              disabled={disabled}
              aria-label={t("remove")}
            >
              <XMarkIcon aria-hidden="true" className="size-4" />
              {t("remove")}
            </Button>
          </>
        )}
        <Button
          size="sm"
          variant="secondary"
          loading={uploading}
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          {!uploading && <PaperClipIcon aria-hidden="true" className="size-4" />}
          {uploading ? t("uploading") : value ? t("replace") : t("choose")}
        </Button>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-label={t("label")}
          onChange={(event) => pick(event.target.files?.[0])}
        />
      </div>
      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{t("hint")}</p>
      {error && (
        <p role="alert" className="text-danger-600 dark:text-danger-400 mt-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
