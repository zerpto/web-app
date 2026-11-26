/**
 * Catches every path no other route matches; Next.js prefers those, so the app's own pages always
 * win. The extension (or the 404) is rendered by `PageGate` in the layout, which knows it is here
 * by the parameter's name; this page itself shows nothing.
 */
export default function Page() {
  return null;
}
