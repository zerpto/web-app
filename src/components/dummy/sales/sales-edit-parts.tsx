"use client";

// What the edit pages of the sales documents add to the frame the new forms use: the document's
// sources as read-only lines (with what it takes from each) and the documents made from it, and
// the explanation a document that is no longer a draft shows. Nothing is saved: no API.

import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { LockedSourceList, type SourceItem, UsedBy } from "@zerpto/ui";
import { OrderNotDraft } from "../order-not-draft";
import {
  CURRENCY,
  CUSTOMER_BY_CODE,
  SALES_BY_ID,
  SALES_DOCS,
  type SalesDoc,
  lineAmount,
  salesHref,
  sum,
  totalOf,
} from "./sales-data";
import { SalesFlow, SalesLink } from "./sales-flow";
import { CustomerLine } from "./sales-form-shared";

const LABEL = {
  quotation: "quotation",
  order: "quotation",
  delivery: "salesOrder",
  invoice: "deliveries",
  payment: "invoices",
} as const;

/** The sources of `doc` and the documents made from it, under the customer's profile line. */
export function SalesEditSources({ doc }: { doc: SalesDoc }) {
  const t = useTranslations("dummy.editSources");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const money = (value: Decimal) => formatMoney(value.toString(), CURRENCY);

  const items: SourceItem[] = doc.from.flatMap((id) => {
    const source = SALES_BY_ID.get(id);
    if (!source) return [];
    let taken: Decimal | undefined;
    if (doc.stage === "invoice") {
      taken = sum(doc.lines.filter((l) => l.delivery === id).map(lineAmount));
    } else if (doc.stage === "payment") {
      const own = doc.allocations?.find((a) => a.invoice === id)?.amount;
      taken = own ? new Decimal(own) : undefined;
    }
    return [
      {
        id,
        number: <SalesLink doc={source} />,
        meta: formatDay(source.date),
        value: money(totalOf(source)),
        taken:
          taken && doc.from.length > 1 ? t("takesAmount", { amount: money(taken) }) : undefined,
      },
    ];
  });
  const usedBy = SALES_DOCS.filter((other) => other.from.includes(doc.id) && !other.draft);

  return (
    <>
      {items.length > 0 && (
        <LockedSourceList label={t(`sources.${LABEL[doc.stage]}`)} items={items} hint={t("hint")} />
      )}
      {usedBy.length > 0 && (
        <UsedBy label={t("usedBy")}>
          {usedBy.map((other) => {
            const href = salesHref(other);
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

/** A document that is no longer a draft: why it cannot be edited, with its flow bar and customer. */
export function SalesEditBlocked({ doc, href }: { doc: SalesDoc; href: string }) {
  const t = useTranslations("dummy");
  const customer = CUSTOMER_BY_CODE.get(doc.customer);
  return (
    <OrderNotDraft
      number={doc.id}
      href={href}
      message={t("purchaseForm.notDraft")}
      open={t("purchaseForm.openDocument")}
    >
      <SalesFlow doc={doc} />
      {customer && <CustomerLine customer={customer} />}
    </OrderNotDraft>
  );
}
