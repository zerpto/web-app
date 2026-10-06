"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/api/result";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";

/**
 * Runs document actions (post, confirm, cancel…) with one Idempotency-Key per action name:
 * the key is kept across retries of an unknown outcome and rotated after a final answer.
 * Failures are shown as a toast; `busy` is the name of the action in flight.
 */
export function useDocActions() {
  const errorMessage = useApiErrorMessage();
  const keys = useRef(new Map<string, string>());
  const [busy, setBusy] = useState<string | null>(null);

  async function run<T>(
    name: string,
    call: (key: string) => Promise<ActionResult<T>>,
  ): Promise<ActionResult<T>> {
    let key = keys.current.get(name);
    if (!key) {
      key = newIdempotencyKey();
      keys.current.set(name, key);
    }
    setBusy(name);
    const result = await call(key);
    setBusy(null);
    if (result.ok || shouldRotateIdempotencyKey(result)) keys.current.delete(name);
    if (!result.ok) toast.error(errorMessage(result));
    return result;
  }

  return { run, busy };
}
