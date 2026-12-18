"use client";

// The sample chain on the shared flow bar (`FlowBar` in `@zerpto/ui`): each stage's documents,
// progress and links, in the reader's language. A real page builds the same from the related-
// documents endpoint.

import {
  BanknotesIcon,
  DocumentTextIcon,
  ReceiptPercentIcon,
  ShoppingCartIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import { Badge, FlowBar, type FlowStage } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { byStageOf } from "./doc-page";
import {
  type Doc,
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

/**
 * The chain `anchor` belongs to, on the flow bar, with `current` as the page's stage. Off
 * `markAnchor` on pages that show another stage's list (an order's receipts).
 */
export function FlowNav({
  anchor,
  byStage,
  current,
  compact = false,
  markAnchor = true,
  pending,
}: {
  anchor: Doc;
  byStage: Record<Stage, Doc[]>;
  current: Stage;
  compact?: boolean;
  markAnchor?: boolean;
  /**
   * The stage of a document that is being created from `anchor` and does not exist yet: shown as
   * the current step with no document and no link, and nothing after the anchor is listed.
   */
  pending?: Stage;
}) {
  const t = useTranslations("dummy");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  // A receipt opened from its order keeps the order in the breadcrumb trail.
  const hrefOf = (doc: Doc) => {
    const href = docHref(doc);
    return href && doc.stage === "goodsReceipt" && anchor.stage === "purchaseOrder"
      ? `${href}?order=${encodeURIComponent(anchor.id)}`
      : href;
  };

  const stages: FlowStage[] = STAGES.map((stage) => {
    const docs = byStage[stage];
    return {
      key: stage,
      label: t(`stages.${stage}`),
      icon: STAGE_ICON[stage],
      state: stageState(docs),
      href: stageHref(stage, anchor, docs),
      listHref: stageListHref(stage, anchor),
      documents: docs.map((doc) => ({
        id: doc.id,
        number: doc.id,
        status: (
          <Badge tone={doc.tone} dot>
            {t(`statuses.${doc.status}` as Parameters<typeof t>[0])}
          </Badge>
        ),
        date: formatDay(doc.date),
        amount: formatMoney(doc.amount, VENDOR.currency),
        href: hrefOf(doc),
      })),
    };
  });

  return (
    <FlowBar
      stages={stages}
      current={current}
      pending={pending}
      anchor={markAnchor ? anchor.stage : undefined}
      compact={compact}
    />
  );
}

/**
 * The flow bar of a new `next` document made from `source`: the chain up to the source, then
 * `next` as the current step, not created yet. Earlier steps link to their pages.
 */
export function NewFlowNav({ source, next }: { source: Doc; next: Stage }) {
  const linked = byStageOf(source);
  const last = STAGES.indexOf(source.stage);
  const byStage = Object.fromEntries(
    STAGES.map((stage, i) => [stage, i <= last ? linked[stage] : []]),
  ) as Record<Stage, Doc[]>;
  return (
    <FlowNav
      anchor={source}
      byStage={byStage}
      current={source.stage}
      pending={next}
      compact
      markAnchor={false}
    />
  );
}
