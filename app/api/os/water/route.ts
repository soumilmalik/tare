import { createAdminClient } from "@/lib/supabase/admin";
import { foodDay } from "@/lib/lifeos/time";
import { waterKeyOk } from "@/lib/lifeos/wallpaper";

export const dynamic = "force-dynamic";

const text = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
const litres = (ml: number) => `${(ml / 1000).toFixed(2).replace(/0$/, "")} L`;

/**
 * One-tap water for an iPhone Shortcut: POST ?k=<water key>&ml=250 logs a glass,
 * ml=-250 takes one back. Writes to Soumil's own Tare account, on Tare's food day
 * (before 3 AM counts as the day before), and answers in one line for a notification.
 * POST only, so a link preview can never log a glass by itself.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  if (!waterKeyOk(url.searchParams.get("k"))) return text("Not found", 404);
  const ml = Number(url.searchParams.get("ml") ?? 250);
  if (ml !== 250 && ml !== -250) return text("Only one glass (250 ml) at a time", 400);

  const uid = process.env.LIFEOS_TARE_USER_ID || "48f14596-5c66-44dc-8e92-6f7c5786dd87";
  const db = createAdminClient();
  const profile = await db.from("profiles").select("target_water_ml,day_start_hour").eq("user_id", uid).maybeSingle();
  const day = foodDay(new Date(), profile.data?.day_start_hour ?? 3);
  const target = profile.data?.target_water_ml ?? 2250;

  const sum = async () => {
    const { data, error } = await db.from("water_logs").select("ml").eq("user_id", uid).eq("logical_date", day);
    if (error) throw error;
    return Math.max(0, (data ?? []).reduce((s, r) => s + r.ml, 0));
  };

  try {
    const before = await sum();
    if (ml < 0 && before <= 0) return text(`Nothing to undo. Water today: 0 L of ${litres(target)}`);
    const { error } = await db.from("water_logs").insert({ user_id: uid, logical_date: day, ml });
    if (error) throw error;
    const total = before + ml;
    const done = total >= target ? " Goal reached!" : "";
    return text(`${ml > 0 ? "+1 glass" : "−1 glass"}. Water today: ${litres(total)} of ${litres(target)}.${done}`);
  } catch {
    return text("Couldn't log water right now. Try again in a minute.", 500);
  }
}

/** Opening the link in a browser changes nothing. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!waterKeyOk(url.searchParams.get("k"))) return text("Not found", 404);
  return text("This link logs water only from a Shortcut (method POST).");
}
