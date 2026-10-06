"use client";

import { CheckCircleIcon, XCircleIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { TextAreaField } from "@/components/ui/textarea-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { approveApproval, rejectApproval } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import type { Approval } from "@/lib/approvals";

/** Refreshes everything an approval decision can change (the request, and the document it gates). */
export function useRefreshAfterDecision() {
  const queryClient = useQueryClient();
  return () =>
    invalidateResource(
      queryClient,
      "/v1/approvals",
      "/v1/purchasing/orders",
      "/v1/ap/invoices",
      "/v1/ap/payments",
    );
}

/** Approve with an optional comment. Mount only while open. */
export function ApproveDialog({
  approval,
  onClose,
}: {
  approval: Approval;
  onClose: () => void;
}) {
  const t = useTranslations("approvals");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const refresh = useRefreshAfterDecision();
  const [comment, setComment] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setPending(true);
    setError(null);
    const result = await approveApproval(approval.id, comment.trim(), key);
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await refresh();
    toast.success(t("approvedToast", { number: approval.document_number ?? approval.document_id }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={CheckCircleIcon}
      title={t("approveTitle", { number: approval.document_number ?? approval.document_id })}
      description={t("approveBody")}
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <TextAreaField
          label={t("comment")}
          placeholder={t("commentPlaceholder")}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending}>
            {t("approve")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

/** Reject with a required reason; the document goes back to draft. Mount only while open. */
export function RejectDialog({
  approval,
  onClose,
}: {
  approval: Approval;
  onClose: () => void;
}) {
  const t = useTranslations("approvals");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const refresh = useRefreshAfterDecision();
  const [reason, setReason] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const missing = touched && reason.trim() === "";

  async function submit() {
    setTouched(true);
    if (reason.trim() === "") return;
    setPending(true);
    setError(null);
    const result = await rejectApproval(approval.id, reason.trim(), key);
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await refresh();
    toast.success(t("rejectedToast", { number: approval.document_number ?? approval.document_id }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={XCircleIcon}
      tone="danger"
      title={t("rejectTitle", { number: approval.document_number ?? approval.document_id })}
      description={t("rejectBody")}
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <TextAreaField
          label={t("reason")}
          placeholder={t("reasonPlaceholder")}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={missing ? t("reasonRequired") : undefined}
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button variant="danger" onClick={submit} loading={pending}>
            {t("reject")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
