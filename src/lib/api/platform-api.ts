import { saveTokens } from "@/lib/auth/token-store";
import type {
  ApiKeyValues,
  EditUserValues,
  InviteUserValues,
  TenantValues,
} from "@/lib/validations/platform";
import { api } from "./client";
import { callApi, type ActionResult } from "./result";
import type { components } from "./schema";

type Schemas = components["schemas"];

/**
 * POST /v1/tenants (onboarding). The caller becomes the owner and gets tokens scoped to the
 * new tenant; the previous refresh token is revoked, so the new pair replaces it.
 */
export async function createTenant(
  values: TenantValues,
  idempotencyKey: string,
): Promise<ActionResult<Schemas["Tenant"]>> {
  const result = await callApi(() =>
    api.POST("/v1/tenants", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: {
        name: values.name,
        base_currency: values.baseCurrency,
        timezone: values.timezone,
        fiscal_year_start_month: values.fiscalYearStartMonth,
      },
    }),
  );
  if (!result.ok) return result;

  saveTokens(result.data);
  return { ok: true, data: result.data.tenant };
}

/** PATCH /v1/tenant. Only the fields passed are changed. */
export function updateTenant(body: Schemas["TenantUpdate"]) {
  return callApi(() => api.PATCH("/v1/tenant", { body }));
}

/** POST /v1/users. Sends the invitation email (user status starts as `invited`). */
export function inviteUser(values: InviteUserValues, idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/users", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: { name: values.name, email: values.email, role_ids: values.roleIds },
    }),
  );
}

/** PATCH /v1/users/{id} */
export function updateUser(id: string, values: EditUserValues) {
  return callApi(() =>
    api.PATCH("/v1/users/{id}", {
      params: { path: { id } },
      body: { name: values.name, role_ids: values.roleIds },
    }),
  );
}

/** DELETE /v1/users/{id} (deactivates; the user record is kept). */
export function deactivateUser(id: string) {
  return callApi(() => api.DELETE("/v1/users/{id}", { params: { path: { id } } }));
}

/** POST /v1/api-keys. The returned `secret` is shown once and can't be fetched again. */
export function createApiKey(values: ApiKeyValues) {
  return callApi(() => api.POST("/v1/api-keys", { body: values }));
}

/** POST /v1/api-keys/{id}/rotate. Issues a new secret and revokes the old one. */
export function rotateApiKey(id: string) {
  return callApi(() => api.POST("/v1/api-keys/{id}/rotate", { params: { path: { id } } }));
}

/** DELETE /v1/api-keys/{id} */
export function revokeApiKey(id: string) {
  return callApi(() => api.DELETE("/v1/api-keys/{id}", { params: { path: { id } } }));
}

/** POST /v1/roles. Pass `clone_from_role_id` instead of `permissions` to copy another role. */
export function createRole(body: Schemas["RoleInput"]) {
  return callApi(() => api.POST("/v1/roles", { body }));
}

/** PATCH /v1/roles/{id}. `permissions` replaces the whole set; system roles are rejected. */
export function updateRole(id: string, body: Schemas["RoleUpdate"]) {
  return callApi(() => api.PATCH("/v1/roles/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/roles/{id}. Fails with `role_in_use` while someone holds it. */
export function deleteRole(id: string) {
  return callApi(() => api.DELETE("/v1/roles/{id}", { params: { path: { id } } }));
}

/** PUT /v1/users/{id}/permissions. Replaces the user's whole set of direct grants. */
export function setUserPermissions(id: string, grants: Schemas["UserPermissionsInput"]["grants"]) {
  return callApi(() =>
    api.PUT("/v1/users/{id}/permissions", { params: { path: { id } }, body: { grants } }),
  );
}
