"use client";

import { House, Sunrise, Sparkles, UserRound } from "lucide-react";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppNavContext, type AppNav, type TabId } from "@/components/app-context";
import { LogFlowProvider } from "@/components/log/log-flow";
import { Onboarding } from "@/components/onboarding";
import { AiMealsScreen } from "@/components/screens/ai-meals-screen";
import { DayScreen } from "@/components/screens/day-screen";
import { HomeScreen } from "@/components/screens/home-screen";
import { ProfileScreen } from "@/components/screens/profile-screen";
import { GlobalSearch } from "@/components/search/global-search";
import SmoothTab, { type TabItem } from "@/components/smooth-tab";
import { StoreProvider, useStore } from "@/lib/store";

const aiMealsTab: TabItem = { id: "ai-meals", title: "AI Meals", icon: Sparkles, content: <AiMealsScreen /> };
const homeTab: TabItem = { id: "home", title: "Home", icon: House, content: <HomeScreen /> };
const dayTab: TabItem = { id: "day", title: "Day", icon: Sunrise, content: <DayScreen /> };
const profileTab: TabItem = { id: "profile", title: "Profile", icon: UserRound, content: <ProfileScreen /> };
const baseTabs = [aiMealsTab, homeTab, profileTab];
const withDayTabs = [aiMealsTab, homeTab, dayTab, profileTab];

/**
 * Whether this account sees the Day tab. The server decides; the last answer
 * is cached per user so the tab bar doesn't jump on every launch.
 */
function useDayTab(userId: string | null) {
  const key = userId ? `tare.dayTab.${userId}` : null;
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void (async () => {
      let cached: boolean | null = null;
      try {
        cached = localStorage.getItem(key) === "1";
      } catch {}
      if (!cancelled && cached) setEnabled(true);
      const res = await fetch("/api/today/access").catch(() => null);
      const data = res?.ok ? ((await res.json().catch(() => null)) as { enabled?: boolean } | null) : null;
      if (cancelled || !data) return;
      setEnabled(Boolean(data.enabled));
      try {
        localStorage.setItem(key, data.enabled ? "1" : "0");
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);
  return enabled === true;
}

function Shell() {
  const store = useStore();
  const [tab, setTab] = useState<TabId>("home");
  const [search, setSearch] = useState({ open: false, query: "", key: 0 });

  const goTo = useCallback((next: TabId, sectionId?: string) => {
    setTab(next);
    if (sectionId) {
      // Wait for the tab to slide in, then scroll the section into view.
      setTimeout(() => document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 320);
    }
  }, []);
  const openSearch = useCallback(
    (query = "") => setSearch((s) => ({ open: true, query, key: s.key + 1 })),
    [],
  );
  const nav = useMemo<AppNav>(() => ({ tab, goTo, openSearch }), [tab, goTo, openSearch]);
  const showDay = useDayTab(store.userId);
  const tabs = showDay ? withDayTabs : baseTabs;
  const current = !showDay && tab === "day" ? "home" : tab;

  if (!store.ready) {
    return (
      <div className="fixed inset-0 flex items-center justify-center" aria-busy="true">
        <span className="text-sm font-semibold tracking-[0.2em] text-text-3">TARE</span>
      </div>
    );
  }
  if (!store.profile?.onboarded_at) return <Onboarding />;

  return (
    <AppNavContext.Provider value={nav}>
      <LogFlowProvider>
        <SmoothTab items={tabs} selected={current} onSelect={(id) => setTab(id as TabId)} />
        <GlobalSearch
          key={search.key}
          open={search.open}
          initialQuery={search.query}
          onClose={() => setSearch((s) => ({ ...s, open: false }))}
        />
      </LogFlowProvider>
    </AppNavContext.Provider>
  );
}

export function AppShell() {
  return (
    // Honour the iPhone "Reduce Motion" setting for every animation.
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </MotionConfig>
  );
}
