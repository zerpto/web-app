"use client";

import { BuildingOffice2Icon, ReceiptPercentIcon } from "@heroicons/react/24/outline";
import { keepPreviousData } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { PartyField } from "@/components/finance/party-field";
import { AssetStatusBadge } from "@/components/assets/status-badges";
import { Badge } from "@/components/ui/badge";
import { TableFrame, tableStyles } from "@/components/ui/data-table";
import { Card, EmptyState, QueryError, TableSkeleton } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { Stat } from "@/components/ui/stat";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { downloadCsv } from "@/lib/csv";
import { rangePreset, today, useFormatDay, useFormatMoney, toDate, dayKey } from "@/lib/format";
import { useAssetCategories } from "@/lib/assets";
import { AsOfControls, RangeControls, ReportShell } from "./report-shell";

const cell = tableStyles.td;
const head = clsx(tableStyles.th, "font-medium");

/** Skeleton, error or the report body. */
function Body({
  query,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  children: React.ReactNode;
}) {
  if (query.isPending) {
    return (
      <Card>
        <TableSkeleton rows={5} />
      </Card>
    );
  }
  if (query.isError) {
    return (
      <Card>
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      </Card>
    );
  }
  return <>{children}</>;
}

/** GET /v1/reports/ppn: output PPN (sales) against input PPN (purchases). */
export function PpnReport() {
  const t = useTranslations("reports");
  const tp = useTranslations("ppnReport");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [range, setRange] = useState(() => rangePreset("lastMonth"));
  const query = useApiQuery(
    "/v1/reports/ppn",
    { startDate: toDate(range.start), endDate: toDate(range.end) },
    (request) => sdk.reports.getPpnReport(request),
    { placeholderData: keepPreviousData },
  );
  const data = query.data;
  const net = data ? new Decimal(data.netPayable) : new Decimal(0);

  return (
    <ReportShell
      title={t("names.ppn")}
      description={t("about.ppn")}
      controls={<RangeControls start={range.start} end={range.end} onChange={setRange} />}
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`ppn-${dayKey(data.startDate)}-${dayKey(data.endDate)}`, [
            [
              tp("direction"),
              tp("document"),
              tp("date"),
              tp("counterparty"),
              tp("taxId"),
              tp("dpp"),
              tp("ppn"),
            ],
            ...data.lines.map((l) => [
              tp(`directions.${l.direction}`),
              l.number ?? l.documentId,
              dayKey(l.date),
              l.counterpartyName ?? "",
              l.counterpartyTaxId ?? "",
              l.dpp,
              l.ppn,
            ]),
            [tp("netPayable"), "", "", "", "", "", data.netPayable],
          ]))
      }
    >
      <Body query={query}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat
                label={tp("output")}
                value={formatMoney(data.outputPpn, data.currency)}
                note={tp("outputNote")}
              />
              <Stat
                label={tp("input")}
                value={formatMoney(data.inputPpn, data.currency)}
                note={tp("inputNote")}
              />
              <Stat
                label={net.isNegative() ? tp("credit") : tp("netPayable")}
                value={formatMoney(net.abs(), data.currency)}
                note={net.isNegative() ? tp("creditNote") : tp("payableNote")}
                tone={net.isNegative() ? "good" : undefined}
              />
            </div>
            {(["output", "input"] as const).map((direction) => {
              const lines = data.lines.filter((line) => line.direction === direction);
              const dpp = direction === "output" ? data.outputDpp : data.inputDpp;
              const ppn = direction === "output" ? data.outputPpn : data.inputPpn;
              return (
                <TableFrame key={direction}>
                  <h2 className="border-b border-zinc-200 py-2 pr-(--gutter) pl-(--row-start) text-sm font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
                    {tp(`directions.${direction}`)}
                  </h2>
                  {lines.length === 0 ? (
                    <EmptyState icon={ReceiptPercentIcon} title={tp("noLines")} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className={tableStyles.table}>
                        <thead className={tableStyles.thead}>
                          <tr>
                            <th scope="col" className={head}>
                              {tp("document")}
                            </th>
                            <th scope="col" className={clsx(head, "hidden md:table-cell")}>
                              {tp("counterparty")}
                            </th>
                            <th
                              scope="col"
                              className={clsx(head, "hidden text-right sm:table-cell")}
                            >
                              {tp("dpp")}
                            </th>
                            <th scope="col" className={clsx(head, "text-right")}>
                              {tp("ppn")}
                            </th>
                          </tr>
                        </thead>
                        <tbody className={tableStyles.tbody}>
                          {lines.map((line) => (
                            <tr key={`${line.documentType}:${line.documentId}`}>
                              <td className={cell}>
                                <Link
                                  href={`${line.documentType === "ar_invoice" ? "/sales/invoices" : "/purchases/bills"}/${encodeURIComponent(line.documentId)}`}
                                  className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
                                >
                                  {line.number ?? line.documentId}
                                </Link>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                  {formatDay(line.date)}
                                </p>
                              </td>
                              <td className={clsx(cell, "hidden md:table-cell")}>
                                <p className="text-zinc-900 dark:text-white">
                                  {line.counterpartyName ?? "—"}
                                </p>
                                <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                                  {line.counterpartyTaxId ?? tp("noTaxId")}
                                </p>
                              </td>
                              <td
                                className={clsx(
                                  cell,
                                  "hidden text-right tabular-nums sm:table-cell",
                                )}
                              >
                                {formatMoney(line.dpp, data.currency)}
                              </td>
                              <td
                                className={clsx(
                                  cell,
                                  "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                                )}
                              >
                                {formatMoney(line.ppn, data.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                          <tr>
                            <td className={cell}>{tp("total")}</td>
                            <td className={clsx(cell, "hidden md:table-cell")} />
                            <td
                              className={clsx(cell, "hidden text-right tabular-nums sm:table-cell")}
                            >
                              {dpp ? formatMoney(dpp, data.currency) : "—"}
                            </td>
                            <td className={clsx(cell, "text-right tabular-nums")}>
                              {formatMoney(ppn, data.currency)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </TableFrame>
              );
            })}
          </div>
        )}
      </Body>
    </ReportShell>
  );
}

/** GET /v1/reports/pph-withholding: what was withheld from vendors in a period. */
export function WithholdingReport() {
  const t = useTranslations("reports");
  const tw = useTranslations("withholdingReport");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [range, setRange] = useState(() => rangePreset("lastMonth"));
  const [vendor, setVendor] = useState("");
  const query = useApiQuery(
    "/v1/reports/pph-withholding",
    {
      startDate: toDate(range.start),
      endDate: toDate(range.end),
      ...(vendor && { vendorId: vendor }),
    },
    (request) => sdk.reports.getPphWithholdingReport(request),
    { placeholderData: keepPreviousData },
  );
  const data = query.data;

  return (
    <ReportShell
      title={t("names.pphWithholding")}
      description={t("about.pphWithholding")}
      controls={
        <div className="space-y-4">
          <RangeControls start={range.start} end={range.end} onChange={setRange} />
          <div className="max-w-xs">
            <PartyField
              kind="ap"
              value={vendor}
              onChange={setVendor}
              label={tw("vendor")}
              anyLabel={tw("allVendors")}
            />
          </div>
        </div>
      }
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`pph-withholding-${dayKey(data.startDate)}-${dayKey(data.endDate)}`, [
            [tw("date"), tw("vendor"), tw("taxId"), tw("certificate"), tw("base"), tw("withheld")],
            ...data.lines.map((l) => [
              dayKey(l.withholdingDate),
              l.vendorName ?? l.vendorId,
              l.vendorTaxId ?? "",
              l.certificateNumber ?? "",
              l.baseAmount,
              l.amount,
            ]),
            [tw("total"), "", "", "", data.totalBase, data.totalWithheld],
          ]))
      }
    >
      <Body query={query}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Stat label={tw("totalBase")} value={formatMoney(data.totalBase, data.currency)} />
              <Stat
                label={tw("totalWithheld")}
                value={formatMoney(data.totalWithheld, data.currency)}
                note={tw("withheldNote")}
              />
            </div>
            <TableFrame>
              {data.lines.length === 0 ? (
                <EmptyState
                  icon={ReceiptPercentIcon}
                  title={tw("empty")}
                  description={tw("emptyBody")}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className={tableStyles.table}>
                    <thead className={tableStyles.thead}>
                      <tr>
                        <th scope="col" className={head}>
                          {tw("vendor")}
                        </th>
                        <th scope="col" className={clsx(head, "hidden sm:table-cell")}>
                          {tw("date")}
                        </th>
                        <th scope="col" className={clsx(head, "hidden text-right md:table-cell")}>
                          {tw("base")}
                        </th>
                        <th scope="col" className={clsx(head, "text-right")}>
                          {tw("withheld")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className={tableStyles.tbody}>
                      {data.lines.map((line) => (
                        <tr key={line.withholdingId}>
                          <td className={cell}>
                            <p className="font-medium text-zinc-900 dark:text-white">
                              {line.vendorName ?? line.vendorId}
                            </p>
                            <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                              {line.vendorTaxId ?? tw("noTaxId")}
                              {line.certificateNumber && ` · ${line.certificateNumber}`}
                            </p>
                          </td>
                          <td className={clsx(cell, "hidden sm:table-cell")}>
                            {formatDay(line.withholdingDate)}
                          </td>
                          <td
                            className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}
                          >
                            {formatMoney(line.baseAmount, data.currency)}
                          </td>
                          <td
                            className={clsx(
                              cell,
                              "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                            )}
                          >
                            {formatMoney(line.amount, data.currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                      <tr>
                        <td className={cell}>{tw("total")}</td>
                        <td className={clsx(cell, "hidden sm:table-cell")} />
                        <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>
                          {formatMoney(data.totalBase, data.currency)}
                        </td>
                        <td className={clsx(cell, "text-right tabular-nums")}>
                          {formatMoney(data.totalWithheld, data.currency)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </TableFrame>
          </div>
        )}
      </Body>
    </ReportShell>
  );
}

/** GET /v1/reports/asset-register: every asset with cost, accumulated depreciation and book value. */
export function AssetRegisterReport() {
  const t = useTranslations("reports");
  const ta = useTranslations("assetRegister");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { byId, options } = useAssetCategories();
  const [asOf, setAsOf] = useState(today());
  const [category, setCategory] = useState("");
  const query = useApiQuery(
    "/v1/reports/asset-register",
    { asOf: toDate(asOf), ...(category && { categoryId: category }) },
    (request) => sdk.reports.getAssetRegister(request),
    { placeholderData: keepPreviousData },
  );
  const data = query.data;

  return (
    <ReportShell
      title={t("names.assetRegister")}
      description={t("about.assetRegister")}
      controls={
        <div className="space-y-4">
          <AsOfControls value={asOf} onChange={setAsOf} />
          <div className="max-w-xs">
            <SelectField
              label={ta("category")}
              value={category}
              onChange={setCategory}
              options={[{ value: "", label: ta("allCategories") }, ...options]}
            />
          </div>
        </div>
      }
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`asset-register-${dayKey(data.asOf)}`, [
            [
              ta("code"),
              ta("name"),
              ta("category"),
              ta("acquired"),
              ta("cost"),
              ta("accumulated"),
              ta("bookValue"),
              ta("status"),
            ],
            ...data.lines.map((l) => [
              l.code,
              l.name,
              byId.get(l.categoryId)?.name ?? "",
              dayKey(l.acquisitionDate),
              l.cost,
              l.accumulatedDepreciation,
              l.netBookValue,
              l.status,
            ]),
            [
              ta("total"),
              "",
              "",
              "",
              data.totalCost,
              data.totalAccumulatedDepreciation,
              data.totalNetBookValue,
              "",
            ],
          ]))
      }
    >
      <Body query={query}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label={ta("cost")} value={formatMoney(data.totalCost, data.currency)} />
              <Stat
                label={ta("accumulated")}
                value={formatMoney(data.totalAccumulatedDepreciation, data.currency)}
              />
              <Stat
                label={ta("bookValue")}
                value={formatMoney(data.totalNetBookValue, data.currency)}
                note={ta("bookValueNote")}
              />
            </div>
            <TableFrame>
              {data.lines.length === 0 ? (
                <EmptyState
                  icon={BuildingOffice2Icon}
                  title={ta("empty")}
                  description={ta("emptyBody")}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className={tableStyles.table}>
                    <thead className={tableStyles.thead}>
                      <tr>
                        <th scope="col" className={head}>
                          {ta("name")}
                        </th>
                        <th scope="col" className={clsx(head, "hidden lg:table-cell")}>
                          {ta("category")}
                        </th>
                        <th scope="col" className={clsx(head, "hidden xl:table-cell")}>
                          {ta("acquired")}
                        </th>
                        <th scope="col" className={clsx(head, "hidden text-right md:table-cell")}>
                          {ta("cost")}
                        </th>
                        <th scope="col" className={clsx(head, "hidden text-right md:table-cell")}>
                          {ta("accumulated")}
                        </th>
                        <th scope="col" className={clsx(head, "text-right")}>
                          {ta("bookValue")}
                        </th>
                        <th scope="col" className={clsx(head, "hidden sm:table-cell")}>
                          {ta("status")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className={tableStyles.tbody}>
                      {data.lines.map((line) => (
                        <tr key={line.assetId}>
                          <td className={cell}>
                            <Link
                              href={`/accounting/assets/${encodeURIComponent(line.assetId)}`}
                              className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
                            >
                              {line.name}
                            </Link>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">{line.code}</p>
                          </td>
                          <td className={clsx(cell, "hidden lg:table-cell")}>
                            {byId.get(line.categoryId)?.name ?? <Badge>{ta("unknown")}</Badge>}
                          </td>
                          <td className={clsx(cell, "hidden xl:table-cell")}>
                            {formatDay(line.acquisitionDate)}
                          </td>
                          <td
                            className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}
                          >
                            {formatMoney(line.cost, data.currency)}
                          </td>
                          <td
                            className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}
                          >
                            {formatMoney(line.accumulatedDepreciation, data.currency)}
                          </td>
                          <td
                            className={clsx(
                              cell,
                              "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                            )}
                          >
                            {formatMoney(line.netBookValue, data.currency)}
                          </td>
                          <td className={clsx(cell, "hidden sm:table-cell")}>
                            <AssetStatusBadge status={line.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                      <tr>
                        <td className={cell}>{ta("total")}</td>
                        <td className={clsx(cell, "hidden lg:table-cell")} />
                        <td className={clsx(cell, "hidden xl:table-cell")} />
                        <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>
                          {formatMoney(data.totalCost, data.currency)}
                        </td>
                        <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>
                          {formatMoney(data.totalAccumulatedDepreciation, data.currency)}
                        </td>
                        <td className={clsx(cell, "text-right tabular-nums")}>
                          {formatMoney(data.totalNetBookValue, data.currency)}
                        </td>
                        <td className={clsx(cell, "hidden sm:table-cell")} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </TableFrame>
          </div>
        )}
      </Body>
    </ReportShell>
  );
}
