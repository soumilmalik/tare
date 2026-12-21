/** Only these Google accounts may open Life OS. Change with LIFEOS_EMAILS in Vercel. */
const DEFAULT_EMAILS = "a999malik@gmail.com,soumil.sam@gmail.com";

export function isAllowed(email: string | null | undefined) {
  if (!email) return false;
  const list = (process.env.LIFEOS_EMAILS ?? DEFAULT_EMAILS)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}
