"use client";

// What the sales forms share: the page frame (a document page whose primary button saves), the
// customer on the header's party line, and small helpers. Nothing is saved: there is no API.

import { ArrowRightIcon, CheckIcon } from "@heroicons/react/20/solid";
import { DocumentPage, PartyLine } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import { useFormatMoney } from "@/lib/format";
import { SALES_ICON, SalesStatusBadge } from "./sales-flow";
import {
  CURRENCY,
  type Customer,
  type SalesDoc,
  type SalesKind,
  TODAY,
  customerHref,
  postedOfStage,
  openOn,
  sum,
} from "./sales-data";

export type FormProps = {
  /** The document being edited; absent for a new one. */
  doc?: SalesDoc;
  /** What a new document starts from (`?source=`); an unknown value is ignored. */
  source?: string;
  /** Made from `source` under its address (`/orders/[id]/deliveries/new`): it cannot change. */
  nested?: boolean;
  /** After saving or cancelling. */
  onDone: () => void;
};

export const isAmount = (value: string) => /^\d+(\.\d{1,4})?$/.test(value);
/** A typed number, zero while it is empty or half typed. */
export const dec = (value: string | undefined) =>
  new Decimal(isAmount((value ?? "").trim()) ? (value ?? "").trim() : 0);

export function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(next.getTime())) return "";
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** What a customer still owes on its invoices, leaving out the document being edited. */
export const owedBy = (customer: string, except?: string) =>
  sum(
    postedOfStage("invoice")
      .filter((d) => d.customer === customer && d.id !== except)
      .map(openOn),
  );

export { TODAY };

/** The customer on the header: name with a profile card, contact, phone and email. */
export function CustomerLine({ customer }: { customer: Customer }) {
  const t = useTranslations("dummy.sales.form");
  const formatMoney = useFormatMoney();
  const money = (value: Decimal | string) => formatMoney(value.toString(), CURRENCY);
  const contact = customer.contacts.find((c) => c.primary) ?? customer.contacts[0];
  const { address } = customer;

  return (
    <PartyLine
      name={customer.name}
      code={customer.code}
      subtitle={`${customer.code} · ${customer.category}`}
      contact={contact?.name}
      phone={customer.phone}
      email={customer.email}
      facts={[
        { label: t("taxId"), value: customer.taxId, mono: true },
        { label: t("terms"), value: t("termsDays", { days: customer.paymentTermsDays }) },
        { label: t("address"), value: `${address.line1}, ${address.city}` },
      ]}
      stats={[
        { label: t("outstanding"), value: money(owedBy(customer.code)) },
        { label: t("creditLimit"), value: money(customer.creditLimit) },
      ]}
      link={
        <TextLink href={customerHref(customer.code)} className="inline-flex items-center gap-1">
          {t("openCustomer")}
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </TextLink>
      }
    />
  );
}

export function FormPage({
  kind,
  doc,
  submitting,
  onSubmit,
  onCancel,
  party,
  flow,
  figures,
  main,
  aside,
}: {
  kind: SalesKind;
  doc?: SalesDoc;
  submitting: boolean;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  party: React.ReactNode;
  /** The flow bar, on a form nested under its source. */
  flow?: React.ReactNode;
  figures: React.ReactNode;
  main: React.ReactNode;
  aside: React.ReactNode;
}) {
  const t = useTranslations("dummy.sales");
  const tf = useTranslations("dummy.poForm");
  const tp = useTranslations("dummy.po");
  const tc = useTranslations("common");

  return (
    <form noValidate onSubmit={onSubmit}>
      <DocumentPage
        icon={SALES_ICON[kind]}
        kind={t(`stages.${kind}`)}
        title={doc ? doc.id : t(`form.newTitle.${kind}`)}
        pills={doc ? <SalesStatusBadge doc={doc} /> : <Badge dot>{tf("draft")}</Badge>}
        tag={<Badge>{tp("sampleData")}</Badge>}
        action={
          <Button type="submit" loading={submitting}>
            <CheckIcon aria-hidden="true" className="size-4" />
            {doc ? tc("save") : t(`form.create.${kind}`)}
          </Button>
        }
        tools={
          <Button variant="secondary" onClick={onCancel} disabled={submitting}>
            {tc("cancel")}
          </Button>
        }
        party={party}
        flow={flow}
        figures={figures}
        main={main}
        aside={aside}
      />
    </form>
  );
}

/** The toast every sales form ends on. */
export function useSaved(kind: SalesKind, doc: SalesDoc | undefined, onDone: () => void) {
  const t = useTranslations("dummy.sales.form");
  return () => {
    toast.success(doc ? t("saved", { number: doc.id }) : t(`created.${kind}`));
    onDone();
  };
}
