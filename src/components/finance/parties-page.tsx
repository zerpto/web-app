"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArchiveBoxIcon, DocumentPlusIcon, DocumentTextIcon, PencilSquareIcon, PlusIcon, UsersIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import {
  archiveCustomer,
  archiveVendor,
  createCustomer,
  createVendor,
  updateCustomer,
  updateVendor,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import type { components } from "@/lib/api/schema";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { DOCS, type DocKind } from "@/lib/finance";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import {
  createPartySchema,
  emptyParty,
  partyToBody,
  partyToValues,
  type PartyValues,
} from "@/lib/validations/finance";
import { ActiveBadge } from "./status-badges";

type Party = components["schemas"]["Customer"] | components["schemas"]["Vendor"];
type StatusFilter = "active" | "archived" | "all";

const PAGE_SIZE = 25;

/** /v1/customers and /v1/vendors share one screen: list, search, create, edit, archive. */
export function PartiesPage({ kind }: { kind: DocKind }) {
  const noun = kind === "ar" ? "customer" : "vendor";
  const t = useTranslations("parties");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.statusFilter");
  const router = useRouter();
  const doc = DOCS[kind];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const q = useDebouncedValue(search.trim());
  const [editing, setEditing] = useState<Party | "new" | null>(null);
  const [archiving, setArchiving] = useState<Party | null>(null);

  const list = useCursorList(doc.partyPath, {
    limit: PAGE_SIZE,
    filters: { ...(q && { q }), ...(status !== "all" && { status }) },
  });

  const columns: Column<Party>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (party) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => setEditing(party)}
            className="flex items-center gap-2 text-left font-medium text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
          >
            {party.name}
            <ActiveBadge status={party.status} />
          </button>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{party.code}</p>
        </div>
      ),
    },
    {
      id: "contact",
      header: t("email"),
      hideBelow: "md",
      cell: (party) => (
        <div className="text-zinc-600 dark:text-zinc-300">
          <p>{party.email ?? "—"}</p>
          {party.phone && <p className="text-xs text-zinc-500 dark:text-zinc-400">{party.phone}</p>}
        </div>
      ),
    },
    {
      id: "terms",
      header: t("terms"),
      hideBelow: "lg",
      cell: (party) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {t("termsDays", { days: party.payment_terms_days ?? 0 })}
        </span>
      ),
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (party) => (
        <RowMenu
          items={[
            { label: tc("edit"), icon: PencilSquareIcon, onClick: () => setEditing(party) },
            {
              label: t(`newDocument.${noun}`),
              icon: DocumentPlusIcon,
              onClick: () => router.push(`${doc.invoicesHref}/new?${doc.partyParam}=${party.id}`),
              hidden: party.status === "archived",
            },
            {
              label: t(`viewDocuments.${noun}`),
              icon: DocumentTextIcon,
              onClick: () => router.push(`${doc.invoicesHref}?${doc.partyParam}=${party.id}`),
            },
            {
              label: tc("archive"),
              icon: ArchiveBoxIcon,
              tone: "danger",
              onClick: () => setArchiving(party),
              hidden: party.status === "archived",
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <Button onClick={() => setEditing("new")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t(`create.${noun}`)}
    </Button>
  );

  return (
    <PageContainer wide>
      <PageHeader title={t(`title.${noun}`)} description={t(`description.${noun}`)} actions={createButton} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t("searchPlaceholder")}
          label={tc("search")}
        />
        <SegmentedControl
          label={tc("status")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "active", label: tf("active") },
            { value: "archived", label: tf("archived") },
            { value: "all", label: tf("all") },
          ]}
        />
      </div>

      <DataTable
        list={list}
        columns={columns}
        rowKey={(party) => party.id}
        filtered={Boolean(q) || status !== "active"}
        empty={
          <EmptyState
            icon={UsersIcon}
            title={t(`empty.${noun}`)}
            description={t(`emptyBody.${noun}`)}
            action={createButton}
          />
        }
      />

      {editing && (
        <PartyDialog
          kind={kind}
          party={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ArchiveDialog kind={kind} party={archiving} onClose={() => setArchiving(null)} />
    </PageContainer>
  );
}

function PartyDialog({
  kind,
  party,
  onClose,
}: {
  kind: DocKind;
  party: Party | null;
  onClose: () => void;
}) {
  const noun = kind === "ar" ? "customer" : "vendor";
  const t = useTranslations("parties");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createPartySchema(tv), [tv]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: party ? partyToValues(party) : emptyParty,
  });

  async function onSubmit(values: PartyValues) {
    setFormError(null);
    const body = partyToBody(values);
    const result = party
      ? await (kind === "ar" ? updateCustomer : updateVendor)(party.id, body)
      : await (kind === "ar" ? createCustomer : createVendor)(body, idempotencyKey);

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
    await invalidateResource(queryClient, DOCS[kind].partyPath);
    toast.success(t(party ? "saved" : "created", { name: result.data.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      size="lg"
      icon={UsersIcon}
      title={t(party ? `editTitle.${noun}` : `createTitle.${noun}`)}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {formError && <Alert>{formError}</Alert>}
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label={t("code")} hint={t("codeHint")} autoFocus error={errors.code?.message} {...register("code")} />
          <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
          <TextField label={t("email")} type="email" autoComplete="off" error={errors.email?.message} {...register("email")} />
          <TextField label={t("phone")} type="tel" autoComplete="off" error={errors.phone?.message} {...register("phone")} />
          <TextField label={t("taxId")} inputMode="numeric" error={errors.taxId?.message} {...register("taxId")} />
          <TextField
            label={t("terms")}
            hint={t("termsHint")}
            inputMode="numeric"
            error={errors.paymentTermsDays?.message}
            {...register("paymentTermsDays")}
          />
        </div>

        <fieldset className="space-y-4 border-t border-zinc-200 pt-5 dark:border-white/10">
          <legend className="text-sm font-semibold text-zinc-900 dark:text-white">{t("address")}</legend>
          <TextField label={t("line1")} autoComplete="off" {...register("line1")} />
          <TextField label={t("line2")} autoComplete="off" {...register("line2")} />
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <TextField label={t("city")} autoComplete="off" {...register("city")} />
            </div>
            <TextField label={t("province")} autoComplete="off" {...register("province")} />
            <TextField label={t("postalCode")} autoComplete="off" {...register("postalCode")} />
          </div>
          <div className="sm:w-1/4">
            <TextField label={t("country")} maxLength={2} error={errors.country?.message} {...register("country")} />
          </div>
        </fieldset>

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

function ArchiveDialog({
  kind,
  party,
  onClose,
}: {
  kind: DocKind;
  party: Party | null;
  onClose: () => void;
}) {
  const t = useTranslations("parties");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={party !== null}
      onClose={onClose}
      title={party ? t("archiveTitle", { name: party.name }) : ""}
      description={t("archiveBody")}
      confirmLabel={t("archiveSubmit")}
      onConfirm={async () => {
        if (!party) return true;
        const result = await (kind === "ar" ? archiveCustomer : archiveVendor)(party.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await invalidateResource(queryClient, DOCS[kind].partyPath);
        toast.success(t("archived", { name: party.name }));
        return true;
      }}
    />
  );
}
