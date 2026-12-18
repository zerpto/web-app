import { DummyIndex } from "@/components/dummy/dummy-index";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <DummyIndex />;
}
