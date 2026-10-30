"use client";

import { ArrowsUpDownIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import type { ListRow } from "@/lib/api/use-cursor-list";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useFormatDay, useFormatMoney } from "@/lib/format";

type CashTransfer = ListRow<"/v1/cash/transfers">;

/** /v1/cash/transfers: money moved between cash accounts. */
export function CashTransferPage() {
  const t = useTranslations("cashTransfers");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { accounts: cashAccounts, byId } = useCashAccounts();
  const [account, setAccount] = useState("");

  const list = useCursorList("/v1/cash/transfers", {
    filters: { ...(account && { cashAccountId: account }) },
  });

  const columns: Column<CashTransfer>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (transfer) => (
        <Link
          href={`/accounting/transfers/${encodeURIComponent(transfer.id)}`}
          className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
        >
          {formatDay(transfer.transferDate)}
        </Link>
      ),
    },
    {
      id: "from",
      header: t("from"),
      cell: (transfer) => {
        const from = byId.get(transfer.fromCashAccountId);
        return (
          <span className="text-zinc-600 dark:text-zinc-300">
            {from ? cashAccountLabel(from) : "…"}
          </span>
        );
      },
    },
    {
      id: "to",
      header: t("to"),
      cell: (transfer) => {
        const to = byId.get(transfer.toCashAccountId);
        return (
          <span className="text-zinc-600 dark:text-zinc-300">
            {to ? cashAccountLabel(to) : "…"}
          </span>
        );
      },
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (transfer) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(transfer.amount, transfer.currency)}
        </span>
      ),
    },
    {
      id: "fee",
      header: t("feeAmount"),
      align: "right",
      cell: (transfer) =>
        transfer.feeAmount ? (
          <span className="text-zinc-600 dark:text-zinc-300">
            {formatMoney(transfer.feeAmount, transfer.currency)}
          </span>
        ) : (
          <span className="text-zinc-400 dark:text-zinc-500">—</span>
        ),
    },
    {
      id: "status",
      header: tc("status"),
      cell: (transfer) => (
        <Badge tone={transfer.status === "posted" ? "success" : "neutral"}>
          {t(`status.${transfer.status}`)}
        </Badge>
      ),
    },
  ];

  const createButton = (
    <Link href="/accounting/transfers/new" className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={createButton}
        crumbs={c.nav("/accounting/transfers")}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(transfer) => transfer.id}
            filtered={Boolean(account)}
            filters={
              <div className="w-full sm:w-64">
                <SelectField
                  compact
                  label={t("from")}
                  value={account}
                  onChange={setAccount}
                  options={[
                    { value: "", label: t("allAccounts") },
                    ...cashAccounts.map((a) => ({ value: a.id, label: cashAccountLabel(a) })),
                  ]}
                />
              </div>
            }
            empty={
              <EmptyState
                icon={ArrowsUpDownIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
