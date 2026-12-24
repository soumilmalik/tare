"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Syncing } from "@/components/lifeos/Snapshot";

const LINKS = [
  { href: "/os", label: "HOME" },
  { href: "/os/body", label: "BODY" },
  { href: "/os/academics", label: "STUDY" },
  { href: "/os/extra", label: "EXTRA" },
  { href: "/os/money", label: "MONEY" },
  { href: "/os/ideas", label: "IDEAS" },
];

export function TopBar() {
  const path = usePathname();
  return (
    <header className="topbar">
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ color: "var(--text)", fontWeight: 500, letterSpacing: ".3em" }}>LIFE/OS</span>
        <Link href="/os/wallpaper" className={path === "/os/wallpaper" ? "on" : ""} style={{ textDecoration: "none", color: path === "/os/wallpaper" ? "var(--text)" : "var(--dim)", padding: "10px 0" }}>
          WALLPAPER
        </Link>
      </div>
      <nav className="nav" aria-label="Sections">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? "on" : ""} aria-current={path === l.href ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="live" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--green)" }} />
        NOTION · TARE · FITBIT
        <Link href="/" style={{ marginLeft: 10, textDecoration: "none", color: "var(--dim)" }}>TARE ↗</Link>
      </div>
    </header>
  );
}

const ICONS: Record<string, React.ReactNode> = {
  "/os": <path d="M3 9l7-6 7 6v8H3z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />,
  "/os/body": <path d="M2 10h3l2-5 3 10 2-6 2 3h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />,
  "/os/money": (
    <>
      <rect x="2.5" y="5" width="15" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M13 10.5h2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  "/os/academics": <path d="M2 7l8-4 8 4-8 4zM5 8.5v4.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />,
  "/os/extra": <path d="M10 2.5l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 7.8l5-.7z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />,
  "/os/ideas": <path d="M10 2.5a5.5 5.5 0 0 0-3 10.1V15h6v-2.4A5.5 5.5 0 0 0 10 2.5zM8 17.5h4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />,
};

export function TabBar() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Sections">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={path === l.href ? "on" : ""} aria-current={path === l.href ? "page" : undefined}>
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">{ICONS[l.href]}</svg>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Re-reads Tare, Fitbit and Notion every few minutes and whenever the app comes back to the front, saying "Syncing" while it does. */
export function AutoRefresh({ every = 180 }: { every?: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => {
    const refresh = () => start(() => router.refresh());
    const id = setInterval(refresh, every * 1000);
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [router, every]);
  return pending ? <Syncing floating /> : null;
}
