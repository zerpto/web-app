import type { Approval } from "@zerpto/sdk";
export type { Approval, ApprovalRule } from "@zerpto/sdk";
import { useMemo } from "react";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";

export type ApprovalDocType = Approval["documentType"];

export const APPROVAL_DOC_TYPES: ApprovalDocType[] = ["purchase_order", "ap_invoice", "ap_payment"];

/** Where the approved document lives in the app. A type with no page here has no link. */
export const APPROVAL_DOC_HREF: Partial<Record<ApprovalDocType, string>> = {
  ap_invoice: "/purchases/bills",
  ap_payment: "/purchases/payments",
};

/** Roles by id (small list), for rule and approval labels. */
export function useRoleNames() {
  const list = useAllRows("/v1/iam/roles");
  const names = useMemo(() => new Map(list.rows.map((role) => [role.id, role.name])), [list.rows]);
  return { ...list, roles: list.rows, names };
}

/** Users by id, for "requested by" labels. */
export function useUserNames() {
  const users = useAllRows("/v1/iam/users");
  const names = useMemo(
    () => new Map(users.rows.map((user) => [user.id, user.name ?? user.email])),
    [users.rows],
  );
  return { ...users, names };
}

/** The most recent approval request of one document (the API has no lookup by document). */
export function useApprovalFor(documentType: ApprovalDocType, documentId: string, enabled = true) {
  const list = useCursorList("/v1/iam/approvals", {
    limit: 100,
    filters: { documentType: documentType },
    enabled,
  });
  const approval = useMemo(
    () =>
      list.rows
        .filter((row) => row.documentId === documentId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0],
    [list.rows, documentId],
  );
  return { ...list, approval };
}

/** Pending requests the signed-in user can decide, for the sidebar badge and dashboard. */
export function useMyPendingApprovals() {
  const list = useCursorList("/v1/iam/approvals", {
    limit: 50,
    filters: { mine: true, status: "pending" },
  });
  return { ...list, count: list.rows.length, more: Boolean(list.hasNextPage) };
}
