import { NextResponse, type NextRequest } from "next/server";
import { HealthError, saveTokensFromCode, syncUser } from "@/lib/google-health/server";
import { readState } from "@/lib/google-health/state";
import { createClient } from "@/lib/supabase/server";

/**
 * Google sends the user back here after they allow access. This can open in
 * Safari or the Google app rather than the home-screen app, without Tare's
 * cookies, so the user comes from the signed state, not the session.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sessionUser = data?.claims?.sub ? String(data.claims.sub) : null;

  const back = (msg: string) => {
    const res = sessionUser
      ? NextResponse.redirect(`${origin}/?health=${encodeURIComponent(msg)}#google-health`)
      : page(msg);
    res.cookies.delete({ name: "gh_state", path: "/api/google-health" });
    return res;
  };

  if (searchParams.get("error")) return back("Google sign-in was cancelled.");
  const code = searchParams.get("code");
  const state = readState(searchParams.get("state"));
  const cookieNonce = request.cookies.get("gh_state")?.value;
  if (
    !code ||
    !state ||
    // When this browser kept the cookie or is signed in, it must match the state.
    (cookieNonce && cookieNonce !== state.nonce) ||
    (sessionUser && sessionUser !== state.userId)
  ) {
    return back("That sign-in link expired. Try connecting again.");
  }

  try {
    await saveTokensFromCode(state.userId, code, origin);
    // First pull: the last week, so the card isn't empty.
    await syncUser(state.userId, 7).catch(() => null);
    return back("connected");
  } catch (e) {
    return back(e instanceof HealthError ? e.message : "Couldn't connect Google Health. Try again.");
  }
}

/** A plain page for when the callback opens outside the Tare app. */
function page(msg: string) {
  const ok = msg === "connected";
  const title = ok ? "Fitbit connected" : "Couldn't connect";
  const body = ok ? "You can close this tab and go back to Tare. Your sleep and workouts will show up there." : msg;
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font:16px/1.5 -apple-system,system-ui,sans-serif;text-align:center;padding:24px">
<div><h1 style="font-size:24px;margin:0 0 8px">${esc(title)}</h1><p style="color:#a3a3a3;margin:0">${esc(body)}</p></div></body></html>`;
  return new NextResponse(html, { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
