import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const error = request.nextUrl.searchParams.get("error");
  return NextResponse.redirect(new URL(`/login${error ? `?error=${encodeURIComponent(error)}` : ""}`, request.url));
}
