"use client";

import { CheckBadgeIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { TextLink } from "@/components/ui/text-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import {
  type Approval,
  APPROVAL_DOC_HREF,
  APPROVAL_DOC_TYPES,
  type ApprovalDocType,
  useMyPendingApprovals,
  useRoleNames,
  useUserNames,
} from "@/lib/approvals";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useUrlParam } from "@/lib/use-url-state";
import { ApproveDialog, RejectDialog } from "./approval-dialogs";

type Tab = "mine" | "pending" | "approved" | "rejected";
const TABS: Tab[] = ["mine", "pending", "approved", "rejected"];

const statusTone = { pending: "warning", approved: "success", rejected: "neutral" } as const;

/** /v1/iam/approvals: the inbox of requests waiting for a decision, and the history. */
export function ApprovalsPage() {
  const t = useTranslations("approvals");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const roles = useRoleNames();
  const users = useUserNames();
  const mine = useMyPendingApprovals();
  const [tab, setTab] = useUrlParam<Tab>("tab", "mine", TABS);
  const [docType, setDocType] = useUrlParam<ApprovalDocType | "">("type", "", APPROVAL_DOC_TYPES);
  const [deciding, setDeciding] = useState<{
    approval: Approval;
    action: "approve" | "reject";
  } | null>(null);

  const filters = {
    ...(tab === "mine" ? { mine: true, status: "pending" as const } : { status: tab }),
    ...(docType && { documentType: docType }),
  };
  const list = useCursorList("/v1/iam/approvals", { filters });
  const mineIds = useMemo(() => new Set(mine.rows.map((row) => row.id)), [mine.rows]);

  const columns: Column<Approval>[] = [
    {
      id: "document",
      header: t("document"),
      cell: (approval) => (
        <div className="min-w-0">
          {APPROVAL_DOC_HREF[approval.documentType] ? (
            <TextLink
              href={`${APPROVAL_DOC_HREF[approval.documentType]}/${encodeURIComponent(approval.documentId)}`}
              className="font-medium"
            >
              {approval.documentNumber ?? approval.documentId}
            </TextLink>
          ) : (
            <span className="font-medium">{approval.documentNumber ?? approval.documentId}</span>
          )}
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t(`types.${approval.documentType}`)}
          </p>
        </div>
      ),
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (approval) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(approval.amount, approval.currency)}
        </span>
      ),
    },
    {
      id: "requested",
      header: t("requestedBy"),
      hideBelow: "md",
      cell: (approval) => (
        <div>
          <p className="text-zinc-900 dark:text-white">
            {users.names.get(approval.requestedBy) ?? "…"}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {formatDay(approval.createdAt)}
          </p>
        </div>
      ),
    },
    {
      id: "approver",
      header: t("approverRole"),
      hideBelow: "lg",
      cell: (approval) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {roles.names.get(approval.approverRoleId) ?? approval.approverRoleId}
        </span>
      ),
    },
    {
      id: "status",
      header: t("status"),
      cell: (approval) => (
        <div>
          <Badge tone={statusTone[approval.status]}>{t(`statuses.${approval.status}`)}</Badge>
          {approval.status !== "pending" && approval.decidedBy && (
            <p
              className="mt-1 max-w-48 truncate text-xs text-zinc-500 dark:text-zinc-400"
              title={approval.reason ?? undefined}
            >
              {users.names.get(approval.decidedBy) ?? "…"}
              {approval.reason ? ` · ${approval.reason}` : ""}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (approval) =>
        approval.status === "pending" && mineIds.has(approval.id) ? (
          <span className="inline-flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setDeciding({ approval, action: "reject" })}
            >
              {t("reject")}
            </Button>
            <Button size="sm" onClick={() => setDeciding({ approval, action: "approve" })}>
              {t("approve")}
            </Button>
          </span>
        ) : null,
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <TextLink href="/settings/approvals" className="text-sm font-medium">
            {t("manageRules")}
          </TextLink>
        }
      />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <SegmentedControl
          label={t("status")}
          value={tab}
          onChange={setTab}
          options={TABS.map((value) => ({
            value,
            label:
              value === "mine" && mine.count > 0
                ? `${t(`tabs.${value}`)} (${mine.count}${mine.more ? "+" : ""})`
                : t(`tabs.${value}`),
          }))}
        />
        <div className="w-full lg:max-w-xs">
          <SelectField
            label={t("documentType")}
            value={docType}
            onChange={setDocType}
            options={[
              { value: "", label: t("allTypes") },
              ...APPROVAL_DOC_TYPES.map((value) => ({ value, label: t(`types.${value}`) })),
            ]}
          />
        </div>
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(approval) => approval.id}
        filtered={Boolean(docType)}
        empty={
          <EmptyState
            icon={CheckBadgeIcon}
            title={t(`empty.${tab}`)}
            description={t(`emptyBody.${tab}`)}
          />
        }
      />
      {deciding?.action === "approve" && (
        <ApproveDialog approval={deciding.approval} onClose={() => setDeciding(null)} />
      )}
      {deciding?.action === "reject" && (
        <RejectDialog approval={deciding.approval} onClose={() => setDeciding(null)} />
      )}
    </PageContainer>
  );
}
