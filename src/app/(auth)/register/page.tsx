import { RegisterFlow } from "@/components/auth/register-flow";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("register");

export default function RegisterPage() {
  return <RegisterFlow />;
}
