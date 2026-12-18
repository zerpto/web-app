"use client";

// Create or edit a sample purchase order. Nothing is saved: there is no API behind the dummy.

import { useVendorPickerOptions } from "./vendor-picker-options";
import { zodResolver } from "@hookform/resolvers/zod";
import { DocFigure, PartyLine } from "@zerpto/ui";
import type Decimal from "decimal.js";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import {
  BY_ID,
  DOCS,
  type Doc,
  PATH,
  PO_DETAILS,
  VENDOR,
  WAREHOUSES,
  docHref,
  PO_PATH,
} from "./dummy-data";
import { STAGE_ICON } from "./flow-parts";
import { ITEMS, ITEM_BY_SKU } from "./items-data";
import {
  APPROVAL,
  BASE_CURRENCY,
  DEFAULT_TAX,
  DELIVERY_TERMS,
  VENDOR_CURRENCY,
  blankLine,
  lastBought,
  stockOf,
  totalsOf,
} from "./order-form-data";
import { OrderFormView } from "./order-form-view";
import { OrderLinesCard } from "./order-lines-card";
import { EditFlow, PurchaseEditBlocked, PurchaseEditSources } from "./edit-parts";
import { OrderPartyFields } from "./order-party-fields";
import { createOrderSchema, type OrderValues } from "./order-schema";
import { TODAY } from "./sales/sales-data";
import { VendorLine } from "./vendor-line";
import { VENDOR_BY_CODE, vendorBalance } from "./vendor-records-data";

/** Quotations with lines to copy. All sample quotations are from the sample vendor. */
const QUOTATIONS = DOCS.filter((doc) => doc.stage === "quotation" && doc.lines.length > 0);

const lineValues = (doc: Doc): OrderValues["lines"] =>
  doc.lines.map(({ item, description, qty, unit, price }) => ({
    item,
    description,
    qty: qty ?? "",
    unit: unit ?? "",
    price: price ?? "",
    tax: DEFAULT_TAX,
  }));

/** What follows from the vendor. */
function vendorDefaults(code: string) {
  const vendor = VENDOR_BY_CODE.get(code);
  return {
    currency: VENDOR_CURRENCY[code] ?? BASE_CURRENCY,
    paymentTerms: vendor ? `Net ${vendor.paymentTermsDays}` : "",
    deliveryTerms: vendor?.deliveryTerms ?? "",
  };
}

const emptyValues: OrderValues = {
  party: "",
  quotation: "",
  date: TODAY,
  due: "",
  currency: BASE_CURRENCY,
  warehouse: "",
  paymentTerms: "",
  notes: "",
  lines: [{ ...blankLine }],
  files: [],
  attention: "",
  deliveryTerms: "",
  requestedBy: "",
  customerRef: "",
  salesperson: "",
  address: "",
  override: false,
};

/** A new order, from a vendor or a quotation when `source` names one. */
function newValues(source = ""): OrderValues {
  const quotation = QUOTATIONS.find((q) => q.id === source);
  const party = quotation ? VENDOR.code : VENDOR_BY_CODE.has(source) ? source : "";
  return {
    ...emptyValues,
    ...(party && { party, ...vendorDefaults(party) }),
    ...(quotation && { quotation: quotation.id, lines: lineValues(quotation) }),
  };
}

function valuesOf(doc: Doc): OrderValues {
  const details = PO_DETAILS[doc.id];
  return {
    ...emptyValues,
    party: VENDOR.code,
    quotation: doc.from.find((id) => BY_ID.get(id)?.stage === "quotation") ?? "",
    date: doc.date,
    due: doc.second ?? "",
    currency: VENDOR.currency,
    warehouse: details.shipTo.name,
    attention: details.shipTo.attention,
    deliveryTerms: details.deliveryTerms,
    paymentTerms: details.paymentTerms,
    requestedBy: details.requestedBy.name,
    notes: details.notes.join("\n"),
    lines: lineValues(doc),
  };
}

/** `/dummy/order/purchasing/new`, with `?source=` a vendor or quotation. */
export function NewPurchaseOrderPage({ source }: { source?: string }) {
  const t = useTranslations("dummy");
  const router = useRouter();
  useBreadcrumbTrail([
    { label: t("po.crumb"), href: PATH },
    { label: t("poList.title"), href: `${PO_PATH}` },
    { label: t("poForm.newTitle") },
  ]);
  return (
    <PurchaseOrderForm key={source} source={source} onDone={() => router.push(`${PO_PATH}`)} />
  );
}

/** `/dummy/order/purchasing/[id]/edit`: drafts only. */
export function EditPurchaseOrderPage({ id }: { id: string }) {
  const t = useTranslations("dummy");
  const doc = BY_ID.get(id);
  const valid = !!doc && doc.stage === "purchaseOrder" && !!PO_DETAILS[id];
  const detail = valid ? docHref(doc) : undefined;
  const router = useRouter();

  useBreadcrumbTrail(
    valid
      ? [
          { label: t("po.crumb"), href: PATH },
          { label: t("poList.title"), href: `${PO_PATH}` },
          { label: id, href: detail },
          { label: t("po.actions.edit") },
        ]
      : null,
  );
  if (!valid) return <NotFoundView />;
  if (doc.status !== "draft") return <PurchaseEditBlocked doc={doc} href={detail!} />;
  return <PurchaseOrderForm key={id} doc={doc} onDone={() => router.push(detail!)} />;
}

function PurchaseOrderForm({
  doc,
  source,
  onDone,
}: {
  /** The draft being edited; absent for a new order. */
  doc?: Doc;
  source?: string;
  onDone: () => void;
}) {
  const t = useTranslations("dummy");
  const vendorOptions = useVendorPickerOptions();
  const to = useTranslations("dummy.orderForm");
  const tf = useTranslations("dummy.poForm");
  const tp = useTranslations("dummy.po");
  const tv = useTranslations("validation");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const tpick = useTranslations("dummy.picker");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const schema = useMemo(
    () =>
      createOrderSchema(
        tv,
        {
          party: tv("vendorRequired"),
          expectedBeforeOrder: tf("expectedBeforeOrder"),
          address: to("addressRequired"),
          fileKind: to("fileKind"),
        },
        "purchaseOrder",
      ),
    [tv, tf, to],
  );
  const form = useForm<OrderValues>({
    resolver: zodResolver(schema),
    defaultValues: doc ? valuesOf(doc) : newValues(source),
  });
  const { control, register, handleSubmit, setValue, getValues } = form;
  const lineArray = useFieldArray({ control, name: "lines" });
  const [party, currency, due, warehouseName, lines, files] = useWatch({
    control,
    name: ["party", "currency", "due", "warehouse", "lines", "files"],
  });
  const [memoAsked, setMemoAsked] = useState(false);

  const totals = totalsOf(lines, currency);
  const money = (value: Decimal) => formatMoney(value.toString(), currency);
  const warehouse = WAREHOUSES.find((w) => w.name === warehouseName);
  const vendor = VENDOR_BY_CODE.get(party);
  // The limits are in the base currency: another currency is checked at the day's rate.
  const foreign = currency !== BASE_CURRENCY;
  const needsApproval = foreign || totals.total.greaterThan(APPROVAL.limit);
  const hasMemo = files.some((file) => file.kind === "approvalMemo");

  const invalid = () => toast.error(to("check"));
  const saveDraft = () =>
    void handleSubmit(() => {
      toast.success(doc ? tf("saved", { number: doc.id }) : to("draftCreated"));
      onDone();
    }, invalid)();
  const submit = () =>
    void handleSubmit(() => {
      if (!hasMemo) {
        setMemoAsked(true);
        toast.error(to("memoNeeded"));
        return;
      }
      toast.success(needsApproval ? to("submitted", { name: APPROVAL.first }) : to("approved"));
      onDone();
    }, invalid)();

  /** Terms and currency follow the vendor. */
  function pickVendor(code: string) {
    const next = vendorDefaults(code);
    setValue("currency", next.currency);
    setValue("paymentTerms", next.paymentTerms);
    setValue("deliveryTerms", next.deliveryTerms);
    // A quotation belongs to its vendor.
    if (code !== VENDOR.code) setValue("quotation", "");
  }

  function pickQuotation(id: string) {
    const quotation = BY_ID.get(id);
    if (!quotation) return;
    if (getValues("party") !== VENDOR.code) {
      setValue("party", VENDOR.code, { shouldValidate: form.formState.isSubmitted });
      pickVendor(VENDOR.code);
      setValue("quotation", id);
    }
    lineArray.replace(lineValues(quotation));
  }

  const balance = vendorBalance(party, TODAY);
  const contact = vendor?.contacts.find((c) => c.primary);

  return (
    <OrderFormView
      form={form}
      orderKind="purchaseOrder"
      isNew={!doc}
      icon={STAGE_ICON.purchaseOrder}
      kind={t("stages.purchaseOrder")}
      title={doc ? doc.id : tf("newTitle")}
      pills={<Badge dot>{tf("draft")}</Badge>}
      primaryLabel={needsApproval ? to("submit") : to("submitDirect")}
      onPrimary={submit}
      onDraft={saveDraft}
      onCancel={onDone}
      flow={doc && <EditFlow doc={doc} />}
      party={
        <OrderPartyFields
          form={form}
          locked={!!doc}
          lockedSources={doc && <PurchaseEditSources doc={doc} />}
          label={t("poList.vendor")}
          placeholder={tf("vendorPlaceholder")}
          emptyText={tf("noVendors")}
          parties={vendorOptions}
          quotations={QUOTATIONS.map((q) => ({
            value: q.id,
            title: q.id,
            subtitle: VENDOR.name,
            tag: {
              label: t(`statuses.${q.status}` as Parameters<typeof t>[0]),
              tone: q.tone,
            },
            details: [
              [
                tpick("quotedOn", { date: formatDay(q.date) }),
                q.second && tpick("validUntil", { date: formatDay(q.second) }),
              ]
                .filter(Boolean)
                .join(" · "),
            ],
            stats: [
              { label: tpick("total"), value: formatMoney(q.amount, BASE_CURRENCY) },
              { label: tpick("lines"), value: String(q.lines.length) },
            ],
          }))}
          onParty={pickVendor}
          onQuotation={pickQuotation}
        >
          {party === VENDOR.code ? (
            <VendorLine />
          ) : vendor ? (
            <PartyLine
              name={vendor.name}
              code={vendor.code}
              subtitle={`${vendor.code} · ${vendor.category}`}
              contact={contact?.name}
              phone={vendor.phone}
              email={vendor.email}
              facts={[
                { label: tp("vendor.taxId"), value: vendor.taxId, mono: true },
                {
                  label: tp("vendor.terms"),
                  value: tp("vendor.termsDays", { days: vendor.paymentTermsDays }),
                },
              ]}
              stats={[
                {
                  label: tp("vendor.outstanding"),
                  value: formatMoney(balance.outstanding.toString(), BASE_CURRENCY),
                },
              ]}
            />
          ) : null}
        </OrderPartyFields>
      }
      figures={
        <>
          <DocFigure
            label={tp("orderTotal")}
            value={money(totals.total)}
            note={tp("lineCount", { count: lines.length })}
          />
          <DocFigure
            label={tp("expectedDelivery")}
            value={due ? formatDay(due) : "—"}
            note={due ? format.relativeTime(new Date(`${due}T00:00:00`), now) : undefined}
          />
          <DocFigure
            label={tp("shipTo")}
            value={warehouse?.name ?? "—"}
            note={warehouse?.address}
          />
          <DocFigure
            label={to("approval")}
            value={needsApproval ? to("needed") : to("notNeeded")}
            note={
              foreign
                ? to("approvalForeign", { currency })
                : totals.total.greaterThan(APPROVAL.secondLimit)
                  ? to("approverTwo", { first: APPROVAL.first, second: APPROVAL.second })
                  : needsApproval
                    ? to("approverOne", { name: APPROVAL.first })
                    : to("underLimit", {
                        amount: formatMoney(APPROVAL.limit, BASE_CURRENCY),
                      })
            }
          />
        </>
      }
      alert={memoAsked && !hasMemo ? <Alert>{to("memoNeeded")}</Alert> : undefined}
      lines={
        <OrderLinesCard
          form={form}
          lineArray={lineArray}
          items={ITEMS.filter((item) => item.purchasePrice && item.status === "active")}
          priceOf={(item) => item.purchasePrice}
          money={money}
          hintOf={(sku) => {
            const stock = stockOf(sku);
            const last = lastBought(sku, doc?.id);
            return {
              text: [
                stock &&
                  to("onHand", {
                    qty: format.number(stock.toNumber()),
                    unit: ITEM_BY_SKU.get(sku)?.unit ?? "",
                  }),
                last
                  ? to("lastBought", {
                      price: formatMoney(last.price, BASE_CURRENCY),
                      doc: last.doc,
                    })
                  : to("neverBought"),
              ]
                .filter(Boolean)
                .join(" · "),
            };
          }}
        />
      }
      delivery={
        <>
          <Controller
            name="warehouse"
            control={control}
            render={({ field, fieldState }) => (
              <SelectField
                label={tp("shipTo")}
                value={field.value || undefined}
                placeholder={tf("choose")}
                onChange={(name) => {
                  field.onChange(name);
                  // The warehouse's own contact, unless someone was already named.
                  const next = WAREHOUSES.find((w) => w.name === name);
                  if (next && !getValues("attention")) setValue("attention", next.attention);
                }}
                options={WAREHOUSES.map((w) => ({
                  value: w.name,
                  label: w.name,
                  description: w.address,
                }))}
                error={fieldState.error?.message}
              />
            )}
          />
          <TextField label={tf("attention")} {...register("attention")} />
          <Controller
            name="deliveryTerms"
            control={control}
            render={({ field }) => (
              <SelectField
                label={tp("deliveryTerms")}
                value={field.value || undefined}
                placeholder={tf("choose")}
                onChange={field.onChange}
                options={DELIVERY_TERMS.map((value) => ({ value, label: value }))}
              />
            )}
          />
        </>
      }
      commercial={<TextField label={tp("requestedBy")} {...register("requestedBy")} />}
    />
  );
}
