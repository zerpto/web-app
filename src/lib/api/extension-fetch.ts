import type { ExtensionApiFetch } from "@zerpto/ui/extension";
import { runtimeEnv } from "@/lib/runtime-env";
import { authorizedFetch } from "./sdk";

/**
 * Calls whose answer carries session tokens (or that manage the session). Extensions may not make
 * them; the only `/auth/` call open to them is reading the signed-in user.
 */
function isSessionCall(method: string, path: string) {
  if (path === "/v1/auth/me") return method !== "GET";
  if (path === "/v1/auth" || path.startsWith("/v1/auth/")) return true;
  // Creating a workspace answers with a new token pair.
  return path === "/v1/iam/tenants" && method !== "GET";
}

/** The URL for `path` under the API base URL. Throws for anything that would leave it. */
function apiUrl(path: string) {
  const base = runtimeEnv().apiBaseUrl.replace(/\/+$/, "");
  if (!base) throw new TypeError("The API base URL is not configured.");
  if (typeof path !== "string" || !/^\/(?![/\\])/.test(path)) {
    throw new TypeError("An API path starts with a single `/`, for example `/v1/items`.");
  }
  const url = new URL(base + path);
  const root = new URL(`${base}/`);
  // `..` segments are resolved by now, so a path climbing above the base shows here.
  if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) {
    throw new TypeError("The path leaves the API base URL.");
  }
  return { url, relative: `/${url.pathname.slice(root.pathname.length)}` };
}

/** `apiFetch` of the extension contract: authorized like the app's own calls, tokens kept here. */
export const extensionApiFetch: ExtensionApiFetch = async (path, init = {}) => {
  const { url, relative } = apiUrl(path);
  // Compared the way a server might read it: decoded, one slash at a time, any case.
  const canonical = decodeURIComponent(relative)
    .replace(/\/{2,}/g, "/")
    .replace(/(?<=.)\/$/, "")
    .toLowerCase();
  const method = (init.method ?? "GET").toUpperCase();
  if (/(^|\/)\.\.?(\/|$)|\\/.test(canonical) || isSessionCall(method, canonical)) {
    throw new TypeError(`Extensions may not call ${method} ${relative}.`);
  }
  const headers = new Headers(init.headers);
  headers.delete("authorization");
  return authorizedFetch(url.href, { ...init, headers: Object.fromEntries(headers) });
};
