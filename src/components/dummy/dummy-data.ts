// Sample data for the dummy document-flow pages. No API, no extension.

import Decimal from "decimal.js";
import {
  OTHER_BILL_DETAILS,
  OTHER_GR_DETAILS,
  OTHER_PAYMENT_DETAILS,
  OTHER_VENDOR_DOCS,
} from "./purchase-records-data";

export const PATH = "/dummy";
/** The dummy routes mirror the real app's: `/dummy` + the real service path (each service's manifest.yaml). Every link is built from these. */
export const PO_PATH = `${PATH}/order/purchasing`;
export const GR_PATH = `${PATH}/fulfillment/receipts`;
export const BILL_PATH = `${PATH}/invoicing/bills`;
export const PAYMENT_PATH = `${PATH}/payment/ap`;
export const VENDORS_PATH = `${PATH}/partner/vendors`;
export const CUSTOMERS_PATH = `${PATH}/partner/customers`;
export const ITEMS_PATH = `${PATH}/inventory/items`;

export const VENDOR = {
  name: "PT Sumber Makmur Abadi",
  code: "VND-0042",
  logo: "/dummy/vendors/sumber-makmur-abadi.svg",
  category: "Raw materials",
  contactPerson: "Budi Santoso",
  email: "purchasing@sumbermakmur.co.id",
  phone: "+62 21 5550 1234",
  taxId: "01.234.567.8-901.000",
  paymentTermsDays: 30,
  address: "Jl. Gatot Subroto No. 12, Jakarta Selatan, DKI Jakarta 12930",
  currency: "IDR",
  outstanding: "31634100",
  overdue: "16516800",
  openOrders: 3,
  lastPurchase: "2026-11-24",
};

/** The stages in flow order, left to right. */
export const STAGES = ["quotation", "purchaseOrder", "goodsReceipt", "bill", "payment"] as const;
export type Stage = (typeof STAGES)[number];

export type Tone = "neutral" | "brand" | "success" | "warning";

/** How far the flow has moved on from a document: done, part of the way, or not yet. */
export type FlowState = "done" | "partial" | "open";

export type FactKey =
  | "received"
  | "billed"
  | "paid"
  | "openBalance"
  | "subtotal"
  | "tax"
  | "total"
  | "method"
  | "warehouse"
  | "allocated";

export type Fact = { key: FactKey; text?: string; money?: string };

export type Line = {
  item: string;
  /** On receipt and bill lines: the purchase order the line belongs to (`po_line_id` in the API). */
  po?: string;
  /** On bill lines: the goods receipt the line bills. Absent on charges with no receipt (freight). */
  gr?: string;
  description: string;
  qty?: string;
  unit?: string;
  price?: string;
  amount: string;
};

export type Doc = {
  /** The document number, also its id here. */
  id: string;
  /** The vendor's code; left out for the sample vendor (`VENDOR`). */
  vendor?: string;
  stage: Stage;
  /** The documents of the previous stage this one came from. */
  from: string[];
  date: string;
  second?: string;
  status: string;
  tone: Tone;
  state: FlowState;
  amount: string;
  facts: Fact[];
  lines: Line[];
};

/** Item code prefix → its picture in `public/dummy/items`, one per product family. */
const ITEM_PICTURES: [prefix: string, picture: string][] = [
  ["SS-", "sheet"],
  ["AL-", "sheet"],
  ["HB-", "bolt"],
  ["HN-", "nut"],
  ["FW-", "washer"],
  ["GS-", "gasket"],
  ["BV-", "valve"],
  ["PP-", "pipe"],
  ["EL-", "elbow"],
  ["WR-", "welding"],
  ["CD-", "disc"],
  ["BR-", "bearing"],
  ["VB-", "belt"],
  ["HH-", "hose"],
  ["CB-", "cable"],
  ["CU-", "copper"],
  ["PT-", "paint"],
  ["LB-", "oil"],
  ["SG-", "glove"],
  ["PK-", "crate"],
];

export function itemImage(code: string) {
  const picture = ITEM_PICTURES.find(([prefix]) => code.startsWith(prefix))?.[1];
  return picture ? `/dummy/items/${picture}.svg` : undefined;
}

export const LINES_PO: Line[] = [
  {
    item: "SS-304-2MM",
    unit: "sheet",
    description: "Stainless sheet 304, 2 mm",
    qty: "120",
    price: "385000",
    amount: "46200000",
  },
  {
    item: "HB-M10-100",
    unit: "box",
    description: "Hex bolt M10, box of 100",
    qty: "80",
    price: "210000",
    amount: "16800000",
  },
  {
    item: "PK-CRATE-L",
    unit: "pcs",
    description: "Wooden packing crate, large",
    qty: "50",
    price: "175000",
    amount: "8750000",
  },
];

export const HALF_BOLTS: Line = { ...LINES_PO[1], qty: "40", amount: "8400000" };

const LINES_PO_2: Line[] = [
  {
    item: "AL-6061-3MM",
    description: "Aluminium plate 6061, 3 mm",
    qty: "40",
    unit: "sheet",
    price: "620000",
    amount: "24800000",
  },
  {
    item: "WR-E7018-5KG",
    description: "Welding rod E7018, 5 kg pack",
    qty: "40",
    unit: "box",
    price: "200000",
    amount: "8000000",
  },
];

const LINES_PO_3: Line[] = [
  {
    item: "GS-SPW-4IN",
    description: "Spiral wound gasket, 4 in",
    qty: "60",
    unit: "pcs",
    price: "95000",
    amount: "5700000",
  },
  // The same bolts as PO-2026-0254 and the same welding rods as PO-2026-0241: receipts must match
  // lines by order, not by item code alone.
  { ...LINES_PO[1], qty: "40", amount: "8400000" },
  { ...LINES_PO_2[1], qty: "20", amount: "4000000" },
];

/** The lines as received or billed against `po`. */
const forPo = (po: string, lines: Line[]): Line[] => lines.map((line) => ({ ...line, po }));

/** Bill lines for the receipt `gr`. */
const forGr = (gr: string, lines: Line[]): Line[] => lines.map((line) => ({ ...line, gr }));

const RECEIVED_PO_2 = forPo("PO-2026-0241", [
  { ...LINES_PO_2[0], qty: "24", amount: "14880000" },
  { ...LINES_PO_2[1], qty: "24", amount: "4800000" },
]);

/** One delivery for two orders: the rest of PO-2026-0241 and all of PO-2026-0262. */
const RECEIVED_SHARED = [
  ...forPo("PO-2026-0241", [
    { ...LINES_PO_2[0], qty: "16", amount: "9920000" },
    { ...LINES_PO_2[1], qty: "16", amount: "3200000" },
  ]),
  ...forPo("PO-2026-0262", LINES_PO_3),
];

/**
 * A long order (100 lines) to see how the pages hold up with many rows: 20 product families in 5
 * sizes each. Prices and quantities are fixed, not random, so the page is the same on every load.
 */
const BULK_FAMILIES: {
  code: string;
  name: string;
  unit: string;
  sizes: [code: string, label: string][];
  price: number;
}[] = [
  {
    code: "SS-304",
    name: "Stainless sheet 304",
    unit: "sheet",
    price: 240000,
    sizes: [
      ["1MM", "1 mm"],
      ["1.5MM", "1.5 mm"],
      ["3MM", "3 mm"],
      ["4MM", "4 mm"],
      ["5MM", "5 mm"],
    ],
  },
  {
    code: "AL-6061",
    name: "Aluminium plate 6061",
    unit: "sheet",
    price: 410000,
    sizes: [
      ["2MM", "2 mm"],
      ["4MM", "4 mm"],
      ["5MM", "5 mm"],
      ["6MM", "6 mm"],
      ["8MM", "8 mm"],
    ],
  },
  {
    code: "HB",
    name: "Hex bolt, box of 100",
    unit: "box",
    price: 95000,
    sizes: [
      ["M6-50", "M6 x 50"],
      ["M8-60", "M8 x 60"],
      ["M12-80", "M12 x 80"],
      ["M16-100", "M16 x 100"],
      ["M20-120", "M20 x 120"],
    ],
  },
  {
    code: "HN",
    name: "Hex nut, box of 100",
    unit: "box",
    price: 42000,
    sizes: [
      ["M6", "M6"],
      ["M8", "M8"],
      ["M10", "M10"],
      ["M12", "M12"],
      ["M16", "M16"],
    ],
  },
  {
    code: "FW",
    name: "Flat washer, box of 200",
    unit: "box",
    price: 28000,
    sizes: [
      ["M6", "M6"],
      ["M8", "M8"],
      ["M10", "M10"],
      ["M12", "M12"],
      ["M16", "M16"],
    ],
  },
  {
    code: "GS-SPW",
    name: "Spiral wound gasket",
    unit: "pcs",
    price: 48000,
    sizes: [
      ["1IN", "1 in"],
      ["2IN", "2 in"],
      ["3IN", "3 in"],
      ["6IN", "6 in"],
      ["8IN", "8 in"],
    ],
  },
  {
    code: "BV-316",
    name: "Ball valve SS316, threaded",
    unit: "pcs",
    price: 185000,
    sizes: [
      ["050", "1/2 in"],
      ["075", "3/4 in"],
      ["100", "1 in"],
      ["150", "1-1/2 in"],
      ["200", "2 in"],
    ],
  },
  {
    code: "PP-S40",
    name: "Seamless pipe SCH40, 6 m",
    unit: "length",
    price: 520000,
    sizes: [
      ["050", "1/2 in"],
      ["075", "3/4 in"],
      ["100", "1 in"],
      ["150", "1-1/2 in"],
      ["200", "2 in"],
    ],
  },
  {
    code: "EL-90",
    name: "Pipe elbow 90°, butt weld",
    unit: "pcs",
    price: 36000,
    sizes: [
      ["050", "1/2 in"],
      ["075", "3/4 in"],
      ["100", "1 in"],
      ["150", "1-1/2 in"],
      ["200", "2 in"],
    ],
  },
  {
    code: "WR-E6013",
    name: "Welding rod E6013, 5 kg pack",
    unit: "box",
    price: 165000,
    sizes: [
      ["20", "2.0 mm"],
      ["26", "2.6 mm"],
      ["32", "3.2 mm"],
      ["40", "4.0 mm"],
      ["50", "5.0 mm"],
    ],
  },
  {
    code: "CD",
    name: "Cutting disc, box of 25",
    unit: "box",
    price: 120000,
    sizes: [
      ["4IN", "4 in"],
      ["5IN", "5 in"],
      ["7IN", "7 in"],
      ["9IN", "9 in"],
      ["14IN", "14 in"],
    ],
  },
  {
    code: "BR-62",
    name: "Deep groove ball bearing",
    unit: "pcs",
    price: 54000,
    sizes: [
      ["01", "6201-2RS"],
      ["02", "6202-2RS"],
      ["03", "6203-2RS"],
      ["04", "6204-2RS"],
      ["05", "6205-2RS"],
    ],
  },
  {
    code: "VB-A",
    name: "V-belt, A section",
    unit: "pcs",
    price: 46000,
    sizes: [
      ["40", "A40"],
      ["45", "A45"],
      ["50", "A50"],
      ["55", "A55"],
      ["60", "A60"],
    ],
  },
  {
    code: "HH-2SN",
    name: "Hydraulic hose 2SN, per metre",
    unit: "m",
    price: 78000,
    sizes: [
      ["06", "1/4 in"],
      ["08", "5/16 in"],
      ["10", "3/8 in"],
      ["12", "1/2 in"],
      ["16", "5/8 in"],
    ],
  },
  {
    code: "CB-NYY",
    name: "Power cable NYY 3 core, 50 m roll",
    unit: "roll",
    price: 690000,
    sizes: [
      ["1.5", "1.5 mm²"],
      ["2.5", "2.5 mm²"],
      ["4", "4 mm²"],
      ["6", "6 mm²"],
      ["10", "10 mm²"],
    ],
  },
  {
    code: "CU-PIPE",
    name: "Copper pipe, 15 m coil",
    unit: "coil",
    price: 880000,
    sizes: [
      ["025", "1/4 in"],
      ["038", "3/8 in"],
      ["050", "1/2 in"],
      ["063", "5/8 in"],
      ["075", "3/4 in"],
    ],
  },
  {
    code: "PT-EPX",
    name: "Epoxy primer, 5 L can",
    unit: "can",
    price: 455000,
    sizes: [
      ["GRY", "grey"],
      ["RED", "red oxide"],
      ["WHT", "white"],
      ["BLK", "black"],
      ["GRN", "green"],
    ],
  },
  {
    code: "LB-HYD",
    name: "Hydraulic oil, 20 L pail",
    unit: "pail",
    price: 610000,
    sizes: [
      ["32", "ISO VG 32"],
      ["46", "ISO VG 46"],
      ["68", "ISO VG 68"],
      ["100", "ISO VG 100"],
      ["150", "ISO VG 150"],
    ],
  },
  {
    code: "SG-NIT",
    name: "Nitrile work gloves, pack of 12",
    unit: "pack",
    price: 68000,
    sizes: [
      ["S", "size S"],
      ["M", "size M"],
      ["L", "size L"],
      ["XL", "size XL"],
      ["XXL", "size XXL"],
    ],
  },
  {
    code: "PK-CRATE",
    name: "Wooden packing crate",
    unit: "pcs",
    price: 120000,
    sizes: [
      ["S", "small"],
      ["M", "medium"],
      ["XL", "extra large"],
      ["PAL", "pallet 1200 x 1000"],
      ["PAL-HD", "heavy-duty pallet"],
    ],
  },
];

const BULK_QTY = [10, 20, 24, 30, 40, 50, 60, 80, 100, 120];

const LINES_BULK: Line[] = BULK_FAMILIES.flatMap((family, f) =>
  family.sizes.map(([code, label], i) => {
    // Bigger sizes cost more: +35% a step, rounded to the thousand.
    const price = new Decimal(family.price)
      .times(1 + i * 0.35)
      .div(1000)
      .round()
      .times(1000);
    const qty = BULK_QTY[(f * 3 + i * 7) % BULK_QTY.length];
    return {
      item: `${family.code}-${code}`,
      description: `${family.name}, ${label}`,
      qty: String(qty),
      unit: family.unit,
      price: price.toString(),
      amount: price.times(qty).toString(),
    };
  }),
);

const BULK_SUBTOTAL = LINES_BULK.reduce((sum, line) => sum.plus(line.amount), new Decimal(0));
const BULK_TAX = BULK_SUBTOTAL.times("0.11").toDecimalPlaces(0);
const BULK_TOTAL = BULK_SUBTOTAL.plus(BULK_TAX);

export const DOCS: Doc[] = [
  // The chain the page opens on: RFQ-0109 → PO-0254 → two receipts → two bills → two payments.
  {
    id: "RFQ-2026-0109",
    stage: "quotation",
    from: [],
    date: "2026-11-18",
    second: "2026-12-02",
    status: "accepted",
    tone: "success",
    state: "done",
    amount: "79642500",
    facts: [
      { key: "subtotal", money: "71750000" },
      { key: "tax", money: "7892500" },
      { key: "total", money: "79642500" },
    ],
    lines: LINES_PO,
  },
  {
    id: "PO-2026-0254",
    stage: "purchaseOrder",
    from: ["RFQ-2026-0109"],
    date: "2026-11-21",
    second: "2026-12-05",
    status: "fullyBilled",
    tone: "success",
    state: "done",
    amount: "79642500",
    facts: [
      { key: "received", text: "100%" },
      { key: "billed", text: "100%" },
      { key: "paid", money: "79642500" },
      { key: "openBalance", money: "0" },
      { key: "subtotal", money: "71750000" },
      { key: "tax", money: "7892500" },
      { key: "total", money: "79642500" },
    ],
    lines: LINES_PO,
  },
  {
    id: "GR-2026-0187",
    stage: "goodsReceipt",
    from: ["PO-2026-0254"],
    date: "2026-12-03",
    status: "billed",
    tone: "success",
    state: "done",
    amount: "54600000",
    facts: [
      { key: "warehouse", text: "Gudang Cikarang" },
      { key: "total", money: "54600000" },
    ],
    lines: forPo("PO-2026-0254", [LINES_PO[0], HALF_BOLTS]),
  },
  {
    id: "GR-2026-0190",
    stage: "goodsReceipt",
    from: ["PO-2026-0254"],
    date: "2026-12-09",
    status: "billed",
    tone: "success",
    state: "done",
    amount: "17150000",
    facts: [
      { key: "warehouse", text: "Gudang Cikarang" },
      { key: "total", money: "17150000" },
    ],
    lines: forPo("PO-2026-0254", [HALF_BOLTS, LINES_PO[2]]),
  },
  {
    id: "BIL-2026-0142",
    stage: "bill",
    from: ["GR-2026-0187"],
    date: "2026-12-04",
    second: "2027-01-03",
    status: "paid",
    tone: "success",
    state: "done",
    amount: "60606000",
    facts: [
      { key: "paid", money: "60606000" },
      { key: "openBalance", money: "0" },
      { key: "subtotal", money: "54600000" },
      { key: "tax", money: "6006000" },
      { key: "total", money: "60606000" },
    ],
    lines: forGr("GR-2026-0187", forPo("PO-2026-0254", [LINES_PO[0], HALF_BOLTS])),
  },
  {
    id: "BIL-2026-0150",
    stage: "bill",
    from: ["GR-2026-0190"],
    date: "2026-12-09",
    second: "2027-01-08",
    status: "paid",
    tone: "success",
    state: "done",
    amount: "19036500",
    facts: [
      { key: "paid", money: "19036500" },
      { key: "openBalance", money: "0" },
      { key: "subtotal", money: "17150000" },
      { key: "tax", money: "1886500" },
      { key: "total", money: "19036500" },
    ],
    lines: forGr("GR-2026-0190", forPo("PO-2026-0254", [HALF_BOLTS, LINES_PO[2]])),
  },
  {
    id: "APY-2026-0098",
    stage: "payment",
    from: ["BIL-2026-0142"],
    date: "2026-12-06",
    status: "posted",
    tone: "success",
    state: "done",
    amount: "60606000",
    facts: [
      { key: "method", text: "Bank transfer · BCA" },
      { key: "allocated", money: "60606000" },
    ],
    lines: [{ item: "BIL-2026-0142", description: "Settles the bill in full", amount: "60606000" }],
  },
  {
    id: "APY-2026-0101",
    stage: "payment",
    from: ["BIL-2026-0150"],
    date: "2026-12-10",
    status: "posted",
    tone: "success",
    state: "partial",
    amount: "10000000",
    facts: [
      { key: "method", text: "Bank transfer · Mandiri" },
      { key: "allocated", money: "10000000" },
    ],
    lines: [{ item: "BIL-2026-0150", description: "Part payment", amount: "10000000" }],
  },
  {
    // One transfer for two bills: the rest of BIL-2026-0150 and the first part of BIL-2026-0158.
    id: "APY-2026-0104",
    stage: "payment",
    from: ["BIL-2026-0150", "BIL-2026-0158"],
    date: "2026-12-10",
    status: "posted",
    tone: "success",
    state: "done",
    amount: "21036500",
    facts: [
      { key: "method", text: "Bank transfer · BCA" },
      { key: "allocated", money: "21036500" },
    ],
    lines: [
      { item: "BIL-2026-0150", description: "Settles the rest", amount: "9036500" },
      { item: "BIL-2026-0158", description: "Part payment", amount: "12000000" },
    ],
  },

  // The same vendor's other documents: never shown with the chain above, as they are not linked
  // to it. Open `/dummy/order/purchasing/PO-2026-0241` to see their own chain.
  {
    id: "RFQ-2026-0118",
    stage: "quotation",
    from: [],
    date: "2026-12-02",
    second: "2026-12-16",
    status: "sent",
    tone: "brand",
    state: "open",
    amount: "45200000",
    facts: [{ key: "total", money: "45200000" }],
    lines: [],
  },
  {
    id: "PO-2026-0241",
    stage: "purchaseOrder",
    from: [],
    date: "2026-11-24",
    second: "2026-12-03",
    status: "fullyBilled",
    tone: "brand",
    state: "partial",
    amount: "36408000",
    facts: [
      { key: "received", text: "100%" },
      { key: "billed", text: "100%" },
      { key: "paid", money: "0" },
      { key: "openBalance", money: "36408000" },
      { key: "subtotal", money: "32800000" },
      { key: "tax", money: "3608000" },
      { key: "total", money: "36408000" },
    ],
    lines: LINES_PO_2,
  },
  {
    id: "GR-2026-0179",
    stage: "goodsReceipt",
    from: ["PO-2026-0241"],
    date: "2026-11-28",
    status: "billed",
    tone: "success",
    state: "done",
    amount: "19680000",
    facts: [
      { key: "warehouse", text: "Gudang Bekasi" },
      { key: "total", money: "19680000" },
    ],
    lines: RECEIVED_PO_2,
  },
  {
    id: "BIL-2026-0131",
    stage: "bill",
    from: ["GR-2026-0179"],
    date: "2026-11-28",
    second: "2026-12-05",
    status: "overdue",
    tone: "warning",
    state: "open",
    amount: "16516800",
    facts: [
      { key: "paid", money: "0" },
      { key: "openBalance", money: "16516800" },
      { key: "subtotal", money: "14880000" },
      { key: "tax", money: "1636800" },
      { key: "total", money: "16516800" },
    ],
    // The vendor billed the plates first; the welding rods came on BIL-2026-0158.
    lines: forGr("GR-2026-0179", [RECEIVED_PO_2[0]]),
  },
  {
    id: "PO-2026-0262",
    stage: "purchaseOrder",
    from: [],
    date: "2026-12-01",
    second: "2026-12-12",
    status: "fullyReceived",
    tone: "brand",
    state: "partial",
    amount: "20091000",
    facts: [
      { key: "received", text: "100%" },
      { key: "billed", text: "0%" },
      { key: "paid", money: "0" },
      { key: "openBalance", money: "20091000" },
      { key: "subtotal", money: "18100000" },
      { key: "tax", money: "1991000" },
      { key: "total", money: "20091000" },
    ],
    lines: LINES_PO_3,
  },
  {
    id: "GR-2026-0195",
    stage: "goodsReceipt",
    from: ["PO-2026-0241", "PO-2026-0262"],
    date: "2026-12-10",
    status: "partiallyBilled",
    tone: "brand",
    state: "partial",
    amount: "31220000",
    facts: [
      { key: "warehouse", text: "Gudang Bekasi" },
      { key: "total", money: "31220000" },
    ],
    lines: RECEIVED_SHARED,
  },
  {
    // Two receipts and two orders on one bill, a price a little over the order's, and freight.
    id: "BIL-2026-0158",
    stage: "bill",
    from: ["GR-2026-0179", "GR-2026-0195"],
    date: "2026-12-10",
    second: "2027-01-09",
    status: "partiallyPaid",
    tone: "brand",
    state: "partial",
    amount: "27117300",
    facts: [
      { key: "paid", money: "12000000" },
      { key: "openBalance", money: "15117300" },
      { key: "subtotal", money: "24430000" },
      { key: "tax", money: "2687300" },
      { key: "total", money: "27117300" },
    ],
    lines: [
      ...forGr("GR-2026-0179", [RECEIVED_PO_2[1]]),
      ...forGr("GR-2026-0195", RECEIVED_SHARED.slice(0, 2)),
      ...forGr("GR-2026-0195", [{ ...RECEIVED_SHARED[2], price: "96000", amount: "5760000" }]),
      {
        item: "FREIGHT",
        description: "Freight, Jakarta to Gudang Bekasi",
        qty: "1",
        unit: "trip",
        price: "750000",
        amount: "750000",
      },
    ],
  },
  // A long order on its own: sent, nothing received yet. Open `/dummy/order/purchasing/PO-2026-0270`.
  {
    id: "PO-2026-0270",
    stage: "purchaseOrder",
    from: [],
    date: "2026-12-08",
    second: "2026-12-22",
    status: "sent",
    tone: "brand",
    state: "open",
    amount: BULK_TOTAL.toString(),
    facts: [
      { key: "received", text: "0%" },
      { key: "billed", text: "0%" },
      { key: "paid", money: "0" },
      { key: "openBalance", money: BULK_TOTAL.toString() },
      { key: "subtotal", money: BULK_SUBTOTAL.toString() },
      { key: "tax", money: BULK_TAX.toString() },
      { key: "total", money: BULK_TOTAL.toString() },
    ],
    lines: LINES_BULK,
  },
  // Still a draft, so it can be edited. Open `/dummy/order/purchasing/PO-2026-0279/edit`.
  {
    id: "PO-2026-0279",
    stage: "purchaseOrder",
    from: [],
    date: "2026-12-11",
    second: "2026-12-23",
    status: "draft",
    tone: "neutral",
    state: "open",
    amount: "32634000",
    facts: [
      { key: "received", text: "0%" },
      { key: "billed", text: "0%" },
      { key: "paid", money: "0" },
      { key: "openBalance", money: "32634000" },
      { key: "subtotal", money: "29400000" },
      { key: "tax", money: "3234000" },
      { key: "total", money: "32634000" },
    ],
    lines: [
      { ...LINES_PO[0], qty: "60", amount: "23100000" },
      { ...LINES_PO[1], qty: "30", amount: "6300000" },
    ],
  },
];

/**
 * Drafts and documents waiting for approval. They are in neither `DOCS` nor `POSTED_DOCS`, so they
 * count towards no received, billed or paid figure.
 */
export const UNPOSTED_DOCS: Doc[] = [
  draftReceipt(),
  {
    id: "BIL-2026-0161",
    stage: "bill",
    from: ["GR-2026-0195"],
    date: "2026-12-10",
    second: "2027-01-09",
    status: "pendingApproval",
    tone: "warning",
    state: "open",
    amount: "9715608",
    facts: [
      { key: "paid", money: "0" },
      { key: "openBalance", money: "9715608" },
      { key: "subtotal", money: "8752800" },
      { key: "tax", money: "962808" },
      { key: "total", money: "9715608" },
    ],
    // The bolts of GR-2026-0195 at the vendor's January price, 4.2% over the order's.
    lines: forGr("GR-2026-0195", [{ ...RECEIVED_SHARED[3], price: "218820", amount: "8752800" }]),
  },
  {
    id: "BIL-2026-0162",
    stage: "bill",
    from: ["GR-2026-0195"],
    date: "2026-12-11",
    second: "2027-01-10",
    status: "draft",
    tone: "neutral",
    state: "open",
    amount: "4440000",
    facts: [
      { key: "paid", money: "0" },
      { key: "openBalance", money: "4440000" },
      { key: "subtotal", money: "4000000" },
      { key: "tax", money: "440000" },
      { key: "total", money: "4440000" },
    ],
    lines: forGr("GR-2026-0195", [RECEIVED_SHARED[4]]),
  },
  {
    id: "APY-2026-0107",
    stage: "payment",
    from: ["BIL-2026-0131"],
    date: "2026-12-11",
    status: "pendingApproval",
    tone: "warning",
    state: "open",
    amount: "16516800",
    facts: [
      { key: "method", text: "Bank transfer · BCA" },
      { key: "allocated", money: "16516800" },
    ],
    lines: [{ item: "BIL-2026-0131", description: "Settles the bill in full", amount: "16516800" }],
  },
  {
    id: "APY-2026-0108",
    stage: "payment",
    from: ["BIL-2026-0158"],
    date: "2026-12-11",
    status: "draft",
    tone: "neutral",
    state: "open",
    amount: "5000000",
    facts: [
      { key: "method", text: "Bank transfer · BCA" },
      { key: "allocated", money: "5000000" },
    ],
    lines: [{ item: "BIL-2026-0158", description: "Part payment", amount: "5000000" }],
  },
];

/** A draft receipt of the first eight lines of the long order. */
function draftReceipt(): Doc {
  const lines = forPo("PO-2026-0270", LINES_BULK.slice(0, 8));
  const amount = lines.reduce((sum, line) => sum.plus(line.amount), new Decimal(0)).toString();
  return {
    id: "GR-2026-0201",
    stage: "goodsReceipt",
    from: ["PO-2026-0270"],
    date: "2026-12-11",
    status: "draft",
    tone: "neutral",
    state: "open",
    amount,
    facts: [
      { key: "warehouse", text: "Gudang Cikarang" },
      { key: "total", money: amount },
    ],
    lines,
  };
}

/** Every posted document of every vendor. */
export const POSTED_DOCS: Doc[] = [...DOCS, ...OTHER_VENDOR_DOCS];

/** Not yet posted: a draft, or waiting for approval. */
export const isUnposted = (doc: Doc) => doc.status === "draft" || doc.status === "pendingApproval";

export const BY_ID = new Map([...POSTED_DOCS, ...UNPOSTED_DOCS].map((doc) => [doc.id, doc]));
export const childrenOf = (id: string) => POSTED_DOCS.filter((doc) => doc.from.includes(id));

/**
 * The documents linked to `anchor` through the chain: what it came from (and so on back) and what
 * came from it (and so on forward). Siblings are not linked: a PO's other receipt is not related to
 * one receipt.
 */
export function relatedTo(anchor: Doc) {
  const found = new Set<string>();
  const up = (doc: Doc) =>
    doc.from.forEach((id) => {
      const parent = BY_ID.get(id);
      if (parent && !found.has(id)) {
        found.add(id);
        up(parent);
      }
    });
  const down = (id: string) =>
    childrenOf(id).forEach((child) => {
      if (!found.has(child.id)) {
        found.add(child.id);
        down(child.id);
      }
    });
  up(anchor);
  down(anchor.id);
  return found;
}

/** A stage's state from its documents: none when empty, else done, part of the way, or open. */
export function stageState(docs: Doc[]): FlowState | "none" {
  if (docs.length === 0) return "none";
  if (docs.every((doc) => doc.state === "done")) return "done";
  if (docs.some((doc) => doc.state !== "open")) return "partial";
  return "open";
}

/** The page listing a stage's documents for `anchor`, where one exists: the receipts list filtered to a PO. */
export function stageListHref(stage: Stage, anchor: Doc) {
  if (stage === "goodsReceipt" && anchor.stage === "purchaseOrder")
    return `${GR_PATH}?order=${encodeURIComponent(anchor.id)}`;
  return undefined;
}

/**
 * Where a flow-bar segment goes when it is a plain link: its one document's page, else the stage's
 * list page; nowhere when there is neither. (A segment with several documents opens a menu.)
 */
export function stageHref(stage: Stage, anchor: Doc, docs: Doc[]) {
  return docs.length === 1 ? docHref(docs[0]) : stageListHref(stage, anchor);
}

/** The list path of each stage's page; quotations have none yet. */
const PAGE: Partial<Record<Stage, string>> = {
  purchaseOrder: PO_PATH,
  goodsReceipt: GR_PATH,
  bill: BILL_PATH,
  payment: PAYMENT_PATH,
};

/** A document's own page, or undefined for a kind that has no page yet (quotations). */
export function docHref(doc: Doc) {
  // Another vendor's order has no page here.
  if (doc.stage === "purchaseOrder" && doc.vendor) return undefined;
  const page = PAGE[doc.stage];
  return page ? `${page}/${encodeURIComponent(doc.id)}` : undefined;
}

/** The stages a document can be created from another one, with the source's list path and the segment. */
const FROM_SOURCE = {
  goodsReceipt: { list: PO_PATH, segment: "receipts" },
  bill: { list: GR_PATH, segment: "bills" },
  payment: { list: BILL_PATH, segment: "payments" },
} as const;
export type FromSourceStage = keyof typeof FROM_SOURCE;

/** The stage a `stage` document is created from. */
export const SOURCE_STAGE: Record<FromSourceStage, Stage> = {
  goodsReceipt: "purchaseOrder",
  bill: "goodsReceipt",
  payment: "bill",
};

/**
 * The new form of a `stage` document made from `sourceId`, under the source's own address:
 * `/dummy/order/purchasing/PO-1/receipts/new`. Starting with no source uses the flat `/new`.
 */
export function newFromHref(stage: FromSourceStage, sourceId: string) {
  const { list, segment } = FROM_SOURCE[stage];
  return `${list}/${encodeURIComponent(sourceId)}/${segment}/new`;
}

/** The goods receipts of a purchase order, oldest first. */
export function receiptsOf(po: Doc) {
  return childrenOf(po.id)
    .filter((doc) => doc.stage === "goodsReceipt")
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The bills with at least one line billing the receipt `gr`, oldest first. */
export function billsOf(gr: Doc) {
  return POSTED_DOCS.filter(
    (doc) => doc.stage === "bill" && doc.lines.some((line) => line.gr === gr.id),
  ).sort((a, b) => a.date.localeCompare(b.date));
}

/** The payments allocated to a bill, with the amount each allocated to it. */
export function paymentsOf(bill: Doc) {
  return POSTED_DOCS.filter((doc) => doc.stage === "payment" && doc.from.includes(bill.id)).map(
    (payment) => ({
      payment,
      amount: payment.lines.find((line) => line.item === bill.id)?.amount ?? "0",
    }),
  );
}

/** Three-way match tolerances (the purchasing settings): a billed price may differ this much. */
export const MATCH_TOLERANCE = { pricePercent: 2 };

type Person = { name: string; title: string; date?: string };

/** What a purchase order page shows beyond its lines and totals. */
export type PurchaseOrderDetails = {
  shipTo: { name: string; address: string; attention: string };
  deliveryTerms: string;
  paymentTerms: string;
  requestedBy: Person;
  preparedBy: Person;
  /** Absent while the order is a draft. */
  approvedBy?: Person;
  notes: string[];
};

export const PO_DETAILS: Record<string, PurchaseOrderDetails> = {
  "PO-2026-0279": {
    shipTo: {
      name: "Gudang Cikarang",
      address: "Kawasan Industri Jababeka II Blok C-12, Cikarang, Bekasi, Jawa Barat 17530",
      attention: "Rudi Hartono",
    },
    deliveryTerms: "DAP Cikarang",
    paymentTerms: "Net 30",
    requestedBy: { name: "Siti Rahma", title: "Production Planner", date: "2026-12-11" },
    preparedBy: { name: "Andi Wijaya", title: "Purchasing Officer", date: "2026-12-11" },
    notes: ["Quote PO number on every delivery note and invoice."],
  },
  "PO-2026-0254": {
    shipTo: {
      name: "Gudang Cikarang",
      address: "Kawasan Industri Jababeka II Blok C-12, Cikarang, Bekasi, Jawa Barat 17530",
      attention: "Rudi Hartono",
    },
    deliveryTerms: "DAP Cikarang",
    paymentTerms: "Net 30",
    requestedBy: { name: "Siti Rahma", title: "Production Planner", date: "2026-11-20" },
    preparedBy: { name: "Andi Wijaya", title: "Purchasing Officer", date: "2026-11-20" },
    approvedBy: { name: "Hendra Kurniawan", title: "Head of Procurement", date: "2026-11-21" },
    notes: [
      "Quote PO number on every delivery note and invoice.",
      "Deliver Monday to Friday, 08:00–16:00. Partial deliveries are accepted.",
      "Goods must match the specification in RFQ-2026-0109; non-conforming goods are returned at the vendor's cost.",
    ],
  },
  "PO-2026-0241": {
    shipTo: {
      name: "Gudang Bekasi",
      address: "Jl. Raya Narogong Km. 12, Bantargebang, Bekasi, Jawa Barat 17151",
      attention: "Agus Pratama",
    },
    deliveryTerms: "FOB Jakarta",
    paymentTerms: "Net 30",
    requestedBy: { name: "Dewi Lestari", title: "Maintenance Lead", date: "2026-11-23" },
    preparedBy: { name: "Maya Putri", title: "Purchasing Officer", date: "2026-11-24" },
    approvedBy: { name: "Hendra Kurniawan", title: "Head of Procurement", date: "2026-11-24" },
    notes: ["Quote PO number on every delivery note and invoice."],
  },
  "PO-2026-0262": {
    shipTo: {
      name: "Gudang Bekasi",
      address: "Jl. Raya Narogong Km. 12, Bantargebang, Bekasi, Jawa Barat 17151",
      attention: "Agus Pratama",
    },
    deliveryTerms: "FOB Jakarta",
    paymentTerms: "Net 30",
    requestedBy: { name: "Dewi Lestari", title: "Maintenance Lead", date: "2026-11-30" },
    preparedBy: { name: "Maya Putri", title: "Purchasing Officer", date: "2026-12-01" },
    approvedBy: { name: "Hendra Kurniawan", title: "Head of Procurement", date: "2026-12-01" },
    notes: [
      "Quote PO number on every delivery note and invoice.",
      "May ship together with PO-2026-0241 on one delivery note.",
    ],
  },
  "PO-2026-0270": {
    shipTo: {
      name: "Gudang Cikarang",
      address: "Kawasan Industri Jababeka II Blok C-12, Cikarang, Bekasi, Jawa Barat 17530",
      attention: "Rudi Hartono",
    },
    deliveryTerms: "DAP Cikarang",
    paymentTerms: "Net 30",
    requestedBy: { name: "Rudi Hartono", title: "Warehouse Supervisor", date: "2026-12-05" },
    preparedBy: { name: "Andi Wijaya", title: "Purchasing Officer", date: "2026-12-07" },
    approvedBy: { name: "Hendra Kurniawan", title: "Head of Procurement", date: "2026-12-08" },
    notes: [
      "Quote PO number on every delivery note and invoice.",
      "Quarterly restock for the maintenance store. Partial deliveries are accepted; label each box with its line number.",
    ],
  },
};

/** What happened to a document, newest first on the page. */
export type AuditKind =
  | "created"
  | "edited"
  | "submitted"
  | "approved"
  | "sent"
  | "receiptPosted"
  | "receiptCreated"
  | "posted"
  | "billCreated"
  | "billBooked"
  | "paymentCreated"
  | "paymentApproved"
  | "paymentBooked"
  | "remittanceSent"
  | "billPosted"
  | "paymentPosted"
  | "statusChanged";

/** One changed field: `item` names the line for line fields; `type` says how to show the values. */
export type AuditChange = {
  field:
    | "expectedDelivery"
    | "qty"
    | "unitPrice"
    | "deliveryTerms"
    | "paymentTerms"
    | "receivedQty"
    | "freight"
    | "allocation";
  item?: string;
  from: string;
  to: string;
  type?: "date" | "money" | "text";
};

export type AuditEvent = {
  id: string;
  /** ISO date-time with the office's offset (WIB). */
  at: string;
  kind: AuditKind;
  /** Who did it; absent for what the system did on its own. */
  actor?: string;
  changes?: AuditChange[];
  /** The other document the event is about (a receipt, bill or payment). */
  doc?: string;
  /** For `sent`: where it went. For `statusChanged`: the new status key. */
  detail?: string;
};

export const AUDIT_LOG: Record<string, AuditEvent[]> = {
  "PO-2026-0254": [
    { id: "a1", at: "2026-11-20T09:12:00+07:00", kind: "created", actor: "Andi Wijaya" },
    {
      id: "a2",
      at: "2026-11-20T10:41:00+07:00",
      kind: "edited",
      actor: "Andi Wijaya",
      changes: [
        { field: "qty", item: "HB-M10-100", from: "60", to: "80" },
        { field: "unitPrice", item: "SS-304-2MM", from: "395000", to: "385000", type: "money" },
      ],
    },
    { id: "a3", at: "2026-11-20T10:45:00+07:00", kind: "submitted", actor: "Andi Wijaya" },
    {
      id: "a4",
      at: "2026-11-21T08:30:00+07:00",
      kind: "edited",
      actor: "Hendra Kurniawan",
      changes: [
        {
          field: "expectedDelivery",
          from: "2026-12-02",
          to: "2026-12-05",
          type: "date",
        },
        { field: "deliveryTerms", from: "FOB Jakarta", to: "DAP Cikarang" },
      ],
    },
    { id: "a5", at: "2026-11-21T08:32:00+07:00", kind: "approved", actor: "Hendra Kurniawan" },
    {
      id: "a6",
      at: "2026-11-21T08:33:00+07:00",
      kind: "sent",
      detail: "purchasing@sumbermakmur.co.id",
    },
    {
      id: "a7",
      at: "2026-12-03T14:05:00+07:00",
      kind: "receiptPosted",
      actor: "Rudi Hartono",
      doc: "GR-2026-0187",
    },
    {
      id: "a8",
      at: "2026-12-04T11:20:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0142",
    },
    {
      id: "a9",
      at: "2026-12-06T16:47:00+07:00",
      kind: "paymentPosted",
      actor: "Lina Marlina",
      doc: "APY-2026-0098",
    },
    {
      id: "a10",
      at: "2026-12-09T09:58:00+07:00",
      kind: "receiptPosted",
      actor: "Rudi Hartono",
      doc: "GR-2026-0190",
    },
    {
      id: "a11",
      at: "2026-12-09T15:10:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0150",
    },
    {
      id: "a12",
      at: "2026-12-09T15:10:00+07:00",
      kind: "statusChanged",
      detail: "fullyBilled",
    },
    {
      id: "a13",
      at: "2026-12-10T10:02:00+07:00",
      kind: "paymentPosted",
      actor: "Lina Marlina",
      doc: "APY-2026-0101",
    },
    {
      id: "a14",
      at: "2026-12-10T17:12:00+07:00",
      kind: "paymentPosted",
      actor: "Lina Marlina",
      doc: "APY-2026-0104",
    },
  ],
  "PO-2026-0241": [
    { id: "b1", at: "2026-11-24T08:50:00+07:00", kind: "created", actor: "Maya Putri" },
    { id: "b2", at: "2026-11-24T09:05:00+07:00", kind: "submitted", actor: "Maya Putri" },
    { id: "b3", at: "2026-11-24T13:40:00+07:00", kind: "approved", actor: "Hendra Kurniawan" },
    {
      id: "b4",
      at: "2026-11-24T13:41:00+07:00",
      kind: "sent",
      detail: "purchasing@sumbermakmur.co.id",
    },
    {
      id: "b5",
      at: "2026-11-28T10:15:00+07:00",
      kind: "receiptPosted",
      actor: "Agus Pratama",
      doc: "GR-2026-0179",
    },
    {
      id: "b6",
      at: "2026-11-28T10:15:00+07:00",
      kind: "statusChanged",
      detail: "partiallyReceived",
    },
    {
      id: "b7",
      at: "2026-12-10T11:05:00+07:00",
      kind: "receiptPosted",
      actor: "Agus Pratama",
      doc: "GR-2026-0195",
    },
    {
      id: "b8",
      at: "2026-12-10T11:05:00+07:00",
      kind: "statusChanged",
      detail: "fullyReceived",
    },
    {
      id: "b9",
      at: "2026-12-10T16:20:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0158",
    },
    {
      id: "b10",
      at: "2026-12-10T16:20:00+07:00",
      kind: "statusChanged",
      detail: "fullyBilled",
    },
  ],
  "PO-2026-0262": [
    { id: "c1", at: "2026-12-01T09:20:00+07:00", kind: "created", actor: "Maya Putri" },
    { id: "c2", at: "2026-12-01T09:31:00+07:00", kind: "submitted", actor: "Maya Putri" },
    { id: "c3", at: "2026-12-01T14:02:00+07:00", kind: "approved", actor: "Hendra Kurniawan" },
    {
      id: "c4",
      at: "2026-12-01T14:03:00+07:00",
      kind: "sent",
      detail: "purchasing@sumbermakmur.co.id",
    },
    {
      id: "c5",
      at: "2026-12-10T11:05:00+07:00",
      kind: "receiptPosted",
      actor: "Agus Pratama",
      doc: "GR-2026-0195",
    },
    {
      id: "c6",
      at: "2026-12-10T11:05:00+07:00",
      kind: "statusChanged",
      detail: "fullyReceived",
    },
    {
      id: "c7",
      at: "2026-12-10T16:20:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0158",
    },
  ],
  "GR-2026-0187": [
    { id: "g1", at: "2026-12-03T13:42:00+07:00", kind: "receiptCreated", actor: "Rudi Hartono" },
    {
      id: "g2",
      at: "2026-12-03T13:55:00+07:00",
      kind: "edited",
      actor: "Rudi Hartono",
      changes: [{ field: "receivedQty", item: "HB-M10-100", from: "50", to: "40" }],
    },
    { id: "g3", at: "2026-12-03T14:05:00+07:00", kind: "posted", actor: "Rudi Hartono" },
    {
      id: "g4",
      at: "2026-12-04T11:20:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0142",
    },
    { id: "g5", at: "2026-12-04T11:20:00+07:00", kind: "statusChanged", detail: "billed" },
  ],
  "GR-2026-0190": [
    { id: "h1", at: "2026-12-09T09:31:00+07:00", kind: "receiptCreated", actor: "Rudi Hartono" },
    { id: "h2", at: "2026-12-09T09:58:00+07:00", kind: "posted", actor: "Rudi Hartono" },
    {
      id: "h3",
      at: "2026-12-09T15:10:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0150",
    },
    { id: "h4", at: "2026-12-09T15:10:00+07:00", kind: "statusChanged", detail: "billed" },
  ],
  "GR-2026-0179": [
    { id: "k1", at: "2026-11-28T09:52:00+07:00", kind: "receiptCreated", actor: "Agus Pratama" },
    { id: "k2", at: "2026-11-28T10:15:00+07:00", kind: "posted", actor: "Agus Pratama" },
    {
      id: "k3",
      at: "2026-11-28T15:00:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0131",
    },
    { id: "k4", at: "2026-11-28T15:00:00+07:00", kind: "statusChanged", detail: "partiallyBilled" },
    {
      id: "k5",
      at: "2026-12-10T16:20:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0158",
    },
    { id: "k6", at: "2026-12-10T16:20:00+07:00", kind: "statusChanged", detail: "billed" },
  ],
  "GR-2026-0195": [
    { id: "m1", at: "2026-12-10T10:32:00+07:00", kind: "receiptCreated", actor: "Agus Pratama" },
    {
      id: "m2",
      at: "2026-12-10T10:51:00+07:00",
      kind: "edited",
      actor: "Agus Pratama",
      changes: [{ field: "receivedQty", item: "GS-SPW-4IN", from: "58", to: "60" }],
    },
    { id: "m3", at: "2026-12-10T11:05:00+07:00", kind: "posted", actor: "Agus Pratama" },
    {
      id: "m4",
      at: "2026-12-10T16:20:00+07:00",
      kind: "billPosted",
      actor: "Maya Putri",
      doc: "BIL-2026-0158",
    },
    {
      id: "m5",
      at: "2026-12-10T16:20:00+07:00",
      kind: "statusChanged",
      detail: "partiallyBilled",
    },
  ],
  "BIL-2026-0142": [
    { id: "p1", at: "2026-12-04T10:48:00+07:00", kind: "billCreated", actor: "Maya Putri" },
    { id: "p2", at: "2026-12-04T11:20:00+07:00", kind: "billBooked", actor: "Maya Putri" },
    {
      id: "p3",
      at: "2026-12-06T16:47:00+07:00",
      kind: "paymentPosted",
      actor: "Lina Marlina",
      doc: "APY-2026-0098",
    },
    { id: "p4", at: "2026-12-06T16:47:00+07:00", kind: "statusChanged", detail: "paid" },
  ],
  "BIL-2026-0150": [
    { id: "q1", at: "2026-12-09T14:52:00+07:00", kind: "billCreated", actor: "Maya Putri" },
    { id: "q2", at: "2026-12-09T15:10:00+07:00", kind: "billBooked", actor: "Maya Putri" },
    {
      id: "q3",
      at: "2026-12-10T10:02:00+07:00",
      kind: "paymentPosted",
      actor: "Lina Marlina",
      doc: "APY-2026-0101",
    },
    { id: "q4", at: "2026-12-10T10:02:00+07:00", kind: "statusChanged", detail: "partiallyPaid" },
    {
      id: "q5",
      at: "2026-12-10T17:12:00+07:00",
      kind: "paymentPosted",
      actor: "Lina Marlina",
      doc: "APY-2026-0104",
    },
    { id: "q6", at: "2026-12-10T17:12:00+07:00", kind: "statusChanged", detail: "paid" },
  ],
  "BIL-2026-0131": [
    { id: "r1", at: "2026-11-28T14:40:00+07:00", kind: "billCreated", actor: "Maya Putri" },
    {
      id: "r2",
      at: "2026-11-28T14:52:00+07:00",
      kind: "edited",
      actor: "Maya Putri",
      changes: [{ field: "qty", item: "WR-E7018-5KG", from: "24", to: "0" }],
    },
    { id: "r3", at: "2026-11-28T15:00:00+07:00", kind: "billBooked", actor: "Maya Putri" },
    { id: "r4", at: "2026-12-06T00:00:00+07:00", kind: "statusChanged", detail: "overdue" },
  ],
  "BIL-2026-0158": [
    { id: "s1", at: "2026-12-10T15:41:00+07:00", kind: "billCreated", actor: "Maya Putri" },
    {
      id: "s2",
      at: "2026-12-10T16:02:00+07:00",
      kind: "edited",
      actor: "Maya Putri",
      changes: [
        { field: "unitPrice", item: "GS-SPW-4IN", from: "95000", to: "96000", type: "money" },
        { field: "freight", from: "0", to: "750000", type: "money" },
      ],
    },
    { id: "s3", at: "2026-12-10T16:20:00+07:00", kind: "billBooked", actor: "Maya Putri" },
    {
      id: "s4",
      at: "2026-12-10T17:12:00+07:00",
      kind: "paymentPosted",
      actor: "Lina Marlina",
      doc: "APY-2026-0104",
    },
    { id: "s5", at: "2026-12-10T17:12:00+07:00", kind: "statusChanged", detail: "partiallyPaid" },
  ],
  "APY-2026-0098": [
    { id: "t1", at: "2026-12-06T15:30:00+07:00", kind: "paymentCreated", actor: "Lina Marlina" },
    {
      id: "t2",
      at: "2026-12-06T16:40:00+07:00",
      kind: "paymentApproved",
      actor: "Hendra Kurniawan",
    },
    { id: "t3", at: "2026-12-06T16:47:00+07:00", kind: "paymentBooked", actor: "Lina Marlina" },
    {
      id: "t4",
      at: "2026-12-06T16:50:00+07:00",
      kind: "remittanceSent",
      detail: "finance@sumbermakmur.co.id",
    },
  ],
  "APY-2026-0101": [
    { id: "u1", at: "2026-12-10T09:15:00+07:00", kind: "paymentCreated", actor: "Lina Marlina" },
    {
      id: "u2",
      at: "2026-12-10T09:55:00+07:00",
      kind: "paymentApproved",
      actor: "Hendra Kurniawan",
    },
    { id: "u3", at: "2026-12-10T10:02:00+07:00", kind: "paymentBooked", actor: "Lina Marlina" },
  ],
  "APY-2026-0104": [
    { id: "v1", at: "2026-12-10T16:35:00+07:00", kind: "paymentCreated", actor: "Lina Marlina" },
    {
      id: "v2",
      at: "2026-12-10T16:41:00+07:00",
      kind: "edited",
      actor: "Lina Marlina",
      changes: [
        {
          field: "allocation",
          item: "BIL-2026-0158",
          from: "15117300",
          to: "12000000",
          type: "money",
        },
      ],
    },
    {
      id: "v3",
      at: "2026-12-10T17:05:00+07:00",
      kind: "paymentApproved",
      actor: "Hendra Kurniawan",
    },
    { id: "v4", at: "2026-12-10T17:12:00+07:00", kind: "paymentBooked", actor: "Lina Marlina" },
  ],
  "PO-2026-0270": [
    { id: "d1", at: "2026-12-07T10:40:00+07:00", kind: "created", actor: "Andi Wijaya" },
    { id: "d2", at: "2026-12-07T15:12:00+07:00", kind: "submitted", actor: "Andi Wijaya" },
    { id: "d3", at: "2026-12-08T09:05:00+07:00", kind: "approved", actor: "Hendra Kurniawan" },
    {
      id: "d4",
      at: "2026-12-08T09:06:00+07:00",
      kind: "sent",
      detail: "purchasing@sumbermakmur.co.id",
    },
  ],
};

/** What a goods receipt page shows beyond its lines. */
export type GoodsReceiptDetails = {
  warehouse: string;
  receivedBy: { name: string; title: string };
  /** The vendor's delivery note (surat jalan) number. */
  deliveryNote: string;
  vehicle: string;
  /** When the goods arrived, ISO with the office's offset. */
  receivedAt: string;
  notes: string[];
};

export const GR_DETAILS: Record<string, GoodsReceiptDetails> = {
  ...OTHER_GR_DETAILS,
  "GR-2026-0201": {
    warehouse: "Gudang Cikarang",
    receivedBy: { name: "Rudi Hartono", title: "Warehouse Supervisor" },
    deliveryNote: "",
    vehicle: "B 9124 KXT · Slamet",
    receivedAt: "2026-12-11T09:10:00+07:00",
    notes: ["First truck: eight lines. Delivery note still with the driver."],
  },
  "GR-2026-0187": {
    warehouse: "Gudang Cikarang",
    receivedBy: { name: "Rudi Hartono", title: "Warehouse Supervisor" },
    deliveryNote: "SJ-SMA-26-1184",
    vehicle: "B 9124 KXT · Slamet",
    receivedAt: "2026-12-03T13:40:00+07:00",
    notes: [
      "All 120 sheets checked against the mill certificate.",
      "Bolts: 40 of 80 boxes delivered; the vendor sends the rest next week.",
    ],
  },
  "GR-2026-0190": {
    warehouse: "Gudang Cikarang",
    receivedBy: { name: "Rudi Hartono", title: "Warehouse Supervisor" },
    deliveryNote: "SJ-SMA-26-1240",
    vehicle: "B 9124 KXT · Slamet",
    receivedAt: "2026-12-09T09:30:00+07:00",
    notes: ["2 crates with dented corners, accepted after inspection."],
  },
  "GR-2026-0179": {
    warehouse: "Gudang Bekasi",
    receivedBy: { name: "Agus Pratama", title: "Warehouse Staff" },
    deliveryNote: "SJ-SMA-26-1102",
    vehicle: "B 9387 KXR · Darto",
    receivedAt: "2026-11-28T09:50:00+07:00",
    notes: ["Partial delivery: 24 of 40 per line. The vendor confirmed the rest for mid December."],
  },
  "GR-2026-0195": {
    warehouse: "Gudang Bekasi",
    receivedBy: { name: "Agus Pratama", title: "Warehouse Staff" },
    deliveryNote: "SJ-SMA-26-1291",
    vehicle: "B 9387 KXR · Darto",
    receivedAt: "2026-12-10T10:30:00+07:00",
    notes: [
      "One delivery note for two orders: the rest of PO-2026-0241 and all of PO-2026-0262.",
      "Gaskets recounted: 60 pcs, not 58 as first entered.",
    ],
  },
};

/** What a bill page shows beyond its lines and totals. */
export type BillDetails = {
  /** The vendor's own invoice number and date, as on their paper. */
  vendorInvoice: string;
  vendorInvoiceDate: string;
  /** The tax invoice (faktur pajak) number. */
  taxInvoice: string;
  paymentTerms: string;
  enteredBy: { name: string; title: string };
  notes: string[];
};

export const BILL_DETAILS: Record<string, BillDetails> = {
  ...OTHER_BILL_DETAILS,
  "BIL-2026-0161": {
    vendorInvoice: "INV/SMA/2026/1296",
    vendorInvoiceDate: "2026-12-10",
    taxInvoice: "010.000-26.00012960",
    paymentTerms: "Net 30",
    enteredBy: { name: "Maya Putri", title: "AP Officer" },
    notes: ["The vendor used its January price list early."],
  },
  "BIL-2026-0162": {
    vendorInvoice: "INV/SMA/2026/1297",
    vendorInvoiceDate: "2026-12-11",
    taxInvoice: "",
    paymentTerms: "Net 30",
    enteredBy: { name: "Maya Putri", title: "AP Officer" },
    notes: ["Welding rods for PO-2026-0262. Tax invoice not received yet."],
  },
  "BIL-2026-0142": {
    vendorInvoice: "INV/SMA/2026/1162",
    vendorInvoiceDate: "2026-12-03",
    taxInvoice: "010.000-26.00011620",
    paymentTerms: "Net 30",
    enteredBy: { name: "Maya Putri", title: "AP Officer" },
    notes: ["Matched to GR-2026-0187 without differences."],
  },
  "BIL-2026-0150": {
    vendorInvoice: "INV/SMA/2026/1215",
    vendorInvoiceDate: "2026-12-09",
    taxInvoice: "010.000-26.00012150",
    paymentTerms: "Net 30",
    enteredBy: { name: "Maya Putri", title: "AP Officer" },
    notes: ["Part payment agreed with the vendor; the rest by 8 January."],
  },
  "BIL-2026-0131": {
    vendorInvoice: "INV/SMA/2026/1098",
    vendorInvoiceDate: "2026-11-28",
    taxInvoice: "010.000-26.00010980",
    paymentTerms: "Net 7",
    enteredBy: { name: "Maya Putri", title: "AP Officer" },
    notes: ["The vendor invoiced the aluminium plates only; welding rods follow on a later bill."],
  },
  "BIL-2026-0158": {
    vendorInvoice: "INV/SMA/2026/1288",
    vendorInvoiceDate: "2026-12-10",
    taxInvoice: "010.000-26.00012880",
    paymentTerms: "Net 30",
    enteredBy: { name: "Maya Putri", title: "AP Officer" },
    notes: [
      "One invoice for both deliveries to Gudang Bekasi.",
      "Gasket price 96,000 per the vendor's new price list, within the 2% tolerance.",
      "Freight charged once for the shared delivery.",
    ],
  },
};

/** What a payment page shows beyond its allocations. */
export type PaymentDetails = {
  /** Our account the money left from. */
  fromAccount: { bank: string; number: string; name: string };
  /** The vendor's account it went to. */
  toAccount: { bank: string; number: string; holder: string };
  /** The bank's transfer reference. */
  reference: string;
  /** When the bank executed it, ISO with the office's offset. */
  executedAt: string;
  enteredBy: { name: string; title: string };
  /** Absent until it is approved. */
  approvedBy?: { name: string; title: string };
  notes: string[];
};

const OPERATING_BCA = { bank: "BCA", number: "123-456-7890", name: "Operasional" };
const OPERATING_MANDIRI = { bank: "Mandiri", number: "137-00-1234567-8", name: "Operasional 2" };
/** The vendor's bank account, where its payments go. */
export const VENDOR_ACCOUNT = {
  bank: "BCA",
  number: "555-0123-456",
  holder: "PT Sumber Makmur Abadi",
};
const LINA = { name: "Lina Marlina", title: "Treasury Officer" };
const HENDRA = { name: "Hendra Kurniawan", title: "Head of Procurement" };

export const PAYMENT_DETAILS: Record<string, PaymentDetails> = {
  ...OTHER_PAYMENT_DETAILS,
  "APY-2026-0107": {
    fromAccount: OPERATING_BCA,
    toAccount: VENDOR_ACCOUNT,
    reference: "",
    executedAt: "2026-12-11T08:40:00+07:00",
    enteredBy: LINA,
    notes: ["Overdue since 5 December. The vendor called about it this morning."],
  },
  "APY-2026-0108": {
    fromAccount: OPERATING_BCA,
    toAccount: VENDOR_ACCOUNT,
    reference: "",
    executedAt: "2026-12-11T09:30:00+07:00",
    enteredBy: LINA,
    notes: [],
  },
  "APY-2026-0098": {
    fromAccount: OPERATING_BCA,
    toAccount: VENDOR_ACCOUNT,
    reference: "TRF/20261206/004417",
    executedAt: "2026-12-06T16:45:00+07:00",
    enteredBy: LINA,
    approvedBy: HENDRA,
    notes: ["Paid in full, 28 days before the due date."],
  },
  "APY-2026-0101": {
    fromAccount: OPERATING_MANDIRI,
    toAccount: VENDOR_ACCOUNT,
    reference: "MDR/20261210/118230",
    executedAt: "2026-12-10T10:00:00+07:00",
    enteredBy: LINA,
    approvedBy: HENDRA,
    notes: ["Part payment agreed with the vendor; the rest follows this week."],
  },
  "APY-2026-0104": {
    fromAccount: OPERATING_BCA,
    toAccount: VENDOR_ACCOUNT,
    reference: "TRF/20261210/008862",
    executedAt: "2026-12-10T17:10:00+07:00",
    enteredBy: LINA,
    approvedBy: HENDRA,
    notes: [
      "One transfer for two bills, as the vendor asked.",
      "BIL-2026-0158: first part only; the rest is planned for early January.",
    ],
  },
};

/**
 * The kinds of file a document can keep, across document types (each type uses some of them, see
 * `ATTACHMENT_RULES`). "Other" catches anything that fits none of them.
 */
export const ATTACHMENT_KINDS = [
  // Purchase order
  "orderConfirmation",
  "approvalMemo",
  "specification",
  "contract",
  // Goods receipt
  "deliveryNote",
  "inspectionReport",
  "certificate",
  "photo",
  "video",
  // Bill
  "vendorInvoice",
  "taxInvoice",
  // Payment
  "transferProof",
  "remittanceAdvice",
  "vendorReceipt",
  "other",
] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

/** How much a kind is needed on a document: required ones block a step, recommended ones show as missing. */
export type AttachmentNeed = "required" | "recommended" | "optional";

/** The document types that keep files. */
export type AttachmentStage = Exclude<Stage, "quotation">;

/**
 * The kinds each document type keeps, in list order, and how much each is needed. In the real app
 * this is a workspace setting per document type.
 * - Purchase order: the approval behind it; the vendor's confirmation; what was agreed.
 * - Goods receipt: the vendor's signed delivery note (surat jalan) proves what arrived; the
 *   inspection, certificates (mill, quality), photos and videos (damage, unboxing) back it up. Only
 *   goods receipts take video: it is evidence for a return or a claim to the vendor.
 * - Bill: the vendor's invoice, and the tax invoice (faktur pajak) needed to claim the VAT.
 * - Payment: the bank's proof of transfer; the remittance advice sent to the vendor; the vendor's
 *   receipt (kwitansi) when they send one.
 */
export const ATTACHMENT_RULES: Record<
  AttachmentStage,
  { kind: AttachmentKind; need: AttachmentNeed }[]
> = {
  purchaseOrder: [
    { kind: "orderConfirmation", need: "recommended" },
    { kind: "approvalMemo", need: "required" },
    { kind: "specification", need: "optional" },
    { kind: "contract", need: "optional" },
    { kind: "other", need: "optional" },
  ],
  goodsReceipt: [
    { kind: "deliveryNote", need: "required" },
    { kind: "inspectionReport", need: "recommended" },
    { kind: "certificate", need: "optional" },
    { kind: "photo", need: "optional" },
    { kind: "video", need: "optional" },
    { kind: "other", need: "optional" },
  ],
  bill: [
    { kind: "vendorInvoice", need: "required" },
    { kind: "taxInvoice", need: "recommended" },
    { kind: "other", need: "optional" },
  ],
  payment: [
    { kind: "transferProof", need: "recommended" },
    { kind: "remittanceAdvice", need: "recommended" },
    { kind: "vendorReceipt", need: "optional" },
    { kind: "other", need: "optional" },
  ],
};

export type Attachment = {
  id: string;
  kind: AttachmentKind;
  name: string;
  /** Bytes. */
  size: number;
  /** The file's media type, which decides how it previews. */
  mime: string;
  /** Where the file is: a sample in `public/`, or the browser's copy of a picked file. */
  url: string;
  /** Who added it. */
  by: string;
  /** The day it was added, `YYYY-MM-DD`. */
  at: string;
  /** 2 and up once the file has been replaced. */
  version?: number;
  /** For a video: a still frame shown as its cover, and its length in seconds. */
  poster?: string;
  duration?: number;
};

const SAMPLE = "/dummy/attachments";
const PDF = "application/pdf";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Each document's files, by document number. */
export const ATTACHMENTS: Record<string, Attachment[]> = {
  "BIL-2026-0161": [
    {
      id: "b10",
      kind: "vendorInvoice",
      name: "INV-SMA-2026-1296.pdf",
      size: 3997,
      mime: "application/pdf",
      url: "/dummy/attachments/INV-SMA-2026-1288.pdf",
      by: "Maya Putri",
      at: "2026-12-10",
    },
  ],
  "PO-2026-0254": [
    {
      id: "f1",
      kind: "orderConfirmation",
      name: "SMA-OC-26-0254-signed.pdf",
      size: 3679,
      mime: PDF,
      url: `${SAMPLE}/SMA-OC-26-0254-signed.pdf`,
      by: "Andi Wijaya",
      at: "2026-11-21",
    },
    {
      id: "f2",
      kind: "approvalMemo",
      name: "PR-2026-0311.pdf",
      size: 3182,
      mime: PDF,
      url: `${SAMPLE}/PR-2026-0311.pdf`,
      by: "Siti Rahma",
      at: "2026-11-20",
    },
    {
      id: "f3",
      kind: "specification",
      name: "QS-SS304-2-mill-spec.pdf",
      size: 3728,
      mime: PDF,
      url: `${SAMPLE}/QS-SS304-2-mill-spec.pdf`,
      by: "Andi Wijaya",
      at: "2026-11-20",
    },
    {
      id: "f4",
      kind: "specification",
      name: "Packing-crate-drawing-rev-B.png",
      size: 16980,
      mime: "image/png",
      url: `${SAMPLE}/Packing-crate-drawing-rev-B.png`,
      by: "Andi Wijaya",
      at: "2026-11-20",
      version: 2,
    },
  ],
  "PO-2026-0241": [
    {
      id: "f5",
      kind: "orderConfirmation",
      name: "Order-confirmation-email-24-Nov.pdf",
      size: 1914,
      mime: PDF,
      url: `${SAMPLE}/Order-confirmation-email-24-Nov.pdf`,
      by: "Maya Putri",
      at: "2026-11-24",
    },
    {
      id: "f6",
      kind: "approvalMemo",
      name: "PR-2026-0318.pdf",
      size: 1717,
      mime: PDF,
      url: `${SAMPLE}/PR-2026-0318.pdf`,
      by: "Dewi Lestari",
      at: "2026-11-23",
    },
  ],
  "PO-2026-0262": [
    {
      id: "f7",
      kind: "approvalMemo",
      name: "PR-2026-0340.pdf",
      size: 1738,
      mime: PDF,
      url: `${SAMPLE}/PR-2026-0340.pdf`,
      by: "Dewi Lestari",
      at: "2026-11-30",
    },
    {
      id: "f8",
      kind: "contract",
      name: "Framework-agreement-2026-SMA.pdf",
      size: 4348,
      mime: PDF,
      url: `${SAMPLE}/Framework-agreement-2026-SMA.pdf`,
      by: "Hendra Kurniawan",
      at: "2026-12-01",
    },
  ],
  "PO-2026-0270": [
    {
      id: "f9",
      kind: "contract",
      name: "Framework-agreement-2026-SMA.pdf",
      size: 4348,
      mime: PDF,
      url: `${SAMPLE}/Framework-agreement-2026-SMA.pdf`,
      by: "Hendra Kurniawan",
      at: "2026-12-07",
    },
    {
      id: "f10",
      kind: "specification",
      name: "QS-SS304-2-mill-spec.pdf",
      size: 3728,
      mime: PDF,
      url: `${SAMPLE}/QS-SS304-2-mill-spec.pdf`,
      by: "Andi Wijaya",
      at: "2026-12-07",
    },
    {
      id: "f11",
      kind: "specification",
      name: "Packing-crate-drawing-rev-B.png",
      size: 16980,
      mime: "image/png",
      url: `${SAMPLE}/Packing-crate-drawing-rev-B.png`,
      by: "Andi Wijaya",
      at: "2026-12-07",
      version: 2,
    },
  ],
  "GR-2026-0187": [
    {
      id: "g1",
      kind: "deliveryNote",
      name: "SJ-SMA-26-1184-signed.pdf",
      size: 3141,
      mime: PDF,
      url: `${SAMPLE}/SJ-SMA-26-1184-signed.pdf`,
      by: "Rudi Hartono",
      at: "2026-12-03",
    },
    {
      id: "g2",
      kind: "inspectionReport",
      name: "QC-check-GR-2026-0187.xlsx",
      size: 1839,
      mime: XLSX,
      url: `${SAMPLE}/QC-check-GR-2026-0187.xlsx`,
      by: "Rudi Hartono",
      at: "2026-12-03",
    },
    {
      id: "g3",
      kind: "certificate",
      name: "Mill-cert-SS304-heat-H26-4471.pdf",
      size: 3446,
      mime: PDF,
      url: `${SAMPLE}/Mill-cert-SS304-heat-H26-4471.pdf`,
      by: "Rudi Hartono",
      at: "2026-12-03",
    },
  ],
  "GR-2026-0190": [
    {
      id: "g4",
      kind: "deliveryNote",
      name: "SJ-SMA-26-1240-signed.pdf",
      size: 3136,
      mime: PDF,
      url: `${SAMPLE}/SJ-SMA-26-1240-signed.pdf`,
      by: "Rudi Hartono",
      at: "2026-12-09",
    },
    {
      id: "g5",
      kind: "photo",
      name: "Dented-crates-09-Dec.jpg",
      size: 69741,
      mime: "image/jpeg",
      url: `${SAMPLE}/Dented-crates-09-Dec.jpg`,
      by: "Rudi Hartono",
      at: "2026-12-09",
    },
    {
      id: "g9",
      kind: "video",
      name: "Dented-crates-09-Dec.mp4",
      size: 193847,
      mime: "video/mp4",
      url: `${SAMPLE}/Dented-crates-09-Dec.mp4`,
      poster: `${SAMPLE}/Dented-crates-09-Dec-poster.jpg`,
      duration: 10,
      by: "Rudi Hartono",
      at: "2026-12-09",
    },
    // A real phone video (portrait, with sound) to try the player with. A news clip, not goods
    // evidence, so filed as "other". Local testing only: not to be committed.
    {
      id: "g10",
      kind: "other",
      name: "purbaya-1.mp4",
      size: 2268511,
      mime: "video/mp4",
      url: `${SAMPLE}/purbaya-1.mp4`,
      poster: `${SAMPLE}/purbaya-1-poster.jpg`,
      duration: 18.6,
      by: "Rudi Hartono",
      at: "2026-12-10",
    },
  ],
  "GR-2026-0179": [
    {
      id: "g6",
      kind: "deliveryNote",
      name: "SJ-SMA-26-1102-signed.pdf",
      size: 3137,
      mime: PDF,
      url: `${SAMPLE}/SJ-SMA-26-1102-signed.pdf`,
      by: "Agus Pratama",
      at: "2026-11-28",
    },
  ],
  "GR-2026-0195": [
    {
      id: "g7",
      kind: "deliveryNote",
      name: "SJ-SMA-26-1291-signed.pdf",
      size: 4186,
      mime: PDF,
      url: `${SAMPLE}/SJ-SMA-26-1291-signed.pdf`,
      by: "Agus Pratama",
      at: "2026-12-10",
    },
    {
      id: "g8",
      kind: "photo",
      name: "Unloading-Bekasi-10-Dec.jpg",
      size: 67031,
      mime: "image/jpeg",
      url: `${SAMPLE}/Unloading-Bekasi-10-Dec.jpg`,
      by: "Agus Pratama",
      at: "2026-12-10",
    },
  ],
  "BIL-2026-0142": [
    {
      id: "b1",
      kind: "vendorInvoice",
      name: "INV-SMA-2026-1162.pdf",
      size: 2959,
      mime: PDF,
      url: `${SAMPLE}/INV-SMA-2026-1162.pdf`,
      by: "Maya Putri",
      at: "2026-12-04",
    },
    {
      id: "b2",
      kind: "taxInvoice",
      name: "Faktur-010.000-26.00011620.pdf",
      size: 4004,
      mime: PDF,
      url: `${SAMPLE}/Faktur-010.000-26.00011620.pdf`,
      by: "Maya Putri",
      at: "2026-12-04",
    },
  ],
  "BIL-2026-0150": [
    {
      id: "b3",
      kind: "vendorInvoice",
      name: "INV-SMA-2026-1215.pdf",
      size: 2957,
      mime: PDF,
      url: `${SAMPLE}/INV-SMA-2026-1215.pdf`,
      by: "Maya Putri",
      at: "2026-12-09",
    },
    {
      id: "b4",
      kind: "taxInvoice",
      name: "Faktur-010.000-26.00012150.pdf",
      size: 4004,
      mime: PDF,
      url: `${SAMPLE}/Faktur-010.000-26.00012150.pdf`,
      by: "Maya Putri",
      at: "2026-12-09",
    },
  ],
  "BIL-2026-0131": [
    {
      id: "b5",
      kind: "vendorInvoice",
      name: "INV-SMA-2026-1098.pdf",
      size: 2719,
      mime: PDF,
      url: `${SAMPLE}/INV-SMA-2026-1098.pdf`,
      by: "Maya Putri",
      at: "2026-11-28",
    },
    {
      id: "b6",
      kind: "other",
      name: "Payment-reminder-INV-1098.eml",
      size: 522,
      mime: "message/rfc822",
      url: `${SAMPLE}/Payment-reminder-INV-1098.eml`,
      by: "Maya Putri",
      at: "2026-12-08",
    },
  ],
  "BIL-2026-0158": [
    {
      id: "b7",
      kind: "vendorInvoice",
      name: "INV-SMA-2026-1288.pdf",
      size: 3997,
      mime: PDF,
      url: `${SAMPLE}/INV-SMA-2026-1288.pdf`,
      by: "Maya Putri",
      at: "2026-12-10",
    },
    {
      id: "b8",
      kind: "taxInvoice",
      name: "Faktur-010.000-26.00012880.pdf",
      size: 4006,
      mime: PDF,
      url: `${SAMPLE}/Faktur-010.000-26.00012880.pdf`,
      by: "Maya Putri",
      at: "2026-12-10",
    },
    {
      id: "b9",
      kind: "other",
      name: "Price-list-SMA-Dec-2026.pdf",
      size: 3190,
      mime: PDF,
      url: `${SAMPLE}/Price-list-SMA-Dec-2026.pdf`,
      by: "Maya Putri",
      at: "2026-12-10",
    },
  ],
  "APY-2026-0098": [
    {
      id: "p1",
      kind: "transferProof",
      name: "BCA-transfer-TRF-20261206-004417.pdf",
      size: 2685,
      mime: PDF,
      url: `${SAMPLE}/BCA-transfer-TRF-20261206-004417.pdf`,
      by: "Lina Marlina",
      at: "2026-12-06",
    },
    {
      id: "p2",
      kind: "remittanceAdvice",
      name: "Remittance-APY-2026-0098.pdf",
      size: 2308,
      mime: PDF,
      url: `${SAMPLE}/Remittance-APY-2026-0098.pdf`,
      by: "Lina Marlina",
      at: "2026-12-06",
    },
    {
      id: "p3",
      kind: "vendorReceipt",
      name: "Kwitansi-SMA-KW-26-0871.jpg",
      size: 76749,
      mime: "image/jpeg",
      url: `${SAMPLE}/Kwitansi-SMA-KW-26-0871.jpg`,
      by: "Lina Marlina",
      at: "2026-12-08",
    },
  ],
  "APY-2026-0101": [
    {
      id: "p4",
      kind: "transferProof",
      name: "Livin-Mandiri-MDR-118230.png",
      size: 95699,
      mime: "image/png",
      url: `${SAMPLE}/Livin-Mandiri-MDR-118230.png`,
      by: "Lina Marlina",
      at: "2026-12-10",
    },
  ],
  "APY-2026-0104": [
    {
      id: "p5",
      kind: "transferProof",
      name: "BCA-transfer-TRF-20261210-008862.pdf",
      size: 2694,
      mime: PDF,
      url: `${SAMPLE}/BCA-transfer-TRF-20261210-008862.pdf`,
      by: "Lina Marlina",
      at: "2026-12-10",
    },
  ],
};

/** The warehouses goods are shipped to on the sample orders. */
export const WAREHOUSES = [
  ...new Map(Object.values(PO_DETAILS).map((d) => [d.shipTo.name, d.shipTo])).values(),
];
