"use client";

// Shared by the dummy document pages (PO, GR): the header card, the slim bar that follows the
// page, the side panel and a few helpers on the sample data.

import { DocumentDuplicateIcon, PrinterIcon, XCircleIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RowMenu } from "@/components/ui/row-menu";
import {
  BY_ID,
  DOCS,
  type Doc,
  type Line,
  STAGES,
  type Stage,
  billsOf,
  docHref,
  paymentsOf,
  relatedTo,
} from "./dummy-data";
import { Card } from "./po-parts";
import { TextLink } from "@/components/ui/text-link";

/** The documents linked to `doc`, by stage; its own stage holds only itself. */
export function byStageOf(doc: Doc) {
  const related = relatedTo(doc);
  return Object.fromEntries(
    STAGES.map((stage) => [
      stage,
      stage === doc.stage
        ? [doc]
        : DOCS.filter((other) => other.stage === stage && related.has(other.id)),
    ]),
  ) as Record<Stage, Doc[]>;
}

export const money0 = (doc: Doc, key: string) =>
  new Decimal(doc.facts.find((fact) => fact.key === key)?.money ?? "0");

/**
 * Quantity of `item` across the given documents' lines that belong to purchase order `po`. A
 * receipt or bill can cover several orders, and two orders can buy the same item, so lines are
 * matched by order as well as by item.
 */
export const qtyIn = (docs: Doc[], item: string, po: string) =>
  docs
    .flatMap((doc) => doc.lines)
    .filter((line) => line.item === item && line.po === po)
    .reduce((sum, line) => sum.plus(line.qty ?? "0"), new Decimal(0));

/** The part of a receipt (or bill) that belongs to purchase order `po`: its lines, value and units. */
export function partFor(doc: Doc, po: string) {
  const lines = doc.lines.filter((line) => line.po === po);
  return {
    lines,
    amount: lines.reduce((sum, line) => sum.plus(line.amount), new Decimal(0)),
    units: lines.reduce((sum, line) => sum.plus(line.qty ?? "0"), new Decimal(0)),
  };
}

/** What the payments allocated to a bill add up to. */
export const paidOn = (bill: Doc) =>
  paymentsOf(bill).reduce((sum, { amount }) => sum.plus(amount), new Decimal(0));

/**
 * What has been paid towards a purchase order. Payments settle bills, not items, so a bill that
 * covers several orders passes its payments on in proportion to each order's share of its lines
 * (charges without an order, such as freight, belong to none).
 */
export function paidForOrder(po: Doc, bills: Doc[]) {
  return bills
    .reduce((sum, bill) => {
      const subtotal = bill.lines.reduce((s, line) => s.plus(line.amount), new Decimal(0));
      const share = bill.lines
        .filter((line) => line.po === po.id)
        .reduce((s, line) => s.plus(line.amount), new Decimal(0));
      return subtotal.isZero() ? sum : sum.plus(paidOn(bill).times(share).dividedBy(subtotal));
    }, new Decimal(0))
    .toDecimalPlaces(0);
}

export type BilledState = "billed" | "partiallyBilled" | "notBilled";

/**
 * How far a receipt has been billed: its bills, the value of its lines they cover (at the
 * receipt's prices, so it compares with the receipt's value) and whether that is all of it.
 */
export function billingOf(gr: Doc) {
  const bills = billsOf(gr);
  const billLines = bills.flatMap((bill) => bill.lines).filter((line) => line.gr === gr.id);
  let covered = new Decimal(0);
  let complete = true;
  for (const line of gr.lines) {
    const qty = new Decimal(line.qty ?? "0");
    const billed = billLines
      .filter((l) => l.item === line.item && l.po === line.po)
      .reduce((sum, l) => sum.plus(l.qty ?? "0"), new Decimal(0));
    covered = covered.plus(Decimal.min(billed, qty).times(line.price ?? "0"));
    if (billed.lessThan(qty)) complete = false;
  }
  const state: BilledState =
    bills.length === 0 ? "notBilled" : complete ? "billed" : "partiallyBilled";
  return { bills, covered, state };
}

/** The purchase orders a receipt (or bill) covers, in the order it lists them. */
export const ordersOf = (doc: Doc) =>
  doc.from.map((id) => BY_ID.get(id)).filter((d): d is Doc => d?.stage === "purchaseOrder");

export const ratio = (part: Decimal, whole: Decimal) =>
  whole.isZero() ? 0 : part.dividedBy(whole).toNumber();

/** True once `ref`'s element has scrolled up out of view (under a 64px band at the top). */
export function useScrolledPast<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting), {
      rootMargin: "-64px 0px 0px 0px",
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, past] as const;
}

type IconType = React.ComponentType<React.SVGProps<SVGSVGElement>>;

/** The next step as the page's one primary button (inert in the dummy). */
export function PrimaryAction({ icon: Icon, label }: { icon: IconType; label: string }) {
  return (
    <Button>
      <Icon aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}

/**
 * The document's header: kind, number, pills and actions; the vendor line; the flow bar; the
 * figures (laid out by the card's own width, so they fit beside an open preview too). Print and the "⋯" menu (duplicate, cancel) are the same on every document.
 */
export function DocHeaderCard({
  icon: Icon,
  kind,
  title,
  pills,
  action,
  tools,
  cancelLabel,
  vendor,
  figures,
  flow,
}: {
  icon: IconType;
  kind: string;
  title: string;
  pills: React.ReactNode;
  action?: React.ReactNode;
  /** Secondary buttons of this kind of document, before Print (the PO's Download PDF). */
  tools?: React.ReactNode;
  cancelLabel: string;
  vendor?: React.ReactNode;
  figures?: React.ReactNode;
  flow: React.ReactNode;
}) {
  const t = useTranslations("dummy.po");
  return (
    <Card className="@container" bodyClassName="">
      <div className="flex flex-col gap-4 px-5 pt-5 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30 grid size-10 shrink-0 place-items-center rounded-lg ring-1 ring-inset">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{kind}</p>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  {title}
                </h1>
                {pills}
                <Badge>{t("sampleData")}</Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {action}
            {tools}
            <Button variant="secondary">
              <PrinterIcon aria-hidden="true" className="size-4" />
              {t("actions.print")}
            </Button>
            <RowMenu
              label={t("actions.more")}
              items={[
                {
                  label: t("actions.duplicate"),
                  icon: DocumentDuplicateIcon,
                  onClick: () => {},
                  view: true,
                },
                {
                  label: cancelLabel,
                  icon: XCircleIcon,
                  onClick: () => {},
                  tone: "danger",
                  view: true,
                },
              ]}
            />
          </div>
        </div>
        {vendor}
      </div>

      {/* The flow first: it is the same on every document of the chain, so it stays put while
      the figures below it change from one document to the next. */}
      <div className="border-t border-zinc-200 pt-4 dark:border-white/10">{flow}</div>

      {figures && (
        <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-zinc-200 px-5 py-4 @lg:grid-cols-2 @4xl:grid-cols-4 dark:border-white/10">
          {figures}
        </div>
      )}
    </Card>
  );
}

/** A slim bar at the top once the header is out of view: what this is and the next step. */
export function StickyDocBar({
  visible,
  icon: Icon,
  title,
  pills,
  action,
}: {
  visible: boolean;
  icon: IconType;
  title: string;
  pills: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    // Flush with the top of the window, a little wider than the cards below it (it reads as a
    // tab hanging from the top edge): square top, rounded bottom corners. A fixed h-14, so
    // table heads can stick right under it (`top-14`).
    <div className="sticky top-0 z-30 -mx-2 h-0">
      <div
        aria-hidden={!visible}
        inert={!visible}
        className={clsx(
          "flex h-14 items-center gap-3 rounded-b-xl border-x border-b border-zinc-950/10 bg-white/90 px-6 shadow-lg backdrop-blur transition duration-200 dark:border-white/10 dark:bg-zinc-900/90",
          visible ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0",
        )}
      >
        <Icon aria-hidden="true" className="text-brand-600 dark:text-brand-400 size-5 shrink-0" />
        <span className="font-semibold text-zinc-900 dark:text-white">{title}</span>
        <span className="hidden items-center gap-2 sm:flex">{pills}</span>
        <span className="ml-auto">{action}</span>
      </div>
    </div>
  );
}

export const panelTitle =
  "text-[11px] font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400";

/** One calm side panel: sections split by thin dividers, or in two columns when it is wide. */
export function SidePanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card title={title} bodyClassName="@container/panel">
      {/* In the side column: one section under the other. Full width (under the main cards):
      the sections side by side, two to a row. */}
      <div className="divide-y divide-zinc-200 @xl/panel:grid @xl/panel:grid-cols-2 @xl/panel:gap-x-10 @xl/panel:gap-y-6 @xl/panel:divide-y-0 @xl/panel:pb-5 dark:divide-white/10">
        {children}
      </div>
    </Card>
  );
}

export function PanelSection({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="px-5 py-4 first:pt-0 @xl/panel:py-0">
      <div className="flex items-center justify-between gap-3">
        <h3 className={panelTitle}>{title}</h3>
        {actions}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/** Label on the left, value on the right, one per line. */
export function FactRows({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="space-y-1.5 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
          <dd className="text-right font-medium text-zinc-900 dark:text-white">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Moves elements from where they were to where they are now (FLIP), fading them in, when the
 * body switches between two columns and one. The switch itself is a CSS container query; this
 * only animates it. Skipped when the user prefers reduced motion.
 */
function useRelayoutAnimation(
  box: React.RefObject<HTMLElement | null>,
  movers: React.RefObject<HTMLElement | null>[],
  breakpointRem: number,
) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const rects = () => movers.map((m) => m.current?.getBoundingClientRect());
    let stacked: boolean | null = null;
    let last = rects();

    const observer = new ResizeObserver(([entry]) => {
      const now = entry.contentRect.width < breakpointRem * rem();
      const after = rects();
      if (stacked !== null && now !== stacked && !reduce.matches) {
        movers.forEach((mover, i) => {
          const from = last[i];
          const to = after[i];
          if (!mover.current || !from || !to) return;
          mover.current.animate(
            [
              {
                transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)`,
                opacity: 0.35,
              },
              { transform: "none", opacity: 1 },
            ],
            { duration: 380, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
          );
        });
      }
      stacked = now;
      last = after;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [box, movers, breakpointRem]);
}

/** Width at which the body has room for the side column (Tailwind's `@5xl`). */
const TWO_COLUMNS_REM = 64;

/**
 * The body: the main cards, the side panel, and what comes after (activity). By its own width,
 * not the window's, so an open preview beside it is taken into account:
 * - 64rem and up: two columns; the side panel stays in view on the right.
 * - narrower: one column; the side panel moves under the main cards, before `after`, so the
 *   item lines keep their width. The move is animated.
 */
export function DocBody({
  main,
  aside,
  after,
}: {
  main: React.ReactNode;
  aside: React.ReactNode;
  after?: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLElement>(null);
  const rest = useRef<HTMLDivElement>(null);
  const [movers] = useState(() => [side, rest]);
  useRelayoutAnimation(box, movers, TWO_COLUMNS_REM);

  return (
    <div ref={box} className="@container mt-4">
      {/* One column: a flex column ordered main, side, after. Two columns: a grid whose second
      row is flexible, so a tall side panel never opens a gap between main and after. */}
      <div className="flex flex-col gap-4 @5xl:grid @5xl:grid-cols-[minmax(0,1fr)_22rem] @5xl:grid-rows-[auto_1fr]">
        <div className="order-1 flex min-w-0 flex-col gap-4 @5xl:col-start-1 @5xl:row-start-1">
          {main}
        </div>
        <aside
          ref={side}
          className="order-2 min-w-0 @5xl:sticky @5xl:top-20 @5xl:col-start-2 @5xl:row-span-2 @5xl:row-start-1 @5xl:self-start"
        >
          {aside}
        </aside>
        {after && (
          <div
            ref={rest}
            className="order-3 flex min-w-0 flex-col gap-4 @5xl:col-start-1 @5xl:row-start-2 @5xl:self-start"
          >
            {after}
          </div>
        )}
      </div>
    </div>
  );
}

/** Small uppercase heading inside a card's band (notes, warehouse notes). */
export function BandHeading({ children }: { children: React.ReactNode }) {
  return <h3 className={panelTitle}>{children}</h3>;
}

/**
 * A document's number, linking to its page; plain text for a kind with no page yet (quotations).
 * `query` is added to the link, such as `?po=…` to keep the order in a receipt's breadcrumbs.
 */
export function DocLink({
  doc,
  query = "",
  className,
  children,
}: {
  doc: Doc;
  query?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const href = docHref(doc);
  if (!href) return <span className={className}>{children ?? doc.id}</span>;
  return (
    <TextLink href={`${href}${query}`} className={className}>
      {children ?? doc.id}
    </TextLink>
  );
}

/**
 * Line tables on the document pages (order, receipt, bill and payment lines): one compact line per
 * row, every value in its own column (CLAUDE.md rule 15), heads that stay under the floating
 * header (`StickyDocBar`, h-14) while a long list scrolls. They follow the card's width, not the
 * window's: put `body` on the card's body, then show the table (`wrap`) when there is room and
 * the stacked list (`list`) when not. Cells use `table-fixed` widths, so long text is cut
 * (`truncate`), never wrapped.
 */
export const lineTable = {
  body: "@container/lines",
  /**
   * The table, shown from a card width: `2xl` for a few columns, `3xl` and `4xl` for more. Pair
   * it with the `list` of the same size.
   */
  wrap: {
    "2xl": "hidden overflow-x-clip @2xl/lines:block",
    "3xl": "hidden overflow-x-clip @3xl/lines:block",
    "4xl": "hidden overflow-x-clip @4xl/lines:block",
  },
  /** The stacked list, for cards narrower than the table's size. */
  list: {
    "2xl":
      "divide-y divide-zinc-100 border-t border-zinc-200 @2xl/lines:hidden dark:divide-white/5 dark:border-white/10",
    "3xl":
      "divide-y divide-zinc-100 border-t border-zinc-200 @3xl/lines:hidden dark:divide-white/5 dark:border-white/10",
    "4xl":
      "divide-y divide-zinc-100 border-t border-zinc-200 @4xl/lines:hidden dark:divide-white/5 dark:border-white/10",
  },
  table: "w-full table-fixed border-collapse text-[13px]",
  th: "sticky top-14 z-10 bg-zinc-50 py-2 pr-3 text-left text-[11px] font-semibold tracking-wide whitespace-nowrap text-zinc-500 uppercase shadow-[inset_0_-1px_0_var(--color-zinc-200)] dark:bg-zinc-900 dark:text-zinc-400 dark:shadow-[inset_0_-1px_0_rgb(255_255_255/0.1)]",
  /** The first column (#): the card's 1.25rem inset. */
  first: "w-12 pr-2 pl-5",
  /** The last column: the card's inset on the right. */
  last: "pr-5",
  td: "py-1.5 pr-3",
  row: "border-b border-zinc-100 last:border-b-0 hover:bg-zinc-50/70 dark:border-white/5 dark:hover:bg-white/[0.03]",
  /** One entry of the stacked list. */
  item: "px-5 py-2 text-[13px]",
  /** The figure to read in a row (this receipt, this payment): a small tinted chip, one line high. */
  chip: "bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-100 dark:ring-brand-500/30 inline-block rounded px-1.5 leading-5 font-semibold whitespace-nowrap tabular-nums ring-1 ring-inset",
};

/**
 * The heads of the item's columns: the name, and the code when `code` is given (shown only when the
 * card is wide; see `LineItemCells`). Takes the heading texts.
 */
export function LineItemHeads({ item, code }: { item: string; code?: string }) {
  return (
    <>
      <th scope="col" className={lineTable.th}>
        {item}
      </th>
      {code && (
        <th scope="col" className={clsx(lineTable.th, "hidden w-32 @4xl/lines:table-cell")}>
          {code}
        </th>
      )}
    </>
  );
}

/**
 * An item on one line, cut with "…" when narrow (the full name on hover). When the card is wide
 * the code has its own column; narrower (or with `codeColumn` off, for tables with many columns),
 * it follows the name, muted. Pair with `LineItemHeads`, giving it `code` only with the column.
 */
export function LineItemCells({ line, codeColumn = true }: { line: Line; codeColumn?: boolean }) {
  return (
    <>
      <td className={clsx(lineTable.td, "truncate")} title={`${line.description} · ${line.item}`}>
        <span className="font-medium text-zinc-900 dark:text-white">{line.description}</span>
        <span
          className={clsx(
            "ml-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400",
            codeColumn && "@4xl/lines:hidden",
          )}
        >
          {line.item}
        </span>
      </td>
      {codeColumn && (
        <td
          className={clsx(
            lineTable.td,
            "hidden truncate font-mono text-[11px] text-zinc-500 @4xl/lines:table-cell dark:text-zinc-400",
          )}
        >
          {line.item}
        </td>
      )}
    </>
  );
}
