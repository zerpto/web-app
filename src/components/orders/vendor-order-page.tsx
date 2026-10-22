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
import { useOrder } from "@/lib/orders";
import { OrderDetail } from "./order-detail";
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

  if (query.isPending)
    return <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />;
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
      <BackLink href={`${vendorHref}?tab=orders`}>
        {tv("backToVendor", { name: vendor.name })}
      </BackLink>
      <div>
        <h1 className={`flex items-center gap-2 ${detailStyles.title}`}>
          {navIcon && (
            <navIcon.icon
              aria-hidden="true"
              className="text-brand-600 dark:text-brand-400 size-5 shrink-0"
            />
          )}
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
      savedHref={(orderId) => `${vendorHref}/orders/${encodeURIComponent(orderId)}`}
      top={header}
    />
  );
}

/**
 * /purchases/vendors/[id]/orders/[orderId]: the regular purchase order page, reached from a
 * vendor. Same content; the back link returns to the vendor's orders.
 */
export function VendorOrderDetail({ vendorId, orderId }: { vendorId: string; orderId: string }) {
  const tv = useTranslations("parties.vendorPage");
  const query = useParty("ap", vendorId);
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  return (
    <OrderDetail
      kind="purchase_order"
      id={orderId}
      backHref={`${vendorHref}?tab=orders`}
      backLabel={query.data ? tv("backToVendor", { name: query.data.name }) : undefined}
      editHref={`${vendorHref}/orders/${encodeURIComponent(orderId)}/edit`}
    />
  );
}

/**
 * /purchases/vendors/[id]/orders/[orderId]/edit: the new-order page in edit mode. The vendor is
 * locked and shown above the form; save and Cancel return to the order under the vendor.
 */
export function VendorOrderEdit({ vendorId, orderId }: { vendorId: string; orderId: string }) {
  const t = useTranslations("parties");
  const tv = useTranslations("parties.vendorPage");
  const to = useTranslations("orders");
  const navIcon = useNavIcon();
  const query = useParty("ap", vendorId);
  const order = useOrder("purchase_order", orderId);
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const orderHref = (id: string) => `${vendorHref}/orders/${encodeURIComponent(id)}`;

  if (query.isPending)
    return <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />;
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
  const number = order.data?.number;
  const header = (
    <>
      <BackLink href={orderHref(orderId)}>
        {number ?? tv("backToVendor", { name: vendor.name })}
      </BackLink>
      <div>
        <h1 className={`flex items-center gap-2 ${detailStyles.title}`}>
          {navIcon && (
            <navIcon.icon
              aria-hidden="true"
              className="text-brand-600 dark:text-brand-400 size-5 shrink-0"
            />
          )}
          <span className="min-w-0">
            {number ? to("editTitle.purchase_order", { number }) : vendor.name}
          </span>
        </h1>
        <p className={detailStyles.subtitle}>{tv("newOrderFor", { name: vendor.name })}</p>
      </div>
      <VendorInfo vendor={vendor} />
    </>
  );

  return (
    <OrderForm
      kind="purchase_order"
      orderId={orderId}
      presetParty={vendorId}
      lockParty
      orderHref={orderHref}
      top={header}
    />
  );
}
