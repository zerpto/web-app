import {
  BellIcon,
  BoltIcon,
  BuildingOffice2Icon,
  ChartBarSquareIcon,
  CreditCardIcon,
  IdentificationIcon,
  KeyIcon,
  PuzzlePieceIcon,
  ScaleIcon,
  ShieldCheckIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { isPageEnabled } from "@/lib/enabled-pages";

/**
 * The app's own workspace settings pages. Labels are keys under `shell`. The menu itself comes from
 * `GET /v1/iam/menu` alone; this says which routes its entries may point at, and the name and icon of
 * a page it has no entry for.
 */
const allSettingsNav = [
  { href: "/settings/workspace", label: "workspace", icon: BuildingOffice2Icon },
  { href: "/settings/team", label: "team", icon: UserGroupIcon },
  { href: "/settings/roles", label: "roles", icon: ShieldCheckIcon },
  { href: "/settings/extensions", label: "nav.extensions", icon: PuzzlePieceIcon },
  { href: "/settings/approvals", label: "nav.approvalRules", icon: ScaleIcon },
  { href: "/settings/api-keys", label: "apiKeys", icon: KeyIcon },
  { href: "/settings/webhooks", label: "nav.webhooks", icon: BoltIcon },
  { href: "/settings/tax", label: "nav.taxProfile", icon: IdentificationIcon },
  { href: "/settings/billing", label: "billing", icon: CreditCardIcon },
  { href: "/settings/usage", label: "nav.apiUsage", icon: ChartBarSquareIcon },
  { href: "/settings/notifications", label: "nav.notifications", icon: BellIcon },
] as const;

/** The entries whose page is switched on (`lib/enabled-pages.ts`); the rest keep their code. */
export const settingsNav = allSettingsNav.filter((item) => isPageEnabled(item.href));
