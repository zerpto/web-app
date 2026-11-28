import { AppShell } from "@/components/app/app-shell";
import { PageGate } from "@/components/app/page-gate";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <PageGate>{children}</PageGate>
    </AppShell>
  );
}
