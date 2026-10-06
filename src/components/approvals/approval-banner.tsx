"use client";

import { ClockIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { type Approval, type ApprovalDocType, useApprovalFor, useRoleNames, useUserNames } from "@/lib/approvals";
import { useFormatDay } from "@/lib/format";
import { ApproveDialog, RejectDialog } from "./approval-dialogs";

/**
 * Status of the approval request of a document: waiting (with inline approve/reject when the
 * signed-in user may decide), or the reason it was sent back to draft.
 */
export function ApprovalBanner({
  documentType,
  documentId,
  status,
}: {
  documentType: ApprovalDocType;
  documentId: string;
  /** The document's own status: only `pending_approval` and a rejected draft show a banner. */
  status: string;
}) {
  const t = useTranslations("approvals");
  const formatDay = useFormatDay();
  const waiting = status === "pending_approval";
  const { approval } = useApprovalFor(documentType, documentId, waiting || status === "draft");
  const mine = useCursorList("/v1/approvals", {
    limit: 100,
    filters: { document_type: documentType, mine: true, status: "pending" },
    enabled: waiting,
  });
  const roles = useRoleNames();
  const users = useUserNames();
  const [deciding, setDeciding] = useState<"approve" | "reject" | null>(null);

  if (!approval) return null;

  if (waiting && approval.status === "pending") {
    const canDecide = mine.rows.some((row) => row.id === approval.id);
    return (
      <div role="status" className="flex flex-col gap-4 rounded-2xl bg-danger-50/60 p-5 ring-1 ring-danger-200 ring-inset sm:flex-row sm:items-center dark:bg-danger-500/10 dark:ring-danger-500/20">
        <ClockIcon aria-hidden="true" className="size-6 shrink-0 text-danger-600 dark:text-danger-400" />
        <div className="flex-1 text-sm">
          <p className="font-semibold text-zinc-900 dark:text-white">{t("waitingTitle")}</p>
          <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">
            {t("waitingBody", {
              role: roles.names.get(approval.approver_role_id) ?? approval.approver_role_id,
              user: users.names.get(approval.requested_by) ?? "…",
              date: formatDay(approval.created_at.slice(0, 10)),
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canDecide ? (
            <>
              <Button variant="secondary" onClick={() => setDeciding("reject")}>{t("reject")}</Button>
              <Button onClick={() => setDeciding("approve")}>{t("approve")}</Button>
            </>
          ) : (
            <Link href="/approvals" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-400">
              {t("openInbox")}
            </Link>
          )}
        </div>
        {deciding === "approve" && <ApproveDialog approval={approval} onClose={() => setDeciding(null)} />}
        {deciding === "reject" && <RejectDialog approval={approval} onClose={() => setDeciding(null)} />}
      </div>
    );
  }

  if (status === "draft" && approval.status === "rejected") return <RejectedNote approval={approval} />;
  return null;
}

function RejectedNote({ approval }: { approval: Approval }) {
  const t = useTranslations("approvals");
  const users = useUserNames();
  return (
    <div role="status" className="flex gap-4 rounded-2xl bg-danger-50 p-5 text-sm ring-1 ring-danger-200 ring-inset dark:bg-danger-500/10 dark:ring-danger-500/20">
      <ExclamationTriangleIcon aria-hidden="true" className="size-6 shrink-0 text-danger-600 dark:text-danger-400" />
      <div>
        <p className="font-semibold text-zinc-900 dark:text-white">{t("rejectedTitle")}</p>
        <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">
          {t("rejectedBody", { user: (approval.decided_by && users.names.get(approval.decided_by)) || "…" })}
        </p>
        {approval.reason && <p className="mt-2 whitespace-pre-line text-zinc-800 dark:text-zinc-200">“{approval.reason}”</p>}
      </div>
    </div>
  );
}
