"use client";

// A document's attachments on its view page: read only. Files are looked at here (thumbnail,
// preview, download); adding, replacing, removing or re-filing them happens on the edit page.

import {
  ArrowDownTrayIcon,
  ArrowTopRightOnSquareIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DocumentTextIcon,
  EnvelopeIcon,
  FilmIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  PhotoIcon,
  PlayIcon,
  TableCellsIcon,
  XMarkIcon,
} from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useFormatDay } from "@/lib/format";
import { useSidePush } from "@/lib/use-side-push";
import { useCollapseSidebarWhile } from "@/lib/use-sidebar-collapsed";
import {
  ATTACHMENT_RULES,
  ATTACHMENTS,
  type Attachment,
  type AttachmentNeed,
  type AttachmentStage,
  type Doc,
} from "./dummy-data";
import { Card } from "./po-parts";

const PdfThumb = dynamic(() => import("./pdf-view").then((m) => m.PdfThumb), { ssr: false });
const PdfPages = dynamic(() => import("./pdf-view").then((m) => m.PdfPages), { ssr: false });

const extOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

type Look = "pdf" | "image" | "video" | "sheet" | "email" | "document";

/**
 * How a file shows: PDFs, browser images and videos (MP4, WebM: what every browser plays) preview
 * in the page; the rest get an icon.
 */
function lookOf(file: Attachment): Look {
  const ext = extOf(file.name);
  if (file.mime === "application/pdf" || ext === "pdf") return "pdf";
  if (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.mime)) return "image";
  if (["video/mp4", "video/webm"].includes(file.mime)) return "video";
  if (["xls", "xlsx"].includes(ext)) return "sheet";
  if (["eml", "msg"].includes(ext)) return "email";
  return "document";
}

const LOOK_ICON: Record<Look, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  pdf: DocumentTextIcon,
  image: PhotoIcon,
  video: FilmIcon,
  sheet: TableCellsIcon,
  email: EnvelopeIcon,
  document: DocumentTextIcon,
};

/** A video's length as "m:ss". */
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

function download(file: Attachment) {
  const a = document.createElement("a");
  a.href = file.url;
  a.download = file.name;
  a.click();
}

function useFileSize() {
  const format = useFormatter();
  return (bytes: number) =>
    bytes >= 1024 * 1024
      ? format.number(bytes / (1024 * 1024), {
          style: "unit",
          unit: "megabyte",
          maximumFractionDigits: 1,
        })
      : format.number(Math.max(1, Math.round(bytes / 1024)), { style: "unit", unit: "kilobyte" });
}

// ---------------------------------------------------------------------------------------------
// The card: the files as a bookshelf, then the kinds the order still lacks.
// ---------------------------------------------------------------------------------------------

/** Cover width on the shelf, in px; the cover is 112 x 158, A4 proportions. */
const COVER_W = 112;

/**
 * The order's files as a bookshelf: each one stands as a cover (page 1 of a PDF, the image, or
 * its type) on a shelf, with its name, kind and date as a caption under it. As many columns as
 * fit the card; each row's shelf runs the full width, books or not. A click on a cover opens
 * the file in the preview panel. Kinds the document needs but has no file for are listed at the
 * bottom, for information: they are added on the edit page.
 */
export function AttachmentsCard({
  files,
  stage,
  previewId,
  onPreview,
}: {
  files: Attachment[];
  /** The document type, which decides the kinds it is expected to have. */
  stage: AttachmentStage;
  previewId: string | null;
  onPreview: (id: string) => void;
}) {
  const t = useTranslations("dummy.attachments");
  const missing = ATTACHMENT_RULES[stage].filter(
    (rule) => rule.need !== "optional" && !files.some((f) => f.kind === rule.kind),
  );
  const requiredMissing = missing.filter((rule) => rule.need === "required").length;

  return (
    <Card
      title={t("title")}
      subtitle={
        requiredMissing > 0
          ? t("subtitleMissing", { count: files.length, missing: requiredMissing })
          : t("subtitle", { count: files.length })
      }
      bodyClassName=""
    >
      {files.length > 0 ? (
        // The shelves are the list's background, one per row, so a row's empty end still shows
        // its shelf: rows are a fixed 272px with a 24px gap, and the background repeats every
        // 296px: a light well down to the plank top (183px), the plank (5px), a soft shadow.
        <ul className="grid auto-rows-[272px] grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-y-6 bg-[linear-gradient(to_bottom,transparent_0,var(--well)_183px,var(--plank)_183px,var(--plank)_188px,var(--shade)_188px,transparent_197px)] bg-[length:100%_296px] bg-clip-content bg-repeat-y bg-origin-content px-5 pt-2 pb-5 [--plank:var(--color-zinc-300)] [--shade:rgb(0_0_0/0.07)] [--well:rgb(244_244_245/0.85)] dark:[--plank:var(--color-zinc-600)] dark:[--shade:rgb(0_0_0/0.3)] dark:[--well:rgb(255_255_255/0.04)]">
          {files.map((file) => (
            <FileTile
              key={file.id}
              file={file}
              active={file.id === previewId}
              onPreview={() => onPreview(file.id)}
            />
          ))}
        </ul>
      ) : (
        <p className="px-5 pb-4 text-sm text-zinc-500 dark:text-zinc-400">{t("empty")}</p>
      )}

      {missing.length > 0 && (
        <ul className="space-y-1 border-t border-zinc-200 px-5 py-2.5 text-[13px] dark:border-white/10">
          {missing.map((rule) => (
            <li key={rule.kind} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={clsx(
                  "size-2 shrink-0 rounded-full border-[1.5px]",
                  rule.need === "required"
                    ? "border-danger-500"
                    : "border-zinc-400 dark:border-zinc-500",
                )}
              />
              <span className="text-zinc-600 dark:text-zinc-300">
                {t.rich("missing", {
                  kind: t(`kinds.${rule.kind}.label`),
                  need: () => <NeedLabel need={rule.need} />,
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/**
 * A document's attachments: the card (for the page's main column) and, while a file is open, the
 * preview (render it after the page, outside its padding).
 */
export function useDocAttachments(doc: Doc) {
  const files = ATTACHMENTS[doc.id] ?? [];
  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewing = files.some((file) => file.id === previewId) ? previewId : null;
  const stage: AttachmentStage = doc.stage === "quotation" ? "purchaseOrder" : doc.stage;
  return {
    card: (
      <AttachmentsCard
        files={files}
        stage={stage}
        previewId={previewing}
        onPreview={setPreviewId}
      />
    ),
    preview: previewing && (
      <AttachmentPreview
        files={files}
        id={previewing}
        onSelect={setPreviewId}
        onClose={() => setPreviewId(null)}
      />
    ),
  };
}

function NeedLabel({ need }: { need: AttachmentNeed }) {
  const t = useTranslations("dummy.attachments");
  return (
    <span
      className={clsx(
        "font-medium",
        need === "required" ? "text-danger-700 dark:text-danger-400" : "text-zinc-500",
      )}
    >
      {t(`needs.${need}`)}
    </span>
  );
}

/**
 * A file's picture at `width` px: page 1 of a PDF, the image itself (whole, on white), a video's
 * still frame (with a play mark and its length on a cover), or its type's icon with the
 * extension, like a plain book cover.
 */
function Thumb({
  file,
  width,
  className,
}: {
  file: Attachment;
  width: number;
  className?: string;
}) {
  const look = lookOf(file);
  const Icon = LOOK_ICON[look];
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "grid shrink-0 place-items-center overflow-hidden bg-white ring-1 ring-zinc-950/10 dark:bg-zinc-800 dark:ring-white/10",
        className,
      )}
    >
      {look === "pdf" ? (
        <PdfThumb url={file.url} width={width} />
      ) : look === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element -- a sample file in public/, not optimisable
        <img src={file.url} alt="" className="size-full object-contain" />
      ) : look === "video" && file.poster ? (
        <span className="relative size-full bg-black">
          {/* eslint-disable-next-line @next/next/no-img-element -- a sample file in public/, not optimisable */}
          <img src={file.poster} alt="" className="size-full object-cover" />
          {width > 60 && (
            <>
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid size-10 place-items-center rounded-full bg-black/55 text-white ring-1 ring-white/40 backdrop-blur-sm">
                  <PlayIcon className="ml-0.5 size-5" />
                </span>
              </span>
              {file.duration !== undefined && (
                <span className="absolute right-1.5 bottom-1.5 rounded bg-black/70 px-1 text-[10px] font-semibold text-white tabular-nums">
                  {clock(file.duration)}
                </span>
              )}
            </>
          )}
        </span>
      ) : (
        <span className="flex flex-col items-center gap-1 text-zinc-400">
          <Icon className={width > 60 ? "size-8" : "size-5"} />
          {width > 60 && (
            <span className="text-[10px] font-semibold tracking-wide uppercase">
              {extOf(file.name)}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/**
 * One file on the shelf: its cover standing on a plank, the caption under it. The cover and
 * the name are one button that opens the preview; download appears on the cover's corner.
 */
function FileTile({
  file,
  active,
  onPreview,
}: {
  file: Attachment;
  active: boolean;
  onPreview: () => void;
}) {
  const t = useTranslations("dummy.attachments");
  const formatDay = useFormatDay();
  const size = useFileSize();

  return (
    <li className="group/tile relative flex min-h-0 flex-col overflow-hidden">
      <button
        type="button"
        onClick={onPreview}
        aria-current={active ? "true" : undefined}
        aria-label={t("open", { name: file.name })}
        className="peer flex flex-col text-left focus:outline-none"
      >
        {/* The cover stands on the shelf drawn behind the list: its foot is on the plank. */}
        <span className="flex h-[188px] items-end justify-center px-3 pb-[5px]">
          <Thumb
            file={file}
            width={COVER_W}
            className={clsx(
              "h-[158px] w-[112px] rounded-t-sm shadow-[0_6px_14px_-6px_rgb(0_0_0/0.35)] transition duration-150 group-hover/tile:-translate-y-1 group-hover/tile:shadow-[0_12px_20px_-8px_rgb(0_0_0/0.4)]",
              active
                ? "ring-brand-500 dark:ring-brand-400 -translate-y-1 ring-2"
                : "group-focus-within/tile:ring-brand-500 group-focus-within/tile:ring-2",
            )}
          />
        </span>
        <span className="mt-2 px-2">
          <span
            className={clsx(
              "line-clamp-2 text-[13px] leading-snug font-medium break-words",
              active
                ? "text-brand-700 dark:text-brand-300"
                : "group-hover/tile:text-brand-700 dark:group-hover/tile:text-brand-300 text-zinc-900 dark:text-white",
            )}
          >
            {file.name}
          </span>
        </span>
      </button>
      <p className="mt-0.5 px-2 text-[11px] text-zinc-500 dark:text-zinc-400">
        <span className="font-medium text-zinc-700 dark:text-zinc-300">
          {t(`kinds.${file.kind}.short`)}
        </span>
        {file.version && file.version > 1 && (
          <span className="ml-1 rounded bg-zinc-100 px-1 font-medium dark:bg-white/10">
            v{file.version}
          </span>
        )}
      </p>
      <p className="px-2 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
        {file.duration !== undefined
          ? t("tileMetaDuration", {
              duration: clock(file.duration),
              size: size(file.size),
              date: formatDay(file.at),
            })
          : t("tileMeta", { size: size(file.size), date: formatDay(file.at) })}
      </p>
      <button
        type="button"
        onClick={() => download(file)}
        aria-label={t("downloadFile", { name: file.name })}
        title={t("download")}
        className="focus-visible:ring-brand-500 absolute top-2 right-2 grid size-7 place-items-center rounded-md bg-white/90 text-zinc-600 opacity-0 shadow ring-1 ring-zinc-950/10 transition group-hover/tile:opacity-100 hover:text-zinc-900 focus:opacity-100 focus:outline-none focus-visible:ring-2 dark:bg-zinc-800/90 dark:text-zinc-300 dark:ring-white/10 dark:hover:text-white"
      >
        <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
      </button>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------
// The preview: a frosted panel beside the menu, in the same glass, pushing the page to the right.
// ---------------------------------------------------------------------------------------------

/**
 * How far the app's content moves right while the panel is open. The panel (`--preview-w`, its
 * 0.75rem outer gap included) starts 0.75rem inside the rail, and the page has its own `--gutter`;
 * taking both off leaves the page the same 0.75rem gap to the panel as the panel has to the menu.
 */
const PREVIEW_PUSH = "calc(var(--preview-w) - 0.75rem - var(--gutter))";

// The width the user dragged the panel to, remembered in the browser (`--preview-width`, see
// globals.css). Limits match `--preview-w`: 24rem to 60% of the window.
const WIDTH_KEY = "zerpto.preview-width";
const WIDTH_VAR = "--preview-width";
const MIN_REM = 24;
const MAX_FRACTION = 0.6;
const KEY_STEP = 24;

function remPx() {
  return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

function clampWidth(px: number) {
  const min = MIN_REM * remPx();
  return Math.min(Math.max(min, window.innerWidth * MAX_FRACTION), Math.max(min, px));
}

function applyWidth(px: number | null) {
  const root = document.documentElement.style;
  if (px === null) root.removeProperty(WIDTH_VAR);
  else root.setProperty(WIDTH_VAR, `${Math.round(px)}px`);
}

function saveWidth(px: number | null) {
  try {
    if (px === null) localStorage.removeItem(WIDTH_KEY);
    else localStorage.setItem(WIDTH_KEY, String(Math.round(px)));
  } catch {
    // Storage blocked: the width still applies until the page reloads.
  }
}

function savedWidth() {
  try {
    const value = Number(localStorage.getItem(WIDTH_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/**
 * The panel's resizable right edge: drag it, or focus it and use ← → Home End; double-click goes
 * back to the default width. `resizing` is true while a drag is on.
 */
function usePreviewWidth(panel: React.RefObject<HTMLElement | null>) {
  const [resizing, setResizing] = useState(false);
  const [now, setNow] = useState<number | null>(null);

  // Restore the width chosen last time (the panel opens at the default until then).
  useEffect(() => {
    const saved = savedWidth();
    if (saved) applyWidth(clampWidth(saved));
  }, []);

  const measure = () => panel.current?.getBoundingClientRect().width ?? 0;

  function commit(px: number | null) {
    const next = px === null ? null : clampWidth(px);
    applyWidth(next);
    saveWidth(next);
    setNow(next === null ? null : Math.round(next));
  }

  function onPointerDown(event: React.PointerEvent<HTMLElement>) {
    const el = panel.current;
    if (!el) return;
    event.preventDefault();
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const left = el.getBoundingClientRect().left;
    const root = document.documentElement;
    root.dataset.panelResizing = "";
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    setResizing(true);
    let latest = measure();

    function onMove(move: PointerEvent) {
      latest = clampWidth(move.clientX - left);
      applyWidth(latest);
    }
    function onEnd() {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onEnd);
      handle.removeEventListener("pointercancel", onEnd);
      delete root.dataset.panelResizing;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      commit(latest);
      setResizing(false);
    }
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onEnd);
    handle.addEventListener("pointercancel", onEnd);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    const current = measure();
    if (event.key === "ArrowRight") commit(current + KEY_STEP);
    else if (event.key === "ArrowLeft") commit(current - KEY_STEP);
    else if (event.key === "Home") commit(0);
    else if (event.key === "End") commit(Infinity);
    else return;
    // Not the panel's own ← → (previous and next file).
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    resizing,
    handle: {
      onPointerDown,
      onKeyDown,
      onDoubleClick: () => commit(null),
      "aria-valuenow": now ?? undefined,
    },
  };
}

/** Width of an element, kept up to date. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Zoom steps for the buttons and keys; 1 is the file fitted to the panel's width. */
const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const ZOOM_MIN = ZOOM_STEPS[0];
const ZOOM_MAX = ZOOM_STEPS[ZOOM_STEPS.length - 1];

/**
 * Zoom for the file in `body`, relative to fitting its width. Back to fit when another file opens.
 * Zooming keeps the point under the pointer (wheel) or the middle of the view (buttons, keys) in
 * place. Ctrl/⌘ + wheel or a trackpad pinch over the file zooms smoothly.
 */
function useZoom(body: React.RefObject<HTMLDivElement | null>, fileKey: string) {
  const [state, setState] = useState({ key: fileKey, zoom: 1 });
  const zoom = state.key === fileKey ? state.zoom : 1;
  // Where to keep still while the content grows or shrinks: a point in the view, and where it
  // was in the content (as a share of the content's size).
  const anchor = useRef<{ x: number; y: number; fx: number; fy: number } | null>(null);

  const zoomTo = useCallback(
    (next: number, point?: { x: number; y: number }) => {
      const el = body.current;
      if (el) {
        const x = point?.x ?? el.clientWidth / 2;
        const y = point?.y ?? el.clientHeight / 2;
        anchor.current = {
          x,
          y,
          fx: (el.scrollLeft + x) / el.scrollWidth,
          fy: (el.scrollTop + y) / el.scrollHeight,
        };
      }
      const clamped = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(next * 100) / 100));
      setState({ key: fileKey, zoom: clamped });
    },
    [body, fileKey],
  );

  // Put the anchor back once the content has its new size. PDF pages take a frame or two to
  // redraw, so try again on the next frames.
  useLayoutEffect(() => {
    const el = body.current;
    const at = anchor.current;
    if (!el || !at) return;
    const place = () => {
      el.scrollLeft = at.fx * el.scrollWidth - at.x;
      el.scrollTop = at.fy * el.scrollHeight - at.y;
    };
    place();
    let frames = 0;
    let raf = requestAnimationFrame(function again() {
      place();
      if (++frames < 6) raf = requestAnimationFrame(again);
      else anchor.current = null;
    });
    return () => cancelAnimationFrame(raf);
  }, [zoom, body]);

  // Ctrl/⌘ + wheel (a trackpad pinch sends the same) zooms the file, not the browser page.
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomTo(zoom * Math.exp(-event.deltaY * 0.01), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [body, zoom, zoomTo]);

  return {
    zoom,
    zoomIn: () => zoomTo(ZOOM_STEPS.find((step) => step > zoom + 0.001) ?? ZOOM_MAX),
    zoomOut: () => zoomTo(ZOOM_STEPS.findLast((step) => step < zoom - 0.001) ?? ZOOM_MIN),
    fit: () => zoomTo(1),
  };
}

/**
 * One file at a time: PDFs page by page (text selectable), images whole, videos in a player,
 * other types as a card to download. ← → (or the arrows in the header) step through the order's files; Esc closes.
 * Not a dialog: the page stays usable beside it. While open, the menu is folded to its icon rail.
 */
export function AttachmentPreview({
  files,
  id,
  onSelect,
  onClose,
}: {
  files: Attachment[];
  id: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("dummy.attachments");
  const formatDay = useFormatDay();
  const size = useFileSize();
  const index = files.findIndex((f) => f.id === id);
  const file = files[index];
  const panel = useRef<HTMLElement>(null);
  const [body, width] = useWidth<HTMLDivElement>();
  const resize = usePreviewWidth(panel);
  // While the edge is dragged the PDF keeps its width (re-rendering every page at every pixel is
  // slow); it redraws at the new width on release.
  const [heldWidth, setHeldWidth] = useState<number | null>(null);
  if (resize.resizing && heldWidth === null) setHeldWidth(width);
  if (!resize.resizing && heldWidth !== null) setHeldWidth(null);
  const pdfWidth = heldWidth ?? width;
  const zoom = useZoom(body, file?.url ?? "");
  const { zoomIn, zoomOut, fit } = zoom;
  // An image fits at its own size or the panel's width, whichever is smaller; zoom scales that.
  const [natural, setNatural] = useState<{ url: string; width: number } | null>(null);
  const imageFit = natural && natural.url === file?.url ? Math.min(natural.width, pdfWidth) : null;
  // The menu folds to its icon rail while a file is open, to give the preview the room; it comes
  // back as it was when the preview closes.
  useCollapseSidebarWhile(true);
  // The breadcrumbs, banners and page move right of the panel (the shell's `--side-push`).
  useSidePush(PREVIEW_PUSH);

  const step = useCallback(
    (by: number) => {
      const next = files[(index + by + files.length) % files.length];
      if (next) onSelect(next.id);
    },
    [files, index, onSelect],
  );

  // Esc closes from anywhere; the arrows step only while focus is in the panel, so they never
  // take over the page's own keys.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      const inside = panel.current?.contains(document.activeElement);
      // On a focused video the arrows seek, as in any player; they don't change the file.
      const onMedia = document.activeElement instanceof HTMLMediaElement;
      if (inside && !onMedia && event.key === "ArrowRight") step(1);
      if (inside && !onMedia && event.key === "ArrowLeft") step(-1);
      // Ctrl/⌘ + − = 0 zoom the file instead of the browser page while the panel has focus.
      if (inside && (event.ctrlKey || event.metaKey)) {
        const action =
          event.key === "+" || event.key === "="
            ? zoomIn
            : event.key === "-"
              ? zoomOut
              : event.key === "0"
                ? fit
                : null;
        if (action) {
          event.preventDefault();
          action();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, step, zoomIn, zoomOut, fit]);

  // Focus moves to the panel when it opens, so the arrows work right away.
  useEffect(() => {
    panel.current?.focus();
  }, []);

  if (!file) return null;
  const look = lookOf(file);
  const iconButton =
    "grid size-8 place-items-center rounded-lg text-zinc-600 hover:bg-zinc-950/5 hover:text-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white";

  return (
    <aside
      ref={panel}
      tabIndex={-1}
      aria-label={t("previewOf", { name: file.name })}
      className="fixed inset-0 z-50 flex focus:outline-none lg:inset-y-0 lg:right-auto lg:left-[calc(var(--shell-rail)_-_0.75rem)] lg:z-30 lg:w-(--preview-w) lg:p-3"
    >
      {/* The right edge, in the gap beside the glass: drag to resize, double-click to reset. */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("resize")}
        tabIndex={0}
        {...resize.handle}
        className="group/edge absolute inset-y-3 right-0 hidden w-3 cursor-col-resize touch-none justify-center focus:outline-none lg:flex"
      >
        <span
          aria-hidden="true"
          className={clsx(
            "group-hover/edge:bg-brand-500/40 group-focus-visible/edge:bg-brand-500/50 w-1 rounded-full transition-colors",
            resize.resizing && "bg-brand-500/50",
          )}
        />
        <span
          aria-hidden="true"
          className="absolute top-1/2 h-10 w-1 -translate-y-1/2 rounded-full bg-zinc-400/60 transition-opacity group-hover/edge:opacity-0 dark:bg-zinc-500/60"
        />
      </div>
      {/* The same glass as the menu: the page shows through, lightly blurred. Opaque on phones. */}
      <div className="flex min-w-0 grow flex-col overflow-hidden bg-zinc-50 shadow-xl lg:rounded-lg lg:border lg:border-zinc-200 lg:bg-zinc-50/30 lg:backdrop-blur-md dark:bg-zinc-900 dark:shadow-black/40 lg:dark:border-white/10 lg:dark:bg-zinc-900/30">
        <div className="relative z-10 flex items-center gap-3 border-b border-zinc-950/5 bg-zinc-50/60 px-4 py-3 backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/40">
          <Thumb file={file} width={32} className="h-10 w-8 rounded" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
              {file.name}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {t("previewMeta", {
                kind: t(`kinds.${file.kind}.label`),
                size: size(file.size),
                by: file.by,
                date: formatDay(file.at),
              })}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <span className="mr-1 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {t("position", { index: index + 1, count: files.length })}
            </span>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={t("previous")}
              className={iconButton}
            >
              <ChevronLeftIcon aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={t("next")}
              className={iconButton}
            >
              <ChevronRightIcon aria-hidden="true" className="size-5" />
            </button>
            <a
              href={file.url}
              target="_blank"
              rel="noreferrer"
              aria-label={t("openNewTab")}
              title={t("openNewTab")}
              className={iconButton}
            >
              <ArrowTopRightOnSquareIcon aria-hidden="true" className="size-4" />
            </a>
            <button
              type="button"
              onClick={() => download(file)}
              aria-label={t("download")}
              title={t("download")}
              className={iconButton}
            >
              <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
            </button>
            <button type="button" onClick={onClose} aria-label={t("close")} className={iconButton}>
              <XMarkIcon aria-hidden="true" className="size-5" />
            </button>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div ref={body} className="min-h-0 flex-1 overflow-auto px-3 pt-4 pb-16">
            {look === "video" ? (
              // Plays in the panel: as wide as the panel, or, for a portrait video, as tall as the
              // view; no zoom (the player has full screen).
              <video
                key={file.url}
                src={file.url}
                poster={file.poster}
                controls
                playsInline
                preload="metadata"
                className="mx-auto block max-h-[calc(100dvh-11rem)] w-auto max-w-full rounded-sm bg-black shadow-md ring-1 ring-zinc-950/10"
              />
            ) : (
              // As wide as the zoomed file, at least the view: centred when smaller, scrollable to
              // both edges when larger.
              <div className="w-max min-w-full">
                {look === "pdf" ? (
                  pdfWidth > 0 && (
                    <PdfPages
                      key={file.url}
                      url={file.url}
                      width={Math.round(Math.min(pdfWidth, 900) * zoom.zoom)}
                      pageLabel={(page, pages) => t("page", { page, pages })}
                      loading={
                        <p className="py-10 text-center text-sm text-zinc-500">{t("loading")}</p>
                      }
                      error={<NoPreview file={file} reason={t("unreadable")} />}
                    />
                  )
                ) : look === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a sample file in public/, not optimisable
                  <img
                    src={file.url}
                    alt={file.name}
                    onLoad={(event) =>
                      setNatural({ url: file.url, width: event.currentTarget.naturalWidth })
                    }
                    style={imageFit ? { width: Math.round(imageFit * zoom.zoom) } : undefined}
                    className={clsx(
                      "mx-auto rounded-sm bg-white shadow-md ring-1 ring-zinc-950/10",
                      imageFit ? "max-w-none" : "max-w-full",
                    )}
                  />
                ) : (
                  <NoPreview
                    file={file}
                    reason={t(`noPreview.${look as "sheet" | "email" | "document"}`)}
                  />
                )}
              </div>
            )}
          </div>
          {(look === "pdf" || look === "image") && <ZoomBar {...zoom} />}
        </div>
      </div>
    </aside>
  );
}

/** The zoom controls, floating over the bottom of the file: out, the level (click: fit), in. */
function ZoomBar({
  zoom,
  zoomIn,
  zoomOut,
  fit,
}: {
  zoom: number;
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
}) {
  const t = useTranslations("dummy.attachments");
  const format = useFormatter();
  const percent = format.number(zoom, { style: "percent", maximumFractionDigits: 0 });
  const button =
    "grid size-8 place-items-center rounded-full text-zinc-600 hover:bg-zinc-950/5 hover:text-zinc-900 disabled:opacity-40 disabled:hover:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white";

  return (
    <div
      role="toolbar"
      aria-label={t("zoom")}
      className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full bg-white/80 p-1 shadow-lg ring-1 ring-zinc-950/10 backdrop-blur-md dark:bg-zinc-800/80 dark:ring-white/10"
    >
      <button
        type="button"
        onClick={zoomOut}
        disabled={zoom <= ZOOM_MIN}
        aria-label={t("zoomOut")}
        title={t("zoomOut")}
        className={button}
      >
        <MagnifyingGlassMinusIcon aria-hidden="true" className="size-4" />
      </button>
      <button
        type="button"
        onClick={fit}
        aria-label={t("zoomFit", { percent })}
        title={t("zoomFitHint")}
        className="focus-visible:ring-brand-500 h-8 min-w-14 rounded-full px-2 text-xs font-medium text-zinc-700 tabular-nums hover:bg-zinc-950/5 focus:outline-none focus-visible:ring-2 dark:text-zinc-200 dark:hover:bg-white/10"
      >
        {percent}
      </button>
      <button
        type="button"
        onClick={zoomIn}
        disabled={zoom >= ZOOM_MAX}
        aria-label={t("zoomIn")}
        title={t("zoomIn")}
        className={button}
      >
        <MagnifyingGlassPlusIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/** For a type the browser can't show: what it is, why, and a download button. */
function NoPreview({ file, reason }: { file: Attachment; reason: string }) {
  const t = useTranslations("dummy.attachments");
  const Icon = LOOK_ICON[lookOf(file)];
  return (
    <div className="mx-auto mt-10 flex max-w-sm flex-col items-center gap-3 rounded-xl bg-white/70 px-6 py-8 text-center ring-1 ring-zinc-950/10 dark:bg-white/5 dark:ring-white/10">
      <Icon aria-hidden="true" className="size-10 text-zinc-400" />
      <p className="text-sm font-medium break-all text-zinc-900 dark:text-white">{file.name}</p>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{reason}</p>
      <Button size="sm" variant="secondary" onClick={() => download(file)}>
        <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
        {t("download")}
      </Button>
    </div>
  );
}
