import { ForgotPasswordFlow } from "@/components/auth/forgot-password-flow";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("forgotPassword");

export default function ForgotPasswordPage() {
  return <ForgotPasswordFlow />;
}
