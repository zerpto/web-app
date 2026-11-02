"use client";

import {
  CheckCircleIcon,
  CreditCardIcon,
  DocumentTextIcon,
  NoSymbolIcon,
  PaperClipIcon,
  PencilSquareIcon,
  PlusIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ShortcutBadge, useShortcut } from "@/components/app/shortcuts";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RowMenu } from "@/components/ui/row-menu";
import { TextLink } from "@/components/ui/text-link";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { Section } from "@/components/ui/detail";
import { cancelExpense, postExpense, voidExpense } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useTenantTimezone } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlParam, useUrlSearch, useUrlSort } from "@/lib/use-url-state";
import { PartyField } from "./party-field";
import { PartyName } from "./lookups";
import { ExpenseStatusBadge } from "./status-badges";
import type { ListRow } from "@/lib/api/use-cursor-list";

type Expense = ListRow<"/v1/expenses">;

const STATUSES = ["draft", "posted", "cancelled", "void"] as const;
/** `?status=` value for "any status": the list opens on drafts, so an empty param can't mean all. */
const ANY_STATUS = "all";
const MAX_ITEMS = 3;

/** The list's column ids that the API can sort by, with the field it expects. */
const SORT_FIELDS: Record<string, string> = {
  number: "number",
  date: "expensed_at",
  total: "total",
};

/** An attachment marker for a list cell: the icon, with a count badge when `count` is given. */
function AttachmentIcon({
  icon: Icon,
  label,
  count,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  count?: number;
}) {
  return (
    <span title={label} className="relative inline-flex text-zinc-500 dark:text-zinc-400">
      <Icon aria-hidden="true" className="size-5" />
      <span className="sr-only">{count === undefined ? label : `${label}: ${count}`}</span>
      {count !== undefined && (
        <span
          aria-hidden="true"
          className="bg-brand-600 absolute -top-1.5 -right-2 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-medium text-white"
        >
          {count}
        </span>
      )}
    </span>
  );
}

/** The first three line descriptions, comma separated, then "..." when there are more. */
function itemsSummary(expense: Expense) {
  const names = expense.lines.map((line) => line.description).filter(Boolean);
  const shown = names.slice(0, MAX_ITEMS).join(", ");
  return names.length > MAX_ITEMS ? `${shown}...` : shown;
}

/** /v1/expenses: money spent straight from a cash or bank account, no vendor bill involved. */
export function ExpensesPage() {
  const t = useTranslations("expenses");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const queryClient = useQueryClient();
  const docActions = useDocActions();
  const [confirming, setConfirming] = useState<{
    expense: Expense;
    action: "cancel" | "void";
  } | null>(null);
  const router = useRouter();
  useShortcut("n", t("create"), () => router.push("/purchases/expenses/new"));
  const format = useFormatter();
  const { timeZone } = useTenantTimezone();
  const formatDateTime = (date: Date) =>
    format.dateTime(date, { dateStyle: "medium", timeStyle: "medium", timeZone });
  const formatMoney = useFormatMoney();
  const { byId: cashAccounts } = useCashAccounts();
  const [vendor, setVendor] = useUrlParam("vendor", "");
  const [status, setStatus] = useUrlParam<string>("status", "draft", [...STATUSES, ANY_STATUS]);
  const [sort, setSort] = useUrlSort();
  const [query, setQuery] = useUrlSearch();
  const q = useDebouncedValue(query.trim());

  const list = useCursorList("/v1/expenses", {
    filters: {
      ...(q && { q }),
      ...(vendor && { vendorId: vendor }),
      ...(status !== ANY_STATUS && { status: status as never }),
      ...(sort[0] &&
        SORT_FIELDS[sort[0].id] && {
          sort: `${sort[0].direction === "desc" ? "-" : ""}${SORT_FIELDS[sort[0].id]}`,
        }),
    } as never,
  });

  /** Runs a document action on a row, then refreshes the list and the ledger. */
  async function act(expense: Expense, name: "post" | "cancel" | "void") {
    const call = { post: postExpense, cancel: cancelExpense, void: voidExpense }[name];
    const result = await docActions.run(name, (key) => call(expense.id, key));
    if (!result.ok) return false;
    await invalidateResource(queryClient, "/v1/expenses", "/v1/gl/journal-entries", "/v1/reports");
    toast.success(t(`actionDone.${name}`));
    return true;
  }

  const columns: Column<Expense>[] = [
    {
      id: "number",
      header: t("number"),
      sortable: true,
      cell: (expense) => (
        <div className="min-w-0">
          <TextLink
            href={`/purchases/expenses/${encodeURIComponent(expense.id)}`}
            className="font-medium"
          >
            {expense.number}
          </TextLink>
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {formatDateTime(expense.expensedAt)}
          </p>
          <p className="max-w-xs truncate text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {itemsSummary(expense)}
          </p>
        </div>
      ),
    },
    {
      id: "date",
      header: t("date"),
      sortable: true,
      hideBelow: "lg",
      cell: (expense) => formatDateTime(expense.expensedAt),
    },
    {
      id: "items",
      header: t("items"),
      hideBelow: "lg",
      cell: (expense) => (
        <span className="block max-w-xs truncate text-zinc-600 dark:text-zinc-300">
          {itemsSummary(expense) || "—"}
        </span>
      ),
    },
    {
      id: "payee",
      header: t("payee"),
      cell: (expense) =>
        expense.vendorId ? (
          <PartyName kind="ap" id={expense.vendorId} />
        ) : (
          <span className="text-zinc-600 dark:text-zinc-300">{expense.payeeName ?? "—"}</span>
        ),
    },
    {
      id: "method",
      header: t("method"),
      hideBelow: "md",
      cell: (expense) => (expense.method ? t(`methods.${expense.method}`) : "—"),
    },
    {
      id: "paid-from",
      header: t("paidFrom"),
      hideBelow: "lg",
      cell: (expense) => {
        const account = cashAccounts.get(expense.paidVia.cashAccountId ?? "");
        return account ? cashAccountLabel(account) : "—";
      },
    },
    {
      id: "status",
      header: t("statusLabel"),
      cell: (expense) => <ExpenseStatusBadge status={expense.status} />,
    },
    {
      id: "total",
      header: t("total"),
      sortable: true,
      align: "right",
      cell: (expense) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(expense.total, expense.currency)}
        </span>
      ),
    },
    {
      id: "attachments",
      header: t("attachmentsColumn"),
      hideBelow: "lg",
      cell: (expense) => {
        const receipt = expense.attachments.some((file) => file.kind === "receipt");
        const proofs = expense.attachments.filter((file) => file.kind === "payment_proof").length;
        if (!receipt && proofs === 0) return null;
        return (
          <span className="flex items-center gap-3">
            {receipt && <AttachmentIcon icon={DocumentTextIcon} label={t("receiptColumn")} />}
            {proofs > 0 && (
              <AttachmentIcon icon={PaperClipIcon} label={t("proofColumn")} count={proofs} />
            )}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (expense) => (
        <RowMenu
          vertical
          items={[
            {
              label: t("confirmExpense"),
              icon: CheckCircleIcon,
              hidden: expense.status !== "draft",
              onClick: () => act(expense, "post"),
            },
            {
              label: tc("edit"),
              icon: PencilSquareIcon,
              hidden: expense.status !== "draft",
              onClick: () =>
                router.push(`/purchases/expenses/${encodeURIComponent(expense.id)}/edit`),
            },
            {
              label: t("cancelExpense"),
              icon: XCircleIcon,
              tone: "danger",
              hidden: expense.status !== "draft",
              onClick: () => setConfirming({ expense, action: "cancel" }),
            },
            {
              label: t("voidExpense"),
              icon: NoSymbolIcon,
              tone: "danger",
              hidden: expense.status !== "posted",
              onClick: () => setConfirming({ expense, action: "void" }),
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <TextLink href="/purchases/expenses/new" variant="primary">
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
      <ShortcutBadge shortcut="n" />
    </TextLink>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={createButton}
        crumbs={c.nav("/purchases/expenses")}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(expense) => expense.id}
            filtered={Boolean(vendor) || status !== "draft" || Boolean(q)}
            sort={sort}
            onSortChange={(next) => setSort(next.slice(-1))}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
            filters={
              <>
                <div className="w-full sm:w-64">
                  <PartyField
                    kind="ap"
                    value={vendor}
                    onChange={setVendor}
                    label={t("payee")}
                    anyLabel={t("anyVendor")}
                    compact
                  />
                </div>
                <div className="w-full sm:w-48">
                  <SelectField
                    compact
                    label={t("statusLabel")}
                    value={status}
                    onChange={setStatus}
                    options={[
                      { value: ANY_STATUS, label: t("anyStatus") },
                      ...STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
                    ]}
                  />
                </div>
              </>
            }
            empty={
              <EmptyState
                icon={CreditCardIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={t(confirming?.action === "void" ? "voidTitle" : "cancelTitle")}
        description={t(confirming?.action === "void" ? "voidBody" : "cancelBody")}
        confirmLabel={t(confirming?.action === "void" ? "voidExpense" : "cancelExpense")}
        onConfirm={async () =>
          confirming ? await act(confirming.expense, confirming.action) : false
        }
      />
    </PageContainer>
  );
}
