"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { BusinessPartner } from "@zerpto/sdk";
import { DetailMeta, DetailSection } from "@/components/ui/detail";
import { Badge } from "@/components/ui/badge";

/** Everything known about a vendor, as a compact full-width band: contact, tax ID, terms, address. */
export function VendorInfo({ vendor }: { vendor: BusinessPartner }) {
  const t = useTranslations("parties");
  const tv = useTranslations("parties.vendorPage");
  const tc = useTranslations("common");
  const ts = useTranslations("finance.recordStatus");
  const format = useFormatter();
  const address = vendor.address;
  const addressLines = [
    [address?.line1, address?.line2].filter(Boolean).join(", "),
    [address?.village, address?.subDistrict, address?.district].filter(Boolean).join(", "),
    [address?.province, address?.postalCode].filter(Boolean).join(" "),
    address?.country,
  ].filter(Boolean);

  return (
    <DetailSection>
      <dl className="grid gap-x-6 gap-y-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2 lg:grid-cols-5">
        <DetailMeta label={t("code")}>{vendor.code}</DetailMeta>
        <DetailMeta label={t("email")}>{vendor.email || "—"}</DetailMeta>
        <DetailMeta label={t("phone")}>{vendor.phone || "—"}</DetailMeta>
        <DetailMeta label={t("taxId")}>{vendor.taxId || "—"}</DetailMeta>
        <DetailMeta label={t("paymentTerms")}>
          {t("termsDays", { days: vendor.paymentTermsDays ?? 0 })}
        </DetailMeta>
        <DetailMeta label={t("address")} className="sm:col-span-2 lg:col-span-3">
          {addressLines.length > 0 ? (
            <span className="block space-y-0.5">
              {addressLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </span>
          ) : (
            "—"
          )}
        </DetailMeta>
        <DetailMeta label={tc("status")}>
          <Badge tone={vendor.status === "active" ? "success" : "neutral"}>
            {ts(vendor.status)}
          </Badge>
        </DetailMeta>
        {vendor.createdAt && (
          <DetailMeta label={tv("created")}>
            {format.dateTime(vendor.createdAt, { dateStyle: "medium" })}
          </DetailMeta>
        )}
      </dl>
    </DetailSection>
  );
}
