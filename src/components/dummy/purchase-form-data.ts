// What the new and edit forms of receipts, bills and payments can start from, worked out from the
// same sample documents the other pages show. No API.

import Decimal from "decimal.js";
import { money0, paidOn, qtyIn } from "./doc-page";
import {
  ATTACHMENTS,
  BY_ID,
  type Doc,
  POSTED_DOCS,
  type FromSourceStage,
  type Stage,
  VENDOR,
  billsOf,
  isUnposted,
  receiptsOf,
} from "./dummy-data";
import type { EditableAttachment } from "@zerpto/ui/attachments";

export const vendorOf = (doc: Doc) => doc.vendor ?? VENDOR.code;

const posted = (stage: Stage, vendor: string) =>
  POSTED_DOCS.filter((doc) => doc.stage === stage && vendorOf(doc) === vendor);

/** How much of an order's item the posted receipts have taken. */
export const receivedQty = (po: Doc, item: string) => qtyIn(receiptsOf(po), item, po.id);

/** What is still to come on an order. */
export const outstandingUnits = (po: Doc) =>
  po.lines.reduce(
    (sum, line) =>
      sum.plus(Decimal.max(new Decimal(line.qty ?? "0").minus(receivedQty(po, line.item)), 0)),
    new Decimal(0),
  );

/** A vendor's confirmed orders with something left to receive. */
export const openOrders = (vendor: string) =>
  posted("purchaseOrder", vendor).filter(
    (po) => po.status !== "draft" && outstandingUnits(po).greaterThan(0),
  );

/** How much of a receipt line the posted bills have taken. */
export const billedQty = (gr: string, po: string, item: string) =>
  billsOf(BY_ID.get(gr)!)
    .flatMap((bill) => bill.lines)
    .filter((line) => line.gr === gr && line.po === po && line.item === item)
    .reduce((sum, line) => sum.plus(line.qty ?? "0"), new Decimal(0));

export const unbilledQty = (gr: string, po: string, item: string, received: string) =>
  Decimal.max(new Decimal(received).minus(billedQty(gr, po, item)), 0);

export const unbilledUnits = (gr: Doc) =>
  gr.lines.reduce(
    (sum, line) => sum.plus(unbilledQty(gr.id, line.po!, line.item, line.qty ?? "0")),
    new Decimal(0),
  );

/** A vendor's posted receipts with something left to bill. */
export const unbilledReceipts = (vendor: string) =>
  posted("goodsReceipt", vendor).filter((gr) => unbilledUnits(gr).greaterThan(0));

export const openAmount = (bill: Doc) => money0(bill, "total").minus(paidOn(bill));

/** A vendor's posted bills with something left to pay, the one due first at the top. */
export const openBills = (vendor: string) =>
  posted("bill", vendor)
    .filter((bill) => openAmount(bill).greaterThan(0))
    .sort((a, b) => (a.second ?? a.date).localeCompare(b.second ?? b.date));

/** A sample document's files as the upload shelf holds them. */
export const shelfFiles = (id?: string): EditableAttachment[] =>
  (id ? (ATTACHMENTS[id] ?? []) : []).map(({ id, kind, name, size, mime, url, by, at }) => ({
    id,
    kind,
    name,
    size,
    mime,
    url,
    by,
    at,
    local: false,
  }));

/**
 * Why a document cannot start a new `stage` document, or null when it can: not confirmed or
 * posted yet (a draft, or waiting for approval), cancelled, or nothing left to receive, bill or
 * pay.
 */
export function sourceBlock(
  stage: FromSourceStage,
  source: Doc,
): "notReady" | "cancelled" | "done" | null {
  if (source.status === "cancelled") return "cancelled";
  if (isUnposted(source)) return "notReady";
  const left =
    stage === "goodsReceipt"
      ? outstandingUnits(source).greaterThan(0)
      : stage === "bill"
        ? unbilledUnits(source).greaterThan(0)
        : openAmount(source).greaterThan(0);
  return left ? null : "done";
}
