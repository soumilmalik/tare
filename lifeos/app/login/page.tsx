"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const ERRORS: Record<string, string> = {
  not_allowed: "This Google account can't open Life OS. Use a999malik or soumil.sam.",
  failed: "Google sign-in didn't finish. Try again.",
};

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const initial = ERRORS[useSearchParams().get("error") ?? ""] ?? null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initial);

  async function google() {
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      setBusy(false);
      setError(error.message);
    }
  }

  return (
    <main style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 380, display: "flex", flexDirection: "column", gap: 18 }}>
        <div className="mono" style={{ letterSpacing: ".3em", fontSize: 13, color: "var(--muted)" }}>LIFE/OS</div>
        <h1 className="display" style={{ margin: 0, fontSize: 72, lineHeight: 0.85 }}>
          SIGN <span style={{ color: "var(--coral)" }}>IN</span>
        </h1>
        <p className="sub" style={{ margin: 0 }}>Private to Soumil. Use the same Google account as Tare.</p>
        <button
          onClick={google}
          disabled={busy}
          style={{ minHeight: 52, borderRadius: 12, border: 0, background: "var(--text)", color: "var(--bg)", fontWeight: 600, fontSize: 15, cursor: "pointer" }}
        >
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
        {error && <p role="alert" style={{ margin: 0, color: "var(--pink-2)", fontSize: 14 }}>{error}</p>}
      </div>
    </main>
  );
}
