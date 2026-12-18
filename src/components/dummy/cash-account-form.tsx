"use client";

// Create or edit a sample cash account. The account's name is the page: a very large field with
// nothing above it. Its details follow in cards, the kind deciding which (a bank's number and
// holder, an e-wallet's provider and phone, who holds the cash), then the ledger account it keeps
// its balance in, and the defaults in the side panel. New and edit share the layout; edit locks
// what the API can't change (kind, ledger account, currency) as plain text, and has the same "…"
// menu (archive, restore) as the account's page. Saving changes the accounts held in memory
// (`cash-accounts-store.ts`): no API.

import { zodResolver } from "@hookform/resolvers/zod";
import { BuildingLibraryIcon, CheckIcon, PlusIcon } from "@heroicons/react/20/solid";
import {
  DocAside,
  DocAsideSection,
  DocBody,
  DocCard,
  DocFigure,
  HeroNameField,
  MoneyField,
  type RichOption,
  RichPicker,
  RowMenu,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { DetailMeta } from "@/components/ui/detail";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useBackTarget } from "@/lib/use-back-target";
import type { ValidationT } from "@/lib/validations/auth";
import { CardTabs } from "./card-tabs";
import { useArchiveCashAccount } from "./cash-account-archive";
import { KIND_ICON } from "./cash-account-kind";
import {
  BANKS,
  type CashAccount,
  CASH_ACCOUNTS_PATH,
  CASH_KINDS,
  type CashKind,
  cashAccountHref,
  E_WALLETS,
  LEDGER_ACCOUNTS,
  LEDGER_BY_CODE,
  ledgerLabel,
  OUR_COMPANY,
} from "./cash-accounts-data";
import { useCashAccount, useCashAccounts, useSaveCashAccount } from "./cash-accounts-store";
import { balanceOf, TODAY } from "./cash-movements-data";
import { PATH } from "./dummy-data";
import { IconTile } from "./icon-tile";
import { moneyPlaces } from "./money-places";

const LIST = CASH_ACCOUNTS_PATH;
/** The bank picker's last option: a bank that is not in the list, typed in. */
const OTHER_BANK = "__other";

type FormT = ReturnType<typeof useTranslations<"dummy.cashAccounts">>;

// ---- Values and validation ----

const isAmount = (value: string) => /^\d+(\.\d{1,4})?$/.test(value);
const digits = (value: string) => value.replace(/\D/g, "");

function createSchema(tv: ValidationT, t: FormT, accounts: CashAccount[], self?: string) {
  const others = accounts.filter((a) => a.id !== self);
  return z
    .object({
      kind: z.enum(CASH_KINDS),
      name: z.string().trim().min(1, tv("nameRequiredShort")),
      bankName: z.string().trim(),
      accountNumber: z.string().trim(),
      holder: z.string().trim(),
      branch: z.string().trim(),
      provider: z.string(),
      phone: z.string().trim(),
      custodian: z.string().trim(),
      ledgerAccount: z.string().min(1, t("errors.ledgerRequired")),
      openingBalance: z
        .string()
        .trim()
        .refine((v) => v === "" || isAmount(v), tv("amountInvalid")),
      openingDate: z.string(),
      defaultReceiving: z.boolean(),
      defaultPaying: z.boolean(),
      notes: z.string(),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) =>
        ctx.addIssue({ code: "custom", path: [path], message });
      if (v.kind === "bank") {
        if (!v.bankName) issue("bankName", t("errors.bankRequired"));
        const number = digits(v.accountNumber);
        if (!number) issue("accountNumber", t("errors.numberRequired"));
        else if (number.length < 5 || number.length > 20) {
          issue("accountNumber", t("errors.numberInvalid"));
        } else {
          const taken = others.find(
            (a) =>
              a.kind === "bank" &&
              a.bankName.toLowerCase() === v.bankName.toLowerCase() &&
              digits(a.accountNumber) === number,
          );
          if (taken) issue("accountNumber", t("errors.numberTaken", { name: taken.name }));
        }
        if (!v.holder) issue("holder", t("errors.holderRequired"));
      }
      if (v.kind === "e_wallet") {
        if (!v.provider) issue("provider", t("errors.providerRequired"));
        const phone = digits(v.phone);
        if (!phone) issue("phone", t("errors.phoneRequired"));
        else if (phone.length < 9 || phone.length > 15) issue("phone", t("errors.phoneInvalid"));
      }
      const linked = others.find((a) => a.ledgerAccount === v.ledgerAccount);
      if (v.ledgerAccount && linked) {
        issue("ledgerAccount", t("errors.ledgerLinked", { name: linked.name }));
      }
      const opening = v.openingBalance ? new Decimal(v.openingBalance) : undefined;
      if (opening && !opening.isZero() && !v.openingDate) {
        issue("openingDate", tv("dateRequired"));
      }
    });
}

type Values = z.infer<ReturnType<typeof createSchema>>;

const valuesOf = (a: CashAccount): Values => ({
  kind: a.kind,
  name: a.name,
  bankName: a.bankName,
  accountNumber: a.accountNumber,
  holder: a.holder,
  branch: a.branch,
  provider: a.provider,
  phone: a.phone,
  custodian: a.custodian,
  ledgerAccount: a.ledgerAccount,
  openingBalance: a.openingBalance,
  openingDate: a.openingDate,
  defaultReceiving: a.defaultReceiving,
  defaultPaying: a.defaultPaying,
  notes: a.notes,
});

const newValues = (): Values => ({
  kind: "bank",
  name: "",
  bankName: "",
  accountNumber: "",
  holder: OUR_COMPANY,
  branch: "",
  provider: "",
  phone: "",
  custodian: "",
  ledgerAccount: "",
  openingBalance: "",
  openingDate: TODAY,
  defaultReceiving: false,
  defaultPaying: false,
  notes: "",
});

/** A readable, unused id from the name: "BCA Giro" → "bca-giro", then "bca-giro-2". */
function idFor(name: string, taken: Set<string>) {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "account";
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

// ---- Pages ----

/** `/dummy/accounting/cash-accounts/new`. */
export function NewCashAccountPage() {
  const t = useTranslations("dummy.cashAccounts");
  const tp = useTranslations("dummy.po");
  const back = useBackTarget(LIST, undefined);
  useBreadcrumbTrail([
    { label: tp("crumb"), href: PATH },
    { label: t("title"), href: LIST },
    { label: t("form.newTitle") },
  ]);
  const [initial] = useState(newValues);
  return <CashAccountForm initial={initial} onCancel={back.go} />;
}

/** `/dummy/accounting/cash-accounts/[id]/edit`. */
export function EditCashAccountPage({ id }: { id: string }) {
  const t = useTranslations("dummy.cashAccounts");
  const tp = useTranslations("dummy.po");
  const account = useCashAccount(id);
  const back = useBackTarget(LIST, account && cashAccountHref(account.id));
  useBreadcrumbTrail(
    account
      ? [
          { label: tp("crumb"), href: PATH },
          { label: t("title"), href: LIST },
          { label: account.name, href: cashAccountHref(account.id) },
          { label: tp("actions.edit") },
        ]
      : null,
  );
  // Kept as found, so the form doesn't reset when the account is saved or archived.
  const [initial] = useState(() => account && valuesOf(account));
  if (!account || !initial) return <NotFoundView />;
  return (
    <CashAccountForm account={account} initial={initial} onCancel={back.go} onSaved={back.go} />
  );
}

// ---- The form ----

function CashAccountForm({
  account,
  initial,
  onCancel,
  onSaved,
}: {
  /** The account being edited; absent for a new one. */
  account?: CashAccount;
  initial: Values;
  onCancel: () => void;
  onSaved?: () => void;
}) {
  const t = useTranslations("dummy.cashAccounts");
  const tp = useTranslations("dummy.po");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const router = useRouter();
  const accounts = useCashAccounts();
  const save = useSaveCashAccount();
  // The same "…" menu as on the account's page: archive or restore, with the same checks.
  const { menuFor, dialog } = useArchiveCashAccount();
  const schema = useMemo(
    () => createSchema(tv, t, accounts, account?.id),
    [tv, t, accounts, account?.id],
  );
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;
  const [kind, bankName, accountNumber, phone, ledger] = useWatch({
    control,
    name: ["kind", "bankName", "accountNumber", "phone", "ledgerAccount"],
  });
  const currency = LEDGER_BY_CODE.get(ledger)?.currency;
  const archived = account?.status === "archived";

  function onSubmit(values: Values) {
    const name = values.name.trim();
    const bank = values.kind === "bank";
    const wallet = values.kind === "e_wallet";
    const saved: CashAccount = {
      ...(account ?? {
        id: idFor(name, new Set(accounts.map((a) => a.id))),
        status: "active" as const,
        createdAt: TODAY,
      }),
      kind: values.kind,
      name,
      bankName: bank ? values.bankName : "",
      accountNumber: bank ? values.accountNumber : "",
      holder: bank || wallet ? values.holder : "",
      branch: bank ? values.branch : "",
      provider: wallet ? values.provider : "",
      phone: wallet ? values.phone : "",
      custodian: values.kind === "cash" ? values.custodian : "",
      currency: account?.currency ?? currency ?? "IDR",
      ledgerAccount: values.ledgerAccount,
      // Only rupiah accounts can be a default; customers can't pay into physical cash.
      defaultReceiving: values.defaultReceiving && values.kind !== "cash",
      defaultPaying: values.defaultPaying,
      notes: values.notes.trim(),
      openingBalance: account?.openingBalance ?? (values.openingBalance || "0"),
      openingDate: account?.openingDate ?? values.openingDate,
    };
    save(saved);
    if (account) {
      toast.success(t("form.saved", { name }));
      onSaved?.();
    } else {
      toast.success(t("form.created", { name }));
      router.replace(cashAccountHref(saved.id));
    }
  }

  const quiet = [
    t(`kindNames.${kind}`),
    account ? tc("edit") : t("form.newTitle"),
    kind === "bank" ? [bankName, accountNumber.trim()].filter(Boolean).join(" ") : "",
    kind === "e_wallet" ? phone.trim() : "",
    currency,
  ];

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit, () => toast.error(t("form.check")))}>
      <PageContainer className="mx-auto max-w-[90rem] pt-8">
        <h1 className="sr-only">{account ? account.name : t("form.newTitle")}</h1>
        <div className="px-1 pt-4 pb-4 sm:pt-8 sm:pb-6">
          <HeroNameField
            label={t("fields.name")}
            placeholder={t(`form.namePlaceholder.${kind}`)}
            autoFocus={!account}
            error={errors.name?.message}
            {...register("name")}
          />
          {/* Record actions sit top right, at the end of this line; the bottom bar is for the form. */}
          <div className="mt-3 flex items-center gap-3">
            <p className="min-w-0 flex-1 truncate text-sm text-zinc-500 dark:text-zinc-400">
              {quiet.filter(Boolean).join(" · ")}
            </p>
            {account && (
              <>
                <Badge tone={archived ? "neutral" : "success"} dot>
                  {t(`status.${account.status}`)}
                </Badge>
                <RowMenu label={t("list.actions")} items={menuFor(account)} />
              </>
            )}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Figures form={form} account={account} />
          </div>
        </div>

        <DocBody
          main={
            <>
              <DetailsCard form={form} account={account} />
              <LedgerCard form={form} account={account} />
              <DocCard title={t("fields.notes")}>
                <TextAreaField
                  label={t("fields.notes")}
                  rows={3}
                  placeholder={t("form.notesPlaceholder")}
                  {...register("notes")}
                />
              </DocCard>
            </>
          }
          aside={<SettingsPanel form={form} account={account} />}
        />

        <div className="sticky bottom-0 z-20 -mx-2 mt-4 flex items-center gap-2 rounded-t-xl border-x border-t border-zinc-200 bg-zinc-50/70 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/60">
          <span className="mr-auto flex items-center gap-2">
            <Badge>{tp("sampleData")}</Badge>
          </span>
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            <CheckIcon aria-hidden="true" className="size-4" />
            {account ? tc("save") : t("form.create")}
          </Button>
        </div>
      </PageContainer>
      {dialog}
    </form>
  );
}

/**
 * Values the API won't change once the account exists, as plain text (label over value, like the
 * facts on a detail page), with one muted line saying why.
 */
function FixedFacts({ facts, note }: { facts: [label: string, value: string][]; note: string }) {
  return (
    <div>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <DetailMeta key={label} label={label}>
            {value}
          </DetailMeta>
        ))}
      </dl>
      <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{note}</p>
    </div>
  );
}

/**
 * What the account is. New: a tab per kind, the selected tab's panel holding that kind's fields.
 * Edit: the kind as plain text, then only its fields.
 */
function DetailsCard({ form, account }: { form: UseFormReturn<Values>; account?: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts");
  const { control, setValue } = form;
  const kind = useWatch({ control, name: "kind" });

  if (account) {
    return (
      <DocCard title={t("form.groups.account")}>
        <div className="flex flex-col gap-4">
          <FixedFacts
            facts={[[t("fields.kind"), t(`kindNames.${account.kind}`)]]}
            note={t("form.kindFixed")}
          />
          <KindFields form={form} kind={account.kind} />
        </div>
      </DocCard>
    );
  }

  return (
    <DocCard title={t("form.groups.account")} bodyClassName="">
      <CardTabs<CashKind>
        value={kind}
        onChange={(value) => {
          setValue("kind", value);
          // A bank account is held by the company; an e-wallet by a person.
          const holder = form.getValues("holder");
          if (value === "bank" && !holder) setValue("holder", OUR_COMPANY);
          if (value !== "bank" && holder === OUR_COMPANY) setValue("holder", "");
        }}
        tabs={CASH_KINDS.map((value) => ({
          id: value,
          label: t(`kindNames.${value}`),
          icon: KIND_ICON[value],
          panel: (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {t(`form.kindHint.${value}`)}
              </p>
              <KindFields form={form} kind={value} />
            </div>
          ),
        }))}
      />
    </DocCard>
  );
}

/** The fields of one kind: a bank's number and holder, a wallet's phone, who holds the cash. */
function KindFields({ form, kind }: { form: UseFormReturn<Values>; kind: CashKind }) {
  const t = useTranslations("dummy.cashAccounts");
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = form;
  const bankName = useWatch({ control, name: "bankName" });
  const accounts = useCashAccounts();
  // A bank that is not in the list is typed in.
  const [otherBank, setOtherBank] = useState(
    () => Boolean(bankName) && !BANKS.some((b) => b.name === bankName),
  );

  if (kind === "cash") {
    return (
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <TextField
          label={t("fields.custodian")}
          hint={t("form.custodianHint")}
          {...register("custodian")}
        />
      </div>
    );
  }

  if (kind === "e_wallet") {
    return (
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <Controller
          name="provider"
          control={control}
          render={({ field, fieldState }) => (
            <SelectField
              label={t("fields.provider")}
              value={field.value || undefined}
              placeholder={t("form.choose")}
              onChange={(value) => {
                field.onChange(value);
                // Prefill the ledger account named after the wallet, when none is picked yet.
                const named = LEDGER_ACCOUNTS.find((l) => l.name === `E-wallet ${value}`);
                if (named && !form.getValues("ledgerAccount")) {
                  setValue("ledgerAccount", named.code);
                }
              }}
              options={E_WALLETS.map((value) => ({ value, label: value }))}
              error={fieldState.error?.message}
            />
          )}
        />
        <TextField
          label={t("fields.phone")}
          inputMode="tel"
          hint={t("form.phoneHint")}
          error={errors.phone?.message}
          {...register("phone")}
        />
        <TextField
          label={t("fields.walletHolder")}
          hint={t("form.optional")}
          {...register("holder")}
        />
      </div>
    );
  }

  const bankOptions: RichOption[] = [
    ...BANKS.map((bank) => {
      const ours = accounts.filter((a) => a.kind === "bank" && a.bankName === bank.name);
      return {
        value: bank.name,
        title: bank.name,
        code: bank.code,
        subtitle: bank.full,
        media: <IconTile icon={BuildingLibraryIcon} tone="brand" />,
        details: ours.length
          ? [
              t("form.oursAtBank", {
                count: ours.length,
                names: ours.map((a) => a.name).join(", "),
              }),
            ]
          : undefined,
      };
    }),
    {
      value: OTHER_BANK,
      title: t("form.otherBank"),
      subtitle: t("form.otherBankHint"),
      media: <IconTile icon={PlusIcon} />,
    },
  ];

  return (
    <>
      <Controller
        name="bankName"
        control={control}
        render={({ field, fieldState }) => (
          <RichPicker
            size="md"
            label={t("fields.bank")}
            value={otherBank ? OTHER_BANK : field.value}
            onChange={(value) => {
              setOtherBank(value === OTHER_BANK);
              field.onChange(value === OTHER_BANK ? "" : value);
            }}
            options={bankOptions}
            placeholder={t("form.bankPlaceholder")}
            emptyText={t("form.noBank")}
            error={otherBank ? undefined : fieldState.error?.message}
          />
        )}
      />
      {otherBank && (
        <TextField
          label={t("form.otherBankName")}
          autoFocus
          error={errors.bankName?.message}
          {...register("bankName")}
        />
      )}
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <TextField
          label={t("fields.accountNumber")}
          inputMode="numeric"
          hint={t("form.numberHint")}
          error={errors.accountNumber?.message}
          {...register("accountNumber")}
        />
        <TextField
          label={t("fields.holder")}
          hint={t("form.holderHint")}
          error={errors.holder?.message}
          {...register("holder")}
        />
        <TextField label={t("fields.branch")} hint={t("form.optional")} {...register("branch")} />
      </div>
    </>
  );
}

/** The ledger account it keeps its balance in, the currency that follows, the opening balance. */
function LedgerCard({ form, account }: { form: UseFormReturn<Values>; account?: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const accounts = useCashAccounts();
  const {
    control,
    register,
    formState: { errors },
  } = form;
  const ledger = useWatch({ control, name: "ledgerAccount" });
  const currency = LEDGER_BY_CODE.get(ledger)?.currency ?? "IDR";

  if (account) {
    return (
      <DocCard title={t("form.groups.ledger")}>
        <FixedFacts
          facts={[
            [t("fields.ledger"), ledgerLabel(account.ledgerAccount)],
            [t("fields.currency"), account.currency],
            [
              t("fields.openingBalance"),
              t("form.openingOn", {
                amount: formatMoney(account.openingBalance || "0", account.currency),
                date: formatDay(account.openingDate),
              }),
            ],
          ]}
          note={t("form.ledgerFixed")}
        />
      </DocCard>
    );
  }

  const options: RichOption[] = LEDGER_ACCOUNTS.map((l) => {
    const linked = accounts.find((a) => a.ledgerAccount === l.code);
    return {
      value: l.code,
      title: l.name,
      code: l.code,
      details: [t("form.ledgerCurrency", { currency: l.currency })],
      tag: linked
        ? { label: t("form.linkedTo", { name: linked.name }), tone: "warning" as const }
        : { label: t("form.free"), tone: "success" as const },
    };
  });

  return (
    <DocCard title={t("form.groups.ledger")} subtitle={t("form.ledgerNote")}>
      <div className="flex flex-col gap-4">
        <Controller
          name="ledgerAccount"
          control={control}
          render={({ field, fieldState }) => (
            <RichPicker
              size="md"
              label={t("fields.ledger")}
              value={field.value}
              onChange={field.onChange}
              options={options}
              placeholder={t("form.ledgerPlaceholder")}
              emptyText={t("form.noLedger")}
              error={fieldState.error?.message}
              hint={t("form.ledgerHint")}
            />
          )}
        />
        <div>
          <Button variant="ghost" size="sm" onClick={() => toast(t("form.newLedgerDummy"))}>
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("form.newLedger")}
          </Button>
        </div>
        <div className="grid items-start gap-3 sm:grid-cols-3">
          <div className="sm:pt-1">
            <dl>
              <DetailMeta label={t("fields.currency")}>{ledger ? currency : "—"}</DetailMeta>
            </dl>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {t("form.currencyFollows")}
            </p>
          </div>
          <Controller
            name="openingBalance"
            control={control}
            render={({ field, fieldState }) => (
              <MoneyField
                label={t("fields.openingBalance")}
                currency={currency}
                decimals={moneyPlaces(currency)}
                hint={t("form.openingHint")}
                error={fieldState.error?.message}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <TextField
            label={t("fields.openingDate")}
            type="date"
            error={errors.openingDate?.message}
            {...register("openingDate")}
          />
        </div>
      </div>
    </DocCard>
  );
}

/** The side panel: which payments start with this account. */
function SettingsPanel({ form, account }: { form: UseFormReturn<Values>; account?: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts");
  const accounts = useCashAccounts();
  const { control } = form;
  const [kind, ledger] = useWatch({ control, name: ["kind", "ledgerAccount"] });
  const currency = account?.currency ?? LEDGER_BY_CODE.get(ledger)?.currency ?? "IDR";
  const holderOf = (key: "defaultReceiving" | "defaultPaying") =>
    accounts.find((a) => a[key] && a.id !== account?.id)?.name;
  const describe = (key: "defaultReceiving" | "defaultPaying", base: string) => {
    const now = holderOf(key);
    return now ? `${base} ${t("defaults.movesFrom", { name: now })}` : base;
  };

  return (
    <DocAside title={t("form.settings")}>
      <DocAsideSection title={t("form.groups.defaults")}>
        {currency !== "IDR" ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t("defaults.rupiahOnly", { currency })}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {kind !== "cash" && (
              <Controller
                name="defaultReceiving"
                control={control}
                render={({ field }) => (
                  <SwitchField
                    label={t("defaults.receiving")}
                    description={describe("defaultReceiving", t("defaults.receivingBody"))}
                    checked={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
            <Controller
              name="defaultPaying"
              control={control}
              render={({ field }) => (
                <SwitchField
                  label={t("defaults.paying")}
                  description={describe("defaultPaying", t("defaults.payingBody"))}
                  checked={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        )}
      </DocAsideSection>
    </DocAside>
  );
}

/**
 * Under the name, as on the vendor and customer forms: the balance (or the opening balance being
 * typed), the currency, the ledger account and the defaults, following the fields.
 */
function Figures({ form, account }: { form: UseFormReturn<Values>; account?: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts");
  const formatMoney = useFormatMoney();
  const [ledger, opening, receiving, paying] = useWatch({
    control: form.control,
    name: ["ledgerAccount", "openingBalance", "defaultReceiving", "defaultPaying"],
  });
  const currency = account?.currency ?? LEDGER_BY_CODE.get(ledger)?.currency;
  const defaults = [receiving && t("form.figures.receiving"), paying && t("form.figures.paying")]
    .filter(Boolean)
    .join(", ");
  return (
    <>
      {account ? (
        <DocFigure
          label={t("form.figures.balance")}
          value={formatMoney(balanceOf(account).toString(), account.currency)}
        />
      ) : (
        <DocFigure
          label={t("fields.openingBalance")}
          value={isAmount(opening.trim()) ? formatMoney(opening.trim(), currency ?? "IDR") : "—"}
        />
      )}
      <DocFigure label={t("fields.currency")} value={currency ?? "—"} />
      <DocFigure label={t("fields.ledger")} value={ledger || "—"} />
      <DocFigure label={t("form.figures.defaults")} value={defaults || t("form.figures.none")} />
    </>
  );
}
