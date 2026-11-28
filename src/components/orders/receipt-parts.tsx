"use client";

import { CheckCircleIcon, XMarkIcon } from "@heroicons/react/16/solid";
import {
  ArrowDownTrayIcon,
  ArrowTopRightOnSquareIcon,
  DocumentIcon,
  FilmIcon,
} from "@heroicons/react/20/solid";
import { DocumentArrowUpIcon, PhotoIcon } from "@heroicons/react/24/outline";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import clsx from "clsx";
import { ItemName } from "@/components/inventory/lookups";
import { Section } from "@/components/ui/detail";

/*
 * Pieces shared by the goods receipt form and the receipt page, so creating a receipt and viewing
 * it look the same: the delivery note pane beside the sections, the evidence grid, and the item cell
 * with its "complete" mark.
 */

export const NOTE_ACCEPT = "application/pdf,image/jpeg,image/png";
export const NOTE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_MAX_BYTES = 50 * 1024 * 1024;
/** Videos a pane may take on top of `NOTE_ACCEPT` (`NotePane` with `video`): MP4, MOV (iPhone) or WebM. */
export const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024;

/**
 * The delivery note first, the sections beside it: the supplier's document is the source of truth
 * for what arrived (and, later, what OCR fills the form from). The pane runs under the sidebar like
 * any full-width block; from lg the sections start at their column instead (no left bleed, padded
 * by the plain gutter) and run to the right edge. Every section stands apart by a gutter.
 */
export function ReceiptSplit({
  pane,
  children,
}: {
  pane: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-y-3 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] lg:gap-x-(--gutter)">
      <aside className="bleed border-y border-zinc-300 bg-white lg:mr-0 lg:border-r dark:border-white/20 dark:bg-white/5">
        {pane}
      </aside>
      <Section.Wrapper className="min-w-0 *:border-b-zinc-300 lg:*:ml-0 lg:*:border-l lg:*:border-l-zinc-300 lg:*:[--row-start:var(--gutter)] dark:*:border-b-white/20 dark:lg:*:border-l-white/20">
        {children}
      </Section.Wrapper>
    </div>
  );
}

/** Header text for the item column; lines up with the names, which sit after the status mark. */
export function ItemHeader({ children }: { children: React.ReactNode }) {
  return <span className="pl-6">{children}</span>;
}

/** Item name (and description) of an order line, with a green check once it is fully received. */
export function LineItem({
  itemId,
  description,
  complete,
}: {
  itemId: string;
  description?: string | null;
  complete: boolean;
}) {
  const t = useTranslations("fulfilment");
  return (
    <div className="flex items-center gap-2">
      {complete ? (
        <CheckCircleIcon
          role="img"
          aria-label={t("complete")}
          className="text-accent-600 dark:text-accent-400 size-4 shrink-0"
        />
      ) : (
        <span aria-hidden="true" className="size-4 shrink-0" />
      )}
      <div className="min-w-0">
        <p
          className={clsx(
            "truncate font-medium",
            complete ? "text-zinc-600 dark:text-zinc-300" : "text-zinc-900 dark:text-white",
          )}
        >
          <ItemName id={itemId} />
        </p>
        {description && (
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{description}</p>
        )}
      </div>
    </div>
  );
}

/** "240 kB" / "3.4 MB". */
function useFileSize() {
  const format = useFormatter();
  return (bytes: number) =>
    bytes < 1024 * 1024
      ? format.number(Math.max(1, Math.round(bytes / 1024)), { style: "unit", unit: "kilobyte" })
      : format.number(bytes / (1024 * 1024), {
          style: "unit",
          unit: "megabyte",
          maximumFractionDigits: 1,
        });
}

/**
 * A file shown in the browser: a picked one from a local object URL (made when the element mounts,
 * revoked when it unmounts or the file changes), an uploaded one from its download URL. An uploaded
 * video plays from its converted MP4 (`playbackUrl`), which is only there once it is `ready`.
 */
function FileView({ file, className }: { file: PaneFile; className?: string }) {
  const { local, url } = file;
  const attach = useCallback(
    (element: HTMLImageElement | HTMLIFrameElement | HTMLVideoElement | null) => {
      if (!element || !local) return;
      const objectUrl = URL.createObjectURL(local);
      element.src = objectUrl;
      return () => URL.revokeObjectURL(objectUrl);
    },
    [local],
  );
  const src = local ? undefined : url;
  if (file.type.startsWith("video/")) {
    // A picked video plays as it is; an uploaded one only once converted (see `VideoState`).
    if (!local && !file.playbackUrl) return <VideoState file={file} className={className} />;
    return (
      <video
        ref={attach}
        src={local ? undefined : (file.playbackUrl ?? undefined)}
        controls
        playsInline
        preload="metadata"
        aria-label={file.name}
        className={clsx("bg-black", className)}
      />
    );
  }
  if (file.type.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element -- a picked file's blob or a signed download URL, not a static asset
    return <img ref={attach} src={src} alt={file.name} className={className} />;
  }
  return (
    <iframe
      ref={attach}
      src={src}
      title={file.name}
      className={clsx("border-0 bg-white", className)}
    />
  );
}

/** An uploaded video that cannot play yet: still converting, or the conversion failed. */
function VideoState({ file, className }: { file: PaneFile; className?: string }) {
  const tf = useTranslations("documents.file");
  const failed = file.status === "failed";
  return (
    <div
      className={clsx(
        "flex flex-col items-center justify-center gap-2 p-6 text-center text-sm",
        className,
      )}
    >
      <FilmIcon aria-hidden="true" className="size-8 text-zinc-400" />
      <p className="text-zinc-600 dark:text-zinc-300">
        {failed ? tf("videoFailed") : tf("videoProcessing")}
      </p>
      {file.url && failed && (
        <a
          href={file.url}
          download={file.name}
          className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 transition-colors dark:text-white"
        >
          {tf("download")}
        </a>
      )}
    </div>
  );
}

const dropzoneClass = (dragging: boolean, disabled?: boolean) =>
  clsx(
    "flex cursor-pointer items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition-colors",
    disabled && "pointer-events-none opacity-60",
    dragging
      ? "border-brand-500 bg-brand-50/60 dark:border-brand-400 dark:bg-brand-500/10"
      : "border-zinc-300 hover:border-zinc-400 hover:bg-zinc-50 dark:border-white/15 dark:hover:bg-white/5",
  );

/** Drag-and-drop handlers for an area that takes files; `dragging` drives its highlight. */
function useDrop(onFiles: (files: FileList) => void, disabled?: boolean) {
  const [dragging, setDragging] = useState(false);
  return {
    dragging,
    handlers: {
      onDragOver: (event: React.DragEvent) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      },
      onDragLeave: (event: React.DragEvent) => {
        // Moving onto a child fires dragleave on the parent; only clear when leaving the area.
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      },
      onDrop: (event: React.DragEvent) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled) onFiles(event.dataTransfer.files);
      },
    },
  };
}

const iconLink =
  "focus-visible:outline-brand-600 grid size-7 shrink-0 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white";

/** A file in the pane or the evidence grid: picked and waiting for upload (`local`), or uploaded (`url`). */
export type PaneFile = {
  name: string;
  size: number;
  type: string;
  local?: File;
  url?: string;
  /** An uploaded video's converted MP4 and conversion state; null/undefined until it is `ready`. */
  playbackUrl?: string | null;
  status?: "ready" | "processing" | "failed";
};

/**
 * The delivery note pane: a tall dropzone until there is a file, then the file itself. It only
 * validates a picked file and hands it to `onPick`, which stages it for upload; without `onPick`
 * the pane is read-only (a saved receipt).
 */
export function NotePane({
  file,
  onPick,
  onRemove,
  disabled,
  title,
  subtitle,
  dropLabel,
  hint,
  video = false,
  compact = false,
}: {
  /** Heading and hint; the delivery note's by default. */
  title?: string;
  subtitle?: string;
  /** Text in the empty dropzone; the delivery note's by default. */
  dropLabel?: string;
  hint?: string;
  /** Also take a video (MP4, MOV or WebM, up to 100 MB), not just a PDF or image. */
  video?: boolean;
  file: PaneFile | null;
  onPick?: (file: File) => void;
  onRemove?: () => void;
  disabled?: boolean;
  /** For two or more panes stacked in the same column: shorter, not sticky/full-height. */
  compact?: boolean;
}) {
  const t = useTranslations("fulfilment.files");
  const tf = useTranslations("documents.file");
  const tc = useTranslations("common");
  const fileSize = useFileSize();
  const [invalid, setInvalid] = useState<string | null>(null);
  const editable = Boolean(onPick);
  const locked = disabled || !editable;

  function pick(next: File | undefined) {
    if (!next || !onPick) return;
    const isVideo = video && VIDEO_TYPES.includes(next.type);
    if (!isVideo && !NOTE_ACCEPT.split(",").includes(next.type))
      return setInvalid(t(video ? "unsupportedVideo" : "unsupported"));
    if (isVideo && next.size > VIDEO_MAX_BYTES) return setInvalid(t("videoTooLarge"));
    if (!isVideo && next.size > NOTE_MAX_BYTES) return setInvalid(t("noteTooLarge"));
    setInvalid(null);
    onPick(next);
  }
  const { dragging, handlers } = useDrop((files) => pick(files[0]), locked);
  const viewable =
    file &&
    (file.type.startsWith("image/") ||
      file.type === "application/pdf" ||
      (video && file.type.startsWith("video/")));

  const input = (
    <input
      type="file"
      accept={video ? `${NOTE_ACCEPT},${VIDEO_TYPES.join(",")}` : NOTE_ACCEPT}
      className="sr-only"
      disabled={locked}
      onChange={(event) => {
        pick(event.target.files?.[0]);
        event.target.value = "";
      }}
    />
  );

  return (
    <div
      {...(editable ? handlers : {})}
      className={clsx(
        "flex flex-col",
        compact
          ? "lg:min-h-[16rem]"
          : "lg:sticky lg:top-0 lg:h-dvh lg:max-h-[56rem] lg:min-h-[32rem]",
      )}
    >
      <div className="shrink-0 pt-3 pr-(--gutter) pb-2 pl-(--row-start)">
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">
          {title ?? t("noteLabel")}
        </p>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          {subtitle ?? t("noteSubtitle")}
        </p>
      </div>

      {file ? (
        <div className="flex min-h-0 flex-1 flex-col border-t border-zinc-200 dark:border-white/10">
          <div className="flex shrink-0 items-center gap-2 border-b border-zinc-200 py-2 pr-(--gutter) pl-(--row-start) text-sm dark:border-white/10">
            <DocumentIcon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
            <span
              className="min-w-0 flex-1 truncate font-medium text-zinc-900 dark:text-white"
              title={file.name}
            >
              {file.name}
            </span>
            <span className="shrink-0 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {fileSize(file.size)}
            </span>
            {file.url && (
              <>
                <a
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  title={tf("openNewTab")}
                  aria-label={tf("openNewTab")}
                  className={iconLink}
                >
                  <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4" />
                </a>
                <a
                  href={file.url}
                  download={file.name}
                  title={tf("download")}
                  aria-label={tf("download")}
                  className={iconLink}
                >
                  <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
                </a>
              </>
            )}
            {!locked && (
              <label className="focus-within:outline-brand-600 shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-zinc-700 focus-within:outline-2 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/10">
                {input}
                {t("replace")}
              </label>
            )}
            {onRemove && !locked && (
              <button
                type="button"
                onClick={onRemove}
                aria-label={`${tc("remove")} ${file.name}`}
                className={iconLink}
              >
                <XMarkIcon aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>
          {/* The pane runs under the sidebar; the document itself starts beside it, fully visible. */}
          <div
            className={clsx(
              "ml-(--shell-rail) flex-1 overflow-auto bg-zinc-100 dark:bg-black/30",
              // Compact (a left pane beside a form): a tall receipt scrolls inside the pane instead
              // of stretching the whole column.
              compact ? "max-h-[32rem] min-h-48" : "min-h-96",
              dragging && "ring-brand-500 ring-2 ring-inset",
            )}
          >
            {viewable ? (
              <FileView
                file={file}
                className={
                  file.type.startsWith("image/")
                    ? "mx-auto h-auto w-full"
                    : file.type.startsWith("video/")
                      ? clsx("mx-auto w-full", compact ? "max-h-[28rem]" : "max-h-[48rem]")
                      : clsx("size-full", compact ? "h-[28rem]" : "min-h-96")
                }
              />
            ) : (
              <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">{tf("previewFailed")}</p>
            )}
          </div>
        </div>
      ) : editable ? (
        <div className="flex min-h-0 flex-1 flex-col pr-(--gutter) pb-3 pl-(--row-start)">
          <label
            className={clsx(
              dropzoneClass(dragging, locked),
              "flex-1 flex-col gap-2",
              compact ? "min-h-40 py-6" : "min-h-64 py-8",
            )}
          >
            {input}
            <DocumentArrowUpIcon aria-hidden="true" className="size-10 text-zinc-400" />
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
              {dropLabel ?? t("noteDrop")}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              {hint ?? t("noteHint")}
            </span>
          </label>
        </div>
      ) : null}

      {invalid && (
        <p
          role="alert"
          className="text-danger-600 dark:text-danger-400 shrink-0 py-2 pr-(--gutter) pl-(--row-start) text-xs"
        >
          {invalid}
        </p>
      )}
    </div>
  );
}

/**
 * The same sticky, full-height frame as `NotePane` (header, then content), for a pane that holds
 * several files (`EvidenceGrid`) instead of one. Keeps the left pane of a split page consistent
 * whether it shows one document or a handful of receipts.
 */
export function AttachmentsPane({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col lg:sticky lg:top-0 lg:h-dvh lg:max-h-[56rem] lg:min-h-[32rem]">
      <div className="shrink-0 pt-3 pr-(--gutter) pb-2 pl-(--row-start)">
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</p>
        {subtitle && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
    </div>
  );
}

export type EvidenceItem = PaneFile & { key: string; onRemove?: () => void };

/**
 * Evidence: a dropzone, then a grid of thumbnails (uploaded ones open in a new tab). Without
 * `onAdd` it is read-only: just the thumbnails (a saved receipt).
 */
export function EvidenceGrid({
  items,
  onAdd,
  disabled,
  tall,
  fullBleed,
}: {
  items: EvidenceItem[];
  onAdd?: (files: File[]) => void;
  disabled?: boolean;
  /** Empty state fills the pane like `NotePane`'s dropzone, for when this is its only content. */
  tall?: boolean;
  /** Inside a left pane: pad with the row start instead of the gutter. */
  fullBleed?: boolean;
}) {
  const t = useTranslations("fulfilment.files");
  const tc = useTranslations("common");
  const [invalid, setInvalid] = useState<string | null>(null);
  const locked = disabled || !onAdd;

  function add(list: FileList | null) {
    const picked = list ? Array.from(list) : [];
    if (picked.length === 0 || !onAdd) return;
    if (picked.some((file) => file.size > EVIDENCE_MAX_BYTES))
      return setInvalid(t("evidenceTooLarge"));
    setInvalid(null);
    onAdd(picked);
  }
  const { dragging, handlers } = useDrop(add, locked);

  const input = (
    <input
      type="file"
      accept="image/*,video/*,application/pdf"
      multiple
      className="sr-only"
      disabled={locked}
      onChange={(event) => {
        add(event.target.files);
        event.target.value = "";
      }}
    />
  );

  if (tall && items.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col pr-(--gutter) pb-3 pl-(--row-start)">
        {onAdd && (
          <label
            {...handlers}
            className={clsx(dropzoneClass(dragging, locked), "min-h-64 flex-1 flex-col gap-2 py-8")}
          >
            {input}
            <PhotoIcon aria-hidden="true" className="size-10 text-zinc-400" />
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
              {t("evidenceDrop")}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{t("evidenceHint")}</span>
          </label>
        )}
        {invalid && (
          <p role="alert" className="text-danger-600 dark:text-danger-400 mt-1.5 text-xs">
            {invalid}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      {(onAdd || invalid) && (
        <Section.Right.Content className="pt-0" fullBleed={fullBleed}>
          {onAdd && (
            <label {...handlers} className={clsx(dropzoneClass(dragging, locked), "gap-3 py-5")}>
              {input}
              <PhotoIcon aria-hidden="true" className="size-7 shrink-0 text-zinc-400" />
              <span className="text-left">
                <span className="block text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  {t("evidenceDrop")}
                </span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                  {t("evidenceHint")}
                </span>
              </span>
            </label>
          )}
          {invalid && (
            <p role="alert" className="text-danger-600 dark:text-danger-400 mt-1.5 text-xs">
              {invalid}
            </p>
          )}
        </Section.Right.Content>
      )}
      {/* The thumbnails run the full width of the section, edge to edge, with no gutter. */}
      {items.length > 0 && (
        <ul
          className={clsx(
            fullBleed ? "ml-(--shell-rail)" : "px-(--gutter)",
            "grid grid-cols-3 gap-0.5 sm:grid-cols-2 xl:grid-cols-2",
          )}
        >
          {items.map((item) => {
            const thumb = (
              <div className="relative aspect-square overflow-hidden bg-zinc-100 dark:bg-white/5">
                {item.type.startsWith("image/") ? (
                  <FileView file={item} className="size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center">
                    {item.type.startsWith("video/") ? (
                      <FilmIcon aria-hidden="true" className="size-8 text-zinc-400" />
                    ) : (
                      <DocumentIcon aria-hidden="true" className="size-8 text-zinc-400" />
                    )}
                  </div>
                )}
                <p
                  className="absolute inset-x-0 bottom-0 truncate bg-linear-to-t from-zinc-950/70 to-transparent px-2 pt-4 pb-1.5 text-xs text-white"
                  title={item.name}
                >
                  {item.name}
                </p>
              </div>
            );
            return (
              <li key={item.key} className="relative min-w-0">
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="focus-visible:outline-brand-600 block hover:opacity-90 focus-visible:outline-2 focus-visible:-outline-offset-2"
                  >
                    {thumb}
                  </a>
                ) : (
                  thumb
                )}
                {item.onRemove && !locked && (
                  <button
                    type="button"
                    onClick={item.onRemove}
                    aria-label={`${tc("remove")} ${item.name}`}
                    className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-zinc-900/60 text-white hover:bg-zinc-900/80 focus-visible:outline-2 focus-visible:outline-white"
                  >
                    <XMarkIcon aria-hidden="true" className="size-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
