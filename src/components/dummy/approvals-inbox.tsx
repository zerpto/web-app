"use client";

// `/dummy/approvals`: requests waiting for the signed-in approver, waiting for others, and decided.
// A row opens the request in a review dialog; `?review=<id>` opens it from a link. Decisions are
// kept on the page only: the dummy saves nothing.

import {
  BanknotesIcon,
  CheckBadgeIcon,
  CheckCircleIcon,
  ReceiptPercentIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import { Badge, DocFigure, docLabel, Initials } from "@zerpto/ui";
import { useFormatter, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextLink } from "@/components/ui/text-link";
import { useFormatMoney } from "@/lib/format";
import {
  APPROVALS,
  type ApprovalKind,
  type ApprovalRequest,
  isMine,
  ME,
  NOW,
} from "./approvals-data";
import { PATH } from "./dummy-data";
import { CURRENCY } from "./sales/sales-data";

type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const KIND_ICON: Record<ApprovalKind, Icon> = {
  purchaseOrder: ShoppingCartIcon,
  bill: ReceiptPercentIcon,
  vendorPayment: BanknotesIcon,
  salesOrder: ShoppingBagIcon,
};

const TABS = ["mine", "others", "decided"] as const;
type Tab = (typeof TABS)[number];

type Decision = { status: "approved" | "rejected"; comment: string; at: string };

const tabOf = (request: ApprovalRequest): Tab =>
  request.status !== "pending" ? "decided" : isMine(request) ? "mine" : "others";

const staticList = <T,>(rows: T[]) => ({
  rows,
  isPending: false,
  isError: false,
  error: null,
  refetch: () => {},
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: () => {},
});

function useReason() {
  const t = useTranslations("dummy.approvals.reasons");
  const formatMoney = useFormatMoney();
  return (request: ApprovalRequest) => {
    const values = request.values;
    switch (request.reason) {
      case "poOverLimit":
      case "paymentOverLimit":
        return t(request.reason, { limit: formatMoney(values.limit, CURRENCY) });
      case "billOutsideTolerance":
        return t(request.reason, { difference: values.difference, tolerance: values.tolerance });
      case "discountOverLimit":
        return t(request.reason, { discount: values.discount, limit: values.limit });
    }
  };
}

export function ApprovalsInbox() {
  const t = useTranslations("dummy.approvals");
  const tp = useTranslations("dummy.po");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const reason = useReason();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  const requests = APPROVALS.map((request): ApprovalRequest => {
    const decision = decisions[request.id];
    return decision
      ? { ...request, status: decision.status, decidedAt: decision.at, comment: decision.comment }
      : request;
  });
  const counts = Object.fromEntries(
    TABS.map((tab) => [tab, requests.filter((request) => tabOf(request) === tab).length]),
  ) as Record<Tab, number>;

  const asked = params.get("tab") as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : "mine";
  const reviewing = requests.find((request) => request.id === params.get("review"));

  function setParams(next: { tab?: Tab; review?: string | null }) {
    const query = new URLSearchParams(params.toString());
    if (next.tab) {
      if (next.tab === "mine") query.delete("tab");
      else query.set("tab", next.tab);
    }
    if (next.review !== undefined) {
      if (next.review) query.set("review", next.review);
      else query.delete("review");
    }
    const search = query.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }

  function decide(request: ApprovalRequest, status: Decision["status"], comment: string) {
    setDecisions((all) => ({
      ...all,
      [request.id]: { status, comment, at: NOW },
    }));
    toast.success(
      t(status === "approved" ? "approvedToast" : "rejectedToast", { number: request.number }),
    );
    setParams({ review: null });
  }

  const ago = (iso: string) => format.relativeTime(new Date(iso), new Date(NOW));
  const rows = requests
    .filter((request) => tabOf(request) === tab)
    .sort((a, b) =>
      tab === "decided"
        ? (b.decidedAt ?? "").localeCompare(a.decidedAt ?? "")
        : a.requestedAt.localeCompare(b.requestedAt),
    );

  const columns: Column<ApprovalRequest>[] = [
    {
      id: "document",
      header: t("cols.document"),
      frozen: true,
      cell: (request) => {
        const KindIcon = KIND_ICON[request.kind];
        return (
          <>
            <button
              type="button"
              onClick={() => setParams({ review: request.id })}
              className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 flex items-center gap-2 font-mono font-medium text-zinc-900 focus-visible:outline-2 dark:text-white"
            >
              <KindIcon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
              {request.number}
            </button>
            <span className="mt-0.5 block text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
              {t(`kinds.${request.kind}`)} · {request.party} ·{" "}
              {formatMoney(request.amount, CURRENCY)}
            </span>
          </>
        );
      },
    },
    {
      id: "kind",
      header: t("cols.kind"),
      hideBelow: "lg",
      cell: (request) => t(`kinds.${request.kind}`),
    },
    {
      id: "party",
      header: t("cols.party"),
      hideBelow: "lg",
      cell: (request) => <span className="block max-w-56 truncate">{request.party}</span>,
    },
    {
      id: "amount",
      header: t("cols.amount"),
      align: "right",
      hideBelow: "lg",
      cell: (request) => (
        <span className="font-medium tabular-nums">{formatMoney(request.amount, CURRENCY)}</span>
      ),
    },
    {
      id: "reason",
      header: t("cols.reason"),
      hideBelow: "xl",
      cell: (request) => <span className="block max-w-72 truncate">{reason(request)}</span>,
    },
    {
      id: "requestedBy",
      header: t("cols.requestedBy"),
      hideBelow: "md",
      cell: (request) => request.requestedBy.name,
    },
    ...(tab === "decided"
      ? [
          {
            id: "outcome",
            header: t("cols.outcome"),
            cell: (request: ApprovalRequest) => (
              <Badge dot tone={request.status === "approved" ? "success" : "warning"}>
                {t(`statuses.${request.status}`)}
              </Badge>
            ),
          },
          {
            id: "decided",
            header: t("cols.decided"),
            hideBelow: "md" as const,
            cell: (request: ApprovalRequest) => (request.decidedAt ? ago(request.decidedAt) : "—"),
          },
        ]
      : [
          {
            id: "waiting",
            header: t("cols.waiting"),
            cell: (request: ApprovalRequest) => ago(request.requestedAt),
          },
          ...(tab === "others"
            ? [
                {
                  id: "approver",
                  header: t("cols.approver"),
                  hideBelow: "md" as const,
                  cell: (request: ApprovalRequest) => request.approver.name,
                },
              ]
            : []),
          {
            id: "action",
            header: t("cols.action"),
            srOnly: true,
            narrow: true,
            cell: (request: ApprovalRequest) => (
              <Button
                size="sm"
                variant={tab === "mine" ? "primary" : "secondary"}
                onClick={() => setParams({ review: request.id })}
              >
                {t(tab === "mine" ? "review" : "view")}
              </Button>
            ),
          },
        ]),
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={CheckBadgeIcon}
        title={t("title")}
        description={t("description", { name: ME.name, title: ME.title })}
        badge={<Badge>{tp("sampleData")}</Badge>}
        crumbs={[{ label: tp("crumb"), href: PATH }, { label: t("title") }]}
        actions={
          <SegmentedControl
            label={t("title")}
            size="sm"
            value={tab}
            onChange={(next) => setParams({ tab: next })}
            options={TABS.map((value) => ({
              value,
              label: t(`tabs.${value}`),
              badge: counts[value] ? String(counts[value]) : undefined,
            }))}
          />
        }
      />
      <Section>
        <DataTable
          list={staticList(rows)}
          columns={columns}
          rowKey={(request) => request.id}
          empty={
            <p className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-500 dark:text-zinc-400">
              <CheckCircleIcon className="text-accent-600 size-5" />
              {t(`empty.${tab}`)}
            </p>
          }
        />
      </Section>
      {reviewing && (
        <ReviewDialog
          key={reviewing.id}
          request={reviewing}
          onClose={() => setParams({ review: null })}
          onDecide={(status, comment) => decide(reviewing, status, comment)}
        />
      )}
    </PageContainer>
  );
}

function ReviewDialog({
  request,
  onClose,
  onDecide,
}: {
  request: ApprovalRequest;
  onClose: () => void;
  onDecide: (status: Decision["status"], comment: string) => void;
}) {
  const t = useTranslations("dummy.approvals");
  const tc = useTranslations("common");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const reason = useReason();
  const [rejecting, setRejecting] = useState(false);
  const [comment, setComment] = useState("");
  const [error, setError] = useState(false);
  const canDecide = request.status === "pending" && isMine(request);
  const at = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  function reject() {
    if (!rejecting) return setRejecting(true);
    if (!comment.trim()) return setError(true);
    onDecide("rejected", comment.trim());
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      icon={KIND_ICON[request.kind]}
      tone={rejecting ? "danger" : "brand"}
      title={t("dialog.title", { kind: t(`kinds.${request.kind}`), number: request.number })}
      description={request.party}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <DocFigure label={t("cols.amount")} value={formatMoney(request.amount, CURRENCY)} />
          <div className="flex flex-wrap items-center gap-2">
            {request.step && <Badge tone="brand">{t("dialog.step", request.step)}</Badge>}
            {request.status === "pending" ? (
              <Badge dot tone="brand">
                {isMine(request)
                  ? t("dialog.waitingForYou")
                  : t("dialog.waitingFor", { name: request.approver.name })}
              </Badge>
            ) : (
              <Badge dot tone={request.status === "approved" ? "success" : "warning"}>
                {t(`statuses.${request.status}`)}
              </Badge>
            )}
          </div>
        </div>

        <div className="bg-brand-50 text-brand-900 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-100 dark:ring-brand-500/30 rounded-lg px-3 py-2.5 text-[13px] ring-1 ring-inset">
          <p className={docLabel}>{t("dialog.why")}</p>
          <p className="mt-0.5">{reason(request)}</p>
        </div>

        <div className="flex gap-3">
          <Initials name={request.requestedBy.name} className="size-8 text-xs" />
          <div className="min-w-0 text-[13px]">
            <p className="text-zinc-900 dark:text-white">
              <span className="font-medium">{request.requestedBy.name}</span>{" "}
              <span className="text-zinc-500 dark:text-zinc-400">
                · {request.requestedBy.title} · {at(request.requestedAt)}
              </span>
            </p>
            {request.note && (
              <p className="mt-1 text-zinc-600 dark:text-zinc-300">“{request.note}”</p>
            )}
          </div>
        </div>

        {request.lines && (
          <div>
            <p className={docLabel}>{t("dialog.lines")}</p>
            <table className="mt-1.5 w-full text-[13px]">
              <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
                {request.lines.map((line) => (
                  <tr key={line.description}>
                    <td className="py-1.5 pr-3 text-zinc-700 dark:text-zinc-200">
                      {line.description}
                    </td>
                    <td className="py-1.5 pr-3 text-right whitespace-nowrap text-zinc-500 tabular-nums dark:text-zinc-400">
                      {line.qty && line.price
                        ? `${line.qty} × ${formatMoney(line.price, CURRENCY)}`
                        : ""}
                    </td>
                    <td className="py-1.5 text-right font-medium whitespace-nowrap tabular-nums">
                      {formatMoney(line.amount, CURRENCY)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {(request.href || request.related?.length) && (
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            {request.href && (
              <TextLink href={request.href} className="font-medium">
                {t("dialog.open", { number: request.number })}
              </TextLink>
            )}
            {request.related?.map((doc) =>
              doc.href ? (
                <TextLink
                  key={doc.number}
                  href={doc.href}
                  className="text-zinc-500 dark:text-zinc-400"
                >
                  {t("dialog.related", { number: doc.number })}
                </TextLink>
              ) : null,
            )}
          </p>
        )}
        {!request.href && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("dialog.noPage")}</p>
        )}

        {request.status !== "pending" && (
          <div className="border-t border-zinc-100 pt-4 text-[13px] dark:border-white/5">
            <p className="text-zinc-900 dark:text-white">
              {t(request.status === "approved" ? "dialog.approvedBy" : "dialog.rejectedBy", {
                name: request.approver.name,
                at: request.decidedAt ? at(request.decidedAt) : "",
              })}
            </p>
            {request.comment && (
              <p className="mt-1 text-zinc-600 dark:text-zinc-300">“{request.comment}”</p>
            )}
          </div>
        )}

        {canDecide && (
          <TextAreaField
            label={rejecting ? t("dialog.reason") : t("dialog.comment")}
            placeholder={rejecting ? t("dialog.reasonPlaceholder") : t("dialog.commentPlaceholder")}
            value={comment}
            error={error ? t("dialog.reasonRequired") : undefined}
            onChange={(event) => {
              setComment(event.target.value);
              setError(false);
            }}
          />
        )}

        <DialogActions>
          {canDecide ? (
            <>
              {rejecting ? (
                <Button variant="secondary" onClick={() => setRejecting(false)}>
                  {tc("back")}
                </Button>
              ) : (
                <Button variant="secondary" onClick={onClose}>
                  {t("dialog.later")}
                </Button>
              )}
              <Button variant={rejecting ? "danger" : "secondary"} onClick={reject}>
                <XCircleIcon aria-hidden="true" className="size-4" />
                {t(rejecting ? "dialog.confirmReject" : "reject")}
              </Button>
              {!rejecting && (
                <Button onClick={() => onDecide("approved", comment.trim())}>
                  <CheckCircleIcon aria-hidden="true" className="size-4" />
                  {t("approve")}
                </Button>
              )}
            </>
          ) : (
            <Button variant="secondary" onClick={onClose}>
              {tc("close")}
            </Button>
          )}
        </DialogActions>
      </div>
    </Dialog>
  );
}
