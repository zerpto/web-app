"use client";

// The sales chain's shared pieces: stage icons, the flow bar, the status badge and the link to a
// document. Texts are `dummy.sales.stages.*` and `dummy.sales.statuses.*`.

import {
  BanknotesIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  ReceiptPercentIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import { FlowBar, type FlowStage } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import {
  CURRENCY,
  SALES_STAGES,
  type SalesDoc,
  type SalesStage,
  byStageOf,
  salesHref,
  statusOf,
  totalOf,
} from "./sales-data";

export const SALES_ICON: Record<SalesStage, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  quotation: DocumentTextIcon,
  order: ClipboardDocumentListIcon,
  delivery: TruckIcon,
  invoice: ReceiptPercentIcon,
  payment: BanknotesIcon,
};

export function SalesStatusBadge({ doc }: { doc: SalesDoc }) {
  const t = useTranslations("dummy.sales.statuses");
  const status = statusOf(doc);
  return (
    <Badge tone={status.tone} dot>
      {t(status.key)}
    </Badge>
  );
}

/** A document's number, linking to its page; plain text for quotations. */
export function SalesLink({ doc, className }: { doc: SalesDoc; className?: string }) {
  const href = salesHref(doc);
  if (!href) return <span className={className}>{doc.id}</span>;
  return (
    <TextLink href={href} className={className}>
      {doc.id}
    </TextLink>
  );
}

/**
 * The chain `doc` belongs to, on the flow bar of its page. With `pending`, the page is the new
 * form of a document of that kind made from `doc`: the chain stops at `doc`, then `pending` is the
 * current step, not created yet.
 */
export function SalesFlow({ doc, pending }: { doc: SalesDoc; pending?: SalesStage }) {
  const t = useTranslations("dummy.sales");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const byStage = byStageOf(doc);

  const last = SALES_STAGES.indexOf(doc.stage);
  const stages: FlowStage[] = SALES_STAGES.map((stage, i) => {
    const docs = pending && (stage === pending || i > last) ? [] : byStage[stage];
    const states = docs.map((d) => statusOf(d).state);
    return {
      key: stage,
      label: t(`stages.${stage}`),
      icon: SALES_ICON[stage],
      state:
        docs.length === 0
          ? "none"
          : states.every((s) => s === "done")
            ? "done"
            : states.some((s) => s !== "open")
              ? "partial"
              : "open",
      href: docs.length === 1 ? salesHref(docs[0]) : undefined,
      documents: docs.map((d) => ({
        id: d.id,
        number: d.id,
        status: <SalesStatusBadge doc={d} />,
        date: formatDay(d.date),
        amount: formatMoney(totalOf(d).toString(), CURRENCY),
        href: salesHref(d),
      })),
    };
  });

  return (
    <FlowBar
      stages={stages}
      current={pending ?? doc.stage}
      anchor={pending ? undefined : doc.stage}
      compact
    />
  );
}
