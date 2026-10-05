import type { components } from "./schema";

type ErrorEnvelope = components["schemas"]["Error"];

/** Normalized failure. Branch on `code`; show `useApiErrorMessage()` to users. */
export type ActionError = {
  ok: false;
  code: string;
  /** The API's own message (English, may change). Fallback when `code` has no translation. */
  message: string;
  status?: number;
  /** API request field that caused the error, e.g. `new_password`. */
  field?: string;
  retryAfter?: number;
  requestId?: string;
};

export type ActionResult<T = undefined> = { ok: true; data: T } | ActionError;

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof (value as ErrorEnvelope).error?.code === "string"
  );
}

export function toActionError(error: unknown, response?: Response): ActionError {
  const envelope = isErrorEnvelope(error) ? error.error : undefined;
  const status = response?.status;

  if (status === 429) {
    return {
      ok: false,
      status,
      code: envelope?.code ?? "rate_limited",
      message: envelope?.message ?? "",
      retryAfter: Number(response?.headers.get("Retry-After")) || undefined,
      requestId: envelope?.request_id,
    };
  }

  if (envelope) {
    return {
      ok: false,
      status,
      code: envelope.code,
      message: envelope.message,
      field: envelope.field ?? undefined,
      requestId: envelope.request_id,
    };
  }

  return { ok: false, status, code: "unexpected_error", message: "" };
}

/** Runs an openapi-fetch call and normalizes success, API errors and network failures. */
export async function callApi<T>(
  send: () => Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<ActionResult<T>> {
  try {
    const { data, error, response } = await send();
    if (!response.ok) return toActionError(error, response);
    return { ok: true, data: data as T };
  } catch (cause) {
    console.error("[api] request failed", cause);
    return { ok: false, code: "network_error", message: "" };
  }
}
