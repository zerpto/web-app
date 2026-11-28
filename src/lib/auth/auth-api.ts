import { sdk } from "@/lib/api/sdk";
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

/** POST /v1/auth/sign-in. `remember` picks localStorage over sessionStorage for the tokens. */
export async function login({
  email,
  password,
  remember,
}: LoginValues): Promise<ActionResult<{ name: string; hasTenant: boolean }>> {
  const result = await callApi(() => sdk.authentication.login({ loginInput: { email, password } }));
  if (!result.ok) return result;

  saveTokens(result.data, remember);
  // A user who signed up but never finished onboarding (or left every workspace) may have no
  // tenant. The spec marks it required, so don't trust the type: check the value.
  return {
    ok: true,
    data: { name: result.data.user.name, hasTenant: Boolean(result.data.tenant) },
  };
}

/**
 * POST /v1/auth/google. Exchanges the ID token from Google Identity Services for a session; the
 * account is created on first use. Tokens are kept across browser restarts, like "remember me".
 */
export async function googleSignIn(
  idToken: string,
): Promise<ActionResult<{ name: string; hasTenant: boolean }>> {
  const result = await callApi(() =>
    sdk.authentication.googleSignIn({ googleSignInInput: { idToken } }),
  );
  if (!result.ok) return result;

  saveTokens(result.data, true);
  return {
    ok: true,
    data: { name: result.data.user.name, hasTenant: Boolean(result.data.tenant) },
  };
}

/**
 * POST /v1/auth/sign-up. Creates the account as `pending_verification`: no tokens yet. The user
 * confirms the email address (`verifyEmail`), then signs in.
 */
export async function register({
  name,
  email,
  password,
}: RegisterValues): Promise<ActionResult<{ email: string }>> {
  const result = await callApi(() =>
    sdk.authentication.register({ registerInput: { name, email, password } }),
  );
  if (!result.ok) return result;
  return { ok: true, data: { email: result.data.email } };
}

/** POST /v1/auth/verify-email. The token comes from the link in the verification email. */
export async function verifyEmail(token: string): Promise<ActionResult> {
  const result = await callApi(() =>
    sdk.authentication.verifyEmail({ verifyEmailInput: { token } }),
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/** POST /v1/auth/reset-password. Always 202, whether or not the email exists. */
export async function forgotPassword({ email }: ForgotPasswordValues): Promise<ActionResult> {
  const result = await callApi(() =>
    sdk.forgotPassword.forgotPassword({ forgotPasswordInput: { email } }),
  );
  return result.ok ? { ok: true, data: undefined } : result;
}

/**
 * PUT /v1/auth/reset-password. The API revokes every session of the user, on all devices, so a
 * session still stored in this browser is dead: drop it.
 */
export async function resetPassword(
  token: string,
  { password }: ResetPasswordValues,
): Promise<ActionResult> {
  const result = await callApi(() =>
    sdk.forgotPassword.resetPassword({ resetPasswordInput: { token, newPassword: password } }),
  );
  if (!result.ok) return result;
  if (getSession()) clearSession("signed_out");
  return { ok: true, data: undefined };
}

/** POST /v1/auth/accept-invite. Creates the account and logs the user in. */
export async function acceptInvite(
  token: string,
  { name, password }: AcceptInviteValues,
): Promise<ActionResult<{ name: string }>> {
  const result = await callApi(() =>
    sdk.authentication.acceptInvite({ acceptInviteInput: { token, name, password } }),
  );
  if (!result.ok) return result;

  saveTokens(result.data, true);
  return { ok: true, data: { name: result.data.user.name } };
}

/**
 * POST /v1/auth/accept-invite/existing (signed in). Adds the signed-in person to the inviting
 * tenant, keeping their account. The current session does not change: they switch tenant after.
 */
export function acceptInviteExisting(token: string) {
  return callApi(() =>
    sdk.authentication.acceptInviteExisting({ acceptInviteExistingInput: { token } }),
  );
}

/** PUT /v1/auth/password (signed in). */
export async function changePassword({
  currentPassword,
  password,
}: ChangePasswordValues): Promise<ActionResult> {
  const result = await callApi(() =>
    sdk.authentication.changePassword({
      changePasswordInput: { currentPassword: currentPassword, newPassword: password },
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
    sdk.authentication.switchTenant({ switchTenantInput: { tenantId: tenantId } }),
  );
  if (!result.ok) return result;

  saveTokens(result.data);
  return { ok: true, data: { name: result.data.tenant.name } };
}

/**
 * DELETE /v1/auth/sign-out. Revokes the session using the Bearer token; local tokens are
 * cleared even if the call fails.
 */
export async function logout() {
  if (getSession()) await callApi(() => sdk.authentication.logout());
  clearSession("signed_out");
}

/** POST /v1/auth/phone/code. Sends a 6-digit code by WhatsApp or SMS; asking again replaces it. */
export function sendPhoneCode(phone: string, channel: "whatsapp" | "sms") {
  return callApi(() =>
    sdk.authentication.sendPhoneCode({ phoneCodeInput: { phone: phone, channel: channel } }),
  );
}

/** POST /v1/auth/phone/verify. Marks the number verified (`phoneVerified` on `/auth/me`). */
export function verifyPhoneCode(phone: string, code: string) {
  return callApi(() =>
    sdk.authentication.verifyPhoneCode({ phoneVerifyInput: { phone: phone, code: code } }),
  );
}
