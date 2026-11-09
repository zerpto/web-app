"use client";

import { ArchiveBoxIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { useItem, WarehouseName } from "@/components/inventory/lookups";
import { TextLink } from "@/components/ui/text-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { Card, QueryError } from "@/components/ui/page";
import { useCrumbs } from "@/lib/breadcrumbs";
import { accountLabel, taxLabel, useAccounts, useTaxRates } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { ArchiveItemsDialog } from "./items-page";
import { ActiveBadge } from "./status-badges";

/**
 * One item, read-only. Editing is a separate action. `embedded` is the side-panel version: no
 * back link, no card frame, and the fields stack in one column.
 */
export function ItemDetail({ itemId, embedded = false }: { itemId: string; embedded?: boolean }) {
  const t = useTranslations("items");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const query = useItem(itemId);
  const { byId: accounts } = useAccounts();
  const { byId: taxRates } = useTaxRates();
  const [archiving, setArchiving] = useState(false);

  useBreadcrumbTrail([...c.nav("/catalog/items"), { label: query.data?.name ?? itemId }]);

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (query.isError) {
    return (
      <div className="space-y-6">
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      </div>
    );
  }

  const item = query.data;
  const salesAccount = item.salesAccountId ? accounts.get(item.salesAccountId) : undefined;
  const purchaseAccount = item.purchaseAccountId ? accounts.get(item.purchaseAccountId) : undefined;
  const taxRate = item.taxRateId ? taxRates.get(item.taxRateId) : undefined;
  const price = (money?: { amount: string; currency: string }) =>
    money ? formatMoney(money.amount, money.currency) : undefined;

  return (
    <div className={embedded ? "space-y-4" : "space-y-6"}>
      <div
        className={
          embedded ? "space-y-3" : "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        }
      >
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1
              className={
                embedded
                  ? "text-lg font-semibold tracking-tight text-zinc-900 dark:text-white"
                  : "text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white"
              }
            >
              {item.name}
            </h1>
            <ActiveBadge status={item.status} />
            <Badge>{t(item.type)}</Badge>
            {item.isStocked && <Badge tone="brand">{t("stocked")}</Badge>}
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{item.sku}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <TextLink
            href={`/catalog/items/${encodeURIComponent(itemId)}/edit?from=detail`}
            variant="secondary"
          >
            <PencilSquareIcon aria-hidden="true" className="size-5" />
            {tc("edit")}
          </TextLink>
          {item.status !== "archived" && (
            <Can>
              <Button variant="secondary" onClick={() => setArchiving(true)}>
                <ArchiveBoxIcon aria-hidden="true" className="size-5" />
                {tc("archive")}
              </Button>
            </Can>
          )}
        </div>
      </div>

      <Body embedded={embedded}>
        <Section embedded={embedded} title={t("general")}>
          <Field label={t("unit")}>{item.unit}</Field>
          <div className={embedded ? undefined : "sm:col-span-2"}>
            <Field label={t("descriptionLabel")}>{item.description}</Field>
          </div>
        </Section>

        <Section embedded={embedded} title={t("pricing")}>
          <Field label={t("salesPrice")}>{price(item.salesPrice)}</Field>
          <Field label={t("purchasePrice")}>{price(item.purchasePrice)}</Field>
        </Section>

        <Section embedded={embedded} title={t("accounting")}>
          <Field label={t("salesAccount")}>
            {salesAccount ? accountLabel(salesAccount) : undefined}
          </Field>
          <Field label={t("purchaseAccount")}>
            {purchaseAccount ? accountLabel(purchaseAccount) : undefined}
          </Field>
          <Field label={t("taxRate")}>{taxRate ? taxLabel(taxRate) : undefined}</Field>
        </Section>

        {item.type === "goods" && (
          <Section embedded={embedded} title={t("inventory")}>
            <Field label={t("isStocked")}>{item.isStocked ? t("stocked") : t("notStocked")}</Field>
            <Field label={t("defaultWarehouse")}>
              {item.defaultWarehouseId ? <WarehouseName id={item.defaultWarehouseId} /> : undefined}
            </Field>
          </Section>
        )}

        {item.units.length > 0 && (
          <div className={embedded ? "py-4" : "p-6 sm:p-8"}>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("units")}</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs text-zinc-500 dark:text-zinc-400">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {t("unitName")}
                    </th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">
                      {t("factor")}
                    </th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">
                      {t("salesPrice")}
                    </th>
                    <th scope="col" className="py-2 pl-4 text-right font-medium">
                      {t("purchasePrice")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                  {item.units.map((unit) => (
                    <tr key={unit.unit}>
                      <td className="py-2.5 pr-4 font-medium text-zinc-900 dark:text-white">
                        {unit.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right text-zinc-600 tabular-nums dark:text-zinc-300">
                        {format.number(Number(unit.factor))} {item.unit}
                      </td>
                      <td className="px-4 py-2.5 text-right text-zinc-600 tabular-nums dark:text-zinc-300">
                        {price(unit.salesPrice) ?? "—"}
                      </td>
                      <td className="py-2.5 pl-4 text-right text-zinc-600 tabular-nums dark:text-zinc-300">
                        {price(unit.purchasePrice) ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Body>

      <ArchiveItemsDialog items={archiving ? [item] : null} onClose={() => setArchiving(false)} />
    </div>
  );
}

/** The sections block: a card on a page, plain stacked content in the side panel. */
function Body({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  const divide = "divide-y divide-zinc-200 dark:divide-white/10";
  return embedded ? (
    <div className={divide}>{children}</div>
  ) : (
    <Card className={divide}>{children}</Card>
  );
}

function Section({
  title,
  embedded,
  children,
}: {
  title: string;
  embedded: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={embedded ? "py-4" : "p-6 sm:p-8"}>
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</h2>
      <dl
        className={
          embedded
            ? "mt-3 grid gap-y-4 text-sm"
            : "mt-4 grid gap-x-8 gap-y-5 text-sm sm:grid-cols-3"
        }
      >
        {children}
      </dl>
    </section>
  );
}

function Field({ label, children }: { label: string; children?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">{children || "—"}</dd>
    </div>
  );
}
