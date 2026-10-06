import { WebhookDetail } from "@/components/webhooks/webhook-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("webhook");

export default async function Page({ params }: PageProps<"/settings/webhooks/[id]">) {
  const { id } = await params;
  return <WebhookDetail id={id} />;
}
