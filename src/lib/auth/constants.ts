export const DEFAULT_REDIRECT = "/dashboard";
/** Where newly registered users (who have no tenant yet) go. */
export const ONBOARDING_PATH = "/onboarding";

/** Only allow same-origin relative paths, to prevent open redirects via `?next=`. */
export function safeNextPath(value: unknown, fallback = DEFAULT_REDIRECT) {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
