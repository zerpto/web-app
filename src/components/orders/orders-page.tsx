"use client";

import { ClipboardDocumentListIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PartyName } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { buttonStyles } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import {
  type AnyOrder,
  ORDERS,
  type OrderKind,
  type OrderStatus,
  orderDate,
  orderPartyId,
  orderSecondDate,
} from "@/lib/orders";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { OrderStatusBadge } from "./status-badges";

/** Quotations, sales orders and purchase orders share one list screen. */
export function OrdersPage({ kind }: { kind: OrderKind }) {
  const t = useTranslations("orders");
  const tc = useTranslations("common");
  const ts = useTranslations("orders.status");
  const config = ORDERS[kind];
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [status, setStatus] = useUrlParam<OrderStatus | "all">("status", "all", [
    "all",
    ...config.statuses,
  ]);
  const [party, setParty] = useUrlParam(config.party === "ar" ? "customer" : "vendor", "");
  const [query, setQuery] = useUrlSearch();
  const q = useDebouncedValue(query.trim());
  const partyFilter = config.party === "ar" ? "customerId" : "vendorId";

  const list = useCursorList(config.path, {
    filters: {
      ...(q && { q }),
      ...(status !== "all" && { status }),
      ...(party && { [partyFilter]: party }),
    } as never,
  });

  const columns: Column<AnyOrder>[] = [
    {
      id: "number",
      header: t(`number.${kind}`),
      cell: (order) => (
        <div className="min-w-0">
          <Link
            href={`${config.href}/${encodeURIComponent(order.id)}`}
            className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
          >
            {order.number}
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            <PartyName kind={config.party} id={orderPartyId(order)} />
          </p>
        </div>
      ),
    },
    {
      id: "date",
      header: t(`date.${kind}`),
      hideBelow: "lg",
      cell: (order) => formatDay(orderDate(order)),
    },
    {
      id: "second",
      header: t(`secondDate.${kind}`),
      hideBelow: "xl",
      cell: (order) => {
        const date = orderSecondDate(order);
        return date ? formatDay(date) : "—";
      },
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (order) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(order.total, order.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("statusLabel"),
      cell: (order) => <OrderStatusBadge status={order.status} />,
    },
  ];

  const createButton = (
    <Link
      href={`${config.href}/new${party ? `?${config.party === "ar" ? "customer" : "vendor"}=${party}` : ""}`}
      className={buttonStyles("primary")}
    >
      <PlusIcon aria-hidden="true" className="size-5" />
      {t(`create.${kind}`)}
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t(`title.${kind}`)}
        description={t(`description.${kind}`)}
        actions={createButton}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(order) => order.id}
            filtered={status !== "all" || Boolean(party) || Boolean(q)}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
            filters={
              <>
                <SegmentedControl
                  label={t("statusLabel")}
                  size="sm"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "all", label: tc("all") },
                    ...config.statuses.map((value) => ({ value, label: ts(value) })),
                  ]}
                />
                <div className="w-full sm:w-64">
                  <PartyField
                    kind={config.party}
                    value={party}
                    onChange={setParty}
                    label={t(`party.${kind}`)}
                    anyLabel={t(`anyParty.${config.party}`)}
                    compact
                  />
                </div>
              </>
            }
            empty={
              <EmptyState
                icon={ClipboardDocumentListIcon}
                title={t(`empty.${kind}`)}
                description={t(`emptyBody.${kind}`)}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
