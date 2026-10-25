"use client";

import { useTranslations } from "next-intl";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { useParty } from "@/components/finance/lookups";
import { VendorInfo } from "@/components/finance/vendor-info";
import { Alert } from "@/components/ui/alert";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { useCrumbs } from "@/lib/breadcrumbs";
import { DOCS } from "@/lib/finance";
import { useOrder } from "@/lib/orders";
import { OrderDetail } from "./order-detail";
import { OrderForm } from "./order-form";

/**
 * /purchases/vendors/[id]/orders: the regular new purchase order form, for one vendor. The vendor
 * is locked, and everything known about them sits above the form.
 */
export function VendorOrderPage({ vendorId }: { vendorId: string }) {
  const tv = useTranslations("parties.vendorPage");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const query = useParty("ap", vendorId);
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: query.data?.name ?? "…", href: vendorHref },
    { label: tv("tabs.orders"), href: `${vendorHref}?tab=orders` },
    { label: tc("new") },
  ]);

  if (query.isPending)
    return <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />;
  if (query.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  const vendor = query.data;
  const header = (
    <>
      <PageHeader
        title={tv("newOrderFor", { name: vendor.name })}
        description={tv("newOrderBody")}
      />
      {/* <VendorInfo vendor={vendor} /> */}
    </>
  );

  if (vendor.status === "archived") {
    return (
      <PageContainer>
        {header}
        <Alert tone="info">{tv("archivedVendor")}</Alert>
      </PageContainer>
    );
  }

  return (
    <OrderForm
      kind="purchase_order"
      presetParty={vendorId}
      lockParty
      backHref={`${vendorHref}?tab=orders`}
      savedHref={(orderId) => `${vendorHref}/orders/${encodeURIComponent(orderId)}`}
      // top={header}
    />
  );
}

/**
 * /purchases/vendors/[id]/orders/[orderId]: the regular purchase order page, reached from a
 * vendor.
 */
export function VendorOrderDetail({ vendorId, orderId }: { vendorId: string; orderId: string }) {
  const c = useCrumbs();
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const vendor = useParty("ap", vendorId);
  const order = useOrder("purchase_order", orderId);
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: vendor.data?.name ?? "…", href: `${vendorHref}?tab=orders` },
    { label: order.data?.number ?? orderId },
  ]);
  return (
    <OrderDetail
      kind="purchase_order"
      id={orderId}
      editHref={`${vendorHref}/orders/${encodeURIComponent(orderId)}/edit`}
    />
  );
}

/**
 * /purchases/vendors/[id]/orders/[orderId]/edit: the new-order page in edit mode. The vendor is
 * locked and shown above the form; save and Cancel return to the order under the vendor.
 */
export function VendorOrderEdit({ vendorId, orderId }: { vendorId: string; orderId: string }) {
  const tv = useTranslations("parties.vendorPage");
  const to = useTranslations("orders");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const query = useParty("ap", vendorId);
  const order = useOrder("purchase_order", orderId);
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const orderHref = (id: string) => `${vendorHref}/orders/${encodeURIComponent(id)}`;
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: query.data?.name ?? "…", href: vendorHref },
    { label: tv("tabs.orders"), href: `${vendorHref}?tab=orders` },
    { label: order.data?.number ?? orderId, href: orderHref(orderId) },
    { label: tc("edit") },
  ]);

  if (query.isPending)
    return <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />;
  if (query.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  const vendor = query.data;
  const number = order.data?.number;
  const header = (
    <>
      <PageHeader
        title={number ? to("editTitle.purchase_order", { number }) : vendor.name}
        description={tv("newOrderFor", { name: vendor.name })}
      />
      {/* <VendorInfo vendor={vendor} /> */}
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
