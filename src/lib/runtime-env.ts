/**
 * Settings read when the server runs, not when it is built, so one build (one Docker image) works in
 * every environment. The root layout hands them to the browser with `runtimeEnvScript()`.
 * Everything here is visible to anyone who opens the app: never add a secret.
 *
 * Don't use a `NEXT_PUBLIC_` name for these: Next.js writes those into the bundle at build time.
 */
export type RuntimeEnv = {
  apiBaseUrl: string;
  googleClientId: string;
  salesEmail: string;
  salesWhatsApp: string;
};

declare global {
  interface Window {
    __ZERPTO_ENV__?: RuntimeEnv;
  }
}

function serverEnv(): RuntimeEnv {
  return {
    apiBaseUrl: process.env.API_BASE_URL?.trim() ?? "",
    googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
    salesEmail: process.env.SALES_EMAIL?.trim() ?? "",
    salesWhatsApp: process.env.SALES_WHATSAPP?.trim() ?? "",
  };
}

/** The settings, on the server or in the browser. Call it when needed, not at module level. */
export function runtimeEnv(): RuntimeEnv {
  if (typeof window === "undefined") return serverEnv();
  return (
    window.__ZERPTO_ENV__ ?? {
      apiBaseUrl: "",
      googleClientId: "",
      salesEmail: "",
      salesWhatsApp: "",
    }
  );
}

/** Server only: the inline script that sets the browser's copy. `<` is escaped so no value can end it. */
export function runtimeEnvScript() {
  const json = JSON.stringify(serverEnv()).replace(/</g, "\\u003c");
  return `window.__ZERPTO_ENV__=${json}`;
}
