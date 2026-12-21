import { buildHome } from "@/lib/lifeos/metrics";
import { loadTasks, type Task } from "@/lib/lifeos/notion";
import { loadTare } from "@/lib/lifeos/tare";
import { addDays, foodDay, istToday } from "@/lib/lifeos/time";
import { wallpaperKeyOk } from "@/lib/lifeos/wallpaper";
import { wallpaperImage } from "@/lib/lifeos/wallpaper-image";

export const dynamic = "force-dynamic";

/** Today's lock-screen wallpaper as a PNG. An iOS Shortcut fetches it with the private key. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!wallpaperKeyOk(url.searchParams.get("k"))) return new Response("Not found", { status: 404 });

  const now = new Date();
  const today = istToday(now);
  const food = foodDay(now);
  const [tare, tasks] = await Promise.all([
    loadTare(today, food),
    loadTasks(today, addDays(today, -1), addDays(today, 1)).catch(() => [] as Task[]),
  ]);
  return wallpaperImage(buildHome(tare, tasks, today, food, now.toISOString(), null), today, now);
}
