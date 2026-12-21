import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAllowed } from "@/lib/access";

const PUBLIC_PATHS = ["/login", "/auth/callback", "/auth/signout"];

/** Refreshes the session cookie and keeps out anyone who isn't signed in with an allowed email. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Must run first so the session is refreshed before anything reads it.
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email ? String(data.claims.email) : null;
  const ok = Boolean(data?.claims) && isAllowed(email);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  if (!ok && !isPublic) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const to = data?.claims ? "/auth/signout?error=not_allowed" : "/login";
    return redirect(request, response, to);
  }
  if (ok && path === "/login") return redirect(request, response, "/");
  return response;
}

function redirect(request: NextRequest, from: NextResponse, to: string) {
  const url = new URL(to, request.url);
  const res = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) res.cookies.set(cookie);
  return res;
}
