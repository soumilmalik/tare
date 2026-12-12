import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authUrl, HealthError } from "@/lib/google-health/server";

/** Sends the signed-in user to Google to allow Tare to read their health data. */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  try {
    const state = randomBytes(16).toString("hex");
    const res = NextResponse.redirect(authUrl(origin, state));
    res.cookies.set("gh_state", state, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/google-health",
      maxAge: 600,
    });
    return res;
  } catch (e) {
    const msg = e instanceof HealthError ? e.message : "Couldn't start Google sign-in.";
    return NextResponse.redirect(`${origin}/?health=${encodeURIComponent(msg)}#google-health`);
  }
}
