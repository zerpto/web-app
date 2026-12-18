"use client";

import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import {
  BanknotesIcon,
  BeakerIcon,
  CubeIcon,
  DocumentTextIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import type { BusinessPartner } from "@zerpto/sdk";
import clsx from "clsx";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { DataTable, type Column, type SortItem, type TableList } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlFlag, useUrlParam, useUrlSearch, useUrlSort } from "@/lib/use-url-state";
import { PhoneDemo } from "./phone-demo";

const columns: Column<BusinessPartner>[] = [
  {
    id: "name",
    header: "Name",
    sortable: true,
    cell: (v) => (
      <div>
        <p className="font-medium text-zinc-900 dark:text-white">{v.name}</p>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{v.code}</p>
      </div>
    ),
  },
  {
    id: "email",
    header: "Email",
    hideBelow: "md",
    sortable: true,
    cell: (v) => <span className="text-zinc-600 dark:text-zinc-300">{v.email ?? "—"}</span>,
  },
  {
    id: "phone",
    header: "Phone",
    hideBelow: "lg",
    sortable: true,
    cell: (v) => <span className="text-zinc-600 dark:text-zinc-300">{v.phone ?? "—"}</span>,
  },
];

function useSortedList(
  list: TableList<BusinessPartner>,
  sort: SortItem[],
): TableList<BusinessPartner> {
  const sortedRows = useMemo(() => {
    if (sort.length === 0) return list.rows;
    return [...list.rows].sort((a, b) => {
      for (const { id, direction } of sort) {
        const av = (a as unknown as Record<string, unknown>)[id] ?? "";
        const bv = (b as unknown as Record<string, unknown>)[id] ?? "";
        const cmp = String(av).localeCompare(String(bv));
        if (cmp !== 0) return direction === "asc" ? cmp : -cmp;
      }
      return 0;
    });
  }, [list.rows, sort]);
  return { ...list, rows: sortedRows };
}

const tabClass =
  "relative -mb-px inline-flex items-center gap-2 border-b-2 border-transparent px-1 py-2.5 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus:outline-none data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-brand-600 data-selected:border-brand-600 data-selected:text-zinc-900 dark:text-zinc-400 dark:hover:text-white dark:data-selected:border-brand-500 dark:data-selected:text-white";

function SectionTabs({ list }: { list: TableList<BusinessPartner> }) {
  const router = useRouter();
  const params = useSearchParams();
  const [sort, setSort] = useUrlSort("payments_sort");
  const sortedList = useSortedList(list, sort);

  const tabs = [
    {
      id: "overview",
      label: "Overview",
      icon: CubeIcon,
      panel: (
        <Section.Content className="space-y-4 text-sm text-zinc-600 dark:text-zinc-300">
          <p>
            Zerpto is a unified business operations platform designed for small and medium
            enterprises. It connects purchasing, sales, inventory, and finance into a single
            workflow so teams can move faster without losing visibility across the business.
          </p>
          <p>
            The platform is built around documents — purchase orders, invoices, payments, goods
            receipts — that flow from one team to the next. Each document is traceable back to its
            origin, making audits straightforward and reconciliation a matter of minutes rather than
            days.
          </p>
          <p>
            Vendors, customers, and items are shared across all modules. A vendor created in
            purchasing is immediately available in finance; an item defined in the catalog carries
            its cost and tax settings into every order line. There is no manual synchronisation
            between departments.
          </p>
          <p>
            Reports draw from the same live data as the transaction screens, so the numbers a
            manager sees in a dashboard match exactly what the accountant posted in the journal.
            Closing a period locks the entries without hiding them from view.
          </p>
        </Section.Content>
      ),
    },
    {
      id: "documents",
      label: "Documents",
      icon: DocumentTextIcon,
      panel: <Section.Content className="h-40" />,
    },
    {
      id: "payments",
      label: "Payments",
      icon: BanknotesIcon,
      panel: (
        <DataTable
          list={sortedList}
          columns={columns}
          rowKey={(v) => v.id}
          sort={sort}
          onSortChange={setSort}
          empty={
            <Section.Content className="py-10 text-sm text-zinc-500">
              No payments yet.
            </Section.Content>
          }
        />
      ),
    },
  ];

  const requested = params.get("tab");
  const selected = Math.max(
    0,
    tabs.findIndex((t) => t.id === requested),
  );

  function selectTab(index: number) {
    const next = new URLSearchParams(params.toString());
    next.set("tab", tabs[index].id);
    router.replace(`?${next.toString()}`, { scroll: false });
  }

  return (
    <Section>
      <TabGroup selectedIndex={selected} onChange={selectTab}>
        <TabList
          className={clsx(
            Section.Content.className,
            "flex gap-6 overflow-x-auto border-b border-zinc-200 py-0! dark:border-white/10",
          )}
        >
          {tabs.map(({ id, label, icon: Icon }) => (
            <Tab key={id} className={tabClass}>
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </Tab>
          ))}
        </TabList>
        <TabPanels>
          {tabs.map(({ id, panel }) => (
            <TabPanel key={id} className="focus:outline-none">
              {panel}
            </TabPanel>
          ))}
        </TabPanels>
      </TabGroup>
    </Section>
  );
}

const filterChip = (active: boolean) =>
  clsx(
    "inline-flex cursor-pointer items-center rounded-md px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-colors select-none",
    active
      ? "bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20"
      : "bg-zinc-100 text-zinc-600 ring-zinc-200 hover:bg-zinc-200 dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10 dark:hover:bg-white/10",
  );

export default function PlaygroundPage() {
  const [sort, setSort] = useUrlSort();
  const [query, setQuery] = useUrlSearch();
  const [hasEmail, setHasEmail] = useUrlFlag("has_email");
  const [hasPhone, setHasPhone] = useUrlFlag("has_phone");
  const [contact, setContact] = useUrlParam<"all" | "email" | "phone" | "both">("contact", "all", [
    "all",
    "email",
    "phone",
    "both",
  ]);
  const [status, setStatus] = useUrlParam<"all" | "active" | "inactive">("status", "all", [
    "all",
    "active",
    "inactive",
  ]);
  const q = useDebouncedValue(query.trim());

  const list = useCursorList("/v1/vendors", { limit: 25, filters: { ...(q && { q }) } });

  const filteredList = useMemo(() => {
    const filtered = list.rows.filter((v) => {
      if (hasEmail && !v.email) return false;
      if (hasPhone && !v.phone) return false;
      if (contact === "email" && !v.email) return false;
      if (contact === "phone" && !v.phone) return false;
      if (contact === "both" && (!v.email || !v.phone)) return false;
      return true;
    });
    return { ...list, rows: filtered };
  }, [list, hasEmail, hasPhone, contact]);

  const sortedList = useSortedList(filteredList, sort);
  const isFiltered = !!q || hasEmail || hasPhone || contact !== "all";

  return (
    <PageContainer>
      <PageHeader
        title="Playground"
        icon={BeakerIcon}
        description="A sandbox for testing and experimenting with Zerpto's features and components."
        actions={
          <Button>
            <PlusIcon className="size-4" />
            New vendor
          </Button>
        }
      />

      <Section.Wrapper>
        <Section
          title="Vendor directory"
          // subtitle="All registered vendors and their contact details."
        >
          <Section.Content>hello</Section.Content>
        </Section>

        <Section title="Phone field" subtitle="Country code picker; a leading 0 is refused.">
          <Section.Content>
            <PhoneDemo />
          </Section.Content>
        </Section>

        <Section
        // title="Vendors"
        // subtitle="Active vendors registered in the system."
        >
          <DataTable
            list={sortedList}
            columns={columns}
            rowKey={(v) => v.id}
            sort={sort}
            onSortChange={setSort}
            filtered={isFiltered}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
            searchPlaceholder="Search vendors…"
            searchLabel="Search vendors"
            actions={
              <Button>
                <PlusIcon className="size-4" />
                New vendor
              </Button>
            }
            filters={
              <>
                <SegmentedControl
                  label="Status"
                  size="sm"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "all", label: "All" },
                    { value: "active", label: "Active" },
                    { value: "inactive", label: "Inactive" },
                  ]}
                />
                <SelectField
                  label="Contact"
                  size="sm"
                  value={contact}
                  onChange={setContact}
                  options={[
                    { value: "all", label: "Any contact" },
                    { value: "email", label: "Has email" },
                    { value: "phone", label: "Has phone" },
                    { value: "both", label: "Has email & phone" },
                  ]}
                />
                <button className={filterChip(hasEmail)} onClick={() => setHasEmail(!hasEmail)}>
                  Has email
                </button>
                <button className={filterChip(hasPhone)} onClick={() => setHasPhone(!hasPhone)}>
                  Has phone
                </button>
              </>
            }
            bulkAction={(selected, clear) => (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  alert(
                    `Deleting ${selected.length} vendor(s): ${selected.map((v) => v.name).join(", ")}`,
                  );
                  clear();
                }}
              >
                <TrashIcon className="size-4" />
                Delete
              </Button>
            )}
            empty={
              <Section.Content className="py-10 text-sm text-zinc-500">
                No vendors yet.
              </Section.Content>
            }
          />
        </Section>

        <Suspense>
          <SectionTabs list={list} />
        </Suspense>

        <Section>
          <Section.Content className="h-40" />
        </Section>

        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[1fr_2fr]">
          <Section.Left title="Left panel" subtitle="This is the left panel.">
            <Section.Left.Content>
              Zerpto is a unified business operations platform designed for small and medium
              enterprises. It connects purchasing, sales, inventory, and finance into a single
              workflow so teams can move faster without losing visibility across the business. The
              platform is built around documents — purchase orders, invoices, payments, goods
              receipts — that flow from one team to the next. Each document is traceable back to its
              origin, making audits straightforward and reconciliation a matter of minutes rather
              than days. Vendors, customers, and items are shared across all modules. A vendor
              created in purchasing is immediately available in finance; an item defined in the
              catalog carries its cost and tax settings into every order line. There is no manual
              synchronisation between departments. Reports draw from the same live data as the
              transaction screens, so the numbers a manager sees in a dashboard match exactly what
              the accountant posted in the journal. Closing a period locks the entries without
              hiding them from view.
            </Section.Left.Content>
          </Section.Left>
          <Section.Wrapper>
            <Section.Right title="Right panel" subtitle="This is the right panel.">
              <Section.Right.Content>right</Section.Right.Content>
            </Section.Right>

            <Section.Right title="Right panel" subtitle="This is the right panel.">
              <Section.Right.Content>right</Section.Right.Content>
            </Section.Right>

            <Section.Right title="Right panel" subtitle="This is the right panel.">
              <Section.Right.Content>right</Section.Right.Content>
            </Section.Right>
          </Section.Wrapper>
        </div>
      </Section.Wrapper>
    </PageContainer>
  );
}
