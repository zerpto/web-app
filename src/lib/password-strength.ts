/** 0 (empty) to 4 (strong). Lightweight heuristic for UI feedback only — not a security check. */
export type PasswordScore = 0 | 1 | 2 | 3 | 4;

export function getPasswordScore(password: string): PasswordScore {
  if (!password) return 0;

  let points = 0;
  if (password.length >= 8) points++;
  if (password.length >= 12) points++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/\d/.test(password)) points++;
  if (/[^a-zA-Z0-9]/.test(password)) points++;

  return Math.max(1, Math.min(4, points - 1)) as PasswordScore;
}
