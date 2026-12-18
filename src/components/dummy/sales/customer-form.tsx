"use client";

// Create or edit a sample customer, on the frame it shares with the vendor form. Nothing is saved:
// there is no API behind the dummy.

import { zodResolver } from "@hookform/resolvers/zod";
import { DocAside, DocAsideSection, DocFigure, MoneyField } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm, useFormContext, useWatch } from "react-hook-form";
import { z } from "zod";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { SelectField } from "@/components/ui/select-field";
import { StepperField } from "@/components/ui/stepper-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { useFormatMoney } from "@/lib/format";
import { useBackTarget } from "@/lib/use-back-target";
import type { ValidationT } from "@/lib/validations/auth";
import { CUSTOMERS_PATH, PATH } from "../dummy-data";
import { moneyPlaces } from "../money-places";
import { AddressCard, CompanyCard, ContactsCard, PartyFormFrame } from "../party-form-parts";
import { usePartyArchive } from "../party-archive";
import { usePartyStatus } from "../party-status-store";
import { blankParty, digitsOf, nextCode, type PartyFormT, partyShape } from "../party-schema";
import {
  CURRENCY,
  CUSTOMERS,
  CUSTOMER_BY_CODE,
  CUSTOMER_CATEGORIES,
  type Customer,
  SALESPEOPLE,
  SALES_HOME,
  customerHref,
} from "./sales-data";

const ROLES = ["Purchasing", "Finance", "Warehouse"] as const;
const LIST = CUSTOMERS_PATH;

function createSchema(t: PartyFormT, tv: ValidationT, isTaken: (code: string) => boolean) {
  return z.object({ ...partyShape(t, tv, isTaken), salesperson: z.string() });
}

type Values = z.infer<ReturnType<typeof createSchema>>;

const valuesOf = (c: Customer): Values => ({
  code: c.code,
  name: c.name,
  category: c.category,
  logo: "",
  email: c.email,
  phone: c.phone,
  website: c.website ?? "",
  taxId: c.taxId,
  vatRegistered: c.vatRegistered,
  address: { ...c.address, line2: c.address.line2 ?? "" },
  contacts: c.contacts.map((p) => ({
    name: p.name,
    role: p.role,
    email: p.email ?? "",
    phone: p.phone ?? "",
    primary: p.primary ?? false,
  })),
  paymentTermsDays: c.paymentTermsDays,
  creditLimit: c.creditLimit,
  salesperson: c.salesperson,
  notes: c.notes.join("\n"),
  status: c.status,
});

const newValues = (): Values => ({
  ...blankParty(
    nextCode(
      "CUS",
      CUSTOMERS.map((c) => c.code),
    ),
  ),
  salesperson: SALESPEOPLE[0],
});

/** `/dummy/partner/customers/new`. */
export function NewCustomerPage() {
  const t = useTranslations("dummy.sales.customer");
  const ts = useTranslations("dummy.sales");
  const tp = useTranslations("dummy.po");
  const back = useBackTarget(LIST, undefined);
  useBreadcrumbTrail([
    { label: tp("crumb"), href: PATH },
    { label: ts("crumb"), href: SALES_HOME },
    { label: ts("titles.customers"), href: LIST },
    { label: t("form.newTitle") },
  ]);
  const [initial] = useState(newValues);
  return <CustomerForm initial={initial} onDone={back.go} />;
}

/** `/dummy/partner/customers/[id]/edit`. */
export function EditCustomerPage({ code }: { code: string }) {
  const ts = useTranslations("dummy.sales");
  const tp = useTranslations("dummy.po");
  const customer = CUSTOMER_BY_CODE.get(code);
  // Archived or restored on its page during this visit.
  const status = usePartyStatus(code, customer?.status ?? "active");
  const back = useBackTarget(LIST, customer ? customerHref(code) : undefined);
  useBreadcrumbTrail(
    customer
      ? [
          { label: tp("crumb"), href: PATH },
          { label: ts("crumb"), href: SALES_HOME },
          { label: ts("titles.customers"), href: LIST },
          { label: customer.name, href: customerHref(code) },
          { label: tp("actions.edit") },
        ]
      : null,
  );
  if (!customer) return <NotFoundView />;
  return (
    <CustomerForm
      customer={customer}
      initial={{ ...valuesOf(customer), status }}
      onDone={back.go}
    />
  );
}

function CustomerForm({
  customer,
  initial,
  onDone,
}: {
  customer?: Customer;
  initial: Values;
  onDone: () => void;
}) {
  const t = useTranslations("dummy.sales.customer");
  const tp = useTranslations("dummy.partyForm");
  const tv = useTranslations("validation");
  const schema = useMemo(
    () => createSchema(tp, tv, (code) => code !== customer?.code && CUSTOMER_BY_CODE.has(code)),
    [tp, tv, customer?.code],
  );
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial });
  // The same "…" menu as the customer's page: archive or restore.
  const status = usePartyStatus(customer?.code ?? "", initial.status);
  const archive = usePartyArchive({
    archiveLabel: t("archive"),
    archiveBody: t("form.archiveBody"),
    restoreLabel: t("form.restore"),
  });

  return (
    <FormProvider {...form}>
      <PartyFormFrame
        kind={t("kind")}
        isNew={!customer}
        savedName={customer?.name ?? ""}
        newTitle={t("form.newTitle")}
        createLabel={t("form.create")}
        createdMessage={t("form.created")}
        archive={
          customer && {
            menu: archive.menuFor({ code: customer.code, name: customer.name, status }),
            dialog: archive.dialog,
            status,
          }
        }
        onDone={onDone}
        figures={<Figures />}
        main={
          <>
            <CompanyCard
              categories={CUSTOMER_CATEGORIES.map((c) => ({
                value: c,
                label: t(`categories.${c}` as Parameters<typeof t>[0]),
              }))}
              taxIdOwner={(digits) =>
                CUSTOMERS.find((c) => c.code !== customer?.code && digitsOf(c.taxId) === digits)
                  ?.name
              }
              vatHint={t("form.vatHint")}
            />
            <AddressCard />
            <ContactsCard roles={ROLES.map((r) => ({ value: r, label: t(`roles.${r}`) }))} />
          </>
        }
        aside={<TermsPanel />}
      />
    </FormProvider>
  );
}

function Figures() {
  const t = useTranslations("dummy.sales.customer");
  const tp = useTranslations("dummy.partyForm");
  const formatMoney = useFormatMoney();
  const { control } = useFormContext<Values>();
  const [limit, terms, contacts] = useWatch({
    control,
    name: ["creditLimit", "paymentTermsDays", "contacts"],
  });
  return (
    <>
      <DocFigure
        label={t("fields.creditLimit")}
        value={/^\d+(\.\d+)?$/.test(limit) ? formatMoney(limit, CURRENCY) : tp("noLimit")}
      />
      <DocFigure label={t("fields.paymentTerms")} value={t("days", { days: terms })} />
      <DocFigure label={t("groups.contacts")} value={contacts.length} />
    </>
  );
}

function TermsPanel() {
  const t = useTranslations("dummy.sales.customer");
  const tp = useTranslations("dummy.partyForm");
  const { control, register } = useFormContext<Values>();
  return (
    <DocAside title={tp("settings")}>
      <DocAsideSection title={t("groups.terms")}>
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
                label={t("fields.creditLimit")}
                currency={CURRENCY}
                decimals={moneyPlaces(CURRENCY)}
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
          <Controller
            name="salesperson"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("fields.salesperson")}
                value={field.value}
                onChange={field.onChange}
                options={SALESPEOPLE.map((p) => ({ value: p, label: p }))}
              />
            )}
          />
        </div>
      </DocAsideSection>
      <DocAsideSection title={t("groups.notes")}>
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
