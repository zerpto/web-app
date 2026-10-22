"use client";

import {
  ArrowTrendingUpIcon,
  BanknotesIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
  ReceiptPercentIcon,
  CubeIcon,
  ScaleIcon,
  TableCellsIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page";

const groups = [
  {
    id: "accounting",
    reports: [
      { id: "trialBalance", href: "/reports/trial-balance", icon: TableCellsIcon },
      { id: "profitAndLoss", href: "/reports/profit-and-loss", icon: ArrowTrendingUpIcon },
      { id: "balanceSheet", href: "/reports/balance-sheet", icon: ScaleIcon },
    ],
  },
  {
    id: "receivables",
    reports: [
      { id: "arAging", href: "/reports/ar-aging", icon: BanknotesIcon },
      { id: "apAging", href: "/reports/ap-aging", icon: CalendarDaysIcon },
    ],
  },
  {
    id: "inventory",
    reports: [
      { id: "stockCard", href: "/reports/stock-card", icon: ArrowTrendingUpIcon },
      { id: "inventoryValuation", href: "/reports/inventory-valuation", icon: CubeIcon },
    ],
  },
  {
    id: "taxAssets",
    reports: [
      { id: "ppn", href: "/reports/ppn", icon: ReceiptPercentIcon },
      { id: "pphWithholding", href: "/reports/pph-withholding", icon: BanknotesIcon },
      { id: "assetRegister", href: "/reports/asset-register", icon: BuildingOffice2Icon },
    ],
  },
] as const;

/** Landing page that links every report. */
export function ReportsIndex() {
  const t = useTranslations("reports");
  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />
      {groups.map((group) => (
        <section key={group.id} className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t(`groups.${group.id}`)}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.reports.map(({ id, href, icon: Icon }) => (
              <Link
                key={id}
                href={href}
                className="group hover:ring-brand-300 focus-visible:outline-brand-600 dark:hover:ring-brand-500/50 rounded-2xl bg-white p-5 ring-1 ring-zinc-200 transition hover:shadow-lg hover:shadow-zinc-900/5 focus-visible:outline-2 dark:bg-white/5 dark:ring-white/10"
              >
                <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-10 place-items-center rounded-xl ring-1">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="group-hover:text-brand-700 dark:group-hover:text-brand-400 mt-4 font-semibold text-zinc-900 dark:text-white">
                  {t(`names.${id}`)}
                </h3>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t(`about.${id}`)}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
