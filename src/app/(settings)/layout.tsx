import { PageGate } from "@/components/app/page-gate";
import { SettingsShell } from "@/components/app/settings-shell";
import { IamSettingsGate } from "@/components/extensions/iam-settings-gate";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SettingsShell>
      <PageGate>
        <IamSettingsGate>{children}</IamSettingsGate>
      </PageGate>
    </SettingsShell>
  );
}
