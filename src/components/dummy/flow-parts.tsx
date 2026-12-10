"use client";

import { CloseButton, Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { ArrowRightIcon, CheckCircleIcon, ChevronDownIcon } from "@heroicons/react/16/solid";
import {
  BanknotesIcon,
  DocumentTextIcon,
  ReceiptPercentIcon,
  ShoppingCartIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import {
  type Doc,
  type FlowState,
  STAGES,
  type Stage,
  VENDOR,
  docHref,
  stageHref,
  stageListHref,
  stageState,
} from "./dummy-data";

export const STAGE_ICON: Record<Stage, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  quotation: DocumentTextIcon,
  purchaseOrder: ShoppingCartIcon,
  goodsReceipt: TruckIcon,
  bill: ReceiptPercentIcon,
  payment: BanknotesIcon,
};

/** Background and text of an unselected segment, by the stage's progress. */
export const SEGMENT_TONE: Record<FlowState | "none", string> = {
  done: "bg-accent-50 text-accent-900 hover:bg-accent-100 dark:bg-accent-500/15 dark:text-accent-100 dark:hover:bg-accent-500/25",
  partial:
    "bg-brand-50 text-brand-900 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-100 dark:hover:bg-brand-500/25",
  open: "bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/15",
  none: "bg-zinc-50 text-zinc-400 hover:bg-zinc-100 dark:bg-white/5 dark:text-zinc-500 dark:hover:bg-white/10",
};

/** A tone without its hover colours, for a segment that is not a link. */
const withoutHover = (classes: string) =>
  classes
    .split(" ")
    .filter((c) => !c.includes("hover:"))
    .join(" ");

/*
 * Arrow segments: each points right, and every one but the first has a notch on its left that the
 * previous arrow's tip sits in. They overlap by the tip depth less a 3px gap, so a thin chevron of
 * the section's background separates them.
 */
export const ARROW_FIRST =
  "[clip-path:polygon(0_0,calc(100%_-_14px)_0,100%_50%,calc(100%_-_14px)_100%,0_100%)]";
export const ARROW_CLIP =
  "[clip-path:polygon(0_0,calc(100%_-_14px)_0,100%_50%,calc(100%_-_14px)_100%,0_100%,14px_50%)]";
export const ARROW = `-ml-[11px] ${ARROW_CLIP}`;

/** Done (check), part of the way (half-filled), open (empty ring), none (dashed ring), in the text colour. */
export function StageMark({ state }: { state: FlowState | "none" }) {
  if (state === "done") return <CheckCircleIcon aria-hidden="true" className="size-3.5" />;
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray={state === "none" ? "2.5 2" : undefined}
      />
      {state === "partial" && <path d="M8 2a6 6 0 0 1 0 12Z" fill="currentColor" />}
    </svg>
  );
}

/**
 * The stages as one row of joined arrow segments, in flow order: each stage is its own page. The
 * current page's stage is solid brand (`aria-current`); the others are coloured by progress, with
 * a mark and a word so colour is never the only cue. The anchor's stage says "This document".
 *
 * A segment with one document (or none) is a link. A segment with several (two orders on one
 * receipt, two bills on an order) opens a menu under it listing them, ending with the stage's list
 * page where one exists.
 */
export function FlowNav({
  anchor,
  byStage,
  current,
  compact = false,
  markAnchor = true,
}: {
  anchor: Doc;
  byStage: Record<Stage, Doc[]>;
  current: Stage;
  /** Inside a card (the PO page's header): card padding instead of the full-bleed row. */
  compact?: boolean;
  /** Say "This document" on the anchor's stage; off on pages that show another stage's list. */
  markAnchor?: boolean;
}) {
  const t = useTranslations("dummy");

  return (
    <nav aria-label={t("flowLabel")} className="overflow-x-auto">
      <ol
        className={clsx(
          "flex",
          compact
            ? "px-5 pt-1 pb-5"
            : "border-b border-zinc-200 py-3 pr-(--gutter) pl-(--row-start) dark:border-white/10",
        )}
      >
        {STAGES.map((stage, i) => {
          const docs = byStage[stage];
          const state = stageState(docs);
          const isCurrent = stage === current;
          const href = docs.length > 1 ? undefined : stageHref(stage, anchor, docs);
          const tone =
            href || docs.length > 1 ? SEGMENT_TONE[state] : withoutHover(SEGMENT_TONE[state]);
          const segment = clsx(
            "group flex w-full flex-col justify-center gap-0.5 py-2 text-left transition-colors focus:outline-none",
            i === 0 ? ["rounded-l-lg pr-7 pl-4", ARROW_FIRST] : ["pr-7 pl-8", ARROW_CLIP],
            isCurrent ? "bg-brand-600 dark:bg-brand-500 text-white" : tone,
          );
          const body = (
            <SegmentBody
              stage={stage}
              count={docs.length}
              state={state}
              isCurrent={isCurrent}
              isAnchor={markAnchor && stage === anchor.stage}
              menu={docs.length > 1}
            />
          );
          return (
            <li key={stage} className={clsx("flex min-w-fit flex-1", i > 0 && "-ml-[11px]")}>
              {docs.length > 1 ? (
                <Popover className="flex w-full">
                  <PopoverButton aria-current={isCurrent ? "page" : undefined} className={segment}>
                    {body}
                  </PopoverButton>
                  <StageMenu stage={stage} anchor={anchor} docs={docs} />
                </Popover>
              ) : href ? (
                <Link href={href} aria-current={isCurrent ? "page" : undefined} className={segment}>
                  {body}
                </Link>
              ) : (
                // Nothing to open: no document yet, or a kind with no page yet (quotations).
                <div
                  aria-current={isCurrent ? "page" : undefined}
                  className={clsx(segment, "cursor-default")}
                >
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A segment's two lines: icon, stage and count; then the anchor marker or the progress mark. */
function SegmentBody({
  stage,
  count,
  state,
  isCurrent,
  isAnchor,
  menu,
}: {
  stage: Stage;
  count: number;
  state: FlowState | "none";
  isCurrent: boolean;
  isAnchor: boolean;
  menu: boolean;
}) {
  const t = useTranslations("dummy");
  const Icon = STAGE_ICON[stage];
  return (
    <>
      {/* The clip hides an outline on the segment itself, so keyboard focus rings the label. */}
      <span className="flex items-center gap-2 rounded text-sm font-semibold whitespace-nowrap outline-offset-2 outline-current group-focus-visible:outline-2">
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {t(`stages.${stage}`)}
        <span
          className={clsx(
            "rounded-full px-1.5 text-[11px] leading-4 tabular-nums",
            isCurrent ? "bg-white/25" : "bg-black/5 dark:bg-white/10",
          )}
        >
          {count}
        </span>
        {menu && (
          <ChevronDownIcon
            aria-hidden="true"
            className="-ml-1 size-4 shrink-0 opacity-70 transition-transform group-data-open:rotate-180"
          />
        )}
      </span>
      <span
        className={clsx(
          "flex items-center gap-1.5 text-xs whitespace-nowrap",
          !isCurrent && "opacity-80",
        )}
      >
        {isAnchor ? (
          <>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            <span className="font-medium">{t("thisDocument")}</span>
          </>
        ) : (
          <>
            <StageMark state={state} />
            {t(`marks.${state}`)}
          </>
        )}
      </span>
    </>
  );
}

/**
 * The documents of one stage, under its segment: number and status, then date and amount. Each
 * row opens the document; the footer opens the stage's list page, where there is one.
 */
function StageMenu({ stage, anchor, docs }: { stage: Stage; anchor: Doc; docs: Doc[] }) {
  const t = useTranslations("dummy");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const list = stageListHref(stage, anchor);
  // A receipt opened from its order keeps the order in the breadcrumb trail.
  const hrefOf = (doc: Doc) => {
    const href = docHref(doc);
    return href && doc.stage === "goodsReceipt" && anchor.stage === "purchaseOrder"
      ? `${href}?po=${encodeURIComponent(anchor.id)}`
      : href;
  };
  const row = "block px-4 py-2";

  return (
    <PopoverPanel
      anchor={{ to: "bottom start", gap: 6 }}
      className="z-50 w-80 overflow-hidden rounded-xl bg-white text-sm shadow-lg ring-1 ring-zinc-950/10 dark:bg-zinc-900 dark:ring-white/10"
    >
      <p className="border-b border-zinc-200 px-4 py-2.5 text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400">
        {t("stageMenu.heading", { stage: t(`stages.${stage}`), count: docs.length })}
      </p>
      <ul className="max-h-80 overflow-y-auto py-1">
        {docs.map((doc) => {
          const href = hrefOf(doc);
          const content = (
            <>
              <span className="flex items-center justify-between gap-3">
                <span className="font-mono text-[13px] font-semibold text-zinc-900 dark:text-white">
                  {doc.id}
                </span>
                <Badge tone={doc.tone} dot>
                  {t(`statuses.${doc.status}` as Parameters<typeof t>[0])}
                </Badge>
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-3 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                <span>{formatDay(doc.date)}</span>
                <span>{formatMoney(doc.amount, VENDOR.currency)}</span>
              </span>
            </>
          );
          return (
            <li key={doc.id}>
              {href ? (
                <CloseButton
                  as={Link}
                  href={href}
                  className={clsx(
                    row,
                    "hover:bg-zinc-50 focus:outline-none data-focus:bg-zinc-50 dark:hover:bg-white/5 dark:data-focus:bg-white/5",
                  )}
                >
                  {content}
                </CloseButton>
              ) : (
                <div className={row}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
      {list && (
        <CloseButton
          as={Link}
          href={list}
          className="text-brand-700 dark:text-brand-300 flex items-center justify-between border-t border-zinc-200 px-4 py-2.5 text-[13px] font-medium hover:bg-zinc-50 focus:outline-none data-focus:bg-zinc-50 dark:border-white/10 dark:hover:bg-white/5 dark:data-focus:bg-white/5"
        >
          {t("stageMenu.openList")}
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </CloseButton>
      )}
    </PopoverPanel>
  );
}
