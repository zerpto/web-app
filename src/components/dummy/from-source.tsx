"use client";

// The new receipt, bill and payment forms nested under their source (`/orders/[id]/receipts/new`):
// reads the source from the address, says so when there is none or it cannot start a new document,
// and sets the breadcrumbs. The form itself is the same one the flat `/new` page shows.

import { useTranslations } from "next-intl";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import {
  BY_ID,
  BILL_PATH,
  type Doc,
  type FromSourceStage,
  GR_PATH,
  PATH,
  PO_PATH,
  SOURCE_STAGE,
  docHref,
} from "./dummy-data";
import { OrderNotDraft } from "./order-not-draft";
import { sourceBlock } from "./purchase-form-data";

const SOURCE_LIST = { goodsReceipt: PO_PATH, bill: GR_PATH, payment: BILL_PATH } as const;
const SOURCE_TITLE = {
  goodsReceipt: "poList.title",
  bill: "grList.title",
  payment: "billList.title",
} as const;

export function NewFromSource({
  stage,
  id,
  title,
  children,
}: {
  stage: FromSourceStage;
  id: string;
  /** The new document's title: the last crumb. */
  title: string;
  children: (source: Doc, back: string) => React.ReactNode;
}) {
  const t = useTranslations("dummy");
  const found = BY_ID.get(id);
  const source = found?.stage === SOURCE_STAGE[stage] ? found : undefined;
  const href = source ? docHref(source) : undefined;
  useBreadcrumbTrail(
    source
      ? [
          { label: t("po.crumb"), href: PATH },
          { label: t(SOURCE_TITLE[stage]), href: SOURCE_LIST[stage] },
          { label: source.id, href },
          { label: title },
        ]
      : null,
  );
  if (!source) return <NotFoundView />;
  const block = sourceBlock(stage, source);
  if (block)
    return (
      <OrderNotDraft
        number={source.id}
        href={href ?? SOURCE_LIST[stage]}
        title={t("fromSource.blockedTitle", { number: source.id })}
        message={t(`fromSource.${stage}.${block}`)}
        open={t("fromSource.openSource")}
      />
    );
  return children(source, href ?? SOURCE_LIST[stage]);
}
