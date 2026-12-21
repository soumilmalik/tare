import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The wallpaper link has to work from an iOS Shortcut, which can't sign in with Google.
 * So it carries a key instead. The key is derived from the server's Supabase secret, so it
 * never needs storing, and it changes if that secret is ever rotated.
 */
export function wallpaperKey(): string | null {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) return null;
  return createHmac("sha256", secret).update("lifeos-wallpaper-v1").digest("base64url").slice(0, 32);
}

export function wallpaperKeyOk(given: string | null): boolean {
  const key = wallpaperKey();
  if (!key || !given) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
