// Where someone goes after signing in (or up). No imports, so the tests can load it directly.
//
// - If a page sent them to sign in (?next=/places/…), back to that page.
// - Otherwise staff (reviewer, admin) go to the dashboard, everyone else to the map.

type Role = "user" | "reviewer" | "admin";

/**
 * The ?next= address, if it's a page on THIS site; otherwise null.
 * Refuses full addresses ("https://evil.com") and ones the browser reads as another site
 * ("//evil.com", "/\evil.com"), so a crafted sign-in link can't send people elsewhere.
 */
export function safeNext(next: unknown): string | null {
  if (typeof next !== "string" || next.length > 500) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\\]/.test(next)) return null; // control characters or backslashes anywhere
  if (next.startsWith("/sign-in") || next.startsWith("/sign-up")) return null; // no loops
  return next;
}

export function landingPageFor(role: Role, next?: unknown): string {
  return safeNext(next) ?? (role === "user" ? "/" : "/dashboard");
}

/** "/sign-in?next=%2Fplaces%2F42": the sign-in link that comes back to `page` afterwards. */
export function signInLink(page: string, mode: "sign-in" | "sign-up" = "sign-in"): string {
  const next = safeNext(page);
  return next && next !== "/" ? `/${mode}?next=${encodeURIComponent(next)}` : `/${mode}`;
}
