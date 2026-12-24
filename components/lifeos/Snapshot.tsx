"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Instant open: every Life OS page saves a copy of what it last showed on this
 * device. While fresh data loads, that copy is shown with a small "Syncing"
 * line, so opening the app never starts on a blank screen.
 */

const KEY = "los-snap:";

/** Runs before first paint on a full page load, so the old copy shows at once. */
const PAINT = `try{var s=JSON.parse(localStorage.getItem("${KEY}"+location.pathname)||"null");if(s){var el=document.getElementById("los-snap");if(el&&!el.innerHTML){el.innerHTML=s.h;document.documentElement.setAttribute("data-snap","1");var t=document.getElementById("los-snap-at");if(t)t.textContent=" · last "+s.t;}}}catch(e){}`;

function read(path: string): { h: string; t: string } | null {
  try {
    return JSON.parse(localStorage.getItem(KEY + path) || "null");
  } catch {
    return null;
  }
}

function clock() {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date());
}

/** Shown by loading.tsx while the server fetches fresh data. */
export function SnapshotView() {
  const path = usePathname();
  useEffect(() => {
    // Client-side navigation doesn't run the inline script, so fill it here.
    const el = document.getElementById("los-snap");
    const s = read(path);
    if (el && s && !el.innerHTML) {
      el.innerHTML = s.h;
      document.documentElement.setAttribute("data-snap", "1");
      const t = document.getElementById("los-snap-at");
      if (t) t.textContent = ` · last ${s.t}`;
    }
  }, [path]);

  return (
    <div data-snap="" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Syncing />
      <div id="los-snap" className="snap" dangerouslySetInnerHTML={{ __html: "" }} />
      <script dangerouslySetInnerHTML={{ __html: PAINT }} />
    </div>
  );
}

export function Syncing({ floating = false }: { floating?: boolean }) {
  return (
    <div className={`syncing${floating ? " floating" : ""}`} role="status" aria-live="polite">
      <span className="pulse" aria-hidden="true" />
      SYNCING<span id={floating ? undefined : "los-snap-at"} />
    </div>
  );
}

/** Saves the page as shown, a moment after it settles and after each refresh. */
export function SnapshotSaver() {
  const path = usePathname();
  useEffect(() => {
    const main = document.getElementById("los-main");
    if (!main) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (main.querySelector("[data-snap]")) return; // never save the old copy over itself
        try {
          localStorage.setItem(KEY + path, JSON.stringify({ h: main.innerHTML, t: clock() }));
        } catch {
          /* storage full or blocked: instant open just won't happen */
        }
      }, 1200);
    };
    save();
    const obs = new MutationObserver(save);
    obs.observe(main, { childList: true, subtree: true, characterData: true });
    return () => {
      obs.disconnect();
      clearTimeout(timer);
    };
  }, [path]);
  return null;
}
