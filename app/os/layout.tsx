import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Geist, Geist_Mono } from "next/font/google";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AutoRefresh, TabBar, TopBar } from "@/components/lifeos/Chrome";
import { NotionNotice } from "@/components/lifeos/NotionNotice";
import { SnapshotSaver } from "@/components/lifeos/Snapshot";
import { isAllowed } from "@/lib/lifeos/access";
import { createClient } from "@/lib/supabase/server";
import "./lifeos.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });
const display = Big_Shoulders({ variable: "--font-display", subsets: ["latin"], axes: ["opsz"], display: "swap" });

export const metadata: Metadata = {
  title: "Life OS",
  description: "Soumil's life at a glance.",
  manifest: "/os/manifest.webmanifest",
  // Set here (not as icon files) so /os shows his portrait in the tab instead of Tare's icon; ?v busts the browser's favicon cache.
  icons: {
    icon: [{ url: "/os/icon-192.png?v=2", sizes: "192x192", type: "image/png" }],
    shortcut: "/os/icon-192.png?v=2",
    apple: [{ url: "/os/icon-512.png?v=2", sizes: "512x512" }],
  },
  appleWebApp: { capable: true, title: "Life OS", statusBarStyle: "black" },
};

export const viewport: Viewport = { themeColor: "#08080a" };

/**
 * Life OS lives inside Tare at /os with its own look. Tare's proxy already
 * makes sure you're signed in; this layout also limits it to Soumil's emails.
 */
export default async function LifeOsLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!isAllowed(data?.claims?.email ? String(data.claims.email) : null)) redirect("/");

  return (
    <div className={`los ${geist.variable} ${mono.variable} ${display.variable}`}>
      <div className="wrap">
        <TopBar />
        {/* Notion's check never holds up the page. */}
        <Suspense fallback={null}>
          <NotionNotice />
        </Suspense>
        <main id="los-main" style={{ display: "flex", flexDirection: "column", gap: "inherit" }}>
          {children}
        </main>
      </div>
      <TabBar />
      <AutoRefresh />
      <SnapshotSaver />
    </div>
  );
}
