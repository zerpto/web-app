import {
  BoltIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";

const features = [
  { icon: ShieldCheckIcon, key: "secure" },
  { icon: BoltIcon, key: "fast" },
  { icon: UserGroupIcon, key: "teams" },
] as const;

export function BrandPanel() {
  const t = useTranslations("brand");

  return (
    // Merah-putih: deep Indonesian red with white type and highlights; green as the accent.
    // Dark mode goes from deep red to near-black so the panel doesn't glare next to the dark form.
    <aside className="from-brand-700 via-brand-800 to-brand-950 ring-brand-900/20 dark:from-brand-900 dark:via-brand-950 relative m-3 hidden flex-1 overflow-hidden rounded-3xl bg-linear-to-br text-white ring-1 lg:flex dark:to-zinc-950 dark:ring-white/10">
      {/* White light from the top right, depth at the bottom left */}
      <div
        aria-hidden="true"
        className="dark:bg-brand-500/15 absolute -top-48 -right-40 size-144 rounded-full bg-white/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="bg-brand-950/50 absolute -bottom-56 -left-32 size-128 rounded-full blur-3xl"
      />

      {/* Grid pattern */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 size-full [mask-image:radial-gradient(80%_70%_at_60%_30%,white,transparent)] stroke-white/10"
      >
        <defs>
          <pattern id="auth-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M48 0H0V48" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" strokeWidth="0" fill="url(#auth-grid)" />
      </svg>

      <div className="relative z-10 flex flex-1 flex-col justify-between gap-12 p-12 xl:p-16">
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white ring-1 ring-white/25 backdrop-blur">
          <SparklesIcon aria-hidden="true" className="text-accent-300 size-4" />
          {t("badge")}
        </span>

        <div className="max-w-lg">
          <h2 className="text-4xl font-semibold tracking-tight text-balance xl:text-5xl">
            {t("headline")}
          </h2>
          <p className="mt-4 text-base/7 text-white/80">{t("body")}</p>

          <ul className="mt-10 space-y-5">
            {features.map(({ icon: Icon, key }) => (
              <li key={key} className="flex gap-4">
                <span className="shadow-brand-950/20 grid size-10 shrink-0 place-items-center rounded-xl bg-white shadow-lg">
                  <Icon aria-hidden="true" className="text-brand-600 size-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{t(`${key}Title`)}</p>
                  <p className="mt-0.5 text-sm text-white/75">{t(`${key}Body`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Placeholder testimonial — replace with real customer content. */}
        <figure className="max-w-lg rounded-2xl bg-white/10 p-6 ring-1 ring-white/20 backdrop-blur-md">
          <blockquote className="text-sm/6 text-white/90">{t("quote")}</blockquote>
          <figcaption className="mt-5 flex items-center gap-3">
            <span className="from-accent-400 to-accent-600 grid size-9 place-items-center rounded-full bg-linear-to-br text-xs font-semibold ring-2 ring-white/30">
              AR
            </span>
            <div className="text-sm">
              <p className="font-semibold">{t("quoteName")}</p>
              <p className="text-white/75">{t("quoteRole")}</p>
            </div>
          </figcaption>
        </figure>
      </div>
    </aside>
  );
}
