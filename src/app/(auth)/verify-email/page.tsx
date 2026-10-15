import { VerifyEmailFlow } from "@/components/auth/verify-email-flow";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("verifyEmail");

/** Linked from the verification email as `/verify-email?token=…`. */
export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const { token } = await searchParams;
  return <VerifyEmailFlow token={typeof token === "string" && token ? token : null} />;
}
