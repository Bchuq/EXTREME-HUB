import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { scoreForAredlPosition } from "@/lib/scoring";
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    const record = body as Record<string, unknown>;
    const levelId = typeof record.levelId === "string" ? record.levelId.trim() : "";
    const levelName = typeof record.levelName === "string" ? record.levelName.trim() : "";
    const position = typeof record.position === "number" ? record.position : Number(record.position);
    const device = record.device;
    const fps = typeof record.fps === "number" ? record.fps : null;
    const cbf = typeof record.cbf === "boolean" ? record.cbf : false;
    if (!levelId || !levelName || !Number.isFinite(position) || position < 1 || !["PC", "Mobile", "iPad"].includes(String(device))) return NextResponse.json({ error: "Level, rank, and device are required." }, { status: 400 });
    const points = scoreForAredlPosition(position);
    const { data, error } = await supabase.from("clears").upsert({ user_id: authData.user.id, level_id: levelId, level_name: levelName, aredl_position: position, device, fps, cbf, points }, { onConflict: "user_id,level_id" }).select().single();
    if (error) throw error;
    return NextResponse.json({ clear: data, points });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not register clear";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
