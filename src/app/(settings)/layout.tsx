import { PageGate } from "@/components/app/page-gate";
import { SettingsShell } from "@/components/app/settings-shell";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SettingsShell>
      <PageGate>{children}</PageGate>
    </SettingsShell>
  );
}
