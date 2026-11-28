import { PageGate } from "@/components/app/page-gate";
import { SettingsShell } from "@/components/app/settings-shell";
import { CoreSettingsGate } from "@/components/extensions/core-settings-gate";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SettingsShell>
      <PageGate>
        <CoreSettingsGate>{children}</CoreSettingsGate>
      </PageGate>
    </SettingsShell>
  );
}
