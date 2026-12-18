"use client";

// A sample document's history on the shared activity card (`ActivityCard` in `@zerpto/ui`): each
// event's sentence and changed fields in the reader's language. Times are the workspace's wall
// clock; the dummy has no API, so it uses the default zone (a real page reads it with
// `useTenantTimezone()`).

import {
  ArrowDownTrayIcon,
  ArrowPathIcon,
  BanknotesIcon,
  CheckBadgeIcon,
  EnvelopeIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PlusIcon,
  ReceiptPercentIcon,
  TruckIcon,
} from "@heroicons/react/16/solid";
import { ActivityCard, type ActivityEvent, type ActivityGroup } from "@zerpto/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { type AuditChange, type AuditEvent, type AuditKind, BY_ID, VENDOR } from "./dummy-data";
import { DocLink } from "./doc-page";

const GROUP: Record<AuditKind, ActivityGroup> = {
  created: "edits",
  receiptCreated: "edits",
  posted: "workflow",
  billCreated: "edits",
  billBooked: "workflow",
  paymentCreated: "edits",
  paymentApproved: "workflow",
  paymentBooked: "workflow",
  remittanceSent: "workflow",
  edited: "edits",
  submitted: "workflow",
  approved: "workflow",
  sent: "workflow",
  statusChanged: "workflow",
  receiptPosted: "documents",
  billPosted: "documents",
  paymentPosted: "documents",
};

const ICON: Record<AuditKind, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  created: PlusIcon,
  receiptCreated: PlusIcon,
  posted: ArrowDownTrayIcon,
  billCreated: PlusIcon,
  billBooked: ArrowDownTrayIcon,
  paymentCreated: PlusIcon,
  paymentApproved: CheckBadgeIcon,
  paymentBooked: ArrowDownTrayIcon,
  remittanceSent: EnvelopeIcon,
  edited: PencilSquareIcon,
  submitted: PaperAirplaneIcon,
  approved: CheckBadgeIcon,
  sent: EnvelopeIcon,
  statusChanged: ArrowPathIcon,
  receiptPosted: TruckIcon,
  billPosted: ReceiptPercentIcon,
  paymentPosted: BanknotesIcon,
};

/** A document's activity: the latest events on the page, the full log in a panel. */
export function RecentActivityCard({ events }: { events: AuditEvent[] }) {
  const t = useTranslations("dummy.audit");
  const ts = useTranslations("dummy");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const show = (change: AuditChange, value: string) =>
    change.type === "date"
      ? formatDay(value)
      : change.type === "money"
        ? formatMoney(value, VENDOR.currency)
        : /^\d+(\.\d+)?$/.test(value)
          ? format.number(Number(value))
          : value;

  const items: ActivityEvent[] = events.map((event) => {
    const linked = event.doc ? BY_ID.get(event.doc) : undefined;
    return {
      id: event.id,
      at: event.at,
      actor: event.actor,
      group: GROUP[event.kind],
      icon: ICON[event.kind],
      sentence: t.rich(`events.${event.kind}`, {
        doc: () =>
          linked ? <DocLink doc={linked} className="font-mono font-medium" /> : event.doc,
        detail: event.detail ?? "",
        status: () =>
          event.detail ? (
            <span className="font-medium text-zinc-900 dark:text-white">
              {ts(`statuses.${event.detail}` as Parameters<typeof ts>[0])}
            </span>
          ) : null,
        count: event.changes?.length ?? 0,
      }),
      changes: event.changes?.map((change) => ({
        key: `${change.field}-${change.item ?? ""}`,
        label: (
          <>
            {t(`fields.${change.field}`)}
            {change.item && <span className="ml-1 font-mono text-[11px]">{change.item}</span>}
          </>
        ),
        from: show(change, change.from),
        to: show(change, change.to),
      })),
    };
  });

  return <ActivityCard events={items} timeZone={DEFAULT_TIMEZONE} />;
}
