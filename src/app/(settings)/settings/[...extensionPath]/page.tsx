/**
 * Catches every path under `/settings` no other route matches, so an extension's settings page shows
 * in the settings shell rather than the app's. As the app's catch-all: the extension (or the 404)
 * is rendered by `PageGate` in the layout, which knows it is here by the parameter's name.
 */
export default function Page() {
  return null;
}
