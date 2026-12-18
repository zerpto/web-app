"use client";

// `/dummy/inventory/items`: the sample items with what they sell and cost, and what is in stock.

import { ListBulletIcon, PlusIcon } from "@heroicons/react/20/solid";
import {
  DocumentDuplicateIcon,
  EyeIcon,
  PencilSquareIcon,
  PhotoIcon,
} from "@heroicons/react/16/solid";
import { CubeIcon } from "@heroicons/react/24/outline";
import { RowMenu } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable, type SortItem } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextLink } from "@/components/ui/text-link";
import { useFormatMoney } from "@/lib/format";
import { PATH, VENDOR, ITEMS_PATH } from "./dummy-data";
import { FigureCard, FigureCards } from "./figure-card";
import { useArchiveItem } from "./item-archive";
import { type StockFigures, stockFigures } from "./item-stock";
import { CATEGORIES, type SampleItem } from "./items-data";
import { useItems } from "./items-store";
import { matchesQuery, staticList } from "./line-table";
import { StockBadge } from "./stock-badge";

const LIST = `${ITEMS_PATH}`;
const itemHref = (sku: string) => `${LIST}/${encodeURIComponent(sku)}`;

type Row = { item: SampleItem; stock: StockFigures };

const FILTERS = ["all", "goods", "service", "low", "archived"] as const;
type Filter = (typeof FILTERS)[number];

const isLow = ({ item, stock }: Row) =>
  item.status === "active" && (stock.state === "low" || stock.state === "short");

function inFilter(row: Row, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "low") return isLow(row);
  if (filter === "archived") return row.item.status === "archived";
  return row.item.status === "active" && row.item.type === filter;
}

const price = (value: string) => new Decimal(value || 0);

const COMPARE: Record<string, (a: Row, b: Row) => number> = {
  name: (a, b) => a.item.name.localeCompare(b.item.name),
  sku: (a, b) => a.item.sku.localeCompare(b.item.sku),
  salesPrice: (a, b) => price(a.item.salesPrice).comparedTo(price(b.item.salesPrice)),
  purchasePrice: (a, b) => price(a.item.purchasePrice).comparedTo(price(b.item.purchasePrice)),
  onHand: (a, b) => a.stock.onHand.comparedTo(b.stock.onHand),
};

export function ItemList() {
  const t = useTranslations("dummy.itemList");
  const tf = useTranslations("dummy.itemForm");
  const tp = useTranslations("dummy.po");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const items = useItems();
  const { menuFor, dialog } = useArchiveItem();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState<SortItem[]>([]);

  const all = useMemo<Row[]>(
    () => items.map((item) => ({ item, stock: stockFigures(item) })),
    [items],
  );
  const categoryName = (c: string) => (c ? tf(`categories.${c}` as Parameters<typeof tf>[0]) : "—");
  const money = (value: Decimal | string) => formatMoney(value.toString(), VENDOR.currency);
  const amount = (value: string) => (value ? money(value) : "—");
  const onHand = ({ item, stock }: Row) =>
    item.isStocked && item.type === "goods" ? format.number(stock.onHand.toNumber()) : "—";
  const status = (item: SampleItem) => (
    <Badge tone={item.status === "active" ? "success" : "neutral"} dot>
      {t(`status.${item.status}`)}
    </Badge>
  );

  const rows = all
    .filter(
      (row) =>
        inFilter(row, filter) &&
        (category === "all" || row.item.category === category) &&
        matchesQuery(query, row.item.name, row.item.sku, row.item.barcode),
    )
    .sort((a, b) => {
      for (const { id, direction } of sort) {
        const result = COMPARE[id](a, b);
        if (result !== 0) return direction === "asc" ? result : -result;
      }
      return 0;
    });

  const value = all.reduce((total, row) => total.plus(row.stock.value), new Decimal(0));
  const short = all.filter((row) => isLow(row) && row.stock.state === "short").length;
  const low = all.filter(isLow).length - short;

  const columns: Column<Row>[] = [
    {
      id: "name",
      header: t("cols.name"),
      frozen: true,
      sortable: true,
      cell: (row) => (
        <>
          <span className="flex items-center gap-2">
            <span className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-[5px] bg-zinc-100 dark:bg-white/10">
              {row.item.picture ? (
                <Image src={row.item.picture} alt="" width={20} height={20} unoptimized />
              ) : (
                <PhotoIcon aria-hidden="true" className="size-3 text-zinc-400" />
              )}
            </span>
            <TextLink
              href={itemHref(row.item.sku)}
              className="block max-w-44 truncate font-medium text-zinc-900 sm:max-w-72 dark:text-white"
            >
              {row.item.name}
            </TextLink>
          </span>
          <span className="mt-1 flex flex-col items-start gap-1 text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>
              <span className="font-mono">{row.item.sku}</span> · {categoryName(row.item.category)}
            </span>
            <span>
              {amount(row.item.salesPrice)} / {row.item.unit}
            </span>
            {row.stock.state && <StockBadge state={row.stock.state} />}
            {row.item.status === "archived" && status(row.item)}
          </span>
        </>
      ),
    },
    {
      id: "sku",
      header: t("cols.sku"),
      sortable: true,
      hideBelow: "lg",
      cell: ({ item }) => <span className="font-mono text-xs">{item.sku}</span>,
    },
    {
      id: "type",
      header: t("cols.type"),
      hideBelow: "xl",
      cell: ({ item }) => tf(item.type),
    },
    {
      id: "category",
      header: t("cols.category"),
      hideBelow: "xl",
      cell: ({ item }) => categoryName(item.category),
    },
    { id: "unit", header: t("cols.unit"), hideBelow: "xl", cell: ({ item }) => item.unit },
    {
      id: "salesPrice",
      header: t("cols.salesPrice"),
      align: "right",
      sortable: true,
      hideBelow: "lg",
      cell: ({ item }) => amount(item.salesPrice),
    },
    {
      id: "purchasePrice",
      header: t("cols.purchasePrice"),
      align: "right",
      sortable: true,
      hideBelow: "xl",
      cell: ({ item }) => amount(item.purchasePrice),
    },
    {
      id: "onHand",
      header: t("cols.onHand"),
      align: "right",
      sortable: true,
      cell: (row) => (
        <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
          {onHand(row)}
        </span>
      ),
    },
    {
      id: "state",
      header: t("cols.stock"),
      hideBelow: "lg",
      cell: ({ stock }) => (stock.state ? <StockBadge state={stock.state} /> : "—"),
    },
    {
      id: "status",
      header: t("cols.status"),
      hideBelow: "lg",
      cell: ({ item }) => status(item),
    },
    {
      id: "menu",
      header: t("actions"),
      srOnly: true,
      narrow: true,
      cell: ({ item }) => (
        <RowMenu
          label={t("actions")}
          items={[
            { label: t("view"), icon: EyeIcon, onClick: () => router.push(itemHref(item.sku)) },
            {
              label: t("edit"),
              icon: PencilSquareIcon,
              onClick: () => router.push(`${itemHref(item.sku)}/edit`),
            },
            {
              label: t("duplicate"),
              icon: DocumentDuplicateIcon,
              onClick: () => router.push(`${LIST}/new?from=${encodeURIComponent(item.sku)}`),
            },
            ...menuFor(item),
          ]}
        />
      ),
    },
  ];

  const figures: [label: string, value: string, danger?: boolean][] = [
    [t("figures.value"), money(value)],
    [t("figures.low"), format.number(low)],
    [t("figures.short"), format.number(short), short > 0],
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={CubeIcon}
        title={t("title")}
        badge={<Badge>{tp("sampleData")}</Badge>}
        crumbs={[{ label: tp("crumb"), href: PATH }, { label: tf("crumb") }]}
        actions={
          <TextLink href={`${LIST}/new`} variant="primary">
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("new")}
          </TextLink>
        }
      />
      {/* One card per sum above the table; the table itself stays full width. */}
      <FigureCards>
        {figures.map(([label, figure, danger]) => (
          <FigureCard key={label} label={label} value={figure} danger={danger} />
        ))}
      </FigureCards>
      <Section>
        <DataTable
          list={staticList(rows)}
          columns={columns}
          rowKey={(row) => row.item.sku}
          empty={<EmptyState icon={ListBulletIcon} title={t("empty")} />}
          filtered={query.trim() !== "" || filter !== "all" || category !== "all"}
          isSearchable
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={t("search")}
          filters={
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                label={t("filter")}
                size="sm"
                value={filter}
                onChange={setFilter}
                options={FILTERS.map((option) => ({
                  value: option,
                  label: `${t(`filters.${option}`)} · ${all.filter((row) => inFilter(row, option)).length}`,
                }))}
              />
              <div className="w-44">
                <SelectField
                  size="sm"
                  label={t("cols.category")}
                  value={category}
                  onChange={setCategory}
                  options={[
                    { value: "all", label: t("allCategories") },
                    ...CATEGORIES.map((c) => ({ value: c, label: categoryName(c) })),
                  ]}
                />
              </div>
            </div>
          }
          sort={sort}
          onSortChange={setSort}
        />
      </Section>
      {dialog}
    </PageContainer>
  );
}
