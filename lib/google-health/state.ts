import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * A signed OAuth `state` that carries the Tare user id, so the Google callback
 * works even when it lands somewhere without Tare's cookies (Safari or the
 * Google app instead of the home-screen app). Valid for 10 minutes.
 */
const MAX_AGE_MS = 10 * 60 * 1000;

function secret() {
  const s = process.env.GOOGLE_HEALTH_STATE_SECRET || process.env.GOOGLE_HEALTH_CLIENT_SECRET;
  if (!s) throw new Error("No secret for signing the Google Health state.");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function makeState(userId: string) {
  const payload = Buffer.from(
    JSON.stringify({ u: userId, t: Date.now(), n: randomBytes(8).toString("hex") }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** The state's user id and nonce, or null if it's forged, malformed or expired. */
export function readState(state: string | null): { userId: string; nonce: string } | null {
  if (!state) return null;
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { u, t, n } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { u?: unknown; t?: unknown; n?: unknown };
    if (typeof u !== "string" || typeof t !== "number" || typeof n !== "string") return null;
    const age = Date.now() - t;
    if (age < 0 || age > MAX_AGE_MS) return null;
    return { userId: u, nonce: n };
  } catch {
    return null;
  }
}
