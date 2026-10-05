import { BuildingOffice2Icon, EnvelopeIcon } from "@heroicons/react/24/outline";
import { getTranslations } from "next-intl/server";
import { AuthHeader } from "@/components/auth/auth-header";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { RequireSession } from "@/components/auth/require-session";
import { Spinner } from "@/components/ui/spinner";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("onboarding");

/** Landing page after `POST /v1/auth/register`: the user exists but has no tenant yet. */
export default async function OnboardingPage() {
  const t = await getTranslations("onboarding");

  return (
    <RequireSession fallback={<Spinner className="mx-auto size-6 text-zinc-400" />}>
      <div className="motion-safe:animate-fade-up">
        <AuthHeader icon={BuildingOffice2Icon} title={t("title")} description={t("description")} />

        <div className="mt-8">
          <OnboardingForm />
        </div>

        <div className="mt-8 flex gap-3 rounded-xl p-4 text-sm ring-1 ring-zinc-200 dark:ring-white/10">
          <EnvelopeIcon aria-hidden="true" className="size-5 shrink-0 text-zinc-400" />
          <p className="text-zinc-600 dark:text-zinc-400">
            <span className="font-medium text-zinc-900 dark:text-white">{t("joiningTeam")}</span>{" "}
            {t("joiningTeamBody")}
          </p>
        </div>
      </div>
    </RequireSession>
  );
}
