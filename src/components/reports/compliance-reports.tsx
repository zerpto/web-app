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
import { Card, EmptyState, QueryError, TableSkeleton } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { Stat } from "@/components/ui/stat";
import { $api } from "@/lib/api/query";
import { downloadCsv } from "@/lib/csv";
import { rangePreset, today, useFormatDay, useFormatMoney } from "@/lib/format";
import { useAssetCategories } from "@/lib/assets";
import { AsOfControls, RangeControls, ReportShell } from "./report-shell";

const cell = "px-4 py-3 whitespace-nowrap sm:px-6";
const head = "px-4 py-3 font-medium whitespace-nowrap sm:px-6";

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
  const query = $api.useQuery(
    "get",
    "/v1/reports/ppn",
    { params: { query: { start_date: range.start, end_date: range.end } } },
    { placeholderData: keepPreviousData },
  );
  const data = query.data;
  const net = data ? new Decimal(data.net_payable) : new Decimal(0);

  return (
    <ReportShell
      title={t("names.ppn")}
      description={t("about.ppn")}
      controls={<RangeControls start={range.start} end={range.end} onChange={setRange} />}
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`ppn-${data.start_date}-${data.end_date}`, [
            [tp("direction"), tp("document"), tp("date"), tp("counterparty"), tp("taxId"), tp("dpp"), tp("ppn")],
            ...data.lines.map((l) => [
              tp(`directions.${l.direction}`),
              l.number ?? l.document_id,
              l.date,
              l.counterparty_name ?? "",
              l.counterparty_tax_id ?? "",
              l.dpp,
              l.ppn,
            ]),
            [tp("netPayable"), "", "", "", "", "", data.net_payable],
          ]))
      }
    >
      <Body query={query}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label={tp("output")} value={formatMoney(data.output_ppn, data.currency)} note={tp("outputNote")} />
              <Stat label={tp("input")} value={formatMoney(data.input_ppn, data.currency)} note={tp("inputNote")} />
              <Stat
                label={net.isNegative() ? tp("credit") : tp("netPayable")}
                value={formatMoney(net.abs(), data.currency)}
                note={net.isNegative() ? tp("creditNote") : tp("payableNote")}
                tone={net.isNegative() ? "good" : undefined}
              />
            </div>
            {(["output", "input"] as const).map((direction) => {
              const lines = data.lines.filter((line) => line.direction === direction);
              const dpp = direction === "output" ? data.output_dpp : data.input_dpp;
              const ppn = direction === "output" ? data.output_ppn : data.input_ppn;
              return (
                <Card key={direction} className="overflow-hidden">
                  <h2 className="border-b border-zinc-200 px-6 py-3 text-sm font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
                    {tp(`directions.${direction}`)}
                  </h2>
                  {lines.length === 0 ? (
                    <EmptyState icon={ReceiptPercentIcon} title={tp("noLines")} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-sm">
                        <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                          <tr>
                            <th scope="col" className={head}>{tp("document")}</th>
                            <th scope="col" className={clsx(head, "hidden md:table-cell")}>{tp("counterparty")}</th>
                            <th scope="col" className={clsx(head, "hidden text-right sm:table-cell")}>{tp("dpp")}</th>
                            <th scope="col" className={clsx(head, "text-right")}>{tp("ppn")}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                          {lines.map((line) => (
                            <tr key={`${line.document_type}:${line.document_id}`}>
                              <td className={cell}>
                                <Link
                                  href={`${line.document_type === "ar_invoice" ? "/sales/invoices" : "/purchases/bills"}/${encodeURIComponent(line.document_id)}`}
                                  className="font-medium text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
                                >
                                  {line.number ?? line.document_id}
                                </Link>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">{formatDay(line.date)}</p>
                              </td>
                              <td className={clsx(cell, "hidden md:table-cell")}>
                                <p className="text-zinc-900 dark:text-white">{line.counterparty_name ?? "—"}</p>
                                <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">{line.counterparty_tax_id ?? tp("noTaxId")}</p>
                              </td>
                              <td className={clsx(cell, "hidden text-right tabular-nums sm:table-cell")}>{formatMoney(line.dpp, data.currency)}</td>
                              <td className={clsx(cell, "text-right font-medium tabular-nums text-zinc-900 dark:text-white")}>{formatMoney(line.ppn, data.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                          <tr>
                            <td className={cell}>{tp("total")}</td>
                            <td className={clsx(cell, "hidden md:table-cell")} />
                            <td className={clsx(cell, "hidden text-right tabular-nums sm:table-cell")}>{dpp ? formatMoney(dpp, data.currency) : "—"}</td>
                            <td className={clsx(cell, "text-right tabular-nums")}>{formatMoney(ppn, data.currency)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </Card>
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
  const query = $api.useQuery(
    "get",
    "/v1/reports/pph-withholding",
    { params: { query: { start_date: range.start, end_date: range.end, ...(vendor && { vendor_id: vendor }) } } },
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
            <PartyField kind="ap" value={vendor} onChange={setVendor} label={tw("vendor")} anyLabel={tw("allVendors")} />
          </div>
        </div>
      }
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`pph-withholding-${data.start_date}-${data.end_date}`, [
            [tw("date"), tw("vendor"), tw("taxId"), tw("certificate"), tw("base"), tw("withheld")],
            ...data.lines.map((l) => [l.withholding_date, l.vendor_name ?? l.vendor_id, l.vendor_tax_id ?? "", l.certificate_number ?? "", l.base_amount, l.amount]),
            [tw("total"), "", "", "", data.total_base, data.total_withheld],
          ]))
      }
    >
      <Body query={query}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Stat label={tw("totalBase")} value={formatMoney(data.total_base, data.currency)} />
              <Stat label={tw("totalWithheld")} value={formatMoney(data.total_withheld, data.currency)} note={tw("withheldNote")} />
            </div>
            <Card className="overflow-hidden">
              {data.lines.length === 0 ? (
                <EmptyState icon={ReceiptPercentIcon} title={tw("empty")} description={tw("emptyBody")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                      <tr>
                        <th scope="col" className={head}>{tw("vendor")}</th>
                        <th scope="col" className={clsx(head, "hidden sm:table-cell")}>{tw("date")}</th>
                        <th scope="col" className={clsx(head, "hidden text-right md:table-cell")}>{tw("base")}</th>
                        <th scope="col" className={clsx(head, "text-right")}>{tw("withheld")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                      {data.lines.map((line) => (
                        <tr key={line.withholding_id}>
                          <td className={cell}>
                            <p className="font-medium text-zinc-900 dark:text-white">{line.vendor_name ?? line.vendor_id}</p>
                            <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                              {line.vendor_tax_id ?? tw("noTaxId")}
                              {line.certificate_number && ` · ${line.certificate_number}`}
                            </p>
                          </td>
                          <td className={clsx(cell, "hidden sm:table-cell")}>{formatDay(line.withholding_date)}</td>
                          <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>{formatMoney(line.base_amount, data.currency)}</td>
                          <td className={clsx(cell, "text-right font-medium tabular-nums text-zinc-900 dark:text-white")}>{formatMoney(line.amount, data.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                      <tr>
                        <td className={cell}>{tw("total")}</td>
                        <td className={clsx(cell, "hidden sm:table-cell")} />
                        <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>{formatMoney(data.total_base, data.currency)}</td>
                        <td className={clsx(cell, "text-right tabular-nums")}>{formatMoney(data.total_withheld, data.currency)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </Card>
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
  const query = $api.useQuery(
    "get",
    "/v1/reports/asset-register",
    { params: { query: { as_of: asOf, ...(category && { category_id: category }) } } },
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
            <SelectField label={ta("category")} value={category} onChange={setCategory} options={[{ value: "", label: ta("allCategories") }, ...options]} />
          </div>
        </div>
      }
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`asset-register-${data.as_of}`, [
            [ta("code"), ta("name"), ta("category"), ta("acquired"), ta("cost"), ta("accumulated"), ta("bookValue"), ta("status")],
            ...data.lines.map((l) => [l.code, l.name, byId.get(l.category_id)?.name ?? "", l.acquisition_date, l.cost, l.accumulated_depreciation, l.net_book_value, l.status]),
            [ta("total"), "", "", "", data.total_cost, data.total_accumulated_depreciation, data.total_net_book_value, ""],
          ]))
      }
    >
      <Body query={query}>
        {data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label={ta("cost")} value={formatMoney(data.total_cost, data.currency)} />
              <Stat label={ta("accumulated")} value={formatMoney(data.total_accumulated_depreciation, data.currency)} />
              <Stat label={ta("bookValue")} value={formatMoney(data.total_net_book_value, data.currency)} note={ta("bookValueNote")} />
            </div>
            <Card className="overflow-hidden">
              {data.lines.length === 0 ? (
                <EmptyState icon={BuildingOffice2Icon} title={ta("empty")} description={ta("emptyBody")} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                      <tr>
                        <th scope="col" className={head}>{ta("name")}</th>
                        <th scope="col" className={clsx(head, "hidden lg:table-cell")}>{ta("category")}</th>
                        <th scope="col" className={clsx(head, "hidden xl:table-cell")}>{ta("acquired")}</th>
                        <th scope="col" className={clsx(head, "hidden text-right md:table-cell")}>{ta("cost")}</th>
                        <th scope="col" className={clsx(head, "hidden text-right md:table-cell")}>{ta("accumulated")}</th>
                        <th scope="col" className={clsx(head, "text-right")}>{ta("bookValue")}</th>
                        <th scope="col" className={clsx(head, "hidden sm:table-cell")}>{ta("status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                      {data.lines.map((line) => (
                        <tr key={line.asset_id}>
                          <td className={cell}>
                            <Link
                              href={`/accounting/assets/${encodeURIComponent(line.asset_id)}`}
                              className="font-medium text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
                            >
                              {line.name}
                            </Link>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">{line.code}</p>
                          </td>
                          <td className={clsx(cell, "hidden lg:table-cell")}>
                            {byId.get(line.category_id)?.name ?? <Badge>{ta("unknown")}</Badge>}
                          </td>
                          <td className={clsx(cell, "hidden xl:table-cell")}>{formatDay(line.acquisition_date)}</td>
                          <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>{formatMoney(line.cost, data.currency)}</td>
                          <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>{formatMoney(line.accumulated_depreciation, data.currency)}</td>
                          <td className={clsx(cell, "text-right font-medium tabular-nums text-zinc-900 dark:text-white")}>{formatMoney(line.net_book_value, data.currency)}</td>
                          <td className={clsx(cell, "hidden sm:table-cell")}><AssetStatusBadge status={line.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                      <tr>
                        <td className={cell}>{ta("total")}</td>
                        <td className={clsx(cell, "hidden lg:table-cell")} />
                        <td className={clsx(cell, "hidden xl:table-cell")} />
                        <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>{formatMoney(data.total_cost, data.currency)}</td>
                        <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>{formatMoney(data.total_accumulated_depreciation, data.currency)}</td>
                        <td className={clsx(cell, "text-right tabular-nums")}>{formatMoney(data.total_net_book_value, data.currency)}</td>
                        <td className={clsx(cell, "hidden sm:table-cell")} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </Card>
          </div>
        )}
      </Body>
    </ReportShell>
  );
}
