import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (typeof body?.access_token !== "string" || typeof body?.refresh_token !== "string") return NextResponse.json({ error: "Invalid session" }, { status: 400 });
  const { data, error } = await supabase.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
  if (error || !data.user) return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  const { data: profile } = await supabase.from("staff_profiles").select("user_id,invitation_status,is_active").eq("user_id", data.user.id).maybeSingle();
  if (!profile || !profile.is_active || profile.invitation_status !== "pending") return NextResponse.json({ error: "Invitation inactive" }, { status: 403 });
  return NextResponse.json({ ok: true });
}
