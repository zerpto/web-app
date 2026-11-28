/** Runs once when the server starts. */
export function register() {
  if (!process.env.API_BASE_URL?.trim()) {
    console.error("API_BASE_URL is not set: the app can't reach the API (see .env.example).");
  }
}
