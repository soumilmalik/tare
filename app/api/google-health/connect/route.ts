import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/ai";
import { authUrl, HealthError } from "@/lib/google-health/server";
import { makeState, readState } from "@/lib/google-health/state";

/** Sends the signed-in user to Google to allow Tare to read their health data. */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  try {
    const userId = await requireUser();
    const state = makeState(userId);
    const res = NextResponse.redirect(authUrl(origin, state));
    // Extra check when the browser keeps it; the callback doesn't depend on it.
    res.cookies.set("gh_state", readState(state)!.nonce, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/google-health",
      maxAge: 600,
    });
    return res;
  } catch (e) {
    const msg = e instanceof HealthError ? e.message : "Couldn't start Google sign-in. Try again.";
    return NextResponse.redirect(`${origin}/?health=${encodeURIComponent(msg)}#google-health`);
  }
}
