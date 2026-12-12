import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/ai";
import { HealthError, saveTokensFromCode, syncUser } from "@/lib/google-health/server";

/** Google sends the user back here after they allow access. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const back = (msg: string) => {
    const res = NextResponse.redirect(`${origin}/?health=${encodeURIComponent(msg)}#google-health`);
    res.cookies.delete({ name: "gh_state", path: "/api/google-health" });
    return res;
  };

  const state = searchParams.get("state");
  const code = searchParams.get("code");
  if (searchParams.get("error")) return back("Google sign-in was cancelled.");
  if (!code || !state || state !== request.cookies.get("gh_state")?.value) {
    return back("That sign-in link expired. Try connecting again.");
  }

  try {
    const userId = await requireUser();
    await saveTokensFromCode(userId, code, origin);
    // First pull: the last week, so the card isn't empty.
    await syncUser(userId, 7).catch(() => null);
    return back("connected");
  } catch (e) {
    return back(e instanceof HealthError ? e.message : "Couldn't connect Google Health. Try again.");
  }
}
