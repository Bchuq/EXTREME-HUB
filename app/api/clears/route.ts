import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { scoreForAredlPosition } from "@/lib/scoring";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Discord 로그인 후 이용해 주세요." }, { status: 401 });
    }

    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
    }
    const record = body as Record<string, unknown>;
    const levelId = typeof record.levelId === "string" ? record.levelId.trim() : "";
    const levelName = typeof record.levelName === "string" ? record.levelName.trim() : "";
    const position = typeof record.position === "number" ? record.position : Number(record.position);
    const device = record.device;
    const cbf = record.cbf === true;
    const fps = record.fps === null ? null : typeof record.fps === "number" ? record.fps : Number(record.fps);

    if (!levelId || !levelName || !Number.isInteger(position) || position < 1 ||
        !["PC", "Mobile", "iPad"].includes(String(device))) {
      return NextResponse.json({ error: "레벨, AREDL 순위, 기기를 확인해 주세요." }, { status: 400 });
    }
    if (!cbf && (!Number.isInteger(fps) || (fps ?? 0) < 1 || (fps ?? 0) > 10000)) {
      return NextResponse.json({ error: "FPS는 1~10000 사이의 정수여야 합니다." }, { status: 400 });
    }

    const points = scoreForAredlPosition(position);
    const clearValues = {
      level_id: levelId,
      level_name: levelName,
      aredl_position: position,
      device: String(device),
      fps: cbf ? null : fps,
      cbf,
      points,
    };

    // Update an existing clear for this user and level, otherwise insert a new row.
    // This does not depend on a database UNIQUE constraint for (user_id, level_id).
    const { data: existing, error: lookupError } = await supabase
      .from("clears")
      .select("id")
      .eq("user_id", authData.user.id)
      .eq("level_id", levelId)
      .order("cleared_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lookupError) throw lookupError;

    const result = existing
      ? await supabase.from("clears").update(clearValues).eq("id", existing.id).eq("user_id", authData.user.id).select().single()
      : await supabase.from("clears").insert({ ...clearValues, user_id: authData.user.id }).select().single();

    if (result.error) throw result.error;
    return NextResponse.json({ clear: result.data, points });
  } catch (error) {
    const details = error && typeof error === "object"
      ? error as { message?: string; code?: string; details?: string; hint?: string }
      : null;
    const message = details?.message ?? "클리어 기록을 저장하지 못했습니다.";
    return NextResponse.json({
      error: message,
      ...(details?.code ? { code: details.code } : {}),
      ...(details?.details ? { details: details.details } : {}),
      ...(details?.hint ? { hint: details.hint } : {}),
    }, { status: 500 });
  }
}
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "로그인이 필요합니다." },
        { status: 401 },
      );
    }

    const clearId = request.nextUrl.searchParams.get("id");

    if (!clearId) {
      return NextResponse.json(
        { error: "삭제할 기록 ID가 필요합니다." },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("clears")
      .delete()
      .eq("id", clearId)
      .eq("user_id", authData.user.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return NextResponse.json(
        { error: "기록을 찾을 수 없거나 삭제 권한이 없습니다." },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    const details = error && typeof error === "object"
      ? error as { message?: string }
      : null;

    return NextResponse.json(
      { error: details?.message ?? "클리어 기록 삭제 실패" },
      { status: 500 },
    );
  }
}