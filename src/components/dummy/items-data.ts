// Sample items for the dummy item form: every item bought on a sample document, with the details
// an item record would hold. No API.

import Decimal from "decimal.js";
import { DOCS, VENDOR, WAREHOUSES, itemImage } from "./dummy-data";
import type { EditableAttachment } from "@zerpto/ui/attachments";

export type ItemType = "goods" | "service";

export type ItemUnit = {
  unit: string;
  /** How many base units one of it holds. */
  factor: string;
  /** Per one of this unit; empty means the base price times `factor`. */
  salesPrice: string;
  purchasePrice: string;
};

export type SampleItem = {
  sku: string;
  name: string;
  description: string;
  type: ItemType;
  category: string;
  barcode: string;
  picture?: string;
  unit: string;
  salesPrice: string;
  purchasePrice: string;
  units: ItemUnit[];
  isStocked: boolean;
  defaultWarehouse: string;
  reorderPoint: string;
  vendor: string;
  leadTimeDays: number;
  salesAccount: string;
  purchaseAccount: string;
  taxRate: string;
  status: "active" | "archived";
  /** The photos, the first the main one (`picture`). Absent: only `picture`, if any. */
  photos?: EditableAttachment[];
  /** The SKU the sample documents know it by, once it has been changed on the edit page. */
  recordSku?: string;
};

/** Item code prefix → category. */
const CATEGORY_OF: [prefix: string, category: string][] = [
  ["SS-", "Raw materials"],
  ["AL-", "Raw materials"],
  ["CU-", "Raw materials"],
  ["HB-", "Fasteners"],
  ["HN-", "Fasteners"],
  ["FW-", "Fasteners"],
  ["GS-", "Piping"],
  ["BV-", "Piping"],
  ["PP-", "Piping"],
  ["EL-", "Piping"],
  ["HH-", "Piping"],
  ["WR-", "Consumables"],
  ["CD-", "Consumables"],
  ["PT-", "Consumables"],
  ["LB-", "Consumables"],
  ["SG-", "Consumables"],
  ["BR-", "Spare parts"],
  ["VB-", "Spare parts"],
  ["CB-", "Electrical"],
  ["PK-", "Packaging"],
];

export const CATEGORIES = [...new Set([...CATEGORY_OF.map(([, c]) => c), "Services"])];

/** The usual bigger unit for a base unit, and how many base units it holds. */
const PACK_OF: Record<string, [unit: string, factor: string]> = {
  pcs: ["box", "50"],
  box: ["carton", "10"],
  sheet: ["bundle", "10"],
  m: ["roll", "100"],
  roll: ["carton", "6"],
  pack: ["carton", "12"],
  pail: ["pallet", "24"],
  can: ["case", "12"],
  length: ["bundle", "10"],
};

export const ACCOUNTS = [
  { value: "4-1000", label: "4-1000 · Sales", kind: "sales" },
  { value: "4-1100", label: "4-1100 · Service revenue", kind: "sales" },
  { value: "1-1400", label: "1-1400 · Inventory", kind: "purchase" },
  { value: "5-1000", label: "5-1000 · Cost of goods sold", kind: "purchase" },
  { value: "6-2100", label: "6-2100 · Freight and delivery", kind: "purchase" },
  { value: "6-2200", label: "6-2200 · Supplies expense", kind: "purchase" },
] as const;

export const TAX_RATES = [
  { value: "ppn-11", label: "PPN 11%" },
  { value: "ppn-12", label: "PPN 12%" },
  { value: "exempt", label: "PPN exempt" },
];

/** Every item on a sample document's lines (payments have none), once. */
const LINES = [
  ...new Map(
    DOCS.filter((doc) => doc.stage !== "payment")
      .flatMap((doc) => doc.lines)
      .filter((line) => line.unit)
      .map((line) => [line.item, line]),
  ).values(),
];

/** A sales price from a purchase price: 30% on top, rounded to a thousand. */
const markUp = (price: string) =>
  new Decimal(price).times("1.3").dividedBy(1000).toDecimalPlaces(0).times(1000).toString();

const BOUGHT: SampleItem[] = LINES.map((line, i) => {
  const service = line.unit === "trip";
  const unit = line.unit ?? "pcs";
  const pack = PACK_OF[unit];
  return {
    sku: line.item,
    name: line.description,
    description: "",
    type: service ? "service" : "goods",
    category: service
      ? "Services"
      : (CATEGORY_OF.find(([prefix]) => line.item.startsWith(prefix))?.[1] ?? ""),
    barcode: service ? "" : `899${String(1000000000 + i * 7919).slice(0, 10)}`,
    picture: itemImage(line.item),
    unit,
    salesPrice: line.price ? markUp(line.price) : "",
    purchasePrice: line.price ?? "",
    units:
      pack && !service
        ? [{ unit: pack[0], factor: pack[1], salesPrice: "", purchasePrice: "" }]
        : [],
    isStocked: !service,
    defaultWarehouse: service ? "" : (WAREHOUSES[0]?.name ?? ""),
    reorderPoint: service ? "" : "20",
    vendor: VENDOR.code,
    leadTimeDays: service ? 1 : 7,
    salesAccount: service ? "4-1100" : "4-1000",
    purchaseAccount: service ? "6-2100" : "1-1400",
    taxRate: "ppn-11",
    status: "active",
  };
});

/** Two the documents do not have: one no longer sold, one just added and never used. */
const extra = (sku: string, name: string, over: Partial<SampleItem>): SampleItem => ({
  sku,
  name,
  description: "",
  type: "goods",
  category: "Consumables",
  barcode: "",
  picture: itemImage(sku),
  unit: "pcs",
  salesPrice: "",
  purchasePrice: "",
  units: [],
  isStocked: true,
  defaultWarehouse: WAREHOUSES[0]?.name ?? "",
  reorderPoint: "",
  vendor: VENDOR.code,
  leadTimeDays: 7,
  salesAccount: "4-1000",
  purchaseAccount: "1-1400",
  taxRate: "ppn-11",
  status: "active",
  ...over,
});

export const ITEMS: SampleItem[] = [
  ...BOUGHT,
  extra("CD-12IN", "Cutting disc, box of 25, 12 in", {
    description: "Discontinued by the maker. Use the 14 in disc instead.",
    unit: "box",
    purchasePrice: "267000",
    salesPrice: "347000",
    units: [{ unit: "carton", factor: "10", salesPrice: "", purchasePrice: "" }],
    status: "archived",
  }),
  extra("LB-GRS-01", "Grease, lithium EP2, 1 kg can", {
    unit: "can",
    purchasePrice: "78000",
    salesPrice: "101000",
  }),
];

export const ITEM_BY_SKU = new Map(ITEMS.map((item) => [item.sku, item]));
