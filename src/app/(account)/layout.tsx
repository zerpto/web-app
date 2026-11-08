import { PageGate } from "@/components/app/page-gate";
import { AccountShell } from "@/components/app/settings-shell";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccountShell>
      <PageGate>{children}</PageGate>
    </AccountShell>
  );
}
