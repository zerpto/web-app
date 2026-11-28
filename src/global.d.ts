import type { Locale } from "@/i18n/config";
import type messages from "../messages/en.json";

// English is the source of truth: every key must exist in en.json, and t() calls are type-checked.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
