import { FetchError, ResponseError } from "@zerpto/sdk";

/** The raw error body (`{ error: { code, message, field, request_id } }`): not parsed by the SDK, so snake_case. */
type ErrorEnvelope = {
  error: { code: string; message: string; field?: string | null; request_id?: string };
};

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

/**
 * The spec wraps every success response as `{ data, meta }`. The app sees the record itself, or
 * `{ data, pagination }` for a list; `meta` is dropped (read the SDK's raw response if an
 * endpoint needs its `links`, `web_urls` or `actions`).
 */
export type Unwrapped<T> = T extends { data: infer D; meta: infer M }
  ? D extends readonly unknown[]
    ? { data: D; pagination: M extends { pagination: infer P } ? P : undefined }
    : D
  : T;

export function unwrap<T>(response: T): Unwrapped<T> {
  const body = response as { data?: unknown; meta?: { pagination?: unknown } } | null | undefined;
  if (body === null || typeof body !== "object" || !("data" in body) || !("meta" in body)) {
    return response as Unwrapped<T>;
  }
  return (
    Array.isArray(body.data) ? { data: body.data, pagination: body.meta?.pagination } : body.data
  ) as Unwrapped<T>;
}

/** Turns anything the SDK can throw into an `ActionError`. */
export async function toFailure(cause: unknown): Promise<ActionError> {
  if (cause instanceof ResponseError) {
    const body: unknown = await cause.response
      .clone()
      .json()
      .catch(() => undefined);
    return toActionError(body, cause.response);
  }
  if (!(cause instanceof FetchError)) console.error("[api] request failed", cause);
  return { ok: false, code: "network_error", message: "" };
}

/** Runs an SDK call and normalizes success (unwrapped), API errors and network failures. */
export async function callApi<T>(send: () => Promise<T>): Promise<ActionResult<Unwrapped<T>>> {
  try {
    return { ok: true, data: unwrap(await send()) };
  } catch (cause) {
    return toFailure(cause);
  }
}

/** Like `callApi`, for TanStack Query: returns the unwrapped data and throws an `ActionError`. */
export async function queryApi<T>(send: () => Promise<T>): Promise<Unwrapped<T>> {
  const result = await callApi(send);
  if (!result.ok) throw result;
  return result.data;
}
