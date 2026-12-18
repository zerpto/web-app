"use client";

// The sample vendor on the shared party line (`PartyLine` in `@zerpto/ui`).

import { ArrowRightIcon } from "@heroicons/react/16/solid";
import { PartyLine } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { VENDOR, VENDORS_PATH } from "./dummy-data";
import { VENDOR_BY_CODE, vendorBalance } from "./vendor-records-data";
import { TODAY } from "./sales/sales-data";

/**
 * The vendor on one line: name (opens a profile card), code, contact, phone and email, plus a chip
 * when the vendor has anything overdue.
 */
export function VendorLine() {
  const t = useTranslations("dummy.po.vendor");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const money = (value: string) => formatMoney(value, VENDOR.currency);
  const overdue = Number(VENDOR.overdue) > 0;

  return (
    <PartyLine
      name={VENDOR.name}
      code={VENDOR.code}
      subtitle={`${VENDOR.code} · ${VENDOR.category}`}
      contact={VENDOR.contactPerson}
      phone={VENDOR.phone}
      email={VENDOR.email}
      facts={[
        { label: t("taxId"), value: VENDOR.taxId, mono: true },
        { label: t("terms"), value: t("termsDays", { days: VENDOR.paymentTermsDays }) },
        { label: t("address"), value: VENDOR.address },
      ]}
      stats={[
        { label: t("outstanding"), value: money(VENDOR.outstanding) },
        { label: t("overdue"), value: money(VENDOR.overdue), tone: "danger" },
        { label: t("openOrders"), value: VENDOR.openOrders },
        { label: t("lastPurchase"), value: formatDay(VENDOR.lastPurchase) },
      ]}
      alert={overdue ? t("overdueChip", { amount: money(VENDOR.overdue) }) : undefined}
      link={
        <TextLink href={vendorHref()} className="inline-flex items-center gap-1">
          {t("openPage")}
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </TextLink>
      }
    />
  );
}

/** Any sample vendor on one line; without `code`, the sample vendor. */
export function VendorPartyLine({ code = VENDOR.code }: { code?: string }) {
  const t = useTranslations("dummy.po.vendor");
  const formatMoney = useFormatMoney();
  const vendor = VENDOR_BY_CODE.get(code);
  if (code === VENDOR.code) return <VendorLine />;
  if (!vendor) return null;
  const balance = vendorBalance(code, TODAY);
  return (
    <PartyLine
      name={vendor.name}
      code={vendor.code}
      subtitle={`${vendor.code} · ${vendor.category}`}
      contact={vendor.contacts.find((c) => c.primary)?.name}
      phone={vendor.phone}
      email={vendor.email}
      facts={[
        { label: t("taxId"), value: vendor.taxId, mono: true },
        { label: t("terms"), value: t("termsDays", { days: vendor.paymentTermsDays }) },
      ]}
      stats={[
        {
          label: t("outstanding"),
          value: formatMoney(balance.outstanding.toString(), VENDOR.currency),
        },
      ]}
      link={
        <TextLink
          href={`${VENDORS_PATH}/${encodeURIComponent(code)}`}
          className="inline-flex items-center gap-1"
        >
          {t("openPage")}
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </TextLink>
      }
    />
  );
}

/** The sample vendor's own page. */
export const vendorHref = (tab?: string) =>
  `${VENDORS_PATH}/${encodeURIComponent(VENDOR.code)}${tab ? `?tab=${tab}` : ""}`;

/** A vendor's logo, small and square. Decorative: the name is always beside it. */
export function VendorLogo({ src }: { src: string }) {
  return <Image src={src} alt="" width={20} height={20} unoptimized className="rounded-[5px]" />;
}
