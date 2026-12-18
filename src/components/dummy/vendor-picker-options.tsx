"use client";

// The vendors as options of the large picker (`RichPicker` in `@zerpto/ui`): name, code, contact, city,
// terms, and what we owe them and how many orders are open. Worked out from the same sample
// records the vendor pages show.

import { Initials } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useFormatMoney } from "@/lib/format";
import { VENDOR } from "./dummy-data";
import { openOrders } from "./purchase-form-data";
import type { RichOption } from "@zerpto/ui";
import { TODAY } from "./sales/sales-data";
import { VendorLogo } from "./vendor-line";
import { VENDORS, vendorBalance } from "./vendor-records-data";

/** The active vendors, ready for `RichPicker`. */
export function useVendorPickerOptions(): RichOption[] {
  const t = useTranslations("dummy.picker");
  const formatMoney = useFormatMoney();
  return useMemo(
    () =>
      VENDORS.filter((v) => v.status === "active").map((v) => {
        const balance = vendorBalance(v.code, TODAY);
        const late = balance.overdue.greaterThan(0);
        const contact = v.contacts.find((c) => c.primary) ?? v.contacts[0];
        const money = (value: string) => formatMoney(value, VENDOR.currency);
        return {
          value: v.code,
          title: v.name,
          code: v.code,
          media: v.logo ? <VendorLogo src={v.logo} /> : <Initials name={v.name} />,
          tag: late ? { label: t("overdue"), tone: "warning" as const } : undefined,
          details: [
            [contact?.name, v.address.city].filter(Boolean).join(" · "),
            t("termsLine", { days: v.paymentTermsDays, currency: VENDOR.currency }),
          ].filter(Boolean),
          stats: [
            { label: t("outstanding"), value: money(balance.outstanding.toString()) },
            {
              label: t("overdue"),
              value: money(balance.overdue.toString()),
              warning: late,
            },
            { label: t("openOrders"), value: String(openOrders(v.code).length) },
          ],
        };
      }),
    [t, formatMoney],
  );
}
