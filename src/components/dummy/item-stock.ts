// Stock and history of the sample items, worked out from the same records the other pages show:
// opening balances, goods receipts, sales deliveries and open sales orders. Every page that shows
// a stock figure takes it from here. No API.

import Decimal from "decimal.js";
import { docHref, POSTED_DOCS, WAREHOUSES } from "./dummy-data";
import { ITEMS, type SampleItem } from "./items-data";
import { postedOfStage, qtyOf, SALES_DOCS, salesHref, sum } from "./sales/sales-data";

export type StockState = "ok" | "low" | "short";

export type Movement = {
  id: string;
  date: string;
  kind: "opening" | "receipt" | "delivery";
  warehouse: string;
  /** Signed: positive comes in. */
  qty: Decimal;
  /** What one unit cost, on the way in. */
  cost?: string;
  doc?: { id: string; href: string };
  /** On hand across every warehouse after it. */
  balance: Decimal;
};

/** The day the opening balances were entered. */
const OPENING_DAY = "2026-10-01";

/**
 * What was already on the shelves of the items the documents trade, enough that no delivery goes
 * out of an empty warehouse.
 */
const OPENING: Record<string, Record<string, number>> = {
  "SS-304-2MM": { "Gudang Cikarang": 60 },
  "HB-M10-100": { "Gudang Cikarang": 40 },
  "AL-6061-3MM": { "Gudang Bekasi": 24 },
  "WR-E7018-5KG": { "Gudang Bekasi": 50 },
  "GS-SPW-4IN": { "Gudang Bekasi": 100 },
  "PK-CRATE-L": {},
};

/** Never in stock: not delivered by anyone yet. */
const NO_OPENING = ["CD-12IN", "LB-GRS-01"];

/** The rest: mostly well stocked, with a few running low and a few out. */
function openingOf(item: SampleItem, index: number): [warehouse: string, qty: number][] {
  if (!item.isStocked || NO_OPENING.includes(item.sku)) return [];
  const fixed = OPENING[item.sku];
  if (fixed) return Object.entries(fixed);
  const qty = index % 41 === 7 ? 0 : index % 17 === 5 ? 8 : 24 + ((index * 37) % 180);
  const warehouse = WAREHOUSES[index % 3 === 0 ? 1 : 0].name;
  return qty ? [[warehouse, qty]] : [];
}

const OPENINGS = new Map(ITEMS.map((item, i) => [item.sku, openingOf(item, i)]));

/** Every change to an item's stock, oldest first, with the running balance. */
export function movementsOf(item: SampleItem): Movement[] {
  const sku = item.recordSku ?? item.sku;
  const rows: Omit<Movement, "balance">[] = (OPENINGS.get(sku) ?? []).map(([warehouse, qty]) => ({
    id: `opening-${warehouse}`,
    date: OPENING_DAY,
    kind: "opening",
    warehouse,
    qty: new Decimal(qty),
    cost: item.purchasePrice || undefined,
  }));
  for (const doc of POSTED_DOCS.filter((d) => d.stage === "goodsReceipt")) {
    const warehouse = doc.facts.find((f) => f.key === "warehouse")?.text ?? WAREHOUSES[0].name;
    doc.lines
      .filter((line) => line.item === sku)
      .forEach((line, i) =>
        rows.push({
          id: `${doc.id}-${i}`,
          date: doc.date,
          kind: "receipt",
          warehouse,
          qty: new Decimal(line.qty ?? "0"),
          cost: line.price,
          doc: { id: doc.id, href: docHref(doc)! },
        }),
      );
  }
  for (const doc of postedOfStage("delivery")) {
    doc.lines
      .filter((line) => line.item === sku)
      .forEach((line, i) =>
        rows.push({
          id: `${doc.id}-${i}`,
          date: doc.date,
          kind: "delivery",
          warehouse: doc.warehouse ?? WAREHOUSES[0].name,
          qty: new Decimal(line.qty).negated(),
          doc: { id: doc.id, href: salesHref(doc)! },
        }),
      );
  }
  let balance = new Decimal(0);
  return rows
    .sort((a, b) => a.date.localeCompare(b.date) || b.qty.comparedTo(a.qty))
    .map((row) => {
      balance = balance.plus(row.qty);
      return { ...row, balance };
    });
}

/** What confirmed orders still have to deliver, per warehouse. */
function reservedOf(sku: string) {
  return SALES_DOCS.filter((d) => d.stage === "order" && !d.draft).flatMap((order) => {
    const ordered = sum(order.lines.filter((l) => l.item === sku).map((l) => new Decimal(l.qty)));
    const left = Decimal.max(ordered.minus(qtyOf("delivery", order.id, sku)), 0);
    return left.isZero() ? [] : [{ warehouse: order.warehouse ?? WAREHOUSES[0].name, qty: left }];
  });
}

/** Moving average cost: re-averaged on the way in, unchanged on the way out. */
function averageCostOf(movements: Movement[]) {
  let qty = new Decimal(0);
  let average: Decimal | undefined;
  for (const movement of movements) {
    if (movement.qty.greaterThan(0) && movement.cost) {
      const held = Decimal.max(qty, 0);
      average = (average ?? new Decimal(0))
        .times(held)
        .plus(movement.qty.times(movement.cost))
        .dividedBy(held.plus(movement.qty));
    }
    qty = movement.balance;
  }
  return average?.toDecimalPlaces(0);
}

export type StockFigures = {
  onHand: Decimal;
  reserved: Decimal;
  available: Decimal;
  averageCost?: Decimal;
  value: Decimal;
  /** Absent when there is nothing to say: not stocked, or never used and no reorder point. */
  state?: StockState;
  warehouses: {
    name: string;
    onHand: Decimal;
    reserved: Decimal;
    available: Decimal;
    value: Decimal;
  }[];
};

export function stockFigures(item: SampleItem): StockFigures {
  const stocked = item.type === "goods" && item.isStocked;
  const movements = stocked ? movementsOf(item) : [];
  const reservations = stocked ? reservedOf(item.recordSku ?? item.sku) : [];
  const averageCost = averageCostOf(movements);
  const valueOf = (qty: Decimal) => qty.times(averageCost ?? 0).toDecimalPlaces(0);
  const onHand = sum(movements.map((m) => m.qty));
  const reserved = sum(reservations.map((r) => r.qty));
  const available = onHand.minus(reserved);
  const reorderPoint = new Decimal(item.reorderPoint || "0");
  const quiet = movements.length === 0 && reservations.length === 0 && !item.reorderPoint;
  return {
    onHand,
    reserved,
    available,
    averageCost,
    value: valueOf(onHand),
    state:
      !stocked || quiet
        ? undefined
        : available.isNegative()
          ? "short"
          : available.lessThan(reorderPoint)
            ? "low"
            : "ok",
    warehouses: stocked
      ? WAREHOUSES.map(({ name }) => {
          const held = sum(movements.filter((m) => m.warehouse === name).map((m) => m.qty));
          const promised = sum(reservations.filter((r) => r.warehouse === name).map((r) => r.qty));
          return {
            name,
            onHand: held,
            reserved: promised,
            available: held.minus(promised),
            value: valueOf(held),
          };
        })
      : [],
  };
}
