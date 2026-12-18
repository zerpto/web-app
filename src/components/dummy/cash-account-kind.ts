// The icon each kind of cash account shows, in the list, the picker and on its page.

import {
  BanknotesIcon,
  BuildingLibraryIcon,
  DevicePhoneMobileIcon,
} from "@heroicons/react/20/solid";
import type { CashKind } from "./cash-accounts-data";

export const KIND_ICON: Record<CashKind, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  bank: BuildingLibraryIcon,
  e_wallet: DevicePhoneMobileIcon,
  cash: BanknotesIcon,
};

export const KIND_TONE = { bank: "brand", e_wallet: "accent", cash: "neutral" } as const;
