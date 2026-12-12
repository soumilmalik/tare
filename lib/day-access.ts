import "server-only";

/**
 * The Day tab is being tested by its owner first. Only these Tare accounts see
 * the tab and can call /api/today/*. Set DAY_TAB_EMAILS (comma-separated) in
 * Vercel to change the list; it defaults to the owner's account.
 */
const DEFAULT_EMAILS = "a999malik@gmail.com";

export function canUseDayTab(email: string | null | undefined) {
  if (!email) return false;
  const list = (process.env.DAY_TAB_EMAILS ?? DEFAULT_EMAILS)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}
