import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The wallpaper link has to work from an iOS Shortcut, which can't sign in with Google.
 * So it carries a key instead. The key is derived from the server's Supabase secret, so it
 * never needs storing, and it changes if that secret is ever rotated.
 */
function keyFor(purpose: string): string | null {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return null;
  return createHmac("sha256", secret).update(purpose).digest("base64url").slice(0, 32);
}

function keyOk(key: string | null, given: string | null): boolean {
  if (!key || !given) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const wallpaperKey = () => keyFor("lifeos-wallpaper-v1");
export const wallpaperKeyOk = (given: string | null) => keyOk(wallpaperKey(), given);

/** A separate key for the one-tap water link, so the read-only wallpaper link can't log anything. */
export const waterKey = () => keyFor("lifeos-water-v1");
export const waterKeyOk = (given: string | null) => keyOk(waterKey(), given);
