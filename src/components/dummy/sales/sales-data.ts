// Sample data for the dummy sales pages: customers and the chain
// quotation → sales order → delivery → invoice → payment. No API. Amounts, quantities delivered and
// billed, and every status are worked out from the documents, so the pages always agree.

import Decimal from "decimal.js";
import { CUSTOMERS_PATH, PATH, type FlowState, type Tone } from "../dummy-data";
import { receivingAccounts } from "../cash-accounts-data";
import { ITEM_BY_SKU } from "../items-data";

/** The list path of each sales kind, as the owning service routes it (order, fulfillment, invoicing, payment). */
export const SALES_PATHS = {
  order: `${PATH}/order/sales`,
  delivery: `${PATH}/fulfillment/deliveries`,
  invoice: `${PATH}/invoicing/invoices`,
  payment: `${PATH}/payment/ar`,
} as const;
/** The sales breadcrumb and entry point: the sales orders list. */
export const SALES_HOME = SALES_PATHS.order;
export const CURRENCY = "IDR";
export const TAX_RATE = "0.11";
/** The day the sample is "now", so overdue states do not change from one visit to the next. */
export const TODAY = "2026-12-11";

// ---- Customers ----

export type Contact = {
  name: string;
  role: "Purchasing" | "Finance" | "Warehouse";
  email?: string;
  phone?: string;
  primary?: boolean;
};

export type Customer = {
  /** Also its id in the URL. */
  code: string;
  name: string;
  category: string;
  status: "active" | "archived";
  email: string;
  phone: string;
  taxId: string;
  vatRegistered: boolean;
  website?: string;
  since: string;
  paymentTermsDays: number;
  creditLimit: string;
  salesperson: string;
  address: {
    line1: string;
    line2?: string;
    province: string;
    city: string;
    district: string;
    village: string;
    postalCode: string;
    country: string;
  };
  contacts: Contact[];
  notes: string[];
};

export const SALESPEOPLE = ["Dian Puspita", "Bagus Santoso", "Citra Ayu"];
export const CUSTOMER_CATEGORIES = ["Construction", "Manufacturing", "Retail", "Services"];

const person = (
  name: string,
  role: Contact["role"],
  domain: string,
  phone: string,
  primary?: boolean,
): Contact => ({
  name,
  role,
  email: `${name.split(" ")[0].toLowerCase()}@${domain}`,
  phone,
  primary,
});

export const CUSTOMERS: Customer[] = [
  {
    code: "CUS-0107",
    name: "PT Maju Bersama Konstruksi",
    category: "Construction",
    status: "active",
    email: "purchasing@majubersama.co.id",
    phone: "+62 21 5790 1200",
    taxId: "02.345.678.9-012.000",
    vatRegistered: true,
    website: "majubersama.co.id",
    since: "2024-05-13",
    paymentTermsDays: 30,
    creditLimit: "250000000",
    salesperson: "Dian Puspita",
    address: {
      line1: "Jl. Kebon Sirih No. 10",
      city: "Kota Jakarta Pusat",
      district: "Menteng",
      village: "Kebon Sirih",
      province: "DKI Jakarta",
      postalCode: "10340",
      country: "Indonesia",
    },
    contacts: [
      person("Ratna Dewi", "Purchasing", "majubersama.co.id", "+62 812 1111 2201", true),
      person("Eko Prabowo", "Finance", "majubersama.co.id", "+62 812 1111 2202"),
      person("Slamet Riyadi", "Warehouse", "majubersama.co.id", "+62 812 1111 2203"),
    ],
    notes: ["Deliveries to the project site need a gate pass one day ahead."],
  },
  {
    code: "CUS-0108",
    name: "CV Sinar Teknik",
    category: "Services",
    status: "active",
    email: "admin@sinarteknik.co.id",
    phone: "+62 22 6030 4400",
    taxId: "03.456.789.0-421.000",
    vatRegistered: true,
    since: "2025-02-03",
    paymentTermsDays: 14,
    creditLimit: "75000000",
    salesperson: "Bagus Santoso",
    address: {
      line1: "Jl. Soekarno-Hatta No. 289",
      city: "Kota Bandung",
      district: "Bojongloa Kidul",
      village: "Kebon Lega",
      province: "Jawa Barat",
      postalCode: "40234",
      country: "Indonesia",
    },
    contacts: [
      person("Yusuf Hidayat", "Purchasing", "sinarteknik.co.id", "+62 813 2222 1100", true),
    ],
    notes: ["Ask for payment before the next order while an invoice is overdue."],
  },
  {
    code: "CUS-0110",
    name: "PT Nusantara Manufaktur",
    category: "Manufacturing",
    status: "active",
    email: "procurement@nusamanufaktur.com",
    phone: "+62 31 8498 7700",
    taxId: "01.987.654.3-641.000",
    vatRegistered: true,
    website: "nusamanufaktur.com",
    since: "2023-09-18",
    paymentTermsDays: 45,
    creditLimit: "500000000",
    salesperson: "Dian Puspita",
    address: {
      line1: "Jl. Rungkut Industri III No. 21",
      city: "Kota Surabaya",
      district: "Rungkut",
      village: "Rungkut Menanggal",
      province: "Jawa Timur",
      postalCode: "60293",
      country: "Indonesia",
    },
    contacts: [
      person("Maria Sitompul", "Purchasing", "nusamanufaktur.com", "+62 811 3300 451", true),
      person("Doni Kurniawan", "Finance", "nusamanufaktur.com", "+62 811 3300 452"),
    ],
    notes: ["Quote their PO number on the delivery note and the invoice."],
  },
  {
    code: "CUS-0111",
    name: "Toko Bangunan Sejahtera",
    category: "Retail",
    status: "active",
    email: "sejahtera.tb@gmail.com",
    phone: "+62 251 833 9010",
    taxId: "74.123.456.7-404.000",
    vatRegistered: false,
    since: "2026-01-22",
    paymentTermsDays: 7,
    creditLimit: "50000000",
    salesperson: "Citra Ayu",
    address: {
      line1: "Jl. Raya Pajajaran No. 45",
      city: "Kota Bogor",
      district: "Bogor Timur",
      village: "Baranangsiang",
      province: "Jawa Barat",
      postalCode: "16143",
      country: "Indonesia",
    },
    contacts: [person("Hendra Gunawan", "Purchasing", "gmail.com", "+62 856 9000 771", true)],
    notes: [],
  },
  {
    code: "CUS-0090",
    name: "PT Karya Lama Abadi",
    category: "Construction",
    status: "archived",
    email: "info@karyalama.co.id",
    phone: "+62 21 4400 120",
    taxId: "01.222.333.4-005.000",
    vatRegistered: true,
    since: "2022-03-01",
    paymentTermsDays: 30,
    creditLimit: "0",
    salesperson: "Bagus Santoso",
    address: {
      line1: "Jl. Pemuda No. 7",
      city: "Kota Jakarta Timur",
      district: "Pulogadung",
      village: "Rawamangun",
      province: "DKI Jakarta",
      postalCode: "13220",
      country: "Indonesia",
    },
    contacts: [],
    notes: ["Stopped trading in 2025."],
  },
];

export const CUSTOMER_BY_CODE = new Map(CUSTOMERS.map((c) => [c.code, c]));

/** Our accounts customers pay into, the default first (`cash-accounts-data.ts`). */
export const RECEIVING_ACCOUNTS = receivingAccounts();
export const PAYMENT_METHODS = ["bankTransfer", "cash", "giro"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const COURIERS = ["Own fleet", "Dakota Cargo", "JNE Trucking"];

// ---- Documents ----

export const SALES_STAGES = ["quotation", "order", "delivery", "invoice", "payment"] as const;
export type SalesStage = (typeof SALES_STAGES)[number];
/** The stages that have pages (quotations have none yet). */
export type SalesKind = Exclude<SalesStage, "quotation">;

export const KIND_SEGMENT: Record<SalesKind, string> = {
  order: "orders",
  delivery: "deliveries",
  invoice: "invoices",
  payment: "payments",
};

export type SalesLine = {
  item: string;
  description: string;
  qty: string;
  unit: string;
  price: string;
  /** On delivery and invoice lines: the sales order the line belongs to. */
  order?: string;
  /** On invoice lines: the delivery billed. */
  delivery?: string;
};

export type SalesDoc = {
  /** The document number, also its id. */
  id: string;
  stage: SalesStage;
  customer: string;
  date: string;
  /** Order: expected delivery. Invoice: due date. Quotation: valid until. */
  due?: string;
  /** The documents of the previous stage this came from. */
  from: string[];
  lines: SalesLine[];
  /** Not yet confirmed or posted: an order, delivery, invoice or payment still being written. */
  draft?: boolean;
  /** Order: the customer's own PO number. */
  customerRef?: string;
  salesperson?: string;
  warehouse?: string;
  /** Delivery. */
  courier?: string;
  tracking?: string;
  recipient?: string;
  /** Invoice: tax invoice (faktur pajak) number. */
  taxInvoice?: string;
  /** Payment. */
  method?: PaymentMethod;
  account?: string;
  reference?: string;
  allocations?: { invoice: string; amount: string }[];
  notes?: string[];
};

/** An order line for a sample item, at its sales price. */
function line(sku: string, qty: number, extra: Partial<SalesLine> = {}): SalesLine {
  const item = ITEM_BY_SKU.get(sku);
  return {
    item: sku,
    description: item?.name ?? sku,
    unit: item?.unit ?? "pcs",
    price: item?.salesPrice || "100000",
    qty: String(qty),
    ...extra,
  };
}

const SHEET = "SS-304-2MM";
const BOLT = "HB-M10-100";
const CRATE = "PK-CRATE-L";
const ALU = "AL-6061-3MM";
const ROD = "WR-E7018-5KG";
const GASKET = "GS-SPW-4IN";

const of = (order: string, delivery?: string) => ({ order, delivery });

const quotation = (id: string, customer: string, date: string, lines: SalesLine[]): SalesDoc => ({
  id,
  stage: "quotation",
  customer,
  date,
  from: [],
  lines,
});

export const SALES_DOCS: SalesDoc[] = [
  // SO-0301: delivered, invoiced and paid in full.
  quotation("SQ-2026-0071", "CUS-0107", "2026-10-28", [line(SHEET, 60), line(BOLT, 40)]),
  {
    id: "SO-2026-0301",
    stage: "order",
    customer: "CUS-0107",
    date: "2026-11-03",
    due: "2026-11-10",
    from: ["SQ-2026-0071"],
    lines: [line(SHEET, 60), line(BOLT, 40)],
    customerRef: "MBK/PO/1102",
    salesperson: "Dian Puspita",
    warehouse: "Gudang Cikarang",
    notes: ["Deliver to the Kebon Sirih project site."],
  },
  {
    id: "DO-2026-0221",
    stage: "delivery",
    customer: "CUS-0107",
    date: "2026-11-09",
    from: ["SO-2026-0301"],
    lines: [line(SHEET, 60, of("SO-2026-0301")), line(BOLT, 40, of("SO-2026-0301"))],
    warehouse: "Gudang Cikarang",
    courier: "Own fleet",
    tracking: "B 9123 KXA",
    recipient: "Slamet Riyadi",
  },
  {
    id: "INV-2026-0412",
    stage: "invoice",
    customer: "CUS-0107",
    date: "2026-11-10",
    due: "2026-12-10",
    from: ["DO-2026-0221"],
    lines: [
      line(SHEET, 60, of("SO-2026-0301", "DO-2026-0221")),
      line(BOLT, 40, of("SO-2026-0301", "DO-2026-0221")),
    ],
    taxInvoice: "010.000-26.00022001",
  },

  // SO-0305: partly delivered; its invoice partly paid.
  {
    id: "SO-2026-0305",
    stage: "order",
    customer: "CUS-0107",
    date: "2026-11-20",
    due: "2026-12-15",
    from: [],
    lines: [line(ALU, 40), line(ROD, 30), line(CRATE, 20)],
    customerRef: "MBK/PO/1157",
    salesperson: "Dian Puspita",
    warehouse: "Gudang Bekasi",
    notes: ["Partial deliveries accepted."],
  },
  {
    id: "DO-2026-0224",
    stage: "delivery",
    customer: "CUS-0107",
    date: "2026-11-27",
    from: ["SO-2026-0305"],
    lines: [line(ALU, 24, of("SO-2026-0305")), line(ROD, 30, of("SO-2026-0305"))],
    warehouse: "Gudang Bekasi",
    courier: "Dakota Cargo",
    tracking: "DKT-8842019",
    recipient: "Slamet Riyadi",
  },
  {
    id: "INV-2026-0415",
    stage: "invoice",
    customer: "CUS-0107",
    date: "2026-11-28",
    due: "2026-12-28",
    from: ["DO-2026-0224"],
    lines: [
      line(ALU, 24, of("SO-2026-0305", "DO-2026-0224")),
      line(ROD, 30, of("SO-2026-0305", "DO-2026-0224")),
    ],
    taxInvoice: "010.000-26.00022015",
  },

  // SO-0309: delivered and invoiced, now overdue.
  quotation("SQ-2026-0074", "CUS-0108", "2026-11-02", [line(GASKET, 80), line(ROD, 20)]),
  {
    id: "SO-2026-0309",
    stage: "order",
    customer: "CUS-0108",
    date: "2026-11-05",
    due: "2026-11-12",
    from: ["SQ-2026-0074"],
    lines: [line(GASKET, 80), line(ROD, 20)],
    salesperson: "Bagus Santoso",
    warehouse: "Gudang Bekasi",
  },
  {
    id: "DO-2026-0219",
    stage: "delivery",
    customer: "CUS-0108",
    date: "2026-11-11",
    from: ["SO-2026-0309"],
    lines: [line(GASKET, 80, of("SO-2026-0309")), line(ROD, 20, of("SO-2026-0309"))],
    warehouse: "Gudang Bekasi",
    courier: "JNE Trucking",
    tracking: "JT-5520117",
    recipient: "Yusuf Hidayat",
  },
  {
    id: "INV-2026-0409",
    stage: "invoice",
    customer: "CUS-0108",
    date: "2026-11-12",
    due: "2026-11-26",
    from: ["DO-2026-0219"],
    lines: [
      line(GASKET, 80, of("SO-2026-0309", "DO-2026-0219")),
      line(ROD, 20, of("SO-2026-0309", "DO-2026-0219")),
    ],
    taxInvoice: "010.000-26.00021990",
  },

  // SO-0314: confirmed, nothing delivered yet.
  {
    id: "SO-2026-0314",
    stage: "order",
    customer: "CUS-0110",
    date: "2026-12-04",
    due: "2026-12-18",
    from: [],
    lines: [line(SHEET, 150), line(ALU, 60), line(CRATE, 40), line(BOLT, 100)],
    customerRef: "NM-4500012881",
    salesperson: "Dian Puspita",
    warehouse: "Gudang Cikarang",
    notes: ["Quote NM-4500012881 on every delivery note."],
  },

  // SO-0316: delivered, not yet invoiced.
  {
    id: "SO-2026-0316",
    stage: "order",
    customer: "CUS-0111",
    date: "2026-12-07",
    due: "2026-12-10",
    from: [],
    lines: [line(BOLT, 25), line(ROD, 10)],
    salesperson: "Citra Ayu",
    warehouse: "Gudang Bekasi",
  },
  {
    id: "DO-2026-0228",
    stage: "delivery",
    customer: "CUS-0111",
    date: "2026-12-09",
    from: ["SO-2026-0316"],
    lines: [line(BOLT, 25, of("SO-2026-0316")), line(ROD, 10, of("SO-2026-0316"))],
    warehouse: "Gudang Bekasi",
    courier: "Own fleet",
    tracking: "B 9456 KXB",
    recipient: "Hendra Gunawan",
  },

  // SO-0318: a draft.
  {
    id: "SO-2026-0318",
    stage: "order",
    customer: "CUS-0110",
    date: "2026-12-10",
    due: "2026-12-24",
    from: [],
    lines: [line(GASKET, 200)],
    salesperson: "Dian Puspita",
    warehouse: "Gudang Cikarang",
    draft: true,
  },

  // Drafts of the other kinds: kept out of every total, delivered quantity and balance.
  {
    id: "DO-2026-0231",
    stage: "delivery",
    customer: "CUS-0110",
    date: "2026-12-11",
    from: ["SO-2026-0314"],
    lines: [line(SHEET, 50, of("SO-2026-0314")), line(BOLT, 100, of("SO-2026-0314"))],
    warehouse: "Gudang Cikarang",
    courier: "Dakota Cargo",
    draft: true,
  },
  {
    id: "INV-2026-0418",
    stage: "invoice",
    customer: "CUS-0111",
    date: "2026-12-11",
    due: "2026-12-26",
    from: ["DO-2026-0228"],
    lines: [
      line(BOLT, 25, of("SO-2026-0316", "DO-2026-0228")),
      line(ROD, 10, of("SO-2026-0316", "DO-2026-0228")),
    ],
    draft: true,
  },

  // Payments.
  {
    id: "RCV-2026-0155",
    stage: "payment",
    customer: "CUS-0107",
    date: "2026-12-08",
    from: ["INV-2026-0412"],
    lines: [],
    method: "bankTransfer",
    account: "bca",
    reference: "TRF/20261208/771204",
    // The invoice's total, filled in below.
    allocations: [{ invoice: "INV-2026-0412", amount: "full" }],
  },
  {
    id: "RCV-2026-0158",
    stage: "payment",
    customer: "CUS-0107",
    date: "2026-12-10",
    from: ["INV-2026-0415"],
    lines: [],
    method: "giro",
    account: "mandiri",
    reference: "GR 004417",
    allocations: [{ invoice: "INV-2026-0415", amount: "10000000" }],
  },
  {
    id: "RCV-2026-0159",
    stage: "payment",
    customer: "CUS-0107",
    date: "2026-12-11",
    from: ["INV-2026-0415"],
    lines: [],
    method: "bankTransfer",
    account: "bca",
    reference: "",
    allocations: [{ invoice: "INV-2026-0415", amount: "5000000" }],
    draft: true,
  },
];

export const SALES_BY_ID = new Map(SALES_DOCS.map((doc) => [doc.id, doc]));

// ---- Figures ----

export const sum = (values: Decimal[]) => values.reduce((a, b) => a.plus(b), new Decimal(0));
export const lineAmount = (l: { qty: string; price: string }) =>
  new Decimal(l.qty || "0").times(l.price || "0");
export const subtotalOf = (doc: SalesDoc) => sum(doc.lines.map(lineAmount));
export const taxOf = (doc: SalesDoc) => subtotalOf(doc).times(TAX_RATE).toDecimalPlaces(0);
/** A payment's total is what it allocates; every other document's is its lines with tax. */
export const totalOf = (doc: SalesDoc): Decimal =>
  doc.stage === "payment"
    ? sum((doc.allocations ?? []).map((a) => new Decimal(a.amount)))
    : subtotalOf(doc).plus(taxOf(doc));

// "full" allocations settle the whole invoice.
for (const doc of SALES_DOCS) {
  for (const a of doc.allocations ?? []) {
    if (a.amount === "full") a.amount = totalOf(SALES_BY_ID.get(a.invoice)!).toString();
  }
}

export const docsOfStage = (stage: SalesStage) =>
  SALES_DOCS.filter((d) => d.stage === stage).sort((a, b) => b.date.localeCompare(a.date));

/** The documents of a stage that count: drafts are left out of every total and balance. */
export const postedOfStage = (stage: SalesStage) => docsOfStage(stage).filter((d) => !d.draft);

export const paidOn = (invoice: SalesDoc) =>
  sum(
    postedOfStage("payment").flatMap((p) =>
      (p.allocations ?? [])
        .filter((a) => a.invoice === invoice.id)
        .map((a) => new Decimal(a.amount)),
    ),
  );
export const openOn = (invoice: SalesDoc) =>
  Decimal.max(totalOf(invoice).minus(paidOn(invoice)), 0);

/** Quantity of `item` of sales order `order` on documents of `stage` (delivered or invoiced). */
export const qtyOf = (stage: "delivery" | "invoice", order: string, item: string) =>
  sum(
    postedOfStage(stage)
      .flatMap((d) => d.lines)
      .filter((l) => l.order === order && l.item === item)
      .map((l) => new Decimal(l.qty)),
  );

/** How far an order has been delivered, invoiced (by value, before tax) and paid. */
export function orderProgress(order: SalesDoc) {
  const subtotal = subtotalOf(order);
  const covered = (stage: "delivery" | "invoice") =>
    sum(order.lines.map((l) => Decimal.min(qtyOf(stage, order.id, l.item), l.qty).times(l.price)));
  const share = (part: Decimal, whole: Decimal) =>
    whole.isZero() ? 0 : part.dividedBy(whole).toNumber();
  // Payments settle invoices; an invoice passes them on by this order's share of its lines.
  const paid = sum(
    postedOfStage("invoice").map((invoice) => {
      const all = subtotalOf(invoice);
      const mine = sum(invoice.lines.filter((l) => l.order === order.id).map(lineAmount));
      return all.isZero() ? new Decimal(0) : paidOn(invoice).times(mine).dividedBy(all);
    }),
  ).toDecimalPlaces(0);
  const total = totalOf(order);
  return {
    total,
    paid,
    open: total.minus(paid),
    delivered: share(covered("delivery"), subtotal),
    invoiced: share(covered("invoice"), subtotal),
    paidShare: share(paid, total),
  };
}

/** Message keys under `dummy.sales.statuses`. */
export type SalesStatus =
  | "accepted"
  | "draft"
  | "confirmed"
  | "partlyDelivered"
  | "delivered"
  | "invoiced"
  | "completed"
  | "toInvoice"
  | "unpaid"
  | "partlyPaid"
  | "paid"
  | "overdue"
  | "posted";

const STATUS: Record<SalesStatus, { tone: Tone; state: FlowState }> = {
  accepted: { tone: "success", state: "done" },
  draft: { tone: "neutral", state: "open" },
  confirmed: { tone: "brand", state: "open" },
  partlyDelivered: { tone: "brand", state: "partial" },
  delivered: { tone: "brand", state: "partial" },
  invoiced: { tone: "brand", state: "partial" },
  completed: { tone: "success", state: "done" },
  toInvoice: { tone: "brand", state: "partial" },
  unpaid: { tone: "neutral", state: "open" },
  partlyPaid: { tone: "brand", state: "partial" },
  paid: { tone: "success", state: "done" },
  overdue: { tone: "warning", state: "open" },
  posted: { tone: "success", state: "done" },
};

function statusKey(doc: SalesDoc): SalesStatus {
  if (doc.draft) return "draft";
  switch (doc.stage) {
    case "quotation":
      return "accepted";
    case "order": {
      const p = orderProgress(doc);
      if (p.paidShare >= 1) return "completed";
      if (p.invoiced >= 1) return "invoiced";
      if (p.delivered >= 1) return "delivered";
      return p.delivered > 0 ? "partlyDelivered" : "confirmed";
    }
    case "delivery":
      return SALES_DOCS.some((d) => d.stage === "invoice" && !d.draft && d.from.includes(doc.id))
        ? "invoiced"
        : "toInvoice";
    case "invoice": {
      if (openOn(doc).isZero()) return "paid";
      if ((doc.due ?? "") < TODAY) return "overdue";
      return paidOn(doc).isZero() ? "unpaid" : "partlyPaid";
    }
    case "payment":
      return "posted";
  }
}

export function statusOf(doc: SalesDoc) {
  const key = statusKey(doc);
  return { key, ...STATUS[key] };
}

// ---- Links ----

/** Documents linked to `doc` through the chain (back and forward), itself excluded. */
export function relatedTo(doc: SalesDoc) {
  const found = new Set<string>();
  const up = (d: SalesDoc) =>
    d.from.forEach((id) => {
      const parent = SALES_BY_ID.get(id);
      if (parent && !found.has(id)) {
        found.add(id);
        up(parent);
      }
    });
  const down = (id: string) =>
    SALES_DOCS.filter((d) => d.from.includes(id)).forEach((child) => {
      if (!found.has(child.id)) {
        found.add(child.id);
        down(child.id);
      }
    });
  up(doc);
  down(doc.id);
  return found;
}

/** The linked documents by stage; `doc`'s own stage holds only itself. */
export function byStageOf(doc: SalesDoc) {
  const related = relatedTo(doc);
  return Object.fromEntries(
    SALES_STAGES.map((stage) => [
      stage,
      stage === doc.stage
        ? [doc]
        : SALES_DOCS.filter((d) => d.stage === stage && related.has(d.id)),
    ]),
  ) as Record<SalesStage, SalesDoc[]>;
}

export const listHref = (kind: SalesKind) => `${SALES_PATHS[kind]}`;

/** A document's page, or undefined for quotations (no page yet). */
export const salesHref = (doc: SalesDoc) =>
  doc.stage === "quotation" ? undefined : `${listHref(doc.stage)}/${encodeURIComponent(doc.id)}`;

export const customerHref = (code: string) => `${CUSTOMERS_PATH}/${encodeURIComponent(code)}`;

/** The kinds created from another document, and the kind each starts from. */
export const SALES_SOURCE_KIND = {
  delivery: "order",
  invoice: "delivery",
  payment: "invoice",
} as const satisfies Partial<Record<SalesKind, SalesKind>>;
export type SalesFromKind = keyof typeof SALES_SOURCE_KIND;

/**
 * The new form of a `kind` document made from `sourceId`, under the source's own address:
 * `/dummy/order/sales/SO-1/deliveries/new`. Starting with no source uses the flat `/new`.
 */
export const salesNewFromHref = (kind: SalesFromKind, sourceId: string) =>
  `${listHref(SALES_SOURCE_KIND[kind])}/${encodeURIComponent(sourceId)}/${KIND_SEGMENT[kind]}/new`;
