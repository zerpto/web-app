"use client";

// Create or edit a sample sales document. Each kind has its own form on the same frame
// (`sales-form-shared.tsx`).

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { PATH } from "../dummy-data";
import {
  KIND_SEGMENT,
  SALES_BY_ID,
  SALES_HOME,
  SALES_SOURCE_KIND,
  type SalesFromKind,
  type SalesKind,
  listHref,
  salesHref,
} from "./sales-data";
import { OrderNotDraft } from "../order-not-draft";
import { SalesEditBlocked } from "./sales-edit-parts";
import { OrderForm } from "./sales-form-order";
import { PaymentForm, invoiceBlock } from "./sales-form-payment";
import type { FormProps } from "./sales-form-shared";
import { DeliveryForm, InvoiceForm, sourceBlock } from "./sales-form-source";

const FORMS: Record<SalesKind, React.ComponentType<FormProps>> = {
  order: OrderForm,
  delivery: DeliveryForm,
  invoice: InvoiceForm,
  payment: PaymentForm,
};

/** `<kind path>/new`. */
export function NewSalesPage({ kind, source }: { kind: SalesKind; source?: string }) {
  const t = useTranslations("dummy");
  const router = useRouter();
  useBreadcrumbTrail([
    { label: t("po.crumb"), href: PATH },
    { label: t("sales.crumb"), href: SALES_HOME },
    {
      label: t(`sales.titles.${KIND_SEGMENT[kind]}` as "sales.titles.orders"),
      href: listHref(kind),
    },
    { label: t(`sales.form.newTitle.${kind}`) },
  ]);
  const Form = FORMS[kind];
  return (
    <Form
      key={`${kind}-${source ?? ""}`}
      source={source}
      onDone={() => router.push(listHref(kind))}
    />
  );
}

/**
 * `/dummy/order/sales/[id]/deliveries/new`, `/deliveries/[id]/invoices/new` and
 * `/invoices/[id]/payments/new`: the new document of `kind` for that source, which stays fixed.
 */
export function NewSalesFromSourcePage({ kind, id }: { kind: SalesFromKind; id: string }) {
  const t = useTranslations("dummy");
  const router = useRouter();
  const found = SALES_BY_ID.get(id);
  const sourceKind = SALES_SOURCE_KIND[kind];
  const source = found?.stage === sourceKind ? found : undefined;
  const href = source ? salesHref(source) : undefined;
  useBreadcrumbTrail(
    source
      ? [
          { label: t("po.crumb"), href: PATH },
          { label: t("sales.crumb"), href: SALES_HOME },
          {
            label: t(`sales.titles.${KIND_SEGMENT[sourceKind]}` as "sales.titles.orders"),
            href: listHref(sourceKind),
          },
          { label: source.id, href },
          { label: t(`sales.form.newTitle.${kind}`) },
        ]
      : null,
  );
  if (!source) return <NotFoundView />;
  const block = kind === "payment" ? invoiceBlock(source) : sourceBlock(kind, source);
  if (block)
    return (
      <OrderNotDraft
        number={source.id}
        href={href ?? listHref(sourceKind)}
        title={t("fromSource.blockedTitle", { number: source.id })}
        message={t(`fromSource.sales.${kind}.${block}` as "fromSource.sales.payment.done")}
        open={t("fromSource.openSource")}
      />
    );
  const Form = FORMS[kind];
  return (
    <Form
      key={`${kind}-${source.id}`}
      source={source.id}
      nested
      onDone={() => router.push(href ?? listHref(sourceKind))}
    />
  );
}

/** `<kind path>/[id]/edit`. */
export function EditSalesPage({ kind, id }: { kind: SalesKind; id: string }) {
  const t = useTranslations("dummy");
  const found = SALES_BY_ID.get(id);
  const doc = found?.stage === kind ? found : undefined;
  const detail = doc ? salesHref(doc) : undefined;
  const router = useRouter();
  useBreadcrumbTrail(
    doc
      ? [
          { label: t("po.crumb"), href: PATH },
          { label: t("sales.crumb"), href: SALES_HOME },
          {
            label: t(`sales.titles.${KIND_SEGMENT[kind]}` as "sales.titles.orders"),
            href: listHref(kind),
          },
          { label: id, href: detail },
          { label: t("po.actions.edit") },
        ]
      : null,
  );
  if (!doc) return <NotFoundView />;
  // Only a draft can still be changed.
  if (!doc.draft) return <SalesEditBlocked doc={doc} href={detail!} />;
  const Form = FORMS[kind];
  return <Form key={id} doc={doc} onDone={() => router.push(detail!)} />;
}
