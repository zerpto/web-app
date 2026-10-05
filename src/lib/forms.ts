import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ActionError } from "@/lib/api/result";

/**
 * Puts an API error on the matching form field (via `error.field`) when possible.
 * Returns the message to show in a form-level alert otherwise.
 */
export function applyActionError<T extends FieldValues>(
  error: ActionError,
  message: string,
  setError: UseFormSetError<T>,
  fieldMap: Partial<Record<string, Path<T>>>,
): string | null {
  const field = error.field ? fieldMap[error.field] : undefined;
  if (field) {
    setError(field, { type: "server", message }, { shouldFocus: true });
    return null;
  }
  return message;
}

export function newIdempotencyKey() {
  return crypto.randomUUID();
}

/**
 * Idempotency keys may only be reused to retry the *same* request after an unknown outcome
 * (network error, 5xx). A 4xx is a final answer: the API would replay it for the same key, so
 * the user's corrected resubmission needs a fresh key.
 */
export function shouldRotateIdempotencyKey(error: ActionError) {
  return error.status !== undefined && error.status < 500;
}
