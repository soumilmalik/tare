import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { HomeModel } from "@/lib/lifeos/metrics";
import { istClock, shortDate } from "@/lib/lifeos/time";

const W = 1206;
const H = 2622;
const BG = "#08080a";
const TEXT = "#f2f1ee";
const MUTED = "#8a8a93";
const AREA: Record<string, string> = { Health: "#9be564", Academics: "#6fa8ff", Extracurricular: "#a78bfa", Personal: "#ffb547" };

const recColor = (r: number | null) => (r == null ? MUTED : r >= 67 ? "#9be564" : r >= 34 ? "#ffb547" : "#ff7a59");

/**
 * Daily lock-screen wallpaper (1206 × 2622, iPhone 17). Everything sits centred in the band
 * between the bottom of the big lock-screen clock and the top of the shortcut buttons, so
 * nothing hides under the clock, the round shortcut buttons, or the flashlight and camera row.
 * Measured from a real lock screen: the clock ends near y 615, the shortcut buttons start near y 2065.
 */
const ZONE_TOP = 660;
const ZONE_BOTTOM = 2010;
export async function wallpaperImage(m: HomeModel, today: string, now: Date) {
  const fonts = join(process.cwd(), "assets/fonts");
  const [display, mono] = await Promise.all([
    readFile(join(fonts, "big-shoulders-display-latin-800-normal.woff")),
    readFile(join(fonts, "geist-mono-latin-500-normal.woff")),
  ]);
  const open = m.tasks.filter((t) => !t.done).slice(0, 4);
  const left = m.tasks.filter((t) => !t.done).length;
  const kcalPct = Math.min(1, m.day.kcal / m.targets.kcal);
  const proPct = Math.min(1, m.day.protein / m.targets.protein);

  const label = { fontFamily: "Mono", fontSize: 30, letterSpacing: 6, color: MUTED };
  const tileLabel = { fontFamily: "Mono", fontSize: 26, letterSpacing: 4, color: MUTED, whiteSpace: "nowrap" as const };
  const tile = { display: "flex", flexDirection: "column" as const, flex: 1, padding: "30px 32px", borderRadius: 36, background: "#0e0e12", border: "1px solid rgba(255,255,255,0.08)" };
  const big = { fontFamily: "Display", fontSize: 190, lineHeight: 0.95 };
  const sleep = m.night?.score ?? null;
  const sleepNote = m.night ? `${Math.floor(m.night.mins / 60)}H ${m.night.mins % 60}M` : "NO DATA";
  const bar = (pct: number, color: string) => (
    <div style={{ display: "flex", width: "100%", height: 10, borderRadius: 5, background: "rgba(255,255,255,0.08)" }}>
      <div style={{ display: "flex", width: `${Math.max(2, pct * 100)}%`, height: 10, borderRadius: 5, background: color }} />
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: BG, color: TEXT, padding: `${ZONE_TOP}px 90px 0` }}>
       <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: ZONE_BOTTOM - ZONE_TOP }}>
        <div style={{ ...label, display: "flex", justifyContent: "space-between" }}>
          <span>LIFE/OS · {shortDate(today).toUpperCase()}</span>
          <span>AS OF {istClock(now.toISOString())}</span>
        </div>

        <div style={{ display: "flex", marginTop: 40, gap: 28 }}>
          <div style={tile}>
            <span style={tileLabel}>RECOVERY</span>
            <span style={{ ...big, color: recColor(m.rec) }}>{m.rec ?? "--"}</span>
          </div>
          <div style={tile}>
            <span style={tileLabel}>SLEEP</span>
            <span style={{ ...big, color: recColor(sleep) }}>{sleep ?? "--"}</span>
            <span style={{ ...tileLabel, fontSize: 24, letterSpacing: 3 }}>{sleepNote}</span>
          </div>
          <div style={tile}>
            <span style={tileLabel}>TARGET STRAIN</span>
            <span style={big}>{m.target}</span>
            <span style={{ ...tileLabel, fontSize: 24, letterSpacing: 3, overflow: "hidden", textOverflow: "ellipsis" }}>{(m.planLabel ?? "Rest").toUpperCase()}</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 40, gap: 22, padding: "34px 40px", borderRadius: 36, background: "#0e0e12", border: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", ...label }}>
            <span>FUEL</span>
            <span style={{ color: TEXT }}>{m.day.kcal} / {m.targets.kcal} KCAL · {Math.round(m.day.protein)} / {m.targets.protein} G</span>
          </div>
          {bar(kcalPct, "#ffb547")}
          {bar(proPct, "#5ac8fa")}
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 40, padding: "34px 40px", borderRadius: 36, background: "#0e0e12", border: "1px solid rgba(255,255,255,0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", ...label }}>
            <span>TODAY</span>
            <span>{left} OPEN</span>
          </div>
          {open.length === 0 && <span style={{ fontFamily: "Mono", fontSize: 38, marginTop: 24, color: MUTED }}>Nothing open. Good day.</span>}
          {open.map((t) => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 24, marginTop: 24 }}>
              <div style={{ display: "flex", width: 18, height: 18, borderRadius: 9, background: AREA[t.area ?? ""] ?? MUTED }} />
              <span style={{ fontFamily: "Mono", fontSize: 38, color: TEXT, maxWidth: 900, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{t.title}</span>
            </div>
          ))}
        </div>

        <div style={{ ...label, display: "flex", justifyContent: "center", marginTop: 44 }}>
          <span>{m.daysTo10k > 0 ? `10K IN ${m.daysTo10k} DAYS` : "10K RACE DAY"}</span>
        </div>
       </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "Display", data: display, weight: 800, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
      headers: { "Cache-Control": "no-store" },
    },
  );
}
