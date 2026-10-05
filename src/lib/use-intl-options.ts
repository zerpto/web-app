import { useFormatter, useLocale } from "next-intl";
import { useMemo } from "react";
import type { SelectOption } from "@/components/ui/select-field";

/** IDR first (the spec's default); common trading currencies after. */
const CURRENCIES = ["IDR", "USD", "SGD", "MYR", "EUR", "JPY", "CNY", "AUD", "GBP"];

export const DEFAULT_CURRENCY = "IDR";
export const DEFAULT_TIMEZONE = "Asia/Jakarta";
export const DEFAULT_FISCAL_MONTH = 1;

/** Localized month names, 1 = January. */
export function useMonthOptions(): SelectOption<number>[] {
  const format = useFormatter();
  return useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        value: i + 1,
        label: format.dateTime(new Date(2024, i, 1), { month: "long" }),
      })),
    [format],
  );
}

/** Localized currency names, e.g. "IDR · Indonesian Rupiah". */
export function useCurrencyOptions(): SelectOption<string>[] {
  const locale = useLocale();
  return useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "currency" });
    return CURRENCIES.map((code) => ({ value: code, label: `${code} · ${names.of(code) ?? code}` }));
  }, [locale]);
}
