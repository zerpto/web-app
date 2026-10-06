import { useMemo } from "react";
import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";

export type Approval = components["schemas"]["Approval"];
export type ApprovalRule = components["schemas"]["ApprovalRule"];
export type ApprovalDocType = Approval["document_type"];

export const APPROVAL_DOC_TYPES: ApprovalDocType[] = ["purchase_order", "ap_invoice", "ap_payment"];

/** Where the approved document lives in the app. */
export const APPROVAL_DOC_HREF: Record<ApprovalDocType, string> = {
  purchase_order: "/purchases/orders",
  ap_invoice: "/purchases/bills",
  ap_payment: "/purchases/payments",
};

/** Roles by id (small list), for rule and approval labels. */
export function useRoleNames() {
  const roles = $api.useQuery("get", "/v1/roles", {}, { staleTime: 5 * 60_000 });
  const names = useMemo(
    () => new Map((roles.data?.data ?? []).map((role) => [role.id, role.name])),
    [roles.data],
  );
  return { ...roles, roles: roles.data?.data ?? [], names };
}

/** Users by id, for "requested by" labels. */
export function useUserNames() {
  const users = useAllRows("/v1/users");
  const names = useMemo(() => new Map(users.rows.map((user) => [user.id, user.name])), [users.rows]);
  return { ...users, names };
}

/** The most recent approval request of one document (the API has no lookup by document). */
export function useApprovalFor(documentType: ApprovalDocType, documentId: string, enabled = true) {
  const list = useCursorList("/v1/approvals", { limit: 100, filters: { document_type: documentType }, enabled });
  const approval = useMemo(
    () =>
      list.rows
        .filter((row) => row.document_id === documentId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0],
    [list.rows, documentId],
  );
  return { ...list, approval };
}

/** Pending requests the signed-in user can decide, for the sidebar badge and dashboard. */
export function useMyPendingApprovals() {
  const list = useCursorList("/v1/approvals", { limit: 50, filters: { mine: true, status: "pending" } });
  return { ...list, count: list.rows.length, more: Boolean(list.hasNextPage) };
}
