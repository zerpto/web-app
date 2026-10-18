"use client";

import type { BusinessPartner } from "@zerpto/sdk";
import { ArchiveBoxIcon, DocumentPlusIcon, DocumentTextIcon, PencilSquareIcon, PlusIcon, UsersIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  archiveCustomer,
  archiveVendor,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { DOCS, type DocKind } from "@/lib/finance";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { ActiveBadge } from "./status-badges";

type Party = BusinessPartner;
type StatusFilter = "active" | "archived" | "all";

const PAGE_SIZE = 25;

/** /v1/customers and /v1/vendors share one screen: list, search, create, edit, archive. */
export function PartiesPage({ kind }: { kind: DocKind }) {
  const noun = kind === "ar" ? "customer" : "vendor";
  const t = useTranslations("parties");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.statusFilter");
  const router = useRouter();
  const pathname = usePathname();
  const doc = DOCS[kind];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const q = useDebouncedValue(search.trim());
  const [archiving, setArchiving] = useState<Party | null>(null);

  const list = useCursorList(doc.partyPath, {
    limit: PAGE_SIZE,
    filters: { ...(q && { q }), ...(status !== "all" && { status }) },
  });

  // Vendors open a view page; customers keep opening the edit form until they get one too.
  const rowHref = (party: Party) =>
    `${doc.partiesHref}/${encodeURIComponent(party.id)}${kind === "ap" ? "" : "/edit"}`;

  const columns: Column<Party>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (party) => (
        <div className="min-w-0">
          <Link
            href={rowHref(party)}
            // Re-opening the record that is already open would refresh the route and drop its side panel.
            onClick={(event) => {
              if (pathname === rowHref(party)) event.preventDefault();
            }}
            className="flex items-center gap-2 text-left font-medium text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
          >
            {party.name}
            <ActiveBadge status={party.status} />
          </Link>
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
          {t("termsDays", { days: party.paymentTermsDays ?? 0 })}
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
            { label: tc("edit"), icon: PencilSquareIcon, onClick: () => router.push(`${doc.partiesHref}/${encodeURIComponent(party.id)}/edit`) },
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

  // Vendors open their detail in a side panel by intercepting `/vendors/[id]`, and that pattern also
  // matches `/vendors/new`. A plain anchor loads the page normally and skips the interception.
  const CreateLink = kind === "ap" ? "a" : Link;
  const createButton = (
    <CreateLink href={`${doc.partiesHref}/new`} className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t(`create.${noun}`)}
    </CreateLink>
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
        // The row whose detail is open in the side panel.
        rowClassName={(party) => (pathname === rowHref(party) ? "bg-brand-50/60 dark:bg-brand-500/10" : undefined)}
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

      <ArchiveDialog kind={kind} party={archiving} onClose={() => setArchiving(null)} />
    </PageContainer>
  );
}

export function ArchiveDialog({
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
