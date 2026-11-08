"use client";

import type { StockAdjustment, StockTransfer } from "@zerpto/sdk";
import {
  AdjustmentsHorizontalIcon,
  ArrowsRightLeftIcon,
  CheckCircleIcon,
  EyeIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { PostStatusBadge } from "@/components/orders/status-badges";
import { TextLink } from "@/components/ui/text-link";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { DetailMeta, Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { useWarehouses } from "@/lib/inventory";
import { invalidateOperations } from "@/lib/api/invalidate";
import { postStockAdjustment, postStockTransfer } from "@/lib/api/operations-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useFormatDay } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { useUrlParam } from "@/lib/use-url-state";
import { ItemName, WarehouseName } from "./lookups";

type Adjustment = StockAdjustment;
type Transfer = StockTransfer;

function usePostStock() {
  const queryClient = useQueryClient();
  const { run, busy } = useDocActions();
  async function post(
    kind: "adjustment" | "transfer",
    doc: { id: string; number: string },
    message: string,
  ) {
    const result = await run<unknown>(`post:${doc.id}`, (key) =>
      kind === "adjustment" ? postStockAdjustment(doc.id, key) : postStockTransfer(doc.id, key),
    );
    if (!result.ok) return false;
    await invalidateOperations(queryClient);
    toast.success(message);
    return true;
  }
  return { post, busy };
}

// ---- Adjustments ----

/** /v1/inventory/adjustments: counted-stock corrections. */
export function AdjustmentsPage() {
  const t = useTranslations("adjustments");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const [status, setStatus] = useUrlParam<"all" | "draft" | "posted">("status", "all", [
    "all",
    "draft",
    "posted",
  ]);
  const [open, setOpen] = useState<Adjustment | null>(null);
  const { post, busy } = usePostStock();
  const [warehouse, setWarehouse] = useUrlParam("warehouse", "");
  const { options: warehouseOptions } = useWarehouses();
  const list = useCursorList("/v1/inventory/adjustments", {
    filters: { ...(status !== "all" && { status }), ...(warehouse && { warehouseId: warehouse }) },
  });

  const columns: Column<Adjustment>[] = [
    {
      id: "number",
      header: t("number"),
      cell: (doc) => (
        <button
          type="button"
          onClick={() => setOpen(doc)}
          className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 rounded text-left font-medium transition-colors focus-visible:outline-2"
        >
          {doc.number}
        </button>
      ),
    },
    { id: "date", header: t("date"), hideBelow: "sm", cell: (doc) => formatDay(doc.date) },
    {
      id: "warehouse",
      header: t("warehouse"),
      hideBelow: "md",
      cell: (doc) => <WarehouseName id={doc.warehouseId} />,
    },
    {
      id: "reason",
      header: t("reason"),
      hideBelow: "lg",
      cell: (doc) => <span className="text-zinc-600 dark:text-zinc-300">{doc.reason || "—"}</span>,
    },
    {
      id: "lines",
      header: t("lines"),
      align: "right",
      hideBelow: "md",
      cell: (doc) => doc.lines.length,
    },
    { id: "status", header: tc("status"), cell: (doc) => <PostStatusBadge status={doc.status} /> },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (doc) => (
        <RowMenu
          items={[
            { label: tc("view"), icon: EyeIcon, view: true, onClick: () => setOpen(doc) },
            {
              label: t("post"),
              icon: CheckCircleIcon,
              hidden: doc.status !== "draft" || busy === `post:${doc.id}`,
              onClick: () => post("adjustment", doc, t("postedToast", { number: doc.number })),
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <TextLink href="/inventory/adjustments/new" variant="primary">
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </TextLink>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={createButton}
        crumbs={c.nav("/inventory/adjustments")}
      />
      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(doc) => doc.id}
            filtered={status !== "all" || Boolean(warehouse)}
            filters={
              <>
                <SegmentedControl
                  label={tc("status")}
                  size="sm"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "all", label: tc("all") },
                    { value: "draft", label: t("draft") },
                    { value: "posted", label: t("posted") },
                  ]}
                />
                <div className="w-full sm:w-56">
                  <SelectField
                    compact
                    label={t("warehouse")}
                    value={warehouse}
                    onChange={setWarehouse}
                    options={[{ value: "", label: t("allWarehouses") }, ...warehouseOptions]}
                  />
                </div>
              </>
            }
            empty={
              <EmptyState
                icon={AdjustmentsHorizontalIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
      {open && <AdjustmentDialog doc={open} onClose={() => setOpen(null)} />}
    </PageContainer>
  );
}

function AdjustmentDialog({ doc, onClose }: { doc: Adjustment; onClose: () => void }) {
  const t = useTranslations("adjustments");
  const tc = useTranslations("common");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const { post, busy } = usePostStock();

  return (
    <Dialog
      open
      onClose={onClose}
      icon={AdjustmentsHorizontalIcon}
      title={doc.number}
      description={t("dialogBody", { date: formatDay(doc.date) })}
      size="lg"
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          <DetailMeta label={t("warehouse")}>
            <WarehouseName id={doc.warehouseId} />
          </DetailMeta>
          <DetailMeta label={tc("status")}>
            <PostStatusBadge status={doc.status} />
          </DetailMeta>
          {doc.reason && (
            <DetailMeta label={t("reason")} className="col-span-2 sm:col-span-1">
              {doc.reason}
            </DetailMeta>
          )}
        </dl>
        <div className="overflow-hidden rounded-xl ring-1 ring-zinc-200 ring-inset dark:ring-white/10">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-white/10">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {t("item")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  {t("counted")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  {t("system")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  {t("difference")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {doc.lines.map((line) => {
                const diff = line.difference === undefined ? null : Number(line.difference);
                return (
                  <tr key={line.id}>
                    <td className="px-4 py-2.5 text-zinc-900 dark:text-white">
                      <ItemName id={line.itemId} showSku />
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                      {format.number(Number(line.countedQuantity))}
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                      {line.systemQuantity === undefined
                        ? "—"
                        : format.number(Number(line.systemQuantity))}
                    </td>
                    <td
                      className={clsx(
                        "px-4 py-2.5 text-right font-medium tabular-nums",
                        diff === null
                          ? "text-zinc-400"
                          : diff < 0
                            ? "text-danger-700 dark:text-danger-400"
                            : diff > 0
                              ? "text-accent-700 dark:text-accent-400"
                              : "text-zinc-700 dark:text-zinc-300",
                      )}
                    >
                      {diff === null ? "—" : `${diff > 0 ? "+" : ""}${format.number(diff)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {doc.status === "draft" && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("draftNote")}</p>
        )}
        {doc.journalEntryId && (
          <TextLink
            href={`/accounting/journal/${encodeURIComponent(doc.journalEntryId)}`}
            className="text-sm font-medium"
          >
            {t("viewJournal")}
          </TextLink>
        )}
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {tc("close")}
          </Button>
          {doc.status === "draft" && (
            <Button
              loading={busy === `post:${doc.id}`}
              onClick={async () => {
                if (await post("adjustment", doc, t("postedToast", { number: doc.number })))
                  onClose();
              }}
            >
              {t("post")}
            </Button>
          )}
        </DialogActions>
      </div>
    </Dialog>
  );
}

// ---- Transfers ----

/** /v1/inventory/transfers: moving stock between warehouses. */
export function TransfersPage() {
  const t = useTranslations("transfers");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const [status, setStatus] = useUrlParam<"all" | "draft" | "posted">("status", "all", [
    "all",
    "draft",
    "posted",
  ]);
  const [open, setOpen] = useState<Transfer | null>(null);
  const { post, busy } = usePostStock();
  const list = useCursorList("/v1/inventory/transfers", {
    filters: status === "all" ? {} : { status },
  });

  const columns: Column<Transfer>[] = [
    {
      id: "number",
      header: t("number"),
      cell: (doc) => (
        <button
          type="button"
          onClick={() => setOpen(doc)}
          className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 rounded text-left font-medium transition-colors focus-visible:outline-2"
        >
          {doc.number}
        </button>
      ),
    },
    { id: "date", header: t("date"), hideBelow: "sm", cell: (doc) => formatDay(doc.date) },
    {
      id: "route",
      header: t("route"),
      hideBelow: "md",
      cell: (doc) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          <WarehouseName id={doc.fromWarehouseId} /> → <WarehouseName id={doc.toWarehouseId} />
        </span>
      ),
    },
    {
      id: "lines",
      header: t("lines"),
      align: "right",
      hideBelow: "md",
      cell: (doc) => doc.lines.length,
    },
    { id: "status", header: tc("status"), cell: (doc) => <PostStatusBadge status={doc.status} /> },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (doc) => (
        <RowMenu
          items={[
            { label: tc("view"), icon: EyeIcon, view: true, onClick: () => setOpen(doc) },
            {
              label: t("post"),
              icon: CheckCircleIcon,
              hidden: doc.status !== "draft" || busy === `post:${doc.id}`,
              onClick: () => post("transfer", doc, t("postedToast", { number: doc.number })),
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <TextLink href="/inventory/transfers/new" variant="primary">
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </TextLink>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={createButton}
        crumbs={c.nav("/inventory/transfers")}
      />
      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(doc) => doc.id}
            filtered={status !== "all"}
            filters={
              <SegmentedControl
                label={tc("status")}
                size="sm"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "all", label: tc("all") },
                  { value: "draft", label: t("draft") },
                  { value: "posted", label: t("posted") },
                ]}
              />
            }
            empty={
              <EmptyState
                icon={ArrowsRightLeftIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
      {open && <TransferDialog doc={open} onClose={() => setOpen(null)} />}
    </PageContainer>
  );
}

function TransferDialog({ doc, onClose }: { doc: Transfer; onClose: () => void }) {
  const t = useTranslations("transfers");
  const tc = useTranslations("common");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const { post, busy } = usePostStock();

  return (
    <Dialog
      open
      onClose={onClose}
      icon={ArrowsRightLeftIcon}
      title={doc.number}
      description={t("dialogBody", { date: formatDay(doc.date) })}
      size="lg"
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          <DetailMeta label={t("from")}>
            <WarehouseName id={doc.fromWarehouseId} />
          </DetailMeta>
          <DetailMeta label={t("to")}>
            <WarehouseName id={doc.toWarehouseId} />
          </DetailMeta>
          <DetailMeta label={tc("status")}>
            <PostStatusBadge status={doc.status} />
          </DetailMeta>
        </dl>
        <div className="overflow-hidden rounded-xl ring-1 ring-zinc-200 ring-inset dark:ring-white/10">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-white/10">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  {t("item")}
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">
                  {t("quantity")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {doc.lines.map((line) => (
                <tr key={line.itemId}>
                  <td className="px-4 py-2.5 text-zinc-900 dark:text-white">
                    <ItemName id={line.itemId} showSku />
                  </td>
                  <td className="px-4 py-2.5 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                    {format.number(Number(line.quantity))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {doc.status === "draft" && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("draftNote")}</p>
        )}
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {tc("close")}
          </Button>
          {doc.status === "draft" && (
            <Button
              loading={busy === `post:${doc.id}`}
              onClick={async () => {
                if (await post("transfer", doc, t("postedToast", { number: doc.number })))
                  onClose();
              }}
            >
              {t("post")}
            </Button>
          )}
        </DialogActions>
      </div>
    </Dialog>
  );
}
