import { api } from "@/lib/api/client";
import { callApi, type ActionResult } from "@/lib/api/result";
import type {
  AcceptInviteValues,
  ChangePasswordValues,
  ForgotPasswordValues,
  LoginValues,
  RegisterValues,
  ResetPasswordValues,
} from "@/lib/validations/auth";
import { clearSession, getSession, saveTokens } from "./token-store";

/** POST /v1/auth/login. `remember` picks localStorage over sessionStorage for the tokens. */
export async function login({
  email,
  password,
  remember,
}: LoginValues): Promise<ActionResult<{ name: string; hasTenant: boolean }>> {
  const result = await callApi(() =>
    api.POST("/v1/auth/login", { body: { email, password } }),
  );
  if (!result.ok) return result;

  saveTokens(result.data, remember);
  // A user who registered but never finished onboarding (or left every workspace) has no
  // tenant. The spec marks it required, so don't trust the type: check the value.
  return { ok: true, data: { name: result.data.user.name, hasTenant: Boolean(result.data.tenant) } };
}

/**
 * POST /v1/auth/register. Creates a user with no tenant yet and logs them in.
 * The tenant is created later, during onboarding.
 */
export async function register({
  name,
  email,
  password,
}: RegisterValues): Promise<ActionResult<{ name: string }>> {
  const result = await callApi(() =>
    api.POST("/v1/auth/register", { body: { name, email, password } }),
  );
  if (!result.ok) return result;

  saveTokens(result.data, true);
  return { ok: true, data: { name: result.data.user.name } };
}

/** POST /v1/auth/forgot-password. Always 202, whether or not the email exists. */
export async function forgotPassword({ email }: ForgotPasswordValues): Promise<ActionResult> {
  const result = await callApi(() => api.POST("/v1/auth/forgot-password", { body: { email } }));
  return result.ok ? { ok: true, data: undefined } : result;
}

/** POST /v1/auth/reset-password */
export async function resetPassword(
  token: string,
  { password }: ResetPasswordValues,
): Promise<ActionResult> {
  const result = await callApi(() =>
    api.POST("/v1/auth/reset-password", { body: { token, new_password: password } }),
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** POST /v1/auth/accept-invite. Creates the account and logs the user in. */
export async function acceptInvite(
  token: string,
  { name, password }: AcceptInviteValues,
): Promise<ActionResult<{ name: string }>> {
  const result = await callApi(() =>
    api.POST("/v1/auth/accept-invite", { body: { token, name, password } }),
  );
  if (!result.ok) return result;

  saveTokens(result.data, true);
  return { ok: true, data: { name: result.data.user.name } };
}

/** POST /v1/auth/change-password (signed in). */
export async function changePassword({
  currentPassword,
  password,
}: ChangePasswordValues): Promise<ActionResult> {
  const result = await callApi(() =>
    api.POST("/v1/auth/change-password", {
      body: { current_password: currentPassword, new_password: password },
    }),
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/**
 * POST /v1/auth/switch-tenant. Issues tokens scoped to the target tenant; the old refresh
 * token is revoked, so the new pair replaces it in the same storage.
 */
export async function switchTenant(tenantId: string): Promise<ActionResult<{ name: string }>> {
  const result = await callApi(() =>
    api.POST("/v1/auth/switch-tenant", { body: { tenant_id: tenantId } }),
  );
  if (!result.ok) return result;

  saveTokens(result.data);
  return { ok: true, data: { name: result.data.tenant.name } };
}

/** POST /v1/auth/logout. Idempotent; local tokens are cleared even if the call fails. */
export async function logout() {
  const session = getSession();
  if (session) {
    await callApi(() =>
      api.POST("/v1/auth/logout", { body: { refresh_token: session.refreshToken } }),
    );
  }
  clearSession("signed_out");
}
