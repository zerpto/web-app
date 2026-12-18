"use client";

// What the edit pages of the purchasing documents add to the frame the new forms use: the flow bar
// with the document as the current step, its sources as read-only lines (with what it takes from
// each) and the documents made from it. Nothing here is saved: there is no API.

import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DocLink, byStageOf, partFor } from "./doc-page";
import { BY_ID, type Doc, VENDOR, childrenOf, docHref } from "./dummy-data";
import { FlowNav } from "./flow-parts";
import { LockedSourceList, type SourceItem, UsedBy } from "@zerpto/ui";
import { OrderNotDraft } from "./order-not-draft";
import { vendorOf } from "./purchase-form-data";
import { VendorPartyLine } from "./vendor-line";

/** The flow bar of an existing document: its chain, with the document as the current step. */
export function EditFlow({ doc }: { doc: Doc }) {
  return <FlowNav anchor={doc} byStage={byStageOf(doc)} current={doc.stage} compact />;
}

/** The sources of `doc` and the documents made from it, under the vendor's profile line. */
export function PurchaseEditSources({ doc }: { doc: Doc }) {
  const t = useTranslations("dummy.editSources");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const money = (value: string) => formatMoney(value, VENDOR.currency);

  const items: SourceItem[] = doc.from.flatMap((id) => {
    const source = BY_ID.get(id);
    if (!source) return [];
    let taken: string | undefined;
    if (doc.stage === "goodsReceipt") {
      const part = partFor(doc, id);
      taken = t("takesUnits", {
        units: format.number(part.units.toNumber()),
        amount: money(part.amount.toString()),
      });
    } else if (doc.stage === "bill") {
      const amount = doc.lines
        .filter((line) => line.gr === id)
        .reduce((sum, line) => sum.plus(line.amount), new Decimal(0));
      taken = t("takesAmount", { amount: money(amount.toString()) });
    } else if (doc.stage === "payment") {
      const amount = doc.lines.find((line) => line.item === id)?.amount;
      if (amount) taken = t("takesAmount", { amount: money(amount) });
    }
    return [
      {
        id,
        number: <DocLink doc={source} />,
        meta: formatDay(source.date),
        value: money(source.amount),
        taken: doc.from.length > 1 ? taken : undefined,
      },
    ];
  });
  const usedBy = childrenOf(doc.id);
  const labels = {
    purchaseOrder: "quotation",
    goodsReceipt: "orders",
    bill: "receipts",
    payment: "bills",
    quotation: "quotation",
  } as const;

  return (
    <>
      {items.length > 0 && (
        <LockedSourceList
          label={t(`sources.${labels[doc.stage]}`)}
          items={items}
          hint={t("hint")}
        />
      )}
      {usedBy.length > 0 && (
        <UsedBy label={t("usedBy")}>
          {usedBy.map((other) => {
            const href = docHref(other);
            return href ? (
              <TextLink key={other.id} href={href}>
                {other.id}
              </TextLink>
            ) : (
              <span key={other.id}>{other.id}</span>
            );
          })}
        </UsedBy>
      )}
    </>
  );
}

/** A document that is no longer a draft: why it cannot be edited, with its flow bar and vendor. */
export function PurchaseEditBlocked({ doc, href }: { doc: Doc; href: string }) {
  const t = useTranslations("dummy");
  return (
    <OrderNotDraft
      number={doc.id}
      href={href}
      message={t("purchaseForm.notDraft")}
      open={t("purchaseForm.openDocument")}
    >
      <EditFlow doc={doc} />
      <VendorPartyLine code={vendorOf(doc)} />
    </OrderNotDraft>
  );
}
