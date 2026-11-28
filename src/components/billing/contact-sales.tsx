"use client";

import { ArrowRightIcon } from "@heroicons/react/20/solid";
import {
  ArrowsRightLeftIcon,
  BuildingOffice2Icon,
  ChatBubbleLeftRightIcon,
  EnvelopeIcon,
  LifebuoyIcon,
  PuzzlePieceIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { Section } from "@/components/ui/detail";
import { TextLink } from "@/components/ui/text-link";
import { hasSalesContact, salesMailto, salesWhatsApp, VOLUME_SEATS } from "@/lib/sales";

/** The email and WhatsApp links, prefilled with a short template (seat count when known). */
function useSalesLinks(seats?: number) {
  const t = useTranslations("billing.sales");
  return {
    email: salesMailto(t("mailSubject"), t("mailBody", { seats: seats ? String(seats) : "" })),
    whatsapp: salesWhatsApp(t("whatsappText")),
  };
}

function SalesButtons({ seats, className }: { seats?: number; className?: string }) {
  const t = useTranslations("billing.sales");
  const { email, whatsapp } = useSalesLinks(seats);
  if (!email) return null;
  return (
    <div className={clsx("flex flex-col gap-2 sm:flex-row", className)}>
      <TextLink href={email} variant="primary">
        <EnvelopeIcon aria-hidden="true" className="size-5" />
        {t("email")}
      </TextLink>
      {whatsapp && (
        <TextLink href={whatsapp} target="_blank" rel="noopener noreferrer" variant="secondary">
          <ChatBubbleLeftRightIcon aria-hidden="true" className="size-5" />
          {t("whatsapp")}
        </TextLink>
      )}
    </div>
  );
}

/**
 * Pricing page: the "Business" offer next to the trial and the seat price, for big teams that
 * want a volume quote and companies that need the ERP shaped around them. Spans the card grid.
 */
export function BusinessCard({ className }: { className?: string }) {
  const t = useTranslations("billing.sales");
  if (!hasSalesContact()) return null;

  const points = [
    {
      icon: UserGroupIcon,
      title: t("volumeTitle"),
      body: t("volumeBody", { seats: VOLUME_SEATS }),
    },
    { icon: PuzzlePieceIcon, title: t("customTitle"), body: t("customBody") },
    { icon: ArrowsRightLeftIcon, title: t("integrationTitle"), body: t("integrationBody") },
    { icon: LifebuoyIcon, title: t("supportTitle"), body: t("supportBody") },
  ];

  return (
    <div
      className={clsx(
        "relative isolate overflow-hidden rounded-2xl bg-zinc-900 p-5 text-white shadow-lg shadow-zinc-900/20 sm:p-6",
        "dark:bg-white/5 dark:shadow-none dark:ring-1 dark:ring-white/10",
        className,
      )}
    >
      {/* Decoration only: a soft brand glow and a faint grid fading out to the left. */}
      <div
        aria-hidden="true"
        className="bg-brand-600/40 absolute -top-24 -right-16 -z-10 size-80 rounded-full blur-3xl"
      />
      <svg
        aria-hidden="true"
        className="absolute inset-0 -z-10 size-full stroke-white/10"
        style={{ maskImage: "linear-gradient(to left, black, transparent 70%)" }}
      >
        <defs>
          <pattern id="business-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" strokeWidth="0" fill="url(#business-grid)" />
      </svg>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-10">
        <div>
          <p className="text-brand-300 inline-flex items-center gap-2 text-xs font-semibold tracking-wide uppercase">
            <BuildingOffice2Icon aria-hidden="true" className="size-4" />
            {t("eyebrow")}
          </p>
          <h3 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">{t("title")}</h3>
          <p className="mt-2 max-w-2xl text-sm text-zinc-300">{t("body")}</p>

          <ul className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {points.map((point) => (
              <li key={point.title} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <point.icon aria-hidden="true" className="text-brand-200 size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{point.title}</span>
                  <span className="block text-xs text-zinc-400">{point.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl bg-white/5 p-4 ring-1 ring-white/10 lg:w-64">
          <p className="text-2xl font-semibold tracking-tight">{t("price")}</p>
          <p className="mt-0.5 text-sm text-zinc-400">{t("priceNote")}</p>
          <SalesButtons className="mt-4 sm:flex-col [&>a]:w-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * Seat dialogs: once the count reaches `VOLUME_SEATS`, a nudge to ask for a volume quote before
 * paying list price for every seat.
 */
export function VolumeHint({ seats }: { seats: number }) {
  const t = useTranslations("billing.sales");
  const { email } = useSalesLinks(seats);
  if (!email || seats < VOLUME_SEATS) return null;
  return (
    <div className="bg-brand-50/70 ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-500/30 motion-safe:animate-fade-up flex items-start gap-3 rounded-xl p-3 text-sm ring-1 ring-inset">
      <UserGroupIcon
        aria-hidden="true"
        className="text-brand-600 dark:text-brand-400 mt-0.5 size-5 shrink-0"
      />
      <p className="flex-1 text-zinc-700 dark:text-zinc-300">
        {t("hint", { seats })}{" "}
        <TextLink
          href={email}
          className="font-semibold whitespace-nowrap text-zinc-900 dark:text-white"
        >
          {t("hintCta")}
          <ArrowRightIcon aria-hidden="true" className="ml-0.5 inline size-3.5" />
        </TextLink>
      </p>
    </div>
  );
}

/** Billing page: a slim full-bleed band pointing big teams and custom ERP work to sales. */
export function ContactSalesBand({ seats }: { seats?: number }) {
  const t = useTranslations("billing.sales");
  if (!hasSalesContact()) return null;
  return (
    <Section>
      <Section.Content className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-9 shrink-0 place-items-center rounded-xl ring-1">
            <BuildingOffice2Icon aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-zinc-900 dark:text-white">{t("bandTitle")}</p>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{t("bandBody")}</p>
          </div>
        </div>
        <SalesButtons seats={seats} className="shrink-0" />
      </Section.Content>
    </Section>
  );
}
