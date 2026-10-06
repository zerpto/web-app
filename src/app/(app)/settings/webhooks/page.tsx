import { WebhooksPage } from "@/components/webhooks/webhooks-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("webhooks");

export default function Page() {
  return <WebhooksPage />;
}
