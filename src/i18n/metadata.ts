import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type messages from "../../messages/en.json";

type MetaKey = keyof (typeof messages)["meta"];

/** `export const generateMetadata = pageMetadata("login");` gives a translated page title. */
export function pageMetadata(key: MetaKey) {
  return async (): Promise<Metadata> => {
    const t = await getTranslations("meta");
    return { title: t(key) };
  };
}
