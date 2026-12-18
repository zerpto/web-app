// The other sample vendors' documents, in the same shape as the sample chain. Kept apart from
// `DOCS`, which the sample vendor's own pages read. No API.

import type { BillDetails, Doc, GoodsReceiptDetails, PaymentDetails } from "./dummy-data";

const BEARING = {
  item: "BR-UCP-210",
  description: "Pillow block bearing UCP 210",
  unit: "pcs",
  price: "350000",
};
const BELT = { item: "VB-B-75", description: "V-belt B75", unit: "pcs", price: "150000" };

const billFacts = (subtotal: string, tax: string, total: string, paid: string, open: string) => [
  { key: "paid" as const, money: paid },
  { key: "openBalance" as const, money: open },
  { key: "subtotal" as const, money: subtotal },
  { key: "tax" as const, money: tax },
  { key: "total" as const, money: total },
];

export const OTHER_VENDOR_DOCS: Doc[] = [
  // An order with no page of its own: it only gives the receipts their ordered quantities.
  {
    id: "PO-2026-0258",
    vendor: "VND-0045",
    stage: "purchaseOrder",
    from: [],
    date: "2026-11-26",
    second: "2026-12-10",
    status: "partiallyReceived",
    tone: "brand",
    state: "partial",
    amount: "39960000",
    facts: [
      { key: "received", text: "96%" },
      { key: "openBalance", money: "25060000" },
      { key: "subtotal", money: "36000000" },
      { key: "tax", money: "3960000" },
      { key: "total", money: "39960000" },
    ],
    lines: [
      { ...BEARING, qty: "60", amount: "21000000" },
      { ...BELT, qty: "100", amount: "15000000" },
    ],
  },
  {
    id: "GR-2026-0183",
    vendor: "VND-0045",
    stage: "goodsReceipt",
    from: ["PO-2026-0258"],
    date: "2026-11-29",
    status: "billed",
    tone: "success",
    state: "done",
    amount: "30000000",
    facts: [
      { key: "warehouse", text: "Gudang Cikarang" },
      { key: "total", money: "30000000" },
    ],
    lines: [
      { ...BEARING, po: "PO-2026-0258", qty: "60", amount: "21000000" },
      { ...BELT, po: "PO-2026-0258", qty: "60", amount: "9000000" },
    ],
  },
  {
    id: "GR-2026-0198",
    vendor: "VND-0045",
    stage: "goodsReceipt",
    from: ["PO-2026-0258"],
    date: "2026-12-09",
    status: "posted",
    tone: "brand",
    state: "open",
    amount: "4500000",
    facts: [
      { key: "warehouse", text: "Gudang Cikarang" },
      { key: "total", money: "4500000" },
    ],
    lines: [{ ...BELT, po: "PO-2026-0258", qty: "30", amount: "4500000" }],
  },
  {
    id: "BIL-2026-0107",
    vendor: "VND-0044",
    stage: "bill",
    from: [],
    date: "2026-11-21",
    second: "2026-11-28",
    status: "overdue",
    tone: "warning",
    state: "open",
    amount: "7325000",
    facts: billFacts("7325000", "0", "7325000", "0", "7325000"),
    lines: [
      {
        item: "FREIGHT",
        description: "Freight, Surabaya to Gudang Cikarang",
        qty: "1",
        unit: "trip",
        price: "7325000",
        amount: "7325000",
      },
    ],
  },
  {
    id: "BIL-2026-0119",
    vendor: "VND-0043",
    stage: "bill",
    from: [],
    date: "2026-12-06",
    second: "2026-12-20",
    status: "unpaid",
    tone: "neutral",
    state: "open",
    amount: "4850000",
    facts: billFacts("4850000", "0", "4850000", "0", "4850000"),
    lines: [
      {
        item: "CTN-L",
        description: "Carton box, large, printed",
        qty: "970",
        unit: "pcs",
        price: "5000",
        amount: "4850000",
      },
    ],
  },
  {
    id: "BIL-2026-0151",
    vendor: "VND-0045",
    stage: "bill",
    from: ["GR-2026-0183"],
    date: "2026-11-29",
    second: "2026-12-29",
    status: "partiallyPaid",
    tone: "brand",
    state: "partial",
    amount: "33300000",
    facts: billFacts("30000000", "3300000", "33300000", "14900000", "18400000"),
    lines: [
      { ...BEARING, po: "PO-2026-0258", gr: "GR-2026-0183", qty: "60", amount: "21000000" },
      { ...BELT, po: "PO-2026-0258", gr: "GR-2026-0183", qty: "60", amount: "9000000" },
    ],
  },
  {
    id: "APY-2026-0096",
    vendor: "VND-0045",
    stage: "payment",
    from: ["BIL-2026-0151"],
    date: "2026-12-04",
    status: "posted",
    tone: "success",
    state: "done",
    amount: "14900000",
    facts: [
      { key: "method", text: "Bank transfer · Mandiri" },
      { key: "allocated", money: "14900000" },
    ],
    lines: [{ item: "BIL-2026-0151", description: "Part payment", amount: "14900000" }],
  },
];

const RUDI = { name: "Rudi Hartono", title: "Warehouse Supervisor" };
const MAYA = { name: "Maya Putri", title: "AP Officer" };

export const OTHER_GR_DETAILS: Record<string, GoodsReceiptDetails> = {
  "GR-2026-0183": {
    warehouse: "Gudang Cikarang",
    receivedBy: RUDI,
    deliveryNote: "SJ-BPT-26-0412",
    vehicle: "B 9451 CDE · Yanto",
    receivedAt: "2026-11-29T11:15:00+07:00",
    notes: ["Bearings complete; belts partly."],
  },
  "GR-2026-0198": {
    warehouse: "Gudang Cikarang",
    receivedBy: RUDI,
    deliveryNote: "SJ-BPT-26-0447",
    vehicle: "B 9451 CDE · Yanto",
    receivedAt: "2026-12-09T14:05:00+07:00",
    notes: ["10 belts still to come."],
  },
};

export const OTHER_BILL_DETAILS: Record<string, BillDetails> = {
  "BIL-2026-0107": {
    vendorInvoice: "LKN/26/11/0873",
    vendorInvoiceDate: "2026-11-21",
    taxInvoice: "—",
    paymentTerms: "Net 7",
    enteredBy: MAYA,
    notes: ["Freight billed on its own, with no receipt."],
  },
  "BIL-2026-0119": {
    vendorInvoice: "KJP-12/2026/0231",
    vendorInvoiceDate: "2026-12-06",
    taxInvoice: "—",
    paymentTerms: "Net 14",
    enteredBy: MAYA,
    notes: [],
  },
  "BIL-2026-0151": {
    vendorInvoice: "INV-BPT-2026-0975",
    vendorInvoiceDate: "2026-11-29",
    taxInvoice: "010.000-26.00009750",
    paymentTerms: "Net 30",
    enteredBy: MAYA,
    notes: ["Part paid; the rest on the due date."],
  },
};

export const OTHER_PAYMENT_DETAILS: Record<string, PaymentDetails> = {
  "APY-2026-0096": {
    fromAccount: { bank: "Mandiri", number: "137-00-1234567-8", name: "Operasional 2" },
    toAccount: { bank: "BCA", number: "731-0456-221", holder: "PT Baja Prima Teknik" },
    reference: "MDR/20261204/117602",
    executedAt: "2026-12-04T11:20:00+07:00",
    enteredBy: { name: "Lina Marlina", title: "Treasury Officer" },
    approvedBy: { name: "Hendra Kurniawan", title: "Head of Procurement" },
    notes: ["First instalment, as agreed."],
  },
};
