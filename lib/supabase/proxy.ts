import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/next-path";

// /api/cron authenticates with CRON_SECRET instead of a session, and the Google
// Health callback with its signed state (it can open outside the app, signed out).
const PUBLIC_PATHS = ["/login", "/auth/callback", "/~offline", "/api/cron", "/api/google-health/callback", "/os/manifest.webmanifest", "/api/os/wallpaper", "/api/os/water"];

/**
 * Refreshes the Supabase session cookie on every navigation and sends
 * signed-out users to /login (and signed-in users away from it).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [key, value] of Object.entries(headers ?? {})) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Don't put code between createServerClient and getClaims — it must run
  // first so the session is refreshed before anything reads it.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  if (!signedIn && !isPublic && path.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  if (!signedIn && !isPublic) {
    // Remember where they were going (e.g. Life OS at /os), so sign-in brings them back there.
    const next = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return redirectKeepingCookies(request, response, "/login", next);
  }
  if (signedIn && path === "/login") {
    return redirectKeepingCookies(request, response, safeNextPath(request.nextUrl.searchParams.get("next")));
  }
  return response;
}

function redirectKeepingCookies(request: NextRequest, from: NextResponse, to: string, search = "") {
  const url = new URL(to + search, request.nextUrl.origin);
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
