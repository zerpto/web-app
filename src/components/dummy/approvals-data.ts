// Sample approval requests: what waits for the signed-in approver, what waits for someone else,
// and what was decided. The persona is Hendra Kurniawan, who approves in the other sample pages.

import Decimal from "decimal.js";
import { BY_ID, docHref, PATH, VENDOR, PO_PATH } from "./dummy-data";
import { CUSTOMER_BY_CODE, SALES_BY_ID, salesHref, TAX_RATE, totalOf } from "./sales/sales-data";

export const APPROVALS_PATH = `${PATH}/approvals`;

/** "Now" for the sample, so waiting times stay the same from one visit to the next. */
export const NOW = "2026-12-11T10:00:00+07:00";

export const ME = { name: "Hendra Kurniawan", title: "Head of Procurement" };

export type ApprovalKind = "purchaseOrder" | "bill" | "vendorPayment" | "salesOrder";

/** Why the rule caught it: message keys under `dummy.approvals.reasons`. */
export type ApprovalReason =
  "poOverLimit" | "paymentOverLimit" | "billOutsideTolerance" | "discountOverLimit";

type Person = { name: string; title: string };

export type ApprovalLine = { description: string; qty?: string; price?: string; amount: string };

export type ApprovalRequest = {
  id: string;
  kind: ApprovalKind;
  number: string;
  /** The document's page, when the sample has one. */
  href?: string;
  party: string;
  amount: string;
  reason: ApprovalReason;
  /** Values for the reason text: the limit, the difference. */
  values: Record<string, string>;
  requestedBy: Person;
  requestedAt: string;
  note?: string;
  /** Who decides: the persona, or someone else. */
  approver: Person;
  /** A rule with more than one step: which step this is. */
  step?: { at: number; of: number };
  status: "pending" | "approved" | "rejected";
  decidedAt?: string;
  comment?: string;
  lines?: ApprovalLine[];
  /** Other documents worth opening while deciding. */
  related?: { number: string; href?: string }[];
};

const LINA = { name: "Lina Marlina", title: "Treasury Officer" };
const ANDI = { name: "Andi Wijaya", title: "Purchasing Officer" };
const MAYA = { name: "Maya Putri", title: "AP Officer" };
const DIAN = { name: "Dian Puspita", title: "Sales Executive" };
const SALES_MANAGER = { name: "Sari Wulandari", title: "Sales Manager" };
export const DIRECTOR = { name: "Budi Hartanto", title: "Director" };

const withTax = (subtotal: number) =>
  new Decimal(subtotal).plus(new Decimal(subtotal).times(TAX_RATE).toDecimalPlaces(0)).toString();

const overdueBill = BY_ID.get("BIL-2026-0131")!;
const draftOrder = SALES_BY_ID.get("SO-2026-0318")!;

export const APPROVALS: ApprovalRequest[] = [
  // ---- Waiting for you ----
  {
    id: "APR-2026-0062",
    kind: "vendorPayment",
    number: "APY-2026-0107",
    href: docHref(BY_ID.get("APY-2026-0107")!),
    party: VENDOR.name,
    amount: overdueBill.amount,
    reason: "paymentOverLimit",
    values: { limit: "10000000" },
    requestedBy: LINA,
    requestedAt: "2026-12-11T08:40:00+07:00",
    note: "Settles BIL-2026-0131, overdue since 5 December. The vendor called about it this morning.",
    approver: ME,
    status: "pending",
    lines: [
      { description: "BIL-2026-0131 · settles the bill in full", amount: overdueBill.amount },
    ],
    related: [{ number: overdueBill.id, href: docHref(overdueBill) }],
  },
  {
    id: "APR-2026-0060",
    kind: "purchaseOrder",
    number: "PO-2026-0273",
    party: VENDOR.name,
    amount: withTax(43_400_000),
    reason: "poOverLimit",
    values: { limit: "25000000" },
    requestedBy: ANDI,
    requestedAt: "2026-12-10T15:20:00+07:00",
    note: "Restock for the January production run. Same prices as PO-2026-0254.",
    approver: ME,
    step: { at: 1, of: 2 },
    status: "pending",
    lines: [
      {
        description: "SS-304-2MM · Stainless sheet 304, 2 mm",
        qty: "80",
        price: "385000",
        amount: "30800000",
      },
      {
        description: "HB-M10-100 · Hex bolt M10, box of 100",
        qty: "60",
        price: "210000",
        amount: "12600000",
      },
    ],
    related: [{ number: "PO-2026-0254", href: `${PO_PATH}/PO-2026-0254` }],
  },
  {
    id: "APR-2026-0059",
    kind: "bill",
    number: "BIL-2026-0161",
    href: docHref(BY_ID.get("BIL-2026-0161")!),
    party: VENDOR.name,
    amount: BY_ID.get("BIL-2026-0161")!.amount,
    reason: "billOutsideTolerance",
    values: { difference: "4.2", tolerance: "2" },
    requestedBy: MAYA,
    requestedAt: "2026-12-10T16:45:00+07:00",
    note: "The vendor used its January price list early. Approve it, or reject and ask for a credit note.",
    approver: ME,
    status: "pending",
    lines: [
      {
        description: "HB-M10-100 · Hex bolt M10, box of 100 (ordered at 210,000)",
        qty: "40",
        price: "218820",
        amount: "8752800",
      },
    ],
  },

  // ---- Waiting for someone else ----
  {
    id: "APR-2026-0061",
    kind: "salesOrder",
    number: draftOrder.id,
    href: salesHref(draftOrder),
    party: CUSTOMER_BY_CODE.get(draftOrder.customer)?.name ?? draftOrder.customer,
    amount: totalOf(draftOrder).toString(),
    reason: "discountOverLimit",
    values: { discount: "12", limit: "10" },
    requestedBy: DIAN,
    requestedAt: "2026-12-11T09:30:00+07:00",
    note: "Year-end volume deal: the customer commits to its first-quarter orders.",
    approver: SALES_MANAGER,
    status: "pending",
  },
  {
    id: "APR-2026-0058",
    kind: "purchaseOrder",
    number: "PO-2026-0275",
    party: VENDOR.name,
    amount: withTax(115_600_000),
    reason: "poOverLimit",
    values: { limit: "100000000" },
    requestedBy: ANDI,
    requestedAt: "2026-12-09T11:10:00+07:00",
    note: "Annual contract for welding consumables. You approved step 1 on 10 December.",
    approver: DIRECTOR,
    step: { at: 2, of: 2 },
    status: "pending",
  },

  // ---- Decided ----
  {
    id: "APR-2026-0057",
    kind: "vendorPayment",
    number: "APY-2026-0104",
    href: docHref(BY_ID.get("APY-2026-0104")!),
    party: VENDOR.name,
    amount: "21036500",
    reason: "paymentOverLimit",
    values: { limit: "10000000" },
    requestedBy: LINA,
    requestedAt: "2026-12-10T16:35:00+07:00",
    approver: ME,
    status: "approved",
    decidedAt: "2026-12-10T17:05:00+07:00",
  },
  {
    id: "APR-2026-0055",
    kind: "purchaseOrder",
    number: "PO-2026-0270",
    href: docHref(BY_ID.get("PO-2026-0270")!),
    party: VENDOR.name,
    amount: BY_ID.get("PO-2026-0270")!.amount,
    reason: "poOverLimit",
    values: { limit: "25000000" },
    requestedBy: ANDI,
    requestedAt: "2026-12-07T15:12:00+07:00",
    approver: ME,
    status: "approved",
    decidedAt: "2026-12-08T09:05:00+07:00",
    comment: "Fine for the quarterly restock.",
  },
  {
    id: "APR-2026-0054",
    kind: "purchaseOrder",
    number: "PO-2026-0268",
    party: VENDOR.name,
    amount: withTax(25_000_000),
    reason: "poOverLimit",
    values: { limit: "25000000" },
    requestedBy: MAYA,
    requestedAt: "2026-12-01T10:02:00+07:00",
    approver: ME,
    status: "rejected",
    decidedAt: "2026-12-01T13:50:00+07:00",
    comment: "Duplicate of PO-2026-0262: order once for both lines.",
  },
  {
    id: "APR-2026-0051",
    kind: "purchaseOrder",
    number: "PO-2026-0241",
    href: docHref(BY_ID.get("PO-2026-0241")!),
    party: VENDOR.name,
    amount: BY_ID.get("PO-2026-0241")!.amount,
    reason: "poOverLimit",
    values: { limit: "25000000" },
    requestedBy: MAYA,
    requestedAt: "2026-11-24T09:05:00+07:00",
    approver: ME,
    status: "approved",
    decidedAt: "2026-11-24T13:40:00+07:00",
  },
];

export const isMine = (request: ApprovalRequest) => request.approver.name === ME.name;

/** What waits for the persona: the dashboard's count and total. */
export function pendingForMe() {
  const rows = APPROVALS.filter((request) => request.status === "pending" && isMine(request));
  return {
    count: rows.length,
    amount: rows.reduce((total, request) => total.plus(request.amount), new Decimal(0)),
    href: rows.length === 1 ? `${APPROVALS_PATH}?review=${rows[0].id}` : APPROVALS_PATH,
  };
}
