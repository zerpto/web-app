"use client";

// What the edit page of a document shows once it is no longer a draft, and what a new form
// nested under a source shows when that source cannot have a next document.

import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { PageContainer, PageHeader } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";

export function OrderNotDraft({
  number,
  href,
  message,
  open,
  title,
  children,
}: {
  number: string;
  href: string;
  /** For other documents than orders. */
  message?: string;
  open?: string;
  /** Replaces "can't be edited": for a source that cannot start a new document. */
  title?: string;
  /** Shown under the explanation: the document's flow bar and party line. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("dummy.orderForm");
  return (
    <PageContainer>
      <PageHeader title={title ?? t("notDraftTitle", { number })} />
      <Alert tone="info" className="mb-3">
        {message ?? t("notDraft")}
      </Alert>
      {children && <div className="mb-3 flex flex-col gap-3">{children}</div>}
      <TextLink href={href} variant="secondary">
        {open ?? t("openOrder")}
      </TextLink>
    </PageContainer>
  );
}
