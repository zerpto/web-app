"use client";

import { ArchiveBoxIcon, DocumentPlusIcon, DocumentTextIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { BackLink } from "@/components/ui/back-link";
import { Button, ButtonGroup, buttonStyles } from "@/components/ui/button";
import { Card, QueryError } from "@/components/ui/page";
import { DOCS, type DocKind } from "@/lib/finance";
import { useParty } from "./lookups";
import { ArchiveDialog } from "./parties-page";
import { ActiveBadge } from "./status-badges";

/**
 * One customer / vendor, read-only. Editing is a separate action. `embedded` is the side-panel
 * version: no back link, no card frame, and the fields stack in one column.
 */
export function PartyDetail({ kind, partyId, embedded = false }: { kind: DocKind; partyId: string; embedded?: boolean }) {
  const noun = kind === "ar" ? "customer" : "vendor";
  const t = useTranslations("parties");
  const tc = useTranslations("common");
  const doc = DOCS[kind];
  const query = useParty(kind, partyId);
  const [archiving, setArchiving] = useState(false);

  if (query.isPending) {
    return <div aria-busy="true" className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5" />;
  }
  if (query.isError) {
    return (
      <div className="space-y-6">
        {!embedded && <BackLink href={doc.partiesHref}>{t(`title.${noun}`)}</BackLink>}
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      </div>
    );
  }

  const party = query.data;
  const address = party.address;
  const addressLines = [
    [address?.line1, address?.line2].filter(Boolean).join(", "),
    [address?.village, address?.subDistrict, address?.district].filter(Boolean).join(", "),
    [address?.province, address?.postalCode].filter(Boolean).join(" "),
    address?.country,
  ].filter(Boolean);
  const archived = party.status === "archived";

  return (
    <div className={embedded ? "space-y-4" : "space-y-6"}>
      {!embedded && <BackLink href={doc.partiesHref}>{t(`title.${noun}`)}</BackLink>}

      <div className={embedded ? "space-y-3" : "flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"}>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={embedded ? "text-lg font-semibold tracking-tight text-zinc-900 dark:text-white" : "text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white"}>{party.name}</h1>
            <ActiveBadge status={party.status} />
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{party.code}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonGroup>
            <Link href={`${doc.partiesHref}/${encodeURIComponent(partyId)}/edit?from=detail`} className={buttonStyles("secondary")}>
              <PencilSquareIcon aria-hidden="true" className="size-5" />
              {tc("edit")}
            </Link>
            {!archived && (
              <Button variant="secondary" onClick={() => setArchiving(true)}>
                <ArchiveBoxIcon aria-hidden="true" className="size-5" />
                {tc("archive")}
              </Button>
            )}
          </ButtonGroup>
          <ButtonGroup>
            {!archived && (
              <Link href={`${doc.invoicesHref}/new?${doc.partyParam}=${partyId}`} className={buttonStyles("secondary")}>
                <DocumentPlusIcon aria-hidden="true" className="size-5" />
                {t(`newDocument.${noun}`)}
              </Link>
            )}
            <Link href={`${doc.invoicesHref}?${doc.partyParam}=${partyId}`} className={buttonStyles("secondary")}>
              <DocumentTextIcon aria-hidden="true" className="size-5" />
              {t(`viewDocuments.${noun}`)}
            </Link>
          </ButtonGroup>
        </div>
      </div>

      <Details embedded={embedded}>
        <dl className={embedded ? "grid gap-y-4 text-sm" : "grid gap-x-8 gap-y-6 text-sm sm:grid-cols-2"}>
          <Field label={t("email")}>{party.email}</Field>
          <Field label={t("phone")}>{party.phone}</Field>
          <Field label={t("taxId")}>{party.taxId}</Field>
          <Field label={t("paymentTerms")}>{t("termsDays", { days: party.paymentTermsDays ?? 0 })}</Field>
          <div className={embedded ? undefined : "sm:col-span-2"}>
            <Field label={t("address")}>
              {addressLines.length > 0 && (
                <span className="block space-y-0.5">
                  {addressLines.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </span>
              )}
            </Field>
          </div>
        </dl>
      </Details>

      <ArchiveDialog kind={kind} party={archiving ? party : null} onClose={() => setArchiving(false)} />
    </div>
  );
}

function Field({ label, children }: { label: string; children?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">{children || "—"}</dd>
    </div>
  );
}

/** The fields block: a card on the full page, plain content in the side panel. */
function Details({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return embedded ? <div>{children}</div> : <Card className="p-6 sm:p-8">{children}</Card>;
}
