import { ResetPasswordFlow } from "@/components/auth/reset-password-flow";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("resetPassword");

/** Linked from the reset email as `/reset-password?token=…`. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  return <ResetPasswordFlow token={typeof token === "string" && token ? token : null} />;
}
