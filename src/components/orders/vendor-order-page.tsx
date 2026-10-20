"use client";

import { useTranslations } from "next-intl";
import { useNavIcon } from "@/components/app/use-nav-icon";
import { useParty } from "@/components/finance/lookups";
import { VendorInfo } from "@/components/finance/vendor-info";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { DetailSection, detailStyles } from "@/components/ui/detail";
import { QueryError } from "@/components/ui/page";
import { DOCS } from "@/lib/finance";
import { OrderForm } from "./order-form";

/**
 * /purchases/vendors/[id]/orders: the regular new purchase order form, for one vendor. The vendor
 * is locked, and everything known about them sits above the form.
 */
export function VendorOrderPage({ vendorId }: { vendorId: string }) {
  const t = useTranslations("parties");
  const tv = useTranslations("parties.vendorPage");
  const navIcon = useNavIcon();
  const query = useParty("ap", vendorId);
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;

  if (query.isPending) return <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />;
  if (query.isError) {
    return (
      <div className={detailStyles.stack}>
        <BackLink href={DOCS.ap.partiesHref}>{t("title.vendor")}</BackLink>
        <DetailSection>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </DetailSection>
      </div>
    );
  }

  const vendor = query.data;
  const header = (
    <>
      <BackLink href={`${vendorHref}?tab=orders`}>{tv("backToVendor", { name: vendor.name })}</BackLink>
      <div>
        <h1 className={`flex items-center gap-2 ${detailStyles.title}`}>
          {navIcon && <navIcon.icon aria-hidden="true" className="size-5 shrink-0 text-brand-600 dark:text-brand-400" />}
          <span className="min-w-0">{tv("newOrderFor", { name: vendor.name })}</span>
        </h1>
        <p className={detailStyles.subtitle}>{tv("newOrderBody")}</p>
      </div>
      <VendorInfo vendor={vendor} />
    </>
  );

  if (vendor.status === "archived") {
    return (
      <div className={detailStyles.stack}>
        {header}
        <Alert tone="info">{tv("archivedVendor")}</Alert>
      </div>
    );
  }

  return (
    <OrderForm
      kind="purchase_order"
      presetParty={vendorId}
      lockParty
      backHref={`${vendorHref}?tab=orders`}
      top={header}
    />
  );
}
