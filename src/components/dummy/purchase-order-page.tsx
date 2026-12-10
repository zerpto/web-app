"use client";

import {
  BanknotesIcon,
  DocumentArrowDownIcon,
  DocumentPlusIcon,
  PencilSquareIcon,
  TruckIcon,
} from "@heroicons/react/20/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { PageContainer } from "@/components/ui/page";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocAttachments } from "./attachments";
import { RecentActivityCard } from "./audit-log";
import {
  BandHeading,
  DocLink,
  DocBody,
  DocHeaderCard,
  FactRows,
  LineItemCells,
  LineItemHeads,
  PanelSection,
  PrimaryAction,
  SidePanel,
  StickyDocBar,
  byStageOf,
  lineTable,
  money0,
  paidForOrder,
  qtyIn,
  ratio,
  useScrolledPast,
} from "./doc-page";
import {
  AUDIT_LOG,
  BY_ID,
  type Doc,
  type Line,
  PO_DETAILS,
  type PurchaseOrderDetails,
  type Stage,
  VENDOR,
} from "./dummy-data";
import { FlowNav, STAGE_ICON } from "./flow-parts";
import { Card, Figure, ProgressBar, Timeline, VendorLine } from "./po-parts";

/** The value of the order covered by `done` quantities per line, capped at each line's quantity. */
function coveredValue(lines: Line[], done: (line: Line) => Decimal) {
  return lines.reduce(
    (sum, line) => sum.plus(Decimal.min(done(line), line.qty ?? "0").times(line.price ?? "0")),
    new Decimal(0),
  );
}

type NextStep = "receiveGoods" | "createBill" | "recordPayment" | null;
type Payment = "paid" | "partlyPaid" | "unpaid";

const STEP_ICON = {
  receiveGoods: TruckIcon,
  createBill: DocumentPlusIcon,
  recordPayment: BanknotesIcon,
};
const PAYMENT_TONE = { paid: "success", partlyPaid: "brand", unpaid: "neutral" } as const;

/** `/dummy/po/[po]`: one purchase order. */
export function PurchaseOrderPage({ id }: { id: string }) {
  const t = useTranslations("dummy.po");
  const doc = BY_ID.get(id);
  const details = PO_DETAILS[id];
  const valid = !!doc && doc.stage === "purchaseOrder" && !!details;

  useBreadcrumbTrail(valid ? [{ label: t("crumb"), href: "/dummy" }, { label: id }] : null);
  if (!valid) return <NotFoundView />;
  return <PurchaseOrderView doc={doc} details={details} />;
}

/**
 * Three tiers: the header (status, next step, money, flow), the body (items with notes and
 * totals, then recent activity), and one side panel of reference facts that stays in view.
 */
function PurchaseOrderView({ doc, details }: { doc: Doc; details: PurchaseOrderDetails }) {
  const t = useTranslations("dummy");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const [headerRef, headerGone] = useScrolledPast<HTMLDivElement>();
  const attachments = useDocAttachments(doc);
  const byStage = byStageOf(doc);
  const money = (value: Decimal) => formatMoney(value.toString(), VENDOR.currency);

  // Where the order stands, by value: received and billed (before tax), paid (of the total).
  const subtotal = coveredValue(doc.lines, (line) => new Decimal(line.qty ?? "0"));
  const received = coveredValue(doc.lines, (line) =>
    qtyIn(byStage.goodsReceipt, line.item, doc.id),
  );
  const billed = coveredValue(doc.lines, (line) => qtyIn(byStage.bill, line.item, doc.id));
  const total = money0(doc, "total");
  const paid = paidForOrder(doc, byStage.bill);
  const open = total.minus(paid);
  const progress = {
    received: ratio(received, subtotal),
    billed: ratio(billed, subtotal),
    paid: ratio(paid, total),
  };
  const nextBill = byStage.bill
    .filter((bill) => bill.state !== "done")
    .sort((a, b) => (a.second ?? "").localeCompare(b.second ?? ""))[0];
  const nextBillOverdue = nextBill?.status === "overdue";
  const payment: Payment =
    progress.paid >= 1 ? "paid" : progress.paid > 0 ? "partlyPaid" : "unpaid";
  const step: NextStep =
    progress.received < 1
      ? "receiveGoods"
      : progress.billed < 1
        ? "createBill"
        : open.greaterThan(0)
          ? "recordPayment"
          : null;

  const icon = STAGE_ICON.purchaseOrder;
  const pills = (
    <>
      <Badge tone={doc.tone} dot>
        {t(`statuses.${doc.status}` as Parameters<typeof t>[0])}
      </Badge>
      <Badge tone={PAYMENT_TONE[payment]} dot>
        {tp(`payment.${payment}`)}
      </Badge>
    </>
  );
  const action = step && <PrimaryAction icon={STEP_ICON[step]} label={tp(`actions.${step}`)} />;

  return (
    // While a file is open, the preview sits beside the menu; the shell moves the breadcrumbs
    // and this page right of it.
    <>
      <PageContainer className="mx-auto max-w-[90rem] pt-6 pb-10">
        <StickyDocBar
          visible={headerGone}
          icon={icon}
          title={doc.id}
          pills={pills}
          action={action}
        />

        <div ref={headerRef}>
          <DocHeaderCard
            icon={icon}
            kind={t("stages.purchaseOrder")}
            title={doc.id}
            pills={pills}
            action={action}
            tools={
              <>
                {/* Changes (fields, lines, attachments) are made on the edit page, not here. */}
                <Button variant="secondary" onClick={() => toast(tp("actions.editDummy"))}>
                  <PencilSquareIcon aria-hidden="true" className="size-4" />
                  {tp("actions.edit")}
                </Button>
                <Button variant="secondary" onClick={() => toast(tp("actions.pdfDummy"))}>
                  <DocumentArrowDownIcon aria-hidden="true" className="size-4" />
                  {tp("actions.downloadPdf")}
                </Button>
              </>
            }
            cancelLabel={tp("actions.cancel")}
            vendor={<VendorLine />}
            figures={
              <>
                <Figure
                  size="lg"
                  label={tp("orderTotal")}
                  value={money(total)}
                  note={tp("lineCount", { count: doc.lines.length })}
                  bars={[
                    { label: tp("received"), value: progress.received },
                    { label: tp("billed"), value: progress.billed },
                  ]}
                />
                <Figure
                  size="lg"
                  label={tp("paidSoFar")}
                  value={money(paid)}
                  note={tp("percentOfTotal", { percent: Math.round(progress.paid * 100) })}
                  bars={[{ label: tp("paid"), value: progress.paid }]}
                />
                <Figure
                  size="lg"
                  label={tp("openBalance")}
                  value={money(open)}
                  tone={nextBillOverdue ? "danger" : undefined}
                  note={
                    nextBill
                      ? tp(nextBillOverdue ? "billOverdue" : "billDue", {
                          bill: nextBill.id,
                          date: formatDay(nextBill.second ?? nextBill.date),
                        })
                      : open.greaterThan(0)
                        ? tp("notBilledYet")
                        : tp("settled")
                  }
                />
                <Figure
                  size="lg"
                  label={tp("expectedDelivery")}
                  value={doc.second ? formatDay(doc.second) : "—"}
                  note={
                    progress.received >= 1
                      ? tp("allReceived")
                      : doc.second
                        ? format.relativeTime(new Date(`${doc.second}T00:00:00`), now)
                        : undefined
                  }
                />
              </>
            }
            flow={<FlowNav anchor={doc} byStage={byStage} current="purchaseOrder" compact />}
          />
        </div>

        <DocBody
          main={
            <>
              <ItemsCard doc={doc} byStage={byStage} notes={details.notes} />
              {attachments.card}
            </>
          }
          aside={<AboutOrder doc={doc} details={details} quotation={byStage.quotation[0]} />}
          after={<RecentActivityCard events={AUDIT_LOG[doc.id] ?? []} />}
        />
      </PageContainer>
      {attachments.preview}
    </>
  );
}

type ItemRow = {
  no: number;
  line: Line;
  qty: Decimal;
  received: Decimal;
  billed: Decimal;
  done: boolean;
};

/**
 * Where a line stands, as two thin bars: received on top, billed below (green when complete).
 * The numbers show on hover, or on focus (keyboard, or a tap on touch screens).
 */
function LineProgress({ row }: { row: ItemRow }) {
  const t = useTranslations("dummy.po");
  const format = useFormatter();
  const number = (value: Decimal) => format.number(value.toNumber());
  const parts = [
    ["received", row.received],
    ["billed", row.billed],
  ] as const;

  return (
    <span
      tabIndex={0}
      className="group/progress relative flex w-20 flex-col gap-[3px] py-1 focus:outline-none"
    >
      {parts.map(([key, done]) => (
        <ProgressBar key={key} value={ratio(done, row.qty)} label={t(key)} className="h-1!" />
      ))}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden -translate-x-1/2 rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg group-hover/progress:block group-focus-visible/progress:block dark:bg-zinc-700"
      >
        {parts.map(([key, done]) => (
          <span key={key} className="flex justify-between gap-4">
            <span className="text-zinc-300">{t(key)}</span>
            <span className="tabular-nums">
              {number(done)}/{number(row.qty)} {row.line.unit}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * The order lines, one compact line each so a long order stays scannable: the column heads stay
 * in view under the floating header while the lines scroll. The layout follows the card's own
 * width (a table when there is room, stacked lines when not, as beside an open preview). Notes
 * and terms sit beside the totals, as on a printed order.
 */
function ItemsCard({
  doc,
  byStage,
  notes,
}: {
  doc: Doc;
  byStage: Record<Stage, Doc[]>;
  notes: string[];
}) {
  const t = useTranslations("dummy.po");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const number = (value: string | Decimal) => format.number(new Decimal(value).toNumber());
  const money = (key: string) => formatMoney(money0(doc, key).toString(), VENDOR.currency);

  const rows: ItemRow[] = doc.lines.map((line, i) => {
    const qty = new Decimal(line.qty ?? "0");
    const received = qtyIn(byStage.goodsReceipt, line.item, doc.id);
    const billed = qtyIn(byStage.bill, line.item, doc.id);
    return {
      no: i + 1,
      line,
      qty,
      received,
      billed,
      done: received.greaterThanOrEqualTo(qty) && billed.greaterThanOrEqualTo(qty),
    };
  });
  const openLines = rows.filter((row) => !row.done).length;
  const { th, td } = lineTable;

  return (
    <Card
      title={t("items")}
      subtitle={
        openLines > 0
          ? t("linesOpen", { count: doc.lines.length, open: openLines })
          : t("linesAllDone", { count: doc.lines.length })
      }
      bodyClassName={lineTable.body}
    >
      <div className={lineTable.wrap["2xl"]}>
        <table className={lineTable.table}>
          <thead>
            <tr>
              <th scope="col" className={clsx(th, lineTable.first)}>
                {t("lineNo")}
              </th>
              <LineItemHeads item={t("item")} code={t("code")} />
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("qty")}
              </th>
              <th scope="col" className={clsx(th, "w-28 text-right")}>
                {t("unitPrice", { currency: VENDOR.currency })}
              </th>
              <th scope="col" className={clsx(th, "w-24")}>
                {t("progress")}
              </th>
              <th scope="col" className={clsx(th, lineTable.last, "w-32 text-right")}>
                {t("amount", { currency: VENDOR.currency })}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.line.item} className={lineTable.row}>
                <td className={clsx(td, lineTable.first, "text-zinc-400 tabular-nums")}>
                  {row.no}
                </td>
                <LineItemCells line={row.line} />
                <td className={clsx(td, "text-right whitespace-nowrap tabular-nums")}>
                  <span className="text-zinc-900 dark:text-white">{number(row.qty)}</span>{" "}
                  <span className="text-zinc-500 dark:text-zinc-400">{row.line.unit}</span>
                </td>
                <td className={clsx(td, "text-right tabular-nums")}>
                  {row.line.price ? number(row.line.price) : "—"}
                </td>
                <td className={td}>
                  <LineProgress row={row} />
                </td>
                <td
                  className={clsx(
                    td,
                    lineTable.last,
                    "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                  )}
                >
                  {number(row.line.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Narrow: two short lines per order line. */}
      <ul className={lineTable.list["2xl"]}>
        {rows.map((row) => (
          <li key={row.line.item} className={lineTable.item}>
            <div className="flex justify-between gap-3">
              <p className="min-w-0 truncate font-medium text-zinc-900 dark:text-white">
                <span className="mr-1.5 font-normal text-zinc-400 tabular-nums">{row.no}</span>
                {row.line.description}
              </p>
              <p className="shrink-0 font-medium tabular-nums">{number(row.line.amount)}</p>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="font-mono text-[11px]">{row.line.item}</span>
              <span className="tabular-nums">
                {number(row.qty)} {row.line.unit} × {row.line.price ? number(row.line.price) : "—"}
              </span>
              <LineProgress row={row} />
            </div>
          </li>
        ))}
      </ul>

      {/* Notes and terms on the left, totals on the right. */}
      <div className="grid gap-6 border-t border-zinc-200 px-5 py-4 md:grid-cols-[minmax(0,1fr)_18rem] dark:border-white/10">
        <div>
          <BandHeading>{t("notes")}</BandHeading>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-[13px] text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ol>
        </div>
        <dl className="text-sm tabular-nums">
          <div className="flex justify-between py-0.5">
            <dt className="text-zinc-500 dark:text-zinc-400">{t("subtotal")}</dt>
            <dd>{money("subtotal")}</dd>
          </div>
          <div className="flex justify-between py-0.5">
            <dt className="text-zinc-500 dark:text-zinc-400">{t("tax")}</dt>
            <dd>{money("tax")}</dd>
          </div>
          <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
            <dt>{t("total")}</dt>
            <dd>{money("total")}</dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}

/** Reference facts in one calm panel: details, where the goods go, and who approved. */
function AboutOrder({
  doc,
  details,
  quotation,
}: {
  doc: Doc;
  details: PurchaseOrderDetails;
  quotation?: Doc;
}) {
  const t = useTranslations("dummy.po");
  const formatDay = useFormatDay();
  const { shipTo } = details;

  return (
    <SidePanel title={t("about")}>
      <PanelSection title={t("groups.dates")}>
        <FactRows
          rows={[
            [t("orderDate"), formatDay(doc.date)],
            [t("expectedDelivery"), doc.second ? formatDay(doc.second) : "—"],
          ]}
        />
      </PanelSection>
      <PanelSection title={t("groups.commercial")}>
        <FactRows
          rows={[
            [t("quotation"), quotation ? <DocLink doc={quotation} className="font-mono" /> : "—"],
            [t("paymentTerms"), details.paymentTerms],
            [t("deliveryTerms"), details.deliveryTerms],
            [t("currency"), VENDOR.currency],
          ]}
        />
      </PanelSection>
      <PanelSection
        title={t("shipTo")}
        actions={<CopyButton value={`${shipTo.name}\n${shipTo.address}`} />}
      >
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">{shipTo.name}</p>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300">{shipTo.address}</p>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {t("attention", { name: shipTo.attention })}
        </p>
      </PanelSection>
      <PanelSection title={t("approval")}>
        <div className="pt-1">
          <Timeline
            approvedLabel={t("approved")}
            steps={[
              { label: t("requestedBy"), ...details.requestedBy },
              { label: t("preparedBy"), ...details.preparedBy },
              { label: t("approvedBy"), ...details.approvedBy, done: true },
            ]}
          />
        </div>
      </PanelSection>
    </SidePanel>
  );
}
