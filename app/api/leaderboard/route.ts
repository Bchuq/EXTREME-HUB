import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("leaderboard_view").select("user_id, gd_nickname, avatar_url, profile_color, points, clear_count").order("points", { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ entries: data ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Leaderboard unavailable";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
