"use client";

import {
  BanknotesIcon,
  DocumentArrowDownIcon,
  DocumentPlusIcon,
  ListBulletIcon,
  PencilSquareIcon,
  TruckIcon,
} from "@heroicons/react/20/solid";
import Decimal from "decimal.js";
import {
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  DocFooter,
  DocumentPage,
  FactRows,
  PeopleSteps,
  ProgressBar,
} from "@zerpto/ui";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocAttachments } from "./attachments";
import { RecentActivityCard } from "./audit-log";
import {
  DocLink,
  PAYMENT_TONE,
  PrimaryAction,
  billingOf,
  byStageOf,
  money0,
  orderProgress,
  qtyIn,
  ratio,
  useDocMenu,
} from "./doc-page";
import {
  AUDIT_LOG,
  BY_ID,
  type Doc,
  type Line,
  PATH,
  PO_DETAILS,
  type PurchaseOrderDetails,
  type Stage,
  VENDOR,
  docHref,
  PO_PATH,
  BILL_PATH,
  PAYMENT_PATH,
  newFromHref,
} from "./dummy-data";
import { FlowNav, STAGE_ICON } from "./flow-parts";
import { ItemCell, matchesQuery, staticList, tableCardBody } from "./line-table";
import { VendorLine } from "./vendor-line";

const STEP_ICON = {
  receiveGoods: TruckIcon,
  createBill: DocumentPlusIcon,
  recordPayment: BanknotesIcon,
};
/** `/dummy/order/purchasing/[id]`: one purchase order. */
export function PurchaseOrderPage({ id }: { id: string }) {
  const t = useTranslations("dummy.po");
  const doc = BY_ID.get(id);
  const details = PO_DETAILS[id];
  const valid = !!doc && doc.stage === "purchaseOrder" && !!details;

  const tl = useTranslations("dummy.poList");
  useBreadcrumbTrail(
    valid
      ? [
          { label: t("crumb"), href: PATH },
          { label: tl("title"), href: `${PO_PATH}` },
          { label: id },
        ]
      : null,
  );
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
  const attachments = useDocAttachments(doc);
  const menu = useDocMenu(tp("actions.cancel"));
  const byStage = byStageOf(doc);
  const money = (value: Decimal) => formatMoney(value.toString(), VENDOR.currency);

  const {
    total,
    paid,
    open,
    progress,
    nextBill,
    overdue: nextBillOverdue,
    payment,
    step,
  } = orderProgress(doc, byStage);

  const icon = STAGE_ICON.purchaseOrder;
  const pills = (
    <>
      <Badge tone={doc.tone} dot>
        {t(`statuses.${doc.status}` as Parameters<typeof t>[0])}
      </Badge>
      {doc.status !== "draft" && (
        <Badge tone={PAYMENT_TONE[payment]} dot>
          {tp(`payment.${payment}`)}
        </Badge>
      )}
    </>
  );
  // The next step opens its form under the address of its source: the order, the receipt or the bill.
  const unbilledReceipt = byStage.goodsReceipt.find((gr) => billingOf(gr).state !== "billed");
  const unpaidBill = byStage.bill.find((bill) => bill.state !== "done");
  const stepHref = {
    receiveGoods: newFromHref("goodsReceipt", doc.id),
    createBill: unbilledReceipt ? newFromHref("bill", unbilledReceipt.id) : `${BILL_PATH}/new`,
    recordPayment: unpaidBill ? newFromHref("payment", unpaidBill.id) : `${PAYMENT_PATH}/new`,
  } as const;
  const action = step && (
    <PrimaryAction icon={STEP_ICON[step]} label={tp(`actions.${step}`)} href={stepHref[step]} />
  );

  return (
    <DocumentPage
      icon={icon}
      kind={t("stages.purchaseOrder")}
      title={doc.id}
      pills={pills}
      tag={<Badge>{tp("sampleData")}</Badge>}
      action={action}
      tools={
        <>
          {/* Changes (fields, lines, attachments) are made on the edit page, not here. */}
          {doc.status === "draft" && (
            <TextLink href={`${docHref(doc)}/edit?from=detail`} variant="secondary">
              <PencilSquareIcon aria-hidden="true" className="size-4" />
              {tp("actions.edit")}
            </TextLink>
          )}
          <Button variant="secondary" onClick={() => toast(tp("actions.pdfDummy"))}>
            <DocumentArrowDownIcon aria-hidden="true" className="size-4" />
            {tp("actions.downloadPdf")}
          </Button>
        </>
      }
      onPrint={() => {}}
      menu={menu}
      party={<VendorLine />}
      figures={
        <>
          <DocFigure
            label={tp("orderTotal")}
            value={money(total)}
            note={tp("lineCount", { count: doc.lines.length })}
            bars={[
              { label: tp("received"), value: progress.received },
              { label: tp("billed"), value: progress.billed },
            ]}
          />
          <DocFigure
            label={tp("paidSoFar")}
            value={money(paid)}
            note={tp("percentOfTotal", { percent: Math.round(progress.paid * 100) })}
            bars={[{ label: tp("paid"), value: progress.paid }]}
          />
          <DocFigure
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
          <DocFigure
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
      main={
        <>
          <ItemsCard doc={doc} byStage={byStage} notes={details.notes} />
          {attachments.card}
        </>
      }
      aside={<AboutOrder doc={doc} details={details} quotation={byStage.quotation[0]} />}
      after={<RecentActivityCard events={AUDIT_LOG[doc.id] ?? []} />}
      // While a file is open, the preview sits beside the menu; the shell moves the breadcrumbs
      // and this page right of it.
      overlay={attachments.preview}
    />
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
 * The numbers show on hover, or on focus (keyboard, or a tap on touch screens), to the left of the
 * bars: the table scrolls sideways in its own box, which would cut off a tip above the first row.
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
        className="pointer-events-none absolute right-full bottom-0 z-20 mr-2 hidden rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg group-hover/progress:block group-focus-visible/progress:block dark:bg-zinc-700"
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
 * The order lines in the shared list table, one compact line each, with a search over names and
 * codes so a long order stays usable. Notes and terms sit beside the totals, as on a printed order.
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
  const tl = useTranslations("dummy.lines");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const [query, setQuery] = useState("");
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
  const shown = rows.filter((row) => matchesQuery(query, row.line.description, row.line.item));

  const columns: Column<ItemRow>[] = [
    {
      // Frozen: stays at the card's left edge while the figures scroll sideways under it (narrow
      // screens, or beside an open preview). Only a first column can be frozen, so the line
      // number sits inside it.
      id: "item",
      header: t("item"),
      frozen: true,
      cell: (row) => (
        <span className="flex items-baseline gap-2">
          <span className="w-6 shrink-0 text-zinc-400 tabular-nums">{row.no}</span>
          <ItemCell description={row.line.description} code={row.line.item} />
        </span>
      ),
    },
    {
      id: "code",
      header: t("code"),
      hideBelow: "xl",
      cell: (row) => (
        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
          {row.line.item}
        </span>
      ),
    },
    {
      id: "qty",
      header: t("qty"),
      align: "right",
      cell: (row) => (
        <>
          <span className="text-zinc-900 dark:text-white">{number(row.qty)}</span>{" "}
          <span className="text-zinc-500 dark:text-zinc-400">{row.line.unit}</span>
        </>
      ),
    },
    {
      id: "price",
      header: t("unitPrice", { currency: VENDOR.currency }),
      align: "right",
      hideBelow: "md",
      cell: (row) => (row.line.price ? number(row.line.price) : "—"),
    },
    {
      id: "progress",
      header: t("progress"),
      hideBelow: "sm",
      cell: (row) => <LineProgress row={row} />,
    },
    {
      id: "amount",
      header: t("amount", { currency: VENDOR.currency }),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{number(row.line.amount)}</span>
      ),
    },
  ];

  return (
    <DocCard
      title={t("items")}
      subtitle={
        openLines > 0
          ? t("linesOpen", { count: doc.lines.length, open: openLines })
          : t("linesAllDone", { count: doc.lines.length })
      }
      bodyClassName={tableCardBody}
    >
      <DataTable
        list={staticList(shown)}
        columns={columns}
        rowKey={(row) => row.line.item}
        empty={<EmptyState icon={ListBulletIcon} title={tl("none")} />}
        filtered={query.trim() !== ""}
        isSearchable
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder={tl("search")}
      />

      <DocFooter
        notesTitle={t("notes")}
        notes={notes}
        numbered
        totals={[
          { label: t("subtotal"), value: money("subtotal") },
          { label: t("tax"), value: money("tax") },
          { label: t("total"), value: money("total"), emphasis: "grand" },
        ]}
      />
    </DocCard>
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
  const person = (p: { name: string; title: string; date?: string }) => ({
    ...p,
    date: p.date ? formatDay(p.date) : undefined,
  });

  return (
    <DocAside title={t("about")}>
      <DocAsideSection title={t("groups.dates")}>
        <FactRows
          rows={[
            [t("orderDate"), formatDay(doc.date)],
            [t("expectedDelivery"), doc.second ? formatDay(doc.second) : "—"],
          ]}
        />
      </DocAsideSection>
      <DocAsideSection title={t("groups.commercial")}>
        <FactRows
          rows={[
            [t("quotation"), quotation ? <DocLink doc={quotation} className="font-mono" /> : "—"],
            [t("paymentTerms"), details.paymentTerms],
            [t("deliveryTerms"), details.deliveryTerms],
            [t("currency"), VENDOR.currency],
          ]}
        />
      </DocAsideSection>
      <DocAsideSection
        title={t("shipTo")}
        actions={<CopyButton value={`${shipTo.name}\n${shipTo.address}`} />}
      >
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">{shipTo.name}</p>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300">{shipTo.address}</p>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {t("attention", { name: shipTo.attention })}
        </p>
      </DocAsideSection>
      <DocAsideSection title={t("approval")}>
        <div className="pt-1">
          <PeopleSteps
            steps={[
              { label: t("requestedBy"), ...person(details.requestedBy) },
              { label: t("preparedBy"), ...person(details.preparedBy) },
              ...(details.approvedBy
                ? [{ label: t("approvedBy"), ...person(details.approvedBy), done: true }]
                : []),
            ]}
          />
        </div>
      </DocAsideSection>
    </DocAside>
  );
}
