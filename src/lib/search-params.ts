/** First value of a Next.js search param (`?a=1&a=2` gives an array). */
export function firstParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}
