"use client";

// The customers as options of the large picker (`RichPicker` in `@zerpto/ui`): name, code, contact, city,
// terms, what they owe, what is overdue, credit left and open orders. Worked out from the same
// sample documents the customer pages show.

import { Initials } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useFormatMoney } from "@/lib/format";
import type { RichOption } from "@zerpto/ui";
import { customerFigures } from "./customer-figures";
import { CURRENCY, CUSTOMERS } from "./sales-data";

/** The customers (the active ones, or all), ready for `RichPicker`. */
export function useCustomerPickerOptions(activeOnly = true): RichOption[] {
  const t = useTranslations("dummy.picker");
  const formatMoney = useFormatMoney();
  return useMemo(
    () =>
      CUSTOMERS.filter((c) => !activeOnly || c.status === "active").map((c) => {
        const figures = customerFigures(c);
        const money = (value: { toString(): string }) => formatMoney(value.toString(), CURRENCY);
        const late = figures.overdue.greaterThan(0);
        const contact = c.contacts.find((p) => p.primary) ?? c.contacts[0];
        const limit = c.creditLimit.trim();
        const left = limit ? figures.outstanding.minus(limit).negated() : undefined;
        const credit =
          limit === "" ? t("noLimit") : limit === "0" ? t("noCredit") : money(left ?? 0);
        return {
          value: c.code,
          title: c.name,
          code: c.code,
          media: <Initials name={c.name} />,
          tag: late ? { label: t("overdue"), tone: "warning" as const } : undefined,
          details: [
            [contact?.name, c.address.city].filter(Boolean).join(" · "),
            t("termsLine", { days: c.paymentTermsDays, currency: CURRENCY }),
          ].filter(Boolean),
          stats: [
            { label: t("outstanding"), value: money(figures.outstanding) },
            { label: t("overdue"), value: money(figures.overdue), warning: late },
            { label: t("creditLeft"), value: credit, warning: left?.isNegative() },
            { label: t("openOrders"), value: String(figures.openOrders.length) },
          ],
        };
      }),
    [t, formatMoney, activeOnly],
  );
}
