"use client";

// Switches between the sales lists, in the header of each of them: the dummy has no menu entries.

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { CUSTOMERS_PATH } from "../dummy-data";
import { SALES_PATHS } from "./sales-data";

export type SalesSection = "customers" | "orders" | "deliveries" | "invoices" | "payments";
const SECTIONS: SalesSection[] = ["customers", "orders", "deliveries", "invoices", "payments"];

/** Each section's list page, in the service that owns it (partner, order, fulfillment, invoicing, payment). */
const SECTION_PATH: Record<SalesSection, string> = {
  customers: CUSTOMERS_PATH,
  orders: SALES_PATHS.order,
  deliveries: SALES_PATHS.delivery,
  invoices: SALES_PATHS.invoice,
  payments: SALES_PATHS.payment,
};

export function SalesNav({ current }: { current: SalesSection }) {
  const t = useTranslations("dummy.sales.titles");
  const router = useRouter();
  return (
    <SegmentedControl
      label={t(current)}
      size="sm"
      value={current}
      onChange={(next) => router.push(SECTION_PATH[next])}
      options={SECTIONS.map((value) => ({ value, label: t(value) }))}
    />
  );
}
