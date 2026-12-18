"use client";

// Create or edit a sample vendor, on the frame it shares with the customer form. Nothing is saved:
// there is no API behind the dummy.

import { zodResolver } from "@hookform/resolvers/zod";
import {
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  type EditableColumn,
  EditableTable,
  MoneyField,
} from "@zerpto/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  Controller,
  FormProvider,
  useFieldArray,
  useForm,
  useFormContext,
  type UseFormReturn,
  useWatch,
} from "react-hook-form";
import { toast } from "sonner";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { SelectField } from "@/components/ui/select-field";
import { StepperField } from "@/components/ui/stepper-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useBackTarget } from "@/lib/use-back-target";
import { PATH, VENDOR, VENDORS_PATH } from "./dummy-data";
import { tableCardBody } from "./line-table";
import { moneyPlaces } from "./money-places";
import {
  AddressCard,
  CompanyCard,
  ContactsCard,
  PartyFormFrame,
  PrimaryRadio,
} from "./party-form-parts";
import { blankParty, digitsOf, nextCode } from "./party-schema";
import { VENDOR_FILE_RULES } from "./vendor-data";
import {
  EXPENSE_ACCOUNTS,
  PAYABLE_ACCOUNTS,
  VENDOR_BY_CODE,
  VENDOR_CATEGORIES,
  VENDOR_ROLES,
  VENDORS,
  WITHHOLDING_RATES,
} from "./vendor-records-data";
import { TODAY } from "./sales/sales-data";
import { useEditableAttachments } from "@zerpto/ui/attachments";
import { usePartyArchive } from "./party-archive";
import { usePartyStatus } from "./party-status-store";
import { createVendorSchema, type VendorValues } from "./vendor-schema";

const LIST = `${VENDORS_PATH}`;
/** What the partner service takes: PDF, JPEG or PNG, up to 10 MB each. */
const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const vendorPath = (code: string) => `${LIST}/${encodeURIComponent(code)}`;

const newValues = (): VendorValues => ({
  ...blankParty(
    nextCode(
      "VND",
      VENDORS.map((v) => v.code),
    ),
  ),
  nib: "",
  deliveryTerms: "",
  leadTimeDays: "",
  withholding: "",
  expenseAccount: "",
  payableAccount: PAYABLE_ACCOUNTS[0],
  bankAccounts: [],
  files: [],
});

/** `/dummy/partner/vendors/new`. */
export function NewVendorPage() {
  const t = useTranslations("dummy.vendor");
  const tf = useTranslations("dummy.vendorForm");
  const tp = useTranslations("dummy.po");
  const back = useBackTarget(LIST, undefined);
  useBreadcrumbTrail([
    { label: tp("crumb"), href: PATH },
    { label: t("crumb"), href: LIST },
    { label: tf("newTitle") },
  ]);
  const [initial] = useState(newValues);
  return <VendorForm initial={initial} onDone={back.go} />;
}

/** `/dummy/partner/vendors/[id]/edit`. */
export function EditVendorPage({ code }: { code: string }) {
  const t = useTranslations("dummy.vendor");
  const tp = useTranslations("dummy.po");
  const vendor = VENDOR_BY_CODE.get(code);
  // Archived or restored on its page during this visit.
  const status = usePartyStatus(code, vendor?.status ?? "active");
  // Only the vendor with documents has a view page to go back to.
  const detail = code === VENDOR.code ? vendorPath(code) : undefined;
  const back = useBackTarget(LIST, detail);
  useBreadcrumbTrail(
    vendor
      ? [
          { label: tp("crumb"), href: PATH },
          { label: t("crumb"), href: LIST },
          { label: vendor.name, href: detail },
          { label: tp("actions.edit") },
        ]
      : null,
  );
  if (!vendor) return <NotFoundView />;
  return <VendorForm vendor={vendor} initial={{ ...vendor, status }} onDone={back.go} />;
}

function VendorForm({
  vendor,
  initial,
  onDone,
}: {
  vendor?: VendorValues;
  initial: VendorValues;
  onDone: () => void;
}) {
  const t = useTranslations("dummy.vendorForm");
  const tp = useTranslations("dummy.partyForm");
  const tv = useTranslations("validation");
  const tr = useTranslations("dummy.vendor");
  const schema = useMemo(
    () =>
      createVendorSchema(tp, t, tv, (code) => code !== vendor?.code && VENDOR_BY_CODE.has(code)),
    [tp, t, tv, vendor?.code],
  );
  const form = useForm<VendorValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const shelf = useVendorFiles(form, !vendor);
  // The same "…" menu as the vendor's page: archive or restore.
  const status = usePartyStatus(vendor?.code ?? "", initial.status);
  const archive = usePartyArchive({
    archiveLabel: tr("archive"),
    archiveBody: t("archiveBody"),
    restoreLabel: t("restore"),
  });

  return (
    <FormProvider {...form}>
      <PartyFormFrame
        kind={tr("kind")}
        isNew={!vendor}
        savedName={vendor?.name ?? ""}
        newTitle={t("newTitle")}
        createLabel={t("create")}
        createdMessage={t("created")}
        archive={
          vendor && {
            menu: archive.menuFor({ code: vendor.code, name: vendor.name, status }),
            dialog: archive.dialog,
            status,
          }
        }
        onDone={onDone}
        figures={<Figures />}
        main={
          <>
            <CompanyCard
              categories={VENDOR_CATEGORIES.map((value) => ({
                value,
                label: t(`categories.${value}` as Parameters<typeof t>[0]),
              }))}
              taxIdOwner={(digits) =>
                VENDORS.find((v) => v.code !== vendor?.code && digitsOf(v.taxId) === digits)?.name
              }
              vatHint={t("vatHint")}
            >
              <NibField />
            </CompanyCard>
            <AddressCard />
            <ContactsCard
              roles={VENDOR_ROLES.map((value) => ({
                value,
                label: tr(`roles.${value}` as Parameters<typeof tr>[0]),
              }))}
            />
            <BankCard />
            {shelf.card}
          </>
        }
        aside={<TermsPanel />}
        overlay={shelf.preview}
      />
    </FormProvider>
  );
}

function Figures() {
  const t = useTranslations("dummy.vendor");
  const tp = useTranslations("dummy.partyForm");
  const formatMoney = useFormatMoney();
  const { control } = useFormContext<VendorValues>();
  const [limit, terms, contacts, banks] = useWatch({
    control,
    name: ["creditLimit", "paymentTermsDays", "contacts", "bankAccounts"],
  });
  return (
    <>
      <DocFigure
        label={t("creditLimit")}
        value={/^\d+(\.\d+)?$/.test(limit) ? formatMoney(limit, VENDOR.currency) : tp("noLimit")}
      />
      <DocFigure label={t("paymentTerms")} value={t("termsDays", { days: terms })} />
      <DocFigure label={t("groups.contacts")} value={contacts.length} />
      <DocFigure label={t("groups.bank")} value={banks.length} />
    </>
  );
}

function NibField() {
  const t = useTranslations("dummy.vendor");
  const {
    register,
    formState: { errors },
  } = useFormContext<VendorValues>();
  return (
    <TextField
      label={t("nib")}
      inputMode="numeric"
      error={errors.nib?.message}
      {...register("nib")}
    />
  );
}

function BankCard() {
  const t = useTranslations("dummy.vendorForm");
  const tr = useTranslations("dummy.vendor");
  const {
    control,
    register,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<VendorValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "bankAccounts" });
  const accounts = useWatch({ control, name: "bankAccounts" });

  const text = (key: "bank" | "number" | "holder", header: string) => ({
    id: key,
    header,
    cell: ({ index }: { index: number }) => (
      <TextField
        seamless
        label={header}
        error={errors.bankAccounts?.[index]?.[key]?.message}
        {...register(`bankAccounts.${index}.${key}`)}
      />
    ),
  });

  const columns: EditableColumn<(typeof fields)[number]>[] = [
    { ...text("bank", t("bank.name")), frozen: true },
    text("number", t("bank.number")),
    text("holder", t("bank.holder")),
    {
      id: "primary",
      header: tr("primary"),
      className: "w-20",
      cell: ({ index }) => (
        <PrimaryRadio
          name="primaryBankAccount"
          label={tr("primary")}
          checked={accounts[index]?.primary ?? false}
          onChange={() =>
            fields.forEach((_, i) => setValue(`bankAccounts.${i}.primary`, i === index))
          }
        />
      ),
    },
  ];

  return (
    <DocCard title={tr("groups.bank")} subtitle={t("bank.hint")} bodyClassName={tableCardBody}>
      <EditableTable
        columns={columns}
        rows={fields}
        rowKey={(row) => row.id}
        minRows={0}
        minWidth="36rem"
        frozenWidth="10rem"
        onAddRow={() =>
          append({
            bank: "",
            number: "",
            holder: getValues("name"),
            primary: fields.length === 0,
          })
        }
        onRemoveRow={(index) => {
          const wasPrimary = getValues(`bankAccounts.${index}.primary`);
          remove(index);
          if (wasPrimary && fields.length > 1) setValue("bankAccounts.0.primary", true);
        }}
        addLabel={t("bank.add")}
      />
    </DocCard>
  );
}

/** The vendor's files on a shelf that takes drops, and the preview of the one opened. */
function useVendorFiles(form: UseFormReturn<VendorValues>, isNew: boolean) {
  const t = useTranslations("dummy.vendorForm.files");
  const tk = useTranslations("dummy.vendor.files");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const { control, setValue, getValues, formState } = form;
  const [files, status] = useWatch({ control, name: ["files", "status"] });
  const change = (next: VendorValues["files"]) =>
    setValue("files", next, { shouldDirty: true, shouldValidate: formState.isSubmitted });

  const rules = VENDOR_FILE_RULES.map((rule) => ({ ...rule, label: tk(`${rule.kind}.label`) }));
  const requiredMissing = rules.filter(
    (rule) => rule.need === "required" && !files.some((f) => f.kind === rule.kind),
  ).length;
  const waiting = files.filter((file) => file.local).length;

  return useEditableAttachments({
    title: t("title"),
    subtitle: [
      t("count", { count: files.length }),
      requiredMissing > 0 && t("requiredMissing", { count: requiredMissing }),
      waiting > 0 && t(isNew ? "waitingCreate" : "waitingSave", { count: waiting }),
    ]
      .filter(Boolean)
      .join(" · "),
    files,
    rules,
    accept: ACCEPTED_TYPES,
    maxBytes: MAX_FILE_BYTES,
    onAdd: (picked, kind) =>
      change([
        ...getValues("files"),
        ...picked.map((file) => ({
          id: crypto.randomUUID(),
          kind,
          name: file.name,
          size: file.size,
          mime: file.type,
          url: URL.createObjectURL(file),
          by: t("notUploaded"),
          at: TODAY,
          local: true,
        })),
      ]),
    onRemove: (id) => change(getValues("files").filter((f) => f.id !== id)),
    onKindChange: (id, kind) =>
      change(getValues("files").map((f) => (f.id === id ? { ...f, kind } : f))),
    onReject: (names) => toast.error(t("rejected", { names: names.join(", ") })),
    errors: Object.fromEntries(
      files.map((file, i) => [file.id, formState.errors.files?.[i]?.kind?.message ?? ""]),
    ),
    // The partner service takes no new files for an archived vendor.
    closedNote: status === "archived" ? t("archived") : undefined,
    formatSize: (bytes) =>
      bytes >= 1024 * 1024
        ? format.number(bytes / (1024 * 1024), {
            style: "unit",
            unit: "megabyte",
            maximumFractionDigits: 1,
          })
        : format.number(Math.max(1, Math.round(bytes / 1024)), {
            style: "unit",
            unit: "kilobyte",
          }),
    formatDay,
    labels: {
      need: {
        required: t("need.required"),
        recommended: t("need.recommended"),
        optional: t("need.optional"),
      },
      noKind: t("noKind"),
      kind: t("kind"),
      choose: t("choose"),
      notUploaded: t("notUploaded"),
      dropOrBrowse: t("dropOrBrowse"),
      dropHere: t("dropHere"),
      limits: t("limits"),
      add: t("add"),
      open: (name) => t("open", { name }),
      remove: (name) => t("remove", { name }),
      missing: (kind) => t("missing", { kind }),
    },
  });
}

function TermsPanel() {
  const t = useTranslations("dummy.vendorForm");
  const tr = useTranslations("dummy.vendor");
  const tp = useTranslations("dummy.partyForm");
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<VendorValues>();

  const select = (
    name: "withholding" | "expenseAccount" | "payableAccount",
    label: string,
    values: string[],
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <SelectField
          label={label}
          value={field.value}
          onChange={field.onChange}
          options={[
            { value: "", label: t("none") },
            ...values.map((value) => ({ value, label: value })),
          ]}
        />
      )}
    />
  );

  return (
    <DocAside title={tp("settings")}>
      <DocAsideSection title={tr("groups.terms")}>
        <div className="flex flex-col gap-3">
          <Controller
            name="paymentTermsDays"
            control={control}
            render={({ field }) => (
              <StepperField
                label={tp("fields.termsDays")}
                value={field.value}
                onChange={field.onChange}
                min={0}
                max={365}
              />
            )}
          />
          <Controller
            name="creditLimit"
            control={control}
            render={({ field, fieldState }) => (
              <MoneyField
                label={tr("creditLimit")}
                currency={VENDOR.currency}
                decimals={moneyPlaces(VENDOR.currency)}
                hint={tp("creditHint")}
                error={fieldState.error?.message}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <TextField label={tr("deliveryTerms")} {...register("deliveryTerms")} />
          <TextField
            label={t("leadTimeDays")}
            inputMode="numeric"
            error={errors.leadTimeDays?.message}
            {...register("leadTimeDays")}
          />
          {select("withholding", tr("withholding"), WITHHOLDING_RATES)}
        </div>
      </DocAsideSection>
      <DocAsideSection title={tr("groups.accounting")}>
        <div className="flex flex-col gap-3">
          {select("expenseAccount", tr("expenseAccount"), EXPENSE_ACCOUNTS)}
          {select("payableAccount", tr("payableAccount"), PAYABLE_ACCOUNTS)}
        </div>
      </DocAsideSection>
      <DocAsideSection title={tr("groups.notes")}>
        <TextAreaField
          label={tp("fields.notes")}
          hint={tp("notesHint")}
          rows={4}
          {...register("notes")}
        />
      </DocAsideSection>
    </DocAside>
  );
}
