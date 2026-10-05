import createClient, { type Middleware } from "openapi-fetch";
import { clearSession, getSession, saveTokens, type Session } from "@/lib/auth/token-store";
import type { paths } from "./schema";

const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
if (!baseUrl) {
  console.error("NEXT_PUBLIC_API_BASE_URL is not set. Add it to .env (see .env.example).");
}

/** Refresh slightly before expiry so requests don't race the deadline. */
const EXPIRY_LEEWAY_MS = 30_000;

/** Operations with `security: []` in the spec: never send or refresh a token for these. */
const PUBLIC_PATHS = new Set<string>([
  "/v1/health",
  "/v1/auth/register",
  "/v1/auth/verify-email",
  "/v1/auth/login",
  "/v1/auth/refresh",
  "/v1/auth/logout",
  "/v1/auth/forgot-password",
  "/v1/auth/reset-password",
  "/v1/auth/accept-invite",
  "/v1/plans",
]);

/** No auth middleware: used for the refresh call itself. */
const bareClient = createClient<paths>({ baseUrl });

let refreshInFlight: Promise<Session | null> | null = null;

/**
 * Exchanges the refresh token for a new pair. Refresh tokens are single-use and reusing one
 * revokes the whole session, so this runs once at a time: across requests (shared promise)
 * and across tabs (Web Locks). Returns `null` when the session can't be renewed.
 */
function refreshSession(staleRefreshToken: string): Promise<Session | null> {
  refreshInFlight ??= withRefreshLock(async () => {
    const current = getSession();
    if (!current) return null;
    // Another tab or request already rotated the tokens while we waited for the lock.
    if (current.refreshToken !== staleRefreshToken) return current;

    try {
      const { data, response } = await bareClient.POST("/v1/auth/refresh", {
        body: { refresh_token: current.refreshToken },
      });
      if (!data) {
        // Rejected: the refresh token is dead. Keep it on transient failures (429, 5xx).
        if (response.status === 400 || response.status === 401) clearSession("expired");
        return null;
      }
      saveTokens(data);
      return getSession();
    } catch {
      return null; // Network error: keep the session and let the caller fail.
    }
  }).finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  return typeof navigator !== "undefined" && navigator.locks
    ? // Resolves to the task's own result; lib.dom types it as Promise<Promise<T>>.
      (navigator.locks.request("zerpto-token-refresh", task) as Promise<T>)
    : task();
}

/** Clones of in-flight authed requests, kept so a 401 can be retried once with a new token. */
const retryableRequests = new Map<string, Request>();

/**
 * 401s that are business errors, not session problems. E.g. change-password answers
 * `invalid_credentials` for a wrong *current* password; refreshing or signing out would be wrong.
 */
const NON_SESSION_401_CODES = new Set(["invalid_credentials"]);

async function isSessionFailure(response: Response) {
  if (response.status !== 401) return false;
  try {
    const body = await response.clone().json();
    return !NON_SESSION_401_CODES.has(body?.error?.code);
  } catch {
    return true;
  }
}

const authMiddleware: Middleware = {
  async onRequest({ request, schemaPath, id }) {
    if (PUBLIC_PATHS.has(schemaPath)) return;

    let session = getSession();
    if (!session) return;
    if (session.expiresAt - EXPIRY_LEEWAY_MS <= Date.now()) {
      session = (await refreshSession(session.refreshToken)) ?? session;
    }

    request.headers.set("Authorization", `Bearer ${session.accessToken}`);
    retryableRequests.set(id, request.clone());
    return request;
  },

  async onResponse({ response, id }) {
    const original = retryableRequests.get(id);
    retryableRequests.delete(id);
    if (!original || !(await isSessionFailure(response))) return;

    const session = getSession();
    if (!session) return;

    const usedToken = original.headers.get("Authorization")?.replace(/^Bearer /, "");
    const fresh =
      usedToken === session.accessToken ? await refreshSession(session.refreshToken) : session;
    if (!fresh) return;

    original.headers.set("Authorization", `Bearer ${fresh.accessToken}`);
    const retried = await fetch(original);
    if (await isSessionFailure(retried)) clearSession("expired");
    return retried;
  },

  onError({ id }) {
    retryableRequests.delete(id);
  },
};

/**
 * Copies the HTTP status into JSON error bodies (`{ error, status }`). openapi-react-query
 * throws only the parsed body, so without this a query can't tell a 403 from a 500.
 */
const errorStatusMiddleware: Middleware = {
  async onResponse({ response }) {
    if (response.ok || !response.headers.get("content-type")?.includes("json")) return;
    try {
      const body = await response.clone().json();
      return new Response(JSON.stringify({ ...body, status: response.status }), {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    } catch {
      return;
    }
  },
};

/**
 * Typed client generated from `openapi/openapi-phase-0.yaml` (`pnpm api:gen`).
 * Runs in the browser and calls the API directly, so every request shows up in DevTools.
 */
export const api = createClient<paths>({ baseUrl });
// Order matters: auth may retry the request, then the final response gets its status attached.
api.use(errorStatusMiddleware, authMiddleware);
