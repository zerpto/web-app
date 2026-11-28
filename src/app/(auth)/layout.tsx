import { useTranslations } from "next-intl";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/brand-panel";
import { RedirectIfSignedIn } from "@/components/auth/redirect-if-signed-in";
import { OnboardingAccount } from "@/components/auth/onboarding-account";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations("authLayout");

  return (
    <div className="flex min-h-dvh">
      <div className="flex w-full flex-col px-6 py-6 sm:px-10 lg:w-[560px] lg:shrink-0 lg:px-14 xl:w-[640px] xl:px-20">
        <header className="flex items-center justify-end">
          <div className="flex items-center gap-1">
            <LocaleSwitcher />
            <ThemeToggle />
            <OnboardingAccount />
          </div>
        </header>

        <main className="loose flex flex-1 items-center py-12">
          <div className="mx-auto w-full max-w-sm">
            <RedirectIfSignedIn>{children}</RedirectIfSignedIn>
          </div>
        </main>

        <footer className="flex flex-col gap-2 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between dark:text-zinc-500">
          <p>{t("rights", { year: new Date().getFullYear() })}</p>
          <nav className="flex gap-4">
            <Link href="#" className="hover:text-zinc-900 dark:hover:text-zinc-300">
              {t("privacy")}
            </Link>
            <Link href="#" className="hover:text-zinc-900 dark:hover:text-zinc-300">
              {t("terms")}
            </Link>
            <Link href="#" className="hover:text-zinc-900 dark:hover:text-zinc-300">
              {t("help")}
            </Link>
          </nav>
        </footer>
      </div>

      <BrandPanel />
    </div>
  );
}
