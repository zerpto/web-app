import type { ActionError } from "@/lib/api/result";

/**
 * Why an emailed link (verification, reset, invitation) failed: expired, or otherwise not valid.
 * The API sends no error code, so a 400 without validation details is taken as "invalid"; an older
 * API's `invalid_token` / `token_expired` codes are still honoured.
 */
export function linkProblem(error: ActionError): "invalid_token" | "token_expired" | null {
  if (error.code === "token_expired") return "token_expired";
  if (error.code === "invalid_token" || (error.status === 400 && !error.details)) {
    return "invalid_token";
  }
  return null;
}
