"use client";

// Create or edit a sample item. The item's name is the page: a very large field with nothing
// above or beside it. Its details, prices and photos follow in cards, its settings in the side
// panel, and Cancel and Save stay at the bottom of the window. Saving changes the items held in
// memory (`items-store.ts`): there is no API behind the dummy.

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon, LockClosedIcon } from "@heroicons/react/20/solid";
import {
  DocAside,
  DocAsideSection,
  DocBody,
  DocCard,
  type EditableColumn,
  EditableTable,
  MoneyField,
  RowMenu,
} from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, type UseFormReturn, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageContainer } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { StepperField } from "@/components/ui/stepper-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useBackTarget } from "@/lib/use-back-target";
import type { ValidationT } from "@/lib/validations/auth";
import { PATH, POSTED_DOCS, VENDOR, WAREHOUSES, ITEMS_PATH } from "./dummy-data";
import { HeroNameField } from "@zerpto/ui";
import { useArchiveItem } from "./item-archive";
import { PHOTO_KINDS, photosOf, withMain } from "./item-photos";
import { stockFigures } from "./item-stock";
import { ACCOUNTS, CATEGORIES, type ItemType, type SampleItem, TAX_RATES } from "./items-data";
import { useItem, useItems, useSaveItem } from "./items-store";
import { tableCardBody } from "./line-table";
import { moneyPlaces } from "./money-places";
import { SALES_DOCS, TODAY } from "./sales/sales-data";
import { type EditableAttachment, useEditableAttachments } from "@zerpto/ui/attachments";
import { VendorLogo } from "./vendor-line";

const CURRENCY = VENDOR.currency;
const LIST = `${ITEMS_PATH}`;
const itemHref = (sku: string) => `${LIST}/${encodeURIComponent(sku)}`;

// ---- Values and validation ----

const isAmount = (value: string) => /^\d+(\.\d{1,4})?$/.test(value);
const isPositive = (value: string) => isAmount(value) && new Decimal(value).greaterThan(0);
/** A typed number, or null while it is empty or half typed. */
const dec = (value: string) => (isAmount(value.trim()) ? new Decimal(value.trim()) : null);

type ItemFormT = ReturnType<typeof useTranslations<"dummy.itemForm">>;

function createSchema(tv: ValidationT, t: ItemFormT, taken: Set<string>) {
  const price = z
    .string()
    .trim()
    .refine((v) => v === "" || isAmount(v), tv("amountInvalid"));
  const unit = z.object({
    unit: z.string().trim().min(1, t("unitRequired")),
    factor: z.string().trim().refine(isPositive, t("factorInvalid")),
    salesPrice: price,
    purchasePrice: price,
  });
  return z
    .object({
      type: z.enum(["goods", "service"]),
      sku: z
        .string()
        .trim()
        .min(1, tv("codeRequired"))
        .regex(/^[A-Za-z0-9-]+$/, t("skuInvalid"))
        .refine((v) => !taken.has(v), t("skuTaken")),
      name: z.string().trim().min(1, tv("nameRequiredShort")),
      description: z.string(),
      category: z.string(),
      barcode: z
        .string()
        .trim()
        .refine((v) => v === "" || /^\d{8,14}$/.test(v), t("barcodeInvalid")),
      photos: z.array(z.custom<EditableAttachment>()),
      unit: z.string().trim().min(1, t("unitRequired")),
      salesPrice: price,
      purchasePrice: price,
      units: z.array(unit),
      isStocked: z.boolean(),
      defaultWarehouse: z.string(),
      reorderPoint: z
        .string()
        .trim()
        .refine((v) => v === "" || isAmount(v), t("quantityInvalid")),
      vendor: z.string(),
      leadTimeDays: z.number().int().min(0),
      salesAccount: z.string(),
      purchaseAccount: z.string(),
      taxRate: z.string(),
    })
    .superRefine((values, ctx) => {
      if (values.type === "goods" && values.isStocked && !values.defaultWarehouse) {
        ctx.addIssue({
          code: "custom",
          path: ["defaultWarehouse"],
          message: tv("warehouseRequired"),
        });
      }
      // Each unit has its own name, different from the base unit.
      const names = [values.unit.trim().toLowerCase()];
      values.units.forEach((u, i) => {
        const name = u.unit.trim().toLowerCase();
        if (name && names.includes(name)) {
          ctx.addIssue({ code: "custom", path: ["units", i, "unit"], message: t("unitTaken") });
        }
        names.push(name);
      });
    });
}

type Values = z.infer<ReturnType<typeof createSchema>>;

const blankUnit = { unit: "", factor: "", salesPrice: "", purchasePrice: "" };

const valuesOf = (item: SampleItem, by: string): Values => ({
  ...item,
  photos: photosOf(item, by),
});

const newValues = (): Values => ({
  type: "goods",
  sku: "",
  name: "",
  description: "",
  category: "",
  barcode: "",
  photos: [],
  unit: "pcs",
  salesPrice: "",
  purchasePrice: "",
  units: [],
  isStocked: true,
  defaultWarehouse: WAREHOUSES[0]?.name ?? "",
  reorderPoint: "",
  vendor: "",
  leadTimeDays: 7,
  salesAccount: "4-1000",
  purchaseAccount: "1-1400",
  taxRate: "ppn-11",
});

// ---- Pages ----

/** `/dummy/inventory/items/new`; `?from=SKU` starts as a copy of that item. */
export function NewItemPage({ from }: { from?: string }) {
  const t = useTranslations("dummy");
  const source = useItem(from ?? "");
  const back = useBackTarget(LIST, undefined);
  useBreadcrumbTrail([
    { label: t("po.crumb"), href: PATH },
    { label: t("itemForm.crumb"), href: LIST },
    { label: t("itemForm.newTitle") },
  ]);
  const [initial] = useState<Values>(() =>
    source
      ? {
          ...valuesOf(source, t("itemForm.sample")),
          // The code and barcode belong to one item only.
          name: t("itemForm.copyName", { name: source.name }),
          sku: "",
          barcode: "",
        }
      : newValues(),
  );
  return <ItemForm initial={initial} onCancel={back.go} />;
}

/** `/dummy/inventory/items/[id]/edit`. */
export function EditItemPage({ sku }: { sku: string }) {
  const t = useTranslations("dummy");
  // Kept as found: saving under another SKU must not turn this page into "not found".
  const current = useItem(sku);
  const [item] = useState(current);
  const back = useBackTarget(LIST, item && itemHref(item.sku));
  useBreadcrumbTrail(
    item
      ? [
          { label: t("po.crumb"), href: PATH },
          { label: t("itemForm.crumb"), href: LIST },
          { label: item.sku, href: itemHref(item.sku) },
          { label: t("po.actions.edit") },
        ]
      : null,
  );
  const [initial] = useState(() => item && valuesOf(item, t("itemForm.sample")));
  if (!item || !initial) return <NotFoundView />;
  return <ItemForm item={item} initial={initial} onCancel={back.go} onSaved={back.go} />;
}

// ---- The form ----

function ItemForm({
  item,
  initial,
  onCancel,
  onSaved,
}: {
  /** The item being edited; absent for a new one. */
  item?: SampleItem;
  initial: Values;
  onCancel: () => void;
  /** After saving an edit that kept the SKU. */
  onSaved?: () => void;
}) {
  const t = useTranslations("dummy.itemForm");
  const tp = useTranslations("dummy.po");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const tl = useTranslations("dummy.itemList");
  const router = useRouter();
  const items = useItems();
  const save = useSaveItem();
  // The same "…" menu as on the item's page: archive or restore, with the same checks. Read from the
  // store, so it follows an archive or restore made here.
  const { menuFor, dialog } = useArchiveItem();
  const current = item && items.find((other) => other.sku === item.sku);
  const taken = useMemo(
    () => new Set(items.filter((other) => other.sku !== item?.sku).map((other) => other.sku)),
    [items, item?.sku],
  );
  const schema = useMemo(() => createSchema(tv, t, taken), [tv, t, taken]);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;
  const [type, sku, category] = useWatch({ control, name: ["type", "sku", "category"] });
  const photos = usePhotos(form);

  function onSubmit(values: Values) {
    const name = values.name.trim();
    const saved: SampleItem = {
      ...values,
      name,
      sku: values.sku.trim(),
      picture: values.photos[0]?.url,
      status: item?.status ?? "active",
      recordSku: item ? (item.recordSku ?? item.sku) : undefined,
    };
    save(saved, item?.sku);
    toast.success(item ? t("saved", { name }) : t("created"));
    if (item && saved.sku === item.sku) onSaved?.();
    else router.replace(itemHref(saved.sku));
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      <PageContainer className="mx-auto max-w-[90rem] pt-8">
        <h1 className="sr-only">{item ? t("editTitle") : t("newTitle")}</h1>
        <div className="px-1 pt-4 pb-4 sm:pt-8 sm:pb-6">
          <HeroNameField
            label={t("name")}
            placeholder={t("namePlaceholder")}
            autoFocus={!item}
            // A copy's name is there to be typed over.
            onFocus={item ? undefined : (event) => event.currentTarget.select()}
            error={errors.name?.message}
            {...register("name")}
          />
          {/* Record actions sit top right, at the end of this line; the bottom bar is for the form. */}
          <div className="mt-3 flex items-center gap-3">
            <p className="min-w-0 flex-1 truncate text-sm text-zinc-500 dark:text-zinc-400">
              {[
                item ? t("editTitle") : t("newTitle"),
                t(type),
                sku.trim(),
                category && t(`categories.${category}` as Parameters<typeof t>[0]),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {current && (
              <>
                <Badge tone={current.status === "active" ? "success" : "neutral"} dot>
                  {tl(`status.${current.status}`)}
                </Badge>
                <RowMenu label={tl("actions")} items={menuFor(current)} />
              </>
            )}
          </div>
        </div>

        <DocBody
          main={
            <>
              <DetailsCard form={form} />
              <PricingCard form={form} item={item} />
              {photos.card}
            </>
          }
          aside={<SettingsPanel form={form} item={item} />}
        />

        <div className="sticky bottom-0 z-20 -mx-2 mt-4 flex items-center gap-2 rounded-t-xl border-x border-t border-zinc-200 bg-zinc-50/70 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/60">
          <span className="mr-auto">
            <Badge>{tp("sampleData")}</Badge>
          </span>
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            <CheckIcon aria-hidden="true" className="size-4" />
            {item ? tc("save") : t("create")}
          </Button>
        </div>
      </PageContainer>
      {photos.preview}
      {dialog}
    </form>
  );
}

/** The photos on the drag-and-drop shelf, the first one the item's picture. */
function usePhotos(form: UseFormReturn<Values>) {
  const t = useTranslations("dummy.itemForm");
  const tf = useTranslations("dummy.orderForm.files");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const files = useWatch({ control: form.control, name: "photos" });
  const change = (next: EditableAttachment[]) =>
    form.setValue("photos", next, { shouldDirty: true });
  const now = () => form.getValues("photos");

  return useEditableAttachments({
    title: t("photos"),
    subtitle: files.length ? t("photosHint", { count: files.length }) : t("photosEmpty"),
    files,
    rules: PHOTO_KINDS.map((kind) => ({
      kind,
      label: t(`photoKinds.${kind}`),
      need: "optional" as const,
    })),
    accept: ["image/jpeg", "image/png"],
    maxBytes: 10 * 1024 * 1024,
    onAdd: (picked, kind) =>
      change(
        withMain([
          ...now(),
          ...picked.map((file) => ({
            id: crypto.randomUUID(),
            kind,
            name: file.name,
            size: file.size,
            mime: file.type,
            url: URL.createObjectURL(file),
            by: tf("notUploaded"),
            at: TODAY,
            local: true,
          })),
        ]),
      ),
    onRemove: (id) => change(withMain(now().filter((f) => f.id !== id))),
    onKindChange: (id, kind) =>
      change(
        kind === "main"
          ? withMain(now(), id)
          : withMain(now().map((f) => (f.id === id ? { ...f, kind } : f))),
      ),
    onReject: (names) => toast.error(t("photoRejected", { names: names.join(", ") })),
    formatSize: (bytes) =>
      format.number(Math.max(1, Math.round(bytes / 1024)), { style: "unit", unit: "kilobyte" }),
    formatDay,
    labels: {
      need: {
        required: tf("need.required"),
        recommended: tf("need.recommended"),
        optional: tf("need.optional"),
      },
      noKind: t("photoKinds.none"),
      kind: t("photoView"),
      choose: tf("choose"),
      notUploaded: tf("notUploaded"),
      dropOrBrowse: t("photoDrop"),
      dropHere: t("photoDropHere"),
      limits: t("photoLimits"),
      add: tf("add"),
      open: (name) => tf("open", { name }),
      remove: (name) => tf("remove", { name }),
      missing: (kind) => tf("missing", { kind }),
    },
  });
}

/** What the item is: type, codes, category and description. */
function DetailsCard({ form }: { form: UseFormReturn<Values> }) {
  const t = useTranslations("dummy.itemForm");
  const tf = useTranslations("dummy.poForm");
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = form;
  const type = useWatch({ control, name: "type" });

  return (
    <DocCard title={t("general")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <SegmentedControl<ItemType>
                label={t("type")}
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  // Services are never in stock.
                  if (value === "service") setValue("isStocked", false);
                }}
                options={[
                  { value: "goods", label: t("goods") },
                  { value: "service", label: t("service") },
                ]}
              />
            )}
          />
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t(type === "goods" ? "goodsBody" : "serviceBody")}
          </p>
        </div>
        <div className="grid items-start gap-3 sm:grid-cols-3">
          <TextField
            label={t("sku")}
            hint={t("skuHint")}
            error={errors.sku?.message}
            {...register("sku")}
          />
          <Controller
            name="category"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("category")}
                value={field.value || undefined}
                placeholder={tf("choose")}
                onChange={field.onChange}
                options={CATEGORIES.map((c) => ({
                  value: c,
                  label: t(`categories.${c}` as Parameters<typeof t>[0]),
                }))}
              />
            )}
          />
          <TextField
            label={t("barcode")}
            hint={t("barcodeHint")}
            inputMode="numeric"
            error={errors.barcode?.message}
            {...register("barcode")}
          />
        </div>
        <TextAreaField
          label={t("description")}
          rows={3}
          placeholder={t("descriptionPlaceholder")}
          {...register("description")}
        />
      </div>
    </DocCard>
  );
}

/** True once the item has stock or is on a posted document. */
function isUsed(item: SampleItem) {
  const sku = item.recordSku ?? item.sku;
  const on = (lines: { item: string }[]) => lines.some((line) => line.item === sku);
  return (
    !stockFigures(item).onHand.isZero() ||
    POSTED_DOCS.some((doc) => on(doc.lines)) ||
    SALES_DOCS.some((doc) => !doc.draft && on(doc.lines))
  );
}

/** The base unit and its prices, then the other units it is bought or sold in. */
function PricingCard({ form, item }: { form: UseFormReturn<Values>; item?: SampleItem }) {
  const t = useTranslations("dummy.itemForm");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  // Quantities already recorded are counted in the base unit (the API's `unit_locked`).
  const locked = Boolean(item) && isUsed(item!);
  const {
    control,
    register,
    formState: { errors },
  } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "units" });
  const [unit, salesPrice, purchasePrice, units] = useWatch({
    control,
    name: ["unit", "salesPrice", "purchasePrice", "units"],
  });
  const baseUnit = unit.trim() || t("unitFallback");
  // An empty price on another unit is the base price times its factor: shown as the placeholder.
  const derived = (base: string, factor: string) => {
    const price = dec(base);
    const times = dec(factor);
    return price && times ? format.number(price.times(times).toNumber()) : undefined;
  };

  const sales = dec(salesPrice);
  const purchase = dec(purchasePrice);
  const margin = sales && purchase && !sales.isZero() ? sales.minus(purchase) : null;

  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "unit",
      header: t("unit"),
      frozen: true,
      cell: ({ index }) => (
        <TextField
          seamless
          label={t("unit")}
          placeholder={t("unitPlaceholder")}
          error={errors.units?.[index]?.unit?.message}
          {...register(`units.${index}.unit`)}
        />
      ),
    },
    {
      id: "factor",
      header: t("factor", { unit: baseUnit }),
      align: "right",
      className: "w-36",
      cell: ({ index }) => (
        <TextField
          seamless
          align="right"
          inputMode="decimal"
          label={t("factor", { unit: baseUnit })}
          error={errors.units?.[index]?.factor?.message}
          {...register(`units.${index}.factor`)}
        />
      ),
    },
    {
      id: "salesPrice",
      header: t("salesPrice", { currency: CURRENCY }),
      align: "right",
      className: "w-44",
      cell: ({ index }) => (
        <Controller
          name={`units.${index}.salesPrice`}
          control={control}
          render={({ field, fieldState }) => (
            <MoneyField
              seamless
              label={t("salesPrice", { currency: CURRENCY })}
              currency={CURRENCY}
              decimals={moneyPlaces(CURRENCY)}
              placeholder={derived(salesPrice, units[index]?.factor ?? "")}
              error={fieldState.error?.message}
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      ),
    },
    {
      id: "purchasePrice",
      header: t("purchasePrice", { currency: CURRENCY }),
      align: "right",
      className: "w-44",
      cell: ({ index }) => (
        <Controller
          name={`units.${index}.purchasePrice`}
          control={control}
          render={({ field, fieldState }) => (
            <MoneyField
              seamless
              label={t("purchasePrice", { currency: CURRENCY })}
              currency={CURRENCY}
              decimals={moneyPlaces(CURRENCY)}
              placeholder={derived(purchasePrice, units[index]?.factor ?? "")}
              error={fieldState.error?.message}
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      ),
    },
  ];

  return (
    <DocCard
      title={t("pricing")}
      subtitle={t("pricingHint", { unit: baseUnit })}
      bodyClassName={tableCardBody}
    >
      <div className="grid gap-3 px-5 pb-5 sm:grid-cols-3">
        <TextField
          label={t("baseUnit")}
          placeholder={t("unitPlaceholder")}
          readOnly={locked}
          icon={locked ? LockClosedIcon : undefined}
          hint={locked ? t("unitLocked") : undefined}
          error={errors.unit?.message}
          {...register("unit")}
        />
        <Controller
          name="salesPrice"
          control={control}
          render={({ field, fieldState }) => (
            <MoneyField
              label={t("salesPrice", { currency: CURRENCY })}
              currency={CURRENCY}
              decimals={moneyPlaces(CURRENCY)}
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
          name="purchasePrice"
          control={control}
          render={({ field, fieldState }) => (
            <MoneyField
              label={t("purchasePrice", { currency: CURRENCY })}
              currency={CURRENCY}
              decimals={moneyPlaces(CURRENCY)}
              error={fieldState.error?.message}
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      </div>
      {margin && (
        <p
          className={
            margin.isNegative()
              ? "text-danger-700 dark:text-danger-400 px-5 pb-4 text-sm"
              : "px-5 pb-4 text-sm text-zinc-500 dark:text-zinc-400"
          }
        >
          {t("marginLine", {
            amount: formatMoney(margin.toString(), CURRENCY),
            percent: format.number(margin.dividedBy(sales!).toNumber(), {
              style: "percent",
              maximumFractionDigits: 1,
            }),
            unit: baseUnit,
          })}
        </p>
      )}
      <div className="border-t border-zinc-200 px-5 pt-4 pb-3 dark:border-white/10">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("otherUnits")}</h3>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          {fields.length ? t("otherUnitsHint") : t("noOtherUnits", { unit: baseUnit })}
        </p>
      </div>
      <EditableTable
        columns={columns}
        rows={fields}
        rowKey={(row) => row.id}
        minRows={0}
        minWidth="40rem"
        frozenWidth="12rem"
        onAddRow={() => append({ ...blankUnit })}
        onRemoveRow={remove}
        addLabel={t("addUnit")}
      />
    </DocCard>
  );
}

/** The side panel: stock, purchasing and accounting settings. */
function SettingsPanel({ form, item }: { form: UseFormReturn<Values>; item?: SampleItem }) {
  const t = useTranslations("dummy.itemForm");
  const format = useFormatter();
  const held = item ? stockFigures(item).onHand : undefined;
  const tf = useTranslations("dummy.poForm");
  const {
    control,
    register,
    formState: { errors },
  } = form;
  const [type, isStocked, unit] = useWatch({ control, name: ["type", "isStocked", "unit"] });
  const baseUnit = unit.trim() || t("unitFallback");
  const accounts = (kind: "sales" | "purchase") => [
    { value: "", label: t("noAccount") },
    ...ACCOUNTS.filter((a) => a.kind === kind).map(({ value, label }) => ({ value, label })),
  ];

  return (
    <DocAside title={t("settings")}>
      {type === "goods" && (
        <DocAsideSection title={t("inventory")}>
          <div className="flex flex-col gap-3">
            <Controller
              name="isStocked"
              control={control}
              render={({ field }) => (
                <SwitchField
                  label={t("trackStock")}
                  description={t("trackStockBody")}
                  checked={field.value}
                  onChange={field.onChange}
                />
              )}
            />
            {isStocked && (
              <>
                {held && (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {t("onHandNow", { qty: format.number(held.toNumber()), unit: baseUnit })}
                  </p>
                )}
                <Controller
                  name="defaultWarehouse"
                  control={control}
                  render={({ field, fieldState }) => (
                    <SelectField
                      label={t("defaultWarehouse")}
                      value={field.value || undefined}
                      placeholder={tf("choose")}
                      onChange={field.onChange}
                      options={WAREHOUSES.map((w) => ({
                        value: w.name,
                        label: w.name,
                        description: w.address,
                      }))}
                      error={fieldState.error?.message}
                    />
                  )}
                />
                <TextField
                  label={t("reorderPoint")}
                  hint={t("reorderHint", { unit: baseUnit })}
                  inputMode="decimal"
                  error={errors.reorderPoint?.message}
                  {...register("reorderPoint")}
                />
              </>
            )}
          </div>
        </DocAsideSection>
      )}
      <DocAsideSection title={t("purchasing")}>
        <div className="flex flex-col gap-3">
          <Controller
            name="vendor"
            control={control}
            render={({ field }) => (
              <ComboboxField
                label={t("preferredVendor")}
                value={field.value}
                onChange={field.onChange}
                options={[
                  {
                    value: VENDOR.code,
                    label: VENDOR.name,
                    description: VENDOR.code,
                    media: <VendorLogo src={VENDOR.logo} />,
                  },
                ]}
                placeholder={tf("vendorPlaceholder")}
                emptyText={tf("noVendors")}
              />
            )}
          />
          <Controller
            name="leadTimeDays"
            control={control}
            render={({ field }) => (
              <StepperField
                label={t("leadTime")}
                hint={t("leadTimeHint")}
                value={field.value}
                onChange={field.onChange}
                min={0}
                max={365}
              />
            )}
          />
        </div>
      </DocAsideSection>
      <DocAsideSection title={t("accounting")}>
        <div className="flex flex-col gap-3">
          <Controller
            name="salesAccount"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("salesAccount")}
                value={field.value}
                onChange={field.onChange}
                options={accounts("sales")}
              />
            )}
          />
          <Controller
            name="purchaseAccount"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("purchaseAccount")}
                hint={type === "goods" && isStocked ? t("purchaseAccountHint") : undefined}
                value={field.value}
                onChange={field.onChange}
                options={accounts("purchase")}
              />
            )}
          />
          <Controller
            name="taxRate"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("taxRate")}
                value={field.value}
                onChange={field.onChange}
                options={[{ value: "", label: t("noTax") }, ...TAX_RATES]}
              />
            )}
          />
        </div>
      </DocAsideSection>
    </DocAside>
  );
}
