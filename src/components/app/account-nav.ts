import {
  AdjustmentsHorizontalIcon,
  ShieldCheckIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline";

/** The signed-in person's own settings (not the workspace's), listed in the account menu. Labels are keys under `shell`. */
export const accountNav = [
  { href: "/account/profile", label: "profile", icon: UserCircleIcon },
  { href: "/account/security", label: "security", icon: ShieldCheckIcon },
  { href: "/account/preferences", label: "preferences", icon: AdjustmentsHorizontalIcon },
] as const;
