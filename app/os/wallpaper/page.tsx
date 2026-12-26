import { headers } from "next/headers";
import { wallpaperKey, waterKey } from "@/lib/lifeos/wallpaper";

export const dynamic = "force-dynamic";

/** Shows the private wallpaper link and how to set it daily with an iOS Shortcuts automation. */
export default async function Wallpaper() {
  const key = wallpaperKey();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "tare-six.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? "https";
  const url = key ? `${proto}://${host}/api/os/wallpaper?k=${key}` : null;
  const wk = waterKey();
  const water = wk ? `${proto}://${host}/api/os/water?k=${wk}` : null;
  const waterSteps = [
    "Open Shortcuts → + to make a new shortcut. Name it “Water”.",
    "Add the action Get Contents of URL and paste the “+1 glass” link below. Tap the arrow next to it and set Method to POST.",
    "Add the action Show Notification and pick Contents of URL, so you see today’s total after each tap.",
    "Tap the share button → Add to Home Screen. You can also put it on the Lock Screen (hold the Lock Screen → Customize → tap a bottom button → Shortcut) or the Action button.",
    "For an undo, make a second shortcut the same way with the “−1 glass” link.",
  ];

  const steps = [
    "Open Shortcuts → Automation → + → Time of Day. Pick 7:00 AM, Daily, and Run Immediately.",
    "Add the action Get Contents of URL and paste the link below.",
    "Add the action Set Wallpaper Photo, choose Lock Screen, and turn off Show Preview and Crop to Subject.",
    "Repeat with a 2 PM and a 9 PM automation if you want it fresher through the day.",
  ];

  return (
    <>
      <section className="in">
        <h1 className="display" style={{ margin: 0, fontSize: 64, lineHeight: 0.9 }}>WALLPAPER</h1>
        <p className="sub" style={{ maxWidth: 560 }}>
          A lock screen made from today’s numbers: recovery, sleep score, target strain, food and your open tasks. It sits between the clock and the shortcut buttons, so nothing hides behind them.
        </p>
      </section>

      <div className="row" style={{ alignItems: "flex-start" }}>
        <section className="card in" style={{ flex: "1 1 360px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="label" style={{ color: "var(--muted)" }}>SET IT UP ON YOUR IPHONE</div>
          <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 10, fontSize: 14, lineHeight: 1.5 }}>
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <div className="label" style={{ color: "var(--muted)", marginTop: 6 }}>YOUR PRIVATE LINK</div>
          {url ? (
            <code className="mono" style={{ fontSize: 12, wordBreak: "break-all", padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,.06)", userSelect: "all" }}>{url}</code>
          ) : (
            <p className="sub">The link can’t be made because the server key is missing.</p>
          )}
          <p className="sub" style={{ color: "var(--dim)" }}>Anyone with this link can see the wallpaper, so keep it to yourself.</p>
        </section>

        {url && (
          <section className="card in" style={{ flex: "0 1 300px", animationDelay: ".08s", display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="label" style={{ color: "var(--muted)" }}>TODAY’S PREVIEW</div>
            {/* eslint-disable-next-line @next/next/no-img-element -- live image from our own route */}
            <img src={url} alt="Today's Life OS wallpaper" width={268} height={583} style={{ borderRadius: 28, border: "1px solid rgba(255,255,255,.1)", width: "100%", height: "auto" }} />
          </section>
        )}
      </div>

      {water && (
        <section className="card in" style={{ display: "flex", flexDirection: "column", gap: 14, animationDelay: ".12s" }}>
          <div className="label" style={{ color: "var(--muted)" }}>ONE-TAP WATER</div>
          <p className="sub" style={{ margin: 0 }}>Log a 250 ml glass to Tare with one tap from your Home Screen, Lock Screen or Action button.</p>
          <ol style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 10, fontSize: 14, lineHeight: 1.5 }}>
            {waterSteps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <div className="label" style={{ color: "var(--muted)", marginTop: 6 }}>+1 GLASS</div>
          <code className="mono" style={{ fontSize: 12, wordBreak: "break-all", padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,.06)", userSelect: "all" }}>{`${water}&ml=250`}</code>
          <div className="label" style={{ color: "var(--muted)" }}>−1 GLASS (UNDO)</div>
          <code className="mono" style={{ fontSize: 12, wordBreak: "break-all", padding: "12px 14px", borderRadius: 10, background: "rgba(255,255,255,.06)", userSelect: "all" }}>{`${water}&ml=-250`}</code>
          <p className="sub" style={{ color: "var(--dim)" }}>These links write to your Tare, so keep them to yourself. They only work with Method set to POST.</p>
        </section>
      )}
    </>
  );
}
