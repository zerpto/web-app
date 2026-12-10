import { redirect } from "next/navigation";
import { DEFAULT_DOC } from "@/components/dummy/dummy-data";

/** The dummy starts on the sample purchase order; every document has its own page from there. */
export default function Page() {
  redirect(`/dummy/po/${DEFAULT_DOC}`);
}
