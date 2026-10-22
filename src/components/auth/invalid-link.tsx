import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { AuthHeader } from "@/components/auth/auth-header";
import { buttonStyles } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";

type InvalidLinkProps = {
  title: string;
  description: React.ReactNode;
  action?: { href: string; label: string };
};

export function InvalidLink({ title, description, action }: InvalidLinkProps) {
  const t = useTranslations("common");

  return (
    <div className="motion-safe:animate-fade-up">
      <AuthHeader
        icon={ExclamationTriangleIcon}
        tone="danger"
        title={title}
        description={description}
      />
      {action && (
        <Link href={action.href} className={buttonStyles("primary", "mt-8 w-full")}>
          {action.label}
        </Link>
      )}
      <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
        <TextLink href="/login">{t("backToSignIn")}</TextLink>
      </p>
    </div>
  );
}
