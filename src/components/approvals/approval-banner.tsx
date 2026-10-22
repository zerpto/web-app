"use client";

import { ClockIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useCursorList } from "@/lib/api/use-cursor-list";
import {
  type Approval,
  type ApprovalDocType,
  useApprovalFor,
  useRoleNames,
  useUserNames,
} from "@/lib/approvals";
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
    filters: { documentType: documentType, mine: true, status: "pending" },
    enabled: waiting,
  });
  const roles = useRoleNames();
  const users = useUserNames();
  const [deciding, setDeciding] = useState<"approve" | "reject" | null>(null);

  if (!approval) return null;

  if (waiting && approval.status === "pending") {
    const canDecide = mine.rows.some((row) => row.id === approval.id);
    return (
      <div
        role="status"
        className="bg-danger-50/60 ring-danger-200 dark:bg-danger-500/10 dark:ring-danger-500/20 flex flex-col gap-4 rounded-2xl p-5 ring-1 ring-inset sm:flex-row sm:items-center"
      >
        <ClockIcon
          aria-hidden="true"
          className="text-danger-600 dark:text-danger-400 size-6 shrink-0"
        />
        <div className="flex-1 text-sm">
          <p className="font-semibold text-zinc-900 dark:text-white">{t("waitingTitle")}</p>
          <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">
            {t("waitingBody", {
              role: roles.names.get(approval.approverRoleId) ?? approval.approverRoleId,
              user: users.names.get(approval.requestedBy) ?? "…",
              date: formatDay(approval.createdAt),
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canDecide ? (
            <>
              <Button variant="secondary" onClick={() => setDeciding("reject")}>
                {t("reject")}
              </Button>
              <Button onClick={() => setDeciding("approve")}>{t("approve")}</Button>
            </>
          ) : (
            <Link
              href="/approvals"
              className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
            >
              {t("openInbox")}
            </Link>
          )}
        </div>
        {deciding === "approve" && (
          <ApproveDialog approval={approval} onClose={() => setDeciding(null)} />
        )}
        {deciding === "reject" && (
          <RejectDialog approval={approval} onClose={() => setDeciding(null)} />
        )}
      </div>
    );
  }

  if (status === "draft" && approval.status === "rejected")
    return <RejectedNote approval={approval} />;
  return null;
}

function RejectedNote({ approval }: { approval: Approval }) {
  const t = useTranslations("approvals");
  const users = useUserNames();
  return (
    <div
      role="status"
      className="bg-danger-50 ring-danger-200 dark:bg-danger-500/10 dark:ring-danger-500/20 flex gap-4 rounded-2xl p-5 text-sm ring-1 ring-inset"
    >
      <ExclamationTriangleIcon
        aria-hidden="true"
        className="text-danger-600 dark:text-danger-400 size-6 shrink-0"
      />
      <div>
        <p className="font-semibold text-zinc-900 dark:text-white">{t("rejectedTitle")}</p>
        <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">
          {t("rejectedBody", {
            user: (approval.decidedBy && users.names.get(approval.decidedBy)) || "…",
          })}
        </p>
        {approval.reason && (
          <p className="mt-2 whitespace-pre-line text-zinc-800 dark:text-zinc-200">
            “{approval.reason}”
          </p>
        )}
      </div>
    </div>
  );
}
