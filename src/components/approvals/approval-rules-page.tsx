"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  PencilSquareIcon,
  PlusIcon,
  ShieldCheckIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { Bone } from "@/components/ui/skeletons";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import {
  createApprovalRule,
  deleteApprovalRule,
  updateApprovalRule,
} from "@/lib/api/operations-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import {
  APPROVAL_DOC_TYPES,
  type ApprovalDocType,
  type ApprovalRule,
  useRoleNames,
} from "@/lib/approvals";
import { useBaseCurrency } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { type ApprovalRuleValues, createApprovalRuleSchema } from "@/lib/validations/operations";

/** /v1/approval-rules: one rule per document type; at or above the threshold needs one approval. */
export function ApprovalRulesPage() {
  const t = useTranslations("approvalRules");
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const errorMessage = useApiErrorMessage();
  const rules = useAllRows("/v1/approval-rules");
  const roles = useRoleNames();
  const [editing, setEditing] = useState<{
    rule: ApprovalRule | null;
    docType: ApprovalDocType;
  } | null>(null);
  const [removing, setRemoving] = useState<ApprovalRule | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const byType = useMemo(
    () => new Map(rules.rows.map((rule) => [rule.documentType, rule])),
    [rules.rows],
  );

  async function toggle(rule: ApprovalRule, active: boolean) {
    setToggling(rule.id);
    const result = await updateApprovalRule(rule.id, { isActive: active });
    setToggling(null);
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/approval-rules");
    toast.success(
      t(active ? "enabledToast" : "disabledToast", { type: t(`types.${rule.documentType}`) }),
    );
  }

  return (
    <div className="space-y-6">
      <BackLink href="/approvals">{t("back")}</BackLink>
      <PageHeader title={t("title")} description={t("description")} />

      {rules.isError ? (
        <Card>
          <QueryError error={rules.error} onRetry={() => rules.refetch()} />
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {APPROVAL_DOC_TYPES.map((docType) => {
            const rule = byType.get(docType);
            return (
              <Card key={docType} className="flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {t(`types.${docType}`)}
                    </h2>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      {t(`about.${docType}`)}
                    </p>
                  </div>
                  {rule && (
                    <Badge tone={rule.isActive ? "success" : "neutral"}>
                      {t(rule.isActive ? "active" : "inactive")}
                    </Badge>
                  )}
                </div>

                {rules.isPending ? (
                  <Bone className="mt-6 h-16 w-full animate-pulse" />
                ) : rule ? (
                  <>
                    <dl className="mt-6 space-y-3 text-sm">
                      <div>
                        <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                          {t("threshold")}
                        </dt>
                        <dd className="mt-0.5 text-lg font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                          {formatMoney(rule.thresholdAmount, rule.currency)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                          {t("approver")}
                        </dt>
                        <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">
                          {roles.names.get(rule.approverRoleId) ?? rule.approverRoleId}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-6 space-y-4 border-t border-zinc-200 pt-4 dark:border-white/10">
                      <SwitchField
                        label={t("enabled")}
                        checked={rule.isActive}
                        onChange={(value) => toggling === null && toggle(rule, value)}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditing({ rule, docType })}
                        >
                          <PencilSquareIcon aria-hidden="true" className="size-4" />
                          {t("edit")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setRemoving(rule)}>
                          <TrashIcon aria-hidden="true" className="size-4" />
                          {t("remove")}
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="mt-6 flex flex-1 flex-col justify-between gap-4">
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("noRule")}</p>
                    <Button variant="secondary" onClick={() => setEditing({ rule: null, docType })}>
                      <PlusIcon aria-hidden="true" className="size-5" />
                      {t("add")}
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {editing && (
        <RuleDialog
          rule={editing.rule}
          docType={editing.docType}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={removing ? t("removeTitle", { type: t(`types.${removing.documentType}`) }) : ""}
        description={t("removeBody")}
        confirmLabel={t("removeSubmit")}
        onConfirm={async () => {
          if (!removing) return true;
          const result = await deleteApprovalRule(removing.id);
          if (!result.ok) {
            toast.error(errorMessage(result));
            return false;
          }
          await invalidateResource(queryClient, "/v1/approval-rules");
          toast.success(t("removedToast"));
          return true;
        }}
      />
    </div>
  );
}

function RuleDialog({
  rule,
  docType,
  onClose,
}: {
  rule: ApprovalRule | null;
  docType: ApprovalDocType;
  onClose: () => void;
}) {
  const t = useTranslations("approvalRules");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const currency = useBaseCurrency();
  const { roles } = useRoleNames();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createApprovalRuleSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ApprovalRuleValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      documentType: docType,
      threshold: rule ? rule.thresholdAmount : "",
      approverRoleId: rule?.approverRoleId ?? "",
    },
  });

  async function onSubmit(values: ApprovalRuleValues) {
    setFormError(null);
    const amount = Number(values.threshold.replace(",", ".")).toFixed(2);
    const result = rule
      ? await updateApprovalRule(rule.id, {
          thresholdAmount: amount,
          approverRoleId: values.approverRoleId,
        })
      : await createApprovalRule(
          {
            documentType: values.documentType,
            thresholdAmount: amount,
            approverRoleId: values.approverRoleId,
            isActive: true,
          },
          key,
        );
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          threshold_amount: "threshold",
          approver_role_id: "approverRoleId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/approval-rules");
    toast.success(t(rule ? "savedToast" : "createdToast", { type: t(`types.${docType}`) }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={ShieldCheckIcon}
      title={t(rule ? "editTitle" : "createTitle", { type: t(`types.${docType}`) })}
      description={t("dialogBody")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("threshold")}
          hint={t("thresholdHint", { currency })}
          inputMode="decimal"
          autoFocus
          error={errors.threshold?.message}
          {...register("threshold")}
        />
        <Controller
          name="approverRoleId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("approver")}
              hint={t("approverHint")}
              value={field.value}
              onChange={field.onChange}
              options={roles.map((role) => ({ value: role.id, label: role.name }))}
              placeholder={t("chooseRole")}
              error={errors.approverRoleId?.message}
            />
          )}
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : tc("save")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
