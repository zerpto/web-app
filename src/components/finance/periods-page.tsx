"use client";

import type { Period } from "@zerpto/sdk";
import { CalendarDaysIcon, LockClosedIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { closePeriod } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useTenantTimezone } from "@/lib/finance";
import { today, useFormatDay, dayKey } from "@/lib/format";
import { PeriodBadge } from "./status-badges";

/** /v1/gl/periods: list and close accounting periods. */
export function PeriodsPage() {
  const t = useTranslations("periods");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const format = useFormatter();
  const { timeZone } = useTenantTimezone();
  const formatDay = useFormatDay();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const list = useCursorList("/v1/gl/periods", { limit: 100 });
  const [closing, setClosing] = useState<Period | null>(null);
  const now = today();

  const columns: Column<Period>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (period) => (
        <span className="font-medium text-zinc-900 dark:text-white">{period.name}</span>
      ),
    },
    {
      id: "range",
      header: t("range"),
      hideBelow: "sm",
      cell: (period) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {formatDay(period.startDate)} – {formatDay(period.endDate)}
        </span>
      ),
    },
    {
      id: "current",
      header: t("current"),
      hideBelow: "md",
      cell: (period) =>
        dayKey(period.startDate) <= now && now <= dayKey(period.endDate) ? (
          <Badge tone="brand">{t("current")}</Badge>
        ) : null,
    },
    {
      id: "status",
      header: t("status"),
      cell: (period) => <PeriodBadge status={period.status} />,
    },
    {
      id: "closed-at",
      header: t("closedAtColumn"),
      hideBelow: "lg",
      cell: (period) =>
        period.closedAt ? (
          <span className="text-zinc-600 dark:text-zinc-300">
            {format.dateTime(period.closedAt, { dateStyle: "medium", timeZone })}
          </span>
        ) : null,
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (period) =>
        period.status === "open" && (
          <Button variant="secondary" size="sm" onClick={() => setClosing(period)}>
            <LockClosedIcon aria-hidden="true" className="size-4" />
            {t("close")}
          </Button>
        ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        crumbs={c.nav("/accounting/periods")}
      />
      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(period) => period.id}
            empty={
              <EmptyState icon={CalendarDaysIcon} title={t("empty")} description={t("emptyBody")} />
            }
          />
        </Section>
      </Section.Wrapper>
      <ConfirmDialog
        open={closing !== null}
        onClose={() => setClosing(null)}
        title={closing ? t("closeTitle", { name: closing.name }) : ""}
        description={
          closing
            ? t("closeBody", {
                start: formatDay(closing.startDate),
                end: formatDay(closing.endDate),
              })
            : ""
        }
        confirmLabel={t("closeSubmit")}
        onConfirm={async () => {
          if (!closing) return true;
          const result = await closePeriod(closing.id);
          if (!result.ok) {
            toast.error(errorMessage(result));
            return false;
          }
          await invalidateResource(queryClient, "/v1/gl/periods");
          toast.success(t("closed", { name: closing.name }));
          return true;
        }}
      />
    </PageContainer>
  );
}
