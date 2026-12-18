"use client";

// What the vendor and customer forms share: the page frame (header, save, and on edit the same "…"
// menu as the record's page) and the company, address and contacts cards. The fields come from the surrounding `FormProvider`.

import { CheckIcon } from "@heroicons/react/20/solid";
import {
  DocBody,
  DocCard,
  type EditableColumn,
  EditableTable,
  RowMenu,
  type RowMenuItem,
} from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { tableCardBody } from "./line-table";
import { PageContainer } from "@/components/ui/page";
import { HeroNameField } from "@zerpto/ui";
import { LogoPicker } from "./logo-picker";
import { digitsOf, type PartyValues } from "./party-schema";
import { RegionAddressFields } from "./region-address-fields";
import { COUNTRIES, HOME_COUNTRY, REGIONS } from "./region-data";

type Option = { value: string; label: string };

export function PartyFormFrame({
  kind,
  isNew,
  savedName,
  newTitle,
  createLabel,
  createdMessage,
  archive,
  figures,
  main,
  aside,
  overlay,
  onDone,
}: {
  kind: string;
  isNew: boolean;
  /** The record's name as last saved: the title while editing. */
  savedName: string;
  newTitle: string;
  createLabel: string;
  createdMessage: string;
  /**
   * Edit only: the record's "…" menu (archive or restore) from `usePartyArchive`, the one its page
   * shows beside Edit, with its dialog and the status as this visit has left it.
   */
  archive?: { menu: RowMenuItem[]; dialog: React.ReactNode; status: "active" | "archived" };
  figures: React.ReactNode;
  main: React.ReactNode;
  aside: React.ReactNode;
  /** Beside the page and outside the form: a file preview. */
  overlay?: React.ReactNode;
  onDone: () => void;
}) {
  const t = useTranslations("dummy.partyForm");
  const tp = useTranslations("dummy.po");
  const tc = useTranslations("common");
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useFormContext<PartyValues>();
  const [code, city, vat, status] = useWatch({
    control,
    name: ["code", "address.city", "vatRegistered", "status"],
  });
  const shownStatus = archive?.status ?? status;
  const archived = shownStatus === "archived";

  function save(values: PartyValues) {
    toast.success(isNew ? createdMessage : t("saved", { name: values.name.trim() }));
    onDone();
  }

  const submit = handleSubmit(save, () => toast.error(t("errors.check")));

  // New and edit share one layout: the name as a large headline field, a quiet line, the figures,
  // the cards and a sticky bar. Edit adds the status and the "…" menu at the end of the quiet line. The name is
  // not focused on edit: the record is usually opened to change something else.
  return (
    <>
      <form noValidate onSubmit={submit}>
        <PageContainer className="mx-auto max-w-[90rem] pt-8">
          <h1 className="sr-only">{isNew ? newTitle : savedName}</h1>
          <div className="px-1 pt-4 pb-4 sm:pt-8 sm:pb-6">
            <HeroNameField
              label={t("fields.name")}
              placeholder={t("namePlaceholder", { kind })}
              autoFocus={isNew}
              error={errors.name?.message}
              {...register("name")}
            />
            {/* Record actions sit top right, at the end of this line; the bottom bar is for the form. */}
            <div className="mt-3 flex items-center gap-3">
              <p className="min-w-0 flex-1 truncate text-sm text-zinc-500 dark:text-zinc-400">
                {[kind, isNew ? newTitle : tc("edit"), code.trim(), city]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {!isNew && (
                <Badge tone={archived ? "neutral" : "success"} dot>
                  {t(`status.${shownStatus}`)}
                </Badge>
              )}
              {archive && <RowMenu items={archive.menu} />}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">{figures}</div>
          </div>
          <DocBody main={main} aside={aside} />
          <div className="sticky bottom-0 z-20 -mx-2 mt-4 flex items-center gap-2 rounded-t-xl border-x border-t border-zinc-200 bg-zinc-50/70 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/60">
            <span className="mr-auto flex items-center gap-2">
              <Badge>{tp("sampleData")}</Badge>
              {vat && <Badge tone="brand">{t("pkp")}</Badge>}
            </span>
            <Button variant="secondary" onClick={onDone} disabled={isSubmitting}>
              {tc("cancel")}
            </Button>
            <Button type="submit" loading={isSubmitting}>
              <CheckIcon aria-hidden="true" className="size-4" />
              {isNew ? createLabel : tc("save")}
            </Button>
          </div>
        </PageContainer>
        {archive?.dialog}
        {overlay}
      </form>
    </>
  );
}

export function CompanyCard({
  categories,
  taxIdOwner,
  vatHint,
  children,
}: {
  categories: Option[];
  /** The name of another record with this NPWP (digits only), if any. */
  taxIdOwner: (digits: string) => string | undefined;
  vatHint: string;
  /** Fields only one kind of party has. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("dummy.partyForm");
  const tf = useTranslations("dummy.poForm");
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<PartyValues>();
  const taxId = useWatch({ control, name: "taxId" });
  const owner = digitsOf(taxId) ? taxIdOwner(digitsOf(taxId)) : undefined;

  return (
    <DocCard title={t("groups.company")}>
      <div className="flex flex-col gap-4 sm:flex-row">
        <Controller
          name="logo"
          control={control}
          render={({ field }) => (
            <LogoPicker
              value={field.value}
              onChange={field.onChange}
              labels={{
                title: t("logo.title"),
                add: t("logo.add"),
                change: t("logo.change"),
                remove: t("logo.remove"),
                hint: t("logo.hint"),
              }}
            />
          )}
        />
        <div className="grid min-w-0 flex-1 content-start gap-3 sm:grid-cols-2">
          <TextField label={t("fields.code")} error={errors.code?.message} {...register("code")} />
          <Controller
            name="category"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("fields.category")}
                value={field.value || undefined}
                placeholder={tf("choose")}
                onChange={field.onChange}
                options={categories}
              />
            )}
          />
          <TextField
            label={t("fields.taxId")}
            inputMode="numeric"
            error={errors.taxId?.message}
            hint={
              owner ? (
                <span className="text-amber-700 dark:text-amber-400">
                  {t("taxIdUsed", { name: owner })}
                </span>
              ) : undefined
            }
            {...register("taxId")}
          />
          <TextField
            label={t("fields.email")}
            type="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <TextField
            label={t("fields.phone")}
            type="tel"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <TextField
            label={t("fields.website")}
            error={errors.website?.message}
            {...register("website")}
          />
          {children}
          <div className="sm:col-span-2">
            <Controller
              name="vatRegistered"
              control={control}
              render={({ field }) => (
                <SwitchField
                  label={t("fields.vatRegistered")}
                  description={vatHint}
                  checked={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        </div>
      </div>
    </DocCard>
  );
}

export function AddressCard() {
  const t = useTranslations("dummy.partyForm");
  const tf = useTranslations("dummy.poForm");
  const { control } = useFormContext<PartyValues>();
  return (
    <DocCard title={t("groups.address")}>
      <Controller
        name="address"
        control={control}
        render={({ field }) => (
          <RegionAddressFields
            value={field.value}
            onChange={field.onChange}
            regions={REGIONS}
            countries={COUNTRIES}
            homeCountry={HOME_COUNTRY}
            labels={{
              country: t("fields.country"),
              province: t("fields.province"),
              city: t("fields.city"),
              district: t("fields.district"),
              village: t("fields.village"),
              line1: t("fields.line1"),
              line2: t("fields.line2"),
              postalCode: t("fields.postalCode"),
              choose: tf("choose"),
              noMatch: t("noMatch"),
            }}
          />
        )}
      />
    </DocCard>
  );
}

/** The radio that marks one row of a table as the primary one. */
export function PrimaryRadio({
  name,
  label,
  checked,
  onChange,
}: {
  name: string;
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer justify-center px-3 py-2">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="accent-brand-600 size-4"
      />
      <span className="sr-only">{label}</span>
    </label>
  );
}

export function ContactsCard({ roles }: { roles: Option[] }) {
  const t = useTranslations("dummy.partyForm");
  const {
    control,
    register,
    getValues,
    setValue,
    formState: { errors },
  } = useFormContext<PartyValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "contacts" });
  const contacts = useWatch({ control, name: "contacts" });

  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "name",
      header: t("fields.name"),
      frozen: true,
      cell: ({ index }) => (
        <TextField
          seamless
          label={t("fields.name")}
          error={errors.contacts?.[index]?.name?.message}
          {...register(`contacts.${index}.name`)}
        />
      ),
    },
    {
      id: "role",
      header: t("fields.role"),
      className: "w-40",
      cell: ({ index }) => (
        <Controller
          name={`contacts.${index}.role`}
          control={control}
          render={({ field }) => (
            <SelectField
              seamless
              label={t("fields.role")}
              value={field.value}
              onChange={field.onChange}
              options={roles}
            />
          )}
        />
      ),
    },
    {
      id: "email",
      header: t("fields.email"),
      cell: ({ index }) => (
        <TextField
          seamless
          label={t("fields.email")}
          error={errors.contacts?.[index]?.email?.message}
          {...register(`contacts.${index}.email`)}
        />
      ),
    },
    {
      id: "phone",
      header: t("fields.phone"),
      className: "w-44",
      cell: ({ index }) => (
        <TextField
          seamless
          label={t("fields.phone")}
          error={errors.contacts?.[index]?.phone?.message}
          {...register(`contacts.${index}.phone`)}
        />
      ),
    },
    {
      id: "primary",
      header: t("fields.primary"),
      className: "w-20",
      cell: ({ index }) => (
        <PrimaryRadio
          name="primaryContact"
          label={t("fields.primary")}
          checked={contacts[index]?.primary ?? false}
          onChange={() => fields.forEach((_, i) => setValue(`contacts.${i}.primary`, i === index))}
        />
      ),
    },
  ];

  return (
    <DocCard
      title={t("groups.contacts")}
      subtitle={t("contactsHint")}
      bodyClassName={tableCardBody}
    >
      <EditableTable
        columns={columns}
        rows={fields}
        rowKey={(row) => row.id}
        minRows={0}
        minWidth="44rem"
        frozenWidth="12rem"
        onAddRow={() =>
          append({
            name: "",
            role: roles[0].value,
            email: "",
            phone: "",
            primary: fields.length === 0,
          })
        }
        onRemoveRow={(index) => {
          const wasPrimary = getValues(`contacts.${index}.primary`);
          remove(index);
          if (wasPrimary && fields.length > 1) setValue("contacts.0.primary", true);
        }}
        addLabel={t("addContact")}
      />
    </DocCard>
  );
}
