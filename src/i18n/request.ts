import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "./config";

/** Picks `id` for Indonesian browsers, `en` otherwise. */
function localeFromAcceptLanguage(header: string | null): Locale {
  const preferred = header?.split(",")[0]?.trim().toLowerCase() ?? "";
  return preferred.startsWith("id") || preferred.startsWith("in") ? "id" : defaultLocale;
}

// No locale in the URL: the language comes from the switcher's cookie, then the browser.
export default getRequestConfig(async () => {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(cookieLocale)
    ? cookieLocale
    : localeFromAcceptLanguage((await headers()).get("accept-language"));

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
