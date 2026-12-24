/**
 * Where to send someone after they sign in. Only paths on this site are
 * allowed ("/os", "/day"), never another website, so a link can't bounce
 * people somewhere else after login. Anything else falls back to Tare's home.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/auth/")) return "/";
  return next;
}
