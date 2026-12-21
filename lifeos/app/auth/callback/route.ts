import { NextResponse, type NextRequest } from "next/server";
import { isAllowed } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";

/** Google sends you back here: swap the one-time code for a session, then check the email. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (isAllowed(data.user?.email)) return NextResponse.redirect(`${origin}/`);
      await supabase.auth.signOut();
      return NextResponse.redirect(`${origin}/login?error=not_allowed`);
    }
  }
  const description = searchParams.get("error_description") ?? "";
  const reason = /saving new user|not_allowed/i.test(description) ? "not_allowed" : "failed";
  return NextResponse.redirect(`${origin}/login?error=${reason}`);
}
