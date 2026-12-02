import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase-server";
import { scoreForAredlPosition } from "@/lib/scoring";
import { cookies } from "next/headers";

function adminIds() {
  return (process.env.ADMIN_USER_IDS ?? "").split(",").map((value) => value.trim()).filter(Boolean);
}
async function authorize() {
  const sessionClient = await createClient();

  const {
    data: { user },
    error,
  } = await sessionClient.auth.getUser();

  console.log("관리자 인증 상태:", {
    hasUser: !!user,
    userId: user?.id ?? null,
    authError: error?.message ?? null,
    adminIdsConfigured: adminIds().length > 0,
  });
  console.log("관리자 인증 디버그:", {
  hasUser: !!user,
  userId: user?.id ?? null,
  authError: error
    ? {
        message: error.message,
        status: error.status,
        name: error.name,
      }
    : null,
  cookieNames: (await cookies()).getAll().map((cookie) => cookie.name),
});

  if (error || !user) {
    return {
      error: NextResponse.json(
        { error: "로그인이 필요합니다. Discord 로그인을 다시 해주세요." },
        { status: 401 }
      ),
    };
  }

  if (!adminIds().includes(user.id)) {
    return {
      error: NextResponse.json(
        { error: "관리자 권한이 필요합니다." },
        { status: 403 }
      ),
    };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return {
      error: NextResponse.json(
        { error: "서버에 SUPABASE_SERVICE_ROLE_KEY 환경변수를 설정해야 합니다." },
        { status: 500 }
      ),
    };
  }

  console.log("관리자 DB 키 확인:", {
    hasUrl: !!url,
    hasServiceKey: !!serviceKey,
    keyPrefix: serviceKey?.slice(0, 10),
  });

  const db = createSupabaseClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return { db, user };
}

export async function GET(request: NextRequest) {
  const auth = await authorize();

  if ("error" in auth) return auth.error;

  const query = (request.nextUrl.searchParams.get("q") ?? "").trim();

  if (query.length < 2) {
    return NextResponse.json({ users: [] });
  }

  const pattern = `%${query}%`;

  const [gd, discord] = await Promise.all([
    auth.db
      .from("profiles")
      .select("id,gd_nickname,discord_username,avatar_url")
      .ilike("gd_nickname", pattern)
      .limit(20),

    auth.db
      .from("profiles")
      .select("id,gd_nickname,discord_username,avatar_url")
      .ilike("discord_username", pattern)
      .limit(20),
  ]);

  if (gd.error) {
    return NextResponse.json(
      { error: gd.error.message },
      { status: 500 }
    );
  }

  if (discord.error) {
    return NextResponse.json(
      { error: discord.error.message },
      { status: 500 }
    );
  }

  const users = new Map<string, unknown>();

  for (const row of [...(gd.data ?? []), ...(discord.data ?? [])]) {
    users.set(row.id, row);
  }

  return NextResponse.json({ users: [...users.values()] });
}

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json() as Record<string, unknown>;
    const action = String(body.action ?? "");
    if (action === "check_admin") {
      return NextResponse.json({ isAdmin: true });
    }
    if (action === "get_clears") {
      const userId = String(body.userId ?? "");
      const { data, error } = await auth.db.from("clears").select("*").eq("user_id", userId).order("cleared_at", { ascending: false });
      if (error) throw error;
      return NextResponse.json({ clears: data ?? [] });
    }
    if (action === "delete_clear") {
      const clearId = String(body.clearId ?? "");
      const { error } = await auth.db.from("clears").delete().eq("id", clearId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }
    if (action === "update_clear") {
      const clearId = String(body.clearId ?? "");
      const position = Number(body.position);
      const device = String(body.device ?? "PC");
      if (!Number.isInteger(position) || position < 1 || !["PC", "Mobile", "iPad"].includes(device)) {
        return NextResponse.json({ error: "순위와 기기 값을 확인해 주세요." }, { status: 400 });
      }
      const points = scoreForAredlPosition(position, device === "Mobile" ? "Mobile" : "PC");
      const { data, error } = await auth.db.from("clears").update({ aredl_position: position, device, points }).eq("id", clearId).select().single();
      if (error) throw error;
      return NextResponse.json({ clear: data, points });
    }
    if (action === "message") {
      const recipientId = String(body.userId ?? "");
      const title = String(body.title ?? "관리자 메시지").trim().slice(0, 80);
      const message = String(body.message ?? "").trim().slice(0, 1000);
      if (!recipientId || !message) return NextResponse.json({ error: "대상 유저와 메시지를 입력해 주세요." }, { status: 400 });
      const { error } = await auth.db.from("eh_notifications").insert({ recipient_id: recipientId, sender_id: auth.user.id, type: "admin_message", title, message, payload: { from_admin: true } });
      if (error) {
        console.error("관리자 메시지 저장 실패:", {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint,
        });

        return NextResponse.json(
          { error: error.message, code: error.code },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "지원하지 않는 관리자 작업입니다." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "관리자 작업에 실패했습니다." }, { status: 500 });
  }
}


