"use client";

import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import clsx from "clsx";
import { detailStyles } from "@/components/ui/detail";
import { useFormatMoney } from "@/lib/format";

export type FeeBorneBy = "source" | "destination";

/**
 * Where a transfer's money goes: what leaves the source, the fee, what the destination receives,
 * and the journal entry that posts it. Shared by the transfer form (live, as the user types) and the
 * transfer page, so both read the same. Amounts that aren't valid yet show as a dash.
 */
export function TransferFlow({
  from,
  to,
  amount,
  currency,
  fee,
  feeBorneBy,
  feeAccount,
  fromLedger,
  toLedger,
  footer,
}: {
  /** Cash account names; undefined until picked (form) or loaded (page). */
  from?: string;
  to?: string;
  /** The transfer amount as typed or returned; invalid input counts as unknown. */
  amount: string;
  currency: string;
  fee: Decimal | null;
  feeBorneBy: FeeBorneBy;
  feeAccount?: string;
  /** Labels of the ledger accounts linked to the cash accounts. */
  fromLedger?: string;
  toLedger?: string;
  footer?: React.ReactNode;
}) {
  const t = useTranslations("cashTransfers.flow");
  const formatMoney = useFormatMoney();

  const base = /^\d+(\.\d+)?$/.test(amount.replace(",", "."))
    ? new Decimal(amount.replace(",", "."))
    : null;
  const sends = base && (fee && feeBorneBy === "source" ? base.plus(fee) : base);
  const receives = base && (fee && feeBorneBy === "destination" ? base.minus(fee) : base);
  const money = (value: Decimal | null) =>
    value && currency ? formatMoney(value.toFixed(2), currency) : "—";

  const journal = [
    { key: "to", account: toLedger ?? to ?? t("destination"), debit: receives, credit: null },
    ...(fee
      ? [{ key: "fee", account: feeAccount ?? t("feeAccount"), debit: fee, credit: null }]
      : []),
    { key: "from", account: fromLedger ?? from ?? t("source"), debit: null, credit: sends },
  ];

  return (
    <>
      <dl className="divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-white/10 dark:border-white/10">
        <FlowRow
          label={t("sends", { account: from ?? t("source") })}
          note={fee && feeBorneBy === "source" ? t("sendsWithFee") : undefined}
          value={money(sends)}
        />
        <FlowRow
          label={t("fee")}
          note={
            fee
              ? t(feeBorneBy === "source" ? "feeFromSource" : "feeFromDestination", {
                  account: feeAccount ?? t("feeAccount"),
                })
              : t("noFee")
          }
          value={fee ? money(fee) : "—"}
          muted={!fee}
        />
        <FlowRow
          label={t("receives", { account: to ?? t("destination") })}
          note={fee && feeBorneBy === "destination" ? t("receivesLessFee") : undefined}
          value={money(receives)}
          strong
        />
      </dl>

      <div className="border-t border-zinc-200 dark:border-white/10">
        <p className="pt-3 pr-(--gutter) pb-1 pl-(--row-start) text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {t("journal")}
        </p>
        <table className="w-full text-[13px]">
          <thead className="sr-only">
            <tr>
              <th scope="col">{t("account")}</th>
              <th scope="col">{t("debit")}</th>
              <th scope="col">{t("credit")}</th>
            </tr>
          </thead>
          <tbody>
            {journal.map((line) => (
              <tr key={line.key}>
                <td
                  className={clsx(
                    detailStyles.td,
                    "truncate text-zinc-700 first:pl-(--row-start) dark:text-zinc-300",
                    line.credit && "pl-6",
                  )}
                >
                  {line.account}
                </td>
                <td
                  className={clsx(
                    detailStyles.td,
                    "text-right text-zinc-900 tabular-nums dark:text-white",
                  )}
                >
                  {line.debit ? money(line.debit) : ""}
                </td>
                <td
                  className={clsx(
                    detailStyles.td,
                    "text-right text-zinc-900 tabular-nums dark:text-white",
                  )}
                >
                  {line.credit ? money(line.credit) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {footer && (
        <div className="border-t border-zinc-200 py-3 pr-(--gutter) pl-(--row-start) dark:border-white/10">
          {footer}
        </div>
      )}
    </>
  );
}

function FlowRow({
  label,
  note,
  value,
  strong,
  muted,
}: {
  label: string;
  note?: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 pr-(--gutter) pl-(--row-start)">
      <div className="min-w-0">
        <dt className="truncate text-sm text-zinc-700 dark:text-zinc-300">{label}</dt>
        {note && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{note}</p>}
      </div>
      <dd
        className={clsx(
          "shrink-0 tabular-nums",
          strong
            ? "text-lg font-semibold tracking-tight text-zinc-900 dark:text-white"
            : "text-sm font-medium",
          muted ? "text-zinc-400 dark:text-zinc-500" : !strong && "text-zinc-900 dark:text-white",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
