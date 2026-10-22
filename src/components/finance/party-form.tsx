"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { AddressFields } from "@/components/address/address-fields";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import {
  Card,
  PageContainer,
  PageFooter,
  PageHeader,
  QueryError,
  SettingsSection,
} from "@/components/ui/page";
import { TextField } from "@/components/ui/text-field";
import { createCustomer, createVendor, updateCustomer, updateVendor } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { DOCS, type DocKind } from "@/lib/finance";
import { useBackTarget } from "@/lib/use-back-target";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  createPartySchema,
  emptyParty,
  partyToBody,
  partyToUpdate,
  partyToValues,
  type PartyValues,
} from "@/lib/validations/finance";
import { useParty } from "./lookups";
import { Section } from "../ui/detail";

/** Create (no id) or edit a customer / vendor on its own page. */
export function PartyForm({ kind, partyId }: { kind: DocKind; partyId?: string }) {
  const doc = DOCS[kind];
  const noun = kind === "ar" ? "customer" : "vendor";
  const t = useTranslations("parties");
  const existing = useParty(kind, partyId);

  if (partyId && existing.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (partyId && existing.isError) {
    return (
      <div className="space-y-6">
        <BackLink href={doc.partiesHref}>{t(`title.${noun}`)}</BackLink>
        <Card>
          <QueryError error={existing.error} onRetry={() => existing.refetch()} />
        </Card>
      </div>
    );
  }
  return (
    <PartyFormBody
      kind={kind}
      partyId={partyId}
      initial={existing.data ? partyToValues(existing.data) : emptyParty}
    />
  );
}

function PartyFormBody({
  kind,
  partyId,
  initial,
}: {
  kind: DocKind;
  partyId?: string;
  initial: PartyValues;
}) {
  const noun = kind === "ar" ? "customer" : "vendor";
  const t = useTranslations("parties");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const doc = DOCS[kind];
  const back = useBackTarget(
    doc.partiesHref,
    partyId && `${doc.partiesHref}/${encodeURIComponent(partyId)}`,
  );
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createPartySchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<PartyValues>({ resolver: zodResolver(schema), defaultValues: initial });

  async function onSubmit(values: PartyValues) {
    setFormError(null);
    const result = partyId
      ? await (kind === "ar" ? updateCustomer : updateVendor)(
          partyId,
          partyToUpdate(values, dirtyFields),
        )
      : await (kind === "ar" ? createCustomer : createVendor)(partyToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          code: "code",
          name: "name",
          email: "email",
          phone: "phone",
          tax_id: "taxId",
          payment_terms_days: "paymentTermsDays",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, doc.partyPath);
    toast.success(t(partyId ? "saved" : "created", { name: result.data.name }));
    back.go();
  }

  return (
    <PageContainer>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <PageHeader title={t(partyId ? `editTitle.${noun}` : `createTitle.${noun}`)} />
        {formError && <Alert>{formError}</Alert>}

        <Section.Wrapper className="!space-y-3">
          <Section>
            <Section.Content>
              <SettingsSection title={t("details")} description={t(`detailsBody.${noun}`)}>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <TextField
                    label={t("code")}
                    hint={t("codeHint")}
                    autoFocus
                    error={errors.code?.message}
                    {...register("code")}
                  />
                  <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
                  <TextField
                    label={t("email")}
                    type="email"
                    autoComplete="off"
                    error={errors.email?.message}
                    {...register("email")}
                  />
                  <TextField
                    label={t("phone")}
                    type="tel"
                    autoComplete="off"
                    error={errors.phone?.message}
                    {...register("phone")}
                  />
                  <TextField
                    label={t("taxId")}
                    inputMode="numeric"
                    error={errors.taxId?.message}
                    {...register("taxId")}
                  />
                  <TextField
                    label={t("terms")}
                    hint={t("termsHint")}
                    inputMode="numeric"
                    error={errors.paymentTermsDays?.message}
                    {...register("paymentTermsDays")}
                  />
                </div>
              </SettingsSection>
            </Section.Content>
          </Section>

          <Section>
            <Section.Content>
              <SettingsSection title={t("address")} description={t(`addressBody.${noun}`)}>
                <Controller
                  name="address"
                  control={control}
                  render={({ field }) => (
                    <AddressFields
                      value={field.value}
                      onChange={field.onChange}
                      errors={{
                        country: errors.address?.country?.message,
                        province: errors.address?.province?.message,
                        district: errors.address?.district?.message,
                        subDistrict: errors.address?.subDistrict?.message,
                        village: errors.address?.village?.message,
                      }}
                    />
                  )}
                />
              </SettingsSection>
            </Section.Content>
          </Section>
        </Section.Wrapper>

        <PageFooter className="flex-col-reverse sm:flex-row">
          <Button variant="secondary" onClick={back.go} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : tc("save")}
          </Button>
        </PageFooter>
      </form>
    </PageContainer>
  );
}
