"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSetLocale } from "@/components/locale-switcher";
import { PageHeader, SettingsSection } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { type Locale, localeNames, locales } from "@/i18n/config";

const THEMES = ["light", "dark", "system"] as const;
type ThemeChoice = (typeof THEMES)[number];

/**
 * Theme and language for this person. Both are kept in this browser (next-themes and the locale
 * cookie), like the quick toggles in the account menu, which change the same settings.
 */
export function PreferencesSettings() {
  const t = useTranslations("preferences");
  const tt = useTranslations("theme");
  const { theme, setTheme } = useTheme();
  const locale = useLocale() as Locale;
  const { setLocale } = useSetLocale();

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />
      <SettingsSection title={t("appearance")} description={t("appearanceBody")}>
        <SegmentedControl<ThemeChoice>
          label={t("theme")}
          value={
            (THEMES as readonly string[]).includes(theme ?? "") ? (theme as ThemeChoice) : "system"
          }
          onChange={setTheme}
          options={THEMES.map((value) => ({ value, label: tt(value) }))}
        />
      </SettingsSection>
      <SettingsSection title={t("language")} description={t("languageBody")}>
        <SegmentedControl<Locale>
          label={t("language")}
          value={locale}
          onChange={setLocale}
          options={locales.map((value) => ({ value, label: localeNames[value] }))}
        />
      </SettingsSection>
    </div>
  );
}
