"use client";

import { BanknotesIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { buttonStyles } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import type { ListRow } from "@/lib/api/use-cursor-list";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts, useCreditCards } from "@/lib/cash";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { CreditCardPaymentStatusBadge } from "./credit-card-payment-status";

type Payment = ListRow<"/v1/credit-cards/payments">;

/** /v1/credit-cards/payments: money paid from a cash account towards a credit card. */
export function CreditCardPaymentPage() {
  const t = useTranslations("creditCardPayments");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { cards, byId: cardsById } = useCreditCards();
  const { byId: cashById } = useCashAccounts();
  const [card, setCard] = useState("");

  const list = useCursorList("/v1/credit-cards/payments", {
    filters: { ...(card && { creditCardId: card }) },
  });

  const columns: Column<Payment>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (payment) => (
        <Link
          href={`/accounting/credit-card-payments/${encodeURIComponent(payment.id)}`}
          className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
        >
          {formatDay(payment.paymentDate)}
        </Link>
      ),
    },
    {
      id: "card",
      header: t("card"),
      cell: (payment) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {cardsById.get(payment.creditCardId)?.name ?? "…"}
        </span>
      ),
    },
    {
      id: "cash",
      header: t("cashAccount"),
      hideBelow: "md",
      cell: (payment) => {
        const account = cashById.get(payment.cashAccountId);
        return (
          <span className="text-zinc-600 dark:text-zinc-300">
            {account ? cashAccountLabel(account) : "…"}
          </span>
        );
      },
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (payment) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(payment.amount, payment.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: tc("status"),
      cell: (payment) => <CreditCardPaymentStatusBadge status={payment.status} />,
    },
  ];

  const createButton = (
    <Link href="/accounting/credit-card-payments/new" className={buttonStyles("primary")}>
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
        crumbs={c.nav("/accounting/credit-card-payments")}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(payment) => payment.id}
            filtered={Boolean(card)}
            filters={
              <div className="w-full sm:w-64">
                <SelectField
                  compact
                  label={t("card")}
                  value={card}
                  onChange={setCard}
                  options={[
                    { value: "", label: t("allCards") },
                    ...cards.map((item) => ({ value: item.id, label: item.name })),
                  ]}
                />
              </div>
            }
            empty={
              <EmptyState
                icon={BanknotesIcon}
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
